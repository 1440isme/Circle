import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { ModerationService } from '../moderation/moderation.service';
import { NotificationEventsService } from '../notifications/notification-events.service';
import { CirclesService } from './circles.service';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { MemberRole, MemberStatus, ChannelType, FriendshipStatus } from '@prisma/client';

describe('CirclesService — Unit Tests (US-CIRCLE-001 & US-CIRCLE-002)', () => {
  let service: CirclesService;
  const mockNotificationEvents = {
    notifyCircleInvite: jest.fn(),
    notifyCircle: jest.fn(),
    notifyDirectUser: jest.fn(),
  };
  const mockModeration = { report: jest.fn() };

  const mockRedis = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };

  const mockPrisma = {
    notification: { findFirst: jest.fn(), update: jest.fn() },
    circle: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    circleMember: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      upsert: jest.fn(),
    },
    circleInvite: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    circleJoinRequest: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    channel: {
      create: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    friendship: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CirclesService,
        { provide: NotificationEventsService, useValue: mockNotificationEvents },
        { provide: ModerationService, useValue: mockModeration },
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: RedisService,
          useValue: mockRedis,
        },
      ],
    }).compile();

    service = module.get<CirclesService>(CirclesService);
    jest.clearAllMocks();
  });

  describe('create (US-CIRCLE-001 / TC-CIRCLE-001 & TC-CIRCLE-002)', () => {
    const userId = 'user-cuid-1';
    const createInput = {
      name: 'Nhóm Bạn Thân',
      isPrivate: false,
    };

    it('TC-CIRCLE-001: should create Circle, assign creator as OWNER, and create default #general channel', async () => {
      mockPrisma.circle.findUnique.mockResolvedValueOnce(null); // inviteCode check

      const createdCircle = {
        id: 'circle-1',
        name: createInput.name,
        avatarUrl: null,
        isPrivate: false,
        inviteCode: 'ABCDEF12',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      const defaultChannel = {
        id: 'channel-1',
        circleId: 'circle-1',
        name: 'general',
        type: ChannelType.TEXT,
        topic: 'Kênh thảo luận chung',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.$transaction.mockImplementation(async (callback) => {
        return callback({
          user: { findUnique: jest.fn().mockResolvedValue(null) },
          circle: {
            create: jest.fn().mockResolvedValue(createdCircle),
          },
          circleMember: {
            create: jest.fn().mockResolvedValue({
              id: 'member-1',
              circleId: 'circle-1',
              userId,
              role: MemberRole.OWNER,
            }),
          },
          channel: {
            create: jest.fn().mockResolvedValue(defaultChannel),
          },
        });
      });

      const result = await service.create(userId, createInput);

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(201);
      expect(result.data.name).toBe('Nhóm Bạn Thân');
      expect(result.data.role).toBe(MemberRole.OWNER);
      expect(result.data.memberCount).toBe(1);
      expect(result.data.channels).toHaveLength(1);
      expect(result.data.channels[0]!.name).toBe('general');
    });

    it('should create Circle with only name without handle', async () => {
      mockPrisma.circle.findUnique.mockResolvedValueOnce(null); // inviteCode check

      mockPrisma.$transaction.mockImplementation(async (callback) => {
        return callback({
          user: { findUnique: jest.fn().mockResolvedValue(null) },
          circle: {
            create: jest.fn().mockImplementation((args) => Promise.resolve({
              id: 'circle-auto',
              ...args.data,
              createdAt: new Date(),
              updatedAt: new Date(),
              deletedAt: null,
            })),
          },
          circleMember: {
            create: jest.fn().mockResolvedValue({
              id: 'member-owner',
              circleId: 'circle-auto',
              userId,
              role: MemberRole.OWNER,
            }),
          },
          channel: {
            create: jest.fn().mockResolvedValue({
              id: 'channel-1',
              circleId: 'circle-auto',
              name: 'general',
              type: ChannelType.TEXT,
            }),
          },
        });
      });

      const result = await service.create(userId, { name: 'Hội K23 ĐH SPKT' });

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(201);
      expect(result.data.name).toBe('Hội K23 ĐH SPKT');
      expect((result.data as any).handle).toBeUndefined();
    });

    it('should throw BadRequestException if name is missing or empty', async () => {
      await expect(
        service.create(userId, { name: '', memberIds: ['friend-1'] } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create Circle with name and memberIds up to 50 max members', async () => {
      const friendId1 = 'friend-cuid-1';
      const friendId2 = 'friend-cuid-2';

      mockPrisma.circle.findUnique.mockResolvedValueOnce(null); // inviteCode

      const mockCircleMemberCreate = jest.fn();

      mockPrisma.$transaction.mockImplementation(async (callback) => {
        return callback({
          user: { findUnique: jest.fn().mockResolvedValue(null) },
          circle: {
            create: jest.fn().mockImplementation((args) => Promise.resolve({
              id: 'circle-friends',
              ...args.data,
              createdAt: new Date(),
              updatedAt: new Date(),
              deletedAt: null,
            })),
          },
          circleMember: {
            create: mockCircleMemberCreate,
          },
          channel: {
            create: jest.fn().mockResolvedValue({
              id: 'channel-1',
              name: 'general',
              type: ChannelType.TEXT,
            }),
          },
        });
      });

      const result = await service.create(userId, { name: 'Nhóm K23', memberIds: [friendId1, friendId2] });

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(201);
      expect(result.data.name).toBe('Nhóm K23');
      expect(result.data.memberCount).toBe(1); // Owner only initially; friends receive invites
      expect(mockCircleMemberCreate).toHaveBeenCalledTimes(1);
    });
  });

  describe('getSelectableFriends', () => {
    const userId = 'user-cuid-1';

    it('should return accepted friends when available', async () => {
      mockPrisma.friendship.findMany.mockResolvedValueOnce([
        {
          id: 'f-1',
          senderId: userId,
          receiverId: 'friend-1',
          status: FriendshipStatus.ACCEPTED,
          sender: { id: userId, email: 'user@test.com', profile: null },
          receiver: { id: 'friend-1', email: 'friend1@test.com', profile: { displayName: 'Bạn Thân 1', avatarUrl: null } },
        },
      ]);

      const result = await service.getSelectableFriends(userId);

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe('friend-1');
      expect(result[0]!.displayName).toBe('Bạn Thân 1');
      expect(result[0]!.handle).toBeNull();
    });

    it('should fallback to platform users when no accepted friends exist', async () => {
      mockPrisma.friendship.findMany.mockResolvedValueOnce([]);
      mockPrisma.user.findMany.mockResolvedValueOnce([
        { id: 'user-2', email: 'user2@test.com', profile: { displayName: 'User Hai', handle: 'user_hai', avatarUrl: null } },
      ]);

      const result = await service.getSelectableFriends(userId);

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe('user-2');
      expect(result[0]!.displayName).toBe('User Hai');
      expect(result[0]!.handle).toBe('user_hai');
    });
  });

  describe('findUserCircles (TC-CIRCLE-003)', () => {
    it('should retrieve all Circles where user is a member', async () => {
      const userId = 'user-cuid-1';
      const mockCircles = [
        {
          id: 'circle-1',
          name: 'Tech Enthusiasts',
          avatarUrl: null,
          inviteCode: 'TECH1234',
          isPrivate: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          members: [{ role: MemberRole.OWNER, nickname: 'Leader', joinedAt: new Date() }],
          channels: [{ id: 'ch-1', name: 'general', type: ChannelType.TEXT, topic: null }],
          _count: { members: 5 },
        },
      ];

      mockPrisma.circle.findMany.mockResolvedValue(mockCircles);

      const result = await service.findUserCircles(userId);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data[0]!.role).toBe(MemberRole.OWNER);
      expect(result.data[0]!.memberCount).toBe(5);
    });
  });

  describe('findById (TC-CIRCLE-004)', () => {
    const userId = 'user-cuid-1';

    it('should return Circle details when found and user is a member', async () => {
      const mockCircle = {
        id: 'circle-1',
        name: 'Open Group',
        avatarUrl: null,
        inviteCode: 'OPEN1234',
        isPrivate: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [
          {
            id: 'm-1',
            userId,
            role: MemberRole.MEMBER,
            nickname: null,
            joinedAt: new Date(),
            user: { id: userId, email: 'test@example.com', profile: null },
          },
        ],
        channels: [{ id: 'ch-1', name: 'general', type: ChannelType.TEXT }],
        _count: { members: 1 },
      };

      mockPrisma.circle.findFirst.mockResolvedValue(mockCircle);

      const result = await service.findById('circle-1', userId);

      expect(result.success).toBe(true);
      expect(result.data.id).toBe('circle-1');
      expect(result.data.role).toBe(MemberRole.MEMBER);
    });

    it('should throw NotFoundException if circle does not exist', async () => {
      mockPrisma.circle.findFirst.mockResolvedValue(null);

      await expect(service.findById('non-existent', userId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException if circle is private and user is not a member', async () => {
      const mockPrivateCircle = {
        id: 'circle-private',
        name: 'Private Club',
        isPrivate: true,
        members: [
          {
            id: 'm-2',
            userId: 'other-user',
            role: MemberRole.OWNER,
            user: { id: 'other-user', email: 'other@example.com', profile: null },
          },
        ],
        channels: [],
        _count: { members: 1 },
      };

      mockPrisma.circle.findFirst.mockResolvedValue(mockPrivateCircle);

      await expect(service.findById('circle-private', userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('update', () => {
    const circleId = 'circle-1';
    const userId = 'user-1';

    it('should allow OWNER to update Circle metadata', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-1',
        role: MemberRole.OWNER,
      });

      mockPrisma.circle.update.mockResolvedValue({
        id: circleId,
        name: 'Updated Name',
      });

      const result = await service.update(circleId, userId, { name: 'Updated Name' });
      expect(result.success).toBe(true);
      expect(mockPrisma.circle.update).toHaveBeenCalled();
    });

    it('should allow ADMIN to update Circle metadata', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-2',
        role: MemberRole.ADMIN,
      });

      mockPrisma.circle.update.mockResolvedValue({
        id: circleId,
        name: 'Admin Updated Name',
      });

      const result = await service.update(circleId, userId, { name: 'Admin Updated Name' });
      expect(result.success).toBe(true);
      expect(mockPrisma.circle.update).toHaveBeenCalled();
    });

    it('should allow regular MEMBER to update Circle chat info (name & avatar)', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-1',
        role: MemberRole.MEMBER,
      });

      mockPrisma.circle.update.mockResolvedValue({
        id: circleId,
        name: 'Member Updated Name',
      });

      const result = await service.update(circleId, userId, { name: 'Member Updated Name' });
      expect(result.success).toBe(true);
      expect(mockPrisma.circle.update).toHaveBeenCalled();
    });

    it('should forbid regular MEMBER from updating restricted settings (isPrivate, maxMembers)', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-1',
        role: MemberRole.MEMBER,
      });

      await expect(
        service.update(circleId, userId, { isPrivate: true }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should forbid ADMIN from updating restricted settings (isPrivate, maxMembers)', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-2',
        role: MemberRole.ADMIN,
      });

      await expect(
        service.update(circleId, userId, { isPrivate: true }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.update(circleId, userId, { maxMembers: 20 }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if OWNER sets maxMembers below current member count', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-1',
        role: MemberRole.OWNER,
      });
      mockPrisma.circleMember.count.mockResolvedValue(6);

      await expect(
        service.update(circleId, userId, { maxMembers: 5 }),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.circle.update).not.toHaveBeenCalled();
    });

    it('should allow regular MEMBER to update Circle themeColor', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-1',
        role: MemberRole.MEMBER,
      });
      mockPrisma.circle.update.mockResolvedValue({
        id: circleId,
        themeColor: 'ocean',
      });

      const result = await service.update(circleId, userId, { themeColor: 'ocean' });
      expect(result.success).toBe(true);
      expect(result.data.themeColor).toBe('ocean');
      expect(mockPrisma.circle.update).toHaveBeenCalled();
    });
  });

  describe('joinByInviteCode', () => {
    const userId = 'user-join-1';
    const inviteCode = '8F4B92A1';

    it('should successfully join a Circle using a valid invite code', async () => {
      mockPrisma.circle.findUnique.mockResolvedValue({
        id: 'circle-join-123',
        name: 'Nhóm Leo Núi',
        avatarUrl: null,
        inviteCode,
        isPrivate: false,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        members: [], // User is not yet a member
        _count: { members: 3 },
      });

      mockPrisma.circleMember.upsert.mockResolvedValue({
        id: 'member-new-1',
        circleId: 'circle-join-123',
        userId,
        role: MemberRole.MEMBER,
        status: MemberStatus.ACTIVE,
      });

      const result = await service.joinByInviteCode(userId, { inviteCode });

      expect(result.success).toBe(true);
      expect(result.data.id).toBe('circle-join-123');
      expect(result.data.memberCount).toBe(4);
      expect(mockPrisma.circleMember.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { circleId_userId: { circleId: 'circle-join-123', userId } },
          create: expect.objectContaining({
            circleId: 'circle-join-123',
            userId,
            role: MemberRole.MEMBER,
            status: MemberStatus.ACTIVE,
          }),
        }),
      );
    });

    it('should throw NotFoundException when invite code does not exist', async () => {
      mockPrisma.circle.findUnique.mockResolvedValue(null);

      await expect(
        service.joinByInviteCode(userId, { inviteCode: 'NONEXIST' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when user is already a member', async () => {
      mockPrisma.circle.findUnique.mockResolvedValue({
        id: 'circle-join-123',
        inviteCode,
        deletedAt: null,
        members: [{ id: 'm-existing', userId }],
        _count: { members: 2 },
      });

      await expect(
        service.joinByInviteCode(userId, { inviteCode }),
      ).rejects.toThrow(ConflictException);
    });

    it('should create a pending join request when Circle is private', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValue(null);
      mockPrisma.circle.findUnique.mockResolvedValue({
        id: 'circle-private-123',
        name: 'Nhóm Riêng Tư',
        inviteCode,
        isPrivate: true,
        deletedAt: null,
        members: [],
        _count: { members: 3 },
      });
      mockPrisma.circleJoinRequest.findUnique.mockResolvedValue(null);
      mockPrisma.circleJoinRequest.create.mockResolvedValue({
        id: 'req-1',
        circleId: 'circle-private-123',
        userId,
        status: 'PENDING',
      });

      const result = await service.joinByInviteCode(userId, { inviteCode });

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(202);
      expect(result.data.isPending).toBe(true);
      expect(mockPrisma.circleJoinRequest.create).toHaveBeenCalled();
      expect(mockPrisma.circleMember.create).not.toHaveBeenCalled();
    });

    it('should throw ConflictException if private circle join request is already pending', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValue(null);
      mockPrisma.circle.findUnique.mockResolvedValue({
        id: 'circle-private-123',
        inviteCode,
        isPrivate: true,
        deletedAt: null,
        members: [],
        _count: { members: 3 },
      });
      mockPrisma.circleJoinRequest.findUnique.mockResolvedValue({
        id: 'req-pending-1',
        circleId: 'circle-private-123',
        userId,
        status: 'PENDING',
      });

      await expect(
        service.joinByInviteCode(userId, { inviteCode }),
      ).rejects.toThrow(ConflictException);
    });

    it('AC-CIRCLE-002-01: should join successfully with custom invite and increment useCount', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValue({
        id: 'invite-cuid-1',
        circleId: 'circle-join-123',
        code: 'INVITE01',
        expiresAt: new Date(Date.now() + 100000),
        maxUses: 10,
        useCount: 2,
        circle: {
          id: 'circle-join-123',
          name: 'Nhóm Custom Invite',
          deletedAt: null,
          members: [],
          _count: { members: 2 },
        },
      });

      mockPrisma.$transaction.mockResolvedValue([]);

      const result = await service.joinByInviteCode(userId, { inviteCode: 'INVITE01' });

      expect(result.success).toBe(true);
      expect(result.data.id).toBe('circle-join-123');
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });

    it('AC-CIRCLE-002-01: should reject expired custom invite code', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValue({
        id: 'invite-expired-1',
        circleId: 'circle-join-123',
        code: 'EXPIRED1',
        expiresAt: new Date(Date.now() - 100000), // Expired!
        maxUses: 10,
        useCount: 2,
        circle: {
          id: 'circle-join-123',
          deletedAt: null,
          members: [],
        },
      });

      await expect(
        service.joinByInviteCode(userId, { inviteCode: 'EXPIRED1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('AC-CIRCLE-002-01: should reject custom invite that reached max uses', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValue({
        id: 'invite-maxed-1',
        circleId: 'circle-join-123',
        code: 'MAXEDOUT',
        expiresAt: null,
        maxUses: 5,
        useCount: 5, // Reached limit!
        circle: {
          id: 'circle-join-123',
          deletedAt: null,
          members: [],
        },
      });

      await expect(
        service.joinByInviteCode(userId, { inviteCode: 'MAXEDOUT' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('createCustomInviteCode (US-CIRCLE-002)', () => {
    const circleId = 'circle-1';
    const userId = 'user-owner';

    it('should allow OWNER or ADMIN to create custom invite code with expiry & max uses', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'member-owner',
        circleId,
        userId,
        role: MemberRole.OWNER,
      });

      mockPrisma.circleInvite.findUnique.mockResolvedValue(null);
      mockPrisma.circle.findUnique.mockResolvedValue(null);
      mockPrisma.circleInvite.create.mockResolvedValue({
        id: 'new-invite-id',
        circleId,
        code: 'TESTCODE',
        createdById: 'member-owner',
        expiresAt: expect.any(Date),
        maxUses: 20,
        useCount: 0,
      });

      const result = await service.createCustomInviteCode(circleId, userId, {
        expiresInDays: 7,
        maxUses: 20,
      });

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(201);
      expect(mockPrisma.circleInvite.create).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user is regular MEMBER', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'member-reg',
        circleId,
        userId,
        role: MemberRole.MEMBER,
      });

      await expect(
        service.createCustomInviteCode(circleId, userId, { maxUses: 10 }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('removeMember & leaveCircle (US-CIRCLE-002)', () => {
    const circleId = 'circle-1';
    const ownerId = 'user-owner';
    const memberId = 'member-regular';

    it('should allow OWNER to kick member', async () => {
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }) => {
        if (where.circleId_userId) {
          return Promise.resolve({ id: 'member-owner', role: MemberRole.OWNER, userId: ownerId });
        }
        if (where.id === memberId) {
          return Promise.resolve({ id: memberId, circleId, role: MemberRole.MEMBER });
        }
        return Promise.resolve(null);
      });
      mockPrisma.circleMember.update.mockResolvedValue({ id: memberId, status: MemberStatus.REMOVED });

      const result = await service.removeMember(circleId, ownerId, memberId);
      expect(result.success).toBe(true);
      expect(mockPrisma.circleMember.delete).not.toHaveBeenCalled();
      expect(mockPrisma.circleMember.update).toHaveBeenCalledWith({
        where: { id: memberId },
        data: expect.objectContaining({ status: MemberStatus.REMOVED, removedAt: expect.any(Date) }),
      });
    });

    it('should throw ForbiddenException if regular MEMBER tries to kick another member', async () => {
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }) => {
        if (where.circleId_userId) {
          return Promise.resolve({ id: 'member-regular-1', role: MemberRole.MEMBER, userId: 'user-regular' });
        }
        if (where.id === memberId) {
          return Promise.resolve({ id: memberId, circleId, role: MemberRole.MEMBER });
        }
        return Promise.resolve(null);
      });

      await expect(
        service.removeMember(circleId, 'user-regular', memberId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if caller tries to kick OWNER', async () => {
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }) => {
        if (where.circleId_userId) {
          return Promise.resolve({ id: 'member-owner', role: MemberRole.OWNER, userId: ownerId });
        }
        if (where.id === 'member-owner-2') {
          return Promise.resolve({ id: 'member-owner-2', circleId, role: MemberRole.OWNER });
        }
        return Promise.resolve(null);
      });

      await expect(
        service.removeMember(circleId, ownerId, 'member-owner-2'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('leaveCircle: should forbid OWNER from leaving if other members exist', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'member-owner',
        circleId,
        userId: ownerId,
        role: MemberRole.OWNER,
      });
      mockPrisma.circleMember.count.mockResolvedValue(3);

      await expect(
        service.leaveCircle(circleId, ownerId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('leaveCircle: should allow regular MEMBER to leave', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'member-regular',
        circleId,
        userId: 'user-regular',
        role: MemberRole.MEMBER,
      });
      mockPrisma.circleMember.update.mockResolvedValue({ id: 'member-regular', status: MemberStatus.LEFT });

      const result = await service.leaveCircle(circleId, 'user-regular');
      expect(result.success).toBe(true);
      expect(mockPrisma.circleMember.delete).not.toHaveBeenCalled();
      expect(mockPrisma.circleMember.update).toHaveBeenCalledWith({
        where: { id: 'member-regular' },
        data: expect.objectContaining({ status: MemberStatus.LEFT, leftAt: expect.any(Date) }),
      });
    });
  });

  describe('transferOwnership (US-CIRCLE-002)', () => {
    const circleId = 'circle-1';
    const ownerId = 'user-owner';
    const targetMemberId = 'member-target';

    it('should transfer OWNER role to target member and demote previous owner to MEMBER', async () => {
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }) => {
        if (where.circleId_userId) {
          return Promise.resolve({ id: 'member-owner', role: MemberRole.OWNER, userId: ownerId });
        }
        if (where.id === targetMemberId) {
          return Promise.resolve({ id: targetMemberId, circleId, role: MemberRole.MEMBER });
        }
        return Promise.resolve(null);
      });
      mockPrisma.$transaction.mockResolvedValue([]);

      const result = await service.transferOwnership(circleId, ownerId, targetMemberId);
      expect(result.success).toBe(true);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });
  });

  describe('joinRequests (US-CIRCLE-002)', () => {
    const circleId = 'circle-private';
    const userId = 'user-requester';
    const ownerId = 'user-owner';

    it('should submit join request for private circle', async () => {
      mockPrisma.circle.findUnique.mockResolvedValue({
        id: circleId,
        isPrivate: true,
        deletedAt: null,
        members: [],
      });
      mockPrisma.circleJoinRequest.findUnique.mockResolvedValue(null);
      mockPrisma.circleJoinRequest.create.mockResolvedValue({
        id: 'req-1',
        circleId,
        userId,
        status: 'PENDING',
      });

      const result = await service.requestToJoin(circleId, userId, { message: 'Xin tham gia nhóm ạ' });
      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(201);
      expect(mockPrisma.circleJoinRequest.create).toHaveBeenCalled();
    });

    it('should allow OWNER to review and approve join request', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-owner',
        circleId,
        userId: ownerId,
        role: MemberRole.OWNER,
      });
      mockPrisma.circleJoinRequest.findFirst.mockResolvedValue({
        id: 'req-1',
        circleId,
        userId: 'user-requester',
        status: 'PENDING',
      });
      mockPrisma.$transaction.mockResolvedValue([]);

      const result = await service.reviewJoinRequest(circleId, ownerId, 'req-1', { status: 'APPROVED' });
      expect(result.success).toBe(true);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });

    it('should allow OWNER to reject join request', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-owner',
        circleId,
        userId: ownerId,
        role: MemberRole.OWNER,
      });
      mockPrisma.circleJoinRequest.findFirst.mockResolvedValue({
        id: 'req-1',
        circleId,
        userId: 'user-requester',
        status: 'PENDING',
      });
      mockPrisma.circleJoinRequest.update.mockResolvedValue({
        id: 'req-1',
        status: 'REJECTED',
      });

      const result = await service.reviewJoinRequest(circleId, ownerId, 'req-1', { status: 'REJECTED' });
      expect(result.success).toBe(true);
      expect(mockPrisma.circleJoinRequest.update).toHaveBeenCalledWith({
        where: { id: 'req-1' },
        data: { status: 'REJECTED' },
      });
    });

    it('should throw ForbiddenException if regular MEMBER tries to review join request', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'm-regular',
        circleId,
        userId: 'user-regular',
        role: MemberRole.MEMBER,
      });

      await expect(
        service.reviewJoinRequest(circleId, 'user-regular', 'req-1', { status: 'APPROVED' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('updateMemberNickname', () => {
    const circleId = 'circle-nick-1';
    const callerId = 'user-caller-1';
    const targetMemberId = 'm-target-1';

    it('should update member nickname successfully', async () => {
      mockPrisma.circleMember.findUnique
        .mockResolvedValueOnce({ id: 'm-caller', circleId, userId: callerId, role: MemberRole.MEMBER })
        .mockResolvedValueOnce({ id: targetMemberId, circleId, userId: 'user-target' });

      mockPrisma.circleMember.update.mockResolvedValue({
        id: targetMemberId,
        userId: 'user-target',
        role: MemberRole.MEMBER,
        nickname: 'Superstar',
        joinedAt: new Date(),
        user: { id: 'user-target', email: 'target@test.com', profile: { displayName: 'Real Name' } },
      });

      const result = await service.updateMemberNickname(circleId, callerId, targetMemberId, 'Superstar');
      expect(result.success).toBe(true);
      expect(result.data.nickname).toBe('Superstar');
      expect(mockPrisma.circleMember.update).toHaveBeenCalledWith({
        where: { id: targetMemberId },
        data: { nickname: 'Superstar' },
        include: { user: { select: { id: true, email: true, profile: true } } },
      });
    });

    it('should clear nickname when given empty string or null so it defaults to user name', async () => {
      mockPrisma.circleMember.findUnique
        .mockResolvedValueOnce({ id: 'm-caller', circleId, userId: callerId, role: MemberRole.OWNER })
        .mockResolvedValueOnce({ id: targetMemberId, circleId, userId: 'user-target' });

      mockPrisma.circleMember.update.mockResolvedValue({
        id: targetMemberId,
        userId: 'user-target',
        role: MemberRole.MEMBER,
        nickname: null,
        joinedAt: new Date(),
        user: { id: 'user-target', email: 'target@test.com', profile: { displayName: 'Real Name' } },
      });

      const result = await service.updateMemberNickname(circleId, callerId, targetMemberId, '   ');
      expect(result.success).toBe(true);
      expect(result.data.nickname).toBeNull();
      expect(mockPrisma.circleMember.update).toHaveBeenCalledWith({
        where: { id: targetMemberId },
        data: { nickname: null },
        include: { user: { select: { id: true, email: true, profile: true } } },
      });
    });

    it('should throw ForbiddenException if caller is not in circle', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.updateMemberNickname(circleId, 'outsider-id', targetMemberId, 'Nick'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if target member is not found in circle', async () => {
      mockPrisma.circleMember.findUnique
        .mockResolvedValueOnce({ id: 'm-caller', circleId, userId: callerId })
        .mockResolvedValueOnce(null);

      await expect(
        service.updateMemberNickname(circleId, callerId, 'non-existent-member', 'Nick'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addMembers', () => {
    const circleId = 'circle-add-1';
    const callerId = 'user-caller-1';

    it('sends invitations without creating memberships', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce({
        id: 'm-caller',
        circleId,
        userId: callerId,
        role: MemberRole.MEMBER,
      });

      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: circleId,
        maxMembers: 10,
        deletedAt: null,
        _count: { members: 3 },
      });

      mockPrisma.circleMember.findMany.mockResolvedValueOnce([]); // no existing members

      const result = await service.addMembers(circleId, callerId, ['user-friend-1', 'user-friend-2']);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(['user-friend-1', 'user-friend-2']);
      expect(mockNotificationEvents.notifyCircleInvite).toHaveBeenCalledWith(
        callerId, circleId, ['user-friend-1', 'user-friend-2'],
      );
      expect(mockPrisma.circleMember.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if adding members exceeds maxMembers', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce({
        id: 'm-caller',
        circleId,
        userId: callerId,
        role: MemberRole.MEMBER,
      });

      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: circleId,
        maxMembers: 5,
        deletedAt: null,
        _count: { members: 4 },
      });

      mockPrisma.circleMember.findMany.mockResolvedValueOnce([]);

      await expect(
        service.addMembers(circleId, callerId, ['user-f1', 'user-f2']),
      ).rejects.toThrow(BadRequestException);
    });

    it('should default maxMembers: null to 50 and throw BadRequestException when 50 members exist', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce({
        id: 'm-caller',
        circleId,
        userId: callerId,
        role: MemberRole.MEMBER,
      });

      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: circleId,
        maxMembers: null,
        deletedAt: null,
        _count: { members: 50 },
      });

      mockPrisma.circleMember.findMany.mockResolvedValueOnce([]);

      await expect(
        service.addMembers(circleId, callerId, ['user-f1']),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if caller is not in circle', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.addMembers(circleId, 'outsider', ['user-f1']),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('acceptMemberInvitation', () => {
    beforeEach(() => {
      mockPrisma.$transaction.mockImplementationOnce((callback) => callback(mockPrisma));
    });

    it('looks up the invitation under the authenticated recipient before granting membership', async () => {
      mockPrisma.notification.findFirst.mockResolvedValueOnce({ targetId: 'circle-id' });
      mockPrisma.circle.findFirst.mockResolvedValueOnce({
        id: 'circle-id', name: 'Circle', members: [], _count: { members: 1 },
      });

      await service.acceptMemberInvitation('recipient-id', 'notification-id');

      expect(mockPrisma.notification.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({ id: 'notification-id', userId: 'recipient-id' }),
      });
      expect(mockPrisma.circleMember.create).toHaveBeenCalledWith({
        data: {
          circleId: 'circle-id',
          userId: 'recipient-id',
          role: MemberRole.MEMBER,
          status: MemberStatus.ACTIVE,
        },
      });
      expect(mockPrisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notification-id' },
        data: expect.objectContaining({ dedupeKey: null, isRead: true }),
      });
    });

    it('leaves the invitation pending when the Circle is full', async () => {
      mockPrisma.notification.findFirst.mockResolvedValueOnce({ targetId: 'circle-id' });
      mockPrisma.circle.findFirst.mockResolvedValueOnce({
        id: 'circle-id', members: [], maxMembers: 2, _count: { members: 2 },
      });

      await expect(service.acceptMemberInvitation('recipient-id', 'notification-id'))
        .rejects.toThrow(BadRequestException);
      expect(mockPrisma.circleMember.create).not.toHaveBeenCalled();
      expect(mockPrisma.notification.update).not.toHaveBeenCalled();
    });

    it('rejects an invitation that is unavailable to the authenticated user', async () => {
      mockPrisma.notification.findFirst.mockResolvedValueOnce(null);

      await expect(service.acceptMemberInvitation('other-user', 'notification-id'))
        .rejects.toThrow(NotFoundException);
      expect(mockPrisma.circleMember.create).not.toHaveBeenCalled();
    });
  });

  describe('deleteCircle (US-CIRCLE-004)', () => {
    const circleId = 'circle-del-1';
    const ownerId = 'user-owner-1';

    it('should allow OWNER to dissolve / delete circle', async () => {
      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: circleId,
        deletedAt: null,
        members: [{ id: 'm-owner', userId: ownerId, role: MemberRole.OWNER }],
      });
      mockPrisma.circle.update.mockResolvedValueOnce({ id: circleId, deletedAt: new Date() });

      const result = await service.deleteCircle(circleId, ownerId);
      expect(result.success).toBe(true);
      expect(mockPrisma.circle.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: circleId }, data: expect.objectContaining({ deletedAt: expect.any(Date) }) }),
      );
    });

    it('should reject non-OWNER from deleting circle', async () => {
      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: circleId,
        deletedAt: null,
        members: [{ id: 'm-mem', userId: 'user-member-1', role: MemberRole.MEMBER }],
      });

      await expect(service.deleteCircle(circleId, 'user-member-1')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('createReport (US-ADMIN-001)', () => {
    const circleId = 'circle-rep-1';
    const reporterId = 'user-rep-1';

    it('should allow circle member to submit a report', async () => {
      mockModeration.report.mockResolvedValueOnce({ id: 'rep-123' });

      const result = await service.createReport(circleId, reporterId, { targetType: 'CIRCLE', reason: 'spam', details: 'Spamming links' });
      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(201);
      expect(mockModeration.report).toHaveBeenCalledWith(reporterId, {
        kind: 'CIRCLE', circleId, targetId: circleId, reason: 'SPAM', note: 'Spamming links', context: [],
      });
    });
  });

  describe('getInvitePreview', () => {
    it('returns only minimal public metadata for a valid standard invite code', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        name: 'Nhóm Du Lịch',
        avatarUrl: 'https://cdn.example.com/a.jpg',
        isPrivate: true,
        maxMembers: 20,
        deletedAt: null,
        _count: { members: 5 },
      });

      const res = await service.getInvitePreview('https://circle.app/join/abc123');
      expect(res.success).toBe(true);
      expect(res.data).toEqual({
        name: 'Nhóm Du Lịch',
        avatarUrl: 'https://cdn.example.com/a.jpg',
        memberCount: 5,
        maxMembers: 20,
        isPrivate: true,
        isFull: false,
      });
      expect(Object.keys(res.data).sort()).toEqual([
        'avatarUrl',
        'isFull',
        'isPrivate',
        'maxMembers',
        'memberCount',
        'name',
      ]);
    });

    it('returns membershipStatus ACTIVE and circleId for an existing member even when circle is full', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: 'circle-full',
        name: 'Full Group',
        avatarUrl: null,
        isPrivate: true,
        maxMembers: 5,
        deletedAt: null,
        _count: { members: 5 },
      });
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce({ status: 'ACTIVE' });

      const res = await service.getInvitePreview('FULL5555', 'vi', 'user-1');
      expect(res.data).toEqual({
        name: 'Full Group',
        avatarUrl: null,
        memberCount: 5,
        maxMembers: 5,
        isPrivate: true,
        isFull: true,
        membershipStatus: 'ACTIVE',
        circleId: 'circle-full',
      });
    });

    it('returns membershipStatus PENDING without circleId for a pending join request', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: 'circle-priv',
        name: 'Private Group',
        avatarUrl: null,
        isPrivate: true,
        maxMembers: 10,
        deletedAt: null,
        _count: { members: 3 },
      });
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circleJoinRequest.findUnique.mockResolvedValueOnce({ status: 'PENDING' });

      const res = await service.getInvitePreview('PRIV1234', 'vi', 'user-2');
      expect(res.data).toEqual({
        name: 'Private Group',
        avatarUrl: null,
        memberCount: 3,
        maxMembers: 10,
        isPrivate: true,
        isFull: false,
        membershipStatus: 'PENDING',
      });
    });

    it('rejects invalid or deleted invite codes with NotFoundException', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circle.findUnique.mockResolvedValueOnce(null);

      await expect(service.getInvitePreview('NOTFOUND')).rejects.toThrow(NotFoundException);
    });

    it('rejects custom invite codes that reached maxUses with BadRequestException', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce({
        expiresAt: null,
        maxUses: 3,
        useCount: 3,
        circle: {
          name: 'Maxed Group',
          avatarUrl: null,
          isPrivate: false,
          maxMembers: 50,
          deletedAt: null,
          _count: { members: 2 },
        },
      });

      await expect(service.getInvitePreview('MAXED111')).rejects.toThrow(BadRequestException);
    });

    it('rejects expired custom invite codes with BadRequestException', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce({
        expiresAt: new Date(Date.now() - 60_000),
        maxUses: null,
        useCount: 0,
        circle: {
          name: 'Expired Group',
          avatarUrl: null,
          isPrivate: false,
          maxMembers: 50,
          deletedAt: null,
          _count: { members: 2 },
        },
      });

      await expect(service.getInvitePreview('EXPIRED1')).rejects.toThrow(BadRequestException);
    });

    it('rejects full circles with BadRequestException', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        name: 'Full Group',
        avatarUrl: null,
        isPrivate: false,
        maxMembers: 5,
        deletedAt: null,
        _count: { members: 5 },
      });

      await expect(service.getInvitePreview('FULL5555')).rejects.toThrow(BadRequestException);
    });
  });

  describe('G2/K4/J2 caching and home-summary', () => {
    it('G2: caches active role with jittered TTL and negative-caches non-members for 30-60s', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);

      const nonMember = await service.getCachedMemberRole('c1', 'outsider');
      expect(nonMember).toBeNull();
      expect(mockRedis.set).toHaveBeenCalledWith(
        'circle:c1:member:outsider:role',
        '__NONE__',
        expect.any(Number),
      );
      const negTtl = mockRedis.set.mock.calls[0][2];
      expect(negTtl).toBeGreaterThanOrEqual(30);
      expect(negTtl).toBeLessThanOrEqual(60);

      mockRedis.get.mockResolvedValueOnce('__NONE__');
      const cachedNeg = await service.getCachedMemberRole('c1', 'outsider');
      expect(cachedNeg).toBeNull();
      expect(mockPrisma.circleMember.findUnique).toHaveBeenCalledTimes(1);

      mockRedis.get.mockResolvedValueOnce(null);
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce({ role: MemberRole.ADMIN, status: MemberStatus.ACTIVE });
      const role = await service.getCachedMemberRole('c1', 'admin-1');
      expect(role).toBe(MemberRole.ADMIN);
    });

    it('K4: serves findUserCircles from Redis cache when warm', async () => {
      const cachedCircles = [{ id: 'c1', name: 'Cached Circle', role: MemberRole.OWNER, memberCount: 3, channels: [] }];
      mockRedis.get.mockResolvedValueOnce(JSON.stringify(cachedCircles));

      const res = await service.findUserCircles('user-1');
      expect(res.data).toEqual(cachedCircles);
      expect(mockPrisma.circle.findMany).not.toHaveBeenCalled();
    });

    it('J2: aggregates upcoming events, active polls, active calls, active wheels, and unread counts in getHomeSummary', async () => {
      const mockTools = {
        getActiveLiveWheelSnapshot: jest.fn().mockReturnValue({
          id: 'wheel-1',
          circleId: 'c1',
          wheelTitle: 'Lunch?',
          startedAt: Date.now(),
          durationMs: 60000,
          stageStatus: 'spinning',
        }),
      };
      const bffPrisma: any = {
        ...mockPrisma,
        calendarEvent: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'ev-1',
              circleId: 'c1',
              createdById: 'm1',
              eventType: 'EVENT',
              eventTitle: 'Dinner',
              description: null,
              location: null,
              startTime: new Date('2026-12-08T12:00:00.000Z'),
              endTime: null,
              reminderTime: null,
              isAllDay: false,
              isCancelled: false,
              createdAt: new Date('2026-12-07T00:00:00.000Z'),
              creator: null,
              rsvps: [
                {
                  id: 'r1',
                  status: 'GOING',
                  createdAt: new Date('2026-12-07T00:00:00.000Z'),
                  updatedAt: new Date('2026-12-07T00:00:00.000Z'),
                },
              ],
            },
          ]),
        },
        groupPoll: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'poll-1',
              circleId: 'c1',
              createdById: 'm1',
              question: 'Where?',
              isMultipleChoice: false,
              isAnonymous: false,
              deadline: null,
              isClosed: false,
              createdAt: new Date('2026-12-07T00:00:00.000Z'),
              options: [{ id: 'opt-1', pollId: 'poll-1', optionText: 'Cafe', orderIndex: 0 }],
              votes: [
                {
                  id: 'v1',
                  pollId: 'poll-1',
                  optionId: 'opt-1',
                  memberId: 'm1',
                  votedAt: new Date(),
                  member: { userId: 'user-1' },
                },
              ],
            },
          ]),
        },
        callSession: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'call-1',
              circleId: 'c1',
              callType: 'AUDIO',
              status: 'ACTIVE',
              startedAt: new Date('2026-12-07T10:00:00.000Z'),
              endedAt: null,
            },
          ]),
        },
        notification: {
          findMany: jest.fn().mockResolvedValue([{ id: 'n1', metadata: { circleId: 'c1' } }]),
          count: jest.fn().mockResolvedValue(2),
        },
        liveLocationShare: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'loc-1', circleId: 'c1', updatedAt: new Date('2026-12-07T09:00:00.000Z') },
            { id: 'loc-2', circleId: 'c1', updatedAt: '2026-12-07T09:05:00.000Z' },
          ]),
        },
      };
      const bffService = new CirclesService(
        bffPrisma,
        mockRedis as any,
        mockModeration as any,
        undefined,
        mockNotificationEvents as any,
        mockTools as any,
      );
      const cachedCircles = JSON.stringify([
        { id: 'c1', name: 'Alpha', avatarUrl: null, themeColor: 'sage', role: MemberRole.OWNER, memberCount: 4, channels: [] },
      ]);

      mockRedis.get.mockResolvedValueOnce(cachedCircles).mockResolvedValueOnce(cachedCircles)
        .mockResolvedValueOnce(cachedCircles).mockResolvedValueOnce(cachedCircles);
      const [summary, sameAccount] = await Promise.all([
        bffService.getHomeSummary('user-1'),
        bffService.getHomeSummary('user-1'),
        bffService.getHomeSummary('user-2'),
      ]);
      expect(sameAccount.data).toEqual(summary.data);
      expect(bffPrisma.notification.count).toHaveBeenCalledTimes(2);
      await bffService.getHomeSummary('user-1');
      expect(bffPrisma.notification.count).toHaveBeenCalledTimes(3);
      expect(summary.success).toBe(true);
      expect(summary.data.totalUnreadCount).toBe(2);
      expect(summary.data.circles).toHaveLength(1);
      expect(summary.data.circles[0]).toMatchObject({
        circleId: 'c1',
        unreadCount: 1,
        activeCall: { id: 'call-1', callType: 'AUDIO' },
        activeWheel: { id: 'wheel-1' },
      });
      expect(summary.data.circles[0]!.upcomingEvents).toHaveLength(1);
      expect(summary.data.circles[0]!.activePolls).toHaveLength(1);
    });

    it('returns empty circles with totalUnreadCount when user has no circles', async () => {
      const emptyPrisma: any = {
        circle: { findMany: jest.fn().mockResolvedValue([]) },
        notification: { count: jest.fn().mockResolvedValue(3) },
      };
      const emptyService = new CirclesService(emptyPrisma, mockRedis as any, mockModeration as any);
      mockRedis.get.mockResolvedValueOnce(null);
      const summary = await emptyService.getHomeSummary('user-empty');
      expect(summary.data).toEqual({ circles: [], totalUnreadCount: 3 });
    });

    it('computes unreadChatCount and unreadMomentCount with timestamp fallbacks and 999 cap', async () => {
      const joinedAt = new Date('2026-12-01T00:00:00.000Z');
      const clearedChatAt = new Date('2026-12-02T00:00:00.000Z');
      const lastReadChatAt = new Date('2026-12-03T00:00:00.000Z');
      const lastViewedMomentsAt = new Date('2026-12-04T00:00:00.000Z');
      const messageCount = jest.fn().mockResolvedValueOnce(1200).mockResolvedValueOnce(3);
      const momentCount = jest.fn().mockResolvedValueOnce(5).mockResolvedValueOnce(1500);
      const seenPrisma: any = {
        circleMember: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'm1', circleId: 'c1', joinedAt, clearedChatAt, lastReadChatAt: null, lastViewedMomentsAt: null },
            { id: 'm2', circleId: 'c2', joinedAt, clearedChatAt: null, lastReadChatAt, lastViewedMomentsAt },
          ]),
        },
        message: { count: messageCount },
        moment: { count: momentCount },
        callSession: { findMany: jest.fn().mockResolvedValue([]) },
        notification: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
        liveLocationShare: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const seenService = new CirclesService(seenPrisma, mockRedis as any, mockModeration as any);
      mockRedis.get.mockResolvedValueOnce(JSON.stringify([
        { id: 'c1', name: 'One', avatarUrl: null, themeColor: 'sage', role: MemberRole.OWNER, memberCount: 2, channels: [] },
        { id: 'c2', name: 'Two', avatarUrl: null, themeColor: 'sage', role: MemberRole.MEMBER, memberCount: 2, channels: [] },
      ]));

      const summary = await seenService.getHomeSummary('user-seen');
      expect(summary.data.circles[0]).toMatchObject({ circleId: 'c1', unreadChatCount: 999, unreadMomentCount: 5 });
      expect(summary.data.circles[1]).toMatchObject({ circleId: 'c2', unreadChatCount: 3, unreadMomentCount: 999 });
    });
  });

  describe('markCircleSeen', () => {
    it('rejects invalid scope values', async () => {
      await expect(service.markCircleSeen('c1', 'u1', 'invalid' as any, 'en')).rejects.toThrow(BadRequestException);
    });

    it('rejects non-active members', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);
      await expect(service.markCircleSeen('c1', 'u1', 'chat', 'en')).rejects.toThrow(ForbiddenException);
    });

    it('updates lastReadChatAt for chat scope and lastViewedMomentsAt for moments scope', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({ id: 'm1', status: MemberStatus.ACTIVE });
      mockPrisma.circleMember.update.mockResolvedValue({});

      const chatRes = await service.markCircleSeen('c1', 'u1', 'chat', 'en');
      expect(chatRes.data).toMatchObject({ circleId: 'c1', scope: 'chat' });
      expect(mockPrisma.circleMember.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'm1' },
          data: expect.objectContaining({ lastReadChatAt: expect.any(Date) }),
        }),
      );

      const momentsRes = await service.markCircleSeen('c1', 'u1', 'moments', 'en');
      expect(momentsRes.data).toMatchObject({ circleId: 'c1', scope: 'moments' });
      expect(mockPrisma.circleMember.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'm1' },
          data: expect.objectContaining({ lastViewedMomentsAt: expect.any(Date) }),
        }),
      );
    });
  });

  describe('getInvitePreview with viewerUserId', () => {
    it('returns ACTIVE membershipStatus and circleId even when circle is full (default invite code)', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: 'c-full',
        name: 'Full Circle',
        avatarUrl: null,
        isPrivate: true,
        maxMembers: 5,
        deletedAt: null,
        _count: { members: 5 },
      });
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce({ status: MemberStatus.ACTIVE });

      const res = await service.getInvitePreview('FULLCODE', 'en', 'u-member');
      expect(res.data).toMatchObject({
        isFull: true,
        membershipStatus: 'ACTIVE',
        circleId: 'c-full',
      });
    });

    it('returns PENDING membershipStatus without circleId when viewer has a pending join request', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circle.findUnique.mockResolvedValueOnce({
        id: 'c-priv',
        name: 'Private',
        avatarUrl: null,
        isPrivate: true,
        maxMembers: 10,
        deletedAt: null,
        _count: { members: 2 },
      });
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circleJoinRequest.findUnique.mockResolvedValueOnce({ status: 'PENDING' });

      const res = await service.getInvitePreview('PRIVCODE', 'en', 'u-pending');
      expect(res.data).toMatchObject({
        isFull: false,
        membershipStatus: 'PENDING',
      });
      expect(res.data.circleId).toBeUndefined();
    });

    it('returns NONE membershipStatus on custom invite for non-member and blocks when full', async () => {
      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce({
        expiresAt: null,
        maxUses: null,
        useCount: 0,
        circle: {
          id: 'c-cust',
          name: 'Custom',
          avatarUrl: null,
          isPrivate: false,
          maxMembers: 10,
          deletedAt: null,
          _count: { members: 3 },
        },
      });
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circleJoinRequest.findUnique.mockResolvedValueOnce(null);
      const okRes = await service.getInvitePreview('CUSTCODE', 'en', 'u-new');
      expect(okRes.data.membershipStatus).toBe('NONE');
      expect(okRes.data.circleId).toBeUndefined();

      mockPrisma.circleInvite.findUnique.mockResolvedValueOnce({
        expiresAt: null,
        maxUses: null,
        useCount: 0,
        circle: {
          id: 'c-cust-full',
          name: 'Custom Full',
          avatarUrl: null,
          isPrivate: false,
          maxMembers: 5,
          deletedAt: null,
          _count: { members: 5 },
        },
      });
      mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);
      mockPrisma.circleJoinRequest.findUnique.mockResolvedValueOnce(null);
      await expect(service.getInvitePreview('CUSTFULL', 'en', 'u-new')).rejects.toThrow(BadRequestException);
    });
  });

  describe('joinByInviteCode validation', () => {
    it('throws NotFoundException when invite code is empty after extraction', async () => {
      await expect(service.joinByInviteCode('u1', { inviteCode: '   ' }, 'en')).rejects.toThrow(NotFoundException);
    });
  });
});
