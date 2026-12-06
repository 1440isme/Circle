import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ModerationService, decisionSchema, reportSchema } from './moderation.service';

jest.mock('../admin/admin-account-status', () => ({
  updateAccountStatus: jest.fn().mockResolvedValue({ id: 'u-target', suspended: true }),
}));

import { updateAccountStatus } from '../admin/admin-account-status';

describe('ModerationService', () => {
  let service: ModerationService;
  let db: any;
  let chat: any;
  let imageKit: any;

  beforeEach(() => {
    jest.clearAllMocks();
    db = {
      circleMember: { findFirst: jest.fn() },
      moment: { findFirst: jest.fn(), updateMany: jest.fn() },
      message: { findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      pinnedRecord: { deleteMany: jest.fn() },
      moderationCase: { upsert: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      moderationReport: { upsert: jest.fn(), findUnique: jest.fn(), delete: jest.fn(), count: jest.fn(), update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      moderationAudit: { create: jest.fn() },
      adminAuditLog: { create: jest.fn() },
      circle: { findUnique: jest.fn() },
      user: { findMany: jest.fn(), findFirst: jest.fn() },
      notification: { createMany: jest.fn(), create: jest.fn() },
      $queryRaw: jest.fn(),
      $transaction: jest.fn((fn: any) => fn(db)),
    };
    chat = {
      server: { in: jest.fn().mockReturnValue({ disconnectSockets: jest.fn() }) },
      broadcastUnpinMessage: jest.fn(),
      broadcastMessageRecalled: jest.fn(),
    };
    imageKit = {
      resolveCloudMediaUrl: jest.fn((url: string) => `https://cdn.example.com/${url}`),
    };
    service = new ModerationService(db, chat, imageKit);
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('purges expired evidence onModuleInit and clears timer onModuleDestroy', () => {
    service.onModuleInit();
    expect(db.moderationReport.updateMany).toHaveBeenCalledTimes(1);
    service.onModuleDestroy();
  });

  it('previews CIRCLE, USER, MOMENT, and MESSAGE evidence and rejects invalid inputs', async () => {
    await expect(service.preview('u1', { kind: 'INVALID' })).rejects.toThrow(BadRequestException);

    db.circleMember.findFirst.mockResolvedValueOnce(null);
    await expect(service.preview('u1', { kind: 'CIRCLE', circleId: 'c1', targetId: 'c1' })).rejects.toThrow(NotFoundException);

    // CIRCLE mismatch
    db.circleMember.findFirst.mockResolvedValueOnce({ clearedChatAt: null, circle: { name: 'Alpha', handle: 'alpha', avatarUrl: 'a.png' } });
    await expect(service.preview('u1', { kind: 'CIRCLE', circleId: 'c1', targetId: 'c2' })).rejects.toThrow(NotFoundException);

    // CIRCLE valid
    db.circleMember.findFirst.mockResolvedValueOnce({ clearedChatAt: null, circle: { name: 'Alpha', handle: 'alpha', avatarUrl: 'a.png' } });
    const circlePrev = await service.preview('u1', { kind: 'CIRCLE', circleId: 'c1', targetId: 'c1' });
    expect(circlePrev.snapshot.mediaUrl).toBe('https://cdn.example.com/a.png');
    expect(circlePrev.fingerprint).toHaveLength(64);

    // USER self-report rejected
    db.circleMember.findFirst
      .mockResolvedValueOnce({ clearedChatAt: null, circle: { name: 'Alpha', handle: 'alpha', avatarUrl: null } })
      .mockResolvedValueOnce({ nickname: 'Self', user: { profile: { displayName: 'Self', handle: 'self', avatarUrl: null } } });
    await expect(service.preview('u1', { kind: 'USER', circleId: 'c1', targetId: 'u1' })).rejects.toThrow(NotFoundException);

    // USER valid
    db.circleMember.findFirst
      .mockResolvedValueOnce({ clearedChatAt: null, circle: { name: 'Alpha', handle: 'alpha', avatarUrl: null } })
      .mockResolvedValueOnce({ nickname: 'Bob', user: { profile: { displayName: 'Bobby', handle: 'bob', avatarUrl: 'b.png' } } });
    const userPrev = await service.preview('u1', { kind: 'USER', circleId: 'c1', targetId: 'u2' });
    expect(userPrev.snapshot.content).toBe('Bob');

    // MOMENT valid
    db.circleMember.findFirst.mockResolvedValueOnce({ clearedChatAt: null, circle: { name: 'Alpha', handle: 'alpha', avatarUrl: null } });
    db.moment.findFirst.mockResolvedValueOnce({
      id: 'm1', caption: 'Hi', photoUrl: 'm.jpg', mediaType: 'IMAGE', authorId: 'u2', createdAt: new Date('2026-12-01T00:00:00Z'),
    });
    const momentPrev = await service.preview('u1', { kind: 'MOMENT', circleId: 'c1', targetId: 'm1' });
    expect(momentPrev.snapshot.id).toBe('m1');

    // MESSAGE valid with nearby and structured message masking
    db.circleMember.findFirst.mockResolvedValueOnce({ clearedChatAt: new Date('2026-11-01T00:00:00Z'), circle: { name: 'Alpha', handle: 'alpha', avatarUrl: null } });
    const sentAt = new Date('2026-12-01T10:00:00Z');
    db.message.findFirst.mockResolvedValueOnce({
      id: 'msg2', content: 'Bad words', fileUrl: null, fileName: null, sentAt, sender: { userId: 'u2' }, channelId: 'ch1',
    });
    db.message.findMany
      .mockResolvedValueOnce([{ id: 'msg1', content: '[LOCATION]:secret', fileUrl: null, fileName: null, sentAt: new Date('2026-12-01T09:59:00Z'), sender: { userId: 'u3' }, channelId: 'ch1' }])
      .mockResolvedValueOnce([{ id: 'msg3', content: 'After', fileUrl: 'f.png', fileName: 'f.png', sentAt: new Date('2026-12-01T10:01:00Z'), sender: { userId: 'u2' }, channelId: 'ch1' }]);
    const msgPrev = await service.preview('u1', { kind: 'MESSAGE', circleId: 'c1', targetId: 'msg2' });
    expect(msgPrev.nearby).toHaveLength(2);
    expect(msgPrev.nearby[0]?.content).toBeNull();
    expect(msgPrev.nearby[1]?.mediaUrl).toBe('https://cdn.example.com/f.png');
  });

  it('submits reports, validates fingerprint/context, and retries serialization conflicts', async () => {
    const baseMember = { clearedChatAt: null, circle: { name: 'Alpha', handle: 'alpha', avatarUrl: null } };
    db.circleMember.findFirst.mockResolvedValue(baseMember);
    db.moment.findFirst.mockResolvedValue({
      id: 'm1', caption: 'Hi', photoUrl: 'm.jpg', mediaType: 'IMAGE', authorId: 'u2', createdAt: new Date('2026-12-01T00:00:00Z'),
    });
    const prev = await service.preview('u1', { kind: 'MOMENT', circleId: 'c1', targetId: 'm1' });

    // Wrong fingerprint
    await expect(
      service.report('u1', reportSchema.parse({ kind: 'MOMENT', circleId: 'c1', targetId: 'm1', reason: 'SPAM', fingerprint: '0'.repeat(64) })),
    ).rejects.toThrow(ConflictException);

    // Invalid context id
    await expect(
      service.report('u1', reportSchema.parse({ kind: 'MOMENT', circleId: 'c1', targetId: 'm1', reason: 'SPAM', context: ['missing'], fingerprint: prev.fingerprint })),
    ).rejects.toThrow(ConflictException);

    // Success
    db.moderationCase.upsert.mockResolvedValueOnce({ id: 'case-1' });
    db.moderationReport.upsert.mockResolvedValueOnce({});
    const res = await service.report('u1', reportSchema.parse({ kind: 'MOMENT', circleId: 'c1', targetId: 'm1', reason: 'SPAM', fingerprint: prev.fingerprint }));
    expect(res).toEqual({ id: 'case-1' });

    // Retries P2034 and throws ConflictException after 3 attempts
    const p2034 = new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: '5.0.0' });
    db.$transaction.mockRejectedValue(p2034);
    await expect(
      service.report('u1', reportSchema.parse({ kind: 'CIRCLE', circleId: 'c1', targetId: 'c1', reason: 'OTHER' })),
    ).rejects.toThrow(ConflictException);
  });

  it('lists moderation cases for admin and reporters', async () => {
    await expect(service.list({ status: 'BAD' })).rejects.toThrow(BadRequestException);

    db.$queryRaw.mockResolvedValueOnce(
      Array.from({ length: 26 }, (_, i) => ({
        id: `c${i}`, kind: 'MESSAGE', status: 'OPEN', createdAt: new Date(), closedAt: null, circleId: 'cir1', urgent: i === 0, reports: 2,
      })),
    );
    const adminList = await service.list({ status: 'ACTIVE', page: 1 });
    expect(adminList.items).toHaveLength(25);
    expect(adminList.hasNext).toBe(true);
    expect((adminList.items[0] as any)?._count?.reports).toBe(2);

    db.moderationCase.findMany.mockResolvedValueOnce([{ id: 'c1', kind: 'USER', status: 'OPEN', createdAt: new Date(), closedAt: null, circleId: 'cir1' }]);
    const userList = await service.list({ status: 'OPEN' }, 'u1');
    expect(userList.items).toHaveLength(1);
    expect(userList.hasNext).toBe(false);
  });

  it('withdraws and supplements reports with proper state checks', async () => {
    db.moderationReport.findUnique.mockResolvedValueOnce(null);
    await expect(service.withdrawReport('case1', 'u1')).rejects.toThrow(NotFoundException);

    db.moderationReport.findUnique.mockResolvedValueOnce({ id: 'r1', case: { closedAt: new Date() } });
    await expect(service.withdrawReport('case1', 'u1')).rejects.toThrow(ConflictException);

    db.moderationReport.findUnique.mockResolvedValueOnce({ id: 'r1', case: { closedAt: null } });
    db.moderationReport.count.mockResolvedValueOnce(0);
    await expect(service.withdrawReport('case1', 'u1')).resolves.toEqual({ id: 'case1' });
    expect(db.moderationCase.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'DISMISSED' }) }));

    db.moderationReport.findUnique.mockResolvedValueOnce({ id: 'r2', evidence: { supplements: ['1'] }, case: { status: 'OPEN' } });
    await expect(service.supplement('case1', 'u1', 'more')).rejects.toThrow(ConflictException);

    db.moderationReport.findUnique.mockResolvedValueOnce({ id: 'r2', evidence: { supplements: ['1'] }, case: { status: 'NEEDS_EVIDENCE' } });
    await expect(service.supplement('case1', 'u1', 'more')).resolves.toEqual({ id: 'case1' });
    expect(db.moderationCase.update).toHaveBeenCalledWith({ where: { id: 'case1' }, data: { status: 'REVIEWING' } });
  });

  it('returns case details with media resolution and expired evidence redaction', async () => {
    db.moderationCase.findUnique.mockResolvedValueOnce(null);
    await expect(service.details('missing', 'admin1')).rejects.toThrow(NotFoundException);

    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'case1', circleId: 'cir1', evidenceExpiresAt: new Date(Date.now() + 60_000),
      reports: [{ id: 'r1', reason: 'SPAM', createdAt: new Date(), evidence: { snapshot: { mediaUrl: 'img.jpg' }, nearby: [{ mediaUrl: 'n.jpg' }] } }],
      audit: [],
    });
    db.circle.findUnique.mockResolvedValueOnce({ name: 'Team' });
    const active = await service.details('case1', 'admin1');
    expect(active.circleName).toBe('Team');
    expect((active.reports[0]?.evidence as any)?.snapshot?.mediaUrl).toBe('https://cdn.example.com/img.jpg');

    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'case2', circleId: 'cir1', evidenceExpiresAt: new Date(Date.now() - 60_000),
      reports: [{ id: 'r1', reason: 'SPAM', createdAt: new Date(), evidence: { snapshot: { mediaUrl: 'img.jpg' } } }],
      audit: [],
    });
    db.circle.findUnique.mockResolvedValueOnce(null);
    const expired = await service.details('case2', 'admin1');
    expect(expired.reports[0]?.evidence).toBeNull();
  });

  it('handles decide actions: CLAIM, REQUEST, REMOVE (MESSAGE & MOMENT), SUSPEND, HOLD, RELEASE', async () => {
    // CLAIM
    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'c1', kind: 'MESSAGE', targetId: 'm1', status: 'OPEN', assigneeId: null, closedAt: null, subjectUserId: 'u2', reports: [{ reporterId: 'u1' }],
    });
    await expect(service.decide('c1', 'a1', decisionSchema.parse({ action: 'CLAIM', reason: '' }))).resolves.toEqual({ status: 'REVIEWING' });

    // Must claim first
    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'c1', kind: 'MESSAGE', targetId: 'm1', status: 'OPEN', assigneeId: null, closedAt: null, subjectUserId: 'u2', reports: [{ reporterId: 'u1' }],
    });
    await expect(service.decide('c1', 'a1', decisionSchema.parse({ action: 'DISMISS', reason: 'nope' }))).rejects.toThrow(ConflictException);

    // REMOVE MESSAGE broadcasts unpin + recall
    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'c1', kind: 'MESSAGE', targetId: 'msg1', status: 'REVIEWING', assigneeId: 'a1', closedAt: null, subjectUserId: 'u2', reports: [{ reporterId: 'u1' }],
    });
    db.message.findUnique.mockResolvedValueOnce({ id: 'msg1', channelId: 'ch1', deletedAt: null });
    db.user.findMany.mockResolvedValueOnce([{ id: 'u1' }]);
    db.user.findFirst.mockResolvedValueOnce({ id: 'u2' });
    await expect(service.decide('c1', 'a1', decisionSchema.parse({ action: 'REMOVE', reason: 'policy' }))).resolves.toEqual({ status: 'RESOLVED' });
    expect(chat.broadcastUnpinMessage).toHaveBeenCalledWith('ch1', { messageId: 'msg1' });
    expect(chat.broadcastMessageRecalled).toHaveBeenCalledWith('ch1', 'msg1', null);

    // REMOVE MOMENT
    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'c2', kind: 'MOMENT', targetId: 'mom1', status: 'REVIEWING', assigneeId: 'a1', closedAt: null, subjectUserId: 'u2', reports: [{ reporterId: 'u1' }],
    });
    db.user.findMany.mockResolvedValueOnce([{ id: 'u1' }]);
    db.user.findFirst.mockResolvedValueOnce({ id: 'u2' });
    await expect(service.decide('c2', 'a1', decisionSchema.parse({ action: 'REMOVE', reason: 'policy' }))).resolves.toEqual({ status: 'RESOLVED' });
    expect(db.moment.updateMany).toHaveBeenCalled();

    // REMOVE USER throws BadRequest
    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'c3', kind: 'USER', targetId: 'u2', status: 'REVIEWING', assigneeId: 'a1', closedAt: null, subjectUserId: 'u2', reports: [],
    });
    await expect(service.decide('c3', 'a1', decisionSchema.parse({ action: 'REMOVE', reason: 'invalid' }))).rejects.toThrow(BadRequestException);

    // SUSPEND disconnects user sockets
    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'c4', kind: 'USER', targetId: 'u2', status: 'REVIEWING', assigneeId: 'a1', closedAt: null, subjectUserId: 'u2', reports: [{ reporterId: 'u1' }],
    });
    db.user.findMany.mockResolvedValueOnce([{ id: 'u1' }]);
    await expect(service.decide('c4', 'a1', decisionSchema.parse({ action: 'SUSPEND', reason: 'abuse' }))).resolves.toEqual({ status: 'RESOLVED' });
    expect(updateAccountStatus).toHaveBeenCalled();
    expect(chat.server.in).toHaveBeenCalledWith('user:u2');

    // HOLD & RELEASE
    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'c5', status: 'RESOLVED', assigneeId: 'a1', closedAt: new Date(), evidenceExpiresAt: new Date(Date.now() + 60_000), reports: [],
    });
    await expect(service.decide('c5', 'a1', decisionSchema.parse({ action: 'HOLD', reason: 'legal' }))).resolves.toEqual({ status: 'RESOLVED' });

    db.moderationCase.findUnique.mockResolvedValueOnce({
      id: 'c5', status: 'RESOLVED', assigneeId: 'a1', closedAt: new Date(), evidenceExpiresAt: null, reports: [],
    });
    await expect(service.decide('c5', 'a1', decisionSchema.parse({ action: 'RELEASE', reason: 'done' }))).resolves.toEqual({ status: 'RESOLVED' });
  });
});
