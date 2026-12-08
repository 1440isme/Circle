import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AdminService, createUserSchema } from './admin.service';

jest.mock('./admin-account-status', () => ({
  accountStatusSchema: { parse: (v: any) => v },
  updateAccountStatus: jest.fn().mockResolvedValue({ id: 'u2', suspended: true }),
}));
jest.mock('./admin-growth', () => ({
  getAdminGrowth: jest.fn().mockResolvedValue({ series: [] }),
}));

import { updateAccountStatus } from './admin-account-status';
import { getAdminGrowth } from './admin-growth';

describe('AdminService', () => {
  let service: AdminService;
  let prisma: any;
  let chat: any;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      growthCampaign: { findMany: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
      user: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
      circle: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() },
      moment: { count: jest.fn() },
      moderationCase: { count: jest.fn() },
      moderationReport: { count: jest.fn() },
      message: { count: jest.fn() },
      supportCase: { count: jest.fn() },
      circleMember: { count: jest.fn() },
      adminAccountAudit: { findMany: jest.fn() },
      adminAuditLog: { count: jest.fn(), create: jest.fn(), findMany: jest.fn() },
      refreshToken: { updateMany: jest.fn() },
      deviceToken: { updateMany: jest.fn() },
      notification: { create: jest.fn() },
      $transaction: jest.fn((arg: any) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg))),
    };
    chat = { server: { in: jest.fn().mockReturnValue({ disconnectSockets: jest.fn() }) } };
    service = new AdminService(prisma, chat);
  });

  it('delegates growth and manages campaigns', async () => {
    await expect(service.growth({ range: '7d' })).resolves.toEqual({ series: [] });
    expect(getAdminGrowth).toHaveBeenCalled();

    prisma.growthCampaign.findMany.mockResolvedValueOnce([{ id: 'g1' }]);
    await expect(service.campaigns()).resolves.toEqual([{ id: 'g1' }]);

    prisma.growthCampaign.create.mockResolvedValueOnce({ id: 'g2', label: 'Launch' });
    await expect(service.createCampaign('Launch')).resolves.toEqual({ id: 'g2', label: 'Launch' });

    prisma.growthCampaign.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.changeCampaignStatus('g2', false)).rejects.toThrow(NotFoundException);

    prisma.growthCampaign.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(service.changeCampaignStatus('g2', false)).resolves.toEqual({ id: 'g2', isActive: false });
  });

  it('computes dashboard metrics with 7-day trend', async () => {
    prisma.$transaction.mockResolvedValueOnce([10, 4, 20, 2, 50, 5, 8, 1, 3, 2, 1, 2, 3, 4, 5, 6, 7]);
    const res = await service.metrics();
    expect(res.users).toBe(10);
    expect(res.pendingReports).toBe(2);
    expect(res.supportOpen).toBe(2);
    expect(res.trend).toHaveLength(7);
    expect(res.trend[6]?.count).toBe(7);
  });

  it('lists users with search, status, and role filters', async () => {
    await expect(service.users({ page: 0 })).rejects.toThrow(BadRequestException);

    prisma.user.findMany.mockResolvedValueOnce(Array.from({ length: 26 }, (_, i) => ({ id: `u${i}` })));
    const page1 = await service.users({ search: 'alice', status: 'active', role: 'USER', page: 1 });
    expect(page1.items).toHaveLength(25);
    expect(page1.hasNext).toBe(true);

    prisma.user.findMany.mockResolvedValueOnce([]);
    await service.users({ status: 'suspended' });
    prisma.user.findMany.mockResolvedValueOnce([]);
    await service.users({ status: 'inactive' });
  });

  it('creates user, rejects duplicate email, and fetches userDetails', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ id: 'existing' });
    await expect(
      service.createUser('admin1', createUserSchema.parse({ email: 'A@b.com', displayName: 'A', password: 'Password123!' })),
    ).rejects.toThrow(ConflictException);

    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.user.create.mockResolvedValueOnce({ id: 'u-new', email: 'a@b.com', globalRole: 'USER', isActivated: true });
    const created = await service.createUser('admin1', createUserSchema.parse({ email: 'A@b.com', displayName: 'A', password: 'Password123!' }));
    expect(created.id).toBe('u-new');
    expect(prisma.adminAuditLog.create).toHaveBeenCalled();

    prisma.user.findFirst.mockResolvedValueOnce(null);
    await expect(service.userDetails('missing')).rejects.toThrow(NotFoundException);

    prisma.user.findFirst.mockResolvedValueOnce({ id: 'u-new', email: 'a@b.com', memberships: [] });
    prisma.adminAccountAudit.findMany.mockResolvedValueOnce([]);
    prisma.moderationReport.count.mockResolvedValueOnce(1);
    prisma.supportCase.count.mockResolvedValueOnce(2);
    prisma.circleMember.count.mockResolvedValueOnce(3);
    prisma.adminAuditLog.count.mockResolvedValueOnce(4);
    const details = await service.userDetails('u-new');
    expect(details.reports).toBe(1);
    expect(details.warningsCount).toBe(4);
  });

  it('changes user role with last-admin guard and handles P2034', async () => {
    prisma.user.findFirst.mockResolvedValueOnce(null);
    await expect(service.changeUserRole('a1', 'u2', { role: 'ADMIN', reason: 'promote' })).rejects.toThrow(ForbiddenException);

    // Same role conflict
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    prisma.user.findUnique.mockResolvedValueOnce({ globalRole: 'ADMIN', isActivated: true, deletedAt: null, suspendedAt: null });
    await expect(service.changeUserRole('a1', 'u2', { role: 'ADMIN', reason: 'same' })).rejects.toThrow(ConflictException);

    // Last active admin cannot be demoted
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    prisma.user.findUnique.mockResolvedValueOnce({ globalRole: 'ADMIN', isActivated: true, deletedAt: null, suspendedAt: null });
    prisma.user.count.mockResolvedValueOnce(1);
    await expect(service.changeUserRole('a1', 'a1', { role: 'USER', reason: 'demote' })).rejects.toThrow(ConflictException);

    // Valid demotion revokes refresh tokens
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    prisma.user.findUnique.mockResolvedValueOnce({ globalRole: 'ADMIN', isActivated: true, deletedAt: null, suspendedAt: null });
    prisma.user.count.mockResolvedValueOnce(2);
    const res = await service.changeUserRole('a1', 'a2', { role: 'USER', reason: 'demote' });
    expect(res).toEqual({ id: 'a2', globalRole: 'USER' });
    expect(prisma.refreshToken.updateMany).toHaveBeenCalled();

    // P2034 conflict
    prisma.$transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: '5.0.0' }));
    await expect(service.changeUserRole('a1', 'u2', { role: 'ADMIN', reason: 'promote' })).rejects.toThrow(ConflictException);
  });

  it('promotes a user and revokes their consumer sessions', async () => {
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    prisma.user.findUnique.mockResolvedValueOnce({ globalRole: 'USER', isActivated: true, deletedAt: null, suspendedAt: null });
    const res = await service.changeUserRole('a1', 'u2', { role: 'ADMIN', reason: 'promote' });
    expect(res).toEqual({ id: 'u2', globalRole: 'ADMIN' });
    expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ globalRole: 'ADMIN', sessionsValidAfter: expect.any(Date) }),
    }));
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'u2' },
    }));
    expect(prisma.deviceToken.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'u2', status: 'ACTIVE' },
    }));
    expect(chat.server.in).toHaveBeenCalledWith('user:u2');
  });

  it('warns user, revokes sessions, and changes account status', async () => {
    prisma.user.findFirst.mockResolvedValueOnce(null);
    await expect(service.warnUser('a1', 'u2', { reason: 'warn' })).rejects.toThrow(NotFoundException);

    prisma.user.findFirst.mockResolvedValueOnce({ id: 'u2' });
    await expect(service.warnUser('a1', 'u2', { reason: 'warn' })).resolves.toEqual({ warned: true });

    prisma.user.findFirst.mockResolvedValueOnce({ id: 'u2' });
    await expect(service.revokeUserSessions('a1', 'u2', { reason: 'compromised' })).resolves.toEqual({ revoked: true });
    expect(chat.server.in).toHaveBeenCalledWith('user:u2');

    await expect(service.changeAccountStatus('a1', 'u2', { suspended: true, reason: 'abuse' } as any)).resolves.toEqual({ id: 'u2', suspended: true });
    expect(updateAccountStatus).toHaveBeenCalled();
  });

  it('lists circles, circleDetails, archives/restores circles, and lists auditLogs', async () => {
    prisma.circle.findMany.mockResolvedValueOnce([{ id: 'c1' }]);
    const list = await service.circles({ search: 'dev', status: 'active' });
    expect(list.items).toHaveLength(1);

    prisma.circle.findUnique.mockResolvedValueOnce(null);
    await expect(service.circleDetails('missing')).rejects.toThrow(NotFoundException);

    prisma.circle.findUnique.mockResolvedValueOnce({ id: 'c1', name: 'Dev', members: [] });
    prisma.moderationCase.count.mockResolvedValueOnce(3);
    const details = await service.circleDetails('c1');
    expect(details.moderationCases).toBe(3);

    prisma.circle.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.changeCircleStatus('c1', 'a1', { archived: true, reason: 'policy' })).rejects.toThrow(NotFoundException);

    prisma.circle.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(service.changeCircleStatus('c1', 'a1', { archived: true, reason: 'policy' })).resolves.toEqual({
      id: 'c1', archived: true, actorId: 'a1', reason: 'policy',
    });

    await expect(service.auditLogs({ page: 0 })).rejects.toThrow(BadRequestException);
    prisma.adminAuditLog.findMany.mockResolvedValueOnce([{ id: 'log1', actorId: 'a1', action: 'USER_WARNED' }]);
    prisma.user.findMany.mockResolvedValueOnce([{ id: 'a1', email: 'admin@test.com', profile: { displayName: 'Admin' } }]);
    const logs = await service.auditLogs({ search: 'u2', action: 'USER_WARNED', targetType: 'USER' });
    expect(logs.items[0]?.actor?.email).toBe('admin@test.com');
  });
});
