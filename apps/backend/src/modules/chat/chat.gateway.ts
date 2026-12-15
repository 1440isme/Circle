import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Injectable, Logger, Optional, type OnModuleInit } from '@nestjs/common';
import { MemberStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { corsOriginCallback, requireJwtSecret } from '../../common/config/security.config';

@WebSocketGateway({
  cors: {
    origin: corsOriginCallback,
    credentials: true,
  },
  namespace: '/',
})
@Injectable()
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  // Presence sets are a cache of live sockets: they expire so a crashed
  // process cannot leave ghost "online" members behind forever.
  private static readonly PRESENCE_KEY_PREFIX = 'presence:circle:';
  private static readonly PRESENCE_TTL_SECONDS = 3600;

  // In-memory presence map: userId -> Set of active socket IDs
  private readonly userSockets = new Map<string, Set<string>>();
  private featureSubscribersActive = false;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    @Optional() private readonly redis?: RedisService,
  ) {}

  private getPresenceSetKey(circleId: string): string {
    return `${ChatGateway.PRESENCE_KEY_PREFIX}${circleId}`;
  }

  /**
   * Drop every persisted presence set at boot: this process starts with no
   * live sockets, so any member still recorded can only be a ghost left by
   * a previous process that died without running its disconnect handlers.
   * Sets are rebuilt as clients connect.
   */
  async onModuleInit(): Promise<void> {
    const client = this.redis?.getClient?.();
    if (!client) return;
    try {
      const keys = await client.keys(`${ChatGateway.PRESENCE_KEY_PREFIX}*`);
      if (keys.length > 0) {
        await client.del(...keys);
        this.logger.log(`Cleared ${keys.length} stale presence set(s) at startup`);
      }
    } catch {
      // Non-blocking: presence also self-heals via the per-key TTL.
    }
  }

  private async addUserToRedisPresence(circleIds: string[], userId: string): Promise<void> {
    const client = this.redis?.getClient?.();
    if (!client || circleIds.length === 0) return;
    try {
      await Promise.all(
        circleIds.map(async (cid) => {
          const key = this.getPresenceSetKey(cid);
          await client.sadd(key, userId);
          await client.expire(key, ChatGateway.PRESENCE_TTL_SECONDS);
        }),
      );
    } catch {
      // Non-blocking Redis fallback
    }
  }

  private async removeUserFromRedisPresence(circleIds: string[], userId: string): Promise<void> {
    const client = this.redis?.getClient?.();
    if (!client || circleIds.length === 0) return;
    try {
      await Promise.all(circleIds.map((cid) => client.srem(this.getPresenceSetKey(cid), userId)));
    } catch {
      // Non-blocking Redis fallback
    }
  }

  /**
   * Handle user socket connection & presence activation
   */
  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        (client.handshake.headers?.authorization?.startsWith('Bearer ')
          ? client.handshake.headers.authorization.slice(7)
          : client.handshake.headers?.authorization);

      if (!token) {
        this.logger.debug(`Socket connection rejected (missing token): ${client.id}`);
        client.disconnect();
        return;
      }

      const secret = requireJwtSecret(this.configService, 'JWT_ACCESS_SECRET');
      const payload = await this.jwtService.verifyAsync(token, { secret });
      const userId = payload.sub;
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          isActivated: true,
          deletedAt: true,
          suspendedAt: true,
          sessionsValidAfter: true,
          profile: { select: { displayName: true, avatarUrl: true } },
        },
      });
      if (!user || !user.isActivated || user.deletedAt || user.suspendedAt ||
          (user.sessionsValidAfter && payload.sessionRevision !== user.sessionsValidAfter.getTime()) ||
          payload.adminPortal) {
        client.disconnect();
        return;
      }

      client.data.user = payload;
      client.data.userId = userId;
      client.data.displayName = user.profile?.displayName || payload.email?.split('@')[0] || 'Thành viên';
      client.data.avatarUrl = user.profile?.avatarUrl || null;

      // Join personal room
      void client.join(`user:${userId}`);

      // Track active socket in presence map and detect offline -> online transition
      const wasOffline = !this.userSockets.has(userId) || this.userSockets.get(userId)!.size === 0;
      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);

      // Join all circle rooms user is an ACTIVE member of and cache circleIds on client.data
      const memberships = await this.prisma.circleMember.findMany({
        where: { userId, status: MemberStatus.ACTIVE },
        select: { circleId: true },
      });
      const circleIds = memberships.map((m) => m.circleId);
      client.data.circleIds = circleIds;

      for (const circleId of circleIds) {
        void client.join(`circle:${circleId}`);
        if (wasOffline) {
          client.to(`circle:${circleId}`).emit('presence:user-status', {
            userId,
            status: 'ONLINE',
            timestamp: new Date().toISOString(),
          });
        }
      }

      if (wasOffline) {
        await this.addUserToRedisPresence(circleIds, userId);
      }

      this.logger.debug(
        `Socket connected: ${client.id} (user: ${userId}, circles: ${circleIds.length})`,
      );
    } catch (err: any) {
      this.logger.debug(`Socket authentication failed for ${client.id}: ${err.message}`);
      client.disconnect();
    }
  }

  /**
   * Handle socket disconnect & presence deactivation (0 DB queries using cached client.data.circleIds)
   */
  async handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    if (userId && this.userSockets.has(userId)) {
      const socketSet = this.userSockets.get(userId)!;
      socketSet.delete(client.id);

      if (socketSet.size === 0) {
        this.userSockets.delete(userId);
        const circleIds: string[] = Array.isArray(client.data.circleIds)
          ? client.data.circleIds
          : [];

        await this.removeUserFromRedisPresence(circleIds, userId);

        const timestamp = new Date().toISOString();
        for (const circleId of circleIds) {
          this.server?.to(`circle:${circleId}`).emit('presence:user-status', {
            userId,
            status: 'OFFLINE',
            timestamp,
          });
        }
      }
    }
    this.logger.debug(`Socket disconnected: ${client.id}`);
  }

  /**
   * Subscribe to circle presence queries: returns list of online user IDs in the circle
   */
  @SubscribeMessage('presence:get-circle-online')
  async handleGetCircleOnline(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { circleId: string },
  ) {
    if (!data?.circleId) return { success: false, error: 'circleId required' };
    const userId = client.data.userId;
    if (!userId) return { success: false, error: 'Unauthorized' };

    const circleRoom = `circle:${data.circleId}`;
    const hasRoomInfo = client.rooms instanceof Set || Array.isArray(client.data?.circleIds);
    const inCircle = Boolean(
      client.rooms?.has(circleRoom) ||
      (Array.isArray(client.data?.circleIds) && client.data.circleIds.includes(data.circleId)),
    );

    if (hasRoomInfo && !inCircle) {
      return { success: false, error: 'Forbidden: You are not a member of this circle' };
    }

    if (inCircle) {
      const onlineSet = new Set<string>([userId]);

      const redisClient = this.redis?.getClient?.();
      if (redisClient?.smembers) {
        try {
          const redisMembers = await redisClient.smembers(this.getPresenceSetKey(data.circleId));
          for (const uid of redisMembers) {
            if (uid) onlineSet.add(uid);
          }
        } catch {
          // Non-blocking fallback
        }
      }

      if (this.server?.in) {
        try {
          const roomSockets = await this.server.in(circleRoom).fetchSockets();
          for (const s of roomSockets) {
            const uid = s.data?.userId;
            if (typeof uid === 'string' && uid) {
              onlineSet.add(uid);
            }
          }
        } catch {
          // Fallback to local map
        }
      }

      return {
        success: true,
        circleId: data.circleId,
        onlineUserIds: Array.from(onlineSet),
      };
    }

    // Legacy fallback when socket room/data cache was not populated
    const members = await this.prisma.circleMember.findMany({
      where: { circleId: data.circleId, status: MemberStatus.ACTIVE },
      select: { userId: true },
    });

    const isMember = members.some((m) => m.userId === userId);
    if (!isMember) {
      return { success: false, error: 'Forbidden: You are not a member of this circle' };
    }

    const onlineUserIds = members
      .map((m) => m.userId)
      .filter((uid) => this.userSockets.has(uid) && this.userSockets.get(uid)!.size > 0);

    return {
      success: true,
      circleId: data.circleId,
      onlineUserIds,
    };
  }

  @SubscribeMessage('chat:join-channel')
  async handleJoinChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: string },
  ) {
    if (!data?.channelId) return { success: false, error: 'Channel ID required' };
    const userId = client.data.userId;
    if (!userId) return { success: false, error: 'Unauthorized' };

    const channel = await this.prisma.channel.findUnique({
      where: { id: data.channelId },
      include: {
        circle: {
          include: {
            members: {
              where: { userId, status: MemberStatus.ACTIVE },
            },
          },
        },
      },
    });

    if (channel && channel.circle.members.length > 0) {
      void client.join(`channel:${data.channelId}`);
      this.logger.debug(`User ${userId} joined room channel:${data.channelId}`);
      return { success: true, channelId: data.channelId };
    }

    return { success: false, error: 'Not a member of this circle' };
  }

  @SubscribeMessage('chat:leave-channel')
  handleLeaveChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: string },
  ) {
    if (data?.channelId) {
      void client.leave(`channel:${data.channelId}`);
      this.logger.debug(`User ${client.data.userId || client.id} left room channel:${data.channelId}`);
      return { success: true, channelId: data.channelId };
    }
    return { success: false, error: 'Channel ID required' };
  }

  @SubscribeMessage('chat:typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: string; isTyping: boolean; userName?: string },
  ) {
    const userId = client.data.userId;
    if (!data?.channelId || !userId) return;
    if (!client.rooms.has(`channel:${data.channelId}`)) return;

    const resolvedName =
      data.userName?.trim() ||
      client.data.displayName ||
      client.data.user?.email?.split('@')[0] ||
      'Thành viên';

    client.to(`channel:${data.channelId}`).emit('chat:user-typing', {
      channelId: data.channelId,
      userId,
      userName: resolvedName,
      isTyping: !!data.isTyping,
    });
  }

  broadcastNewMessage(channelId: string, message: any) {
    if (this.server) {
      this.server.to(`channel:${channelId}`).emit('chat:message', message);
    }
  }

  @SubscribeMessage('chat:read')
  async handleMessageRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: string; messageId: string },
  ) {
    const userId = client.data.userId;
    if (!userId || !data?.channelId || !data?.messageId) return;

    // O(1) membership verification via joined channel room
    if (!client.rooms?.has(`channel:${data.channelId}`)) {
      return;
    }

    try {
      const receipt = await this.prisma.messageReceipt.upsert({
        where: {
          messageId_userId: { messageId: data.messageId, userId },
        },
        update: {
          readAt: new Date(),
        },
        create: {
          messageId: data.messageId,
          userId,
          readAt: new Date(),
        },
      });

      const reader = {
        userId,
        displayName: client.data.displayName || client.data.user?.email?.split('@')[0] || 'Member',
        avatarUrl: client.data.avatarUrl || null,
        readAt: receipt.readAt.toISOString(),
      };

      this.server?.to(`channel:${data.channelId}`).emit('chat:user-read', {
        channelId: data.channelId,
        messageId: data.messageId,
        reader,
      });
    } catch (err: any) {
      this.logger.debug(`Error handling socket chat:read: ${err.message}`);
    }
  }

  broadcastMessageRead(channelId: string, messageId: string, reader: any) {
    if (this.server) {
      this.server.to(`channel:${channelId}`).emit('chat:user-read', {
        channelId,
        messageId,
        reader,
      });
    }
  }

  broadcastReaction(channelId: string, payload: any) {
    if (this.server) {
      this.server.to(`channel:${channelId}`).emit('chat:reaction', payload);
    }
  }

  broadcastPinMessage(channelId: string, payload: any) {
    if (this.server) {
      this.server.to(`channel:${channelId}`).emit('chat:pin', payload);
    }
  }

  broadcastUnpinMessage(channelId: string, payload: any) {
    if (this.server) {
      this.server.to(`channel:${channelId}`).emit('chat:unpin', payload);
    }
  }

  @SubscribeMessage('circle:update-theme')
  async handleUpdateCircleTheme(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { circleId: string; themeColor: string },
  ) {
    const userId = client.data.userId;
    if (!userId || !data?.circleId || !data?.themeColor) return;
    const member = await this.prisma.circleMember.findFirst({
      where: { circleId: data.circleId, userId, status: MemberStatus.ACTIVE },
      select: { id: true },
    });
    if (!member) return;
    this.server?.to(`circle:${data.circleId}`).emit('circle:theme_updated', {
      circleId: data.circleId,
      themeColor: data.themeColor,
    });
  }

  /**
   * Revokes all realtime Circle & Channel rooms from a user who left or was removed.
   */
  async revokeUserFromCircle(
    circleId: string,
    userId: string,
    reason: 'REMOVED' | 'LEFT' = 'REMOVED',
    circleName?: string,
  ) {
    if (!this.server) return;
    try {
      const channels = await this.prisma.channel.findMany({
        where: { circleId },
        select: { id: true },
      });
      const sockets = await this.server.in(`user:${userId}`).fetchSockets();
      for (const socket of sockets) {
        socket.leave(`circle:${circleId}`);
        if (Array.isArray(socket.data?.circleIds)) {
          socket.data.circleIds = socket.data.circleIds.filter((id: string) => id !== circleId);
        }
        for (const ch of channels) {
          socket.leave(`channel:${ch.id}`);
        }
      }
      await this.removeUserFromRedisPresence([circleId], userId);
      this.server.to(`user:${userId}`).emit('circle:membership-revoked', {
        circleId,
        reason,
        ...(circleName ? { circleName } : {}),
      });
    } catch (err: any) {
      this.logger.warn(`Failed to revoke socket rooms for user ${userId} in circle ${circleId}: ${err?.message}`);
    }
  }

  /**
   * Grants realtime Circle room access to connected sockets when a user joins or is re-added.
   */
  async grantUserToCircle(circleId: string, userId: string) {
    if (!this.server) return;
    try {
      const sockets = await this.server.in(`user:${userId}`).fetchSockets();
      for (const socket of sockets) {
        socket.join(`circle:${circleId}`);
        if (Array.isArray(socket.data?.circleIds) && !socket.data.circleIds.includes(circleId)) {
          socket.data.circleIds.push(circleId);
        }
      }
      if (this.isUserOnline(userId)) {
        await this.addUserToRedisPresence([circleId], userId);
      }
      this.server.to(`user:${userId}`).emit('circle:membership-granted', { circleId });
    } catch (err: any) {
      this.logger.warn(`Failed to grant socket room for user ${userId} in circle ${circleId}: ${err?.message}`);
    }
  }

  /**
   * Notifies all connected ACTIVE members in a Circle that membership/roles/requests changed.
   */
  emitCircleMembersUpdated(circleId: string, reason: string) {
    if (!this.server) return;
    this.server.to(`circle:${circleId}`).emit('circle:members-updated', { circleId, reason });
  }

  broadcastWheelSpun(circleId: string, payload: any) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:wheel-spun', payload);
    }
  }

  broadcastWheelsUpdated(
    circleId: string,
    payload?: { circleId: string; wheelId?: string; action?: string },
  ) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:wheels-updated', payload || { circleId });
    }
  }

  broadcastLiveWheel(circleId: string, payload: any) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:live-wheel:started', payload);
    }
  }

  broadcastLiveWheelStageCreated(circleId: string, payload: any) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:live-wheel:stage-created', payload);
    }
  }

  broadcastLiveWheelParticipants(circleId: string, payload: any) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:live-wheel:participants-updated', payload);
    }
  }

  broadcastLiveWheelUpdated(circleId: string, payload: any) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:live-wheel:updated', payload);
    }
  }

  broadcastLiveWheelCelebrationDismissed(circleId: string, payload?: any) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:live-wheel:celebration-dismissed', payload || { circleId });
    }
  }

  broadcastLiveWheelClosed(circleId: string) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:live-wheel:closed', { circleId });
      this.server.to('circle:' + circleId).emit('circle:live-wheel:stage-closed', { circleId });
    }
  }
  broadcastAnonymousPostReaction(circleId: string, payload: any) {
    if (this.server) {
      this.server.to('circle:' + circleId).emit('circle:anonymous-post-reaction-updated', payload);
    }
  }
  broadcastCalendarEventRsvp(circleId: string, payload: any) {
    if (this.server) {
      this.server.to(`circle:${circleId}`).emit('circle:calendar-event-rsvp-updated', payload);
    }
  }

  broadcastCalendarEventChanged(
    circleId: string,
    payload: { eventId: string; circleId: string; action: 'CREATED' | 'UPDATED' | 'CANCELLED' | 'DELETED' },
  ) {
    if (this.server) {
      this.server.to(`circle:${circleId}`).emit('circle:calendar-event-updated', payload);
    }
  }

  broadcastCircleTheme(circleId: string, payload: { circleId: string; themeColor: string }) {
    if (this.server) {
      this.server.to(`circle:${circleId}`).emit('circle:theme_updated', payload);
    }
  }

  // ===========================================================================
  // FEATURE-SCOPED ROOMS (H2: location & sheet:<id>)
  // ===========================================================================

  private isValidFeatureName(feature: unknown): feature is string {
    return typeof feature === 'string' && (feature === 'location' || /^sheet:[\w-]{1,64}$/.test(feature));
  }

  private getFeatureRoom(circleId: string, feature: string): string {
    return `circle:${circleId}:feature:${feature}`;
  }

  @SubscribeMessage('circle:join-feature')
  async handleJoinFeature(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { circleId: string; feature: string },
  ) {
    const userId = client.data?.userId;
    if (!userId || !data?.circleId || !this.isValidFeatureName(data.feature)) {
      return { success: false, error: 'Invalid circleId or feature' };
    }

    const circleRoom = `circle:${data.circleId}`;
    let isMember = Boolean(
      client.rooms?.has(circleRoom) ||
      (Array.isArray(client.data?.circleIds) && client.data.circleIds.includes(data.circleId)),
    );

    if (!isMember) {
      const membership = await this.prisma.circleMember.findFirst?.({
        where: { circleId: data.circleId, userId, status: MemberStatus.ACTIVE },
        select: { id: true },
      });
      isMember = Boolean(membership);
    }

    if (!isMember) {
      return { success: false, error: 'Forbidden' };
    }

    const room = this.getFeatureRoom(data.circleId, data.feature);
    void client.join(room);
    this.featureSubscribersActive = true;
    return { success: true, room };
  }

  @SubscribeMessage('circle:leave-feature')
  handleLeaveFeature(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { circleId: string; feature: string },
  ) {
    if (!data?.circleId || !this.isValidFeatureName(data.feature)) {
      return { success: false, error: 'Invalid circleId or feature' };
    }
    const room = this.getFeatureRoom(data.circleId, data.feature);
    void client.leave(room);
    return { success: true, room };
  }

  private emitToFeatureRoom(circleId: string, feature: string, event: string, payload: any) {
    if (!this.server) return;
    const featureRoom = this.getFeatureRoom(circleId, feature);
    if (this.featureSubscribersActive) {
      this.server.to(featureRoom).emit(event, payload);
      return;
    }
    // Fallback compatibility when no client has opted into feature-scoped rooms yet
    this.server.to([featureRoom, `circle:${circleId}`]).emit(event, payload);
  }

  // ===========================================================================
  // CIRCLE TOOLS REALTIME BROADCASTS (MODULE 7.2)
  // ===========================================================================

  broadcastSheetCellUpdated(circleId: string, payload: any) {
    const sheetId = payload?.sheetId || payload?.id;
    if (sheetId) {
      this.emitToFeatureRoom(circleId, `sheet:${sheetId}`, 'circle:sheet-cell-updated', payload);
      return;
    }
    this.server?.to(`circle:${circleId}`).emit('circle:sheet-cell-updated', payload);
  }

  broadcastSheetStructureUpdated(circleId: string, payload: any) {
    const sheetId = payload?.sheetId || payload?.id;
    if (sheetId) {
      this.emitToFeatureRoom(circleId, `sheet:${sheetId}`, 'circle:sheet-structure-updated', payload);
      return;
    }
    this.server?.to(`circle:${circleId}`).emit('circle:sheet-structure-updated', payload);
  }

  broadcastSheetDeleted(circleId: string, payload: any) {
    const sheetId = payload?.sheetId || payload?.id;
    if (sheetId) {
      this.emitToFeatureRoom(circleId, `sheet:${sheetId}`, 'circle:sheet-deleted', payload);
      return;
    }
    this.server?.to(`circle:${circleId}`).emit('circle:sheet-deleted', payload);
  }

  broadcastLiveLocationUpdated(circleId: string, payload: any) {
    this.emitToFeatureRoom(circleId, 'location', 'circle:location-updated', payload);
  }

  broadcastLiveLocationStopped(circleId: string, payload: any) {
    this.emitToFeatureRoom(circleId, 'location', 'circle:location-stopped', payload);
  }

  broadcastMeetingPointUpdated(circleId: string, payload: any) {
    this.emitToFeatureRoom(circleId, 'location', 'circle:meeting-point-updated', payload);
  }

  broadcastPollCreated(circleId: string, payload: any) {
    if (this.server) {
      this.server.to(`circle:${circleId}`).emit('circle:poll-created', payload);
    }
  }

  broadcastPollUpdated(circleId: string, pollId: string) {
    this.server?.to(`circle:${circleId}`).emit('circle:poll-updated', { circleId, pollId });
  }

  broadcastPollVoted(circleId: string, payload: any) {
    if (this.server) {
      this.server.to(`circle:${circleId}`).emit('circle:poll-voted', payload);
    }
  }

  broadcastPollClosed(circleId: string, payload: any) {
    if (this.server) {
      this.server.to(`circle:${circleId}`).emit('circle:poll-closed', payload);
    }
  }

  broadcastPollDeleted(circleId: string, payload: any) {
    if (this.server) {
      this.server.to(`circle:${circleId}`).emit('circle:poll-deleted', payload);
    }
  }

  broadcastMessageUpdated(channelId: string, message: any) {
    if (this.server) {
      this.server.to(`channel:${channelId}`).emit('chat:message-updated', message);
    }
  }

  broadcastMessageRecalled(channelId: string, messageId: string, message: any) {
    if (this.server) {
      this.server.to(`channel:${channelId}`).emit('chat:message-recalled', { channelId, messageId, message });
    }
  }

  broadcastMediaHubChanged(circleId: string, change: { messageId?: string; channelId?: string; albumId?: string; photoId?: string }) {
    this.server?.to(`circle:${circleId}`).emit('circle:media-hub-changed', { ...change, circleId });
  }

  broadcastChannelCleared(channelId: string, payload: { channelId: string; mode: string; clearedBy: string }) {
    if (this.server) {
      this.server.to(`channel:${channelId}`).emit('chat:channel-cleared', payload);
    }
  }

  broadcastMomentNew(circleIds: readonly string[], moment: any) {
    if (!this.server) return;
    for (const circleId of new Set(circleIds)) {
      this.server.to(`circle:${circleId}`).emit('moment:new', moment);
    }
  }

  broadcastMomentDeleted(circleIds: readonly string[], momentId: string) {
    if (!this.server) return;
    for (const circleId of new Set(circleIds)) {
      this.server.to(`circle:${circleId}`).emit('moment:deleted', { momentId });
    }
  }

  broadcastMomentReaction(
    circleIds: readonly string[],
    payload: { momentId: string; userId: string; emoji: string; reacted: boolean },
  ) {
    if (!this.server) return;
    for (const circleId of new Set(circleIds)) {
      this.server.to(`circle:${circleId}`).emit('moment:reaction', payload);
    }
  }

  /**
   * Send realtime notification to specific user
   */
  sendNotificationToUser(userId: string, payload: { notification: any; unreadCount: number }) {
    if (this.server) {
      this.server.to(`user:${userId}`).emit('notification:new', payload);
    }
  }

  /**
   * Sync unread notification count to specific user
   */
  sendUnreadCountToUser(userId: string, unreadCount: number) {
    if (this.server) {
      this.server.to(`user:${userId}`).emit('notification:unread_count', { unreadCount });
    }
  }

  /**
   * Helper to check if a user is currently online
   */
  isUserOnline(userId: string): boolean {
    return (this.userSockets.get(userId)?.size ?? 0) > 0;
  }
}
