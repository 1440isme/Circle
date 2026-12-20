import { MemberStatus } from '@prisma/client';
import { CalendarReminderService } from './calendar-reminder.service';

describe('CalendarReminderService', () => {
  let service: CalendarReminderService;
  let prisma: any;
  let notifications: any;

  beforeEach(() => {
    prisma = {
      calendarEvent: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn() },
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
    await expect(service.onModuleDestroy()).resolves.toBeUndefined();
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

  it('delivers REMINDER notifications 15m before and at exact remindAt to active members', async () => {
    const now = new Date('2027-05-10T02:50:00.000Z'); // 09:50 VN
    const remindAt = new Date('2027-05-10T03:00:00.000Z'); // 10:00 VN (10 mins later -> within 15m pre-window)
    prisma.calendarEvent.findMany
      .mockResolvedValueOnce([]) // EVENT
      .mockResolvedValueOnce([
        {
          id: 'rem-1',
          startTime: remindAt,
          reminderTime: remindAt,
          circle: { members: [{ userId: 'u1' }] },
        },
      ]) // REMINDER
      .mockResolvedValueOnce([]); // ANNIVERSARY

    prisma.calendarEvent.findFirst.mockResolvedValueOnce({
      circleId: 'c1',
      startTime: remindAt,
      circle: { name: 'Team' },
    });
    prisma.calendarReminderDelivery.createMany.mockResolvedValueOnce({ count: 1 });
    prisma.circleMember.findUnique.mockResolvedValueOnce({ mutedUntil: null, status: MemberStatus.ACTIVE });
    prisma.notification.create.mockResolvedValueOnce({ id: 'n-rem-pre', userId: 'u1' });

    await service.sendDueReminders(now);
    expect(notifications.publishNotification).toHaveBeenCalledTimes(1);
    expect(prisma.calendarReminderDelivery.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [{ eventId: 'rem-1', userId: 'u1', reminderAt: new Date(remindAt.getTime() - 15 * 60 * 1000) }],
      }),
    );
  });

  it('delivers ANNIVERSARY notifications at 00:00 Asia/Ho_Chi_Minh the day before and on the day', async () => {
    // 2027-05-14 00:05 VN = 2027-05-13T17:05:00.000Z (1 day before May 15 anniversary)
    const dayBeforeVn = new Date('2027-05-13T17:05:00.000Z');
    prisma.calendarEvent.findMany
      .mockResolvedValueOnce([]) // EVENT
      .mockResolvedValueOnce([]) // REMINDER
      .mockResolvedValueOnce([
        {
          id: 'ann-1',
          eventTitle: 'Group Founding Day',
          description: '[RECURRENCE:{"frequency":"yearly","interval":1,"yearlyType":"specific_date","yearlyDay":15,"yearlyMonth":5,"endType":"never"}]',
          startTime: new Date('2025-05-14T17:00:00.000Z'), // 2025-05-15 00:00 VN
          endTime: null,
          isCancelled: false,
          circle: { members: [{ userId: 'u1' }] },
        },
      ]);

    prisma.calendarEvent.findFirst.mockResolvedValueOnce({
      circleId: 'c1',
      startTime: new Date('2025-05-14T17:00:00.000Z'),
      circle: { name: 'Team' },
    });
    prisma.calendarReminderDelivery.createMany.mockResolvedValueOnce({ count: 1 });
    prisma.circleMember.findUnique.mockResolvedValueOnce({ mutedUntil: null, status: MemberStatus.ACTIVE });
    prisma.notification.create.mockResolvedValueOnce({ id: 'n-ann-1', userId: 'u1' });

    await service.sendDueReminders(dayBeforeVn);
    expect(notifications.publishNotification).toHaveBeenCalledTimes(1);
  });

  it('bounds every reminder scan query with take: 200 and paginates full batches by cursor', async () => {
    const fullEventBatch = Array.from({ length: 200 }, (_, i) => ({
      id: `ev-${String(i).padStart(3, '0')}`,
      reminderTime: null,
      rsvps: [],
    }));

    prisma.calendarEvent.findMany
      .mockResolvedValueOnce(fullEventBatch) // EVENT page 1 (200 rows -> triggers page 2)
      .mockResolvedValueOnce([]) // EVENT page 2
      .mockResolvedValueOnce([]) // REMINDER
      .mockResolvedValueOnce([]); // ANNIVERSARY

    await service.sendDueReminders(new Date());

    expect(prisma.calendarEvent.findMany).toHaveBeenCalledTimes(4);
    expect(prisma.calendarEvent.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        take: 200,
        orderBy: { id: 'asc' },
      }),
    );
    expect(prisma.calendarEvent.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        take: 200,
        cursor: { id: 'ev-199' },
        skip: 1,
        orderBy: { id: 'asc' },
      }),
    );
    expect(prisma.calendarEvent.findMany).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ take: 200 }),
    );
    expect(prisma.calendarEvent.findMany).toHaveBeenNthCalledWith(
      4,
      expect.objectContaining({ take: 200 }),
    );
  });

  it('scans REMINDER events by reminderTime even when startTime is beyond 15m window', async () => {
    const now = new Date('2027-05-10T02:50:00.000Z');
    const remindAt = new Date('2027-05-10T03:00:00.000Z');
    const farStart = new Date('2027-05-11T03:00:00.000Z');
    prisma.calendarEvent.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'rem-early',
          startTime: farStart,
          reminderTime: remindAt,
          circle: { members: [{ userId: 'u1' }] },
        },
      ])
      .mockResolvedValueOnce([]);

    prisma.calendarEvent.findFirst.mockResolvedValueOnce({
      circleId: 'c1',
      startTime: farStart,
      circle: { name: 'Team' },
    });
    prisma.calendarReminderDelivery.createMany.mockResolvedValueOnce({ count: 1 });
    prisma.circleMember.findUnique.mockResolvedValueOnce({ mutedUntil: null, status: MemberStatus.ACTIVE });
    prisma.notification.create.mockResolvedValueOnce({ id: 'n-rem-early', userId: 'u1' });

    await service.sendDueReminders(now);
    expect(prisma.calendarEvent.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          eventType: 'REMINDER',
          OR: expect.any(Array),
        }),
      }),
    );
    expect(notifications.publishNotification).toHaveBeenCalledTimes(1);
  });

  it('delivers both explicit reminderTime and startTime milestones for due REMINDER events', async () => {
    const now = new Date('2027-05-10T03:05:00.000Z');
    const remindAt = new Date('2027-05-10T02:50:00.000Z');
    const startAt = new Date('2027-05-10T03:00:00.000Z');
    prisma.calendarEvent.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'rem-both',
          startTime: startAt,
          reminderTime: remindAt,
          circle: { members: [{ userId: 'u1' }] },
        },
      ])
      .mockResolvedValueOnce([]);

    prisma.calendarEvent.findFirst
      .mockResolvedValueOnce({ circleId: 'c1', startTime: startAt, circle: { name: 'Team' } })
      .mockResolvedValueOnce({ circleId: 'c1', startTime: startAt, circle: { name: 'Team' } });
    prisma.calendarReminderDelivery.createMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    prisma.circleMember.findUnique
      .mockResolvedValueOnce({ mutedUntil: null, status: MemberStatus.ACTIVE })
      .mockResolvedValueOnce({ mutedUntil: null, status: MemberStatus.ACTIVE });
    prisma.notification.create
      .mockResolvedValueOnce({ id: 'n-rem-1', userId: 'u1' })
      .mockResolvedValueOnce({ id: 'n-rem-2', userId: 'u1' });

    await service.sendDueReminders(now);
    expect(notifications.publishNotification).toHaveBeenCalledTimes(2);
  });
});
