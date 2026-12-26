import { Injectable, Logger } from '@nestjs/common';
import { MemberRole, MemberStatus } from '@prisma/client';
import { NotificationType } from '@circle/types';
import { getNotificationText } from '@circle/shared';
import { PrismaService } from '../../database/prisma.service';
import { CreateNotificationInput, NotificationsService } from './notifications.service';

interface CircleNotification {
  circleId: string;
  actorId: string;
  type: NotificationType;
  targetId: string;
  channelId?: string;
  eventStart?: string;
  memberName?: string;
  message?: string;
  userIds?: readonly string[];
  ownerOnly?: boolean;
  membershipAt?: Date;
}

function normalizeMentionName(name?: string | null) {
  return name?.trim().normalize('NFC').toLowerCase() ?? '';
}

function extractMentions(message: string, candidates: string[]) {
  const names = [...new Set(candidates.filter(Boolean))].sort((a, b) => b.length - a.length);
  const alternatives = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const pattern = new RegExp(`(?:^|[^\\p{L}\\p{N}_@])@(${alternatives})(?![\\p{L}\\p{N}_])`, 'gu');
  return new Set([...message.normalize('NFC').toLowerCase().matchAll(pattern)].map((match) => match[1]));
}

@Injectable()
export class NotificationEventsService {
  private readonly logger = new Logger(NotificationEventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async notifyMoment(actorId: string, momentId: string, circleIds: readonly string[], durable = false): Promise<void> {
    const notified = new Set<string>();
    for (const circleId of new Set(circleIds)) {
      await this.notifyCircle({ circleId, actorId, targetId: momentId, type: NotificationType.MOMENT_NEW }, notified, durable);
    }
  }

  async notifyCircleInvite(actorId: string, circleId: string, userIds: readonly string[], inviteCode?: string): Promise<void> {
    try {
      const circle = await this.prisma.circle.findFirst({
        where: { id: circleId, deletedAt: null },
        select: { name: true },
      });
      if (!circle) return;

      const targetUserIds = userIds.filter((id) => id !== actorId);
      if (!targetUserIds.length) return;

      const metadata = {
        circleId,
        circleName: circle.name,
        ...(inviteCode ? { inviteCode } : { recipientBoundInvite: true }),
      };
      const text = getNotificationText(NotificationType.CIRCLE_INVITE, metadata, 'vi');
      const title = text?.title || 'Lời mời tham gia Vòng tròn';
      const content = text?.content || `Bạn nhận được lời mời tham gia ${circle.name}.`;

      const inputs: CreateNotificationInput[] = targetUserIds.map((targetUserId) => ({
        userId: targetUserId,
        type: NotificationType.CIRCLE_INVITE,
        title,
        content,
        targetType: 'circle',
        targetId: circleId,
        metadata,
        ...(inviteCode
          ? { deepLink: `/circles?joinCode=${inviteCode}` }
          : {
              deepLink: '/notifications',
              dedupeKey: `circle-member-invitation:${circleId}:${targetUserId}`,
            }),
        sendPush: true,
      }));

      if (inviteCode && typeof this.notifications.createNotificationsBatch === 'function') {
        await this.notifications.createNotificationsBatch(inputs);
        return;
      }

      const deliveries = await Promise.allSettled(
        inputs.map((input) => this.notifications.createNotification(input)),
      );
      if (!inviteCode) {
        const failure = deliveries.find((delivery) => delivery.status === 'rejected');
        if (failure?.status === 'rejected') throw failure.reason;
      }
    } catch (error) {
      if (!inviteCode) throw error;
      this.logger.error(`Could not dispatch CIRCLE_INVITE notifications`, error instanceof Error ? error.stack : undefined);
    }
  }

  async notifyDirectUser(
    userId: string,
    circleId: string,
    type: NotificationType,
    extraMetadata?: { memberName?: string },
  ): Promise<void> {
    try {
      const circle = await this.prisma.circle.findFirst({
        where: { id: circleId, deletedAt: null },
        select: { name: true },
      });
      if (!circle) return;

      const metadata = {
        circleId,
        circleName: circle.name,
        ...(extraMetadata?.memberName ? { memberName: extraMetadata.memberName } : {}),
      };
      const text = getNotificationText(type, metadata, 'vi');
      if (!text) return;

      await this.notifications.createNotification({
        userId,
        type,
        title: text.title,
        content: text.content,
        targetType: 'circle',
        targetId: circleId,
        metadata,
        sendPush: true,
      });
    } catch (error) {
      this.logger.error(
        `Could not dispatch direct ${type} notification for circle ${circleId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async notifyCircle(event: CircleNotification, notified?: Set<string>, durable = false): Promise<void> {
    try {
      const circle = await this.prisma.circle.findFirst({
        where: { id: event.circleId, deletedAt: null },
        select: {
          name: true,
          members: {
            where: {
              status: MemberStatus.ACTIVE,
              userId: { not: event.actorId, ...(event.userIds && { in: [...new Set(event.userIds)] }) },
              ...(event.ownerOnly && { role: MemberRole.OWNER }),
              ...(event.membershipAt && { joinedAt: { lte: event.membershipAt } }),
            },
            select: {
              userId: true,
              nickname: true,
              notificationLevel: true,
              mutedUntil: true,
              muteCalls: true,
              user: { select: { email: true, profile: { select: { displayName: true, handle: true } } } },
            },
          },
        },
      });
      if (!circle) return;

      const isChat = event.type === NotificationType.CHAT_MESSAGE;
      const now = new Date();
      const everybody = ['all', 'mọi người'];
      const recipients = circle.members.map((member) => ({
        member,
        names: [member.nickname, member.user.profile?.displayName, member.user.profile?.handle, member.user.email.split('@')[0]]
          .map(normalizeMentionName),
      }));
      const mentions = isChat && event.message?.includes('@')
        ? extractMentions(event.message, [...everybody, ...recipients.flatMap(({ names }) => names)])
        : new Set<string>();
      const mentionsEveryone = everybody.some((name) => mentions.has(name));
      const batchInputs: CreateNotificationInput[] = [];
      for (const { member, names } of recipients) {
        if (notified?.has(member.userId) || (isChat && member.notificationLevel === 'NONE')) continue;
        if (event.type === NotificationType.CALL_MISSED && member.muteCalls) continue;
        const mention = mentionsEveryone || names.some((name) => mentions.has(name));
        if (isChat && member.notificationLevel === 'MENTIONS' && !mention) continue;
        const metadata = {
          circleId: event.circleId,
          circleName: circle.name,
          ...(event.channelId && { channelId: event.channelId }),
          ...(event.eventStart && { eventStart: event.eventStart }),
          ...(event.memberName && { memberName: event.memberName }),
          mention,
        };
        const text = getNotificationText(event.type, metadata, 'vi');
        if (!text) continue;
        const { title, content } = text;
        notified?.add(member.userId);
        batchInputs.push({
          userId: member.userId,
          type: event.type,
          title,
          content,
          targetType: isChat ? 'message' : event.type.startsWith('POLL_') ? 'poll' :
            event.type.startsWith('CALENDAR_') ? 'calendar' : event.type === NotificationType.MOMENT_NEW ? 'moment' :
            event.type === NotificationType.CALL_MISSED ? 'call' : 'circle',
          targetId: event.targetId,
          metadata,
          ...(durable && { dedupeKey: 'moment:' + event.targetId + ':' + member.userId }),
          sendPush: !member.mutedUntil || member.mutedUntil <= now,
        });
      }

      if (batchInputs.length === 0) return;

      // Recoverable deliveries must publish only if their dedupe key was inserted.
      if (!durable && typeof this.notifications.createNotificationsBatch === 'function') {
        await this.notifications.createNotificationsBatch(batchInputs);
        return;
      }

      const results = await Promise.allSettled(
        batchInputs.map((input) => this.notifications.createNotification(input)),
      );
      const failed = results.filter((result) => result.status === 'rejected').length;
      if (failed && durable) throw new Error("Moment inbox delivery incomplete");
      if (failed) this.logger.warn(`${event.type} ${event.targetId}: ${failed} in-app notifications failed`);
    } catch (error) {
      if (durable) throw error;
      this.logger.error(`Could not dispatch ${event.type} ${event.targetId}`, error instanceof Error ? error.stack : undefined);
    }
  }
}
