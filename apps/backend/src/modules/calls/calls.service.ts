import { createHmac, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MemberStatus, Prisma } from '@prisma/client';
import { DEFAULT_MAX_CALL_PARTICIPANTS } from '@circle/shared';
import { PrismaService } from '../../database/prisma.service';
import { NotificationEventsService } from '../notifications/notification-events.service';
import {
  CallType,
  CallStatus,
  NotificationType,
  IceServerConfig,
  IceServersResponse,
  InitiateCallResponse,
  CallSessionDetailEntity,
  CallParticipantEntity,
  MemberRole,
  MessageEntity,
  MessageType,
  GlobalRole,
} from '@circle/types';

const PARTICIPANT_INCLUDE = {
  member: {
    include: {
      user: {
        select: {
          id: true,
          email: true,
          profile: { select: { displayName: true, avatarUrl: true } },
        },
      },
    },
  },
} satisfies Prisma.CallParticipantInclude;

const CIRCLE_SELECT = { id: true, name: true, avatarUrl: true } satisfies Prisma.CircleSelect;

const ACTIVE_SESSION_INCLUDE = {
  circle: { select: CIRCLE_SELECT },
  participants: { where: { leftAt: null }, include: PARTICIPANT_INCLUDE },
} satisfies Prisma.CallSessionInclude;

type ParticipantRow = Prisma.CallParticipantGetPayload<{ include: typeof PARTICIPANT_INCLUDE }>;
type SessionRow = Prisma.CallSessionGetPayload<{ include: typeof ACTIVE_SESSION_INCLUDE }>;

export interface JoinedCall {
  circleId: string;
  participant: CallParticipantEntity;
  participantUserIds: string[];
}

