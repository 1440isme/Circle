import {
  corsOriginCallback,
  getAllowedCorsOrigins,
  isOriginAllowed,
  requireJwtSecret,
  securityHeadersMiddleware,
} from './security.config';

describe('security.config', () => {
  it('enforces minimum 32-char JWT secrets without fallbacks', () => {
    const empty = { get: () => undefined };
    expect(() => requireJwtSecret(empty, 'JWT_ACCESS_SECRET')).toThrow(/JWT_ACCESS_SECRET/);

    const short = { get: () => 'too-short' };
    expect(() => requireJwtSecret(short, 'JWT_REFRESH_SECRET')).toThrow(/JWT_REFRESH_SECRET/);

    const valid = { get: () => 'a'.repeat(32) };
    expect(requireJwtSecret(valid, 'JWT_ACCESS_SECRET')).toBe('a'.repeat(32));
  });

  it('validates CORS origins against allowlist in prod and localhost in dev', () => {
    const prodEnv: any = { NODE_ENV: 'production', CORS_ORIGIN: 'https://circle.app, https://admin.circle.app/' };
    expect(getAllowedCorsOrigins(prodEnv)).toEqual(['https://circle.app', 'https://admin.circle.app']);
    expect(isOriginAllowed('https://circle.app', prodEnv)).toBe(true);
    expect(isOriginAllowed('https://evil.example', prodEnv)).toBe(false);
    expect(isOriginAllowed(undefined, prodEnv)).toBe(true);

    const devEnv: any = { NODE_ENV: 'development' };
    expect(isOriginAllowed('http://localhost:3000', devEnv)).toBe(true);
    expect(isOriginAllowed('https://evil.example', devEnv)).toBe(false);

    const cb = jest.fn();
    corsOriginCallback(undefined, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  it('sets hardened security headers and strips X-Powered-By', () => {
    const res: any = { removeHeader: jest.fn(), setHeader: jest.fn() };
    const next = jest.fn();
    securityHeadersMiddleware({} as any, res, next);
    expect(res.removeHeader).toHaveBeenCalledWith('X-Powered-By');
    expect(res.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(res.setHeader).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
    expect(next).toHaveBeenCalled();
  });
});
