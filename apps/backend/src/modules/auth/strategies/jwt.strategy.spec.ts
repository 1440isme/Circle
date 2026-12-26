import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  JwtStrategy,
  markUserRevoked,
  markCredentialsChanged,
  markSessionRevoked,
  clearUserRevocation,
  getUserRevocationKey,
  getSessionRevocationKey,
} from './jwt.strategy';

describe('JwtStrategy (G1)', () => {
  let mockRedis: { get: jest.Mock; set: jest.Mock; del: jest.Mock };
  let configService: ConfigService;
  let strategy: JwtStrategy;

  beforeEach(() => {
    mockRedis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    configService = new ConfigService({
      JWT_ACCESS_SECRET: 'test-jwt-access-secret-at-least-32-chars',
    });
    strategy = new JwtStrategy(configService, mockRedis as any);
  });

  it('validates signed JWT claims using Redis revocation check without DB queries', async () => {
    const res = await strategy.validate({
      sub: 'user-1',
      email: 'u1@circle.app',
      globalRole: 'USER',
      iat: Math.floor(Date.now() / 1000),
    });

    expect(res).toEqual({
      id: 'user-1',
      email: 'u1@circle.app',
      globalRole: 'USER',
      adminPortal: false,
      adminSessionId: undefined,
    });
    expect(mockRedis.get).toHaveBeenCalledWith(getUserRevocationKey('user-1'));
  });

  it('rejects suspended/deleted or older tokens when revocation key is set', async () => {
    mockRedis.get.mockResolvedValueOnce('suspended');
    await expect(
      strategy.validate({ sub: 'user-1', email: 'u1@circle.app', globalRole: 'USER' }),
    ).rejects.toThrow(UnauthorizedException);

    const revokedAt = Date.now();
    mockRedis.get.mockResolvedValueOnce(String(revokedAt));
    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'u1@circle.app',
        globalRole: 'USER',
        sessionRevision: revokedAt - 1000,
      }),
    ).rejects.toThrow(UnauthorizedException);

    mockRedis.get.mockResolvedValueOnce(String(revokedAt));
    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'u1@circle.app',
        globalRole: 'USER',
        sessionRevision: revokedAt,
      }),
    ).resolves.toMatchObject({ id: 'user-1' });
  });

  it('falls back to a DB account-state check when Redis is unavailable', async () => {
    mockRedis.get.mockRejectedValueOnce(new Error('Redis down'));
    const mockPrisma: any = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ suspendedAt: null, deletedAt: null }),
      },
    };
    const strategyWithDb = new JwtStrategy(configService, mockRedis as any, mockPrisma);
    await expect(
      strategyWithDb.validate({ sub: 'user-1', email: 'u1@circle.app', globalRole: 'USER' }),
    ).resolves.toMatchObject({ id: 'user-1' });
    expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { suspendedAt: true, deletedAt: true },
    });
  });

  it('rejects a suspended account via the DB backstop when Redis is unavailable', async () => {
    mockRedis.get.mockRejectedValueOnce(new Error('Redis down'));
    const mockPrisma: any = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ suspendedAt: new Date(), deletedAt: null }),
      },
    };
    const strategyWithDb = new JwtStrategy(configService, mockRedis as any, mockPrisma);
    await expect(
      strategyWithDb.validate({ sub: 'user-1', email: 'u1@circle.app', globalRole: 'USER' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('fails closed when Redis is unavailable and no DB backstop exists', async () => {
    mockRedis.get.mockRejectedValueOnce(new Error('Redis down'));
    await expect(
      strategy.validate({ sub: 'user-1', email: 'u1@circle.app', globalRole: 'USER' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  describe('after a password or activation change', () => {
    const changedAt = 1_800_000_000_400;
    const claims = { sub: 'user-1', email: 'u1@circle.app', globalRole: 'USER' };

    beforeEach(async () => {
      await markCredentialsChanged(mockRedis as any, 'user-1', changedAt);
      const [key, value] = mockRedis.set.mock.calls[0];
      mockRedis.get.mockImplementation(async (k: string) => (k === key ? value : null));
    });

    it('accepts a token issued later within the same second', async () => {
      await expect(
        strategy.validate({ ...claims, iat: 1_800_000_000, issuedAtMs: changedAt + 100 }),
      ).resolves.toMatchObject({ id: 'user-1' });
    });

    it('accepts a new token carrying an older admin session revision', async () => {
      await expect(
        strategy.validate({
          ...claims, iat: 1_800_000_060, issuedAtMs: changedAt + 60_000, sessionRevision: changedAt - 86_400_000,
        }),
      ).resolves.toMatchObject({ id: 'user-1' });
    });

    it('rejects tokens issued before the change, with or without the millisecond claim', async () => {
      await expect(
        strategy.validate({ ...claims, iat: 1_800_000_000, issuedAtMs: changedAt - 1 }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        strategy.validate({ ...claims, iat: 1_800_000_000 }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  it('exports revocation helpers that set and clear user:revocation:<userId>', async () => {
    await markUserRevoked(mockRedis as any, 'user-9', 123456);
    expect(mockRedis.set).toHaveBeenCalledWith('user:revocation:user-9', '123456', 900);

    await clearUserRevocation(mockRedis as any, 'user-9');
    expect(mockRedis.del).toHaveBeenCalledWith('user:revocation:user-9');
  });

  it('rejects a revoked session immediately even when DB account is active, without revoking sibling sessions', async () => {
    await markSessionRevoked(mockRedis as any, 'sess-revoked');
    expect(mockRedis.set).toHaveBeenCalledWith('session:revocation:sess-revoked', '1', 900);

    const mockPrisma: any = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ suspendedAt: null, deletedAt: null }),
      },
    };
    const strategyWithDb = new JwtStrategy(configService, mockRedis as any, mockPrisma);

    mockRedis.get.mockImplementation(async (key: string) => {
      if (key === getSessionRevocationKey('sess-revoked')) return '1';
      return null;
    });

    // Revoked session MUST throw UnauthorizedException (never swallowed into DB fallback)
    await expect(
      strategyWithDb.validate({
        sub: 'user-1',
        email: 'u1@circle.app',
        globalRole: 'USER',
        jti: 'sess-revoked',
      }),
    ).rejects.toThrow(UnauthorizedException);
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();

    // Sibling active session for the same user MUST remain allowed
    await expect(
      strategyWithDb.validate({
        sub: 'user-1',
        email: 'u1@circle.app',
        globalRole: 'USER',
        jti: 'sess-active',
      }),
    ).resolves.toMatchObject({ id: 'user-1' });
  });
});
