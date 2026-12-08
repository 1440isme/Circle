import { AdminController } from './admin.controller';

describe('AdminController', () => {
  it('delegates all admin routes to AdminService and RedisService', async () => {
    const admin: any = {
      metrics: jest.fn().mockResolvedValue({ users: 1 }),
      growth: jest.fn().mockResolvedValue({ series: [] }),
      campaigns: jest.fn().mockResolvedValue([]),
      createCampaign: jest.fn().mockResolvedValue({ id: 'g1' }),
      changeCampaignStatus: jest.fn().mockResolvedValue({ id: 'g1', isActive: false }),
      users: jest.fn().mockResolvedValue({ items: [] }),
      createUser: jest.fn().mockResolvedValue({ id: 'u1' }),
      userDetails: jest.fn().mockResolvedValue({ profile: {} }),
      changeAccountStatus: jest.fn().mockResolvedValue({ suspended: true }),
      changeUserRole: jest.fn().mockResolvedValue({ globalRole: 'ADMIN' }),
      warnUser: jest.fn().mockResolvedValue({ warned: true }),
      revokeUserSessions: jest.fn().mockResolvedValue({ revoked: true }),
      auditLogs: jest.fn().mockResolvedValue({ items: [] }),
      circleDetails: jest.fn().mockResolvedValue({ id: 'c1' }),
      changeCircleStatus: jest.fn().mockResolvedValue({ archived: true }),
      circles: jest.fn().mockResolvedValue({ items: [] }),
    };
    const del = jest.fn().mockResolvedValue(1);
    const srem = jest.fn().mockResolvedValue(1);
    const redis: any = { getClient: () => ({ del, srem }) };
    const ctrl = new AdminController(admin, redis);

    expect(ctrl.session('a@b.com', 'a1')).toEqual({ email: 'a@b.com', id: 'a1' });
    await ctrl.logout('sess1', 'a1');
    expect(del).toHaveBeenCalledWith('admin:session:sess1');
    expect(srem).toHaveBeenCalledWith('admin:sessions:a1', 'sess1');

    await ctrl.metrics();
    await ctrl.growth({});
    await ctrl.campaigns();
    await ctrl.createCampaign({ label: 'Spring' });
    await ctrl.changeCampaignStatus('g1', { isActive: false });
    await ctrl.users({});
    await ctrl.createUser('a1', { email: 'u@b.com', displayName: 'U', password: 'Password123!', globalRole: 'USER', isActivated: true });
    await ctrl.userDetails('u1');
    await ctrl.changeAccountStatus('a1', 'u1', { suspended: true, reason: 'policy' });
    await ctrl.changeUserRole('a1', 'u1', { role: 'ADMIN', reason: 'promote' });
    await ctrl.warnUser('a1', 'u1', { reason: 'warn' });
    await ctrl.revokeUserSessions('a1', 'u1', { reason: 'sec' });
    await ctrl.auditLogs({});
    await ctrl.circleDetails('c1');
    await ctrl.changeCircleStatus('a1', 'c1', { archived: true, reason: 'spam' });
    await ctrl.circles({});

    expect(admin.metrics).toHaveBeenCalled();
    expect(admin.circles).toHaveBeenCalled();
  });
});
