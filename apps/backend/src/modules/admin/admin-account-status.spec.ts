import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { GlobalRole } from '@circle/types';
import { updateAccountStatus } from './admin-account-status';

describe('updateAccountStatus', () => {
  let tx: any;

  beforeEach(() => {
    tx = {
      user: { findFirst: jest.fn(), findUnique: jest.fn(), count: jest.fn(), update: jest.fn() },
      refreshToken: { updateMany: jest.fn() },
      deviceToken: { updateMany: jest.fn() },
      adminAccountAudit: { create: jest.fn() },
      adminAuditLog: { create: jest.fn() },
      notification: { create: jest.fn() },
    };
  });

  it('enforces actor, target, state-change, and last-admin guards', async () => {
    tx.user.findFirst.mockResolvedValueOnce(null);
    await expect(updateAccountStatus(tx, 'a1', 'u1', { suspended: true, reason: 'r' })).rejects.toThrow(ForbiddenException);

    tx.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    tx.user.findUnique.mockResolvedValueOnce(null);
    await expect(updateAccountStatus(tx, 'a1', 'u1', { suspended: true, reason: 'r' })).rejects.toThrow(NotFoundException);

    tx.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    tx.user.findUnique.mockResolvedValueOnce({ email: 'u@b.com', globalRole: GlobalRole.USER, isActivated: true, deletedAt: null, suspendedAt: new Date() });
    await expect(updateAccountStatus(tx, 'a1', 'u1', { suspended: true, reason: 'r' })).rejects.toThrow(ConflictException);

    tx.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    tx.user.findUnique.mockResolvedValueOnce({ email: 'a@b.com', globalRole: GlobalRole.ADMIN, isActivated: true, deletedAt: null, suspendedAt: null });
    tx.user.count.mockResolvedValueOnce(1);
    await expect(updateAccountStatus(tx, 'a1', 'a1', { suspended: true, reason: 'r' })).rejects.toThrow(ConflictException);
  });

  it('suspends and restores accounts with audit logs and notifications', async () => {
    tx.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    tx.user.findUnique.mockResolvedValueOnce({ email: 'u@b.com', globalRole: GlobalRole.USER, isActivated: true, deletedAt: null, suspendedAt: null });
    await expect(updateAccountStatus(tx, 'a1', 'u1', { suspended: true, reason: 'policy' })).resolves.toEqual({ suspended: true });
    expect(tx.refreshToken.updateMany).toHaveBeenCalled();
    expect(tx.deviceToken.updateMany).toHaveBeenCalled();
    expect(tx.adminAccountAudit.create).toHaveBeenCalled();
    expect(tx.notification.create).toHaveBeenCalled();

    tx.user.findFirst.mockResolvedValueOnce({ id: 'a1' });
    tx.user.findUnique.mockResolvedValueOnce({ email: 'u@b.com', globalRole: GlobalRole.USER, isActivated: true, deletedAt: null, suspendedAt: new Date() });
    await expect(updateAccountStatus(tx, 'a1', 'u1', { suspended: false, reason: 'appealed' })).resolves.toEqual({ suspended: false });
    // Restore also bumps the session revision so pre-suspension tokens stay dead.
    expect(tx.user.update).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({ suspendedAt: null, sessionsValidAfter: expect.any(Date) }),
    }));
  });
});
