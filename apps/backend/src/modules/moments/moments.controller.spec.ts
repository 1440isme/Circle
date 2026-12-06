import { MomentsController } from './moments.controller';

describe('MomentsController', () => {
  it('delegates all moments endpoints to MomentsService', async () => {
    const svc: any = {
      create: jest.fn().mockResolvedValue({ id: 'm1' }),
      getMyMoments: jest.fn().mockResolvedValue([]),
      getFeed: jest.fn().mockResolvedValue([]),
      getByCircle: jest.fn().mockResolvedValue([]),
      retryProcessing: jest.fn().mockResolvedValue({ id: 'm1' }),
      react: jest.fn().mockResolvedValue({ ok: true }),
      delete: jest.fn().mockResolvedValue({ deleted: true }),
      replyMoment: jest.fn().mockResolvedValue({ id: 'msg1' }),
    };
    const ctrl = new MomentsController(svc);
    const user: any = { id: 'u1' };

    await ctrl.create(user, {} as any, 'en');
    await ctrl.getMyMoments(user, 'cur', '10', 'c1');
    await ctrl.getFeed(user, 'cur', '10', 'en');
    await ctrl.getByCircle(user, 'c1', 'cur', '10', 'en');
    await ctrl.retryProcessing(user, 'm1');
    await ctrl.react(user, 'm1', { emoji: '🔥' } as any, 'en');
    await ctrl.delete(user, 'm1', 'en');
    await ctrl.reply(user, 'm1', {} as any, 'en');

    expect(svc.getMyMoments).toHaveBeenCalledWith('u1', { cursor: 'cur', limit: 10, circleId: 'c1' });
    expect(svc.replyMoment).toHaveBeenCalled();
  });
});
