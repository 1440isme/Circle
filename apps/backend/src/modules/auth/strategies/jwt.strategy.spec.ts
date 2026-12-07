import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy, markUserRevoked, clearUserRevocation, getUserRevocationKey } from './jwt.strategy';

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

  it('exports revocation helpers that set and clear user:revocation:<userId>', async () => {
    await markUserRevoked(mockRedis as any, 'user-9', 123456);
    expect(mockRedis.set).toHaveBeenCalledWith('user:revocation:user-9', '123456', 900);

    await clearUserRevocation(mockRedis as any, 'user-9');
    expect(mockRedis.del).toHaveBeenCalledWith('user:revocation:user-9');
  });
});
