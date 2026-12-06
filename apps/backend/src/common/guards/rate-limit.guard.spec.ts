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

  const makeCtx = (path: string, ip = '10.0.0.1') => {
    const setHeader = jest.fn();
    return {
      ctx: {
        getType: () => 'http',
        switchToHttp: () => ({
          getRequest: () => ({ path, ip, headers: {} }),
          getResponse: () => ({ setHeader }),
        }),
      } as any,
      setHeader,
    };
  };

  it('bypasses /health and enforces strict rate limit on /auth/login', () => {
    const { ctx: healthCtx } = makeCtx('/api/v1/health');
    expect(guard.canActivate(healthCtx)).toBe(true);

    for (let i = 0; i < 30; i++) {
      const { ctx } = makeCtx('/api/v1/auth/login', '1.2.3.4');
      expect(guard.canActivate(ctx)).toBe(true);
    }

    const { ctx: blockedCtx, setHeader } = makeCtx('/api/v1/auth/login', '1.2.3.4');
    try {
      guard.canActivate(blockedCtx);
      fail('Expected 429');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
      expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
    }
  });
});
