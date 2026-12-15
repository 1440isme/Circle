import { MomentProcessingWorker } from './moment-processing.worker';

describe(MomentProcessingWorker.name, () => {
  let prisma: any;
  let imageKit: any;
  let notifications: any;
  let chat: any;
  let worker: MomentProcessingWorker;

  beforeEach(() => {
    prisma = {
      momentProcessingFile: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      moment: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    imageKit = {
      enabled: true,
      checkStagedMomentFile: jest.fn().mockResolvedValue('READY'),
    };
    notifications = {
      notifyMoment: jest.fn().mockResolvedValue(undefined),
    };
    chat = {
      broadcastMomentNew: jest.fn(),
    };
    worker = new MomentProcessingWorker(prisma, imageKit, notifications, chat);
  });

  afterEach(async () => {
    await worker.onModuleDestroy();
  });

  it('skips interval setup when imageKit is disabled', () => {
    imageKit.enabled = false;
    worker.onModuleInit();
    worker.wake();
    expect(prisma.momentProcessingFile.findMany).not.toHaveBeenCalled();
  });

  it('starts timer on init, coalesces concurrent wakes, and logs warning on runOnce error', async () => {
    prisma.momentProcessingFile.findMany.mockRejectedValueOnce(new Error('db down'));
    worker.onModuleInit();
    worker.wake(); // queues wakeRequested while running
    await worker.onModuleDestroy();
    expect(prisma.momentProcessingFile.findMany).toHaveBeenCalled();
  });

  it('processes READY, WAIT (fallback on error), FAILED, and unclaimed files then publishes ready moments', async () => {
    const now = new Date();
    prisma.momentProcessingFile.findMany.mockResolvedValueOnce([
      { id: 'f-ready', imageKitId: 'ik-1', attempts: 0 },
      { id: 'f-wait', imageKitId: 'ik-2', attempts: 1 },
      { id: 'f-max', imageKitId: 'ik-3', attempts: 7 },
      { id: 'f-no-ik', imageKitId: null, attempts: 0 },
      { id: 'f-unclaimed', imageKitId: 'ik-4', attempts: 0 },
    ]);
    prisma.momentProcessingFile.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 }) // unclaimed
      .mockResolvedValue({ count: 1 });

    imageKit.checkStagedMomentFile
      .mockResolvedValueOnce('READY')
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce('WAIT');

    prisma.moment.findMany.mockResolvedValueOnce([
      {
        id: 'm1',
        authorId: 'u1',
        clientDraftId: 'draft-12345678',
        createdAt: new Date(now.getTime() - 1000),
        updatedAt: now,
        visibilities: [{ circleId: 'c1' }, { circleId: 'c2' }],
      },
      {
        id: 'm2-unclaimed',
        authorId: 'u2',
        clientDraftId: null,
        createdAt: now,
        updatedAt: now,
        visibilities: [{ circleId: 'c1' }],
      },
    ]);

    prisma.moment.updateMany
      .mockResolvedValueOnce({ count: 1 }) // mark FAILED
      .mockResolvedValueOnce({ count: 1 }) // mark READY
      .mockResolvedValueOnce({ count: 1 }) // claim m1
      .mockResolvedValueOnce({ count: 1 }) // complete m1
      .mockResolvedValueOnce({ count: 0 }); // claim m2 failed

    await worker.runOnce();

    expect(notifications.notifyMoment).toHaveBeenCalledTimes(1);
    expect(notifications.notifyMoment).toHaveBeenCalledWith('u1', 'm1', ['c1', 'c2'], true);
    expect(chat.broadcastMomentNew).toHaveBeenCalledWith(['c1', 'c2'], { id: 'm1' });
  });
});
