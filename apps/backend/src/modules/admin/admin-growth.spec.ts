import { BadRequestException } from '@nestjs/common';
import { getAdminGrowth } from './admin-growth';

describe('getAdminGrowth', () => {
  let prisma: any;
  const fixedNow = new Date('2026-12-11T10:00:00.000Z');

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          period: '2026-12-07',
          newCircles: 3,
          signups: 12,
          activeCircles: 2,
          eligibleCircles: 2,
          activatedCircles: 1,
          retentionEligibleCircles: 1,
          retainedCircles: 1,
        },
      ]),
      $transaction: jest
        .fn()
        .mockResolvedValueOnce([100, 20, 5, 18, 4, 9, 2, 1])
        .mockResolvedValueOnce([50, 10, 1, 2]),
      message: { count: jest.fn() },
      moment: { count: jest.fn() },
      groupPoll: { count: jest.fn() },
      pollVote: { count: jest.fn() },
      calendarEvent: { count: jest.fn() },
      calendarEventRsvp: { count: jest.fn() },
      supportCase: { count: jest.fn() },
      moderationCase: { count: jest.fn() },
      user: { count: jest.fn() },
      circle: { count: jest.fn() },
    };
  });

  it('throws BadRequestException on invalid schema input', async () => {
    await expect(getAdminGrowth(prisma, { groupBy: 'year' }, fixedNow)).rejects.toThrow(BadRequestException);
  });

  it('throws BadRequestException when date range is reversed, in future, or exceeds 366 days', async () => {
    await expect(
      getAdminGrowth(prisma, { from: '2026-12-10', to: '2026-12-01' }, fixedNow),
    ).rejects.toThrow(BadRequestException);

    await expect(
      getAdminGrowth(prisma, { from: '2026-12-01', to: '2026-12-30' }, fixedNow),
    ).rejects.toThrow(BadRequestException);

    await expect(
      getAdminGrowth(prisma, { from: '2025-11-01', to: '2026-12-11' }, fixedNow),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns aggregated growth metrics with default date range', async () => {
    const res = await getAdminGrowth(prisma, {}, fixedNow);
    expect(res.to).toBe('2026-12-11');
    expect(res.from).toBe('2026-11-12');
    expect(res.timezone).toBe('Asia/Ho_Chi_Minh');
    expect(res.current).toEqual({ users: 50, circles: 10, pendingReports: 1, supportOpen: 2 });
    expect(res.activity).toEqual({
      messages: 100,
      moments: 20,
      polls: 5,
      votes: 18,
      events: 4,
      rsvps: 9,
      support: 2,
      reports: 1,
    });
    expect(res.rows).toHaveLength(1);
  });

  it('accepts explicit from/to/campaignId/groupBy parameters', async () => {
    const res = await getAdminGrowth(
      prisma,
      { from: '2026-12-01', to: '2026-12-10', campaignId: 'launch-q4', groupBy: 'day' },
      fixedNow,
    );
    expect(res.from).toBe('2026-12-01');
    expect(res.to).toBe('2026-12-10');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
