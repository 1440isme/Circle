import {
  Injectable,
  Inject,
  Logger,
  Optional,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  forwardRef,
} from '@nestjs/common';
import { MemberStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { ChatGateway } from './chat.gateway';
import { CirclesService } from '../circles/circles.service';
import {
  SendMessageInput,
  EditMessageInput,
  SearchMessagesInput,
  ReactMessageInput,
  MessagePaginationInput,
  ClearChatInput,
  parseCircleAttachment,
  Locale,
  locales,
} from '@circle/shared';
import { MessageType, Prisma } from '@prisma/client';
import {
  ApiResponse,
  MessageEntity,
  NotificationType,
  CursorPaginatedMessages,
  MessageReaderEntity,
  SearchMessagesResult,
  ClearChatResult,
} from '@circle/types';

import { NotificationEventsService } from '../notifications/notification-events.service';

const COMPACT_USER_SELECT = {
  id: true,
  profile: {
    select: {
      displayName: true,
      avatarUrl: true,
    },
  },
} as const;

const MESSAGE_INCLUDE = {
  sender: {
    include: {
      user: {
        select: COMPACT_USER_SELECT,
      },
    },
  },
  replyTo: {
    include: {
      sender: {
        include: {
          user: {
            select: COMPACT_USER_SELECT,
          },
        },
      },
    },
  },
  reactions: {
    take: 100,
    orderBy: { createdAt: 'desc' as const },
    include: {
      member: {
        include: {
          user: {
            select: COMPACT_USER_SELECT,
          },
        },
      },
    },
  },
  pinnedRecord: true,
  receipts: {
    take: 50,
    orderBy: { readAt: 'desc' as const },
    include: {
      user: {
        select: COMPACT_USER_SELECT,
      },
    },
  },
} as const;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatGateway: ChatGateway,
    @Optional() private readonly notificationEvents?: NotificationEventsService,
    @Optional() private readonly redis?: RedisService,
    @Optional()
    @Inject(forwardRef(() => CirclesService))
    private readonly circlesService?: CirclesService,
  ) {}

  private getMemberMetaCacheKey(circleId: string, userId: string): string {
    return `circle:${circleId}:member:${userId}:meta`;
  }

  /**
   * Helper to ensure user is an active member of the Circle (backed by Redis role + meta cache)
   */
  async ensureCircleMembership(userId: string, circleId: string, locale: Locale) {
    const t = locales[locale] || locales.vi;

    if (this.circlesService) {
      const role = await this.circlesService.getCachedMemberRole(circleId, userId);
      if (!role) {
        throw new ForbiddenException(t.chat.notCircleMember);
      }
    }

    const metaKey = this.getMemberMetaCacheKey(circleId, userId);
    if (this.redis) {
      try {
        const cached = await this.redis.get(metaKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          return {
            ...parsed,
            clearedChatAt: parsed.clearedChatAt ? new Date(parsed.clearedChatAt) : null,
          };
        }
      } catch {
        // Fall through to database
      }
    }

    const member = await this.prisma.circleMember.findUnique({
      where: {
        circleId_userId: {
          circleId,
          userId,
        },
      },
      include: {
        user: {
          include: {
            profile: true,
          },
        },
      },
    });

    if (
      !member ||
      member.status === MemberStatus.LEFT ||
      member.status === MemberStatus.REMOVED
    ) {
      throw new ForbiddenException(t.chat.notCircleMember);
    }

    if (this.redis) {
      try {
        const ttl = 300 + Math.floor(Math.random() * 60);
        await this.redis.set(
          metaKey,
          JSON.stringify({
            id: member.id,
            circleId: member.circleId,
            userId: member.userId,
            role: member.role,
            status: member.status,
            nickname: member.nickname ?? null,
            clearedChatAt: member.clearedChatAt ? member.clearedChatAt.toISOString() : null,
          }),
          ttl,
        );
      } catch {
        // Non-blocking
      }
    }

    return member;
  }

  /**
   * Format Prisma Message to standard MessageEntity
   */
  private formatMessage(msg: any, currentMemberId?: string): MessageEntity {
    const reactionCounts: Record<string, number> = {};
    const userReactions: string[] = [];

    if (msg.reactions && Array.isArray(msg.reactions)) {
      for (const r of msg.reactions) {
        reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
        if (currentMemberId && r.memberId === currentMemberId) {
          if (!userReactions.includes(r.emoji)) {
            userReactions.push(r.emoji);
          }
        }
      }
    }

    const isDeleted = Boolean(msg.deletedAt);

    return {
      id: msg.id,
      channelId: msg.channelId,
      memberId: msg.memberId,
      type: msg.type,
      content: isDeleted ? null : msg.content,
      previousContent: isDeleted ? null : (msg.previousContent ?? null),
      fileUrl: isDeleted ? null : msg.fileUrl,
      fileName: isDeleted ? null : msg.fileName,
      fileSize: isDeleted ? null : msg.fileSize,
      audioDuration: isDeleted ? null : msg.audioDuration,
      replyToId: msg.replyToId,
      sentAt: msg.sentAt.toISOString(),
      updatedAt: msg.updatedAt.toISOString(),
      deletedAt: msg.deletedAt
        ? msg.deletedAt instanceof Date
          ? msg.deletedAt.toISOString()
          : new Date(msg.deletedAt).toISOString()
        : null,
      sender: msg.sender
        ? {
            id: msg.sender.id,
            circleId: msg.sender.circleId,
            userId: msg.sender.userId,
            role: msg.sender.role,
            nickname: msg.sender.nickname,
            joinedAt: msg.sender.joinedAt instanceof Date ? msg.sender.joinedAt.toISOString() : msg.sender.joinedAt,
            updatedAt: msg.sender.updatedAt instanceof Date ? msg.sender.updatedAt.toISOString() : msg.sender.updatedAt,
            user: msg.sender.user
              ? {
                  id: msg.sender.user.id,
                  profile: msg.sender.user.profile
                    ? {
                        displayName: msg.sender.user.profile.displayName,
                        avatarUrl: msg.sender.user.profile.avatarUrl ?? null,
                      }
                    : null,
                }
              : undefined,
          }
        : undefined,
      replyTo: msg.replyTo
        ? {
            id: msg.replyTo.id,
            content: msg.replyTo.content,
            type: msg.replyTo.type,
            sender: msg.replyTo.sender
              ? {
                  id: msg.replyTo.sender.id,
                  nickname: msg.replyTo.sender.nickname,
                  user: msg.replyTo.sender.user
                    ? {
                        id: msg.replyTo.sender.user.id,
                        profile: msg.replyTo.sender.user.profile
                          ? {
                              displayName: msg.replyTo.sender.user.profile.displayName,
                              avatarUrl: msg.replyTo.sender.user.profile.avatarUrl,
                            }
                          : null,
                      }
                    : undefined,
                }
              : undefined,
          }
        : null,
      reactions: msg.reactions?.map((r: any) => ({
        id: r.id,
        messageId: r.messageId,
        memberId: r.memberId,
        emoji: r.emoji,
        createdAt: r.createdAt ? (r.createdAt instanceof Date ? r.createdAt.toISOString() : new Date(r.createdAt).toISOString()) : new Date().toISOString(),
        member: r.member
          ? {
              id: r.member.id,
              nickname: r.member.nickname,
              user: r.member.user
                ? {
                    id: r.member.user.id,
                    profile: r.member.user.profile
                      ? {
                          displayName: r.member.user.profile.displayName,
                          avatarUrl: r.member.user.profile.avatarUrl,
                        }
                      : null,
                  }
                : undefined,
            }
          : undefined,
      })),
      reactionCounts,
      userReactions,
      isPinned: !!msg.pinnedRecord,
      readers: msg.receipts?.map((r: any) => ({
        userId: r.userId,
        displayName: r.user?.profile?.displayName || r.user?.email?.split('@')[0] || 'Member',
        avatarUrl: r.user?.profile?.avatarUrl || null,
        readAt: r.readAt instanceof Date ? r.readAt.toISOString() : new Date(r.readAt).toISOString(),
      })) || [],
    };
  }

  /**
   * GET /api/v1/channels/:channelId/messages — Cursor-based message pagination
   */
  // Share the pending database read only. Authorization and formatting stay per request.
  private readonly pendingPages = new Map<
    string,
    Promise<Prisma.MessageGetPayload<{ include: typeof MESSAGE_INCLUDE }>[]>
  >();

  private async readPage(key: string, query: Pick<Prisma.MessageFindManyArgs, 'where' | 'take' | 'skip' | 'cursor' | 'orderBy'>) {
    const pending = this.pendingPages.get(key);
    if (pending) return pending;

    const page = Promise.resolve(this.prisma.message.findMany({ ...query, include: MESSAGE_INCLUDE }));
    this.pendingPages.set(key, page);
    try {
      return await page;
    } finally {
      this.pendingPages.delete(key);
    }
  }

  async getChannelMessages(
    userId: string,
    channelId: string,
    pagination: MessagePaginationInput,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<CursorPaginatedMessages>> {
    const t = locales[locale] || locales.vi;
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
    });

    if (!channel) {
      throw new NotFoundException(t.chat.channelNotFound);
    }

    const member = await this.ensureCircleMembership(userId, channel.circleId, locale);

    const limit = Math.min(Number(pagination.limit) || 30, 100);
    const cursor = pagination.cursor;
    const direction = pagination.direction || 'before';

    const baseWhere: any = { channelId };
    if (member.clearedChatAt) {
      baseWhere.sentAt = { gt: member.clearedChatAt };
    }

    const include = MESSAGE_INCLUDE;

    if (pagination.around) {
      const anchor = await this.prisma.message.findFirst({
        where: { ...baseWhere, id: pagination.around },
        include,
      });
      if (!anchor) throw new NotFoundException(t.chat.messageNotFound);

      const [older, newer] = await Promise.all([
        this.prisma.message.findMany({
          where: baseWhere,
          cursor: { id: anchor.id },
          skip: 1,
          take: limit,
          orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
          include,
        }),
        this.prisma.message.findMany({
          where: baseWhere,
          cursor: { id: anchor.id },
          skip: 1,
          take: limit,
          orderBy: [{ sentAt: 'asc' }, { id: 'asc' }],
          include,
        }),
      ]);
      return {
        success: true,
        statusCode: 200,
        data: {
          messages: [...older.reverse(), anchor, ...newer].map((m) => this.formatMessage(m, member.id)),
          nextCursor: null,
          hasMore: false,
        },
        timestamp: new Date().toISOString(),
      };
    }

    const order = cursor && direction === 'after' ? 'asc' : 'desc';
    const pageKey = JSON.stringify([channelId, member.clearedChatAt, limit, cursor, order]);
    const page = await this.readPage(pageKey, {
      where: baseWhere,
      take: limit + 1,
      ...(cursor && { skip: 1, cursor: { id: cursor } }),
      orderBy: [{ sentAt: order }, { id: order }],
    });

    const hasMore = page.length > limit;
    // Each caller owns the array it reverses for display.
    const rawMessages = page.slice(0, limit);

    const nextCursor = hasMore ? rawMessages.at(-1)?.id ?? null : null;

    // For natural reading order top-to-bottom, ensure chronological asc order
    if (order === 'desc') {
      rawMessages.reverse();
    }

    const messages = rawMessages.map((m) => this.formatMessage(m, member.id));

    return {
      success: true,
      statusCode: 200,
      data: {
        messages,
        nextCursor,
        hasMore,
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/v1/channels/:channelId/messages — Send a new message
   */
  async sendMessage(
    userId: string,
    channelId: string,
    dto: SendMessageInput,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<MessageEntity>> {
    const t = locales[locale] || locales.vi;
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
    });

    if (!channel) {
      throw new NotFoundException(t.chat.channelNotFound);
    }

    const member = await this.ensureCircleMembership(userId, channel.circleId, locale);
    const attachment = parseCircleAttachment(dto.fileUrl);
    if (attachment && attachment.circleId !== channel.circleId) {
      throw new ForbiddenException(t.chat.notCircleMember);
    }

    if (dto.replyToId) {
      const replyTarget = await this.prisma.message.findFirst({
        where: { id: dto.replyToId, channelId },
      });
      if (!replyTarget) {
        throw new BadRequestException(t.chat.replyNotFound);
      }
    }

    const rawMessage = await this.prisma.message.create({
      data: {
        channelId,
        memberId: member.id,
        type: (dto.type as MessageType) || MessageType.TEXT,
        content: dto.content?.trim() || null,
        fileUrl: dto.fileUrl?.trim() || null,
        fileName: dto.fileName?.trim() || null,
        fileSize: dto.fileSize || null,
        audioDuration: dto.audioDuration || null,
        replyToId: dto.replyToId?.trim() || null,
      },
      include: MESSAGE_INCLUDE,
    });

    const formatted = this.formatMessage(rawMessage, member.id);

    // Broadcast realtime event to all clients in the channel
    this.chatGateway.broadcastNewMessage(channelId, formatted);

    // G3: Decouple circle notification fan-out from synchronous sendMessage response
    if (
      this.notificationEvents &&
      !/^\[(?:GROUP_POLL|PLANNING_SHEET|CALENDAR_EVENT|LIVE_WHEEL|CALL_SUMMARY)\]:/.test(rawMessage.content ?? '')
    ) {
      const notifyPayload = {
        circleId: channel.circleId,
        actorId: userId,
        type: NotificationType.CHAT_MESSAGE,
        targetId: rawMessage.id,
        channelId,
        message: rawMessage.content ?? undefined,
      };
      queueMicrotask(() => {
        void this.notificationEvents!.notifyCircle(notifyPayload).catch((err) => {
          this.logger.error(
            `Failed to dispatch chat notifications for message ${rawMessage.id}`,
            err instanceof Error ? err.stack : undefined,
          );
        });
      });
    }

    return {
      success: true,
      statusCode: 201,
      message: t.chat.sendMessageSuccess,
      data: formatted,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/v1/messages/:messageId/reactions — Toggle emoji reaction
   */
  async reactToMessage(
    userId: string,
    messageId: string,
    dto: ReactMessageInput,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<{ messageId: string; emoji: string; action: 'added' | 'removed'; reactionCounts: Record<string, number>; userReactions: string[] }>> {
    const t = locales[locale] || locales.vi;
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { channel: true },
    });

    if (!message || message.deletedAt) {
      throw new NotFoundException(t.chat.messageNotFound);
    }

    const member = await this.ensureCircleMembership(userId, message.channel.circleId, locale);

    const userExistingReaction = await this.prisma.reaction.findFirst({
      where: {
        messageId,
        memberId: member.id,
      },
    });

    let action: 'added' | 'removed';

    if (userExistingReaction) {
      if (userExistingReaction.emoji === dto.emoji) {
        await this.prisma.reaction.delete({
          where: { id: userExistingReaction.id },
        });
        action = 'removed';
      } else {
        await this.prisma.reaction.update({
          where: { id: userExistingReaction.id },
          data: { emoji: dto.emoji },
        });
        action = 'added';
      }
    } else {
      await this.prisma.reaction.create({
        data: {
          messageId,
          memberId: member.id,
          emoji: dto.emoji,
        },
      });
      action = 'added';
    }

    const allReactions = await this.prisma.reaction.findMany({
      where: { messageId },
      take: 200,
      orderBy: { createdAt: 'desc' },
      include: {
        member: {
          include: {
            user: {
              select: COMPACT_USER_SELECT,
            },
          },
        },
      },
    });

    const reactionCounts: Record<string, number> = {};
    const userReactions: string[] = [];
    const formattedReactions = allReactions.map((r: any) => ({
      id: r.id,
      messageId: r.messageId,
      memberId: r.memberId,
      emoji: r.emoji,
      createdAt: r.createdAt ? (r.createdAt instanceof Date ? r.createdAt.toISOString() : new Date(r.createdAt).toISOString()) : new Date().toISOString(),
      member: r.member
        ? {
            id: r.member.id,
            nickname: r.member.nickname,
            user: r.member.user
              ? {
                  id: r.member.user.id,
                  profile: r.member.user.profile
                    ? {
                        displayName: r.member.user.profile.displayName,
                        avatarUrl: r.member.user.profile.avatarUrl,
                      }
                    : null,
                }
              : undefined,
          }
        : undefined,
    }));

    for (const r of allReactions) {
      reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
      if (r.memberId === member.id && !userReactions.includes(r.emoji)) {
        userReactions.push(r.emoji);
      }
    }

    // Broadcast to room
    this.chatGateway.broadcastReaction(message.channelId, {
      messageId,
      emoji: dto.emoji,
      memberId: member.id,
      action,
      reactionCounts,
      userReactions,
      reactions: formattedReactions,
    });

    return {
      success: true,
      statusCode: 200,
      message: t.chat.reactionUpdated,
      data: {
        messageId,
        emoji: dto.emoji,
        action,
        reactionCounts,
        userReactions,
        reactions: formattedReactions,
      } as any,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/v1/messages/:messageId/pin — Pin a message (UC13)
   */
  async pinMessage(
    userId: string,
    messageId: string,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<{ messageId: string; pinnedAt: string }>> {
    const t = locales[locale] || locales.vi;
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { channel: true, pinnedRecord: true },
    });

    if (!message || message.deletedAt) {
      throw new NotFoundException(t.chat.messageNotFound);
    }

    await this.ensureCircleMembership(userId, message.channel.circleId, locale);

    if (message.pinnedRecord) {
      throw new BadRequestException(t.chat.alreadyPinned);
    }

    const record = await this.prisma.pinnedRecord.create({
      data: {
        circleId: message.channel.circleId,
        messageId,
      },
    });

    this.chatGateway.broadcastPinMessage(message.channelId, {
      messageId,
      pinnedAt: record.pinnedAt.toISOString(),
    });

    return {
      success: true,
      statusCode: 200,
      message: t.chat.pinSuccess,
      data: {
        messageId,
        pinnedAt: record.pinnedAt.toISOString(),
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * DELETE /api/v1/messages/:messageId/pin — Unpin a message (UC13)
   */
  async unpinMessage(
    userId: string,
    messageId: string,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<{ messageId: string }>> {
    const t = locales[locale] || locales.vi;
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { channel: true, pinnedRecord: true },
    });

    if (!message || message.deletedAt) {
      throw new NotFoundException(t.chat.messageNotFound);
    }

    await this.ensureCircleMembership(userId, message.channel.circleId, locale);

    if (!message.pinnedRecord) {
      throw new BadRequestException(t.chat.notPinned);
    }

    await this.prisma.pinnedRecord.delete({
      where: { messageId },
    });

    this.chatGateway.broadcastUnpinMessage(message.channelId, {
      messageId,
    });

    return {
      success: true,
      statusCode: 200,
      message: t.chat.unpinSuccess,
      data: { messageId },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * GET /api/v1/channels/:channelId/pins — Get all pinned messages in a channel
   */
  async getPinnedMessages(
    userId: string,
    channelId: string,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<MessageEntity[]>> {
    const t = locales[locale] || locales.vi;
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
    });

    if (!channel) {
      throw new NotFoundException(t.chat.channelNotFound);
    }

    const member = await this.ensureCircleMembership(userId, channel.circleId, locale);

    const pinnedRecords = await this.prisma.pinnedRecord.findMany({
      where: {
        circleId: channel.circleId,
        message: {
          channelId,
          deletedAt: null,
        },
      },
      orderBy: { pinnedAt: 'desc' },
      include: {
        message: {
          include: {
            sender: { include: { user: { select: COMPACT_USER_SELECT } } },
            replyTo: { include: { sender: { include: { user: { select: COMPACT_USER_SELECT } } } } },
            reactions: {
              take: 100,
              orderBy: { createdAt: 'desc' },
              include: { member: { include: { user: { select: COMPACT_USER_SELECT } } } },
            },
            pinnedRecord: true,
          },
        },
      },
    });

    const messages = pinnedRecords.map((pr) => this.formatMessage(pr.message, member.id));

    return {
      success: true,
      statusCode: 200,
      data: messages,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/v1/messages/:messageId/read — Mark message as read
   */
  async markMessageAsRead(
    userId: string,
    messageId: string,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<MessageReaderEntity>> {
    const t = locales[locale] || locales.vi;
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: {
        channel: {
          include: {
            circle: true,
          },
        },
      },
    });

    if (!message || message.deletedAt) {
      throw new NotFoundException(t.chat.messageNotFound);
    }

    await this.ensureCircleMembership(userId, message.channel.circleId, locale);

    const receipt = await this.prisma.messageReceipt.upsert({
      where: {
        messageId_userId: { messageId, userId },
      },
      update: {
        readAt: new Date(),
      },
      create: {
        messageId,
        userId,
        readAt: new Date(),
      },
      include: {
        user: {
          include: { profile: true },
        },
      },
    });

    const reader: MessageReaderEntity = {
      userId,
      displayName: receipt.user?.profile?.displayName || receipt.user?.email?.split('@')[0] || 'Member',
      avatarUrl: receipt.user?.profile?.avatarUrl || null,
      readAt: receipt.readAt.toISOString(),
    };

    // Broadcast to channel room
    this.chatGateway.broadcastMessageRead(message.channelId, messageId, reader);

    return {
      success: true,
      statusCode: 200,
      data: reader,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * PATCH /api/v1/messages/:messageId — Edit message (CHT-09)
   */
  async editMessage(
    userId: string,
    messageId: string,
    dto: EditMessageInput,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<MessageEntity>> {
    const t = locales[locale] || locales.vi;
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: {
        channel: true,
        sender: true,
      },
    });

    if (!message || message.deletedAt) {
      throw new NotFoundException(t.chat.messageNotFound);
    }

    const member = await this.ensureCircleMembership(userId, message.channel.circleId, locale);

    // Only original author can edit message (Playbook CHT-09)
    if (message.memberId !== member.id) {
      throw new ForbiddenException(t.chat.cannotEditOthersMessage);
    }

    const nextContent = dto.content.trim();
    const hasContentChanged = nextContent !== (message.content ?? '');

    const updated = await this.prisma.message.update({
      where: { id: messageId },
      data: {
        content: nextContent,
        ...(hasContentChanged ? { previousContent: message.content } : {}),
        updatedAt: new Date(),
      },
      include: MESSAGE_INCLUDE,
    });

    const formatted = this.formatMessage(updated, member.id);
    formatted.previousContent =
      updated.previousContent ??
      (hasContentChanged ? message.content : message.previousContent ?? null);
    this.chatGateway.broadcastMessageUpdated(message.channelId, formatted);

    return {
      success: true,
      statusCode: 200,
      message: t.chat.editMessageSuccess,
      data: formatted,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * DELETE /api/v1/messages/:messageId — Recall message (CHT-10)
   */
  async recallMessage(
    userId: string,
    messageId: string,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<MessageEntity>> {
    const t = locales[locale] || locales.vi;
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: {
        channel: true,
        sender: true,
        pinnedRecord: true,
      },
    });

    if (!message || message.deletedAt) {
      throw new NotFoundException(t.chat.messageNotFound);
    }

    const member = await this.ensureCircleMembership(userId, message.channel.circleId, locale);

    // Permission: message sender OR Circle OWNER/ADMIN (Playbook CHT-10)
    const isAuthor = message.memberId === member.id;
    const isCircleAdmin = member.role === 'OWNER' || member.role === 'ADMIN';

    if (!isAuthor && !isCircleAdmin) {
      throw new ForbiddenException(t.chat.cannotRecallMessage);
    }

    // If message is pinned, delete pin record first
    if (message.pinnedRecord) {
      await this.prisma.pinnedRecord
        .delete({
          where: { messageId },
        })
        .catch(() => {});
      this.chatGateway.broadcastUnpinMessage(message.channelId, { messageId });
    }

    const recalled = await this.prisma.message.update({
      where: { id: messageId },
      data: {
        deletedAt: new Date(),
        content: null,
        previousContent: null,
        fileUrl: null,
        fileName: null,
        fileSize: null,
        audioDuration: null,
      },
      include: MESSAGE_INCLUDE,
    });

    const formatted = this.formatMessage(recalled, member.id);
    this.chatGateway.broadcastMessageRecalled(message.channelId, messageId, formatted);
    this.chatGateway.broadcastMediaHubChanged(message.channel.circleId, { messageId });

    return {
      success: true,
      statusCode: 200,
      message: t.chat.recallMessageSuccess,
      data: formatted,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * GET /api/v1/channels/:channelId/messages/search — Search messages in channel (CHT-17, L1)
   */
  async searchMessages(
    userId: string,
    channelId: string,
    dto: SearchMessagesInput & { cursor?: string },
    locale: Locale = 'vi',
  ): Promise<ApiResponse<SearchMessagesResult>> {
    const t = locales[locale] || locales.vi;
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
    });

    if (!channel) {
      throw new NotFoundException(t.chat.channelNotFound);
    }

    const member = await this.ensureCircleMembership(userId, channel.circleId, locale);

    const limit = Math.min(Math.max(Number(dto.limit) || 20, 1), 50);
    const query = (dto.q || '').trim();
    const cursor = dto.cursor?.trim() || undefined;

    if (!query) {
      return {
        success: true,
        statusCode: 200,
        data: {
          messages: [],
          items: [],
          nextCursor: null,
          hasMore: false,
          total: 0,
        },
        timestamp: new Date().toISOString(),
      };
    }

    const searchWhere: Prisma.MessageWhereInput = {
      channelId,
      deletedAt: null,
      type: MessageType.TEXT,
      content: {
        contains: query,
        mode: 'insensitive',
      },
      NOT: [
        { content: { startsWith: '[CALL_SUMMARY]:' } },
        { content: { startsWith: '[GROUP_POLL]:' } },
        { content: { startsWith: '[PLANNING_SHEET]:' } },
        { content: { startsWith: '[CALENDAR_EVENT]:' } },
        { content: { startsWith: '[LIVE_WHEEL]:' } },
        { content: { startsWith: '[LOCATION_PIN]:' } },
        { content: { startsWith: '[MOMENT_REPLY]:' } },
        { content: { startsWith: '[ANONYMOUS_THOUGHT]:' } },
        { AND: [{ content: { startsWith: '{' } }, { content: { contains: '"callType"' } }] },
        { AND: [{ content: { startsWith: '{' } }, { content: { contains: '"system"' } }] },
      ],
    };
    if (member.clearedChatAt) {
      searchWhere.sentAt = { gt: member.clearedChatAt };
    }

    const [rawMessages, totalCount] = await Promise.all([
      this.prisma.message.findMany({
        where: searchWhere,
        take: limit + 1,
        ...(cursor && { skip: 1, cursor: { id: cursor } }),
        orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          channelId: true,
          memberId: true,
          type: true,
          content: true,
          fileUrl: true,
          fileName: true,
          fileSize: true,
          audioDuration: true,
          replyToId: true,
          sentAt: true,
          updatedAt: true,
          deletedAt: true,
          sender: {
            select: {
              id: true,
              circleId: true,
              userId: true,
              role: true,
              nickname: true,
              joinedAt: true,
              updatedAt: true,
              user: {
                select: COMPACT_USER_SELECT,
              },
            },
          },
        },
      }),
      this.prisma.message.count?.({ where: searchWhere }) ?? Promise.resolve(undefined),
    ]);

    const hasMore = rawMessages.length > limit;
    const pageRows = hasMore ? rawMessages.slice(0, limit) : rawMessages;
    const nextCursor = hasMore ? pageRows.at(-1)?.id ?? null : null;
    const messages = pageRows.map((m) => this.formatMessage(m, member.id));

    return {
      success: true,
      statusCode: 200,
      data: {
        messages,
        items: messages,
        nextCursor,
        hasMore,
        total: typeof totalCount === 'number' ? totalCount : messages.length,
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/v1/channels/:channelId/clear-history — Clear channel chat history (FOR_ME or EVERYONE)
   */
  async clearChannelHistory(
    userId: string,
    channelId: string,
    dto: ClearChatInput,
    locale: Locale = 'vi',
  ): Promise<ApiResponse<ClearChatResult>> {
    const t = locales[locale] || locales.vi;
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
    });

    if (!channel) {
      throw new NotFoundException(t.chat.channelNotFound);
    }

    const member = await this.ensureCircleMembership(userId, channel.circleId, locale);
    const now = new Date();
    const mode = dto.mode || 'FOR_ME';

    if (mode === 'EVERYONE') {
      // Clearing the history of the whole Circle is reserved for its owner
      if (member.role !== 'OWNER') {
        throw new ForbiddenException(t.chat.cannotRecallMessage);
      }

      // Soft-delete all active messages in this channel
      await this.prisma.message.updateMany({
        where: {
          channelId,
          deletedAt: null,
        },
        data: {
          deletedAt: now,
          content: null,
          previousContent: null,
          fileUrl: null,
          fileName: null,
          fileSize: null,
          audioDuration: null,
        },
      });

      // Clean up any pinned records in this channel
      await this.prisma.pinnedRecord.deleteMany({
        where: { message: { channelId } },
      }).catch(() => {});

      // Broadcast channel cleared event to all members in channel
      this.chatGateway.broadcastMediaHubChanged(channel.circleId, { channelId });
      this.chatGateway.broadcastChannelCleared(channelId, {
        channelId,
        mode: 'EVERYONE',
        clearedBy: member.id,
      });
    } else {
      // Mode 'FOR_ME': Update member's clearedChatAt timestamp
      await this.prisma.circleMember.update({
        where: { id: member.id },
        data: { clearedChatAt: now },
      });
      if (this.redis) {
        await this.redis.del(this.getMemberMetaCacheKey(channel.circleId, userId));
      }
    }

    return {
      success: true,
      statusCode: 200,
      message: t.chat.clearChatSuccess,
      data: {
        channelId,
        mode,
        clearedAt: now.toISOString(),
      },
      timestamp: now.toISOString(),
    };
  }
}
