import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { HttpException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { CallsService } from './calls.service';
import {
  CallEndedPayload,
  CallIncomingEventPayload,
  CallJoinErrorCode,
  CallJoinRequest,
  CallJoinResponse,
  CallMediaState,
  CallMediaStatePayload,
  CallParticipantJoinedPayload,
  CallParticipantLeftPayload,
  CallQualityReport,
  CallType,
  MessageEntity,
  WebRtcSignalPayload,
} from '@circle/types';
import { corsOriginCallback } from '../../common/config/security.config';

/** A member who loses the network keeps their place for this long before the others see them leave. */
export const RECONNECT_GRACE_MS = 15_000;
/** Members without a live socket for this long are removed, for example after a server restart. */
export const STALE_PARTICIPANT_MS = 60_000;

const callRoom = (callSessionId: string) => `call:${callSessionId}`;
const circleRoom = (circleId: string) => `circle:${circleId}`;
const getErrorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

function getJoinErrorCode(error: unknown): CallJoinErrorCode {
  const response = error instanceof HttpException ? error.getResponse() : null;
  const code = typeof response === 'object' && response !== null && 'code' in response ? response.code : null;
  return code === 'CALL_FULL' || code === 'CALL_ENDED' || code === 'FORBIDDEN' ? code : 'UNKNOWN';
}

@WebSocketGateway({
  cors: {
    origin: corsOriginCallback,
    credentials: true,
  },
  namespace: '/',
})
@Injectable()
export class CallsGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(CallsGateway.name);
  private readonly socketCallSessions = new Map<string, Set<string>>();
  private readonly graceTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private sweepTimer?: ReturnType<typeof setInterval>;

  constructor(private readonly callsService: CallsService) {}

  onModuleInit() {
    this.sweepTimer = setInterval(() => void this.removeStaleParticipants(), STALE_PARTICIPANT_MS);
    this.sweepTimer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.sweepTimer);
    this.graceTimers.forEach((timer) => clearTimeout(timer));
    this.graceTimers.clear();
  }

  handleConnection(client: Socket) {
    this.socketCallSessions.set(client.id, new Set());
  }

  handleDisconnect(client: Socket) {
    const sessions = this.socketCallSessions.get(client.id);
    this.socketCallSessions.delete(client.id);
    const userId: string | undefined = client.data?.userId;
    if (!userId || !sessions) return;

    for (const callSessionId of sessions) {
      const key = `${callSessionId}:${userId}`;
      this.cancelGrace(key);
      const timer = setTimeout(() => {
        this.graceTimers.delete(key);
        void this.removeIfAbsent(callSessionId, userId);
      }, RECONNECT_GRACE_MS);
      timer.unref();
      this.graceTimers.set(key, timer);
    }
  }

  private cancelGrace(key: string) {
    clearTimeout(this.graceTimers.get(key));
    this.graceTimers.delete(key);
  }

  private async getUserIdsInCall(callSessionId: string): Promise<Set<string>> {
    const sockets = await this.server.in(callRoom(callSessionId)).fetchSockets();
    return new Set(sockets.map((socket) => socket.data.userId as string));
  }

  private async removeIfAbsent(callSessionId: string, userId: string) {
    try {
      if ((await this.getUserIdsInCall(callSessionId)).has(userId)) return;
      await this.leaveAndBroadcast(userId, callSessionId);
    } catch (error) {
      this.logger.warn(`Could not remove absent user from call ${callSessionId}: ${getErrorMessage(error)}`);
    }
  }

  /** Frees places held by clients that never came back, which would otherwise fill the call. */
  async removeStaleParticipants() {
    if (!this.server) return;
    try {
      const participants = await this.callsService.listActiveParticipants(
        new Date(Date.now() - STALE_PARTICIPANT_MS),
      );
      for (const { callSessionId, userId } of participants) {
        if (!this.graceTimers.has(`${callSessionId}:${userId}`)) await this.removeIfAbsent(callSessionId, userId);
      }
    } catch (error) {
      this.logger.warn(`Could not check stale call participants: ${getErrorMessage(error)}`);
    }
  }

  /** Leaves the call and tells both the call and the Circle, so member counts stay correct everywhere. */
  async leaveAndBroadcast(userId: string, callSessionId: string) {
    const result = await this.callsService.leaveCall(userId, callSessionId);
    if (this.server) {
      const payload: CallParticipantLeftPayload = { callSessionId, userId };
      this.server.to([callRoom(callSessionId), circleRoom(result.circleId)]).emit('call:participant-left', payload);
    }
    if (result.isCallEnded) {
      this.broadcastCallEnded(
        result.circleId,
        callSessionId,
        result.endedAt ?? new Date().toISOString(),
        result.summaryMessage,
      );
    }
    return result;
  }

  /**
   * Initiates a call and broadcasts an incoming call alert to the Circle room.
   */
  @SubscribeMessage('call:initiate')
  async handleInitiateCall(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { circleId: string; callType?: CallType },
  ) {
    const userId = client.data.userId;
    if (!userId || !data?.circleId) {
      return { success: false, error: 'Unauthorized or missing circleId' };
    }

    try {
      const result = await this.callsService.initiateCall(userId, data.circleId, data.callType ?? CallType.AUDIO);
      const { callSession } = result;
      await client.join(callRoom(callSession.id));
      this.socketCallSessions.get(client.id)?.add(callSession.id);

      if (result.isNewCall) {
        await this.broadcastIncomingCall(
          data.circleId,
          {
            callSessionId: callSession.id,
            circleId: data.circleId,
            circleName: callSession.circle?.name || 'Vòng tròn',
            callType: callSession.callType,
            caller: {
              userId,
              displayName: client.data.displayName || 'Thành viên',
              avatarUrl: client.data.avatarUrl || null,
            },
            startedAt: callSession.startedAt,
          },
          client.id,
        );
      }
      return { success: true, data: result };
    } catch (error) {
      this.logger.error(`Error initiating call: ${getErrorMessage(error)}`);
      return { success: false, error: getErrorMessage(error) };
    }
  }

  /**
   * Broadcasts incoming call notification to all non-muted circle members.
   */
  async broadcastIncomingCall(circleId: string, payload: CallIncomingEventPayload, excludeSocketId?: string) {
    if (!this.server) return;
    const mutedUserIds = await this.callsService.getCallMutedUserIds(circleId);
    const exclusions = mutedUserIds.map((userId) => `user:${userId}`);
    if (excludeSocketId) exclusions.push(excludeSocketId);
    this.server.to(circleRoom(circleId)).except(exclusions).emit('call:incoming', payload);
  }

  /**
   * Handles user joining an ongoing call room.
   */
  @SubscribeMessage('call:join')
  async handleJoinCall(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: CallJoinRequest,
  ): Promise<CallJoinResponse> {
    const userId: string | undefined = client.data.userId;
    if (!userId || !data?.callSessionId) {
      return { success: false, error: 'Unauthorized or missing callSessionId', code: 'UNKNOWN' };
    }
    const { callSessionId, resume } = data;

    try {
      const { circleId, participant, participantUserIds } = await this.callsService.joinCall(userId, callSessionId);
      this.cancelGrace(`${callSessionId}:${userId}`);
      if (resume === false) await this.replaceOtherClients(client, userId, callSessionId);

      await client.join(callRoom(callSessionId));
      this.socketCallSessions.get(client.id)?.add(callSessionId);

      const payload: CallParticipantJoinedPayload = { callSessionId, participant, resumed: resume };
      client.to([callRoom(callSessionId), circleRoom(circleId)]).emit('call:participant-joined', payload);

      return { success: true, participant, participantUserIds };
    } catch (error) {
      const code = getJoinErrorCode(error);
      if (code === 'UNKNOWN') this.logger.error(`Error joining call: ${getErrorMessage(error)}`);
      return { success: false, error: getErrorMessage(error), code };
    }
  }

  /** Signals are addressed per member, so a second device takes the call over from the first. */
  private async replaceOtherClients(client: Socket, userId: string, callSessionId: string) {
    const sockets = await this.server.in(callRoom(callSessionId)).fetchSockets();
    for (const socket of sockets) {
      if (socket.id === client.id || socket.data.userId !== userId) continue;
      socket.emit('call:replaced', { callSessionId });
      socket.leave(callRoom(callSessionId));
      this.socketCallSessions.get(socket.id)?.delete(callSessionId);
    }
  }

  /**
   * Relays WebRTC signaling payloads (SDP offer/answer, ICE candidates) between members of a call.
   */
  @SubscribeMessage('webrtc:signal')
  handleWebRtcSignal(@ConnectedSocket() client: Socket, @MessageBody() data: WebRtcSignalPayload) {
    const senderUserId: string | undefined = client.data.userId;
    if (!senderUserId || !data?.callSessionId || !data?.signal) {
      return { success: false, error: 'Invalid signal payload' };
    }
    if (!client.rooms.has(callRoom(data.callSessionId))) {
      return { success: false, error: 'Join the call before sending signals' };
    }

    const { callSessionId, targetUserId, signal } = data;
    const payload: WebRtcSignalPayload = { callSessionId, senderUserId, signal };
    const recipients = targetUserId ? this.server.to(`user:${targetUserId}`) : client.to(callRoom(callSessionId));
    recipients.emit('webrtc:signal', payload);
    return { success: true };
  }

  /**
   * Shows the other members whether the microphone, camera and screen share of a member are on.
   */
  @SubscribeMessage('call:media-state')
  handleMediaState(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: CallMediaState & { callSessionId: string },
  ) {
    const userId: string | undefined = client.data.userId;
    if (!userId || !data?.callSessionId || !client.rooms.has(callRoom(data.callSessionId))) {
      return { success: false };
    }
    const payload: CallMediaStatePayload = {
      callSessionId: data.callSessionId,
      userId,
      audioMuted: Boolean(data.audioMuted),
      videoMuted: Boolean(data.videoMuted),
      screenSharing: Boolean(data.screenSharing),
    };
    client.to(callRoom(data.callSessionId)).emit('call:media-state', payload);
    return { success: true };
  }

  /** Records whether media goes through the TURN relay, with delay and loss. No member is named. */
  @SubscribeMessage('call:quality')
  handleQualityReport(@ConnectedSocket() client: Socket, @MessageBody() data: CallQualityReport) {
    if (!data?.callSessionId || !client.rooms.has(callRoom(data.callSessionId))) return { success: false };
    const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : '-');
    this.logger.log(
      `Call quality ${data.callSessionId}: peers=${number(data.peers)} relayed=${number(data.relayed)} ` +
        `rttMs=${number(data.averageRttMs)} lossPercent=${number(data.packetLossPercent)}`,
    );
    return { success: true };
  }

  /**
   * Broadcasts call ended event to circle & call room, and publishes chat summary if available.
   */
  broadcastCallEnded(
    circleId: string,
    callSessionId: string,
    endedAt: string,
    summaryMessage?: MessageEntity | null,
  ) {
    if (!this.server) return;
    const payload: CallEndedPayload = { callSessionId, circleId, endedAt };
    this.server.to([callRoom(callSessionId), circleRoom(circleId)]).emit('call:ended', payload);
    if (summaryMessage) {
      this.server.to(`channel:${summaryMessage.channelId}`).emit('chat:message', summaryMessage);
    }
  }

  /**
   * Handles user leaving an ongoing call session.
   */
  @SubscribeMessage('call:leave')
  async handleLeaveCall(@ConnectedSocket() client: Socket, @MessageBody() data: { callSessionId: string }) {
    const userId: string | undefined = client.data.userId;
    if (!userId || !data?.callSessionId) {
      return { success: false, error: 'Unauthorized or missing callSessionId' };
    }
    const { callSessionId } = data;

    try {
      // Closing the call on a device that never got in must not remove the device that is in it.
      if (!client.rooms.has(callRoom(callSessionId)) && (await this.getUserIdsInCall(callSessionId)).has(userId)) {
        return { success: true, isCallEnded: false };
      }
      this.cancelGrace(`${callSessionId}:${userId}`);
      this.socketCallSessions.get(client.id)?.delete(callSessionId);
      await client.leave(callRoom(callSessionId));
      const { isCallEnded } = await this.leaveAndBroadcast(userId, callSessionId);
      return { success: true, isCallEnded };
    } catch (error) {
      this.logger.error(`Error leaving call: ${getErrorMessage(error)}`);
      return { success: false, error: getErrorMessage(error) };
    }
  }

  /**
   * Explicitly terminates a call session.
   */
  @SubscribeMessage('call:end')
  async handleEndCall(@ConnectedSocket() client: Socket, @MessageBody() data: { callSessionId: string }) {
    const userId: string | undefined = client.data.userId;
    if (!userId || !data?.callSessionId) {
      return { success: false, error: 'Unauthorized or missing callSessionId' };
    }

    try {
      this.socketCallSessions.get(client.id)?.delete(data.callSessionId);
      const result = await this.callsService.endCall(userId, data.callSessionId);
      this.broadcastCallEnded(result.circleId, data.callSessionId, result.endedAt, result.summaryMessage);
      return { success: true };
    } catch (error) {
      this.logger.error(`Error ending call: ${getErrorMessage(error)}`);
      return { success: false, error: getErrorMessage(error) };
    }
  }
}
