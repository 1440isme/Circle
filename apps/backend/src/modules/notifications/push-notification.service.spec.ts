jest.mock('web-push', () => ({
  setVapidDetails: jest.fn(),
  sendNotification: jest.fn(),
}));

import { ConfigService } from '@nestjs/config';
import * as webpush from 'web-push';
import { getNotificationText } from '@circle/shared';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { PushNotificationService } from './push-notification.service';

describe('PushNotificationService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders group invitations in the language registered by each device', async () => {
    const devices = [
      { id: 'english-device', token: 'english-token', platform: 'IOS' },
      { id: 'vietnamese-device', token: 'vietnamese-token', platform: 'ANDROID' },
    ];
    const prisma = {
      deviceToken: { findMany: jest.fn().mockResolvedValue(devices) },
    } as unknown as PrismaService;
    const redis = {
      getClient: () => ({ status: 'ready', eval: jest.fn().mockResolvedValue(1) }),
      get: jest.fn(async (key: string) => key.endsWith('english-device') ? 'en' : 'vi'),
    } as unknown as RedisService;
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), { status: 200 }),
    );
    const service = new PushNotificationService(prisma, redis);
    const metadata = { circleName: 'Weekend' };

    await service.sendToUser('recipient', {
      type: 'CIRCLE_INVITE',
      title: 'Fallback title',
      body: 'Fallback content',
      metadata,
    });

    const messages = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(messages).toEqual(devices.map((device, index) => {
      const text = getNotificationText('CIRCLE_INVITE', metadata, index === 0 ? 'en' : 'vi');
      return expect.objectContaining({ to: device.token, title: text?.title, body: text?.content });
    }));
    expect(messages[0].title).not.toBe(messages[1].title);
  });

  it('validates Web Push subscriptions and rejects non-HTTPS or private hosts', () => {
    const valid = JSON.stringify({
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
      keys: { p256dh: 'pub-key', auth: 'auth-secret' },
    });
    expect(PushNotificationService.parseWebPushSubscription(valid)).toEqual({
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
      keys: { p256dh: 'pub-key', auth: 'auth-secret' },
    });

    expect(PushNotificationService.parseWebPushSubscription(JSON.stringify({
      endpoint: 'http://fcm.googleapis.com/fcm/send/abc',
      keys: { p256dh: 'pub', auth: 'auth' },
    }))).toBeNull();

    expect(PushNotificationService.parseWebPushSubscription(JSON.stringify({
      endpoint: 'https://127.0.0.1/push',
      keys: { p256dh: 'pub', auth: 'auth' },
    }))).toBeNull();

    expect(PushNotificationService.parseWebPushSubscription(JSON.stringify({
      endpoint: 'https://169.254.169.254/latest/meta-data',
      keys: { p256dh: 'pub', auth: 'auth' },
    }))).toBeNull();

    expect(PushNotificationService.parseWebPushSubscription(JSON.stringify({
      endpoint: 'https://localhost/push',
      keys: { p256dh: 'pub', auth: 'auth' },
    }))).toBeNull();

    expect(PushNotificationService.parseWebPushSubscription(JSON.stringify({
      endpoint: 'https://172.16.0.1/push',
      keys: { p256dh: 'pub', auth: 'auth' },
    }))).toBeNull();

    expect(PushNotificationService.parseWebPushSubscription(JSON.stringify({
      endpoint: 'https://192.168.1.1/push',
      keys: { p256dh: 'pub', auth: 'auth' },
    }))).toBeNull();

    expect(PushNotificationService.parseWebPushSubscription(JSON.stringify({
      endpoint: 'https://[fe80::1]/push',
      keys: { p256dh: 'pub', auth: 'auth' },
    }))).toBeNull();

    expect(PushNotificationService.parseWebPushSubscription(JSON.stringify({
      endpoint: 'https://8.8.8.8/push',
      keys: { p256dh: 'pub', auth: 'auth' },
    }))).not.toBeNull();

    expect(PushNotificationService.parseWebPushSubscription('not-json')).toBeNull();
  });

  it('skips Web Push when VAPID keys are missing and invalidates malformed stored web tokens', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      deviceToken: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'web-bad', token: '{bad-json', platform: 'WEB' },
        ]),
        updateMany,
      },
    } as unknown as PrismaService;
    const redis = {
      getClient: () => ({ status: 'ready', eval: jest.fn().mockResolvedValue(1) }),
      get: jest.fn().mockResolvedValue('vi'),
    } as unknown as RedisService;

    // 1. Unconfigured VAPID skips cleanly
    const unconfigured = new PushNotificationService(prisma, redis, { get: jest.fn().mockReturnValue('') } as unknown as ConfigService);
    expect(unconfigured.getWebPushPublicKey()).toEqual({ enabled: false, publicKey: null });
    await unconfigured.sendToUser('user-1', { type: 'SYSTEM', title: 'Hi', body: 'Body' });
    expect(updateMany).not.toHaveBeenCalled();

    // 2. Configured VAPID marks malformed stored WEB token as INVALID
    const configured = new PushNotificationService(prisma, redis, {
      get: jest.fn((k: string) => (k === 'VAPID_PUBLIC_KEY' ? 'pub' : k === 'VAPID_PRIVATE_KEY' ? 'priv' : undefined)),
    } as unknown as ConfigService);
    (webpush.setVapidDetails as jest.Mock).mockImplementation(() => undefined);
    await configured.sendToUser('user-1', { type: 'SYSTEM', title: 'Hi', body: 'Body' });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'web-bad' },
      data: { status: 'INVALID' },
    });
  });

  it('dispatches Web Push notifications via VAPID and invalidates 410 Gone subscriptions', async () => {
    const subOk = JSON.stringify({
      endpoint: 'https://fcm.googleapis.com/fcm/send/ok-sub',
      keys: { p256dh: 'key-ok', auth: 'auth-ok' },
    });
    const subGone = JSON.stringify({
      endpoint: 'https://fcm.googleapis.com/fcm/send/gone-sub',
      keys: { p256dh: 'key-gone', auth: 'auth-gone' },
    });
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      deviceToken: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'web-ok', token: subOk, platform: 'WEB' },
          { id: 'web-gone', token: subGone, platform: 'WEB' },
        ]),
        updateMany,
      },
    } as unknown as PrismaService;
    const redis = {
      getClient: () => ({ status: 'ready', eval: jest.fn().mockResolvedValue(1) }),
      get: jest.fn().mockResolvedValue('vi'),
    } as unknown as RedisService;
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'VAPID_PUBLIC_KEY') return 'test-public-key';
        if (key === 'VAPID_PRIVATE_KEY') return 'test-private-key';
        if (key === 'VAPID_SUBJECT') return 'mailto:test@joincircle.live';
        return undefined;
      }),
    } as unknown as ConfigService;

    const setVapidSpy = (webpush.setVapidDetails as jest.Mock).mockImplementation(() => undefined);
    const sendSpy = (webpush.sendNotification as jest.Mock).mockImplementation(async (sub: any) => {
      if (sub.endpoint.includes('gone-sub')) {
        const err: any = new Error('Gone');
        err.statusCode = 410;
        throw err;
      }
      return { statusCode: 201, body: '', headers: {} } as any;
    });

    const service = new PushNotificationService(prisma, redis, config);
    expect(service.getWebPushPublicKey()).toEqual({ enabled: true, publicKey: 'test-public-key' });

    await service.sendToUser('user-1', {
      type: 'CHAT_MESSAGE',
      title: 'Secret sender',
      body: 'Private message content',
      deepLink: '/chat',
      metadata: { circleName: 'Homies', locale: 'vi' },
      notificationId: 'notif-1',
    });

    expect(setVapidSpy).toHaveBeenCalledWith('mailto:test@joincircle.live', 'test-public-key', 'test-private-key');
    expect(sendSpy).toHaveBeenCalledTimes(2);
    const deliveredPayload = JSON.parse(String(sendSpy.mock.calls[0]?.[1]));
    expect(deliveredPayload.title).toBe('CIRCLE');
    expect(deliveredPayload.body).toBe('Bạn có tin nhắn mới trong Homies');
    expect(deliveredPayload.body).not.toContain('Private message content');
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'web-gone' },
      data: { status: 'INVALID' },
    });
  });
});
