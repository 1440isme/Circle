import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('returns 200 when DB and Redis are up, and 503 when DB or Redis is down', async () => {
    const prisma: any = { $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]) };
    const redis: any = { getClient: () => ({ ping: jest.fn().mockResolvedValue('PONG') }) };
    const ctrl = new HealthController(prisma, redis);

    const resOk: any = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    await ctrl.check(resOk);
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'ok', database: 'up', redis: 'up' }));

    prisma.$queryRaw.mockRejectedValueOnce(new Error('db down'));
    const resFail: any = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    await ctrl.check(resFail);
    expect(resFail.status).toHaveBeenCalledWith(503);
    expect(resFail.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'degraded', database: 'down' }));

    const downRedis: any = { getClient: () => ({ ping: jest.fn().mockRejectedValue(new Error('redis down')) }) };
    const noRedis = new HealthController(prisma, downRedis);
    const resNoRedis: any = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    await noRedis.check(resNoRedis);
    expect(resNoRedis.status).toHaveBeenCalledWith(503);
    expect(resNoRedis.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'degraded', database: 'up', redis: 'down' }),
    );
    expect(noRedis.live()).toEqual({ status: 'ok' });
  });
});
