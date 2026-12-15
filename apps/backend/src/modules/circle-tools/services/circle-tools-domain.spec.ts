import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MemberRole, MemberStatus } from '@prisma/client';
import { CircleToolsSupportService } from './circle-tools-support.service';
import { LiveLocationService } from './live-location.service';
import { PlanningSheetService } from './planning-sheet.service';
import { LiveWheelService } from './live-wheel.service';
import { DecisionWheelService } from './decision-wheel.service';
import { CalendarEventService } from './calendar-event.service';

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
            .mockResolvedValueOnce(createdWheels),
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
        startTime: new Date(),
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

      await service.updateCalendarEvent('circle-1', 'ev-1', 'user-1', {
        eventTitle: 'Standup Updated',
      });
      expect(chatGateway.broadcastMessageUpdated).toHaveBeenCalled();

      await service.deleteCalendarEvent('circle-1', 'ev-1', 'user-1');
      expect(prisma.message.deleteMany).toHaveBeenCalled();
    });
  });
});
