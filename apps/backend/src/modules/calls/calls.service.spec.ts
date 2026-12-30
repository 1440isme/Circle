import { createHmac } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CallsService } from './calls.service';
import { PrismaService } from '../../database/prisma.service';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CallType, CallStatus } from '@circle/types';

describe('CallsService', () => {
  let service: CallsService;

  const mockPrisma: any = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn((run: (tx: unknown) => unknown) => run(mockPrisma)),
    circleMember: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    channel: { findFirst: jest.fn() },
    callSession: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    callParticipant: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
  };

  const mockConfigService = {
    get: jest.fn((key: string): string | null => {
      if (key === 'STUN_SERVER_URL') return 'stun:stun.l.google.com:19302';
      if (key === 'TURN_SERVER_URL') return 'turn:turn.circle.local:3478';
      if (key === 'TURN_USERNAME') return 'circle-user';
      if (key === 'TURN_CREDENTIAL') return 'circle-pass';
      return null;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CallsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<CallsService>(CallsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getIceServers', () => {
    it('issues temporary relay credentials when the server has a shared secret', () => {
      const secret = 'turn-signing-key-for-test';
      mockConfigService.get
        .mockReturnValueOnce('stun:stun.l.google.com:19302')
        .mockReturnValueOnce('turn:turn.circle.local:3478?transport=udp, turn:turn.circle.local:3478?transport=tcp')
        .mockReturnValueOnce(secret);

      const relay = service.getIceServers().iceServers[1];
      expect(relay?.urls).toEqual(['turn:turn.circle.local:3478?transport=udp', 'turn:turn.circle.local:3478?transport=tcp']);
      const username = relay?.username ?? '';
      expect(Number(username.split(':')[0])).toBeGreaterThan(Date.now() / 1000);
      expect(relay?.credential).toBe(createHmac('sha1', secret).update(username).digest('base64'));
    });

    it('should return configured STUN and TURN server credentials', () => {
      const result = service.getIceServers();
      expect(result.iceServers).toHaveLength(2);
      expect(result.iceServers[0]!.urls).toBe('stun:stun.l.google.com:19302');
      expect(result.iceServers[1]!.urls).toEqual(['turn:turn.circle.local:3478']);
      expect(result.iceServers[1]!.username).toBe('circle-user');
    });

    it('logs a warning in production when TURN credentials are not configured', () => {
      mockConfigService.get.mockImplementation((key: string): string | null => {
        if (key === 'STUN_SERVER_URL') return 'stun:stun.l.google.com:19302';
        if (key === 'NODE_ENV') return 'production';
        return null;
      });
      const warnSpy = jest.spyOn((service as any).logger, 'warn').mockImplementation(() => {});

      const result = service.getIceServers();
      expect(result.iceServers).toHaveLength(1);
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('TURN server is not configured'));

      // Warning is emitted once rather than spamming every call
      service.onModuleInit();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      warnSpy.mockRestore();
    });
  });

  describe('initiateCall', () => {
    it('should throw ForbiddenException if user is not member of the circle', async () => {
      mockPrisma.circleMember.findFirst.mockResolvedValue(null);

      await expect(
        service.initiateCall('user_1', 'circle_1', CallType.VIDEO),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should create a new call session and add caller as participant', async () => {
      const mockMember = { id: 'mem_1', userId: 'user_1', circleId: 'circle_1' };
      mockPrisma.circleMember.findFirst.mockResolvedValue(mockMember);
      mockPrisma.callSession.findFirst.mockResolvedValueOnce(null); // No active call
      
      const createdSession = {
        id: 'call_1',
        circleId: 'circle_1',
        callType: CallType.VIDEO,
        status: CallStatus.ACTIVE,
        startedAt: new Date(),
        endedAt: null,
        circle: { id: 'circle_1', name: 'Circle One', avatarUrl: null },
        participants: [],
      };
      mockPrisma.callSession.create.mockResolvedValue(createdSession);
      mockPrisma.callParticipant.findFirst.mockResolvedValue(null);
      mockPrisma.callParticipant.count.mockResolvedValue(0);
      mockPrisma.callParticipant.create.mockResolvedValue({ id: 'part_1' });
      mockPrisma.callSession.findUnique.mockResolvedValue({
        ...createdSession,
        participants: [
          {
            id: 'part_1',
            callSessionId: 'call_1',
            memberId: 'mem_1',
            joinedAt: new Date(),
            leftAt: null,
            member: { id: 'mem_1', userId: 'user_1', role: 'MEMBER' },
          },
        ],
      });

      const res = await service.initiateCall('user_1', 'circle_1', CallType.VIDEO);

      expect(res.callSession.id).toBe('call_1');
      expect(res.callSession.callType).toBe(CallType.VIDEO);
      expect(mockPrisma.callSession.create).toHaveBeenCalled();
      expect(res.isNewCall).toBe(true);
      expect(res.iceServers).toBeDefined();
    });
  });

  describe('joinCall', () => {
    it('should throw NotFoundException if session does not exist or is ended', async () => {
      mockPrisma.callSession.findUnique.mockResolvedValue(null);

      await expect(service.joinCall('user_1', 'call_non_existent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should allow circle member to join active call session', async () => {
      mockPrisma.callSession.findUnique.mockResolvedValue({
        id: 'call_1',
        circleId: 'circle_1',
        status: CallStatus.ACTIVE,
      });
      mockPrisma.circleMember.findFirst.mockResolvedValue({
        id: 'mem_2',
        userId: 'user_2',
        circleId: 'circle_1',
      });
      mockPrisma.callParticipant.findFirst.mockResolvedValue(null);
      mockPrisma.callParticipant.count.mockResolvedValue(1);
      mockPrisma.callParticipant.create.mockResolvedValue({
        id: 'part_2',
        callSessionId: 'call_1',
        memberId: 'mem_2',
        joinedAt: new Date(),
        leftAt: null,
        member: { id: 'mem_2', userId: 'user_2', role: 'MEMBER' },
      });

      mockPrisma.callParticipant.findMany.mockResolvedValueOnce([
        { member: { userId: 'user_1' } },
        { member: { userId: 'user_2' } },
      ]);

      const joined = await service.joinCall('user_2', 'call_1');
      expect(joined.participant.id).toBe('part_2');
      expect(joined.circleId).toBe('circle_1');
      expect(joined.participantUserIds).toEqual(['user_1', 'user_2']);
      expect(mockPrisma.callParticipant.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException when mesh call reaches default participant cap (12)', async () => {
      mockPrisma.callSession.findUnique.mockResolvedValue({
        id: 'call_1',
        circleId: 'circle_1',
        status: CallStatus.ACTIVE,
      });
      mockPrisma.circleMember.findFirst.mockResolvedValue({
        id: 'mem_7',
        userId: 'user_7',
        circleId: 'circle_1',
      });
      mockPrisma.callParticipant.findFirst.mockResolvedValue(null);
      mockPrisma.callParticipant.count.mockResolvedValue(12);

      await expect(service.joinCall('user_7', 'call_1')).rejects.toThrow(BadRequestException);
      expect(mockPrisma.callParticipant.create).not.toHaveBeenCalled();
    });

    it('should respect custom MAX_MESH_PARTICIPANTS config and allow already-active participants', async () => {
      mockConfigService.get.mockImplementation((key: string): string | null => {
        if (key === 'MAX_MESH_PARTICIPANTS') return '4';
        return null;
      });
      mockPrisma.callSession.findUnique.mockResolvedValue({
        id: 'call_1',
        circleId: 'circle_1',
        status: CallStatus.ACTIVE,
      });
      mockPrisma.circleMember.findFirst.mockResolvedValue({
        id: 'mem_5',
        userId: 'user_5',
        circleId: 'circle_1',
      });
      mockPrisma.callParticipant.findFirst.mockResolvedValue(null);
      mockPrisma.callParticipant.count.mockResolvedValue(4);

      await expect(service.joinCall('user_5', 'call_1')).rejects.toThrow(
        'Call is full. Maximum 4 participants allowed in a mesh call.',
      );

      // Rejoining as an already-active participant succeeds even when call is full
      mockPrisma.callParticipant.findFirst.mockResolvedValue({
        id: 'part_1',
        callSessionId: 'call_1',
        memberId: 'mem_5',
        joinedAt: new Date(),
        leftAt: null,
        member: { id: 'mem_5', userId: 'user_5', role: 'MEMBER' },
      });
      const existing = await service.joinCall('user_5', 'call_1');
      expect(existing.participant.id).toBe('part_1');
    });
  });

  describe('leaveCall', () => {
    it('should update leftAt and mark session ENDED when last participant leaves', async () => {
      mockPrisma.callSession.findUnique.mockResolvedValue({
        id: 'call_1',
        circleId: 'circle_1',
        status: CallStatus.ACTIVE,
      });
      mockPrisma.circleMember.findFirst.mockResolvedValue({
        id: 'mem_1',
        userId: 'user_1',
        circleId: 'circle_1',
      });
      mockPrisma.callParticipant.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.callParticipant.count.mockResolvedValue(0); // 0 remaining
      mockPrisma.callSession.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.leaveCall('user_1', 'call_1');

      expect(res.success).toBe(true);
      expect(res.isCallEnded).toBe(true);
      expect(mockPrisma.callSession.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: CallStatus.ACTIVE }),
          data: expect.objectContaining({ status: CallStatus.ENDED }),
        }),
      );
    });
  });

  describe('leaving and removed members', () => {
    it('frees the place of a member who was removed from the Circle', async () => {
      mockPrisma.callSession.findUnique.mockResolvedValue({ id: 'call_1', circleId: 'circle_1', status: CallStatus.ACTIVE });
      mockPrisma.circleMember.findFirst.mockResolvedValue({ id: 'mem_1' });
      mockPrisma.callParticipant.count.mockResolvedValue(1);

      const res = await service.leaveCall('user_1', 'call_1');

      expect(res.isCallEnded).toBe(false);
      expect(mockPrisma.circleMember.findFirst).toHaveBeenCalledWith({ where: { circleId: 'circle_1', userId: 'user_1' } });
    });

    it('lists participants of running calls who joined before the given time', async () => {
      const before = new Date();
      mockPrisma.callParticipant.findMany.mockResolvedValueOnce([{ callSessionId: 'call_1', member: { userId: 'user_1' } }]);
      await expect(service.listActiveParticipants(before)).resolves.toEqual([{ callSessionId: 'call_1', userId: 'user_1' }]);
    });
  });

  describe('endCall', () => {
    it('should explicitly terminate call session and mark all participants left', async () => {
      mockPrisma.callSession.findUnique.mockResolvedValue({
        id: 'call_1',
        circleId: 'circle_1',
        status: CallStatus.ACTIVE,
      });
      mockPrisma.circleMember.findFirst.mockResolvedValue({
        id: 'mem_1',
        userId: 'user_1',
        circleId: 'circle_1',
      });
      mockPrisma.callParticipant.updateMany.mockResolvedValue({ count: 2 });
      mockPrisma.callSession.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.endCall('user_1', 'call_1');

      expect(res.success).toBe(true);
      expect(res.endedAt).toBeDefined();
      expect(mockPrisma.callSession.updateMany).toHaveBeenCalled();
    });
  });

  describe('getCallMutedUserIds', () => {
    it('returns active members who muted calls for the circle', async () => {
      const findManyMock = jest.fn().mockResolvedValue([
        { userId: 'u-muted-1' },
        { userId: 'u-muted-2' },
      ]);
      (mockPrisma.circleMember as any).findMany = findManyMock;
      const mutedIds = await service.getCallMutedUserIds('circle_1');
      expect(mutedIds).toEqual(['u-muted-1', 'u-muted-2']);
      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { circleId: 'circle_1', status: 'ACTIVE', muteCalls: true },
        }),
      );
    });
  });
});
