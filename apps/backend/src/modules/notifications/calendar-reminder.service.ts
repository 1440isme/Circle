import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { NotificationType } from '@circle/types';
import {
  getNotificationText,
  isEventOccurringOnDate,
  parseDateKey,
  parseEventRecurrence,
  toVnDateKey,
} from '@circle/shared';
import { MemberStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from './notifications.service';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
export const REMINDER_SCAN_BATCH_SIZE = 200;
const MAX_BATCHES_PER_SWEEP = 25;

@Injectable()
export class CalendarReminderService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(CalendarReminderService.name);
  private timer?: ReturnType<typeof setInterval>;
  private startupTimer?: ReturnType<typeof setTimeout>;
  private inFlight?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  onApplicationBootstrap() {
    const tick = () => {
      if (!this.inFlight) {
        this.inFlight = this.sendDueReminders()
          .catch(() => this.logger.warn('Calendar reminder sweep failed'))
          .finally(() => { this.inFlight = undefined; });
      }
    };
    this.startupTimer = setTimeout(tick, 5_000);
    this.startupTimer.unref();
    this.timer = setInterval(tick, 60_000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    if (this.startupTimer) clearTimeout(this.startupTimer);
    clearInterval(this.timer);
    await this.inFlight;
  }

  private vnMidnightUtc(dateKey: string): Date {
    const [y = 1970, m = 1, d = 1] = dateKey.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - VN_OFFSET_MS);
  }

  async sendDueReminders(now = new Date()): Promise<void> {
    const lookbackCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // 1. EVENT reminders (to YES RSVPs when reminderTime <= now; allow 0-minute reminders where reminderTime === startTime)
    let eventCursorId: string | undefined;
    for (let batch = 0; batch < MAX_BATCHES_PER_SWEEP; batch++) {
      const events = await this.prisma.calendarEvent.findMany({
        where: {
          eventType: 'EVENT',
          reminderTime: { gte: lookbackCutoff, lte: now },
          startTime: { gte: lookbackCutoff },
          isCancelled: false,
          circle: { deletedAt: null },
        },
        select: { id: true, reminderTime: true, rsvps: { where: { status: 'YES' }, select: { userId: true } } },
        orderBy: { id: 'asc' },
        take: REMINDER_SCAN_BATCH_SIZE,
        ...(eventCursorId ? { cursor: { id: eventCursorId }, skip: 1 } : {}),
      });

      for (const event of events) {
        if (!event.reminderTime) continue;
        const reminderAt = event.reminderTime;
        const outcome = await Promise.allSettled(event.rsvps.map(({ userId }) => this.deliver(event.id, userId, reminderAt)));
        if (outcome.some((entry) => entry.status === 'rejected')) {
          this.logger.warn(`Some reminders for calendar event ${event.id} were not saved`);
        }
      }

      if (events.length < REMINDER_SCAN_BATCH_SIZE) break;
      eventCursorId = events[events.length - 1]?.id;
      if (!eventCursorId) break;
    }

    // 2. REMINDER notifications (explicit reminderTime < startTime -> at reminderTime & startTime; otherwise 15m before + at startTime)
    const fifteenMinsLater = new Date(now.getTime() + 15 * 60 * 1000);
    let reminderCursorId: string | undefined;
    for (let batch = 0; batch < MAX_BATCHES_PER_SWEEP; batch++) {
      const reminders = await this.prisma.calendarEvent.findMany({
        where: {
          eventType: 'REMINDER',
          isCancelled: false,
          circle: { deletedAt: null },
          OR: [
            { startTime: { gte: lookbackCutoff, lte: fifteenMinsLater } },
            { reminderTime: { gte: lookbackCutoff, lte: fifteenMinsLater } },
          ],
        },
        select: {
          id: true,
          startTime: true,
          reminderTime: true,
          circle: { select: { members: { where: { status: MemberStatus.ACTIVE }, select: { userId: true } } } },
        },
        orderBy: { id: 'asc' },
        take: REMINDER_SCAN_BATCH_SIZE,
        ...(reminderCursorId ? { cursor: { id: reminderCursorId }, skip: 1 } : {}),
      });

      for (const rem of reminders) {
        const remindAt = rem.reminderTime || rem.startTime;
        const preRemindAt = new Date(remindAt.getTime() - 15 * 60 * 1000);
        const dueMilestones: Date[] = [];
        if (preRemindAt <= now && remindAt > now) {
          dueMilestones.push(preRemindAt);
        }
        if (remindAt <= now && remindAt >= lookbackCutoff) {
          dueMilestones.push(remindAt);
        }
        if (
          rem.reminderTime &&
          rem.startTime.getTime() !== remindAt.getTime() &&
          rem.startTime <= now &&
          rem.startTime >= lookbackCutoff
        ) {
          dueMilestones.push(rem.startTime);
        }
        for (const milestone of dueMilestones) {
          const outcome = await Promise.allSettled(
            rem.circle.members.map(({ userId }) => this.deliverGeneric(rem.id, userId, milestone)),
          );
          if (outcome.some((entry) => entry.status === 'rejected')) {
            this.logger.warn(`Some reminders for calendar reminder ${rem.id} were not saved`);
          }
        }
      }

      if (reminders.length < REMINDER_SCAN_BATCH_SIZE) break;
      reminderCursorId = reminders[reminders.length - 1]?.id;
      if (!reminderCursorId) break;
    }

    // 3. ANNIVERSARY notifications (at 00:00 Asia/Ho_Chi_Minh the day before AND on the day, to all ACTIVE members)
    const todayVnKey = toVnDateKey(now);
    const todayVnMidnight = this.vnMidnightUtc(todayVnKey);
    const tomorrowVnKey = toVnDateKey(new Date(todayVnMidnight.getTime() + 25 * 60 * 60 * 1000));
    const todayDateObj = parseDateKey(todayVnKey);
    const tomorrowDateObj = parseDateKey(tomorrowVnKey);

    let anniversaryCursorId: string | undefined;
    for (let batch = 0; batch < MAX_BATCHES_PER_SWEEP; batch++) {
      const anniversaries = await this.prisma.calendarEvent.findMany({
        where: {
          eventType: 'ANNIVERSARY',
          isCancelled: false,
          circle: { deletedAt: null },
        },
        select: {
          id: true,
          eventTitle: true,
          description: true,
          startTime: true,
          endTime: true,
          reminderTime: true,
          isCancelled: true,
          circle: { select: { members: { where: { status: MemberStatus.ACTIVE }, select: { userId: true } } } },
        },
        orderBy: { id: 'asc' },
        take: REMINDER_SCAN_BATCH_SIZE,
        ...(anniversaryCursorId ? { cursor: { id: anniversaryCursorId }, skip: 1 } : {}),
      });

      for (const ann of anniversaries) {
        const { recurrenceConfig } = parseEventRecurrence(ann.description);
        const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');
        const annStartKey = toVnDateKey(ann.startTime);

        const matchesDay = (targetKey: string, targetDate: Date): boolean => {
          if (!isRecurring) {
            return annStartKey === targetKey;
          }
          return isEventOccurringOnDate(
            {
              id: ann.id,
              eventTitle: ann.eventTitle,
              description: ann.description,
              startTime: ann.startTime.toISOString(),
              endTime: ann.endTime ? ann.endTime.toISOString() : null,
              isCancelled: ann.isCancelled,
            },
            targetDate,
          );
        };

        const isTodayAnniversary = matchesDay(todayVnKey, todayDateObj);
        const isTomorrowAnniversary = matchesDay(tomorrowVnKey, tomorrowDateObj);

        if (isTodayAnniversary || isTomorrowAnniversary) {
          // Use distinct milestone timestamp for on-day vs day-before so both deliver cleanly if recurring daily/consecutive
          const milestoneAt = isTodayAnniversary
            ? todayVnMidnight
            : new Date(todayVnMidnight.getTime() + 1);
          const outcome = await Promise.allSettled(
            ann.circle.members.map(({ userId }) => this.deliverGeneric(ann.id, userId, milestoneAt)),
          );
          if (outcome.some((entry) => entry.status === 'rejected')) {
            this.logger.warn(`Some reminders for anniversary ${ann.id} were not saved`);
          }
        }
        if (ann.reminderTime && ann.reminderTime <= now && ann.reminderTime >= lookbackCutoff) {
          const outcome = await Promise.allSettled(
            ann.circle.members.map(({ userId }) => this.deliverGeneric(ann.id, userId, ann.reminderTime!)),
          );
          if (outcome.some((entry) => entry.status === 'rejected')) {
            this.logger.warn(`Some custom reminders for anniversary ${ann.id} were not saved`);
          }
        }
      }

      if (anniversaries.length < REMINDER_SCAN_BATCH_SIZE) break;
      anniversaryCursorId = anniversaries[anniversaries.length - 1]?.id;
      if (!anniversaryCursorId) break;
    }
  }

  private async deliverGeneric(eventId: string, userId: string, reminderAt: Date): Promise<void> {
    const result = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const event = await tx.calendarEvent.findFirst({
        where: {
          id: eventId,
          isCancelled: false,
          circle: { deletedAt: null, members: { some: { userId, status: MemberStatus.ACTIVE } } },
        },
        select: { circleId: true, startTime: true, circle: { select: { name: true } } },
      });
      if (!event) return null;

      const inserted = await tx.calendarReminderDelivery.createMany({
        data: [{ eventId, userId, reminderAt }],
        skipDuplicates: true,
      });
      if (!inserted.count) return null;

      const member = await tx.circleMember.findUnique({
        where: { circleId_userId: { circleId: event.circleId, userId } },
        select: { mutedUntil: true, status: true },
      });
      if (!member || member.status !== MemberStatus.ACTIVE) return null;

      const metadata = { circleId: event.circleId, circleName: event.circle.name, eventStart: event.startTime.toISOString() };
      const text = getNotificationText(NotificationType.CALENDAR_REMINDER, metadata, 'vi')!;
      const notification = await tx.notification.create({
        data: this.notifications.buildNotificationData({
          ...text, userId, type: NotificationType.CALENDAR_REMINDER, targetType: 'calendar', targetId: eventId, metadata,
        }),
      });
      return { notification, sendPush: !member.mutedUntil || member.mutedUntil <= now };
    });
    if (result) await this.notifications.publishNotification(result.notification, result.sendPush);
  }

  private async deliver(eventId: string, userId: string, reminderAt: Date): Promise<void> {
    const result = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const lookbackCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const event = await tx.calendarEvent.findFirst({
        where: {
          id: eventId,
          reminderTime: { equals: reminderAt, lte: now },
          startTime: { gte: lookbackCutoff },
          isCancelled: false,
          rsvps: { some: { userId, status: 'YES' } },
          circle: { deletedAt: null, members: { some: { userId, status: MemberStatus.ACTIVE } } },
        },
        select: { circleId: true, startTime: true, circle: { select: { name: true } } },
      });
      if (!event) return null;

      const inserted = await tx.calendarReminderDelivery.createMany({
        data: [{ eventId, userId, reminderAt }],
        skipDuplicates: true,
      });
      if (!inserted.count) return null;

      const member = await tx.circleMember.findUnique({
        where: { circleId_userId: { circleId: event.circleId, userId } },
        select: { mutedUntil: true, status: true },
      });
      if (!member || member.status !== MemberStatus.ACTIVE) return null;

      const metadata = { circleId: event.circleId, circleName: event.circle.name, eventStart: event.startTime.toISOString() };
      const text = getNotificationText(NotificationType.CALENDAR_REMINDER, metadata, 'vi')!;
      const notification = await tx.notification.create({
        data: this.notifications.buildNotificationData({
          ...text, userId, type: NotificationType.CALENDAR_REMINDER, targetType: 'calendar', targetId: eventId, metadata,
        }),
      });
      return { notification, sendPush: !member.mutedUntil || member.mutedUntil <= now };
    });
    if (result) await this.notifications.publishNotification(result.notification, result.sendPush);
  }
}
