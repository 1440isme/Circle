import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SupportStatus } from '@prisma/client';
import { z } from 'zod';
import { locales } from '@circle/shared';
import { PrismaService } from '../../database/prisma.service';

const messageBody = z.string().trim().min(1).max(3000);
export const createSupportSchema = z.object({
  kind: z.enum(['HELP', 'FEEDBACK']),
  subject: z.string().trim().min(1).max(120),
  body: messageBody,
});
export const supportReplySchema = z.object({ body: messageBody });
export const staffReplySchema = supportReplySchema.extend({ resolve: z.boolean().default(false) });
export const supportActionSchema = z.object({
  action: z.enum(['CLAIM', 'REOPEN']),
  reason: z.string().trim().max(1000).default(''),
}).refine((value) => value.action !== 'REOPEN' || Boolean(value.reason));

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  status: z.enum(['OPEN', 'WAITING_USER', 'RESOLVED']).optional(),
  kind: z.enum(['HELP', 'FEEDBACK']).optional(),
});
const pageSize = 25;

@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: unknown, userId?: string) {
    const parsed = querySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Invalid support filter');
    const { page, status, kind } = parsed.data;
    const order = userId === undefined && status === 'OPEN' ? 'asc' : 'desc';
    const items = await this.prisma.supportCase.findMany({
      where: { userId, status, kind },
      orderBy: [{ updatedAt: order }, { id: order }],
      skip: (page - 1) * pageSize,
      take: pageSize + 1,
      select: { id: true, kind: true, status: true, subject: true, createdAt: true, updatedAt: true },
    });
    return { items: items.slice(0, pageSize), hasNext: items.length > pageSize };
  }

  async details(id: string, userId?: string, query: unknown = {}) {
    const parsed = querySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Invalid support filter');
    const { page } = parsed.data;
    const item = await this.prisma.supportCase.findFirst({
      where: { id, userId },
      select: {
        id: true, kind: true, status: true, subject: true, createdAt: true, updatedAt: true,
        userId: userId === undefined, assigneeId: userId === undefined,
        messages: {
          take: pageSize + 1,
          skip: (page - 1) * pageSize,
          select: { id: true, body: true, staff: true, createdAt: true, actorId: userId === undefined },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        },
      },
    });
    if (!item) throw new NotFoundException();
    const { messages, ...caseData } = item;
    return { ...caseData, messages: messages.slice(0, pageSize).reverse(), hasOlder: messages.length > pageSize };
  }

  create(userId: string, input: z.infer<typeof createSupportSchema>) {
    return this.prisma.supportCase.create({
      data: {
        userId, kind: input.kind, subject: input.subject,
        messages: { create: { actorId: userId, staff: false, body: input.body } },
      },
      select: { id: true },
    });
  }

  async changeCase(id: string, actorId: string, input: z.infer<typeof supportActionSchema>) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const item = await tx.supportCase.findUnique({ where: { id }, select: { status: true, assigneeId: true, userId: true } });
        if (!item) throw new NotFoundException();
        if (item.assigneeId && item.assigneeId !== actorId) throw new ConflictException('This case is assigned to another administrator');
        if (input.action === 'CLAIM') {
          if (item.status === 'RESOLVED') throw new ConflictException('Support case already resolved');
          await tx.supportCase.update({ where: { id }, data: { assigneeId: actorId } });
          return { status: item.status };
        }
        if (item.status !== 'RESOLVED') throw new ConflictException('Support case is already open');
        await tx.supportCase.update({
          where: { id },
          data: { status: 'OPEN', assigneeId: actorId, messages: { create: { actorId, staff: true, body: input.reason } } },
        });
        const recipient = await tx.user.findFirst({ where: { id: item.userId, deletedAt: null }, select: { id: true } });
        if (recipient) await tx.notification.create({ data: {
          userId: recipient.id, type: 'SYSTEM', title: locales.vi.support.title,
          metadata: { supportEvent: 'reopened' }, content: locales.vi.support.reopened, deepLink: `/support?request=${id}`,
        } });
        return { status: 'OPEN' };
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new ConflictException('The case was updated concurrently');
      throw error;
    }
  }

  async reply(id: string, actorId: string, body: string, staff: boolean, resolve = false) {
    const status: SupportStatus = resolve ? 'RESOLVED' : staff ? 'WAITING_USER' : 'OPEN';
    try {
      return await this.prisma.$transaction(async (tx) => {
        const item = await tx.supportCase.findFirst({
          where: { id, userId: staff ? undefined : actorId },
          select: { status: true, assigneeId: true, userId: true },
        });
        if (!item) throw new NotFoundException();
        if (item.status === 'RESOLVED') throw new ConflictException('Support case already resolved');
        if (staff && item.assigneeId && item.assigneeId !== actorId) {
          throw new ConflictException('This case is assigned to another administrator');
        }
        await tx.supportCase.update({
          where: { id },
          data: {
            status,
            ...(staff ? { assigneeId: actorId } : {}),
            messages: { create: { actorId, body, staff } },
          },
        });
        if (staff) {
          const user = await tx.user.findFirst({ where: { id: item.userId, deletedAt: null }, select: { id: true } });
          if (user) await tx.notification.create({ data: {
            userId: user.id, type: 'SYSTEM', deepLink: `/support?request=${id}`,
            title: locales.vi.support.title,
            metadata: { supportEvent: resolve ? 'RESOLVED' : 'responseNotice' },
            content: resolve ? locales.vi.support.RESOLVED : locales.vi.support.responseNotice,
          } });
        }
        return { status };
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('The case was updated concurrently');
      }
      throw error;
    }
  }
}
