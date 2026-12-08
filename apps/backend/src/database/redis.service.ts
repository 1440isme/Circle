import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const configuredUrl = this.configService.get<string>('REDIS_URL')?.trim();
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = Number(this.configService.get<number>('REDIS_PORT', 6379));
    const password = this.configService.get<string>('REDIS_PASSWORD') || undefined;

    const options = {
      lazyConnect: true,
      maxRetriesPerRequest: 3,
      retryStrategy: (times: number) => {
        if (times > 5) {
          this.logger.warn('Redis reconnection failed after 5 attempts. Falling back.');
          return null;
        }
        return Math.min(times * 200, 2000);
      },
    };
    if (configuredUrl && !['redis:', 'rediss:'].includes(new URL(configuredUrl).protocol)) {
      throw new Error('REDIS_URL must use redis:// or rediss://');
    }
    this.client = configuredUrl
      ? new Redis(configuredUrl, options)
      : new Redis({ ...options, host, port, password });

    this.client.on('connect', () => {
      this.logger.log('Connected to Redis.');
    });

    this.client.on('error', (err) => {
      this.logger.error(`Redis Error: ${err.message}`);
    });

    this.client.connect().catch((err) => {
      this.logger.warn(`Could not connect to Redis initially: ${err.message}`);
    });
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
    }
  }

  getClient(): Redis {
    return this.client;
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (err: any) {
      this.logger.error(`Error getting key ${key} from Redis: ${err.message}`);
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
    } catch (err: any) {
      this.logger.error(`Error setting key ${key} in Redis: ${err.message}`);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (err: any) {
      this.logger.error(`Error deleting key ${key} from Redis: ${err.message}`);
    }
  }

  async incr(key: string): Promise<number> {
    try {
      return await this.client.incr(key);
    } catch (err: any) {
      this.logger.error(`Error incrementing key ${key} in Redis: ${err.message}`);
      return 0;
    }
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    try {
      await this.client.expire(key, ttlSeconds);
    } catch (err: any) {
      this.logger.error(`Error expiring key ${key} in Redis: ${err.message}`);
    }
  }

  /**
   * Runs a Lua script atomically. Unlike the helpers above, errors are
   * rethrown after logging: callers (e.g. single-use OTP consumption)
   * make security decisions from the result and must never treat a
   * Redis failure as a successful check.
   */
  async eval(script: string, keys: string[], args: string[]): Promise<unknown> {
    try {
      return await this.client.eval(script, keys.length, ...keys, ...args);
    } catch (err: any) {
      this.logger.error(`Error running Redis script: ${err.message}`);
      throw err;
    }
  }
}
