import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RedisService } from '../../database/redis.service';

interface Bucket {
  count: number;
  resetAt: number;
}

interface RateLimitConsumeResult {
  count: number;
  ttlMs: number;
}

// Atomic fixed-window counter: increments key and ensures PEXPIRE is always set.
const REDIS_RATE_LIMIT_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

@Injectable()
export class RateLimitGuard implements CanActivate, OnModuleDestroy {
  private readonly logger = new Logger(RateLimitGuard.name);
  private readonly buckets = new Map<string, Bucket>();
  private readonly windowMs = 60_000;
  private readonly authLimit = 30;
  private readonly defaultLimit = 600;
  private readonly cleanupTimer: ReturnType<typeof setInterval>;
  private lastRedisWarnAt = 0;

  constructor(@Optional() private readonly redis?: RedisService) {
    this.cleanupTimer = setInterval(() => this.pruneExpired(), 60_000);
    this.cleanupTimer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.cleanupTimer);
    this.buckets.clear();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    if (process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true') {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const path = req.path || req.url || '';
    if (path.endsWith('/health')) return true;

    const isAuthRoute = /\/auth\/(login|web-login|register|verify-otp|resend-otp|forgot-password|reset-password|refresh)\b/.test(path);
    const limit = isAuthRoute ? this.authLimit : this.defaultLimit;
    const ip = this.resolveClientIp(req);
    const key = `${isAuthRoute ? 'auth' : 'api'}:${ip}`;

    const { count, ttlMs } = await this.consumeBucket(key);
    const remaining = Math.max(0, limit - count);
    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (count > limit) {
      const retryAfterSec = Math.max(1, Math.ceil(ttlMs / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      throw new HttpException('Too many requests. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }

    return true;
  }

  /**
   * Resolves the client IP solely from Express req.ip (populated via `trust proxy: 1`),
   * never trusting spoofable raw x-forwarded-for headers directly.
   */
  private resolveClientIp(req: Request): string {
    const rawIp = req.ip || req.socket?.remoteAddress || 'unknown';
    return rawIp.startsWith('::ffff:') ? rawIp.slice(7) : rawIp;
  }

  private async consumeBucket(key: string): Promise<RateLimitConsumeResult> {
    const redisResult = await this.consumeRedisBucket(key);
    if (redisResult) {
      return redisResult;
    }
    return this.consumeMemoryBucket(key);
  }

  private async consumeRedisBucket(key: string): Promise<RateLimitConsumeResult | null> {
    const client = this.redis?.getClient?.();
    if (!client) return null;
    if (typeof client.status === 'string' && client.status !== 'ready') {
      return null;
    }

    const redisKey = `ratelimit:${key}`;
    try {
      if (typeof client.eval === 'function') {
        const result = (await client.eval(
          REDIS_RATE_LIMIT_LUA,
          1,
          redisKey,
          String(this.windowMs),
        )) as [number | string, number | string];
        const count = Number(result?.[0]);
        const ttlMs = Number(result?.[1]);
        if (Number.isFinite(count) && count > 0) {
          return {
            count,
            ttlMs: Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : this.windowMs,
          };
        }
      }

      const count = await client.incr(redisKey);
      let ttlMs = typeof client.pttl === 'function' ? await client.pttl(redisKey) : -1;
      if (count === 1 || ttlMs < 0) {
        if (typeof client.pexpire === 'function') {
          await client.pexpire(redisKey, this.windowMs);
        } else {
          await client.expire(redisKey, Math.ceil(this.windowMs / 1000));
        }
        ttlMs = this.windowMs;
      }
      return { count, ttlMs };
    } catch (error) {
      const now = Date.now();
      if (now - this.lastRedisWarnAt >= 30_000) {
        this.lastRedisWarnAt = now;
        this.logger.warn(
          `Redis rate-limit fallback to memory for ${key}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
      return null;
    }
  }

  private consumeMemoryBucket(key: string): RateLimitConsumeResult {
    const now = Date.now();
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + this.windowMs };
      this.buckets.set(key, bucket);
    }

    bucket.count += 1;
    return {
      count: bucket.count,
      ttlMs: Math.max(0, bucket.resetAt - now),
    };
  }

  private pruneExpired() {
    const now = Date.now();
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}
