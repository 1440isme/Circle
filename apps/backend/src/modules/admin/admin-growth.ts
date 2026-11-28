import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../../database/prisma.service';

const dayMs = 86_400_000;
const offsetMs = 7 * 3_600_000;
const timezone = 'Asia/Ho_Chi_Minh';
const rangeSchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  campaignId: z.string().max(80).optional(),
  groupBy: z.enum(['day', 'week', 'month']).default('week'),
});

export async function getAdminGrowth(prisma: PrismaService, input: unknown, now = new Date()) {
  const parsed = rangeSchema.safeParse(input);
  if (!parsed.success) throw new BadRequestException('Invalid growth date range');
  const today = new Date(now.getTime() + offsetMs).toISOString().slice(0, 10);
  const from = parsed.data.from ?? new Date(now.getTime() + offsetMs - 29 * dayMs).toISOString().slice(0, 10);
  const to = parsed.data.to ?? today;
  const fromLocal = Date.parse(from);
  const toLocal = Date.parse(to);
  if (to < from || to > today || toLocal - fromLocal >= 366 * dayMs) {
    throw new BadRequestException('Growth range must cover at most 366 days and end by today');
  }
  const start = new Date(fromLocal - offsetMs);
  const end = new Date(Math.min(toLocal - offsetMs + dayMs, now.getTime()));
  const maturity = new Date(now.getTime() - 7 * dayMs);
  const retentionMaturity = new Date(now.getTime() - 14 * dayMs);
  const activityEnd = new Date(Math.min(now.getTime(), end.getTime() + 14 * dayMs));
  const groupBy = parsed.data.groupBy;
  const campaign = parsed.data.campaignId ?? null;
  const rows = await prisma.$queryRaw<{
    period: string;
    newCircles: number;
    signups: number;
    activeCircles: number;
    eligibleCircles: number;
    activatedCircles: number;
    retentionEligibleCircles: number;
    retainedCircles: number;
  }[]>`
    WITH range_circles AS (
      SELECT id, "createdAt" FROM "Circle"
      WHERE "createdAt" >= ${start} AND "createdAt" < ${end}
        AND (${campaign}::text IS NULL OR "growthCampaignId" = ${campaign})
    ),
    events AS (
      SELECT m."circleId" AS circle_id, m."userId" AS user_id, msg."sentAt" AS occurred_at
      FROM "Message" msg JOIN "CircleMember" m ON m.id = msg."memberId"
      WHERE msg."sentAt" >= ${start} AND msg."sentAt" < ${activityEnd} AND msg."deletedAt" IS NULL
      UNION ALL
      SELECT p."circleId", m."userId", v."votedAt"
      FROM "PollVote" v JOIN "GroupPoll" p ON p.id = v."pollId"
      JOIN "CircleMember" m ON m.id = v."memberId"
      WHERE v."votedAt" >= ${start} AND v."votedAt" < ${activityEnd}
      UNION ALL
      SELECT e."circleId", r."userId", r."createdAt"
      FROM "CalendarEventRsvp" r JOIN "CalendarEvent" e ON e.id = r."eventId"
      WHERE r."createdAt" >= ${start} AND r."createdAt" < ${activityEnd}
    ),
    active AS (
      SELECT DATE_TRUNC(${groupBy}, occurred_at + INTERVAL '7 hours') AS period
      FROM events JOIN "Circle" ON "Circle".id = events.circle_id
      WHERE occurred_at < ${end} AND (${campaign}::text IS NULL OR "Circle"."growthCampaignId" = ${campaign})
      GROUP BY 1, circle_id HAVING COUNT(DISTINCT user_id) >= 2
    ),
    cohort AS (
      SELECT DATE_TRUNC(${groupBy}, c."createdAt" + INTERVAL '7 hours') AS period,
             c.id, c."createdAt" <= ${maturity} AS eligible,
             c."createdAt" <= ${retentionMaturity} AS retention_eligible,
             COUNT(DISTINCT e.user_id) FILTER (WHERE e.occurred_at < c."createdAt" + INTERVAL '7 days') >= 2 AS activated,
             COUNT(DISTINCT e.user_id) FILTER (WHERE e.occurred_at >= c."createdAt" + INTERVAL '7 days') >= 2 AS retained
      FROM range_circles c LEFT JOIN events e ON e.circle_id = c.id
        AND e.occurred_at >= c."createdAt" AND e.occurred_at < c."createdAt" + INTERVAL '14 days'
      GROUP BY c.id, c."createdAt"
    ),
    periods AS (
      SELECT GENERATE_SERIES(
        DATE_TRUNC(${groupBy}, ${from}::date::timestamp),
        DATE_TRUNC(${groupBy}, ${to}::date::timestamp),
        ('1 ' || ${groupBy})::interval
      ) AS period
    ),
    signup_totals AS (
      SELECT DATE_TRUNC(${groupBy}, "createdAt" + INTERVAL '7 hours') AS period, COUNT(*)::int AS total
      FROM "User" WHERE "createdAt" >= ${start} AND "createdAt" < ${end} AND "globalRole" = 'USER'
        AND (${campaign}::text IS NULL OR "growthCampaignId" = ${campaign})
      GROUP BY 1
    ),
    active_totals AS (SELECT period, COUNT(*)::int AS total FROM active GROUP BY period),
    cohort_totals AS (
      SELECT period, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE eligible)::int AS eligible,
             COUNT(*) FILTER (WHERE eligible AND activated)::int AS activated,
             COUNT(*) FILTER (WHERE retention_eligible AND activated)::int AS retention_eligible,
             COUNT(*) FILTER (WHERE retention_eligible AND activated AND retained)::int AS retained
      FROM cohort GROUP BY period
    )
    SELECT TO_CHAR(p.period, 'YYYY-MM-DD') AS period,
           COALESCE(c.total, 0) AS "newCircles",
           COALESCE(signup_totals.total, 0) AS "signups",
           COALESCE(a.total, 0) AS "activeCircles",
           COALESCE(c.eligible, 0) AS "eligibleCircles",
           COALESCE(c.activated, 0) AS "activatedCircles",
           COALESCE(c.retention_eligible, 0) AS "retentionEligibleCircles",
           COALESCE(c.retained, 0) AS "retainedCircles"
    FROM periods p LEFT JOIN signup_totals USING (period) LEFT JOIN active_totals a USING (period) LEFT JOIN cohort_totals c USING (period)
    ORDER BY p.period
  `;

  const range = { gte: start, lt: end };
  const [messages, moments, polls, votes, events, rsvps, support, reports] = await prisma.$transaction([
    prisma.message.count({ where: { sentAt: range, deletedAt: null } }),
    prisma.moment.count({ where: { createdAt: range, deletedAt: null } }),
    prisma.groupPoll.count({ where: { createdAt: range } }),
    prisma.pollVote.count({ where: { votedAt: range } }),
    prisma.calendarEvent.count({ where: { createdAt: range } }),
    prisma.calendarEventRsvp.count({ where: { createdAt: range } }),
    prisma.supportCase.count({ where: { createdAt: range } }),
    prisma.moderationCase.count({ where: { createdAt: range } }),
  ]);
  const [users, circles, pendingReports, supportOpen] = await prisma.$transaction([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.circle.count({ where: { deletedAt: null } }),
    prisma.moderationCase.count({ where: { closedAt: null } }),
    prisma.supportCase.count({ where: { status: 'OPEN' } }),
  ]);
  return { from, to, timezone, updatedAt: now.toISOString(), current: { users, circles, pendingReports, supportOpen }, rows, activity: { messages, moments, polls, votes, events, rsvps, support, reports } };

}
