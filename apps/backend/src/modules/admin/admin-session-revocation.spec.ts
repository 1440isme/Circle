import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminService } from './admin.service';
import { AdminSigningKeyGuard } from './admin-signing-key.guard';
import { JwtStrategy, getUserRevocationKey } from '../auth/strategies/jwt.strategy';

/**
 * Behavioral regression tests for issue #238. Unlike the mock-call
 * assertions in admin.service.spec.ts, these wire AdminService,
 * JwtStrategy, and AdminSigningKeyGuard together over an in-memory
 * Redis and an in-memory user table, and assert the externally
 * observable outcome: which tokens and portal sessions survive an
 * admin action.
 */

class InMemoryRedis {
  private strings = new Map<string, string>();
  private sets = new Map<string, Set<string>>();

  async get(key: string) {
    return this.strings.get(key) ?? null;
  }

  async set(key: string, value: string) {
    this.strings.set(key, String(value));
    return 'OK';
  }

  async del(...keys: string[]) {
    let removed = 0;
    for (const key of keys) {
      if (this.strings.delete(key)) removed += 1;
      this.sets.delete(key);
    }
    return removed;
  }

  async sadd(key: string, member: string) {
    const set = this.sets.get(key) ?? new Set<string>();
    set.add(member);
    this.sets.set(key, set);
    return 1;
  }

  async srem(key: string, member: string) {
    this.sets.get(key)?.delete(member);
    return 1;
  }

  async smembers(key: string) {
    return [...(this.sets.get(key) ?? new Set<string>())];
  }

  async expire() {
    return 1;
  }

  getClient() {
    return this;
  }
}

type Row = {
  id: string;
  email: string;
  globalRole: 'USER' | 'ADMIN';
  isActivated: boolean;
  deletedAt: Date | null;
  suspendedAt: Date | null;
  sessionsValidAfter: Date | null;
};

function makePrisma(users: Map<string, Row>) {
  const isActiveAdmin = (u: Row) =>
    u.globalRole === 'ADMIN' && u.isActivated && !u.deletedAt && !u.suspendedAt;
  const revokedRefreshFor = new Set<string>();
  const tx = {
    user: {
      findFirst: async ({ where }: any) =>
        [...users.values()].find((u) => u.id === where.id && isActiveAdmin(u)) ?? null,
      findUnique: async ({ where }: any) => users.get(where.id) ?? null,
      count: async () => [...users.values()].filter(isActiveAdmin).length,
      update: async ({ where, data }: any) => {
        Object.assign(users.get(where.id)!, data);
        return users.get(where.id);
      },
    },
    refreshToken: {
      updateMany: async ({ where }: any) => {
        revokedRefreshFor.add(where.userId);
        return { count: 1 };
      },
    },
    deviceToken: { updateMany: async () => ({ count: 0 }) },
    adminAuditLog: { create: async () => ({}) },
    adminAccountAudit: { create: async () => ({}) },
    notification: { create: async () => ({}) },
  };
  return {
    ...tx,
    $transaction: async (fn: any) => fn(tx),
    revokedRefreshFor,
  };
}

const SECRET = 'test-secret-that-is-long-enough-for-jwt-use';

