import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  Optional,
  forwardRef,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import { MemberStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { LiveSpinWheelDto, UpdateLiveWheelSettingsDto } from '../dto/circle-tools.dto';
import {
  LiveWheelSession,
  LiveWheelItem,
  LiveWheelParticipant,
  LiveWheelMessagePayload,
  MessageEntity,
} from '@circle/types';
import { ChatGateway } from '../../chat/chat.gateway';
import {
  CircleToolsSupportService,
  PUBLIC_TOOL_USER_SELECT,
  INTERNAL_CHAT_USER_SELECT,
  PASTEL_WHEEL_COLORS,
} from './circle-tools-support.service';
import { DecisionWheelService } from './decision-wheel.service';

@Injectable()
export class LiveWheelService implements OnModuleDestroy {
  private readonly logger = new Logger(LiveWheelService.name);
  private readonly spinTimers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly support: CircleToolsSupportService,
    @Inject(forwardRef(() => DecisionWheelService))
    private readonly decisionWheelService: DecisionWheelService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
  ) {}

  onModuleDestroy() {
    for (const timer of this.spinTimers.values()) {
      clearTimeout(timer);
    }
    this.spinTimers.clear();
  }

  private async ensureCanEditLiveWheel(
    circleId: string,
    userId: string,
    memberRole?: string,
    message = 'Chủ phòng đã khóa quyền chỉnh sửa nội dung vòng quay',
  ): Promise<void> {
    if (!this.support.activeLiveWheelSessions.has(circleId)) {
      await this.getActiveLiveWheel(circleId, userId);
    }
    if (!this.support.canEditLiveWheel(circleId, userId, memberRole)) {
      throw new ForbiddenException(message);
    }
  }

  // --- Live Wheel Spin (Synchronized Realtime Interactive Wheel for Group Chat) ---
  async getActiveLiveWheel(circleId: string, userId: string): Promise<LiveWheelSession | null> {
    await this.support.getMemberOrThrow(circleId, userId);
    let session = this.support.activeLiveWheelSessions.get(circleId);

    // If memory cache missed, attempt to reconstitute from latest LIVE_WHEEL message
    if (!session) {
      const liveMsg = await this.prisma.message.findFirst({
        where: {
          channel: { circleId },
          content: { startsWith: '[LIVE_WHEEL]:' },
        },
        orderBy: { sentAt: 'desc' },
      });
      if (liveMsg && liveMsg.content) {
        try {
          const payload: LiveWheelMessagePayload = JSON.parse(
            liveMsg.content.replace('[LIVE_WHEEL]:', '')
          );
          if (payload.stageStatus === 'finished' || payload.stageStatus === 'shared') {
            return null;
          }
          if (Date.now() - (payload.startedAt || 0) < 4 * 60 * 60 * 1000) {
            const wheels = await this.decisionWheelService.ensureFourWheels(circleId);
            const fourWheels = wheels.slice(0, 4);
            const wheelsList: LiveWheelItem[] = fourWheels.map((w, idx) => ({
              wheelId: w.id,
              wheelTitle: w.title || `Vòng ${idx + 1}`,
              initialOptions: (w.initialOptions as string[]) || (Array.isArray(w.options) ? w.options.map((o) => o.optionLabel) : []),
              options:
                w.options.length >= 2
                  ? w.options.map((o, oIdx) => ({
                      optionLabel: o.optionLabel,
                      color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
                    }))
                  : ['Phương án 1', 'Phương án 2'].map((lbl, oIdx) => ({
                      optionLabel: lbl,
                      color: PASTEL_WHEEL_COLORS[oIdx]!,
                    })),
              winningIndex: -1,
              winningOption: null,
            }));

            session = {
              id: payload.sessionId,
              circleId,
              creatorId: payload.creatorId,
              channelId: payload.channelId,
              wheelTitle: payload.wheelTitle || 'Vòng quay ngẫu nhiên',
              options: wheelsList[0]?.options || [],
              winningIndex: -1,
              winningOption: null,
              startedAt: payload.startedAt || Date.now(),
              durationMs: 6000,
              stageStatus: payload.stageStatus || 'idle',
              wheels: wheelsList,
              participants: payload.participants || [],
              spunBy: {
                userId: payload.creatorId,
                displayName: payload.creatorName,
                avatarUrl: payload.creatorAvatar || null,
              },
              messageId: liveMsg.id,
              allowMembersToEdit: Boolean(payload.allowMembersToEdit),
              resultsHistory: [],
            };
            this.support.activeLiveWheelSessions.set(circleId, session);
          }
        } catch (err) {
          this.logger.warn(`Failed to restore live wheel session from message: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    if (!session) return null;

    // Session stays active for 4 hours
    const elapsed = Date.now() - session.startedAt;
    if (elapsed > 4 * 60 * 60 * 1000) {
      this.support.activeLiveWheelSessions.delete(circleId);
      return null;
    }

    if (session.stageStatus === 'spinning' && elapsed >= (session.durationMs || 6000)) {
      session.stageStatus = 'idle';
      this.support.activeLiveWheelSessions.set(circleId, session);
    }

    return session;
  }



  async syncActiveLiveWheelFromDb(circleId: string): Promise<LiveWheelSession | null> {
    const liveSession = this.support.activeLiveWheelSessions.get(circleId);
    if (!liveSession || liveSession.stageStatus === 'finished') {
      return null;
    }
    const wheels = await this.decisionWheelService.ensureFourWheels(circleId);
    const fourWheels = wheels.slice(0, 4);
    liveSession.wheels = fourWheels.map((w, idx) => ({
      wheelId: w.id,
      wheelTitle: w.title || `Vòng ${idx + 1}`,
      initialOptions: (w.initialOptions as string[]) || (Array.isArray(w.options) ? w.options.map((o) => o.optionLabel) : []),
      options:
        w.options && Array.isArray(w.options) && w.options.length >= 2
          ? w.options.map((o, oIdx) => ({
              optionLabel: o.optionLabel,
              color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
            }))
          : ['Phương án 1', 'Phương án 2'].map((lbl, oIdx) => ({
              optionLabel: lbl,
              color: PASTEL_WHEEL_COLORS[oIdx]!,
            })),
      winningIndex: -1,
      winningOption: null,
    }));
    if (liveSession.wheels[0]) {
      liveSession.options = liveSession.wheels[0].options;
    }
    this.support.activeLiveWheelSessions.set(circleId, liveSession);
    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelUpdated(circleId, liveSession);
    }
    return liveSession;
  }

  async createLiveWheelStage(
    circleId: string,
    userId: string,
    channelId?: string,
  ): Promise<LiveWheelSession> {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    // [CÁCH 1]: Kiểm tra nếu trong Circle đang có phiên Live Wheel đang hoạt động (chưa finished)
    const existingSession = await this.getActiveLiveWheel(circleId, userId);
    if (existingSession && existingSession.stageStatus !== 'finished') {
      const synced = await this.syncActiveLiveWheelFromDb(circleId);
      const joinedSession = await this.joinLiveWheel(circleId, userId, existingSession.id);
      const resSession = synced || joinedSession || existingSession;
      if (this.chatGateway) {
        this.chatGateway.broadcastLiveWheelStageCreated(circleId, resSession);
        this.chatGateway.broadcastLiveWheelUpdated(circleId, resSession);
      }
      return resSession;
    }

    const wheels = await this.decisionWheelService.ensureFourWheels(circleId);
    const fourWheels = wheels.slice(0, 4);

    const wheelsList: LiveWheelItem[] = fourWheels.map((w, idx) => ({
      wheelId: w.id,
      wheelTitle: w.title || `Vòng ${idx + 1}`,
      initialOptions: (w.initialOptions as string[]) || (Array.isArray(w.options) ? w.options.map((o) => o.optionLabel) : []),
      options:
        w.options && Array.isArray(w.options) && w.options.length >= 2
          ? w.options.map((o, oIdx) => ({
              optionLabel: o.optionLabel,
              color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
            }))
          : ['Phương án 1', 'Phương án 2'].map((lbl, oIdx) => ({
              optionLabel: lbl,
              color: PASTEL_WHEEL_COLORS[oIdx]!,
            })),
      winningIndex: -1,
      winningOption: null,
    }));

    let channel = channelId
      ? await this.prisma.channel.findFirst({ where: { id: channelId, circleId } })
      : null;

    if (!channel) {
      channel = await this.prisma.channel.findFirst({
        where: { circleId },
        orderBy: { createdAt: 'asc' },
      });
    }

    const senderName =
      member.user?.profile?.displayName ||
      member.user?.email?.split('@')[0] ||
      member.nickname ||
      'Thành viên';

    const wheelTitle = 'Vòng quay ngẫu nhiên';

    const participants: LiveWheelParticipant[] = [
      {
        userId,
        displayName: senderName,
        avatarUrl: member.user?.profile?.avatarUrl || null,
        joinedAt: new Date().toISOString(),
      },
    ];

    const sessionId = `live-wheel-stage-${Date.now()}-${randomUUID().slice(0, 8)}`;
    let messageId: string | undefined = undefined;

    // Gửi 1 tin nhắn thông báo dạng Interactive Card vào channel để mọi người ấn vào tham gia
    if (channel) {
      const payload: LiveWheelMessagePayload = {
        type: 'LIVE_WHEEL',
        sessionId,
        circleId,
        channelId: channel.id,
        wheelTitle,
        creatorId: userId,
        creatorName: senderName,
        creatorAvatar: member.user?.profile?.avatarUrl || null,
        participants,
        stageStatus: 'idle',
        startedAt: Date.now(),
      };

      try {
        const rawMessage = await this.prisma.message.create({
          data: {
            channelId: channel.id,
            memberId: member.id,
            type: 'TEXT',
            content: `[LIVE_WHEEL]:${JSON.stringify(payload)}`,
          },
          include: {
            sender: {
              include: {
                user: { select: INTERNAL_CHAT_USER_SELECT },
              },
            },
            reactions: {
              include: {
                member: {
                  include: {
                    user: { select: INTERNAL_CHAT_USER_SELECT },
                  },
                },
              },
            },
            pinnedRecord: true,
          },
        });

        messageId = rawMessage.id;

        if (this.chatGateway) {
          const formattedMessage: MessageEntity = {
            id: rawMessage.id,
            channelId: rawMessage.channelId,
            memberId: rawMessage.memberId,
            type: rawMessage.type as any,
            content: rawMessage.content,
            replyToId: rawMessage.replyToId,
            sentAt: rawMessage.sentAt.toISOString(),
            updatedAt: rawMessage.updatedAt.toISOString(),
            sender: {
              id: rawMessage.sender.id,
              circleId: rawMessage.sender.circleId,
              userId: rawMessage.sender.userId,
              role: rawMessage.sender.role as any,
              nickname: rawMessage.sender.nickname,
              joinedAt: rawMessage.sender.joinedAt ? rawMessage.sender.joinedAt.toISOString() : new Date().toISOString(),
              updatedAt: rawMessage.sender.updatedAt ? rawMessage.sender.updatedAt.toISOString() : new Date().toISOString(),
              user: rawMessage.sender.user
                ? {
                    id: rawMessage.sender.user.id,
                    email: rawMessage.sender.user.email,
                    isActivated: rawMessage.sender.user.isActivated,
                    globalRole: rawMessage.sender.user.globalRole as any,
                    createdAt: rawMessage.sender.user.createdAt ? rawMessage.sender.user.createdAt.toISOString() : new Date().toISOString(),
                    updatedAt: rawMessage.sender.user.updatedAt ? rawMessage.sender.user.updatedAt.toISOString() : new Date().toISOString(),
                    profile: rawMessage.sender.user.profile
                      ? {
                          id: rawMessage.sender.user.profile.id,
                          userId: rawMessage.sender.user.profile.userId,
                          displayName: rawMessage.sender.user.profile.displayName,
                          avatarUrl: rawMessage.sender.user.profile.avatarUrl,
                          bio: rawMessage.sender.user.profile.bio,
                          dateOfBirth: rawMessage.sender.user.profile.dateOfBirth ? rawMessage.sender.user.profile.dateOfBirth.toISOString() : null,
                          updatedAt: rawMessage.sender.user.profile.updatedAt ? rawMessage.sender.user.profile.updatedAt.toISOString() : new Date().toISOString(),
                        }
                      : null,
                  }
                : undefined,
            },
            reactions: [],
            reactionCounts: {},
            userReactions: [],
            isPinned: false,
          };
          this.chatGateway.broadcastNewMessage(channel.id, formattedMessage);
        }
      } catch (err) {
        this.logger.warn(`Failed to broadcast live wheel creation message: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    const session: LiveWheelSession = {
      id: sessionId,
      circleId,
      creatorId: userId,
      channelId: channel?.id,
      wheelTitle,
      options: wheelsList[0]?.options || [],
      winningIndex: -1,
      winningOption: null,
      startedAt: Date.now(),
      durationMs: 6000,
      stageStatus: 'idle',
      wheels: wheelsList,
      participants,
      spunBy: {
        userId,
        displayName: senderName,
        avatarUrl: member.user?.profile?.avatarUrl || null,
      },
      messageId,
      allowMembersToEdit: false,
      resultsHistory: [],
    };

    this.support.activeLiveWheelSessions.set(circleId, session);

    // Broadcast đến toàn bộ thành viên trong nhóm
    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelStageCreated(circleId, session);
      this.chatGateway.broadcastLiveWheel(circleId, session);
    }

    return session;
  }

  async joinLiveWheel(
    circleId: string,
    userId: string,
    sessionId?: string,
  ): Promise<LiveWheelSession | null> {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    let session = await this.getActiveLiveWheel(circleId, userId);

    if (!session) {
      // Nếu phiên gần nhất đã được đánh dấu là finished, không tự ý hồi sinh
      try {
        const lastMsg = await this.prisma.message.findFirst({
          where: {
            channel: { circleId },
            content: { startsWith: '[LIVE_WHEEL]:' },
          },
          orderBy: { sentAt: 'desc' },
        });
        if (lastMsg && lastMsg.content) {
          const payload = JSON.parse(lastMsg.content.replace('[LIVE_WHEEL]:', ''));
          if (payload.stageStatus === 'finished' || payload.stageStatus === 'shared') {
            return null;
          }
        }
      } catch (err) {
        this.logger.warn(`Failed to inspect last live wheel message: ${err instanceof Error ? err.message : String(err)}`);
      }

      const wheels = await this.decisionWheelService.ensureFourWheels(circleId);
      const fourWheels = wheels.slice(0, 4);
      const wheelsList: LiveWheelItem[] = fourWheels.map((w, idx) => ({
        wheelId: w.id,
        wheelTitle: w.title || `Vòng ${idx + 1}`,
        options:
          w.options && Array.isArray(w.options) && w.options.length >= 2
            ? w.options.map((o, oIdx) => ({
                optionLabel: o.optionLabel,
                color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
              }))
            : ['Phương án 1', 'Phương án 2'].map((lbl, oIdx) => ({
                optionLabel: lbl,
                color: PASTEL_WHEEL_COLORS[oIdx]!,
              })),
        winningIndex: -1,
        winningOption: null,
      }));

      const senderName =
        member.user?.profile?.displayName ||
        member.user?.email?.split('@')[0] ||
        member.nickname ||
        'Thành viên';

      session = {
        id: sessionId || `live-wheel-${Date.now()}`,
        circleId,
        wheelTitle: 'Vòng quay ngẫu nhiên',
        options: wheelsList[0]?.options || [],
        winningIndex: -1,
        winningOption: null,
        startedAt: Date.now(),
        durationMs: 6000,
        stageStatus: 'idle',
        wheels: wheelsList,
        participants: [],
        spunBy: {
          userId,
          displayName: senderName,
          avatarUrl: member.user?.profile?.avatarUrl || null,
        },
        allowMembersToEdit: false,
        resultsHistory: [],
      };
      this.support.activeLiveWheelSessions.set(circleId, session);
    }

    if (sessionId && session.id !== sessionId) {
      session.id = sessionId;
    }

    if (!session.participants) {
      session.participants = [];
    }

    const senderName =
      member.user?.profile?.displayName ||
      member.user?.email?.split('@')[0] ||
      member.nickname ||
      'Thành viên';

    const existingIdx = session.participants.findIndex((p) => p.userId === userId);
    if (existingIdx === -1) {
      session.participants.push({
        userId,
        displayName: senderName,
        avatarUrl: member.user?.profile?.avatarUrl || null,
        joinedAt: new Date().toISOString(),
      });
    }

    // Cập nhật card tin nhắn trong chat nếu có
    if (session.messageId && session.channelId) {
      try {
        const payload: LiveWheelMessagePayload = {
          type: 'LIVE_WHEEL',
          sessionId: session.id,
          circleId,
          channelId: session.channelId,
          wheelTitle: session.wheelTitle,
          creatorId: session.spunBy.userId,
          creatorName: session.spunBy.displayName,
          creatorAvatar: session.spunBy.avatarUrl,
          participants: session.participants,
          stageStatus: session.stageStatus || 'idle',
          startedAt: session.startedAt,
        };
        await this.prisma.message.update({
          where: { id: session.messageId },
          data: {
            content: `[LIVE_WHEEL]:${JSON.stringify(payload)}`,
          },
        });
      } catch (err) {
        this.logger.warn(`Failed to update live wheel card on join: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelParticipants(circleId, {
        sessionId: session.id,
        participants: session.participants,
      });
    }

    return session;
  }

  async liveRemoveResult(
    circleId: string,
    userId: string,
    dto: { wheelId?: string; optionLabel?: string; removeAll?: boolean },
  ): Promise<LiveWheelSession> {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    const session = await this.getActiveLiveWheel(circleId, userId);
    if (!session) {
      throw new NotFoundException('Không tìm thấy phiên vòng quay đang hoạt động');
    }

    await this.ensureCanEditLiveWheel(circleId, userId, member.role);

    if (!session.wheels || session.wheels.length === 0) {
      return session;
    }

    const wheelsToUpdate: { wheelId: string; optionToDelete: string }[] = [];

    if (dto.removeAll) {
      session.wheels.forEach((w) => {
        if (w.winningOption?.optionLabel) {
          wheelsToUpdate.push({
            wheelId: w.wheelId,
            optionToDelete: w.winningOption.optionLabel,
          });
          w.options = w.options.filter((o) => o.optionLabel !== w.winningOption?.optionLabel);
          w.winningOption = null;
          w.winningIndex = -1;
        }
      });
      session.winningOption = null;
      session.winningIndex = -1;
      if (session.wheels[0]) {
        session.options = session.wheels[0].options;
      }
    } else if (dto.wheelId) {
      const targetWheel = session.wheels.find((w) => w.wheelId === dto.wheelId);
      if (targetWheel) {
        const optionLabel = dto.optionLabel || targetWheel.winningOption?.optionLabel;
        if (optionLabel) {
          wheelsToUpdate.push({
            wheelId: targetWheel.wheelId,
            optionToDelete: optionLabel,
          });
          targetWheel.options = targetWheel.options.filter((o) => o.optionLabel !== optionLabel);
          if (targetWheel.winningOption?.optionLabel === optionLabel) {
            targetWheel.winningOption = null;
            targetWheel.winningIndex = -1;
          }
          if (session.wheels[0]?.wheelId === targetWheel.wheelId) {
            session.options = targetWheel.options;
          }
          const combinedWinners = session.wheels
            .filter((w) => w.winningOption)
            .map((w) => w.winningOption?.optionLabel || 'N/A')
            .join(' - ');
          session.winningOption = combinedWinners
            ? { optionLabel: combinedWinners, color: '#0D9488' }
            : null;
        }
      }
    }

    // Persist removal in DB
    for (const item of wheelsToUpdate) {
      await this.prisma.wheelOption.deleteMany({
        where: {
          wheelId: item.wheelId,
          optionLabel: item.optionToDelete,
        },
      });
    }

    this.support.activeLiveWheelSessions.set(circleId, session);

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelUpdated(circleId, session);
      if (wheelsToUpdate.length > 0) {
        this.chatGateway.broadcastWheelsUpdated?.(circleId, {
          circleId,
          wheelId: dto.wheelId,
          action: 'UPDATED',
        });
      }
    }

    return session;
  }

  async liveClearResults(
    circleId: string,
    userId: string,
  ): Promise<LiveWheelSession> {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    const session = await this.getActiveLiveWheel(circleId, userId);
    if (!session) {
      throw new NotFoundException('Không tìm thấy phiên vòng quay đang hoạt động');
    }

    await this.ensureCanEditLiveWheel(circleId, userId, member.role);

    session.resultsHistory = [];
    this.support.activeLiveWheelSessions.set(circleId, session);

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelUpdated(circleId, session);
    }

    return session;
  }

  async liveSpinWheel(
    circleId: string,
    userId: string,
    dto: LiveSpinWheelDto,
  ): Promise<LiveWheelSession> {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    await this.ensureCanEditLiveWheel(
      circleId,
      userId,
      member.role,
      'Chủ phòng đã khóa quyền quay và chỉnh sửa vòng quay',
    );

    const currentDbWheels = (await this.decisionWheelService.ensureFourWheels(circleId)).slice(0, 4);
    const previousSession = this.support.activeLiveWheelSessions.get(circleId);

    // Luôn đồng bộ theo danh sách vòng mới nhất từ DB để đảm bảo quay được 2, 3 hoặc 4 vòng
    const baseWheels: LiveWheelItem[] = currentDbWheels.map((dbW, idx) => {
      const prevW = previousSession?.wheels?.find((w) => w.wheelId === dbW.id);
      if (prevW && prevW.options && prevW.options.length > 0) {
        return {
          wheelId: dbW.id,
          wheelTitle: dbW.title || `Vòng ${idx + 1}`,
          initialOptions: prevW.initialOptions || (dbW.initialOptions as string[]) || [],
          options: prevW.options,
          winningIndex: -1,
          winningOption: null,
        };
      }
      const rawOptions =
        dbW.options && Array.isArray(dbW.options) && dbW.options.length >= 2
          ? dbW.options
          : [
              { optionLabel: 'Phương án 1', color: PASTEL_WHEEL_COLORS[0]! },
              { optionLabel: 'Phương án 2', color: PASTEL_WHEEL_COLORS[1]! },
            ];
      const opts = rawOptions.map((o, oIdx) => ({
        optionLabel: o.optionLabel,
        color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
      }));
      return {
        wheelId: dbW.id,
        wheelTitle: dbW.title || `Vòng ${idx + 1}`,
        initialOptions: (dbW.initialOptions as string[]) || [],
        options: opts,
        winningIndex: -1,
        winningOption: null,
      };
    });

    const isAll = dto.isAll !== false;

    // Kiểm tra xem các vòng cần quay có còn phương án nào không
    const targetWheels = isAll
      ? baseWheels
      : baseWheels.filter((w) => w.wheelId === dto.wheelId);

    const hasAnyOption = targetWheels.some((w) => w.options && w.options.length > 0);
    if (!hasAnyOption) {
      throw new BadRequestException('Vòng quay đã hết phương án lựa chọn');
    }

    const wheelsList: LiveWheelItem[] = baseWheels.map((w, idx) => {
      const opts = w.options || [];

      if ((isAll || w.wheelId === dto.wheelId) && opts.length > 0) {
        const winningIdx = randomInt(opts.length);
        return {
          ...w,
          wheelTitle: w.wheelTitle || `Vòng ${idx + 1}`,
          options: opts,
          winningIndex: winningIdx,
          winningOption: opts[winningIdx]!,
        };
      }

      // Khi chỉ quay riêng 1 vòng, bảo toàn kết quả trước đó của các vòng khác
      const prevW = previousSession?.wheels?.find((item) => item.wheelId === w.wheelId);
      return {
        ...w,
        wheelTitle: w.wheelTitle || `Vòng ${idx + 1}`,
        options: opts,
        winningIndex: prevW?.winningIndex ?? -1,
        winningOption: prevW?.winningOption ?? null,
      };
    });

    const wheelTitle = dto.title?.trim() || 'Vòng quay ngẫu nhiên';
    let options: { optionLabel: string; color: string }[] = [];
    let winningIndex = 0;

    if (dto.options && dto.options.length >= 2) {
      options = dto.options
        .map((label) => label.trim())
        .filter((label) => label.length > 0)
        .map((label, idx) => ({
          optionLabel: label,
          color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!,
        }));
      winningIndex = randomInt(options.length);
    } else {
      const firstWithWinner = wheelsList.find((w) => w.winningOption);
      options = firstWithWinner?.options || wheelsList[0]?.options || [];
      winningIndex = firstWithWinner?.winningIndex ?? -1;
    }

    const combinedWinners = wheelsList
      .filter((w) => w.winningOption)
      .map((w) => w.winningOption?.optionLabel || 'N/A')
      .join(' - ');

    const winningOption = combinedWinners
      ? {
          optionLabel: combinedWinners,
          color: '#0D9488',
        }
      : null;

    let channel = dto.channelId
      ? await this.prisma.channel.findFirst({ where: { id: dto.channelId, circleId } })
      : null;

    if (!channel) {
      channel = await this.prisma.channel.findFirst({
        where: { circleId },
        orderBy: { createdAt: 'asc' },
      });
    }

    const senderName =
      member.user?.profile?.displayName ||
      member.user?.email?.split('@')[0] ||
      member.nickname ||
      'Thành viên';

    const messageId: string | undefined = undefined;

    let participants = previousSession?.participants || [];
    if (!participants.some((p) => p.userId === userId)) {
      participants = [
        ...participants,
        {
          userId,
          displayName: senderName,
          avatarUrl: member.user?.profile?.avatarUrl || null,
          joinedAt: new Date().toISOString(),
        },
      ];
    }

    const roundLine = isAll
      ? wheelsList
          .filter((w) => w.winningOption?.optionLabel)
          .map((w) => w.winningOption!.optionLabel)
          .join(' - ')
      : wheelsList.find((w) => w.wheelId === dto.wheelId)?.winningOption?.optionLabel || '';
    const resultsHistory = [
      ...(previousSession?.resultsHistory || []),
      ...(roundLine ? [roundLine] : []),
    ].slice(-50);

    const session: LiveWheelSession = {
      id: previousSession?.id || `live-wheel-${Date.now()}-${randomUUID().slice(0, 8)}`,
      circleId,
      creatorId: previousSession?.creatorId || userId,
      channelId: channel?.id,
      wheelId: isAll ? undefined : dto.wheelId,
      wheelTitle,
      options,
      winningIndex,
      winningOption,
      startedAt: Date.now(),
      durationMs: 6000,
      stageStatus: 'spinning',
      wheels: wheelsList,
      participants,
      spunBy: {
        userId,
        displayName: senderName,
        avatarUrl: member.user?.profile?.avatarUrl || null,
      },
      messageId: previousSession?.messageId || messageId,
      allowMembersToEdit: previousSession?.allowMembersToEdit ?? false,
      resultsHistory,
      sentResultsCount: previousSession?.sentResultsCount || 0,
    };

    this.support.activeLiveWheelSessions.set(circleId, session);

    const existingTimer = this.spinTimers.get(circleId);
    if (existingTimer) clearTimeout(existingTimer);
    const spinStartedAt = session.startedAt;
    const spinSessionId = session.id;
    const timer = setTimeout(() => {
      this.spinTimers.delete(circleId);
      const current = this.support.activeLiveWheelSessions.get(circleId);
      if (
        current &&
        current.id === spinSessionId &&
        current.startedAt === spinStartedAt &&
        current.stageStatus === 'spinning'
      ) {
        current.stageStatus = 'idle';
        this.support.activeLiveWheelSessions.set(circleId, current);
      }
    }, session.durationMs);
    timer.unref();
    this.spinTimers.set(circleId, timer);

    // Realtime broadcast to everyone in circle
    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheel(circleId, session);
    }

    return session;
  }

  async updateLiveWheelSettings(
    circleId: string,
    userId: string,
    dto: UpdateLiveWheelSettingsDto,
  ): Promise<LiveWheelSession> {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    const session = await this.getActiveLiveWheel(circleId, userId);

    if (!session) {
      throw new NotFoundException('Không tìm thấy phiên vòng quay đang hoạt động');
    }

    const isHost = !session.creatorId || session.creatorId === userId || member.role === 'OWNER';
    if (!isHost) {
      throw new ForbiddenException('Chỉ chủ phòng mới có quyền thay đổi thiết lập phòng quay');
    }

    if (dto.newHostUserId) {
      const newHostMember = await this.prisma.circleMember.findFirst({
        where: { circleId, userId: dto.newHostUserId, status: MemberStatus.ACTIVE },
        include: { user: { select: INTERNAL_CHAT_USER_SELECT } },
      });
      if (newHostMember) {
        session.creatorId = dto.newHostUserId;
        const newHostName =
          newHostMember.user?.profile?.displayName ||
          newHostMember.user?.email?.split('@')[0] ||
          newHostMember.nickname ||
          'Chủ phòng';
        session.spunBy = {
          userId: dto.newHostUserId,
          displayName: newHostName,
          avatarUrl: newHostMember.user?.profile?.avatarUrl || null,
        };
      }
    }

    if (dto.allowMembersToEdit !== undefined) {
      session.allowMembersToEdit = Boolean(dto.allowMembersToEdit);
    }
    this.support.activeLiveWheelSessions.set(circleId, session);

    // Cập nhật card tin nhắn trong chat nếu có
    if (session.messageId && session.channelId) {
      try {
        const payload: LiveWheelMessagePayload = {
          type: 'LIVE_WHEEL',
          sessionId: session.id,
          circleId,
          channelId: session.channelId,
          wheelTitle: session.wheelTitle,
          creatorId: session.creatorId || userId,
          creatorName: session.spunBy?.displayName || member.nickname || 'Chủ phòng',
          creatorAvatar: session.spunBy?.avatarUrl,
          participants: session.participants || [],
          stageStatus: session.stageStatus || 'idle',
          startedAt: session.startedAt,
          allowMembersToEdit: session.allowMembersToEdit,
        };
        await this.prisma.message.update({
          where: { id: session.messageId },
          data: {
            content: `[LIVE_WHEEL]:${JSON.stringify(payload)}`,
          },
        });
      } catch (err) {
        this.logger.warn(`Failed to update live wheel card on settings change: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelUpdated(circleId, session);
    }

    return session;
  }

  async leaveLiveWheelStage(circleId: string, userId: string): Promise<{ success: boolean }> {
    const session = await this.getActiveLiveWheel(circleId, userId);
    if (session && session.participants) {
      session.participants = session.participants.filter((p) => p.userId !== userId);
      this.support.activeLiveWheelSessions.set(circleId, session);

      // Cập nhật card tin nhắn trong chat nếu có
      if (session.messageId && session.channelId) {
        try {
          const payload: LiveWheelMessagePayload = {
            type: 'LIVE_WHEEL',
            sessionId: session.id,
            circleId,
            channelId: session.channelId,
            wheelTitle: session.wheelTitle,
            creatorId: session.creatorId || userId,
            creatorName: session.spunBy?.displayName || 'Chủ phòng',
            creatorAvatar: session.spunBy?.avatarUrl,
            participants: session.participants,
            stageStatus: session.stageStatus || 'idle',
            startedAt: session.startedAt,
            allowMembersToEdit: session.allowMembersToEdit,
          };
          await this.prisma.message.update({
            where: { id: session.messageId },
            data: {
              content: `[LIVE_WHEEL]:${JSON.stringify(payload)}`,
            },
          });
        } catch (err) {
          this.logger.warn(`Failed to update live wheel card on leave: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      if (this.chatGateway) {
        this.chatGateway.broadcastLiveWheelParticipants(circleId, {
          sessionId: session.id,
          participants: session.participants,
        });
        this.chatGateway.broadcastLiveWheelUpdated(circleId, session);
      }
    }
    return { success: true };
  }

  async closeLiveWheelStage(
    circleId: string,
    userId: string,
    results?: { wheelTitle: string; winner: string }[],
  ): Promise<{ success: boolean }> {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    const session = await this.getActiveLiveWheel(circleId, userId);

    if (session) {
      const isHost = !session.creatorId || session.creatorId === userId || member.role === 'OWNER';
      if (!isHost) {
        throw new ForbiddenException('Chỉ chủ phòng mới có quyền đóng phòng quay');
      }
    }

    // 1. Cập nhật TẤT CẢ các tin nhắn interactive card chưa finished thành finished
    let targetChannelId: string | undefined = session?.channelId;
    try {
      const activeMsgs = await this.prisma.message.findMany({
        where: {
          channel: { circleId },
          content: { startsWith: '[LIVE_WHEEL]:' },
        },
        orderBy: { sentAt: 'desc' },
        take: 10,
      });
      if (!targetChannelId && activeMsgs[0]?.channelId) {
        targetChannelId = activeMsgs[0].channelId;
      }
      for (const msg of activeMsgs) {
        if (msg.content) {
          try {
            const payload = JSON.parse(msg.content.replace('[LIVE_WHEEL]:', ''));
            if (payload.stageStatus !== 'finished' && payload.stageStatus !== 'shared') {
              payload.stageStatus = 'finished';
              const updatedMsg = await this.prisma.message.update({
                where: { id: msg.id },
                data: { content: `[LIVE_WHEEL]:${JSON.stringify(payload)}` },
                include: {
                  sender: {
                    include: {
                      user: { select: PUBLIC_TOOL_USER_SELECT },
                    },
                  },
                  reactions: {
                    include: {
                      member: {
                        include: {
                          user: { select: PUBLIC_TOOL_USER_SELECT },
                        },
                      },
                    },
                  },
                  pinnedRecord: true,
                },
              });
              if (this.chatGateway && updatedMsg) {
                this.chatGateway.broadcastMessageUpdated(msg.channelId, updatedMsg);
              }
            }
          } catch (err) {
            this.logger.warn(`Failed to close live wheel message ${msg.id}: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }

      // 2. Nếu có kết quả khi kết thúc, gửi 1 thẻ kết quả cuối cùng xuống cuối đoạn chat để nhảy xuống tin nhắn mới nhất
      if (results && results.length > 0 && this.prisma.channel?.findFirst) {
        const channel = targetChannelId
          ? await this.prisma.channel.findFirst({ where: { id: targetChannelId, circleId } })
          : await this.prisma.channel.findFirst({ where: { circleId }, orderBy: { createdAt: 'asc' } });

        if (channel) {
          const senderName =
            member.user?.profile?.displayName ||
            member.user?.email?.split('@')[0] ||
            member.nickname ||
            'Thành viên';
          const closingPayload: LiveWheelMessagePayload = {
            type: 'LIVE_WHEEL',
            sessionId: session?.id || `live-wheel-closed-${Date.now()}`,
            circleId,
            channelId: channel.id,
            wheelTitle: session?.wheelTitle || results[0]?.wheelTitle || 'Vòng quay ngẫu nhiên',
            creatorId: session?.creatorId || userId,
            creatorName: senderName,
            creatorAvatar: member.user?.profile?.avatarUrl ?? null,
            participants: session?.participants || [],
            stageStatus: 'finished',
            startedAt: Date.now(),
            results,
          };
          const createdClosingMsg = await this.prisma.message.create({
            data: {
              channelId: channel.id,
              memberId: member.id,
              type: 'TEXT',
              content: `[LIVE_WHEEL]:${JSON.stringify(closingPayload)}`,
            },
            include: {
              sender: {
                include: {
                  user: { select: PUBLIC_TOOL_USER_SELECT },
                },
              },
              reactions: {
                include: {
                  member: {
                    include: {
                      user: { select: PUBLIC_TOOL_USER_SELECT },
                    },
                  },
                },
              },
              pinnedRecord: true,
            },
          });
          if (this.chatGateway && createdClosingMsg) {
            this.chatGateway.broadcastNewMessage(channel.id, createdClosingMsg);
          }
        }
      }
    } catch (err) {
      this.logger.warn(`Failed to query live wheel messages on close: ${err instanceof Error ? err.message : String(err)}`);
    }

    // 3. Xoá phiên khỏi active sessions
    const existingTimer = this.spinTimers.get(circleId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.spinTimers.delete(circleId);
    }
    this.support.activeLiveWheelSessions.delete(circleId);

    // 4. Broadcast thông báo đóng phòng quay cho toàn bộ thành viên
    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelClosed(circleId);
    }

    // Bảo tồn nguyên vẹn danh sách các vòng quay và các phương án hiện có cho phiên tạo tiếp theo
    return { success: true };
  }

  async dismissLiveCelebration(
    circleId: string,
    userId: string,
  ): Promise<{ success: boolean }> {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    await this.ensureCanEditLiveWheel(circleId, userId, member.role);

    const session = this.support.activeLiveWheelSessions.get(circleId);
    if (session) {
      if (session.wheels) {
        session.wheels.forEach((w) => {
          w.winningOption = null;
          w.winningIndex = -1;
        });
      }
      session.winningOption = null;
      session.winningIndex = -1;
      this.support.activeLiveWheelSessions.set(circleId, session);
    }

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelCelebrationDismissed(circleId, {
        circleId,
        dismissedBy: userId,
      });
    }

    return { success: true };
  }
}
