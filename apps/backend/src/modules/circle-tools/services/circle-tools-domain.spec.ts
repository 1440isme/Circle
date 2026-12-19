import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MemberRole, MemberStatus } from '@prisma/client';
import { CircleToolsSupportService } from './circle-tools-support.service';
import { LiveLocationService } from './live-location.service';
import { PlanningSheetService } from './planning-sheet.service';
import { LiveWheelService } from './live-wheel.service';
import { DecisionWheelService } from './decision-wheel.service';
import { CalendarEventService } from './calendar-event.service';
import { SharedAlbumService } from './shared-album.service';

const makeMember = (overrides: Record<string, any> = {}) => ({
  id: 'member-1',
  circleId: 'circle-1',
  userId: 'user-1',
  role: MemberRole.ADMIN,
  status: MemberStatus.ACTIVE,
  nickname: 'Tester',
  user: {
    id: 'user-1',
    email: 'tester@example.com',
    profile: { displayName: 'Tester One', avatarUrl: null },
  },
  ...overrides,
});

describe('CircleTools domain services', () => {
  describe('CircleToolsSupportService', () => {
    it('evaluates canEditLiveWheel for host, admin, and locked/unlocked members', () => {
      const prisma = { circleMember: { findUnique: jest.fn() } } as any;
      const support = new CircleToolsSupportService(prisma);

      expect(support.canEditLiveWheel('circle-1', 'user-1', MemberRole.MEMBER)).toBe(true);

      support.activeLiveWheelSessions.set('circle-1', {
        id: 'lw-1',
        circleId: 'circle-1',
        wheelId: 'w-1',
        wheelTitle: 'Lunch',
        creatorId: 'host-1',
        allowMembersToEdit: false,
        options: [],
        participants: [],
        spunBy: { userId: 'host-1', displayName: 'Host' },
        startedAt: Date.now(),
        winningIndex: -1,
        durationMs: 3000,
      });

      expect(support.canEditLiveWheel('circle-1', 'host-1', MemberRole.MEMBER)).toBe(true);
      expect(support.canEditLiveWheel('circle-1', 'admin-1', MemberRole.ADMIN)).toBe(true);
      expect(support.canEditLiveWheel('circle-1', 'user-2', MemberRole.MEMBER)).toBe(false);

      support.activeLiveWheelSessions.get('circle-1')!.allowMembersToEdit = true;
      expect(support.canEditLiveWheel('circle-1', 'user-2', MemberRole.MEMBER)).toBe(true);
    });

    it('formats collabActorName across displayName, nickname, email, and fallback', () => {
      const support = new CircleToolsSupportService({} as any);
      expect(support.collabActorName(makeMember({ nickname: 'Nick' }))).toBe('Tester One');
      expect(support.collabActorName(makeMember({ nickname: 'Nick', user: { profile: {} } }))).toBe('Nick');
      expect(
        support.collabActorName(makeMember({ nickname: null, user: { email: 'alice@example.com', profile: {} } })),
      ).toBe('alice');
      expect(support.collabActorName(makeMember({ nickname: null, user: null }))).toBe('Thành viên');
    });
  });

  describe('LiveLocationService', () => {
    const makeDeps = () => {
      const prisma = {
        circleMember: { findUnique: jest.fn().mockResolvedValue(makeMember()) },
        liveLocationShare: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          findMany: jest.fn().mockResolvedValue([]),
        },
        circleMeetingPoint: {
          findUnique: jest.fn().mockResolvedValue(null),
          upsert: jest.fn().mockImplementation(async ({ create }) => ({ id: 'mp-1', ...create })),
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      } as any;
      const chatGateway = {
        broadcastMeetingPointUpdated: jest.fn(),
        broadcastLiveLocationUpdated: jest.fn(),
        broadcastLiveLocationStopped: jest.fn(),
      } as any;
      const redis = { get: jest.fn(), set: jest.fn(), del: jest.fn() } as any;
      const support = new CircleToolsSupportService(prisma);
      const service = new LiveLocationService(prisma, support, chatGateway, redis);
      return { prisma, chatGateway, redis, service };
    };

    it('merges Redis cached coordinates and falls back on malformed JSON', async () => {
      const { prisma, redis, service } = makeDeps();
      const now = new Date();
      prisma.liveLocationShare.findMany.mockResolvedValue([
        { id: 's-1', memberId: 'm-1', latitude: 10.0, longitude: 106.0, updatedAt: now },
        { id: 's-2', memberId: 'm-2', latitude: 11.0, longitude: 107.0, updatedAt: now },
        { id: 's-3', memberId: 'm-3', latitude: 12.0, longitude: 108.0, updatedAt: now },
      ]);
      redis.get
        .mockResolvedValueOnce(JSON.stringify({ latitude: 10.5, longitude: 106.5, updatedAt: now.toISOString() }))
        .mockResolvedValueOnce('{broken-json')
        .mockResolvedValueOnce(null);

      const shares = await service.getActiveLiveLocations('circle-1', 'user-1');
      expect(shares[0]!.latitude).toBe(10.5);
      expect(shares[0]!.longitude).toBe(106.5);
      expect(shares[1]!.latitude).toBe(11.0);
      expect(shares[2]!.latitude).toBe(12.0);
    });

    it('gets, sets, and deletes circle meeting points with gateway broadcasts', async () => {
      const { prisma, chatGateway, service } = makeDeps();
      prisma.circleMeetingPoint.findUnique.mockResolvedValueOnce({ id: 'mp-1', title: 'Gate A' });

      const current = await service.getMeetingPoint('circle-1', 'user-1');
      expect(current).toEqual({ id: 'mp-1', title: 'Gate A' });

      const saved = await service.setMeetingPoint('circle-1', 'user-1', {
        title: '  Coffee House  ',
        latitude: 10.77,
        longitude: 106.69,
        address: '  District 1  ',
      });
      expect(saved.title).toBe('Coffee House');
      expect(saved.address).toBe('District 1');
      expect(chatGateway.broadcastMeetingPointUpdated).toHaveBeenCalledWith('circle-1', saved);

      const deleted = await service.deleteMeetingPoint('circle-1', 'user-1');
      expect(deleted).toEqual({ success: true });
      expect(chatGateway.broadcastMeetingPointUpdated).toHaveBeenLastCalledWith('circle-1', null);
    });
  });

  describe('PlanningSheetService', () => {
    const makeDeps = () => {
      const fullSheet = {
        id: 'sheet-1',
        circleId: 'circle-1',
        createdById: 'member-1',
        title: 'Trip Plan',
        templateType: 'travel',
        columns: [{ id: 'col-1', columnIndex: 0, columnTitle: 'Item', columnType: 'text' }],
        rows: [{ id: 'row-1', rowIndex: 0, cells: [{ id: 'cell-1', columnId: 'col-1', cellValue: 'Tent' }] }],
        createdBy: { user: { id: 'user-1' } },
      };
      const tx = {
        planningSheet: { update: jest.fn().mockResolvedValue(fullSheet) },
        sheetColumn: { create: jest.fn().mockResolvedValue({ id: 'col-2' }) },
        sheetCell: { create: jest.fn().mockResolvedValue({ id: 'cell-2' }) },
        collabActivityLog: { create: jest.fn().mockResolvedValue({ id: 'log-1' }) },
        message: {
          create: jest.fn().mockResolvedValue({ id: 'msg-1', content: '[PLANNING_SHEET]:{}' }),
        },
      };
      const prisma = {
        circleMember: {
          findUnique: jest.fn().mockResolvedValue(makeMember()),
          count: jest.fn().mockResolvedValue(3),
        },
        planningSheet: {
          findFirst: jest.fn().mockResolvedValue(fullSheet),
          findUnique: jest.fn().mockResolvedValue(fullSheet),
        },
        channel: {
          findFirst: jest.fn().mockResolvedValue({ id: 'ch-1', name: 'general' }),
        },
        $transaction: jest.fn().mockImplementation(async (fn) => fn(tx)),
      } as any;
      const chatGateway = {
        broadcastSheetStructureUpdated: jest.fn(),
        broadcastSheetDeleted: jest.fn(),
        broadcastNewMessage: jest.fn(),
      } as any;
      const support = new CircleToolsSupportService(prisma);
      const service = new PlanningSheetService(prisma, support, chatGateway);
      return { prisma, tx, chatGateway, service };
    };

    it('updates planning sheet title, records rename activity, and throws NotFound when missing', async () => {
      const { prisma, tx, chatGateway, service } = makeDeps();
      const updated = await service.updatePlanningSheet('circle-1', 'sheet-1', 'user-1', {
        title: 'Updated Trip',
        metadata: { currency: 'VND' },
      });
      expect(updated.id).toBe('sheet-1');
      expect(tx.collabActivityLog.create).toHaveBeenCalled();
      expect(chatGateway.broadcastSheetStructureUpdated).toHaveBeenCalled();

      prisma.planningSheet.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.updatePlanningSheet('circle-1', 'missing', 'user-1', { title: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('adds a sheet column and creates empty cells for existing rows', async () => {
      const { tx, chatGateway, service } = makeDeps();
      await service.addSheetColumn('circle-1', 'sheet-1', 'user-1', {
        columnTitle: 'Notes',
        columnType: 'text',
      });
      expect(tx.sheetColumn.create).toHaveBeenCalled();
      expect(tx.sheetCell.create).toHaveBeenCalledWith({
        data: { rowId: 'row-1', columnId: 'col-2', cellValue: '' },
      });
      expect(chatGateway.broadcastSheetStructureUpdated).toHaveBeenCalled();
    });

    it('shares planning sheet to explicit or fallback channel and throws when no channel exists', async () => {
      const { prisma, chatGateway, service } = makeDeps();
      const res = await service.sharePlanningSheet('circle-1', 'sheet-1', 'user-1', 'ch-1');
      expect(res.success).toBe(true);
      expect(res.channelId).toBe('ch-1');
      expect(chatGateway.broadcastNewMessage).toHaveBeenCalled();

      prisma.channel.findFirst.mockResolvedValue(null);
      await expect(service.sharePlanningSheet('circle-1', 'sheet-1', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('deletes a sheet column, adds a sheet row, and deletes a planning sheet', async () => {
      const { prisma, tx, chatGateway, service } = makeDeps();
      (prisma as any).sheetColumn = {
        findFirst: jest.fn().mockResolvedValue({ id: 'col-1', sheetId: 'sheet-1', columnIndex: 0 }),
      };
      (tx as any).sheetColumn.delete = jest.fn().mockResolvedValue({});
      (tx as any).sheetColumn.findMany = jest.fn().mockResolvedValue([{ id: 'col-2', columnIndex: 1 }]);
      (tx as any).sheetColumn.update = jest.fn().mockResolvedValue({});
      (tx as any).sheetCell.deleteMany = jest.fn().mockResolvedValue({ count: 1 });
      (tx as any).sheetRow = { create: jest.fn().mockResolvedValue({ id: 'row-2' }) };
      (prisma as any).planningSheet.delete = jest.fn().mockResolvedValue({});

      await service.deleteSheetColumn('circle-1', 'sheet-1', 'col-1', 'user-1');
      expect((tx as any).sheetColumn.update).toHaveBeenCalledWith({
        where: { id: 'col-2' },
        data: { columnIndex: 0 },
      });

      await service.addSheetRow('circle-1', 'sheet-1', 'user-1', {});
      expect((tx as any).sheetRow.create).toHaveBeenCalled();
      expect(tx.sheetCell.create).toHaveBeenCalled();

      const del = await service.deletePlanningSheet('circle-1', 'sheet-1', 'user-1');
      expect(del).toEqual({ success: true });
      expect(chatGateway.broadcastSheetDeleted).toHaveBeenCalled();

      (prisma as any).sheetRow = { findFirst: jest.fn().mockResolvedValue({ id: 'row-1', sheetId: 'sheet-1', rowIndex: 0 }) };
      (tx as any).sheetCell.deleteMany = jest.fn().mockResolvedValue({ count: 1 });
      (tx as any).sheetRow.delete = jest.fn().mockResolvedValue({});
      (tx as any).sheetRow.findMany = jest.fn().mockResolvedValue([{ id: 'row-2', rowIndex: 1 }]);
      (tx as any).sheetRow.update = jest.fn().mockResolvedValue({});
      await service.deleteSheetRow('circle-1', 'sheet-1', 'row-1', 'user-1');
      expect((tx as any).sheetRow.update).toHaveBeenCalledWith({ where: { id: 'row-2' }, data: { rowIndex: 0 } });

      (prisma as any).sheetRow.findFirst.mockResolvedValueOnce(null);
      await expect(service.deleteSheetRow('circle-1', 'sheet-1', 'missing', 'user-1')).rejects.toThrow(NotFoundException);

      // getPlanningSheets + updateSheetColumn
      (prisma as any).planningSheet.findMany = jest.fn().mockResolvedValue([{ id: 'sheet-1', title: 'Trip Plan' }]);
      const list = await service.getPlanningSheets('circle-1', 'user-1');
      expect(list).toHaveLength(1);

      (prisma as any).sheetColumn.findFirst = jest.fn().mockResolvedValue({ id: 'col-1', sheetId: 'sheet-1' });
      (prisma as any).sheetColumn.update = jest.fn().mockResolvedValue({});
      await service.updateSheetColumn('circle-1', 'sheet-1', 'col-1', 'user-1', { columnTitle: 'Budget' });
    });
  });

  describe('LiveWheelService', () => {
    const makeSession = () => ({
      id: 'lw-1',
      circleId: 'circle-1',
      channelId: 'ch-1',
      messageId: 'msg-1',
      wheelId: 'w-1',
      wheelTitle: 'Food',
      creatorId: 'user-1',
      allowMembersToEdit: false,
      stageStatus: 'idle' as const,
      options: [{ optionLabel: 'Pho', color: '#fff' }],
      wheels: [
        {
          wheelId: 'w-1',
          wheelTitle: 'Food',
          options: [
            { optionLabel: 'Pho', color: '#fff' },
            { optionLabel: 'Bun', color: '#eee' },
          ],
          winningOption: { optionLabel: 'Pho', color: '#fff' },
          winningIndex: 0,
        },
      ],
      participants: [{ userId: 'user-1', displayName: 'Host', avatarUrl: null, joinedAt: new Date().toISOString() }],
      spunBy: { userId: 'user-1', displayName: 'Host', avatarUrl: null },
      startedAt: Date.now(),
      winningIndex: -1,
      durationMs: 3000,
    });

    const makeDeps = () => {
      const prisma = {
        circleMember: {
          findUnique: jest.fn().mockResolvedValue(makeMember()),
          findFirst: jest.fn().mockResolvedValue(makeMember({ userId: 'user-2', nickname: 'NewHost' })),
        },
        message: {
          update: jest.fn().mockResolvedValue({}),
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([]),
        },
        wheelOption: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
        decisionWheel: { findMany: jest.fn().mockResolvedValue([]) },
      } as any;
      const chatGateway = {
        broadcastLiveWheelParticipants: jest.fn(),
        broadcastLiveWheelUpdated: jest.fn(),
      } as any;
      const support = new CircleToolsSupportService(prisma);
      const decisionWheelService = {
        deleteOptionByLabel: jest.fn().mockResolvedValue({}),
        ensureFourWheels: jest.fn().mockResolvedValue([
          {
            id: 'w-1',
            title: 'Lunch',
            options: [
              { optionLabel: 'Pho', color: '#fff' },
              { optionLabel: 'Bun', color: '#eee' },
            ],
          },
        ]),
      } as any;
      const service = new LiveWheelService(prisma, support, decisionWheelService, chatGateway);
      return { prisma, support, chatGateway, decisionWheelService, service };
    };

    it('joins and leaves live wheel stage and updates message card', async () => {
      const { prisma, support, chatGateway, service } = makeDeps();
      support.activeLiveWheelSessions.set('circle-1', makeSession());
      prisma.circleMember.findUnique.mockResolvedValueOnce(makeMember({ userId: 'user-2', nickname: 'Guest' }));

      const joined = await service.joinLiveWheel('circle-1', 'user-2');
      expect(joined).toBeTruthy();
      expect(joined!.participants!.some((p: { userId: string }) => p.userId === 'user-2')).toBe(true);
      expect(chatGateway.broadcastLiveWheelParticipants).toHaveBeenCalled();

      await service.leaveLiveWheelStage('circle-1', 'user-2');
      expect(
        support.activeLiveWheelSessions.get('circle-1')!.participants!.some((p: { userId: string }) => p.userId === 'user-2'),
      ).toBe(false);
    });

    it('removes winning results, enforces edit lock, and updates live wheel settings', async () => {
      const { prisma, support, chatGateway, service } = makeDeps();
      support.activeLiveWheelSessions.set('circle-1', makeSession());

      prisma.circleMember.findUnique.mockResolvedValueOnce(makeMember({ userId: 'user-2', role: MemberRole.MEMBER }));
      prisma.circleMember.findUnique.mockResolvedValueOnce(makeMember({ userId: 'user-2', role: MemberRole.MEMBER }));
      await expect(service.liveRemoveResult('circle-1', 'user-2', { removeAll: true })).rejects.toThrow(
        ForbiddenException,
      );

      await service.liveRemoveResult('circle-1', 'user-1', { wheelId: 'w-1', optionLabel: 'Bun' });
      await service.liveClearResults('circle-1', 'user-1');
      support.activeLiveWheelSessions.set('circle-1', makeSession());
      const cleared = await service.liveRemoveResult('circle-1', 'user-1', { removeAll: true });
      expect(cleared.winningOption).toBeNull();
      expect(cleared.wheels![0]!.options).toHaveLength(1);

      const updated = await service.updateLiveWheelSettings('circle-1', 'user-1', {
        newHostUserId: 'user-2',
        allowMembersToEdit: true,
      });
      expect(updated.creatorId).toBe('user-2');
      expect(updated.allowMembersToEdit).toBe(true);
      expect(chatGateway.broadcastLiveWheelUpdated).toHaveBeenCalled();

      (chatGateway as any).broadcastLiveWheelClosed = jest.fn();
      await expect(service.closeLiveWheelStage('circle-1', 'user-1')).rejects.toThrow(ForbiddenException);

      const closed = await service.closeLiveWheelStage('circle-1', 'user-2');
      expect(closed).toEqual({ success: true });
      expect(support.activeLiveWheelSessions.has('circle-1')).toBe(false);

      // Reconstitute from latest [LIVE_WHEEL]: message when memory cache is empty
      prisma.message.findFirst.mockResolvedValueOnce({
        id: 'msg-old',
        channelId: 'ch-1',
        sentAt: new Date(),
        content: `[LIVE_WHEEL]:${JSON.stringify({
          type: 'LIVE_WHEEL',
          sessionId: 'lw-rehydrated',
          circleId: 'circle-1',
          channelId: 'ch-1',
          wheelTitle: 'Lunch',
          creatorId: 'user-1',
          creatorName: 'Host',
          participants: [],
          stageStatus: 'idle',
          startedAt: Date.now(),
        })}`,
      });
      const rehydrated = await service.getActiveLiveWheel('circle-1', 'user-1');
      expect(rehydrated?.id).toBe('lw-rehydrated');

      (chatGateway as any).broadcastLiveWheelCelebrationDismissed = jest.fn();
      const dismissed = await service.dismissLiveCelebration('circle-1', 'user-1');
      expect(dismissed).toEqual({ success: true });
      expect((chatGateway as any).broadcastLiveWheelCelebrationDismissed).toHaveBeenCalled();

      // Close with active [LIVE_WHEEL] message in chat
      (chatGateway as any).broadcastMessageUpdated = jest.fn();
      prisma.message.findMany.mockResolvedValueOnce([
        {
          id: 'msg-lw',
          channelId: 'ch-1',
          content: `[LIVE_WHEEL]:${JSON.stringify({ type: 'LIVE_WHEEL', stageStatus: 'idle' })}`,
        },
      ]);
      prisma.message.update.mockResolvedValueOnce({ id: 'msg-lw', content: 'updated' });
      const closedWithCard = await service.closeLiveWheelStage('circle-1', 'user-1', [
        { wheelTitle: 'Food', winner: 'Pho' },
      ]);
      expect(closedWithCard).toEqual({ success: true });
      expect((chatGateway as any).broadcastMessageUpdated).toHaveBeenCalled();

      // createLiveWheelStage when no active session exists
      (prisma.circleMember.findUnique as any).mockResolvedValueOnce(makeMember());
      (prisma as any).channel = { findFirst: jest.fn().mockResolvedValue({ id: 'ch-1', name: 'general' }) };
      prisma.message.create = jest.fn().mockResolvedValue({
        id: 'msg-new',
        channelId: 'ch-1',
        sentAt: new Date(),
        sender: makeMember(),
        reactions: [],
        pinnedRecord: null,
        content: '[LIVE_WHEEL]:{}',
      });
      (chatGateway as any).broadcastNewMessage = jest.fn();
      (chatGateway as any).broadcastLiveWheelCreated = jest.fn();
      (chatGateway as any).broadcastLiveWheelStageCreated = jest.fn();
      (chatGateway as any).broadcastLiveWheel = jest.fn();
      const createdStage = await service.createLiveWheelStage('circle-1', 'user-1');
      expect(createdStage).toBeTruthy();
      expect((chatGateway as any).broadcastLiveWheelStageCreated).toHaveBeenCalled();

      // Re-entering createLiveWheelStage when active session exists (hits syncActiveLiveWheelFromDb)
      (prisma.circleMember.findUnique as any).mockResolvedValue(makeMember());
      const syncedStage = await service.createLiveWheelStage('circle-1', 'user-1');
      expect(syncedStage).toBeTruthy();

      // Single-wheel liveSpinWheel
      (chatGateway as any).broadcastLiveWheel = jest.fn();
      const spun = await service.liveSpinWheel('circle-1', 'user-1', { isAll: false, wheelId: 'w-1' });
      expect(spun.winningOption).toBeTruthy();
      expect(spun.stageStatus).toBe('spinning');

      // Spectator without edit permission cannot spin, dismiss celebration, or mutate live wheel
      support.activeLiveWheelSessions.get('circle-1')!.creatorId = 'other-host';
      support.activeLiveWheelSessions.get('circle-1')!.allowMembersToEdit = false;
      (prisma.circleMember.findUnique as any).mockResolvedValue(makeMember({ userId: 'user-2', role: MemberRole.MEMBER }));
      await expect(service.liveSpinWheel('circle-1', 'user-2', { isAll: true })).rejects.toThrow(ForbiddenException);
      await expect(service.dismissLiveCelebration('circle-1', 'user-2')).rejects.toThrow(ForbiddenException);

      // Expired spinning session transitions back to idle on getActiveLiveWheel
      support.activeLiveWheelSessions.get('circle-1')!.startedAt = Date.now() - 10_000;
      const afterSpin = await service.getActiveLiveWheel('circle-1', 'user-2');
      expect(afterSpin?.stageStatus).toBe('idle');
    });
  });

  describe('DecisionWheelService', () => {
    it('auto-provisions default wheels when getWheels finds none and updates live wheel card on share', async () => {
      const createdWheels = [
        { id: 'w-1', title: 'Ăn gì?', options: [{ optionLabel: 'Phở', color: '#fff' }] },
      ];
      const prisma = {
        circleMember: {
          findUnique: jest.fn().mockResolvedValue(makeMember()),
          findFirst: jest.fn().mockResolvedValue(makeMember()),
        },
        decisionWheel: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([])
            .mockResolvedValue(createdWheels),
          create: jest.fn().mockResolvedValue({ id: 'w-created' }),
        },
        channel: { findFirst: jest.fn().mockResolvedValue({ id: 'ch-1', name: 'general' }) },
        message: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'msg-1',
            content: `[LIVE_WHEEL]:${JSON.stringify({ type: 'LIVE_WHEEL', sessionId: 'lw-1', results: [] })}`,
          }),
          update: jest.fn().mockResolvedValue({ id: 'msg-1', content: 'updated' }),
        },
        $transaction: jest.fn().mockImplementation(async (fn) => fn(prisma)),
      } as any;
      const chatGateway = { broadcastMessageUpdated: jest.fn() } as any;
      const support = new CircleToolsSupportService(prisma);
      const service = new DecisionWheelService(prisma, support, chatGateway);

      const wheels = await service.getWheels('circle-1', 'user-1');
      expect(wheels).toEqual(createdWheels);
      expect(prisma.decisionWheel.create).toHaveBeenCalled();

      const shared = await service.shareWheelResultsToChat('circle-1', 'user-1', [
        { wheelTitle: 'Ăn gì?', winner: 'Phở' },
      ]);
      expect(shared.success).toBe(true);
      expect(chatGateway.broadcastMessageUpdated).toHaveBeenCalled();

      // updateWheel & deleteWheel & folder CRUD
      (prisma.decisionWheel as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'w-1', circleId: 'circle-1', createdById: 'member-1', title: 'Ăn gì?' });
      (prisma.decisionWheel as any).update = jest.fn().mockResolvedValue({ id: 'w-1', title: 'Trưa nay' });
      (prisma.decisionWheel as any).delete = jest.fn().mockResolvedValue({});
      (prisma as any).wheelOption = {
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      };
      (prisma as any).wheelFolder = {
        create: jest.fn().mockResolvedValue({ id: 'f-1', name: 'Food' }),
        findFirst: jest.fn().mockResolvedValue({ id: 'f-1', circleId: 'circle-1', createdById: 'member-1' }),
        update: jest.fn().mockResolvedValue({ id: 'f-1', name: 'Drinks' }),
        delete: jest.fn().mockResolvedValue({}),
      };

      const renamedWheel = await service.updateWheel('circle-1', 'w-1', 'user-1', {
        title: 'Trưa nay',
        options: [{ optionLabel: 'Cơm' }, { optionLabel: 'Bún' }],
      });
      expect(renamedWheel.title).toBe('Trưa nay');
      expect(await service.deleteWheel('circle-1', 'w-1', 'user-1')).toEqual({ success: true });
      (prisma.decisionWheel as any).findFirst.mockResolvedValueOnce(null);
      expect(await service.deleteWheel('circle-1', 'missing', 'user-1')).toEqual({ success: true });

      const folder = await service.createWheelFolder('circle-1', 'user-1', { name: 'Food' });
      expect(folder.name).toBe('Food');
      const updatedFolder = await service.updateWheelFolder('circle-1', 'f-1', 'user-1', { name: 'Drinks' });
      expect(updatedFolder.name).toBe('Drinks');
      expect(await service.deleteWheelFolder('circle-1', 'f-1', 'user-1')).toEqual({ success: true });

      // Locked createWheel / spinWheel / spinAllWheels / folder mutations throw ForbiddenException
      support.activeLiveWheelSessions.set('circle-1', {
        id: 'lw-lock',
        circleId: 'circle-1',
        wheelId: 'w-1',
        wheelTitle: 'Food',
        creatorId: 'other-host',
        allowMembersToEdit: false,
        options: [],
        participants: [],
        spunBy: { userId: 'other-host', displayName: 'Other' },
        startedAt: Date.now(),
        winningIndex: -1,
        durationMs: 3000,
      });
      (prisma.circleMember.findUnique as any).mockResolvedValue(makeMember({ userId: 'user-2', role: MemberRole.MEMBER }));
      await expect(
        service.createWheel('circle-1', 'user-2', {
          title: 'Locked',
          options: [{ optionLabel: 'A' }, { optionLabel: 'B' }],
        }),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.spinWheel('circle-1', 'w-1', 'user-2')).rejects.toThrow(ForbiddenException);
      await expect(service.spinAllWheels('circle-1', 'user-2')).rejects.toThrow(ForbiddenException);
      await expect(service.createWheelFolder('circle-1', 'user-2', { name: 'Locked' })).rejects.toThrow(ForbiddenException);
      await expect(service.updateWheelFolder('circle-1', 'f-1', 'user-2', { name: 'Locked' })).rejects.toThrow(ForbiddenException);
      await expect(service.deleteWheelFolder('circle-1', 'f-1', 'user-2')).rejects.toThrow(ForbiddenException);
      await expect(service.shareWheelResultsToChat('circle-1', 'user-2', [{ wheelTitle: 'A', winner: 'B' }])).rejects.toThrow(ForbiddenException);
    });
  });

  describe('CalendarEventService', () => {
    it('updates and deletes calendar chat cards via updateCalendarEvent and deleteCalendarEvent', async () => {
      const event = {
        id: 'ev-1',
        circleId: 'circle-1',
        createdById: 'member-1',
        eventType: 'EVENT',
        eventTitle: 'Standup',
        startTime: new Date(Date.now() + 7200_000),
        endTime: null,
        isCancelled: false,
        isAllDay: false,
        location: null,
        description: null,
        reminderTime: null,
        rsvps: [],
        createdBy: makeMember(),
      };
      const prisma = {
        circleMember: {
          findUnique: jest.fn().mockResolvedValue(makeMember()),
          findMany: jest.fn().mockResolvedValue([makeMember()]),
        },
        calendarEvent: {
          findFirst: jest.fn().mockResolvedValue(event),
          findUnique: jest.fn().mockResolvedValue(event),
          update: jest.fn().mockResolvedValue(event),
          delete: jest.fn().mockResolvedValue(event),
        },
        channel: { findFirst: jest.fn().mockResolvedValue({ id: 'ch-1', name: 'general' }) },
        message: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'msg-ev',
            channelId: 'ch-1',
            sentAt: new Date(),
            sender: makeMember(),
            reactions: [],
            pinnedRecord: null,
            content: `[CALENDAR_EVENT]:${JSON.stringify({
              type: 'CALENDAR_EVENT',
              eventId: 'ev-1',
              action: 'CREATED',
            })}`,
          }),
          update: jest.fn().mockImplementation(async ({ data }) => ({
            id: 'msg-ev',
            channelId: 'ch-1',
            sentAt: new Date(),
            sender: makeMember(),
            reactions: [],
            pinnedRecord: null,
            content: data.content,
          })),
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          create: jest.fn().mockResolvedValue({
            id: 'msg-sys',
            channelId: 'ch-1',
            sentAt: new Date(),
            sender: makeMember(),
            reactions: [],
            pinnedRecord: null,
            content: 'updated',
          }),
        },
      } as any;
      const chatGateway = {
        broadcastMessageUpdated: jest.fn(),
        broadcastNewMessage: jest.fn(),
        broadcastCalendarEventUpdated: jest.fn(),
        broadcastCalendarEventDeleted: jest.fn(),
      } as any;
      const support = new CircleToolsSupportService(prisma);
      const service = new CalendarEventService(prisma, support, chatGateway);

      (prisma as any).calendarReminderDelivery = { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) };
      await service.updateCalendarEvent('circle-1', 'ev-1', 'user-1', {
        eventTitle: 'Standup Updated',
        description: 'Daily sync',
        location: 'Room A',
        isAllDay: false,
        endTime: new Date(Date.now() + 10800_000).toISOString(),
        reminderTime: new Date(Date.now() + 1800_000).toISOString(),
      });
      expect(chatGateway.broadcastMessageUpdated).toHaveBeenCalled();
      expect((prisma as any).calendarReminderDelivery.deleteMany).toHaveBeenCalledWith({
        where: { eventId: 'ev-1' },
      });

      await service.deleteCalendarEvent('circle-1', 'ev-1', 'user-1');
      expect(prisma.message.deleteMany).toHaveBeenCalled();

      (prisma.calendarEvent as any).findMany = jest.fn().mockResolvedValue([event]);
      const upcoming = await service.getUpcomingCalendarEvents('circle-1', 'user-1', 10);
      expect(upcoming).toHaveLength(1);

      const single = await service.getCalendarEventById('circle-1', 'ev-1', 'user-1');
      expect(single.id).toBe('ev-1');

      const sharedEv = await service.shareCalendarEventToChat('circle-1', 'ev-1', 'user-1');
      expect(sharedEv.success).toBe(true);

      // getCalendarEvents with month & year filter + cancelCalendarEvent
      (prisma.calendarEvent as any).findMany.mockResolvedValueOnce([event]);
      const monthly = await service.getCalendarEvents('circle-1', 'user-1', 12, 2026);
      expect(monthly).toHaveLength(1);

      const cancelled = await service.cancelCalendarEvent('circle-1', 'ev-1', 'user-1');
      expect(cancelled).toBeTruthy();

      // Cover RSVP invalidation branches in updateCalendarEvent (time changed, stages changed, exceptions changed)
      (prisma as any).calendarEventRsvp = { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) };
      await service.updateCalendarEvent('circle-1', 'ev-1', 'user-1', {
        startTime: new Date(Date.now() + 9000_000).toISOString(),
      });
      expect((prisma as any).calendarEventRsvp.deleteMany).toHaveBeenCalled();

      // Stages changed (same startTime)
      const stageDesc = `<!--RECURRENCE:${JSON.stringify({
        frequency: 'weekly',
        interval: 1,
        stages: [{ id: 's1', startDate: '2099-01-01', frequency: 'weekly' }],
      })}-->`;
      (prisma.calendarEvent as any).update.mockResolvedValueOnce({ ...event, description: stageDesc });
      await service.updateCalendarEvent('circle-1', 'ev-1', 'user-1', { description: stageDesc });

      // Exceptions changed (same startTime, same stages)
      const exDesc1 = `<!--RECURRENCE:${JSON.stringify({
        frequency: 'weekly',
        interval: 1,
        exceptions: {},
      })}-->`;
      const exDesc2 = `<!--RECURRENCE:${JSON.stringify({
        frequency: 'weekly',
        interval: 1,
        exceptions: { '2099-05-01': { date: '2099-05-02', startTime: '10:00' } },
      })}-->`;
      (prisma.calendarEvent as any).findFirst.mockResolvedValueOnce({ ...event, description: exDesc1 });
      (prisma.calendarEvent as any).update.mockResolvedValueOnce({ ...event, description: exDesc2 });
      await service.updateCalendarEvent('circle-1', 'ev-1', 'user-1', { description: exDesc2 });
    });
  });

  describe('SharedAlbumService', () => {
    it('updates albums and deletes photos with creator/owner checks', async () => {
      const prisma = {
        circleMember: { findUnique: jest.fn().mockResolvedValue(makeMember()) },
        sharedAlbum: {
          findFirst: jest.fn().mockResolvedValue({ id: 'alb-1', circleId: 'circle-1', createdById: 'member-1' }),
          update: jest.fn().mockResolvedValue({ id: 'alb-1', albumTitle: 'Renamed' }),
        },
        photo: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'ph-1',
            uploaderId: 'member-1',
            sharedAlbum: { id: 'alb-1', circleId: 'circle-1' },
          }),
          delete: jest.fn().mockResolvedValue({}),
        },
      } as any;
      const chatGateway = { broadcastMediaHubChanged: jest.fn() } as any;
      const support = new CircleToolsSupportService(prisma);
      const service = new SharedAlbumService(prisma, support, chatGateway);

      const updated = await service.updateAlbum('circle-1', 'alb-1', 'user-1', {
        albumTitle: '  Renamed  ',
        description: '  Desc  ',
      });
      expect(updated.albumTitle).toBe('Renamed');

      prisma.sharedAlbum.findFirst.mockResolvedValueOnce({ id: 'alb-1', circleId: 'circle-1', createdById: 'other-member' });
      await expect(service.updateAlbum('circle-1', 'alb-1', 'user-1', { albumTitle: 'X' })).rejects.toThrow(
        ForbiddenException,
      );

      const deletedPhoto = await service.deletePhoto('circle-1', 'ph-1', 'user-1');
      expect(deletedPhoto).toEqual({ success: true });
      expect(chatGateway.broadcastMediaHubChanged).toHaveBeenCalledWith('circle-1', {
        albumId: 'alb-1',
        photoId: 'ph-1',
      });
    });
  });

  describe('LiveWheel & DecisionWheel shared/close & Calendar RSVP bump', () => {
    it('ignores shared cards in getActiveLiveWheel and posts a final card on closeLiveWheelStage', async () => {
      const chatGateway = {
        broadcastMessageUpdated: jest.fn(),
        broadcastNewMessage: jest.fn(),
        broadcastLiveWheelClosed: jest.fn(),
        broadcastLiveWheelUpdated: jest.fn(),
      } as any;
      const prisma = {
        circleMember: { findUnique: jest.fn().mockResolvedValue(makeMember()) },
        channel: {
          findFirst: jest.fn().mockResolvedValue({ id: 'ch-1', circleId: 'circle-1' }),
        },
        message: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'msg-shared',
            channelId: 'ch-1',
            content: `[LIVE_WHEEL]:${JSON.stringify({ stageStatus: 'shared', startedAt: Date.now() })}`,
          }),
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'msg-shared',
              channelId: 'ch-1',
              content: `[LIVE_WHEEL]:${JSON.stringify({ stageStatus: 'shared', sessionId: 's-1' })}`,
            },
            {
              id: 'msg-live',
              channelId: 'ch-1',
              content: `[LIVE_WHEEL]:${JSON.stringify({ stageStatus: 'idle', sessionId: 's-1' })}`,
            },
          ]),
          update: jest.fn().mockResolvedValue({ id: 'msg-live', channelId: 'ch-1' }),
          create: jest.fn().mockResolvedValue({ id: 'msg-closing', channelId: 'ch-1' }),
        },
      } as any;

      const support = new CircleToolsSupportService(prisma);
      const decisionWheel = new DecisionWheelService(prisma, support, chatGateway);
      const liveWheel = new LiveWheelService(prisma, support, decisionWheel, chatGateway);

      await expect(liveWheel.getActiveLiveWheel('circle-1', 'user-1')).resolves.toBeNull();

      support.activeLiveWheelSessions.set('circle-1', {
        id: 's-1',
        circleId: 'circle-1',
        creatorId: 'user-1',
        channelId: 'ch-1',
        wheelTitle: 'Vòng quay',
        options: [],
        winningIndex: -1,
        startedAt: Date.now(),
        durationMs: 6000,
        stageStatus: 'idle',
        spunBy: { userId: 'user-1', displayName: 'Tester One' },
        sentResultsCount: 1,
        resultsHistory: ['Phở'],
      });

      const closed = await liveWheel.closeLiveWheelStage('circle-1', 'user-1', [
        { wheelTitle: 'Lần 2', winner: 'Phở' },
      ]);
      expect(closed).toEqual({ success: true });
      expect(prisma.message.update).toHaveBeenCalledTimes(1);
      expect(prisma.message.create).toHaveBeenCalledTimes(1);
      expect(chatGateway.broadcastNewMessage).toHaveBeenCalledWith('ch-1', expect.objectContaining({ id: 'msg-closing' }));
    });

    it('increments sentResultsCount and clears resultsHistory when sharing during an active live session', async () => {
      const chatGateway = {
        broadcastNewMessage: jest.fn(),
        broadcastLiveWheelUpdated: jest.fn(),
      } as any;
      const now = new Date();
      const prisma = {
        circleMember: { findUnique: jest.fn().mockResolvedValue(makeMember()) },
        channel: { findFirst: jest.fn().mockResolvedValue({ id: 'ch-1', circleId: 'circle-1' }) },
        message: {
          create: jest.fn().mockResolvedValue({
            id: 'msg-batch',
            channelId: 'ch-1',
            memberId: 'member-1',
            type: 'TEXT',
            content: 'ok',
            sentAt: now,
            updatedAt: now,
            sender: makeMember(),
          }),
        },
      } as any;
      const support = new CircleToolsSupportService(prisma);
      const activeSession = {
        id: 's-1',
        circleId: 'circle-1',
        creatorId: 'user-1',
        channelId: 'ch-1',
        wheelTitle: 'Vòng quay',
        options: [],
        winningIndex: -1,
        startedAt: Date.now(),
        durationMs: 6000,
        stageStatus: 'idle' as const,
        spunBy: { userId: 'user-1', displayName: 'Tester One' },
        resultsHistory: ['Bún'],
        sentResultsCount: 0,
      };
      support.activeLiveWheelSessions.set('circle-1', activeSession);
      const decisionWheel = new DecisionWheelService(prisma, support, chatGateway);

      const res = await decisionWheel.shareWheelResultsToChat('circle-1', 'user-1', [
        { wheelTitle: 'Lần 1', winner: 'Bún' },
      ]);
      expect(res.success).toBe(true);
      expect(activeSession.sentResultsCount).toBe(1);
      expect(activeSession.resultsHistory).toEqual([]);
      expect(chatGateway.broadcastLiveWheelUpdated).toHaveBeenCalledWith('circle-1', activeSession);
    });

    it('bumps calendar event card to bottom of chat when RSVP changes after newer messages', async () => {
      const chatGateway = {
        broadcastCalendarEventRsvp: jest.fn(),
        broadcastMessageUpdated: jest.fn(),
        broadcastNewMessage: jest.fn(),
      } as any;
      const now = new Date();
      const future = new Date(Date.now() + 3600_000);
      const event = {
        id: 'ev-rsvp',
        circleId: 'circle-1',
        eventType: 'EVENT',
        eventTitle: 'Họp nhóm',
        startTime: future,
        endTime: null,
        reminderTime: null,
        isCancelled: false,
        rsvps: [{ userId: 'user-1', status: 'YES', updatedAt: now, user: makeMember().user }],
      };
      const existingCard = {
        type: 'CALENDAR_EVENT',
        action: 'CREATED',
        eventId: 'ev-rsvp',
        eventTitle: 'Họp nhóm',
        startTime: future.toISOString(),
      };
      const existingMsg = {
        id: 'msg-cal-old',
        channelId: 'ch-1',
        memberId: 'member-1',
        type: 'TEXT',
        sentAt: now,
        updatedAt: now,
        channel: { id: 'ch-1', circleId: 'circle-1' },
        content: `[CALENDAR_EVENT]:${JSON.stringify(existingCard)}`,
      };
      const prisma = {
        circleMember: { findUnique: jest.fn().mockResolvedValue(makeMember()) },
        calendarEvent: {
          findFirst: jest.fn().mockResolvedValue(event),
          findUnique: jest.fn().mockResolvedValue(event),
        },
        calendarEventRsvp: {
          findUnique: jest.fn().mockResolvedValue(null),
          upsert: jest.fn().mockResolvedValue({
            id: 'rsvp-1',
            eventId: 'ev-rsvp',
            userId: 'user-1',
            occurrenceDate: '2026-12-20',
            status: 'YES',
            createdAt: now,
            updatedAt: now,
            user: makeMember().user,
          }),
        },
        collabActivityLog: { create: jest.fn().mockResolvedValue({}) },
        channel: { findFirst: jest.fn().mockResolvedValue({ id: 'ch-1', circleId: 'circle-1' }) },
        message: {
          findFirst: jest.fn().mockResolvedValue(existingMsg),
          count: jest.fn().mockResolvedValue(2),
          delete: jest.fn().mockResolvedValue({}),
          create: jest.fn().mockResolvedValue({ ...existingMsg, id: 'msg-cal-new' }),
        },
        $transaction: jest.fn((fn: any) => fn(prisma)),
      } as any;

      const support = new CircleToolsSupportService(prisma);
      const calendarService = new CalendarEventService(prisma, support, chatGateway);

      await calendarService.respondEventRsvp('circle-1', 'ev-rsvp', 'user-1', { status: 'YES' as any });
      expect(prisma.message.delete).toHaveBeenCalledWith({ where: { id: 'msg-cal-old' } });
      expect(prisma.message.create).toHaveBeenCalledTimes(1);
      expect(chatGateway.broadcastNewMessage).toHaveBeenCalledWith(
        'ch-1',
        expect.objectContaining({ id: 'msg-cal-new' }),
      );
    });

    it('auto-resets expired spinning liveWheel session, enforces edit lock, and cleans up timers', async () => {
      jest.useFakeTimers();
      try {
        const chatGateway = {
          broadcastLiveWheel: jest.fn(),
          broadcastLiveWheelUpdated: jest.fn(),
        } as any;
        const prisma = {
          circleMember: { findUnique: jest.fn().mockResolvedValue(makeMember({ role: MemberRole.MEMBER })) },
          channel: { findFirst: jest.fn().mockResolvedValue({ id: 'ch-1', circleId: 'circle-1' }) },
          decisionWheel: {
            findMany: jest.fn().mockResolvedValue([
              {
                id: 'w-1',
                title: 'Vòng 1',
                initialOptions: ['A', 'B'],
                options: [
                  { optionLabel: 'A', color: '#111', sortOrder: 0 },
                  { optionLabel: 'B', color: '#222', sortOrder: 1 },
                ],
              },
            ]),
          },
        } as any;

        const support = new CircleToolsSupportService(prisma);
        const decisionWheel = new DecisionWheelService(prisma, support, chatGateway);
        const liveWheel = new LiveWheelService(prisma, support, decisionWheel, chatGateway);

        // Expired spinning session resets to idle on getActiveLiveWheel
        support.activeLiveWheelSessions.set('circle-1', {
          id: 's-exp',
          circleId: 'circle-1',
          creatorId: 'host-1',
          channelId: 'ch-1',
          wheelTitle: 'Vòng quay',
          options: [],
          winningIndex: -1,
          startedAt: Date.now() - 10_000,
          durationMs: 6000,
          stageStatus: 'spinning',
          allowMembersToEdit: false,
          spunBy: { userId: 'host-1', displayName: 'Host' },
        });
        const active = await liveWheel.getActiveLiveWheel('circle-1', 'user-1');
        expect(active?.stageStatus).toBe('idle');

        // Locked session rejects non-host spin
        await expect(
          liveWheel.liveSpinWheel('circle-1', 'user-1', { isAll: true }),
        ).rejects.toThrow(ForbiddenException);

        // Host spin starts spinning, timer resets to idle, onModuleDestroy cleans timers
        prisma.circleMember.findUnique.mockResolvedValue(makeMember({ userId: 'host-1', role: MemberRole.OWNER }));
        const spun = await liveWheel.liveSpinWheel('circle-1', 'host-1', { isAll: true });
        expect(spun.stageStatus).toBe('spinning');
        jest.advanceTimersByTime(6000);
        expect(support.activeLiveWheelSessions.get('circle-1')?.stageStatus).toBe('idle');

        await liveWheel.liveSpinWheel('circle-1', 'host-1', { isAll: true });
        liveWheel.onModuleDestroy();
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
