import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { RedisIoAdapter, SOCKET_IO_SERVER_OPTIONS } from './redis-io.adapter';

jest.mock('@socket.io/redis-adapter', () => ({
  createAdapter: jest.fn(() => jest.fn()),
}));

jest.mock('ioredis');

describe('RedisIoAdapter', () => {
  const prevRedisUrl = process.env.REDIS_URL;

  const makeAppContext = (configuredRedisUrl?: string): INestApplicationContext =>
    ({
      get: jest.fn(() => ({
        get: jest.fn((key: string) => (key === 'REDIS_URL' ? configuredRedisUrl : undefined)),
      })),
      getHttpServer: jest.fn(() => ({})),
    }) as unknown as INestApplicationContext;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.REDIS_URL;
  });

  afterAll(() => {
    if (prevRedisUrl === undefined) {
      delete process.env.REDIS_URL;
    } else {
      process.env.REDIS_URL = prevRedisUrl;
    }
  });

  it('falls back safely to in-memory adapter when REDIS_URL is absent', async () => {
    const adapter = new RedisIoAdapter(makeAppContext(undefined));
    await expect(adapter.connectToRedis()).resolves.toBe(false);

    const mockServer = { adapter: jest.fn() };
    const superSpy = jest
      .spyOn(IoAdapter.prototype, 'createIOServer')
      .mockReturnValue(mockServer as any);

    try {
      const server = adapter.createIOServer(4000, { path: '/socket.io' } as any);
      expect(server).toBe(mockServer);
      expect(superSpy).toHaveBeenCalledWith(
        4000,
        expect.objectContaining({
          path: '/socket.io',
          ...SOCKET_IO_SERVER_OPTIONS,
        }),
      );
      expect(mockServer.adapter).not.toHaveBeenCalled();
    } finally {
      superSpy.mockRestore();
    }
  });

  it('connects pub/sub Redis clients and attaches redis-adapter when REDIS_URL is configured', async () => {
    const subClient = {
      on: jest.fn(),
      connect: jest.fn().mockResolvedValue(undefined),
      quit: jest.fn().mockResolvedValue('OK'),
      disconnect: jest.fn(),
    };
    const pubClient = {
      on: jest.fn(),
      connect: jest.fn().mockResolvedValue(undefined),
      duplicate: jest.fn(() => subClient),
      quit: jest.fn().mockResolvedValue('OK'),
      disconnect: jest.fn(),
    };
    (Redis as unknown as jest.Mock).mockImplementation(() => pubClient);

    const adapter = new RedisIoAdapter(makeAppContext('redis://localhost:6379'));
    await expect(adapter.connectToRedis()).resolves.toBe(true);
    expect(createAdapter).toHaveBeenCalledWith(pubClient, subClient);

    const mockServer = { adapter: jest.fn() };
    const superSpy = jest
      .spyOn(IoAdapter.prototype, 'createIOServer')
      .mockReturnValue(mockServer as any);

    try {
      adapter.createIOServer(4000);
      expect(superSpy).toHaveBeenCalledWith(
        4000,
        expect.objectContaining({
          pingInterval: 25_000,
          pingTimeout: 20_000,
          maxHttpBufferSize: 1e6,
          perMessageDeflate: false,
        }),
      );
      expect(mockServer.adapter).toHaveBeenCalledTimes(1);
    } finally {
      superSpy.mockRestore();
    }

    await adapter.closeRedisClients();
    expect(pubClient.quit).toHaveBeenCalled();
    expect(subClient.quit).toHaveBeenCalled();
  });

  it('falls back gracefully and disconnects clients if Redis connection fails', async () => {
    const subClient = {
      on: jest.fn(),
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn(),
    };
    const pubClient = {
      on: jest.fn(),
      connect: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
      duplicate: jest.fn(() => subClient),
      disconnect: jest.fn(),
    };
    (Redis as unknown as jest.Mock).mockImplementation(() => pubClient);

    const adapter = new RedisIoAdapter(makeAppContext('redis://localhost:6379'));
    await expect(adapter.connectToRedis()).resolves.toBe(false);
    expect(pubClient.disconnect).toHaveBeenCalled();
    expect(subClient.disconnect).toHaveBeenCalled();
  });
});
