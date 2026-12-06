import { ForbiddenException } from '@nestjs/common';
import { CircleMembershipAction, MemberRole, MemberStatus } from '@prisma/client';
import { CirclesService } from './circles.service';
import { ChatService } from '../chat/chat.service';
import { ChatGateway } from '../chat/chat.gateway';
import { MomentsService } from '../moments/moments.service';
import { CircleToolsService } from '../circle-tools/circle-tools.service';

/**
 * Automated verification of all 10 Circle membership data-access rules:
 * 1. New member views Moments & Chat messages created before joining.
 * 2. New member views Albums, Calendar events, and Circle tools created before joining.
 * 3. Removed member (REMOVED) cannot access Circle data APIs.
 * 4. Left member (LEFT) cannot access Circle data APIs.
 * 5. Removed/Left member cannot receive WebSocket data (rooms revoked + events blocked).
 * 6. Re-added member views all historical data (including clearedChatAt reset).
 * 7. Re-added member views data created during absence.
 * 8. Re-adding restores the existing CircleMember record without duplicating membership or data.
 * 9. Data created by a removed/left member is preserved (no hard delete / cascade).
 * 10. Other ACTIVE members remain unaffected when a member leaves or is removed.
 */
describe('Circle Membership Data Access Rules (10 Scenarios)', () => {
  const circleId = 'circle-main';
  const channelId = 'channel-general';
  const ownerId = 'user-owner';
  const bobId = 'user-bob';
  const carolId = 'user-carol';

  const makeMockPrisma = () => ({
    circle: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    circleMember: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    circleMembershipHistory: {
      create: jest.fn(),
    },
    circleInvite: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    circleJoinRequest: {
      updateMany: jest.fn(),
    },
    notification: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    channel: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    message: {
      findMany: jest.fn(),
    },
    moment: {
      findMany: jest.fn(),
    },
    sharedAlbum: {
      findMany: jest.fn(),
    },
    calendarEvent: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  });

  const makeServices = (prisma: any, chatGateway?: any) => {
    const redis = { get: jest.fn(), set: jest.fn(), del: jest.fn() } as any;
    const moderation = { report: jest.fn() } as any;
    const notificationEvents = {
      notifyCircleInvite: jest.fn(),
      notifyCircle: jest.fn(),
      notifyDirectUser: jest.fn(),
    } as any;
    const gateway = chatGateway ?? {
      revokeUserFromCircle: jest.fn(),
      grantUserToCircle: jest.fn(),
      emitCircleMembersUpdated: jest.fn(),
      broadcastCircleTheme: jest.fn(),
    };
    const circlesService = new CirclesService(prisma, redis, moderation, gateway, notificationEvents);
    const chatService = new ChatService(prisma, gateway, notificationEvents);
    const momentsService = new MomentsService(prisma, gateway, notificationEvents);
    const toolsService = new CircleToolsService(prisma, gateway, notificationEvents);
    return { circlesService, chatService, momentsService, toolsService, gateway };
  };

  it('1 & 2. New ACTIVE member views Moments, Messages, Albums, and Calendar events created before joining', async () => {
    const prisma = makeMockPrisma();
    const { chatService, momentsService, toolsService } = makeServices(prisma);

    const joinedAt = new Date('2026-12-05T10:00:00.000Z');
    const createdBeforeJoin = new Date('2026-12-01T10:00:00.000Z');
    const activeNewMember = {
      id: 'cm-carol',
      circleId,
      userId: carolId,
      role: MemberRole.MEMBER,
      status: MemberStatus.ACTIVE,
      clearedChatAt: null,
      joinedAt,
      user: { id: carolId, email: 'carol@example.com', profile: { displayName: 'Carol' } },
    };

    prisma.channel.findUnique.mockResolvedValue({ id: channelId, circleId });
    prisma.circleMember.findUnique.mockResolvedValue(activeNewMember);
    prisma.circleMember.findFirst.mockResolvedValue(activeNewMember);
    prisma.message.findMany.mockResolvedValue([
      {
        id: 'msg-old',
        channelId,
        memberId: 'cm-owner',
        content: 'Old message before Carol joined',
        type: 'TEXT',
        sentAt: createdBeforeJoin,
        updatedAt: createdBeforeJoin,
        sender: {
          id: 'cm-owner',
          userId: ownerId,
          role: MemberRole.OWNER,
          joinedAt: createdBeforeJoin,
          updatedAt: createdBeforeJoin,
          user: {
            id: ownerId,
            email: 'owner@example.com',
            createdAt: createdBeforeJoin,
            updatedAt: createdBeforeJoin,
            profile: { displayName: 'Owner', updatedAt: createdBeforeJoin },
          },
        },
        reactions: [],
        receipts: [],
      },
    ]);
    prisma.moment.findMany.mockResolvedValue([
      {
        id: 'moment-old',
        authorId: ownerId,
        photoUrl: 'https://example.com/p.jpg',
        mediaType: 'IMAGE',
        caption: 'Old moment',
        capturedAt: createdBeforeJoin,
        createdAt: createdBeforeJoin,
        updatedAt: createdBeforeJoin,
        author: {
          id: ownerId,
          email: 'owner@example.com',
          createdAt: createdBeforeJoin,
          updatedAt: createdBeforeJoin,
          profile: { displayName: 'Owner', updatedAt: createdBeforeJoin },
        },
        visibilities: [
          {
            id: 'vis-1',
            momentId: 'moment-old',
            circleId,
            createdAt: createdBeforeJoin,
            circle: { id: circleId, name: 'Group', handle: 'group' },
          },
        ],
        reactions: [],
      },
    ]);
    prisma.sharedAlbum.findMany.mockResolvedValue([
      {
        id: 'album-old',
        circleId,
        name: 'Trip 2025',
        createdAt: createdBeforeJoin,
        photos: [],
        _count: { photos: 0 },
      },
    ]);
    prisma.calendarEvent.findMany.mockResolvedValue([
      {
        id: 'event-old',
        circleId,
        title: 'Old Event',
        startTime: createdBeforeJoin,
        createdAt: createdBeforeJoin,
        rsvps: [],
      },
    ]);

    const chatRes = await chatService.getChannelMessages(carolId, channelId, { limit: 20 });
    expect(chatRes.data.messages).toHaveLength(1);
    expect(chatRes.data.messages[0]?.id).toBe('msg-old');
    // Verify no joinedAt filter was applied to messages query
    expect(prisma.message.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { channelId } }),
    );

    const moments = await momentsService.getByCircle(carolId, circleId);
    expect(moments).toHaveLength(1);
    expect(moments[0]?.id).toBe('moment-old');

    const albums = await toolsService.getAlbums(circleId, carolId);
    expect(albums).toHaveLength(1);
    expect(albums[0]?.id).toBe('album-old');

    const events = await toolsService.getCalendarEvents(circleId, carolId);
    expect(events).toHaveLength(1);
    expect(events[0]?.id).toBe('event-old');
  });

  it('3 & 4. REMOVED and LEFT members cannot access Circle, Chat, Moments, or Circle Tools APIs', async () => {
    for (const status of [MemberStatus.REMOVED, MemberStatus.LEFT]) {
      const prisma = makeMockPrisma();
      const { circlesService, chatService, momentsService, toolsService } = makeServices(prisma);

      const inactiveMember = {
        id: 'cm-bob',
        circleId,
        userId: bobId,
        role: MemberRole.MEMBER,
        status,
      };

      prisma.circle.findFirst.mockResolvedValue({
        id: circleId,
        name: 'Group',
        handle: 'group',
        isPrivate: false,
        members: [],
        channels: [],
        _count: { members: 1 },
      });
      prisma.channel.findUnique.mockResolvedValue({ id: channelId, circleId });
      prisma.circleMember.findUnique.mockResolvedValue(inactiveMember);
      prisma.circleMember.findFirst.mockResolvedValue(null); // filtered by status: ACTIVE

      await expect(circlesService.findByIdOrHandle(circleId, bobId)).rejects.toThrow(ForbiddenException);
      await expect(chatService.getChannelMessages(bobId, channelId, { limit: 20 })).rejects.toThrow(ForbiddenException);
      await expect(momentsService.getByCircle(bobId, circleId)).rejects.toThrow(ForbiddenException);
      await expect(toolsService.getAlbums(circleId, bobId)).rejects.toThrow(ForbiddenException);
    }
  });

  it('5. Removed/Left member has WebSocket rooms revoked and cannot join or emit to Circle/Channel rooms', async () => {
    const prisma = makeMockPrisma();
    const jwtService = {} as any;
    const configService = {} as any;
    const gateway = new ChatGateway(jwtService, configService, prisma as any);

    const socketRooms = new Set([
      'sock-bob',
      `user:${bobId}`,
      `circle:${circleId}`,
      `channel:${channelId}`,
    ]);
    const mockSocket = {
      id: 'sock-bob',
      data: { userId: bobId },
      rooms: socketRooms,
      leave: jest.fn((room: string) => socketRooms.delete(room)),
      join: jest.fn((room: string) => socketRooms.add(room)),
      to: jest.fn(() => ({ emit: jest.fn() })),
    };
    const emitMock = jest.fn();
    gateway.server = {
      in: jest.fn(() => ({ fetchSockets: jest.fn().mockResolvedValue([mockSocket]) })),
      to: jest.fn(() => ({ emit: emitMock })),
    } as any;

    prisma.channel.findMany.mockResolvedValue([{ id: channelId }]);

    await gateway.revokeUserFromCircle(circleId, bobId);

    expect(mockSocket.leave).toHaveBeenCalledWith(`circle:${circleId}`);
    expect(mockSocket.leave).toHaveBeenCalledWith(`channel:${channelId}`);
    expect(emitMock).toHaveBeenCalledWith('circle:membership-revoked', {
      circleId,
      reason: 'REMOVED',
    });

    // Attempt to re-join channel room after removal -> rejected
    prisma.channel.findUnique.mockResolvedValue({
      id: channelId,
      circle: { members: [] }, // ACTIVE query returns empty
    });
    const joinResult = await gateway.handleJoinChannel(mockSocket as any, { channelId });
    expect(joinResult).toEqual({ success: false, error: 'Not a member of this circle' });

    // Attempt to emit typing after room revocation -> ignored
    gateway.handleTyping(mockSocket as any, { channelId, isTyping: true });
    expect(mockSocket.to).not.toHaveBeenCalled();

    // Attempt to broadcast circle theme after removal -> ignored
    prisma.circleMember.findFirst.mockResolvedValue(null);
    await gateway.handleUpdateCircleTheme(mockSocket as any, { circleId, themeColor: 'ocean' });
    expect(emitMock).toHaveBeenCalledTimes(1); // Only the earlier membership-revoked event
  });

  it('6, 7 & 8. Re-added member restores existing CircleMember (no duplicate), resets clearedChatAt, records REJOINED, and views old + absence data', async () => {
    const prisma = makeMockPrisma();
    const { circlesService, chatService, gateway } = makeServices(prisma);

    prisma.$transaction.mockImplementationOnce((cb: any) => cb(prisma));
    prisma.notification.findFirst.mockResolvedValueOnce({ targetId: circleId });
    prisma.circle.findFirst.mockResolvedValueOnce({
      id: circleId,
      name: 'Group',
      handle: 'group',
      avatarUrl: null,
      inviteCode: 'CODE1234',
      isPrivate: false,
      maxMembers: 50,
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [{ id: 'cm-bob', status: MemberStatus.REMOVED }],
      _count: { members: 1 },
    });

    await circlesService.acceptMemberInvitation(bobId, 'notif-reinvite');

    // Restores existing CircleMember instead of creating a duplicate row
    expect(prisma.circleMember.create).not.toHaveBeenCalled();
    expect(prisma.circleMember.update).toHaveBeenCalledWith({
      where: { id: 'cm-bob' },
      data: {
        role: MemberRole.MEMBER,
        status: MemberStatus.ACTIVE,
        leftAt: null,
        removedAt: null,
        clearedChatAt: null,
      },
    });
    expect(prisma.circleMembershipHistory.create).toHaveBeenCalledWith({
      data: {
        circleId,
        userId: bobId,
        action: CircleMembershipAction.REJOINED,
        actorId: bobId,
      },
    });
    expect(gateway.grantUserToCircle).toHaveBeenCalledWith(circleId, bobId);

    // Now Bob (ACTIVE, clearedChatAt: null) fetches messages -> sees both old & during-absence messages
    prisma.channel.findUnique.mockResolvedValue({ id: channelId, circleId });
    prisma.circleMember.findUnique.mockResolvedValue({
      id: 'cm-bob',
      circleId,
      userId: bobId,
      role: MemberRole.MEMBER,
      status: MemberStatus.ACTIVE,
      clearedChatAt: null,
      joinedAt: new Date('2026-12-01T00:00:00.000Z'),
    });
    prisma.message.findMany.mockResolvedValue([
      {
        id: 'msg-during-absence',
        channelId,
        memberId: 'cm-owner',
        content: 'Sent while Bob was removed',
        type: 'TEXT',
        sentAt: new Date('2026-12-04T00:00:00.000Z'),
        updatedAt: new Date('2026-12-04T00:00:00.000Z'),
        sender: {
          id: 'cm-owner',
          userId: ownerId,
          role: MemberRole.OWNER,
          joinedAt: new Date('2026-12-01T00:00:00.000Z'),
          updatedAt: new Date('2026-12-01T00:00:00.000Z'),
          user: {
            id: ownerId,
            email: 'owner@example.com',
            createdAt: new Date('2026-12-01T00:00:00.000Z'),
            updatedAt: new Date('2026-12-01T00:00:00.000Z'),
            profile: { displayName: 'Owner', updatedAt: new Date('2026-12-01T00:00:00.000Z') },
          },
        },
        reactions: [],
        receipts: [],
      },
      {
        id: 'msg-before-removal',
        channelId,
        memberId: 'cm-bob',
        content: 'Bob original message',
        type: 'TEXT',
        sentAt: new Date('2026-12-02T00:00:00.000Z'),
        updatedAt: new Date('2026-12-02T00:00:00.000Z'),
        sender: {
          id: 'cm-bob',
          userId: bobId,
          role: MemberRole.MEMBER,
          joinedAt: new Date('2026-12-01T00:00:00.000Z'),
          updatedAt: new Date('2026-12-01T00:00:00.000Z'),
          user: {
            id: bobId,
            email: 'bob@example.com',
            createdAt: new Date('2026-12-01T00:00:00.000Z'),
            updatedAt: new Date('2026-12-01T00:00:00.000Z'),
            profile: { displayName: 'Bob', updatedAt: new Date('2026-12-01T00:00:00.000Z') },
          },
        },
        reactions: [],
        receipts: [],
      },
    ]);

    const res = await chatService.getChannelMessages(bobId, channelId, { limit: 20 });
    expect(res.data.messages.map((m) => m.id)).toEqual(['msg-before-removal', 'msg-during-absence']);
  });

  it('9 & 10. Removing or leaving preserves member data (no hard delete) and does not affect other ACTIVE members', async () => {
    const prisma = makeMockPrisma();
    const { circlesService, chatService, gateway } = makeServices(prisma);

    prisma.circleMember.findUnique.mockImplementation(({ where }: any) => {
      if (where.circleId_userId?.userId === ownerId) {
        return Promise.resolve({
          id: 'cm-owner',
          circleId,
          userId: ownerId,
          role: MemberRole.OWNER,
          status: MemberStatus.ACTIVE,
          clearedChatAt: null,
        });
      }
      if (where.id === 'cm-bob') {
        return Promise.resolve({
          id: 'cm-bob',
          circleId,
          userId: bobId,
          role: MemberRole.MEMBER,
          status: MemberStatus.ACTIVE,
        });
      }
      return Promise.resolve(null);
    });

    await circlesService.removeMember(circleId, ownerId, 'cm-bob');

    // Soft-removed (never hard-deleted, so messages/events/sheets created by Bob are preserved)
    expect(prisma.circleMember.delete).not.toHaveBeenCalled();
    expect(prisma.circleMember.update).toHaveBeenCalledWith({
      where: { id: 'cm-bob' },
      data: expect.objectContaining({ status: MemberStatus.REMOVED, removedAt: expect.any(Date) }),
    });
    expect(gateway.revokeUserFromCircle).toHaveBeenCalledWith(circleId, bobId, 'REMOVED', undefined);

    // Owner (another ACTIVE member) still reads Bob's preserved messages seamlessly
    prisma.channel.findUnique.mockResolvedValue({ id: channelId, circleId });
    prisma.message.findMany.mockResolvedValue([
      {
        id: 'msg-by-bob',
        channelId,
        memberId: 'cm-bob',
        content: 'Still intact after Bob was removed',
        type: 'TEXT',
        sentAt: new Date('2026-12-03T00:00:00.000Z'),
        updatedAt: new Date('2026-12-03T00:00:00.000Z'),
        sender: {
          id: 'cm-bob',
          userId: bobId,
          role: MemberRole.MEMBER,
          status: MemberStatus.REMOVED,
          joinedAt: new Date('2026-12-01T00:00:00.000Z'),
          updatedAt: new Date('2026-12-03T00:00:00.000Z'),
          user: {
            id: bobId,
            email: 'bob@example.com',
            createdAt: new Date('2026-12-01T00:00:00.000Z'),
            updatedAt: new Date('2026-12-01T00:00:00.000Z'),
            profile: { displayName: 'Bob', updatedAt: new Date('2026-12-01T00:00:00.000Z') },
          },
        },
        reactions: [],
        receipts: [],
      },
    ]);

    const ownerMessages = await chatService.getChannelMessages(ownerId, channelId, { limit: 20 });
    expect(ownerMessages.data.messages).toHaveLength(1);
    expect(ownerMessages.data.messages[0]?.content).toBe('Still intact after Bob was removed');
  });
});
