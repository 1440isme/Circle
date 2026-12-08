import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { MemberStatus, Prisma } from '@prisma/client';
import { getNotificationText } from '@circle/shared';
import { GlobalRole } from '@circle/types';
import * as bcrypt from 'bcryptjs';
import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { accountStatusSchema, updateAccountStatus } from './admin-account-status';
import { getAdminGrowth } from './admin-growth';
import { ChatGateway } from '../chat/chat.gateway';
import { markUserRevoked } from '../auth/strategies/jwt.strategy';

const directoryQuery = z.object({
  search: z.string().trim().max(120).default(''),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  status: z.enum(['all', 'active', 'suspended', 'inactive', 'archived']).optional(),
  role: z.enum(['all', 'USER', 'ADMIN']).optional(),
});
const auditLogsQuery = z.object({
  search: z.string().trim().max(120).default(''),
  action: z.string().trim().max(64).optional(),
  targetType: z.string().trim().max(32).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
export const createUserSchema = z.object({
  email: z.string().trim().email().max(254),
  displayName: z.string().trim().min(1).max(60),
  password: z.string().min(8).max(100),
  globalRole: z.enum(['USER', 'ADMIN']).default('USER'),
  isActivated: z.boolean().default(true),
  reason: z.string().trim().max(500).optional(),
});
export const userRoleSchema = z.object({
  role: z.enum(['USER', 'ADMIN']),
  reason: z.string().trim().min(1).max(500),
});
export const userActionReasonSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});
export const campaignSchema = z.object({ label: z.string().trim().min(1).max(120) });
export const campaignStatusSchema = z.object({ isActive: z.boolean() });
export const circleStatusSchema = z.object({ archived: z.boolean(), reason: z.string().trim().min(1).max(500) });

