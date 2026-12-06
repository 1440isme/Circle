import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupportService } from './support.service';

describe('SupportService', () => {
  let service: SupportService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      supportCase: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      user: { findFirst: jest.fn() },
      notification: { create: jest.fn() },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };
    service = new SupportService(prisma);
  });

  it('lists support cases with validation and pagination', async () => {
    await expect(service.list({ status: 'INVALID' })).rejects.toThrow(BadRequestException);

    prisma.supportCase.findMany.mockResolvedValueOnce(Array.from({ length: 26 }, (_, i) => ({ id: `s${i}` })));
    const adminOpen = await service.list({ status: 'OPEN', kind: 'HELP', page: 1 });
    expect(adminOpen.items).toHaveLength(25);
    expect(adminOpen.hasNext).toBe(true);
    expect(prisma.supportCase.findMany).toHaveBeenCalledWith(expect.objectContaining({ orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }] }));

    prisma.supportCase.findMany.mockResolvedValueOnce([{ id: 's1' }]);
    const userCases = await service.list({}, 'u1');
    expect(userCases.items).toHaveLength(1);
    expect(userCases.hasNext).toBe(false);
  });

  it('fetches case details, reverses message order, and rejects missing cases', async () => {
    await expect(service.details('s1', 'u1', { page: 0 })).rejects.toThrow(BadRequestException);

    prisma.supportCase.findFirst.mockResolvedValueOnce(null);
    await expect(service.details('s1', 'u1')).rejects.toThrow(NotFoundException);

    prisma.supportCase.findFirst.mockResolvedValueOnce({
      id: 's1', kind: 'HELP', status: 'OPEN', subject: 'Login',
      messages: [{ id: 'm2', body: 'second' }, { id: 'm1', body: 'first' }],
    });
    const detail = await service.details('s1', 'u1');
    expect(detail.messages.map((m: any) => m.id)).toEqual(['m1', 'm2']);
    expect(detail.hasOlder).toBe(false);
  });

  it('creates a support case', async () => {
    prisma.supportCase.create.mockResolvedValueOnce({ id: 's-new' });
    await expect(service.create('u1', { kind: 'FEEDBACK', subject: 'Idea', body: 'Great app' })).resolves.toEqual({ id: 's-new' });
  });

  it('claims and reopens cases with ownership and status guards', async () => {
    prisma.supportCase.findUnique.mockResolvedValueOnce(null);
    await expect(service.changeCase('s1', 'a1', { action: 'CLAIM', reason: '' })).rejects.toThrow(NotFoundException);

    prisma.supportCase.findUnique.mockResolvedValueOnce({ status: 'OPEN', assigneeId: 'a2', userId: 'u1' });
    await expect(service.changeCase('s1', 'a1', { action: 'CLAIM', reason: '' })).rejects.toThrow(ConflictException);

    prisma.supportCase.findUnique.mockResolvedValueOnce({ status: 'RESOLVED', assigneeId: null, userId: 'u1' });
    await expect(service.changeCase('s1', 'a1', { action: 'CLAIM', reason: '' })).rejects.toThrow(ConflictException);

    prisma.supportCase.findUnique.mockResolvedValueOnce({ status: 'OPEN', assigneeId: null, userId: 'u1' });
    await expect(service.changeCase('s1', 'a1', { action: 'CLAIM', reason: '' })).resolves.toEqual({ status: 'OPEN' });

    prisma.supportCase.findUnique.mockResolvedValueOnce({ status: 'OPEN', assigneeId: 'a1', userId: 'u1' });
    await expect(service.changeCase('s1', 'a1', { action: 'REOPEN', reason: 'need more' })).rejects.toThrow(ConflictException);

    prisma.supportCase.findUnique.mockResolvedValueOnce({ status: 'RESOLVED', assigneeId: 'a1', userId: 'u1' });
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'u1' });
    await expect(service.changeCase('s1', 'a1', { action: 'REOPEN', reason: 'reopening' })).resolves.toEqual({ status: 'OPEN' });
    expect(prisma.notification.create).toHaveBeenCalled();

    prisma.$transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: '5.0.0' }));
    await expect(service.changeCase('s1', 'a1', { action: 'CLAIM', reason: '' })).rejects.toThrow(ConflictException);
  });

  it('replies as user and staff (with resolve + notification) and enforces locks', async () => {
    prisma.supportCase.findFirst.mockResolvedValueOnce(null);
    await expect(service.reply('s1', 'u1', 'hi', false)).rejects.toThrow(NotFoundException);

    prisma.supportCase.findFirst.mockResolvedValueOnce({ status: 'RESOLVED', assigneeId: 'a1', userId: 'u1' });
    await expect(service.reply('s1', 'u1', 'hi', false)).rejects.toThrow(ConflictException);

    prisma.supportCase.findFirst.mockResolvedValueOnce({ status: 'OPEN', assigneeId: 'a2', userId: 'u1' });
    await expect(service.reply('s1', 'a1', 'staff reply', true)).rejects.toThrow(ConflictException);

    // User reply
    prisma.supportCase.findFirst.mockResolvedValueOnce({ status: 'WAITING_USER', assigneeId: 'a1', userId: 'u1' });
    await expect(service.reply('s1', 'u1', 'thanks', false)).resolves.toEqual({ status: 'OPEN' });

    // Staff reply + resolve
    prisma.supportCase.findFirst.mockResolvedValueOnce({ status: 'OPEN', assigneeId: 'a1', userId: 'u1' });
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'u1' });
    await expect(service.reply('s1', 'a1', 'fixed', true, true)).resolves.toEqual({ status: 'RESOLVED' });
    expect(prisma.notification.create).toHaveBeenCalled();

    prisma.$transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: '5.0.0' }));
    await expect(service.reply('s1', 'a1', 'hi', true)).rejects.toThrow(ConflictException);
  });
});
