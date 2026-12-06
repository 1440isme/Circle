import {
  Injectable,
  Optional,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { MemberStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ChatGateway } from './chat.gateway';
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

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatGateway: ChatGateway,
    @Optional() private readonly notificationEvents?: NotificationEventsService,
  ) {}

  /**
   * Helper to ensure user is an active member of the Circle
   */
  async ensureCircleMembership(userId: string, circleId: string, locale: Locale) {
    const t = locales[locale] || locales.vi;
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
            joinedAt: msg.sender.joinedAt.toISOString(),
            updatedAt: msg.sender.updatedAt.toISOString(),
            user: msg.sender.user
              ? {
                  id: msg.sender.user.id,
                  email: msg.sender.user.email,
                  isActivated: msg.sender.user.isActivated,
                  globalRole: msg.sender.user.globalRole,
                  createdAt: msg.sender.user.createdAt.toISOString(),
                  updatedAt: msg.sender.user.updatedAt.toISOString(),
                  profile: msg.sender.user.profile
                    ? {
                        id: msg.sender.user.profile.id,
                        userId: msg.sender.user.profile.userId,
                        displayName: msg.sender.user.profile.displayName,
                        avatarUrl: msg.sender.user.profile.avatarUrl,
                        bio: msg.sender.user.profile.bio,
                        dateOfBirth: msg.sender.user.profile.dateOfBirth?.toISOString() || null,
                        updatedAt: msg.sender.user.profile.updatedAt.toISOString(),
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
      receipts: msg.receipts?.map((r: any) => ({
        id: r.id,
        messageId: r.messageId,
        userId: r.userId,
        readAt: r.readAt instanceof Date ? r.readAt.toISOString() : new Date(r.readAt).toISOString(),
      })) || [],
    };
  }

  /**
   * GET /api/v1/channels/:channelId/messages — Cursor-based message pagination
   */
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

    const include = {
      sender: { include: { user: { include: { profile: true } } } },
      replyTo: { include: { sender: { include: { user: { include: { profile: true } } } } } },
      reactions: { include: { member: { include: { user: { include: { profile: true } } } } } },
      pinnedRecord: true,
      receipts: { include: { user: { include: { profile: true } } } },
    } as const;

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
    const rawMessages = await this.prisma.message.findMany({
      where: baseWhere,
      take: limit + 1,
      ...(cursor && { skip: 1, cursor: { id: cursor } }),
      orderBy: [{ sentAt: order }, { id: order }],
      include,
    });

    const hasMore = rawMessages.length > limit;
    if (hasMore) {
      rawMessages.pop();
    }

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
      include: {
        sender: { include: { user: { include: { profile: true } } } },
        replyTo: { include: { sender: { include: { user: { include: { profile: true } } } } } },
        reactions: { include: { member: { include: { user: { include: { profile: true } } } } } },
        pinnedRecord: true,
        receipts: { include: { user: { include: { profile: true } } } },
      },
    });

    const formatted = this.formatMessage(rawMessage, member.id);

    // Broadcast realtime event to all clients in the channel
    this.chatGateway.broadcastNewMessage(channelId, formatted);

    if (!/^\[(?:GROUP_POLL|PLANNING_SHEET|CALENDAR_EVENT|LIVE_WHEEL|CALL_SUMMARY)\]:/.test(rawMessage.content ?? '')) {
      await this.notificationEvents?.notifyCircle({
        circleId: channel.circleId, actorId: userId, type: NotificationType.CHAT_MESSAGE,
        targetId: rawMessage.id, channelId, message: rawMessage.content ?? undefined,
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
      include: {
        member: {
          include: {
            user: {
              include: {
                profile: true,
              },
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
            sender: { include: { user: { include: { profile: true } } } },
            replyTo: { include: { sender: { include: { user: { include: { profile: true } } } } } },
            reactions: { include: { member: { include: { user: { include: { profile: true } } } } } },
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
      include: {
        sender: { include: { user: { include: { profile: true } } } },
        replyTo: { include: { sender: { include: { user: { include: { profile: true } } } } } },
        reactions: { include: { member: { include: { user: { include: { profile: true } } } } } },
        pinnedRecord: true,
        receipts: { include: { user: { include: { profile: true } } } },
      },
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
      include: {
        sender: { include: { user: { include: { profile: true } } } },
        replyTo: { include: { sender: { include: { user: { include: { profile: true } } } } } },
        reactions: { include: { member: { include: { user: { include: { profile: true } } } } } },
        pinnedRecord: true,
        receipts: { include: { user: { include: { profile: true } } } },
      },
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
   * GET /api/v1/channels/:channelId/messages/search — Search messages in channel (CHT-17)
   */
  async searchMessages(
    userId: string,
    channelId: string,
    dto: SearchMessagesInput,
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

    const limit = Math.min(Number(dto.limit) || 20, 50);
    const query = dto.q.trim();

    const searchWhere: Prisma.MessageWhereInput = {
      channelId,
      deletedAt: null,
      content: {
        contains: query,
        mode: 'insensitive',
      },
      NOT: { content: { startsWith: '[CALL_SUMMARY]:' } },
    };
    if (member.clearedChatAt) {
      searchWhere.sentAt = { gt: member.clearedChatAt };
    }

    const rawMessages = await this.prisma.message.findMany({
      where: searchWhere,
      take: limit,
      orderBy: { sentAt: 'desc' },
      include: {
        sender: { include: { user: { include: { profile: true } } } },
        replyTo: { include: { sender: { include: { user: { include: { profile: true } } } } } },
        reactions: { include: { member: { include: { user: { include: { profile: true } } } } } },
        pinnedRecord: true,
        receipts: { include: { user: { include: { profile: true } } } },
      },
    });

    const messages = rawMessages
      .map((m) => this.formatMessage(m, member.id))
      .filter((m) => {
        if (!m.content) return true;
        if (m.content.startsWith('[CALL_SUMMARY]:')) return false;
        if ((m.type as string) === 'CALL_SUMMARY') return false;
        if (m.content.startsWith('{') && (m.content.includes('"callType"') || m.content.includes('"system"'))) {
          return false;
        }
        return true;
      });

    return {
      success: true,
      statusCode: 200,
      data: {
        messages,
        total: messages.length,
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
