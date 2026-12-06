import { AdminSupportController, SupportController } from './support.controller';

describe('Support Controllers', () => {
  it('delegates SupportController and AdminSupportController calls', async () => {
    const svc: any = {
      list: jest.fn().mockResolvedValue({ items: [] }),
      details: jest.fn().mockResolvedValue({ id: 's1' }),
      create: jest.fn().mockResolvedValue({ id: 's1' }),
      reply: jest.fn().mockResolvedValue({ status: 'OPEN' }),
      changeCase: jest.fn().mockResolvedValue({ status: 'OPEN' }),
    };

    const userCtrl = new SupportController(svc);
    expect(await userCtrl.list('u1', {})).toEqual({ data: { items: [] } });
    expect(await userCtrl.details('u1', 's1', {})).toEqual({ data: { id: 's1' } });
    expect(await userCtrl.create('u1', { kind: 'HELP', subject: 'Hi', body: 'Help' })).toEqual({ data: { id: 's1' } });
    expect(await userCtrl.reply('u1', 's1', { body: 'more' })).toEqual({ data: { status: 'OPEN' } });

    const adminCtrl = new AdminSupportController(svc);
    await adminCtrl.list({});
    await adminCtrl.details('s1', {});
    await adminCtrl.changeCase('a1', 's1', { action: 'CLAIM', reason: '' });
    await adminCtrl.reply('a1', 's1', { body: 'resolved', resolve: true });
    expect(svc.reply).toHaveBeenCalledWith('s1', 'a1', 'resolved', true, true);
  });
});