const pageSize = 25;
const dayMs = 24 * 60 * 60 * 1000;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chat: ChatGateway,
    @Optional() private readonly redis?: RedisService,
  ) {}

  growth(query: unknown) {
    return getAdminGrowth(this.prisma, query);
  }

  campaigns() {
    return this.prisma.growthCampaign.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  }

  createCampaign(label: string) {
    return this.prisma.growthCampaign.create({ data: { code: randomBytes(5).toString('hex'), label } });
  }

  async changeCampaignStatus(id: string, isActive: boolean) {
    const result = await this.prisma.growthCampaign.updateMany({ where: { id }, data: { isActive } });
    if (!result.count) throw new NotFoundException();
    return { id, isActive };
  }

  async metrics() {
    const now = new Date();
    const day = new Date(now.getTime() - dayMs);
    const month = new Date(now.getTime() - 30 * dayMs);
    const week = Array.from({ length: 7 }, (_, index) => {
      const end = new Date(now.getTime() - (6 - index) * dayMs);
      return { start: new Date(end.getTime() - dayMs), end };
    });
    const [users, circles, moments, pendingReports, messages, daily, monthly, suspended, activeCircles, supportOpen, ...counts] =
      await this.prisma.$transaction([
        this.prisma.user.count({ where: { deletedAt: null } }),
        this.prisma.circle.count({ where: { deletedAt: null } }),
        this.prisma.moment.count({ where: { deletedAt: null } }),
        this.prisma.moderationCase.count({ where: { closedAt: null } }),
        this.prisma.message.count({ where: { deletedAt: null, sentAt: { gte: day } } }),
        this.prisma.user.count({ where: { deletedAt: null, isActivated: true, refreshTokens: { some: { createdAt: { gte: day } } } } }),
        this.prisma.user.count({ where: { deletedAt: null, isActivated: true, refreshTokens: { some: { createdAt: { gte: month } } } } }),
        this.prisma.user.count({ where: { deletedAt: null, suspendedAt: { not: null } } }),
        this.prisma.circle.count({ where: {
          deletedAt: null,
          channels: { some: { messages: { some: { deletedAt: null, sentAt: { gte: month } } } } },
        } }),
        this.prisma.supportCase.count({ where: { status: 'OPEN' } }),
        ...week.map(({ start, end }) => this.prisma.message.count({
          where: { deletedAt: null, sentAt: { gte: start, lt: end } },
        })),
      ]);
    const trend = week.map(({ end }, index) => ({ end: end.toISOString(), count: counts[index] }));
    return { users, circles, moments, pendingReports, messages, daily, monthly, suspendedCount: suspended, activeCircles, supportOpen, trend, updatedAt: now.toISOString() };
  }

  private directoryParams(query: unknown) {
    const result = directoryQuery.safeParse(query);
    if (!result.success) throw new BadRequestException('Invalid directory query');
    return { ...result.data, skip: (result.data.page - 1) * pageSize };
  }

  async users(query: unknown) {
    const { search, skip, status, role } = this.directoryParams(query);
    const match = { contains: search, mode: 'insensitive' as const };
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(search ? { OR: [{ id: search }, { email: match }, { profile: { displayName: match } }, { profile: { handle: match } }] } : {}),
      ...(role && role !== 'all' ? { globalRole: role } : {}),
      ...(status === 'active'
        ? { suspendedAt: null, isActivated: true }
        : status === 'suspended'
          ? { suspendedAt: { not: null } }
          : status === 'inactive'
            ? { isActivated: false, suspendedAt: null }
            : {}),
    };
    const rows = await this.prisma.user.findMany({
      where,
      select: { id: true, email: true, globalRole: true, isActivated: true, suspendedAt: true, createdAt: true, profile: { select: { displayName: true, handle: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: pageSize + 1,
    });
    return { items: rows.slice(0, pageSize), hasNext: rows.length > pageSize };
  }

  async createUser(actorId: string, input: z.infer<typeof createUserSchema>) {
    const email = input.email.toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw new ConflictException('Email is already registered');

    const passwordHash = await bcrypt.hash(input.password, 12);
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          globalRole: input.globalRole,
          isActivated: input.isActivated,
          profile: { create: { displayName: input.displayName } },
        },
        select: {
          id: true,
          email: true,
          globalRole: true,
          isActivated: true,
          suspendedAt: true,
          createdAt: true,
          profile: { select: { displayName: true, handle: true } },
        },
      });
      await tx.adminAuditLog.create({
        data: {
          actorId,
          action: 'USER_CREATED',
          targetType: 'USER',
          targetId: created.id,
          reason: input.reason?.trim() || 'Created by administrator',
          metadata: { email: created.email, globalRole: created.globalRole, isActivated: created.isActivated },
        },
      });
      return created;
    });
  }

  async userDetails(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true, email: true, isActivated: true, globalRole: true, suspendedAt: true, createdAt: true,
        profile: { select: { displayName: true, handle: true } },
        memberships: {
          where: { circle: { deletedAt: null } },
          take: 50,
          orderBy: { joinedAt: 'desc' },
          select: { role: true, circle: { select: { id: true, name: true } } },
        },
      },
    });
    if (!user) throw new NotFoundException();
    const [history, reports, supportCases, ownedCirclesCount, warningsCount] = await Promise.all([
      this.prisma.adminAccountAudit.findMany({
        where: { targetId: id },
        select: { id: true, actorId: true, suspended: true, reason: true, createdAt: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50,
      }),
      this.prisma.moderationReport.count({ where: { case: { subjectUserId: id } } }),
      this.prisma.supportCase.count({ where: { userId: id } }),
      this.prisma.circleMember.count({ where: { userId: id, role: 'OWNER', circle: { deletedAt: null } } }),
      this.prisma.adminAuditLog.count({ where: { targetType: 'USER', targetId: id, action: 'USER_WARNED' } }),
    ]);
    const { memberships, ...profile } = user;
    return { profile, memberships, history, reports, supportCases, ownedCirclesCount, warningsCount };
  }

  async changeUserRole(actorId: string, targetId: string, input: z.infer<typeof userRoleSchema>) {
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const activeAdmin = { globalRole: GlobalRole.ADMIN, isActivated: true, deletedAt: null, suspendedAt: null };
        const actor = await tx.user.findFirst({ where: { ...activeAdmin, id: actorId }, select: { id: true } });
        if (!actor) throw new ForbiddenException();

        const target = await tx.user.findUnique({
          where: { id: targetId },
          select: { globalRole: true, isActivated: true, deletedAt: true, suspendedAt: true },
        });
        if (!target || target.deletedAt) throw new NotFoundException();
        if (target.globalRole === input.role) throw new ConflictException('Account role has not changed');

        if (
          target.globalRole === GlobalRole.ADMIN &&
          input.role === 'USER' &&
          target.isActivated &&
          !target.suspendedAt &&
          (await tx.user.count({ where: activeAdmin })) <= 1
        ) {
          throw new ConflictException('The last active administrator cannot be demoted');
        }

        const now = new Date();
        // A role change in either direction ends every existing session of
        // the target. Promotion makes the account portal-only, so its
        // consumer sessions must die exactly as on suspension; demotion
        // must retire the admin-era credentials. The single `now` stamps
        // both the DB session revision and the Redis revocation mark made
        // after the transaction, so a fresh login works immediately.
        await tx.user.update({
          where: { id: targetId },
          data: { globalRole: input.role, sessionsValidAfter: now },
        });
        await tx.refreshToken.updateMany({ where: { userId: targetId }, data: { isRevoked: true } });
        await tx.deviceToken.updateMany({
          where: { userId: targetId, status: 'ACTIVE' },
          data: { status: 'INVALID' },
        });
        await tx.adminAuditLog.create({
          data: {
            actorId,
            action: 'USER_ROLE_CHANGED',
            targetType: 'USER',
            targetId,
            reason: input.reason,
            metadata: { before: target.globalRole, after: input.role },
          },
        });
        const metadata = { roleChanged: input.role, reason: input.reason };
        const text = getNotificationText('SYSTEM', metadata, 'vi')!;
        await tx.notification.create({
          data: { userId: targetId, type: 'SYSTEM', metadata, ...text },
        });
        return { id: targetId, globalRole: input.role, sessionsValidAfter: now };
      }, { isolationLevel: 'Serializable' });
      await markUserRevoked(this.redis, targetId, result.sessionsValidAfter.getTime());
      await this.deleteAdminPortalSessions(targetId);
      this.chat.server.in(`user:${targetId}`).disconnectSockets(true);
      return { id: result.id, globalRole: result.globalRole };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Account role changed concurrently. Reload and try again.');
      }
      throw error;
    }
  }

  async warnUser(actorId: string, targetId: string, input: z.infer<typeof userActionReasonSchema>) {
    const target = await this.prisma.user.findFirst({ where: { id: targetId, deletedAt: null }, select: { id: true } });
    if (!target) throw new NotFoundException();
    await this.prisma.$transaction(async (tx) => {
      const metadata = { accountWarning: true, reason: input.reason };
      const text = getNotificationText('SYSTEM', metadata, 'vi')!;
      await tx.notification.create({
        data: { userId: targetId, type: 'SYSTEM', metadata, ...text },
      });
      await tx.adminAuditLog.create({
        data: {
          actorId,
          action: 'USER_WARNED',
          targetType: 'USER',
          targetId,
          reason: input.reason,
        },
      });
    });
    return { warned: true };
  }

  /**
   * Deletes the target's live admin-portal sessions. Portal tokens are
   * also fenced by the user-revocation timestamp check, but revocation
   * of a privileged session must be explicit, not incidental — and the
   * per-user session index keeps it O(sessions) instead of a key scan.
   */
  private async deleteAdminPortalSessions(userId: string) {
    if (!this.redis) return;
    try {
      const client = this.redis.getClient();
      const sessionIds = await client.smembers(`admin:sessions:${userId}`);
      if (sessionIds.length > 0) {
        await client.del(...sessionIds.map((sessionId) => `admin:session:${sessionId}`));
      }
      await client.del(`admin:sessions:${userId}`);
    } catch {
      // Best effort: the revocation timestamp still fences the tokens.
    }
  }

  async revokeUserSessions(actorId: string, targetId: string, input: z.infer<typeof userActionReasonSchema>) {
    const target = await this.prisma.user.findFirst({ where: { id: targetId, deletedAt: null }, select: { id: true } });
    if (!target) throw new NotFoundException();
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: targetId }, data: { sessionsValidAfter: now } });
      await tx.refreshToken.updateMany({ where: { userId: targetId }, data: { isRevoked: true } });
      await tx.deviceToken.updateMany({ where: { userId: targetId, status: 'ACTIVE' }, data: { status: 'INVALID' } });
      await tx.adminAuditLog.create({
        data: {
          actorId,
          action: 'USER_SESSIONS_REVOKED',
          targetType: 'USER',
          targetId,
          reason: input.reason,
        },
      });
    });
    await markUserRevoked(this.redis, targetId, now.getTime());
    this.chat.server.in(`user:${targetId}`).disconnectSockets(true);
    return { revoked: true };
  }

  async changeAccountStatus(actorId: string, targetId: string, input: z.infer<typeof accountStatusSchema>) {
    try {
      // One `now` stamps the DB session revision (inside
      // updateAccountStatus) and the Redis revocation mark below, in
      // both directions. Restoring an account re-marks revocation
      // instead of clearing it, so access tokens issued before the
      // suspension stay dead while a fresh login works immediately.
      const now = new Date();
      const result = await this.prisma.$transaction(async (tx) => {
        return updateAccountStatus(tx, actorId, targetId, input, now);
      }, { isolationLevel: 'Serializable' });
      await markUserRevoked(this.redis, targetId, now.getTime());
      if (result.suspended) {
        await this.deleteAdminPortalSessions(targetId);
        this.chat.server.in(`user:${targetId}`).disconnectSockets(true);
      }
      return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Account status changed concurrently. Reload and try again.');
      }
      throw error;
    }
  }

  async circles(query: unknown) {
    const { search, skip, status } = this.directoryParams(query);
    const match = { contains: search, mode: 'insensitive' as const };
    const where: Prisma.CircleWhereInput = {
      ...(status === 'active'
        ? { deletedAt: null }
        : status === 'archived'
          ? { deletedAt: { not: null } }
          : {}),
      ...(search ? { OR: [{ name: match }, { handle: match }] } : {}),
    };
    const rows = await this.prisma.circle.findMany({
      where,
      select: { id: true, name: true, handle: true, deletedAt: true, createdAt: true, isPrivate: true, _count: { select: { members: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: pageSize + 1,
    });
    return { items: rows.slice(0, pageSize), hasNext: rows.length > pageSize };
  }

  async circleDetails(id: string) {
    const circle = await this.prisma.circle.findUnique({ where: { id }, select: {
      id: true, name: true, handle: true, deletedAt: true, createdAt: true, updatedAt: true, isPrivate: true,
      members: { where: { status: MemberStatus.ACTIVE }, take: 50, orderBy: { joinedAt: 'asc' }, select: { role: true, joinedAt: true, user: { select: { id: true, email: true, profile: { select: { displayName: true } } } } } },
    } });
    if (!circle) throw new NotFoundException();
    const moderationCases = await this.prisma.moderationCase.count({ where: { circleId: id } });
    return { ...circle, moderationCases };
  }

  async changeCircleStatus(id: string, actorId: string, input: z.infer<typeof circleStatusSchema>) {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.circle.updateMany({ where: { id, deletedAt: input.archived ? null : { not: null } }, data: { deletedAt: input.archived ? new Date() : null } });
      if (!result.count) throw new NotFoundException();
      await tx.adminAuditLog.create({
        data: {
          actorId,
          action: input.archived ? 'CIRCLE_ARCHIVED' : 'CIRCLE_RESTORED',
          targetType: 'CIRCLE',
          targetId: id,
          reason: input.reason,
        },
      });
    });
    return { id, archived: input.archived, actorId, reason: input.reason };
  }

  async auditLogs(query: unknown) {
    const parsed = auditLogsQuery.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Invalid audit logs query');
    const { search, action, targetType, page } = parsed.data;
    const skip = (page - 1) * pageSize;
    const match = { contains: search, mode: 'insensitive' as const };
    const where: Prisma.AdminAuditLogWhereInput = {
      ...(action && action !== 'all' ? { action } : {}),
      ...(targetType && targetType !== 'all' ? { targetType } : {}),
      ...(search ? { OR: [{ targetId: match }, { actorId: match }, { reason: match }] } : {}),
    };
    const rows = await this.prisma.adminAuditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: pageSize + 1,
    });
    const slice = rows.slice(0, pageSize);
    const actorIds = Array.from(new Set(slice.map((row) => row.actorId)));
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, email: true, profile: { select: { displayName: true } } },
        })
      : [];
    const actorMap = new Map(actors.map((actor) => [actor.id, actor]));
    return {
      items: slice.map((row) => ({ ...row, actor: actorMap.get(row.actorId) ?? null })),
      hasNext: rows.length > pageSize,
    };
  }

}
