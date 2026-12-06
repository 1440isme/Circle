const mockClient: any = {
  on: jest.fn(),
  connect: jest.fn().mockResolvedValue(undefined),
  quit: jest.fn().mockResolvedValue('OK'),
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  incr: jest.fn(),
  expire: jest.fn(),
};

jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockClient));

import { RedisService } from './redis.service';

describe('RedisService', () => {
  const makeConfig = (values: Record<string, any>) => ({
    get: jest.fn((key: string, def?: any) => (key in values ? values[key] : def)),
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockClient.connect.mockResolvedValue(undefined);
  });

  it('validates REDIS_URL protocol and initializes with host/port or URL', async () => {
    const badSvc = new RedisService(makeConfig({ REDIS_URL: 'http://bad' }) as any);
    expect(() => badSvc.onModuleInit()).toThrow('REDIS_URL must use redis:// or rediss://');

    const urlSvc = new RedisService(makeConfig({ REDIS_URL: 'redis://127.0.0.1:6379' }) as any);
    urlSvc.onModuleInit();
    expect(urlSvc.getClient()).toBe(mockClient);
    await urlSvc.onModuleDestroy();
    expect(mockClient.quit).toHaveBeenCalled();
  });

  it('executes get, set, del, incr, expire and gracefully handles errors', async () => {
    const svc = new RedisService(makeConfig({}) as any);
    svc.onModuleInit();

    mockClient.get.mockResolvedValueOnce('v1');
    expect(await svc.get('k1')).toBe('v1');
    mockClient.get.mockRejectedValueOnce(new Error('fail'));
    expect(await svc.get('k1')).toBeNull();

    await svc.set('k1', 'v1', 60);
    await svc.set('k2', 'v2');
    mockClient.set.mockRejectedValueOnce(new Error('fail'));
    await svc.set('k3', 'v3');

    await svc.del('k1');
    mockClient.del.mockRejectedValueOnce(new Error('fail'));
    await svc.del('k1');

    mockClient.incr.mockResolvedValueOnce(5);
    expect(await svc.incr('cnt')).toBe(5);
    mockClient.incr.mockRejectedValueOnce(new Error('fail'));
    expect(await svc.incr('cnt')).toBe(0);

    await svc.expire('cnt', 30);
    mockClient.expire.mockRejectedValueOnce(new Error('fail'));
    await svc.expire('cnt', 30);
  });
});
