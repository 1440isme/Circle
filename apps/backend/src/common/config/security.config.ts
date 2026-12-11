import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';

const MIN_SECRET_LENGTH = 32;

export function requireJwtSecret(
  configService: Pick<ConfigService, 'get'>,
  key: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET',
): string {
  const value = configService.get<string>(key)?.trim();
  if (!value || value.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `${key} must be configured and at least ${MIN_SECRET_LENGTH} characters long.`,
    );
  }
  return value;
}

export function getAllowedCorsOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = [env.CORS_ORIGIN, env.APP_URL, env.WEB_URL]
    .filter((v): v is string => Boolean(v && v.trim()))
    .flatMap((v) => v.split(','))
    .map((v) => __stripEdgeChars(v.trim(), '/'))
    .filter(Boolean);
  return Array.from(new Set(raw));
}

export function isOriginAllowed(
  origin: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  // Allow non-browser / same-origin / mobile native requests without Origin header
  if (!origin) return true;
  const normalized = __stripEdgeChars(origin.trim(), '/');
  const allowlist = getAllowedCorsOrigins(env);
  if (allowlist.includes(normalized)) return true;

  // In non-production, allow local development origins when no explicit allowlist blocks them
  if (env.NODE_ENV !== 'production') {
    return /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?$/i.test(
      normalized,
    );
  }
  return false;
}

export function corsOriginCallback(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
) {
  if (isOriginAllowed(origin)) {
    callback(null, true);
  } else {
    callback(new Error('Origin not allowed by CORS'));
  }
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

function __stripEdgeChars(value: string, chars: string, leading = false): string {
  let s = 0, e = value.length;
  if (leading) while (s < e && chars.includes(value.charAt(s))) s++;
  while (e > s && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(s, e);
}