describe('Admin session revocation (#238)', () => {
  let redis: InMemoryRedis;
  let users: Map<string, Row>;
  let prisma: ReturnType<typeof makePrisma>;
  let service: AdminService;
  let strategy: JwtStrategy;
  let config: ConfigService;

  const baseUser = (over: Partial<Row>): Row => ({
    id: 'u',
    email: 'u@circle.app',
    globalRole: 'USER',
    isActivated: true,
    deletedAt: null,
    suspendedAt: null,
    sessionsValidAfter: null,
    ...over,
  });

  beforeEach(() => {
    redis = new InMemoryRedis();
    users = new Map();
    users.set('a1', baseUser({ id: 'a1', email: 'a1@circle.app', globalRole: 'ADMIN' }));
    prisma = makePrisma(users);
    const chat: any = {
      server: { in: jest.fn().mockReturnValue({ disconnectSockets: jest.fn() }) },
    };
    service = new AdminService(prisma as any, chat, redis as any);
    config = new ConfigService({ JWT_ACCESS_SECRET: SECRET });
    strategy = new JwtStrategy(config, redis as any, prisma as any);
  });

  it('restore keeps pre-suspension tokens dead and admits fresh tokens', async () => {
    const suspendedAt = new Date(Date.now() - 60_000);
    users.set('u1', baseUser({
      id: 'u1',
      suspendedAt,
      sessionsValidAfter: suspendedAt,
    }));

    await service.changeAccountStatus('a1', 'u1', { suspended: false, reason: 'appeal accepted' });

    // The revocation mark is re-stamped, not cleared.
    expect(await redis.get(getUserRevocationKey('u1'))).not.toBeNull();

    // A token carrying the pre-suspension session revision stays rejected.
    await expect(strategy.validate({
      sub: 'u1',
      email: 'u@circle.app',
      globalRole: 'USER',
      sessionRevision: suspendedAt.getTime() - 1_000,
    })).rejects.toBeInstanceOf(UnauthorizedException);

    // A token from a fresh login (current session revision) is accepted.
    const fresh = await strategy.validate({
      sub: 'u1',
      email: 'u@circle.app',
      globalRole: 'USER',
      sessionRevision: users.get('u1')!.sessionsValidAfter!.getTime(),
    });
    expect(fresh.id).toBe('u1');
  });

  it('demote deletes the admin portal session and the portal guard rejects it', async () => {
    users.set('a2', baseUser({ id: 'a2', email: 'a2@circle.app', globalRole: 'ADMIN' }));
    await redis.set('admin:session:s1', 'a2');
    await redis.getClient().sadd('admin:sessions:a2', 's1');

    await service.changeUserRole('a1', 'a2', { role: 'USER', reason: 'rotation' });

    expect(await redis.get('admin:session:s1')).toBeNull();
    const guard = new AdminSigningKeyGuard(config, redis as any);
    const context: any = {
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'a2', adminPortal: true, adminSessionId: 's1' } }),
      }),
    };
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('suspending an admin deletes their portal session immediately', async () => {
    users.set('a2', baseUser({ id: 'a2', email: 'a2@circle.app', globalRole: 'ADMIN' }));
    await redis.set('admin:session:s9', 'a2');
    await redis.getClient().sadd('admin:sessions:a2', 's9');

    await service.changeAccountStatus('a1', 'a2', { suspended: true, reason: 'policy violation' });

    expect(await redis.get('admin:session:s9')).toBeNull();
    const guard = new AdminSigningKeyGuard(config, redis as any);
    const context: any = {
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'a2', adminPortal: true, adminSessionId: 's9' } }),
      }),
    };
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('promote immediately invalidates the user consumer tokens', async () => {
    const issuedRevision = new Date(Date.now() - 3_600_000);
    users.set('u2', baseUser({ id: 'u2', sessionsValidAfter: issuedRevision }));

    // Before promotion the existing token is accepted.
    await expect(strategy.validate({
      sub: 'u2',
      email: 'u@circle.app',
      globalRole: 'USER',
      sessionRevision: issuedRevision.getTime(),
    })).resolves.toMatchObject({ id: 'u2' });

    await service.changeUserRole('a1', 'u2', { role: 'ADMIN', reason: 'ops duty' });

    // After promotion the same token is rejected and refresh is revoked,
    // so the still-open app cannot rotate its way back in.
    await expect(strategy.validate({
      sub: 'u2',
      email: 'u@circle.app',
      globalRole: 'USER',
      sessionRevision: issuedRevision.getTime(),
    })).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.revokedRefreshFor.has('u2')).toBe(true);
  });
});
