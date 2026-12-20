import type { Locale } from '@circle/shared';
import { BadRequestException, Injectable, NotFoundException, ForbiddenException, Inject, forwardRef, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { MemberStatus, Notification, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';
import { PushNotificationService } from './push-notification.service';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
import { RegisterDeviceTokenDto } from './dto/register-device-token.dto';
import { NotificationType, UpdateCircleNotificationSettingsInput } from '@circle/types';

export interface CreateNotificationInput {
  userId: string;
  title: string;
  content: string;
  type: NotificationType | string;
  targetType?: string;
  targetId?: string;
  deepLink?: string;
  metadata?: Record<string, any>;
  sendPush?: boolean;
  dedupeKey?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pushService: PushNotificationService,
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
  ) {}

  /**
   * Create an in-app notification, sync realtime socket and dispatch mobile push
   */
  async createNotification(input: CreateNotificationInput) {
    const data = this.buildNotificationData(input);
    let notification: Notification;
    try {
      notification = await this.prisma.notification.create({ data });
    } catch (error) {
      if (input.dedupeKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return this.prisma.notification.findUniqueOrThrow({ where: { dedupeKey: input.dedupeKey } });
      }
      throw error;
    }
    await this.publishNotification(notification, input.sendPush);
    return notification;
  }

  async createNotificationsBatch(inputs: CreateNotificationInput[]): Promise<Notification[]> {
    if (inputs.length === 0) return [];

    if (!this.prisma.notification.createMany) {
      const settled = await Promise.allSettled(inputs.map((input) => this.createNotification(input)));
      return settled
        .filter((r): r is PromiseFulfilledResult<Notification> => r.status === 'fulfilled')
        .map((r) => r.value);
    }

    const now = new Date();
    const rows: Array<Prisma.NotificationUncheckedCreateInput & { id: string; createdAt: Date }> = inputs.map((input) => ({
      ...this.buildNotificationData(input),
      id: randomUUID(),
      createdAt: now,
    }));

    await this.prisma.notification.createMany({
      data: rows,
      skipDuplicates: true,
    });

    const distinctUserIds = [...new Set(rows.map((r) => r.userId))];
    const unreadMap = new Map<string, number>();

    if (this.prisma.notification.groupBy && distinctUserIds.length > 0) {
      try {
        const grouped = await this.prisma.notification.groupBy({
          by: ['userId'],
          where: {
            userId: { in: distinctUserIds },
            isRead: false,
            type: { notIn: this.SYSTEM_INBOX_EXCLUDED_TYPES },
          },
          _count: { _all: true },
        });
        for (const item of grouped) {
          unreadMap.set(item.userId, item._count._all);
        }
      } catch {
        // Fallback to single-notification default if groupBy fails
      }
    }

    const notifications = rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      title: row.title,
      content: row.content,
      type: row.type ?? 'SYSTEM',
      targetType: row.targetType ?? null,
      targetId: row.targetId ?? null,
      dedupeKey: row.dedupeKey ?? null,
      deepLink: row.deepLink ?? null,
      metadata: (row.metadata ?? null) as Prisma.JsonValue,
      isRead: false,
      readAt: null,
      createdAt: row.createdAt,
    })) as Notification[];

    await Promise.allSettled(
      notifications.map((notification, idx) =>
        this.publishNotification(
          notification,
          inputs[idx]?.sendPush ?? true,
          unreadMap.get(notification.userId) ?? 1,
        ),
      ),
    );

    return notifications;
  }

  buildNotificationData(input: CreateNotificationInput): Prisma.NotificationUncheckedCreateInput {
    return {
      userId: input.userId,
      title: input.title,
      content: input.content,
      type: input.type,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      ...(input.dedupeKey && { dedupeKey: input.dedupeKey }),
      deepLink: input.deepLink ?? null,
      metadata: input.metadata as Prisma.InputJsonObject | undefined,
      isRead: false,
    };
  }

  async publishNotification(
    notification: Notification,
    sendPush = true,
    precomputedUnreadCount?: number,
  ): Promise<void> {
    try {
      const { id, userId, title, content, type, targetType, targetId, deepLink } = notification;
      const unreadCount = precomputedUnreadCount !== undefined
        ? precomputedUnreadCount
        : await this.prisma.notification.count({ where: { userId, isRead: false } });
      this.chatGateway?.sendNotificationToUser(userId, { notification, unreadCount });
      if (sendPush) {
        void this.pushService.sendToUser(userId, {
          title, body: content, type, targetType, targetId, deepLink,
          metadata: notification.metadata as Record<string, unknown> | null,
          notificationId: id,
          badge: unreadCount,
        });
      }
    } catch (error) {
      this.logger.warn(`Could not publish notification ${notification.id}; the inbox entry was saved`);
    }
  }

  async getCircleSettings(userId: string, circleId: string) {
    const member = await this.prisma.circleMember.findFirst({
      where: { circleId, userId, status: MemberStatus.ACTIVE, circle: { deletedAt: null } },
      select: { notificationLevel: true, mutedUntil: true, muteCalls: true, showTypingIndicator: true },
    });
    if (!member) throw new NotFoundException('Circle membership not found');
    return member;
  }

  async updateCircleSettings(userId: string, circleId: string, input: UpdateCircleNotificationSettingsInput) {
    await this.getCircleSettings(userId, circleId);
    const durations = { '15m': 15, '1h': 60, '8h': 480, '24h': 1440 };
    const level = input?.notificationLevel;
    const mute = input?.mute;
    const muteCalls = input?.muteCalls;
    const showTypingIndicator = input?.showTypingIndicator;
    if (
      level === undefined &&
      mute === undefined &&
      muteCalls === undefined &&
      showTypingIndicator === undefined
    ) {
      throw new BadRequestException('Missing notification settings');
    }
    if (level !== undefined && !['ALL', 'MENTIONS', 'NONE'].includes(level)) {
      throw new BadRequestException('Invalid notification level');
    }
    if (mute !== undefined && mute !== null && mute !== 'forever' && !Object.hasOwn(durations, mute)) {
      throw new BadRequestException('Invalid mute duration');
    }
    if (muteCalls !== undefined && typeof muteCalls !== 'boolean') {
      throw new BadRequestException('Invalid muteCalls setting');
    }
    if (showTypingIndicator !== undefined && typeof showTypingIndicator !== 'boolean') {
      throw new BadRequestException('Invalid showTypingIndicator setting');
    }

    return this.prisma.circleMember.update({
      where: { circleId_userId: { circleId, userId } },
      data: {
        notificationLevel: level,
        mutedUntil: mute === undefined ? undefined : mute === null ? null :
          mute === 'forever' ? new Date('9999-12-31T00:00:00.000Z') :
          new Date(Date.now() + durations[mute] * 60_000),
        muteCalls,
        showTypingIndicator,
      },
      select: { notificationLevel: true, mutedUntil: true, muteCalls: true, showTypingIndicator: true },
    });
  }

  /**
   * Cursor-based paginated notification list with filters
   */
  private readonly SYSTEM_INBOX_EXCLUDED_TYPES: NotificationType[] = [
    NotificationType.CHAT_MESSAGE,
    NotificationType.MOMENT_NEW,
  ];

  async getNotifications(userId: string, query: QueryNotificationsDto) {
    const requestedLimit = Number(query.limit);
    const limit = Number.isInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 100) : 20;
    const where: any = {
      userId,
      type: { notIn: this.SYSTEM_INBOX_EXCLUDED_TYPES },
    };

    if (query.type) {
      where.type = query.type;
    }
    const isUnreadOnly = query.unreadOnly === true || String(query.unreadOnly) === 'true';
    if (isUnreadOnly) {
      where.isRead = false;
    }

    const findArgs: any = {
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    };

    if (query.cursor) {
      findArgs.cursor = { id: query.cursor };
      findArgs.skip = 1;
    }

    const items = await this.prisma.notification.findMany(findArgs);
    const hasMore = items.length > limit;
    const data = hasMore ? items.slice(0, limit) : items;
    const lastItem = data[data.length - 1];
    const nextCursor = hasMore && lastItem ? lastItem.id : null;

    return {
      data,
      nextCursor,
      hasMore,
    };
  }

  /**
   * Get accurate unread count from server
   */
  async getUnreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: {
        userId,
        isRead: false,
        type: { notIn: this.SYSTEM_INBOX_EXCLUDED_TYPES },
      },
    });
    return { unreadCount: count };
  }

  /**
   * Mark single notification as read
   */
  async markAsRead(userId: string, id: string) {
    const notif = await this.prisma.notification.findUnique({
      where: { id },
    });

    if (!notif) {
      throw new NotFoundException('Notification not found');
    }
    if (notif.userId !== userId) {
      throw new ForbiddenException('Not authorized');
    }

    if (!notif.isRead) {
      const updated = await this.prisma.notification.update({
        where: { id },
        data: { isRead: true, readAt: new Date() },
      });

      const unreadCount = await this.prisma.notification.count({
        where: {
          userId,
          isRead: false,
          type: { notIn: this.SYSTEM_INBOX_EXCLUDED_TYPES },
        },
      });

      if (this.chatGateway) {
        this.chatGateway.sendUnreadCountToUser(userId, unreadCount);
      }

      return updated;
    }

    return notif;
  }

  /**
   * Mark all notifications of user as read
   */
  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });

    if (this.chatGateway) {
      this.chatGateway.sendUnreadCountToUser(userId, 0);
    }

    return { updatedCount: result.count };
  }

  /**
   * Delete a notification
   */
  async deleteNotification(userId: string, id: string) {
    const notif = await this.prisma.notification.findUnique({
      where: { id },
    });

    if (!notif) {
      throw new NotFoundException('Notification not found');
    }
    if (notif.userId !== userId) {
      throw new ForbiddenException('Not authorized');
    }

    await this.prisma.notification.delete({
      where: { id },
    });

    if (!notif.isRead) {
      const unreadCount = await this.prisma.notification.count({
        where: {
          userId,
          isRead: false,
          type: { notIn: this.SYSTEM_INBOX_EXCLUDED_TYPES },
        },
      });
      if (this.chatGateway) {
        this.chatGateway.sendUnreadCountToUser(userId, unreadCount);
      }
    }

    return { success: true };
  }

  getWebPushKey() {
    return this.pushService.getWebPushPublicKey();
  }

  /**
   * Register or refresh device push token (upsert per deviceId)
   */
  async registerDeviceToken(userId: string, dto: RegisterDeviceTokenDto, locale: Locale = 'vi') {
    if (dto.platform === 'WEB' && !PushNotificationService.parseWebPushSubscription(dto.token)) {
      throw new BadRequestException('Invalid web push subscription payload');
    }
    // Invalidate any other user's active token on this same physical device (NOT-09)
    await this.prisma.deviceToken.updateMany({
      where: {
        deviceId: dto.deviceId,
        userId: { not: userId },
        status: 'ACTIVE',
      },
      data: {
        status: 'INVALID',
      },
    });

    const device = await this.prisma.deviceToken.upsert({
      where: {
        userId_deviceId: {
          userId,
          deviceId: dto.deviceId,
        },
      },
      update: {
        token: dto.token,
        platform: dto.platform,
        status: 'ACTIVE',
        lastSeenAt: new Date(),
      },
      create: {
        userId,
        deviceId: dto.deviceId,
        token: dto.token,
        platform: dto.platform,
        status: 'ACTIVE',
        lastSeenAt: new Date(),
      },
    });

    await this.pushService.setDeviceLocale(device.id, locale);
    return device;
  }

  /**
   * Revoke device token upon logout
   */
  async revokeDeviceToken(userId: string, deviceId: string) {
    await this.prisma.deviceToken.updateMany({
      where: {
        userId,
        deviceId,
      },
      data: {
        status: 'INVALID',
      },
    });

    return { success: true };
  }
}
