import type { INestApplicationContext } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import type { ServerOptions } from 'socket.io';

type IoServer = Parameters<IoAdapter['close']>[0];

export const SOCKET_IO_SERVER_OPTIONS: Partial<ServerOptions> = {
  pingInterval: 25_000,
  pingTimeout: 20_000,
  maxHttpBufferSize: 1e6,
  perMessageDeflate: false,
};

export class RedisIoAdapter extends IoAdapter {
  private readonly adapterLogger = new Logger(RedisIoAdapter.name);
  private adapterConstructor?: ReturnType<typeof createAdapter>;
  private pubClient?: Redis;
  private subClient?: Redis;

  constructor(
    private readonly appContext: INestApplicationContext,
    private readonly redisUrlOverride?: string,
  ) {
    super(appContext);
  }

  private resolveRedisUrl(): string | undefined {
    if (this.redisUrlOverride !== undefined) {
      return this.redisUrlOverride.trim() || undefined;
    }

    try {
      const configService = this.appContext.get(ConfigService, { strict: false });
      const configured = configService?.get<string>('REDIS_URL')?.trim();
      if (configured) return configured;
    } catch {
      // Fall through to process.env when ConfigService is not registered in minimal contexts.
    }

    return process.env.REDIS_URL?.trim() || undefined;
  }

  async connectToRedis(): Promise<boolean> {
    const redisUrl = this.resolveRedisUrl();
    if (!redisUrl) {
      this.adapterLogger.log('REDIS_URL not configured; using default in-memory Socket.IO adapter.');
      return false;
    }

    let protocol: string;
    try {
      protocol = new URL(redisUrl).protocol;
    } catch {
      this.adapterLogger.warn('Invalid REDIS_URL format; falling back to default Socket.IO adapter.');
      return false;
    }

    if (protocol !== 'redis:' && protocol !== 'rediss:') {
      this.adapterLogger.warn('REDIS_URL must use redis:// or rediss://; falling back to default Socket.IO adapter.');
      return false;
    }

    const pubClient = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      retryStrategy: (times: number) => {
        if (times > 5) {
          this.adapterLogger.warn('Socket.IO Redis adapter reconnection failed after 5 attempts.');
          return null;
        }
        return Math.min(times * 200, 2000);
      },
    });
    const subClient = pubClient.duplicate();

    pubClient.on('error', (err: Error) => {
      this.adapterLogger.error(`Socket.IO Redis pubClient error: ${err.message}`);
    });
    subClient.on('error', (err: Error) => {
      this.adapterLogger.error(`Socket.IO Redis subClient error: ${err.message}`);
    });

    try {
      await Promise.all([pubClient.connect(), subClient.connect()]);
      this.pubClient = pubClient;
      this.subClient = subClient;
      this.adapterConstructor = createAdapter(pubClient, subClient);
      this.adapterLogger.log('Socket.IO Redis adapter connected.');
      return true;
    } catch (error) {
      this.adapterLogger.warn(
        `Could not connect Socket.IO Redis adapter; falling back to in-memory adapter: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      pubClient.disconnect();
      subClient.disconnect();
      return false;
    }
  }

  createIOServer(port: number, options?: ServerOptions): IoServer {
    const server = super.createIOServer(port, {
      ...options,
      pingInterval: SOCKET_IO_SERVER_OPTIONS.pingInterval,
      pingTimeout: SOCKET_IO_SERVER_OPTIONS.pingTimeout,
      maxHttpBufferSize: SOCKET_IO_SERVER_OPTIONS.maxHttpBufferSize,
      perMessageDeflate: SOCKET_IO_SERVER_OPTIONS.perMessageDeflate,
    }) as IoServer;

    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }

    return server;
  }

  async close(server: IoServer): Promise<void> {
    await super.close(server);
    await this.closeRedisClients();
  }

  async closeRedisClients(): Promise<void> {
    const clients = [this.pubClient, this.subClient].filter((c): c is Redis => Boolean(c));
    this.pubClient = undefined;
    this.subClient = undefined;
    this.adapterConstructor = undefined;

    await Promise.allSettled(
      clients.map(async (client) => {
        try {
          await client.quit();
        } catch {
          client.disconnect();
        }
      }),
    );
  }
}
