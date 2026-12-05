import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MemberStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { accountStatusSchema, updateAccountStatus } from './admin-account-status';
import { getAdminGrowth } from './admin-growth';
import { ChatGateway } from '../chat/chat.gateway';

const directoryQuery = z.object({
  search: z.string().trim().max(120).default(''),
  page: z.coerce.number().int().min(1).max(10000).default(1),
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
    const { search, skip } = this.directoryParams(query);
    const match = { contains: search, mode: 'insensitive' as const };
    const rows = await this.prisma.user.findMany({
      where: { deletedAt: null, OR: [{ id: search }, { email: match }, { profile: { displayName: match } }, { profile: { handle: match } }] },
      select: { id: true, email: true, globalRole: true, isActivated: true, suspendedAt: true, profile: { select: { displayName: true, handle: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: pageSize + 1,
    });
    return { items: rows.slice(0, pageSize), hasNext: rows.length > pageSize };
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
          select: { circle: { select: { id: true, name: true } } },
        },
      },
    });
    if (!user) throw new NotFoundException();
    const [history, reports, supportCases] = await Promise.all([this.prisma.adminAccountAudit.findMany({
      where: { targetId: id },
      select: { id: true, actorId: true, suspended: true, reason: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
    }), this.prisma.moderationReport.count({ where: { case: { subjectUserId: id } } }), this.prisma.supportCase.count({ where: { userId: id } })]);
    const { memberships, ...profile } = user;
    return { profile, memberships, history, reports, supportCases };
  }

  async changeAccountStatus(actorId: string, targetId: string, input: z.infer<typeof accountStatusSchema>) {
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        return updateAccountStatus(tx, actorId, targetId, input);
      }, { isolationLevel: 'Serializable' });
      if (result.suspended) this.chat.server.in(`user:${targetId}`).disconnectSockets(true);
      return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Account status changed concurrently. Reload and try again.');
      }
      throw error;
    }
  }

  async circles(query: unknown) {
    const { search, skip } = this.directoryParams(query);
    const match = { contains: search, mode: 'insensitive' as const };
    const rows = await this.prisma.circle.findMany({
      where: { deletedAt: null, OR: [{ name: match }, { handle: match }] },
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
    const result = await this.prisma.circle.updateMany({ where: { id, deletedAt: input.archived ? null : { not: null } }, data: { deletedAt: input.archived ? new Date() : null } });
    if (!result.count) throw new NotFoundException();
    return { id, archived: input.archived, actorId, reason: input.reason };
  }

}
