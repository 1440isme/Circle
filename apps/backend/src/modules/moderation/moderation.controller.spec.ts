import { AdminModerationController, ReportsController } from './moderation.controller';

describe('Moderation Controllers', () => {
  it('delegates ReportsController and AdminModerationController calls', async () => {
    const svc: any = {
      preview: jest.fn().mockResolvedValue({ fingerprint: 'f' }),
      list: jest.fn().mockResolvedValue({ items: [] }),
      report: jest.fn().mockResolvedValue({ id: 'c1' }),
      withdrawReport: jest.fn().mockResolvedValue({ id: 'c1' }),
      supplement: jest.fn().mockResolvedValue({ id: 'c1' }),
      details: jest.fn().mockResolvedValue({ id: 'c1' }),
      decide: jest.fn().mockResolvedValue({ status: 'REVIEWING' }),
    };

    const reports = new ReportsController(svc);
    expect(await reports.preview('u1', {})).toEqual({ data: { fingerprint: 'f' } });
    expect(await reports.list('u1', {})).toEqual({ data: { items: [] } });
    expect(await reports.report('u1', { kind: 'CIRCLE', circleId: 'c1', targetId: 'c1', reason: 'SPAM', context: [] })).toEqual({ data: { id: 'c1' } });
    expect(await reports.withdraw('u1', 'c1')).toEqual({ data: { id: 'c1' } });
    expect(await reports.supplement('u1', 'c1', { note: 'extra' })).toEqual({ data: { id: 'c1' } });

    const admin = new AdminModerationController(svc);
    await admin.list({});
    await admin.details('c1', 'a1');
    await admin.decide('c1', 'a1', { action: 'CLAIM', reason: '' });
    expect(svc.decide).toHaveBeenCalledWith('c1', 'a1', { action: 'CLAIM', reason: '' });
  });
});
