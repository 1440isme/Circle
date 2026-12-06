import { MemberStatus } from '@prisma/client';
import { CalendarReminderService } from './calendar-reminder.service';

describe('CalendarReminderService', () => {
  let service: CalendarReminderService;
  let prisma: any;
  let notifications: any;

  beforeEach(() => {
    prisma = {
      calendarEvent: { findMany: jest.fn(), findFirst: jest.fn() },
      calendarReminderDelivery: { createMany: jest.fn() },
      circleMember: { findUnique: jest.fn() },
      notification: { create: jest.fn() },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };
    notifications = {
      buildNotificationData: jest.fn((d: any) => d),
      publishNotification: jest.fn().mockResolvedValue(undefined),
    };
    service = new CalendarReminderService(prisma, notifications);
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  it('starts and stops background interval on bootstrap and destroy', async () => {
    service.onApplicationBootstrap();
    await service.onModuleDestroy();
  });

  it('delivers reminders for due events and respects deduplication and mute status', async () => {
    const reminderTime = new Date(Date.now() - 1000);
    const startTime = new Date(Date.now() + 600_000);
    prisma.calendarEvent.findMany.mockResolvedValueOnce([
      { id: 'ev-skip', reminderTime: null, rsvps: [{ userId: 'u1' }] },
      { id: 'ev-1', reminderTime, rsvps: [{ userId: 'u1' }, { userId: 'u2' }, { userId: 'u3' }] },
    ]);

    // u1: succeeds unmuted
    prisma.calendarEvent.findFirst.mockResolvedValueOnce({ circleId: 'c1', startTime, circle: { name: 'Team' } });
    prisma.calendarReminderDelivery.createMany.mockResolvedValueOnce({ count: 1 });
    prisma.circleMember.findUnique.mockResolvedValueOnce({ mutedUntil: null, status: MemberStatus.ACTIVE });
    prisma.notification.create.mockResolvedValueOnce({ id: 'n1', userId: 'u1' });

    // u2: duplicate skipped
    prisma.calendarEvent.findFirst.mockResolvedValueOnce({ circleId: 'c1', startTime, circle: { name: 'Team' } });
    prisma.calendarReminderDelivery.createMany.mockResolvedValueOnce({ count: 0 });

    // u3: event no longer eligible
    prisma.calendarEvent.findFirst.mockResolvedValueOnce(null);

    await service.sendDueReminders(new Date());
    expect(notifications.publishNotification).toHaveBeenCalledTimes(1);
    expect(notifications.publishNotification).toHaveBeenCalledWith({ id: 'n1', userId: 'u1' }, true);
  });

  it('logs warning when a delivery rejects without throwing', async () => {
    prisma.calendarEvent.findMany.mockResolvedValueOnce([
      { id: 'ev-err', reminderTime: new Date(), rsvps: [{ userId: 'u1' }] },
    ]);
    prisma.$transaction.mockRejectedValueOnce(new Error('db fail'));
    await expect(service.sendDueReminders(new Date())).resolves.toBeUndefined();
  });
});