@Injectable()
export class CallsService implements OnModuleInit {
  private readonly logger = new Logger(CallsService.name);
  private warnedMissingTurn = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Optional() private readonly notificationEvents?: NotificationEventsService,
  ) {}

  onModuleInit() {
    const turnUrl = this.configService.get<string>('TURN_SERVER_URL')?.trim();
    const turnSecret = this.configService.get<string>('TURN_AUTH_SECRET')?.trim();
    const turnUsername = this.configService.get<string>('TURN_USERNAME')?.trim();
    const turnCredential = this.configService.get<string>('TURN_CREDENTIAL')?.trim();
    const hasTurn = Boolean(turnUrl && (turnSecret || (turnUsername && turnCredential)));
    if (!hasTurn) {
      this.warnIfTurnMissingInProd();
    }
  }

  private warnIfTurnMissingInProd(): void {
    if (this.warnedMissingTurn) return;
    const nodeEnv = this.configService.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
    if (nodeEnv === 'production') {
      this.warnedMissingTurn = true;
      this.logger.warn(
        'TURN server is not configured in production (set TURN_SERVER_URL and TURN_AUTH_SECRET or TURN_USERNAME/TURN_CREDENTIAL). WebRTC calls behind strict NAT or firewalls may fail.',
      );
    }
  }

  private getMaxMeshParticipants(): number {
    const raw = this.configService.get<string | number>('MAX_MESH_PARTICIPANTS');
    const parsed = typeof raw === 'number' ? raw : Number(raw);
    if (Number.isInteger(parsed) && parsed > 0) {
      return parsed;
    }
    return DEFAULT_MAX_CALL_PARTICIPANTS;
  }

  /**
   * Serializes joins and leaves of one call. Without the row lock two requests could both take the
   * last place, or a member could join a call that is just being closed.
   */
  private async lockCallSession(tx: Prisma.TransactionClient, callSessionId: string) {
    await tx.$queryRaw`SELECT id FROM "CallSession" WHERE id = ${callSessionId} FOR UPDATE`;
    return tx.callSession.findUnique({ where: { id: callSessionId } });
  }

  private async addParticipant(
    tx: Prisma.TransactionClient,
    callSessionId: string,
    memberId: string,
  ): Promise<ParticipantRow> {
    const active = await tx.callParticipant.findFirst({
      where: { callSessionId, memberId, leftAt: null },
      include: PARTICIPANT_INCLUDE,
    });
    if (active) return active;

    const maxParticipants = this.getMaxMeshParticipants();
    const activeCount = await tx.callParticipant.count({ where: { callSessionId, leftAt: null } });
    if (activeCount >= maxParticipants) {
      throw new BadRequestException({
        message: `Call is full. Maximum ${maxParticipants} participants allowed in a mesh call.`,
        code: 'CALL_FULL',
      });
    }
    return tx.callParticipant.create({
      data: { callSessionId, memberId, joinedAt: new Date() },
      include: PARTICIPANT_INCLUDE,
    });
  }

  /**
   * Retrieves STUN/TURN ICE server configurations from environment.
   */
  getIceServers(): IceServersResponse {
    const stunUrl =
      this.configService.get<string>('STUN_SERVER_URL') ||
      'stun:stun.l.google.com:19302';
    const turnUrl = this.configService.get<string>('TURN_SERVER_URL')?.trim();
    const turnSecret = this.configService.get<string>('TURN_AUTH_SECRET')?.trim();
    const turnUsername = this.configService.get<string>('TURN_USERNAME')?.trim();
    const turnCredential = this.configService.get<string>('TURN_CREDENTIAL')?.trim();

    const turnUrls = turnUrl?.split(',').map((url) => url.trim()) ?? [];
    const iceServers: IceServerConfig[] = [{ urls: stunUrl }];

    if (turnUrl && turnSecret) {
      const expiresAt = Math.floor(Date.now() / 1000) + 3600;
      const username = `${expiresAt}:${randomUUID()}`;
      iceServers.push({
        urls: turnUrls,
        username,
        credential: createHmac('sha1', turnSecret).update(username).digest('base64'),
      });
    } else if (turnUrl && turnUsername && turnCredential) {
      iceServers.push({
        urls: turnUrls,
        username: turnUsername,
        credential: turnCredential,
      });
    } else {
      this.warnIfTurnMissingInProd();
    }

    return { iceServers };
  }

  /**
   * Initiates a new call session or joins an ongoing active call in a circle.
   */
  async initiateCall(
    userId: string,
    circleId: string,
    callType: CallType = CallType.AUDIO,
  ): Promise<InitiateCallResponse> {
    const member = await this.prisma.circleMember.findFirst({
      where: { circleId, userId, status: MemberStatus.ACTIVE },
    });
    if (!member) {
      throw new ForbiddenException('Bạn không phải là thành viên của Vòng tròn này');
    }

    const { callSessionId, isNewCall } = await this.prisma.$transaction(async (tx) => {
      // Two members who press "call" together must end up in the same session.
      await tx.$queryRaw`SELECT id FROM "Circle" WHERE id = ${circleId} FOR NO KEY UPDATE`;
      const running = await tx.callSession.findFirst({
        where: { circleId, status: CallStatus.ACTIVE },
        select: { id: true },
      });
      const locked = running ? await this.lockCallSession(tx, running.id) : null;
      const isRunning = locked?.status === CallStatus.ACTIVE;
      const session = isRunning
        ? locked
        : await tx.callSession.create({
            data: { circleId, callType, status: CallStatus.ACTIVE, startedAt: new Date() },
          });
      await this.addParticipant(tx, session.id, member.id);
      return { callSessionId: session.id, isNewCall: !isRunning };
    });
    if (isNewCall) this.logger.log(`Created new call session ${callSessionId} in circle ${circleId}`);

    return {
      callSession: await this.getCallSessionDetail(callSessionId),
      iceServers: this.getIceServers().iceServers,
      isNewCall,
    };
  }

  /**
   * Joins an existing active call session.
   */
  async joinCall(userId: string, callSessionId: string): Promise<JoinedCall> {
    return this.prisma.$transaction(async (tx) => {
      const session = await this.lockCallSession(tx, callSessionId);
      if (!session || session.status !== CallStatus.ACTIVE) {
        throw new NotFoundException({
          message: 'Cuộc gọi không tồn tại hoặc đã kết thúc',
          code: 'CALL_ENDED',
        });
      }

      const member = await tx.circleMember.findFirst({
        where: { circleId: session.circleId, userId, status: MemberStatus.ACTIVE },
      });
      if (!member) {
        throw new ForbiddenException({
          message: 'Bạn không phải là thành viên của Vòng tròn này',
          code: 'FORBIDDEN',
        });
      }

      const participant = await this.addParticipant(tx, callSessionId, member.id);
      const present = await tx.callParticipant.findMany({
        where: { callSessionId, leftAt: null },
        select: { member: { select: { userId: true } } },
      });
      return {
        circleId: session.circleId,
        participant: this.mapParticipantToEntity(participant),
        participantUserIds: [...new Set(present.map((row) => row.member.userId))],
      };
    });
  }

  /** Calls that still list participants, used to find members whose client is gone. */
  async listActiveParticipants(joinedBefore: Date): Promise<Array<{ callSessionId: string; userId: string }>> {
    const rows = await this.prisma.callParticipant.findMany({
      where: { leftAt: null, joinedAt: { lt: joinedBefore }, callSession: { status: CallStatus.ACTIVE } },
      select: { callSessionId: true, member: { select: { userId: true } } },
    });
    return rows.map(({ callSessionId, member }) => ({ callSessionId, userId: member.userId }));
  }

  /**
   * Leaves an active call session.
   */
  async leaveCall(
    userId: string,
    callSessionId: string,
  ): Promise<{
    success: boolean;
    callSessionId: string;
    circleId: string;
    isCallEnded: boolean;
    endedAt?: string;
    summaryMessage?: MessageEntity | null;
  }> {
    const { session, endedAt, wasRunning } = await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockCallSession(tx, callSessionId);
      if (!locked) throw new NotFoundException('Cuộc gọi không tồn tại');
      if (locked.status === CallStatus.ENDED) {
        return { session: locked, endedAt: locked.endedAt ?? new Date(), wasRunning: false };
      }

      // A member removed from the Circle must still be able to free their place.
      const member = await tx.circleMember.findFirst({ where: { circleId: locked.circleId, userId } });
      if (!member) throw new ForbiddenException('Bạn không thuộc Vòng tròn này');

      const now = new Date();
      await tx.callParticipant.updateMany({
        where: { callSessionId, memberId: member.id, leftAt: null },
        data: { leftAt: now },
      });
      const remaining = await tx.callParticipant.count({ where: { callSessionId, leftAt: null } });
      if (remaining > 0) return { session: locked, endedAt: null, wasRunning: true };

      await tx.callSession.updateMany({
        where: { id: callSessionId, status: CallStatus.ACTIVE },
        data: { status: CallStatus.ENDED, endedAt: now },
      });
      return { session: locked, endedAt: now, wasRunning: true };
    });

    return {
      success: true,
      callSessionId,
      circleId: session.circleId,
      isCallEnded: endedAt !== null,
      endedAt: endedAt?.toISOString(),
      summaryMessage: endedAt && wasRunning ? await this.publishCallEnd(session, endedAt, userId) : null,
    };
  }

  /** Runs once per call, for the request that closed it. */
  private async publishCallEnd(
    session: { id: string; circleId: string; callType: string; startedAt: Date },
    endedAt: Date,
    userId: string,
  ) {
    const summaryMessage = await this.createCallSummaryMessage(
      session.circleId,
      session.id,
      session.callType,
      session.startedAt,
      endedAt,
      userId,
    );
    await this.notifyMissedCall(session);
    return summaryMessage;
  }

  private async notifyMissedCall(session: { id: string; circleId: string; startedAt: Date }) {
    if (!this.notificationEvents) return;
    try {
      const participants = await this.prisma.callParticipant.findMany({
        where: { callSessionId: session.id },
        orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }],
        select: { member: { select: { userId: true } } },
      });
      const attended = [...new Set(participants.map(({ member }) => member.userId))];
      if (attended.length !== 1) return;

      await this.notificationEvents.notifyCircle({
        circleId: session.circleId,
        actorId: attended[0]!,
        targetId: session.id,
        type: NotificationType.CALL_MISSED,
        membershipAt: session.startedAt,
      });
    } catch (error) {
      this.logger.warn(`Could not notify missed Circle call ${session.id}: ${String(error)}`);
    }
  }

  /**
   * Automatically creates a call summary message in the primary circle text channel.
   */
  private async createCallSummaryMessage(
    circleId: string,
    callSessionId: string,
    callType: CallType | string,
    startedAt: Date,
    endedAt: Date,
    fallbackUserId?: string,
  ): Promise<MessageEntity | null> {
    try {
      const channel = await this.prisma.channel.findFirst({
        where: { circleId, type: 'TEXT' },
        orderBy: { createdAt: 'asc' },
      });
      if (!channel) return null;

      let member = fallbackUserId
        ? await this.prisma.circleMember.findFirst({
            where: { circleId, userId: fallbackUserId, status: MemberStatus.ACTIVE },
          })
        : null;

      if (!member) {
        member = await this.prisma.circleMember.findFirst({
          where: { circleId, status: MemberStatus.ACTIVE },
          orderBy: { role: 'asc' },
        });
      }

      if (!member) return null;

      const durationSeconds = Math.max(
        0,
        Math.round((endedAt.getTime() - new Date(startedAt).getTime()) / 1000),
      );

      const summaryPayload = {
        type: 'CALL_SUMMARY',
        callSessionId,
        callType,
        durationSeconds,
        startedAt: new Date(startedAt).toISOString(),
        endedAt: endedAt.toISOString(),
      };

      const rawMessage = await this.prisma.message.create({
        data: {
          channelId: channel.id,
          memberId: member.id,
          type: 'TEXT',
          content: `[CALL_SUMMARY]:${JSON.stringify(summaryPayload)}`,
        },
        include: {
          sender: { include: { user: { include: { profile: true } } } },
          replyTo: { include: { sender: { include: { user: { include: { profile: true } } } } } },
          reactions: { include: { member: { include: { user: { include: { profile: true } } } } } },
          pinnedRecord: true,
          receipts: { include: { user: { include: { profile: true } } } },
        },
      });

      return {
        id: rawMessage.id,
        channelId: rawMessage.channelId,
        memberId: rawMessage.memberId,
        type: rawMessage.type as MessageType,
        content: rawMessage.content,
        fileUrl: rawMessage.fileUrl,
        fileName: rawMessage.fileName,
        fileSize: rawMessage.fileSize,
        audioDuration: rawMessage.audioDuration,
        replyToId: rawMessage.replyToId,
        sentAt: rawMessage.sentAt.toISOString(),
        updatedAt: rawMessage.updatedAt.toISOString(),
        sender: rawMessage.sender
          ? {
              id: rawMessage.sender.id,
              circleId: rawMessage.sender.circleId,
              userId: rawMessage.sender.userId,
              role: rawMessage.sender.role as MemberRole,
              nickname: rawMessage.sender.nickname,
              joinedAt: rawMessage.sender.joinedAt.toISOString(),
              updatedAt: rawMessage.sender.updatedAt.toISOString(),
              user: rawMessage.sender.user
                ? {
                    id: rawMessage.sender.user.id,
                    email: rawMessage.sender.user.email,
                    isActivated: rawMessage.sender.user.isActivated,
                    globalRole: rawMessage.sender.user.globalRole as GlobalRole,
                    createdAt: rawMessage.sender.user.createdAt.toISOString(),
                    updatedAt: rawMessage.sender.user.updatedAt.toISOString(),
                    profile: rawMessage.sender.user.profile
                      ? {
                          id: rawMessage.sender.user.profile.id,
                          userId: rawMessage.sender.user.profile.userId,
                          displayName: rawMessage.sender.user.profile.displayName,
                          avatarUrl: rawMessage.sender.user.profile.avatarUrl,
                          bio: rawMessage.sender.user.profile.bio,
                          dateOfBirth:
                            rawMessage.sender.user.profile.dateOfBirth?.toISOString() || null,
                          updatedAt: rawMessage.sender.user.profile.updatedAt.toISOString(),
                        }
                      : null,
                  }
                : undefined,
            }
          : undefined,
        reactions: [],
        reactionCounts: {},
        userReactions: [],
        isPinned: false,
      };
    } catch (error) {
      this.logger.error(`Error creating call summary message: ${String(error)}`);
      return null;
    }
  }

  /**
   * Ends an ongoing call session completely.
   */
  async endCall(
    userId: string,
    callSessionId: string,
  ): Promise<{
    success: boolean;
    callSessionId: string;
    circleId: string;
    endedAt: string;
    summaryMessage?: MessageEntity | null;
  }> {
    const session = await this.prisma.callSession.findUnique({
      where: { id: callSessionId },
    });

    if (!session) {
      throw new NotFoundException('Cuộc gọi không tồn tại');
    }

    const member = await this.prisma.circleMember.findFirst({
      where: { circleId: session.circleId, userId, status: MemberStatus.ACTIVE },
    });

    if (!member) {
      throw new ForbiddenException('Bạn không có quyền kết thúc cuộc gọi này');
    }

    if (session.status === CallStatus.ENDED) {
      return {
        success: true,
        callSessionId,
        circleId: session.circleId,
        endedAt: session.endedAt?.toISOString() || new Date().toISOString(),
      };
    }

    const endedAt = new Date();

    // Mark all participants left
    await this.prisma.callParticipant.updateMany({
      where: {
        callSessionId,
        leftAt: null,
      },
      data: {
        leftAt: endedAt,
      },
    });

    const updateResult = await this.prisma.callSession.updateMany({
      where: {
        id: callSessionId,
        status: CallStatus.ACTIVE,
      },
      data: {
        status: CallStatus.ENDED,
        endedAt,
      },
    });

    const summaryMessage =
      updateResult.count > 0 ? await this.publishCallEnd(session, endedAt, userId) : null;

    return {
      success: true,
      callSessionId,
      circleId: session.circleId,
      endedAt: endedAt.toISOString(),
      summaryMessage,
    };
  }

  /**
   * Retrieves active call session for a circle if currently running.
   */
  async getActiveCall(
    userId: string,
    circleId: string,
  ): Promise<CallSessionDetailEntity | null> {
    const isMember = await this.prisma.circleMember.findFirst({
      where: { circleId, userId, status: MemberStatus.ACTIVE },
    });

    if (!isMember) {
      throw new ForbiddenException('Bạn không thuộc Vòng tròn này');
    }

    const activeSession = await this.prisma.callSession.findFirst({
      where: {
        circleId,
        status: CallStatus.ACTIVE,
      },
      include: ACTIVE_SESSION_INCLUDE,
    });

    if (!activeSession) return null;

    return this.mapSessionToDetailEntity(activeSession);
  }

  /**
   * Retrieves past call sessions history in circle (UC12).
   */
  async getCallHistory(
    userId: string,
    circleId: string,
    limit: number = 20,
  ): Promise<CallSessionDetailEntity[]> {
    const isMember = await this.prisma.circleMember.findFirst({
      where: { circleId, userId, status: MemberStatus.ACTIVE },
    });

    if (!isMember) {
      throw new ForbiddenException('Bạn không thuộc Vòng tròn này');
    }

    const sessions = await this.prisma.callSession.findMany({
      where: { circleId },
      orderBy: { startedAt: 'desc' },
      take: Math.min(limit, 50),
      include: { ...ACTIVE_SESSION_INCLUDE, participants: { include: PARTICIPANT_INCLUDE } },
    });

    return sessions.map((s) => this.mapSessionToDetailEntity(s));
  }

  /**
   * Helper: fetches full session entity by ID.
   */
  async getCallSessionDetail(callSessionId: string): Promise<CallSessionDetailEntity> {
    const session = await this.prisma.callSession.findUnique({
      where: { id: callSessionId },
      include: ACTIVE_SESSION_INCLUDE,
    });

    if (!session) {
      throw new NotFoundException('Không tìm thấy phiên cuộc gọi');
    }

    return this.mapSessionToDetailEntity(session);
  }

  async getCallMutedUserIds(circleId: string): Promise<string[]> {
    const muted = await this.prisma.circleMember.findMany({
      where: {
        circleId,
        status: MemberStatus.ACTIVE,
        muteCalls: true,
      },
      select: { userId: true },
    });
    return muted.map((m) => m.userId);
  }

  private mapSessionToDetailEntity(raw: SessionRow): CallSessionDetailEntity {
    return {
      id: raw.id,
      circleId: raw.circleId,
      callType: raw.callType as CallType,
      status: raw.status as CallStatus,
      startedAt: raw.startedAt.toISOString(),
      endedAt: raw.endedAt ? raw.endedAt.toISOString() : null,
      circle: raw.circle
        ? {
            id: raw.circle.id,
            name: raw.circle.name,
            avatarUrl: raw.circle.avatarUrl,
          }
        : undefined,
      participants: raw.participants.map((participant) => this.mapParticipantToEntity(participant)),
    };
  }

  private mapParticipantToEntity(raw: ParticipantRow): CallParticipantEntity {
    return {
      id: raw.id,
      callSessionId: raw.callSessionId,
      memberId: raw.memberId,
      joinedAt: raw.joinedAt.toISOString(),
      leftAt: raw.leftAt ? raw.leftAt.toISOString() : null,
      member: raw.member
        ? {
            id: raw.member.id,
            userId: raw.member.userId,
            role: raw.member.role as MemberRole,
            nickname: raw.member.nickname,
            user: raw.member.user
              ? {
                  id: raw.member.user.id,
                  email: raw.member.user.email,
                  profile: raw.member.user.profile
                    ? {
                        displayName: raw.member.user.profile.displayName,
                        avatarUrl: raw.member.user.profile.avatarUrl,
                      }
                    : null,
                }
              : undefined,
          }
        : undefined,
    };
  }
}
