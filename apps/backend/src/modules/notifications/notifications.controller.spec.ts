import { DevicesController, NotificationsController } from './notifications.controller';

describe('Notifications & Devices Controllers', () => {
  it('delegates all notification and device endpoints to NotificationsService', async () => {
    const svc: any = {
      getNotifications: jest.fn().mockResolvedValue({ data: [], nextCursor: null, hasMore: false }),
      getCircleSettings: jest.fn().mockResolvedValue({ muted: false }),
      updateCircleSettings: jest.fn().mockResolvedValue({ muted: true }),
      getUnreadCount: jest.fn().mockResolvedValue({ count: 3 }),
      markAsRead: jest.fn().mockResolvedValue({ id: 'n1' }),
      markAllAsRead: jest.fn().mockResolvedValue({ count: 3 }),
      deleteNotification: jest.fn().mockResolvedValue({ deleted: true }),
      getWebPushKey: jest.fn().mockReturnValue({ enabled: true, publicKey: 'pub-key' }),
      registerDeviceToken: jest.fn().mockResolvedValue({ id: 'dt1' }),
      revokeDeviceToken: jest.fn().mockResolvedValue({ revoked: true }),
    };
    const user: any = { id: 'u1' };

    const notifCtrl = new NotificationsController(svc);
    expect((await notifCtrl.getNotifications(user, {} as any)).success).toBe(true);
    expect((await notifCtrl.getCircleSettings(user, 'c1')).success).toBe(true);
    expect((await notifCtrl.updateCircleSettings(user, 'c1', {} as any)).success).toBe(true);
    expect((await notifCtrl.getUnreadCount(user)).data).toEqual({ count: 3 });
    expect((await notifCtrl.markAsRead(user, 'n1')).success).toBe(true);
    expect((await notifCtrl.markAllAsRead(user)).success).toBe(true);
    expect((await notifCtrl.deleteNotification(user, 'n1')).success).toBe(true);

    const devCtrl = new DevicesController(svc);
    expect(devCtrl.getWebPushKey()).toEqual({ success: true, data: { enabled: true, publicKey: 'pub-key' } });
    expect((await devCtrl.registerPushToken(user, {} as any, 'en')).success).toBe(true);
    expect((await devCtrl.revokePushToken(user, { deviceId: 'd1' } as any)).success).toBe(true);
  });
});
