import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';
import { ImageKitStorageService } from '../storage/imagekit-storage.service';
import { NotificationEventsService } from '../notifications/notification-events.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PushNotificationService } from '../notifications/push-notification.service';
import { MomentProcessingWorker } from './moment-processing.worker';
import { MomentsService } from './moments.service';

const databaseUrl = process.env.MOMENT_PROCESSING_TEST_DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;

integration('Moment processing with PostgreSQL', () => {
  it('recovers interrupted work, retries only the failed PiP and deduplicates a replayed create and publication', async () => {
    const prisma = new PrismaService({ datasources: { db: { url: databaseUrl! } } });
    const fixture = randomUUID();
    const actor = await prisma.user.create({ data: { email: fixture + '-actor@example.test' } });
    const viewer = await prisma.user.create({ data: { email: fixture + '-viewer@example.test' } });
    const circle = await prisma.circle.create({
      data: {
        name: 'Test Circle', handle: fixture, inviteCode: fixture,
        members: { create: [{ userId: actor.id, role: 'OWNER' }, { userId: viewer.id }] },
      },
    });
    try {
      const draftId = randomUUID();
      const storage = new ImageKitStorageService(new ConfigService({
        IMAGEKIT_CIRCLE_ATTACHMENTS_ENABLED: 'true',
        IMAGEKIT_URL_ENDPOINT: 'https://ik.imagekit.io/local-fixture',
        IMAGEKIT_PRIVATE_KEY: 'private_' + 'fixture',
      }), prisma);
      const providerUpload = jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
        expect(String(url)).toBe('https://upload.imagekit.io/api/v1/files/upload');
        const form = options?.body as FormData;
        return Response.json({
          fileId: providerUpload.mock.calls.length === 1 ? 'main' : 'pip',
          filePath: form.get('folder') + '/' + form.get('fileName'),
        });
      });
      const upload = (momentPart: 'main' | 'pip') => storage.upload(actor.id, {
        folder: 'moments', fileName: momentPart + '.jpg', contentType: 'image/jpeg',
        base64Data: '', squareMoment: true, momentDraftId: draftId, momentPart,
      }, Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 8, 2, 208, 2, 208, 1, 1, 0x11, 0]), 'en');
      let main: string;
      let pip: string;
      try {
        main = (await upload('main')).publicUrl;
        expect((await upload('main')).publicUrl).toBe(main);
        pip = (await upload('pip')).publicUrl;
        expect(providerUpload).toHaveBeenCalledTimes(2);
      } finally {
        providerUpload.mockRestore();
      }
      const sendPush = jest.fn().mockResolvedValue(undefined);
      const events = {
        broadcastMomentNew: jest.fn(),
        sendNotificationToUser: jest.fn(),
      } as unknown as ChatGateway;
      const notifications = new NotificationEventsService(
        prisma, new NotificationsService(prisma, { sendToUser: sendPush } as unknown as PushNotificationService, events),
      );
      let pipAvailable = false;
      const check = jest.fn(async (id: string) => id === 'main' || pipAvailable ? 'READY' : 'FAILED');
      const imageKit = { checkStagedMomentFile: check, signPrivateMedia: (url: string) => url } as unknown as ImageKitStorageService;
      const moments = new MomentsService(prisma, events, notifications, imageKit);
      const request = {
        clientDraftId: draftId, circleIds: [circle.id],
        photoUrl: main + '#pip=' + encodeURIComponent(pip + '#corner=1'),
      };
      const [first, replay] = await Promise.all([moments.create(actor.id, request), moments.create(actor.id, request)]);
      expect(first.id).toBe(replay.id);
      expect(first.processingStatus).toBe('PROCESSING');
      expect(await prisma.moment.count({ where: { authorId: actor.id, clientDraftId: draftId } })).toBe(1);
      expect(await moments.getByCircle(viewer.id, circle.id)).toHaveLength(0);
      expect((await moments.getMyMoments(actor.id))[0]?.processingStatus).toBe('PROCESSING');

      const worker = new MomentProcessingWorker(prisma, imageKit, notifications, events);
      await worker.runOnce();
      expect((await moments.getMyMoments(actor.id))[0]?.processingStatus).toBe('FAILED');
      expect(await moments.getByCircle(viewer.id, circle.id)).toHaveLength(0);
      expect(await prisma.notification.count({ where: { targetId: first.id } })).toBe(0);

      pipAvailable = true;
      await moments.retryProcessing(actor.id, first.id);
      await prisma.momentProcessingFile.updateMany({
        where: { momentId: first.id, part: 'pip' },
        data: { leaseUntil: new Date(0), leaseToken: 'interrupted-worker' },
      });
      const deliver = notifications.notifyMoment.bind(notifications);
      const interruptAfterInboxWrite = jest.spyOn(notifications, 'notifyMoment').mockImplementationOnce(async (...args) => {
        await deliver(...args);
        throw new Error('worker interrupted after saving inbox entry');
      });
      const restarted = new MomentProcessingWorker(prisma, imageKit, notifications, events);
      await expect(restarted.runOnce()).rejects.toThrow('worker interrupted');
      interruptAfterInboxWrite.mockRestore();
      await prisma.moment.update({ where: { id: first.id }, data: { publicationLeaseUntil: new Date(0) } });
      const recovered = new MomentProcessingWorker(prisma, imageKit, notifications, events);
      await recovered.runOnce();
      await recovered.runOnce();

      expect(check.mock.calls.flat()).toEqual(expect.arrayContaining(['main', 'pip', 'pip']));
      expect(check.mock.calls.filter(([id]) => id === 'main')).toHaveLength(1);
      expect(check.mock.calls.filter(([id]) => id === 'pip')).toHaveLength(2);
      expect((await moments.getByCircle(viewer.id, circle.id))[0]?.processingStatus).toBe('READY');
      expect(await prisma.notification.count({ where: { targetId: first.id, userId: viewer.id } })).toBe(1);
      expect(sendPush).toHaveBeenCalledTimes(1);
      expect(events.sendNotificationToUser).toHaveBeenCalledTimes(1);
      expect(events.broadcastMomentNew).toHaveBeenCalledTimes(1);
      expect((await moments.create(actor.id, request)).id).toBe(first.id);
    } finally {
      await prisma.momentProcessingFile.deleteMany({ where: { ownerId: actor.id } });
      await prisma.circle.delete({ where: { id: circle.id } });
      await prisma.user.deleteMany({ where: { id: { in: [actor.id, viewer.id] } } });
      await prisma.$disconnect();
    }
  }, 20000);
});
