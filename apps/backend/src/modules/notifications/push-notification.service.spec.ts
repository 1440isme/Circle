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
      { id: 'english-device', token: 'english-token' },
      { id: 'vietnamese-device', token: 'vietnamese-token' },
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
});
