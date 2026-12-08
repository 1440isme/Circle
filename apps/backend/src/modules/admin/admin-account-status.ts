import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { getNotificationText } from '@circle/shared';
import { GlobalRole } from '@circle/types';
import { z } from 'zod';

export const accountStatusSchema = z.object({
  suspended: z.boolean(),
  reason: z.string().trim().min(1).max(500),
});

export async function updateAccountStatus(
  tx: Prisma.TransactionClient, actorId: string, targetId: string,
  input: z.infer<typeof accountStatusSchema>,
  now: Date = new Date(),
) {
  const activeAdmin = { globalRole: GlobalRole.ADMIN, isActivated: true, deletedAt: null, suspendedAt: null };
  const actor = await tx.user.findFirst({ where: { ...activeAdmin, id: actorId }, select: { id: true } });
  if (!actor) throw new ForbiddenException();

  const target = await tx.user.findUnique({
    where: { id: targetId },
    select: { email: true, globalRole: true, isActivated: true, deletedAt: true, suspendedAt: true },
  });
  if (!target || target.deletedAt) throw new NotFoundException();
  if (Boolean(target.suspendedAt) === input.suspended) {
    throw new ConflictException('Account status has changed');
  }
  if (input.suspended && target.globalRole === GlobalRole.ADMIN && target.isActivated &&
      await tx.user.count({ where: activeAdmin }) <= 1) {
    throw new ConflictException('The last active administrator cannot be suspended');
  }

  // Restoring an account also bumps sessionsValidAfter: tokens issued
  // before the suspension must stay dead after the restore (the caller
  // re-marks the Redis revocation with this same `now` instead of
  // clearing it), while a fresh login picks up the new revision.
  await tx.user.update({
    where: { id: targetId },
    data: input.suspended ? { suspendedAt: now, sessionsValidAfter: now } : { suspendedAt: null, sessionsValidAfter: now },
  });
  if (input.suspended) {
    await tx.refreshToken.updateMany({ where: { userId: targetId }, data: { isRevoked: true } });
    await tx.deviceToken.updateMany({
      where: { userId: targetId, status: 'ACTIVE' },
      data: { status: 'INVALID' },
    });
  }
  await tx.adminAccountAudit.create({
    data: { actorId, targetId, suspended: input.suspended, reason: input.reason },
  });
  await tx.adminAuditLog.create({
    data: {
      actorId,
      action: input.suspended ? 'USER_SUSPENDED' : 'USER_RESTORED',
      targetType: 'USER',
      targetId,
      reason: input.reason,
    },
  });
  const metadata = {
    accountStatus: input.suspended ? 'suspended' as const : 'restored' as const,
    reason: input.reason,
  };
  const text = getNotificationText('SYSTEM', metadata, 'vi')!;
  await tx.notification.create({
    data: { userId: targetId, type: 'SYSTEM', metadata, ...text },
  });
  return { suspended: input.suspended };
}
