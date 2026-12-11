import { BadRequestException, ConflictException, forwardRef, Inject, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { MemberStatus, Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { locales } from '@circle/shared';
import { z } from 'zod';
import { PrismaService } from '../../database/prisma.service';
import { updateAccountStatus } from '../admin/admin-account-status';
import { ChatGateway } from '../chat/chat.gateway';
import { ImageKitStorageService } from '../storage/imagekit-storage.service';

const key = z.string().min(1).max(80);
const target = z.object({ kind: z.enum(['MESSAGE', 'MOMENT', 'USER', 'CIRCLE']), circleId: key, targetId: key });
export const reportSchema = target.extend({
  reason: z.enum(['HARASSMENT', 'THREAT', 'SPAM', 'PRIVACY', 'OTHER']),
  note: z.string().trim().max(1000).optional(),
  context: z.array(key).max(4).default([]),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/).optional(),
});
export const supplementSchema = z.object({ note: z.string().trim().min(1).max(1000) });
const evidenceFingerprint = (evidence: unknown) => createHash('sha256').update(JSON.stringify(evidence)).digest('hex');

export const decisionSchema = z.object({
  action: z.enum(['CLAIM', 'REQUEST', 'DISMISS', 'WARN', 'REMOVE', 'SUSPEND', 'HOLD', 'RELEASE']),
  reason: z.string().trim().max(1000).default(''),
}).refine((value) => value.action === 'CLAIM' || Boolean(value.reason));
const listSchema = z.object({
  status: z.enum(['ACTIVE','OPEN', 'REVIEWING', 'NEEDS_EVIDENCE', 'RESOLVED', 'DISMISSED']).optional(),
  kind: z.enum(['MESSAGE', 'MOMENT', 'USER', 'CIRCLE']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
const expiryMs = 30 * 86_400_000;

@Injectable()
export class ModerationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ModerationService.name);
  private retentionTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly db: PrismaService,
    @Inject(forwardRef(() => ChatGateway)) private readonly chat: ChatGateway,
    @Optional() private readonly imageKit?: ImageKitStorageService,
  ) {}

  private resolveEvidenceMedia<T extends { mediaUrl?: string | null }>(item: T): T {
    if (!item?.mediaUrl) return item;
    return { ...item, mediaUrl: this.imageKit?.resolveCloudMediaUrl(item.mediaUrl) ?? item.mediaUrl };
  }

  private resolveEvidencePayload(evidence: any) {
    if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) return evidence;
    return {
      ...evidence,
      ...(evidence.snapshot && { snapshot: this.resolveEvidenceMedia(evidence.snapshot) }),
      ...(Array.isArray(evidence.nearby) && { nearby: evidence.nearby.map((entry: any) => this.resolveEvidenceMedia(entry)) }),
    };
  }

  onModuleInit() {
    const purge = () => void this.db.moderationReport.updateMany({
      where: { evidence: { not: Prisma.DbNull }, case: { evidenceExpiresAt: { lte: new Date() } } },
      data: { evidence: Prisma.DbNull },
    }).catch(() => this.logger.warn('Could not purge expired moderation evidence'));
    purge();
    this.retentionTimer = setInterval(purge, 3_600_000);
    this.retentionTimer.unref();
  }

  onModuleDestroy() { clearInterval(this.retentionTimer); }

  private async evidence(db: Prisma.TransactionClient, reporterId: string, input: z.infer<typeof target>) {
    const member = await db.circleMember.findFirst({
      where: { userId: reporterId, circleId: input.circleId, status: MemberStatus.ACTIVE, circle: { deletedAt: null } },
      select: { clearedChatAt: true, circle: { select: { name: true, handle: true, avatarUrl: true } } },
    });
    if (!member) throw new NotFoundException();
    if (input.kind === 'CIRCLE') {
      if (input.targetId !== input.circleId) throw new NotFoundException();
      return { snapshot: { id: input.targetId, content: member.circle.name, mediaUrl: member.circle.avatarUrl }, nearby: [], subjectUserId: null };
    }
    if (input.kind === 'USER') {
      const other = await db.circleMember.findFirst({
        where: { circleId: input.circleId, userId: input.targetId, user: { deletedAt: null } },
        select: { nickname: true, user: { select: { profile: { select: { displayName: true, handle: true, avatarUrl: true } } } } },
      });
      if (!other || input.targetId === reporterId) throw new NotFoundException();
      return { snapshot: { id: input.targetId, content: other.nickname || other.user.profile?.displayName || other.user.profile?.handle, mediaUrl: other.user.profile?.avatarUrl }, nearby: [], subjectUserId: input.targetId };
    }
    if (input.kind === 'MOMENT') {
      const moment = await db.moment.findFirst({
        where: { id: input.targetId, deletedAt: null, authorId: { not: reporterId }, visibilities: { some: { circleId: input.circleId } } },
        select: { id: true, caption: true, photoUrl: true, mediaType: true, authorId: true, createdAt: true },
      });
      if (!moment) throw new NotFoundException();
      return { snapshot: { id: moment.id, content: moment.caption, mediaUrl: moment.photoUrl, mediaType: moment.mediaType, createdAt: moment.createdAt.toISOString() }, nearby: [], subjectUserId: moment.authorId };
    }
    const visible = {
      deletedAt: null,
      channel: { circleId: input.circleId },
      ...(member.clearedChatAt && { sentAt: { gt: member.clearedChatAt } }),
    };
    const select = { id: true, content: true, fileUrl: true, fileName: true, sentAt: true, sender: { select: { userId: true } }, channelId: true } as const;
    const message = await db.message.findFirst({ where: { ...visible, id: input.targetId, sender: { userId: { not: reporterId } } }, select });
    if (!message) throw new NotFoundException();
    const by = { ...visible, channelId: message.channelId };
    const [before, after] = await Promise.all([
      db.message.findMany({ where: { ...by, OR: [{ sentAt: { lt: message.sentAt } }, { sentAt: message.sentAt, id: { lt: message.id } }] }, select, orderBy: [{ sentAt: 'desc' }, { id: 'desc' }], take: 2 }),
      db.message.findMany({ where: { ...by, OR: [{ sentAt: { gt: message.sentAt } }, { sentAt: message.sentAt, id: { gt: message.id } }] }, select, orderBy: [{ sentAt: 'asc' }, { id: 'asc' }], take: 2 }),
    ]);
    const preview = (row: typeof message) => ({
      id: row.id,
      // Internal structured chat messages may embed exact locations or private tool state.
      content: row.content?.match(/^\[[A-Z_]+\]:/) ? null : row.content,
      mediaUrl: row.fileUrl, fileName: row.fileName, createdAt: row.sentAt.toISOString(),
    });
    return { snapshot: preview(message), nearby: [...before.reverse(), ...after].map(preview), subjectUserId: message.sender.userId };
  }

  async preview(userId: string, input: unknown) {
    const parsed = target.safeParse(input);
    if (!parsed.success) throw new BadRequestException();
    const { snapshot, nearby } = await this.evidence(this.db, userId, parsed.data);
    return {
      snapshot: this.resolveEvidenceMedia(snapshot),
      nearby: nearby.map((item) => this.resolveEvidenceMedia(item)),
      fingerprint: evidenceFingerprint({ snapshot, nearby }),
    };
  }

  async report(userId: string, input: z.infer<typeof reportSchema>) {
    const save = () => this.db.$transaction(async (db) => {
      const { snapshot, nearby, subjectUserId } = await this.evidence(db, userId, input);
      if (['MESSAGE', 'MOMENT'].includes(input.kind) && input.fingerprint !== evidenceFingerprint({ snapshot, nearby })) {
        throw new ConflictException('Report evidence changed. Preview it again.');
      }
      const chosen = nearby.filter((item) => input.context.includes(item.id));
      if (chosen.length !== new Set(input.context).size) throw new ConflictException('Report context has changed');
      const openKey = `${input.circleId}:${input.kind}:${input.targetId}`;
      const item = await db.moderationCase.upsert({
        where: { openKey },
        create: { openKey, kind: input.kind, targetId: input.targetId, circleId: input.circleId, subjectUserId },
        update: {},
      });
      await db.moderationReport.upsert({
        where: { caseId_reporterId: { caseId: item.id, reporterId: userId } },
        create: { caseId: item.id, reporterId: userId, reason: input.reason, evidence: { snapshot, context: chosen, note: input.note ?? '' } },
        update: {},
      });
      return { id: item.id };
    }, { isolationLevel: 'Serializable' });

    for (let attempt = 1; ; attempt++) {
      try {
        return await save();
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !['P2002', 'P2034'].includes(error.code)) {
          throw error;
        }
        if (attempt >= 3) throw new ConflictException('The case changed concurrently. Try again.');
      }
    }
  }

  async list(input: unknown, userId?: string) {
    const parsed = listSchema.safeParse(input);
    if (!parsed.success) throw new BadRequestException('Invalid moderation filter');
    const { page, status, kind } = parsed.data;
    if (!userId) {
      const statusFilter = status ?? null;
      const kindFilter = kind ?? null;
      const items = await this.db.$queryRaw<{
        id: string; kind: string; status: string; createdAt: Date; closedAt: Date | null; circleId: string;
        urgent: boolean; reports: number;
      }[]>`
        SELECT c.id, c.kind::text, c.status::text, c."createdAt", c."closedAt", c."circleId",
               EXISTS(SELECT 1 FROM "ModerationReport" r WHERE r."caseId" = c.id AND r.reason = 'THREAT') AS urgent,
               (SELECT COUNT(*)::int FROM "ModerationReport" r WHERE r."caseId" = c.id) AS reports
        FROM "ModerationCase" c
        WHERE (${statusFilter}::text IS NULL OR (${statusFilter} = 'ACTIVE' AND c."closedAt" IS NULL) OR (${statusFilter} = 'CLOSED' AND c."closedAt" IS NOT NULL) OR c.status::text = ${statusFilter})
          AND (${kindFilter}::text IS NULL OR c.kind::text = ${kindFilter})
        ORDER BY (c."closedAt" IS NOT NULL), urgent DESC, c."createdAt" ASC, c.id ASC
        LIMIT 26 OFFSET ${(page - 1) * 25}
      `;
      return { items: items.slice(0, 25).map(({ reports, ...item }) => ({ ...item, _count: { reports } })), hasNext: items.length > 25 };
    }
    const items = await this.db.moderationCase.findMany({
      where: {
        ...(status === 'ACTIVE' ? { closedAt: null } : { status }),
        kind,
        ...(userId && { reports: { some: { reporterId: userId } } }),
      },
      select: { id: true, kind: true, status: true, createdAt: true, closedAt: true, circleId: true, _count: false },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * 25,
      take: 26,
    });
    return { items: items.slice(0, 25), hasNext: items.length > 25 };
  }

  async withdrawReport(id: string, reporterId: string) {
    try {
      return await this.db.$transaction(async (db) => {
        const report = await db.moderationReport.findUnique({
          where: { caseId_reporterId: { caseId: id, reporterId } },
          select: { id: true, case: { select: { closedAt: true } } },
        });
        if (!report) throw new NotFoundException();
        if (report.case.closedAt) throw new ConflictException();
        await db.moderationReport.delete({ where: { id: report.id } });
        if (!(await db.moderationReport.count({ where: { caseId: id } }))) {
          const now = new Date();
          await db.moderationCase.update({
            where: { id },
            data: { status: 'DISMISSED', openKey: null, closedAt: now, evidenceExpiresAt: now },
          });
        }
        return { id };
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException();
      }
      throw error;
    }
  }

  async supplement(id: string, reporterId: string, note: string) {
    return this.db.$transaction(async (db) => {
      const report = await db.moderationReport.findUnique({
        where: { caseId_reporterId: { caseId: id, reporterId } },
        select: { id: true, evidence: true, case: { select: { status: true } } },
      });
      if (!report) throw new NotFoundException();
      const current = report.evidence;
      const base = current && typeof current === 'object' && !Array.isArray(current) ? current : {};
      const supplements = Array.isArray(base.supplements) ? base.supplements : [];
      if (report.case.status !== 'NEEDS_EVIDENCE' || supplements.length >= 5) throw new ConflictException();
      await db.moderationReport.update({
        where: { id: report.id },
        data: { evidence: { ...base, supplements: [...supplements, note] } },
      });
      await db.moderationCase.update({ where: { id }, data: { status: 'REVIEWING' } });
      return { id };
    }, { isolationLevel: 'Serializable' });
  }

  async details(id: string, actorId: string) {
    return this.db.$transaction(async (db) => {
      const item = await db.moderationCase.findUnique({ where: { id }, include: {
        reports: { select: { id: true, reason: true, evidence: true, createdAt: true }, take: 100, orderBy: { createdAt: 'asc' } },
        audit: { take: 50, orderBy: { createdAt: 'desc' }, where: { action: { not: 'VIEW_EVIDENCE' } } },
      } });
      if (!item) throw new NotFoundException();
      const expired = Boolean(item.evidenceExpiresAt && item.evidenceExpiresAt <= new Date());
      await db.moderationAudit.create({ data: { caseId: id, actorId, action: expired ? 'VIEW_CASE' : 'VIEW_EVIDENCE' } });
      const circle = await db.circle.findUnique({ where: { id: item.circleId }, select: { name: true } });
      return {
        ...item,
        circleName: circle?.name ?? null,
        reports: item.reports.map((entry) =>
          expired ? { ...entry, evidence: null } : { ...entry, evidence: this.resolveEvidencePayload(entry.evidence) },
        ),
      };
    });
  }

  async decide(id: string, actorId: string, input: z.infer<typeof decisionSchema>) {
    try {
      const result = await this.db.$transaction(async (db) => {
        const item = await db.moderationCase.findUnique({ where: { id }, include: { reports: { select: { reporterId: true } } } });
        if (!item) throw new NotFoundException();
        if (input.action === 'HOLD' || input.action === 'RELEASE') {
          if (!item.closedAt || item.assigneeId !== actorId) throw new ConflictException();
          const now = new Date();
          const hold = input.action === 'HOLD';
          if (hold ? !item.evidenceExpiresAt || item.evidenceExpiresAt <= now : item.evidenceExpiresAt !== null) {
            throw new ConflictException('The evidence is already expired or in the selected retention state');
          }
          await db.moderationCase.update({ where: { id }, data: {
            evidenceExpiresAt: hold ? null : new Date(now.getTime() + expiryMs),
          } });
          await db.moderationAudit.create({ data: { caseId: id, actorId, action: input.action, reason: input.reason } });
          await db.adminAuditLog.create({
            data: { actorId, action: `MODERATION_${input.action}`, targetType: 'MODERATION_CASE', targetId: id, reason: input.reason },
          });
          return { status: item.status, recalled: undefined, suspendedUserId: null };
        }
        if (item.closedAt || (item.assigneeId && item.assigneeId !== actorId)) throw new ConflictException();
        if (input.action !== 'CLAIM' && item.assigneeId !== actorId) throw new ConflictException('Claim the case first');
        if (['WARN', 'SUSPEND'].includes(input.action) && !item.subjectUserId) throw new BadRequestException();
        const completed = ['DISMISS','WARN','REMOVE','SUSPEND'].includes(input.action);
        const now = new Date();
        let suspendedUserId: string | null = null;
        if (input.action === 'SUSPEND' && item.subjectUserId) {
          const reason = `[${id}] ${input.reason}`;
          if (reason.length > 500) throw new BadRequestException('Account suspension reason is too long');
          await updateAccountStatus(db, actorId, item.subjectUserId, { suspended: true, reason });
          suspendedUserId = item.subjectUserId;
        }
        let recalled: { channelId: string; messageId: string } | undefined;
        if (input.action === 'REMOVE') {
          if (item.kind === 'MESSAGE') {
            const message = await db.message.findUnique({ where: { id: item.targetId }, select: { id: true, channelId: true, deletedAt: true } });
            if (message && !message.deletedAt) {
              await db.pinnedRecord.deleteMany({ where: { messageId: message.id } });
              await db.message.update({ where: { id: message.id }, data: {
                deletedAt: now, content: null, previousContent: null, fileUrl: null, fileName: null, fileSize: null, audioDuration: null,
              } });
              recalled = { channelId: message.channelId, messageId: message.id };
            }
          } else if (item.kind === 'MOMENT') {
            await db.moment.updateMany({ where: { id: item.targetId, deletedAt: null }, data: { deletedAt: now } });
          } else {
            throw new BadRequestException('This case does not target removable content');
          }
        }
        const status = input.action === 'CLAIM' ? 'REVIEWING' :
          input.action === 'REQUEST' ? 'NEEDS_EVIDENCE' : input.action === 'DISMISS' ? 'DISMISSED' : 'RESOLVED';
        await db.moderationCase.update({ where: { id }, data: {
          status, assigneeId: actorId,
          ...(completed && { openKey: null, closedAt: now, evidenceExpiresAt: new Date(now.getTime() + expiryMs) }),
        } });
        await db.moderationAudit.create({ data: { caseId: id, actorId, action: input.action, reason: input.reason || null } });
        await db.adminAuditLog.create({
          data: { actorId, action: `MODERATION_${input.action}`, targetType: 'MODERATION_CASE', targetId: id, reason: input.reason || null },
        });
        const t = locales.vi.moderation;
        if (completed || input.action === 'REQUEST') {
          const reporters = await db.user.findMany({
            where: { id: { in: item.reports.map((report) => report.reporterId) }, deletedAt: null }, select: { id: true },
          });
          await db.notification.createMany({ data: reporters.map(({ id: userId }) => ({
            userId, type: 'SYSTEM', title: t.title, deepLink: '/support', content: completed ? t.resultNotice : input.reason,
            metadata: { moderationCaseId: id, moderationEvent: completed ? 'result' : 'reason', ...(!completed && { reason: input.reason }) },
          })) });
        }
        if (item.subjectUserId && ['WARN','REMOVE'].includes(input.action)) {
          const user = await db.user.findFirst({ where: { id: item.subjectUserId, deletedAt: null }, select: { id: true } });
          if (user) await db.notification.create({ data: {
            userId: user.id, type: 'SYSTEM', title: t.title, content: input.reason, metadata: { moderationEvent: 'reason', reason: input.reason },
          } });
        }
        return { status, recalled, suspendedUserId };
      }, { isolationLevel: 'Serializable' });
      if (result.suspendedUserId) this.chat.server?.in(`user:${result.suspendedUserId}`).disconnectSockets(true);
      if (result.recalled) {
        const { channelId, messageId } = result.recalled;
        this.chat.broadcastUnpinMessage(channelId, { messageId });
        this.chat.broadcastMessageRecalled(channelId, messageId, null);
      }
      return { status: result.status };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new ConflictException();
      throw error;
    }
  }
}
