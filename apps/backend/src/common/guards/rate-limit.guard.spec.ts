import { HttpException, HttpStatus } from '@nestjs/common';
import { RateLimitGuard } from './rate-limit.guard';

describe('RateLimitGuard', () => {
  const prevEnv = process.env.ENABLE_RATE_LIMIT_IN_TEST;
  let guard: RateLimitGuard;

  beforeEach(() => {
    process.env.ENABLE_RATE_LIMIT_IN_TEST = 'true';
    guard = new RateLimitGuard();
  });

  afterEach(() => {
    guard.onModuleDestroy();
    process.env.ENABLE_RATE_LIMIT_IN_TEST = prevEnv;
  });

  const makeCtx = (
    path: string,
    ip = '10.0.0.1',
    headers: Record<string, string> = {},
  ) => {
    const setHeader = jest.fn();
    return {
      ctx: {
        getType: () => 'http',
        switchToHttp: () => ({
          getRequest: () => ({ path, ip, headers }),
          getResponse: () => ({ setHeader }),
        }),
      } as any,
      setHeader,
    };
  };

  it('bypasses /health and enforces strict rate limit on /auth/login', async () => {
    const { ctx: healthCtx } = makeCtx('/api/v1/health');
    await expect(guard.canActivate(healthCtx)).resolves.toBe(true);

    for (let i = 0; i < 30; i++) {
      const { ctx } = makeCtx('/api/v1/auth/login', '1.2.3.4');
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    }

    const { ctx: blockedCtx, setHeader } = makeCtx('/api/v1/auth/login', '1.2.3.4');
    try {
      await guard.canActivate(blockedCtx);
      fail('Expected 429');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
      expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
    }
  });

  it('ignores spoofed x-forwarded-for headers and keys strictly by req.ip', async () => {
    for (let i = 0; i < 30; i++) {
      const { ctx } = makeCtx('/api/v1/auth/login', '203.0.113.10', {
        'x-forwarded-for': `198.51.100.${i + 1}`,
      });
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    }

    const { ctx: blockedCtx } = makeCtx('/api/v1/auth/login', '::ffff:203.0.113.10', {
      'x-forwarded-for': '198.51.100.250',
    });
    await expect(guard.canActivate(blockedCtx)).rejects.toThrow(HttpException);
  });

  it('uses Redis-backed counters when Redis client is ready', async () => {
    const mockRedisClient = {
      status: 'ready',
      eval: jest.fn(),
    };
    const mockRedisService = {
      getClient: () => mockRedisClient,
    } as any;
    const redisGuard = new RateLimitGuard(mockRedisService);

    try {
      mockRedisClient.eval.mockResolvedValueOnce([1, 59_500]);
      const { ctx: okCtx, setHeader: okHeaders } = makeCtx('/api/v1/auth/login', '198.51.100.7');
      await expect(redisGuard.canActivate(okCtx)).resolves.toBe(true);
      expect(mockRedisClient.eval).toHaveBeenCalledWith(
        expect.any(String),
        1,
        'ratelimit:auth:198.51.100.7',
        '60000',
      );
      expect(okHeaders).toHaveBeenCalledWith('X-RateLimit-Remaining', '29');

      mockRedisClient.eval.mockResolvedValueOnce([31, 42_000]);
      const { ctx: blockedCtx, setHeader: blockedHeaders } = makeCtx(
        '/api/v1/auth/login',
        '198.51.100.7',
      );
      await expect(redisGuard.canActivate(blockedCtx)).rejects.toThrow(HttpException);
      expect(blockedHeaders).toHaveBeenCalledWith('Retry-After', '42');
    } finally {
      redisGuard.onModuleDestroy();
    }
  });

  it('falls back gracefully to in-memory Map when Redis throws', async () => {
    const mockRedisClient = {
      status: 'ready',
      eval: jest.fn().mockRejectedValue(new Error('Redis connection refused')),
    };
    const mockRedisService = {
      getClient: () => mockRedisClient,
    } as any;
    const fallbackGuard = new RateLimitGuard(mockRedisService);

    try {
      for (let i = 0; i < 30; i++) {
        const { ctx } = makeCtx('/api/v1/auth/login', '198.51.100.99');
        await expect(fallbackGuard.canActivate(ctx)).resolves.toBe(true);
      }

      const { ctx: blockedCtx } = makeCtx('/api/v1/auth/login', '198.51.100.99');
      await expect(fallbackGuard.canActivate(blockedCtx)).rejects.toThrow(HttpException);
    } finally {
      fallbackGuard.onModuleDestroy();
    }
  });
});
