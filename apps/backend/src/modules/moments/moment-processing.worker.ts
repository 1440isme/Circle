import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';
import { NotificationEventsService } from '../notifications/notification-events.service';
import { ImageKitStorageService } from '../storage/imagekit-storage.service';

const CHECK_INTERVAL_MS = 2000;
const LEASE_MS = 30000;
const MAX_ATTEMPTS = 8;

@Injectable()
export class MomentProcessingWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MomentProcessingWorker.name);
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;
  private wakeRequested = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly imageKit: ImageKitStorageService,
    private readonly notifications: NotificationEventsService,
    private readonly chat: ChatGateway,
  ) {}

  onModuleInit() {
    if (!this.imageKit.enabled) return;
    this.timer = setInterval(() => this.wake(), CHECK_INTERVAL_MS);
    this.timer.unref();
    this.wake();
  }

  wake() {
    if (!this.timer) return;
    if (this.running) {
      this.wakeRequested = true;
      return;
    }
    this.wakeRequested = false;
    this.running = this.runOnce().catch(() => {
      this.logger.warn('Moment processing tick failed; pending work remains in PostgreSQL');
    }).finally(() => {
      this.running = undefined;
      if (this.wakeRequested) this.wake();
    });
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    this.timer = undefined;
    await this.running;
  }

  async runOnce() {
    const now = new Date();
    const due = {
      status: 'PENDING' as const,
      nextAttemptAt: { lte: now },
      OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
      moment: { processingStatus: 'PROCESSING' as const, deletedAt: null },
    };
    const files = await this.prisma.momentProcessingFile.findMany({
      where: due, orderBy: { nextAttemptAt: 'asc' }, take: 8,
    });
    await Promise.all(files.map(async (file) => {
      const token = randomUUID();
      const claimed = await this.prisma.momentProcessingFile.updateMany({
        where: { ...due, id: file.id },
        data: { leaseToken: token, leaseUntil: new Date(now.getTime() + LEASE_MS) },
      });
      if (!claimed.count) return;
      const result = file.imageKitId
        ? await this.imageKit.checkStagedMomentFile(file.imageKitId).catch(() => 'WAIT' as const)
        : 'FAILED';
      const attempts = file.attempts + 1;
      await this.prisma.momentProcessingFile.updateMany({
        where: { id: file.id, leaseToken: token },
        data: {
          status: result === 'READY' ? 'READY' : result === 'FAILED' || attempts >= MAX_ATTEMPTS ? 'FAILED' : 'PENDING',
          attempts,
          nextAttemptAt: new Date(Date.now() + Math.min(30000, 2000 * 2 ** (attempts - 1))),
          leaseUntil: null,
          leaseToken: null,
        },
      });
    }));

    await this.prisma.moment.updateMany({
      where: {
        processingStatus: 'PROCESSING', deletedAt: null,
        processingFiles: { some: { status: 'FAILED' }, none: { status: 'PENDING' } },
      },
      data: { processingStatus: 'FAILED' },
    });
    await this.prisma.moment.updateMany({
      where: {
        processingStatus: 'PROCESSING', deletedAt: null,
        processingFiles: { some: { part: 'main' }, every: { status: 'READY' } },
      },
      data: { processingStatus: 'READY', publicationPending: true },
    });
    await this.publishReady();
  }

  private async publishReady() {
    const now = new Date();
    const due = {
      processingStatus: 'READY' as const, publicationPending: true, deletedAt: null,
      OR: [{ publicationLeaseUntil: null }, { publicationLeaseUntil: { lte: now } }],
    };
    const moments = await this.prisma.moment.findMany({
      where: due, include: { visibilities: { select: { circleId: true } } }, take: 8,
    });
    for (const moment of moments) {
      const lease = new Date(Date.now() + 60000);
      const claimed = await this.prisma.moment.updateMany({
        where: { ...due, id: moment.id }, data: { publicationLeaseUntil: lease },
      });
      if (!claimed.count) continue;
      const circleIds = moment.visibilities.map(({ circleId }) => circleId);
      const publishStartedAt = performance.now();
      await this.notifications.notifyMoment(moment.authorId, moment.id, circleIds, true);
      const completed = await this.prisma.moment.updateMany({
        where: { id: moment.id, publicationLeaseUntil: lease, deletedAt: null },
        data: { publicationPending: false, publicationLeaseUntil: null },
      });
      if (completed.count) {
        this.chat.broadcastMomentNew(circleIds, { id: moment.id });
        this.logger.debug({
          event: 'moment_publication_timing',
          draft: moment.clientDraftId?.slice(0, 8),
          readyObservedMs: Math.max(0, moment.updatedAt.getTime() - moment.createdAt.getTime()),
          notificationAndBroadcastMs: Math.round(performance.now() - publishStartedAt),
        });
      }
    }
  }
}
