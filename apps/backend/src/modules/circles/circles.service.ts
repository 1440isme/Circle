import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  CallStatus,
  MemberRole,
  MemberStatus,
  CircleMembershipAction,
  ChannelType,
  FriendshipStatus,
} from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { ChatGateway } from '../chat/chat.gateway';
import { CircleToolsService } from '../circle-tools/circle-tools.service';
import {
  CIRCLE_MAX_MEMBERS,
  CreateCircleInput,
  UpdateCircleInput,
  JoinCircleInput,
  CreateInviteInput,
  CreateJoinRequestInput,
  ReviewJoinRequestInput,
  CreateReportInput,
  Locale,
  locales,
  extractInviteCode,
  getEffectiveCircleCapacity,
} from '@circle/shared';
import {
  CallType,
  CircleInvitePreview,
  HomeSummaryCircleItem,
  HomeSummaryResponse,
  NotificationType,
  SelectableFriendItem,
} from '@circle/types';

import { ModerationService, reportSchema } from '../moderation/moderation.service';
import { NotificationEventsService } from '../notifications/notification-events.service';

@Injectable()
export class CirclesService {
  private static readonly NEGATIVE_CACHE_SENTINEL = '__NONE__';

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly moderation: ModerationService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
    @Optional() private readonly notificationEvents?: NotificationEventsService,
    @Optional()
    @Inject(forwardRef(() => CircleToolsService))
    private readonly circleTools?: CircleToolsService,
  ) {}

  /**
   * Checks whether a CircleMember record represents an ACTIVE member.
   * Rejects LEFT and REMOVED statuses; defaults legacy/mock records without status to active.
   */
  private isActiveMember(member?: { status?: MemberStatus } | null): boolean {
    return Boolean(
      member &&
        member.status !== MemberStatus.LEFT &&
        member.status !== MemberStatus.REMOVED,
    );
  }

  private async recordMembershipHistory(
    circleId: string,
    userId: string,
    action: CircleMembershipAction,
    actorId?: string,
    prismaClient: any = this.prisma,
  ): Promise<void> {
    if (!prismaClient?.circleMembershipHistory?.create) return;
    await prismaClient.circleMembershipHistory.create({
      data: {
        circleId,
        userId,
        action,
        ...(actorId ? { actorId } : {}),
      },
    });
  }

  /**
   * Redis key helpers for Circle & Member caching
   */
  private getMemberRoleCacheKey(circleId: string, userId: string): string {
    return `circle:${circleId}:member:${userId}:role`;
  }

  private getMemberMetaCacheKey(circleId: string, userId: string): string {
    return `circle:${circleId}:member:${userId}:meta`;
  }

  private getUserCirclesCacheKey(userId: string): string {
    return `user:${userId}:circles`;
  }

  private withJitter(baseSeconds: number, maxJitterSeconds: number): number {
    return baseSeconds + (maxJitterSeconds > 0 ? crypto.randomInt(maxJitterSeconds) : 0);
  }

  /**
   * Invalidates Redis cache for circle membership and user circles list
   */
  async invalidateMembershipCache(circleId: string, userIds: string[] = []): Promise<void> {
    try {
      const keysToDelete: string[] = [];
      for (const uid of userIds) {
        keysToDelete.push(this.getMemberRoleCacheKey(circleId, uid));
        keysToDelete.push(this.getMemberMetaCacheKey(circleId, uid));
        keysToDelete.push(this.getUserCirclesCacheKey(uid));
      }
      for (const key of keysToDelete) {
        await this.redis.del(key);
      }
    } catch {
      // Redis failures do not interrupt business logic
    }
  }

  private async invalidateCircleUserLists(circleId: string, fallbackUserIds: string[] = []): Promise<void> {
    try {
      const members = await this.prisma.circleMember.findMany?.({
        where: { circleId, status: MemberStatus.ACTIVE },
        select: { userId: true },
      });
      const userIds = Array.isArray(members) && members.length > 0
        ? members.map((m) => m.userId)
        : fallbackUserIds;
      for (const uid of new Set(userIds)) {
        await this.redis.del(this.getUserCirclesCacheKey(uid));
      }
    } catch {
      // Non-blocking
    }
  }

  /**
   * Fast member role lookup with Redis cache (jittered TTL + negative caching) and Prisma fallback
   */
  async getCachedMemberRole(circleId: string, userId: string): Promise<MemberRole | null> {
    const cacheKey = this.getMemberRoleCacheKey(circleId, userId);
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached === CirclesService.NEGATIVE_CACHE_SENTINEL) {
        return null;
      }
      if (cached) {
        return cached as MemberRole;
      }
    } catch {
      // Fall through to database
    }

    const membership = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
      select: { role: true, status: true },
    });

    if (membership && this.isActiveMember(membership)) {
      try {
        await this.redis.set(cacheKey, membership.role, this.withJitter(600, 120));
      } catch {
        // Non-blocking
      }
      return membership.role;
    }

    try {
      await this.redis.set(cacheKey, CirclesService.NEGATIVE_CACHE_SENTINEL, this.withJitter(30, 31));
    } catch {
      // Non-blocking
    }
    return null;
  }

  /**
   * Generates a collision-resistant 8-character uppercase invite code
   */
  private async generateUniqueInviteCode(): Promise<string> {
    for (let attempts = 0; attempts < 5; attempts++) {
      const code = crypto.randomBytes(4).toString('hex').toUpperCase();
      const existing = await this.prisma.circle.findUnique({
        where: { inviteCode: code },
        select: { id: true },
      });
      if (!existing) {
        return code;
      }
    }
    return crypto.randomBytes(6).toString('hex').toUpperCase();
  }

  /**
   * Creates a new Circle with an OWNER role for creator, initial members if any, and a default #general channel
   */
  async create(userId: string, input: CreateCircleInput, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;

    // Resolve unique initial member IDs (excluding creator to prevent duplicate assignment)
    const uniqueMemberIds = Array.from(
      new Set(
        (input.memberIds || []).filter((id): id is string => typeof id === 'string' && id !== userId),
      ),
    );

    // 1. Resolve Circle Name (Mandatory: 2-50 chars, no auto-merge)
    const circleName = (input.name || '').trim();
    if (!circleName || circleName.length < 2) {
      throw new BadRequestException(t.validation.circleNameMinLength);
    }

    // Limit max members (2-50, default 50)
    const maxMembers = Math.min(input.maxMembers ?? CIRCLE_MAX_MEMBERS, CIRCLE_MAX_MEMBERS);
    if (uniqueMemberIds.length + 1 > maxMembers) {
      throw new BadRequestException(t.circle.circleFull);
    }

    const inviteCode = await this.generateUniqueInviteCode();

    // Perform atomic creation of Circle, CircleMembers, and #general Channel
    const newCircle = await this.prisma.$transaction(async (tx) => {
      const creator = await tx.user.findUnique({ where: { id: userId }, select: { growthCampaignId: true } });
      const circle = await tx.circle.create({
        data: {
          name: circleName,
          avatarUrl: input.avatarUrl || null,
          isPrivate: input.isPrivate ?? false,
          maxMembers,
          inviteCode,
          ...(creator?.growthCampaignId && { growthCampaignId: creator.growthCampaignId }),
        },
      });

      // Assign creator as OWNER
      await tx.circleMember.create({
        data: {
          circleId: circle.id,
          userId,
          role: MemberRole.OWNER,
          status: MemberStatus.ACTIVE,
        },
      });
      await this.recordMembershipHistory(
        circle.id,
        userId,
        CircleMembershipAction.JOINED,
        userId,
        tx,
      );

      // Create default general text channel
      const defaultChannel = await tx.channel.create({
        data: {
          circleId: circle.id,
          name: 'general',
          type: ChannelType.TEXT,
          topic: t.circle.generalChannelTopic || 'General discussion channel',
        },
      });

      return {
        ...circle,
        channels: [defaultChannel],
      };
    });

    await this.invalidateMembershipCache(newCircle.id, [userId]);
    if (uniqueMemberIds.length) {
      await this.notificationEvents?.notifyCircleInvite(
        userId,
        newCircle.id,
        uniqueMemberIds,
        newCircle.inviteCode,
      );
    }

    return {
      success: true,
      statusCode: 201,
      message: t.circle.createSuccess,
      data: {
        ...newCircle,
        role: MemberRole.OWNER,
        memberCount: 1,
      },
    };
  }

  /**
   * Retrieves list of selectable friends for quick Circle creation
   */
  async getSelectableFriends(userId: string): Promise<SelectableFriendItem[]> {
    // Look up accepted friendships
    const friendships = await this.prisma.friendship.findMany({
      where: {
        OR: [{ senderId: userId }, { receiverId: userId }],
        status: FriendshipStatus.ACCEPTED,
      },
      include: {
        sender: { include: { profile: true } },
        receiver: { include: { profile: true } },
      },
    });

    if (friendships.length > 0) {
      return friendships.map((f) => {
        const friend = f.senderId === userId ? f.receiver : f.sender;
        return {
          id: friend.id,
          email: friend.email,
          displayName: friend.profile?.displayName || friend.email.split('@')[0] || friend.email,
          handle: friend.profile?.handle || null,
          avatarUrl: friend.profile?.avatarUrl || null,
        };
      });
    }

    // Fallback: If no accepted friends exist yet, query other active users in the system
    // so that the user is never blocked when testing friend selection
    const platformUsers = await this.prisma.user.findMany({
      where: {
        id: { not: userId },
        deletedAt: null,
      },
      include: { profile: true },
      take: 20,
    });

    return platformUsers.map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.profile?.displayName || u.email.split('@')[0] || u.email,
      handle: u.profile?.handle || null,
      avatarUrl: u.profile?.avatarUrl || null,
    }));
  }

  /**
   * Retrieves all Circles that the current user belongs to (lean select + Redis cache)
   */
  async findUserCircles(userId: string, _locale: Locale = 'vi') {
    const cacheKey = this.getUserCirclesCacheKey(userId);
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return {
          success: true,
          statusCode: 200,
          data: JSON.parse(cached),
        };
      }
    } catch {
      // Fall through to database
    }

    const circles = await this.prisma.circle.findMany({
      where: {
        deletedAt: null,
        members: {
          some: {
            userId,
            status: MemberStatus.ACTIVE,
          },
        },
      },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        inviteCode: true,
        isPrivate: true,
        themeColor: true,
        createdAt: true,
        updatedAt: true,
        members: {
          where: { userId, status: MemberStatus.ACTIVE },
          select: {
            role: true,
            nickname: true,
            joinedAt: true,
          },
        },
        channels: {
          select: {
            id: true,
            name: true,
            type: true,
            topic: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        _count: {
          select: {
            members: { where: { status: MemberStatus.ACTIVE } },
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });

    const data = circles.map((circle) => ({
      id: circle.id,
      name: circle.name,
      avatarUrl: circle.avatarUrl,
      inviteCode: circle.inviteCode,
      isPrivate: circle.isPrivate,
      createdAt: circle.createdAt,
      updatedAt: circle.updatedAt,
      role: circle.members[0]?.role || MemberRole.MEMBER,
      nickname: circle.members[0]?.nickname || null,
      memberCount: circle._count.members,
      channels: circle.channels,
      themeColor: circle.themeColor || 'sage',
    }));

    try {
      await this.redis.set(cacheKey, JSON.stringify(data), this.withJitter(120, 30));
    } catch {
      // Non-blocking
    }

    return {
      success: true,
      statusCode: 200,
      data,
    };
  }

  // Only combine simultaneous reads for the same account and visible Circle set.
  private readonly summaryReads = new Map<string, ReturnType<CirclesService['loadSummaryRows']>>();

  private loadSummaryRows(
    userId: string, circleIds: string[], now: Date, startOfToday: Date, sevenDaysEnd: Date,
  ) {
    return Promise.all([
      this.prisma.calendarEvent?.findMany?.({
        where: {
          circleId: { in: circleIds },
          isCancelled: false,
          OR: [
            { startTime: { gte: startOfToday, lte: sevenDaysEnd } },
            { startTime: { lte: sevenDaysEnd }, endTime: { gte: now } },
            { startTime: { lte: sevenDaysEnd }, description: { contains: '[RECURRENCE:' } },
          ],
        },
        take: 200,
        orderBy: { startTime: 'asc' },
        select: {
          id: true,
          circleId: true,
          createdById: true,
          eventType: true,
          eventTitle: true,
          description: true,
          location: true,
          startTime: true,
          endTime: true,
          reminderTime: true,
          isAllDay: true,
          isCancelled: true,
          createdAt: true,
          creator: {
            select: {
              id: true,
              userId: true,
              nickname: true,
              user: { select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } } },
            },
          },
          rsvps: {
            select: {
              id: true,
              eventId: true,
              userId: true,
              occurrenceDate: true,
              status: true,
              createdAt: true,
              updatedAt: true,
              user: { select: { id: true, profile: { select: { displayName: true, avatarUrl: true } } } },
            },
          },
        },
      }) ?? Promise.resolve([]),
      this.prisma.groupPoll?.findMany?.({
        where: {
          circleId: { in: circleIds },
          isClosed: false,
          OR: [{ deadline: null }, { deadline: { gt: now } }],
        },
        take: 50,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          circleId: true,
          createdById: true,
          question: true,
          isMultipleChoice: true,
          isAnonymous: true,
          deadline: true,
          isClosed: true,
          createdAt: true,
          options: {
            orderBy: { orderIndex: 'asc' },
            select: { id: true, pollId: true, optionText: true, orderIndex: true },
          },
          votes: {
            select: {
              id: true,
              pollId: true,
              optionId: true,
              memberId: true,
              votedAt: true,
              member: { select: { userId: true } },
            },
          },
        },
      }) ?? Promise.resolve([]),
      this.prisma.callSession?.findMany?.({
        where: { circleId: { in: circleIds }, status: CallStatus.ACTIVE },
        take: 50,
        orderBy: { startedAt: 'desc' },
        select: { id: true, circleId: true, callType: true, status: true, startedAt: true, endedAt: true },
      }) ?? Promise.resolve([]),
      this.prisma.liveLocationShare?.findMany?.({
        where: { circleId: { in: circleIds }, isActive: true, expiresAt: { gt: now } },
        take: 100,
        orderBy: { updatedAt: 'desc' },
        select: { id: true, circleId: true, updatedAt: true },
      }) ?? Promise.resolve([]),
      this.prisma.notification?.findMany?.({
        where: { userId, isRead: false },
        select: { id: true, metadata: true },
        take: 500,
      }) ?? Promise.resolve([]),
      this.prisma.notification?.count?.({
        where: { userId, isRead: false },
      }) ?? Promise.resolve(0),
    ]);
  }

  private async readSummaryRows(
    userId: string, circleIds: string[], now: Date, startOfToday: Date, sevenDaysEnd: Date,
  ) {
    const key = JSON.stringify([userId, circleIds, startOfToday]);
    const pending = this.summaryReads.get(key);
    if (pending) return pending;
    const rows = this.loadSummaryRows(userId, circleIds, now, startOfToday, sevenDaysEnd);
    this.summaryReads.set(key, rows);
    try {
      return await rows;
    } finally {
      this.summaryReads.delete(key);
    }
  }

  /**
   * GET /api/v1/circles/home-summary — Aggregated Home BFF endpoint (J2)
   * Returns upcoming events (7 days), active polls, active call, active wheel, and unread count per Circle.
   */
  async getHomeSummary(userId: string, locale: Locale = 'vi'): Promise<{
    success: boolean;
    statusCode: number;
    data: HomeSummaryResponse;
    timestamp: string;
  }> {
    const circlesRes = await this.findUserCircles(userId, locale);
    const circles = Array.isArray(circlesRes.data) ? circlesRes.data : [];
    const circleIds = circles.map((c) => c.id);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysEnd = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 6,
      23,
      59,
      59,
      999,
    );

    if (circleIds.length === 0) {
      const totalUnreadCount = (await this.prisma.notification?.count?.({
        where: { userId, isRead: false },
      })) ?? 0;
      return {
        success: true,
        statusCode: 200,
        data: { circles: [], totalUnreadCount },
        timestamp: now.toISOString(),
      };
    }

    const [events, polls, activeCalls, activeLocationShares, unreadNotifications, totalUnreadExact] =
      await this.readSummaryRows(userId, circleIds, now, startOfToday, sevenDaysEnd);

    const eventsByCircle = new Map<string, any[]>();
    for (const ev of events) {
      const list = eventsByCircle.get(ev.circleId) ?? [];
      list.push({
        ...ev,
        startTime: ev.startTime instanceof Date ? ev.startTime.toISOString() : ev.startTime,
        endTime: ev.endTime instanceof Date ? ev.endTime.toISOString() : ev.endTime ?? null,
        reminderTime: ev.reminderTime instanceof Date ? ev.reminderTime.toISOString() : ev.reminderTime ?? null,
        createdAt: ev.createdAt instanceof Date ? ev.createdAt.toISOString() : ev.createdAt,
        rsvps: Array.isArray(ev.rsvps)
          ? ev.rsvps.map((r) => ({
              ...r,
              createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
              updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt,
            }))
          : [],
      });
      eventsByCircle.set(ev.circleId, list);
    }

    const pollsByCircle = new Map<string, any[]>();
    for (const poll of polls) {
      const votes = Array.isArray(poll.votes) ? poll.votes : [];
      const totalVotes = votes.length;
      const formattedOptions = (poll.options || []).map((opt) => {
        const voteCount = votes.filter((v) => v.optionId === opt.id).length;
        return {
          ...opt,
          voteCount,
          percentage: totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0,
        };
      });
      const userVotedOptionIds = votes
        .filter((v) => v.member?.userId === userId)
        .map((v) => v.optionId);
      const list = pollsByCircle.get(poll.circleId) ?? [];
      list.push({
        id: poll.id,
        circleId: poll.circleId,
        createdById: poll.createdById ?? null,
        question: poll.question,
        isMultipleChoice: poll.isMultipleChoice,
        isAnonymous: poll.isAnonymous,
        deadline: poll.deadline instanceof Date ? poll.deadline.toISOString() : poll.deadline ?? null,
        isClosed: poll.isClosed,
        createdAt: poll.createdAt instanceof Date ? poll.createdAt.toISOString() : poll.createdAt,
        options: formattedOptions,
        totalVotes,
        userVotedOptionIds,
        userVotedOptionId: userVotedOptionIds[0] ?? null,
      });
      pollsByCircle.set(poll.circleId, list);
    }

    const activeCallByCircle = new Map<string, any>();
    for (const call of activeCalls) {
      if (!activeCallByCircle.has(call.circleId)) {
        activeCallByCircle.set(call.circleId, {
          id: call.id,
          circleId: call.circleId,
          callType: call.callType as CallType,
          status: call.status,
          startedAt: call.startedAt instanceof Date ? call.startedAt.toISOString() : call.startedAt,
          endedAt: call.endedAt instanceof Date ? call.endedAt.toISOString() : call.endedAt ?? null,
        });
      }
    }

    const activeLocationByCircle = new Map<
      string,
      { id: string; circleId: string; activeCount: number; updatedAt: string }
    >();
    for (const share of activeLocationShares ?? []) {
      const existing = activeLocationByCircle.get(share.circleId);
      const updatedAt =
        share.updatedAt instanceof Date ? share.updatedAt.toISOString() : String(share.updatedAt);
      if (!existing) {
        activeLocationByCircle.set(share.circleId, {
          id: share.id,
          circleId: share.circleId,
          activeCount: 1,
          updatedAt,
        });
      } else {
        existing.activeCount += 1;
      }
    }

    const unreadByCircle = new Map<string, number>();
    for (const notif of unreadNotifications) {
      const cid = (notif?.metadata as Record<string, unknown> | null)?.circleId;
      if (typeof cid === 'string') {
        unreadByCircle.set(cid, (unreadByCircle.get(cid) ?? 0) + 1);
      }
    }

    // Compute per-circle unread chat messages and unread moments since last seen.
    const unreadChatByCircle = new Map<string, number>();
    const unreadMomentsByCircle = new Map<string, number>();
    if (this.prisma.circleMember?.findMany) {
      const memberSeenRows = await this.prisma.circleMember.findMany({
        where: { userId, circleId: { in: circleIds }, status: MemberStatus.ACTIVE },
        select: {
          id: true,
          circleId: true,
          joinedAt: true,
          clearedChatAt: true,
          lastReadChatAt: true,
          lastViewedMomentsAt: true,
        },
      });
      await Promise.all(
        (memberSeenRows ?? []).map(async (member) => {
          const chatSince = member.lastReadChatAt ?? member.clearedChatAt ?? member.joinedAt;
          const momentSince = member.lastViewedMomentsAt ?? member.joinedAt;
          const [chatCount, momentCount] = await Promise.all([
            this.prisma.message?.count?.({
              where: {
                deletedAt: null,
                channel: { circleId: member.circleId },
                memberId: { not: member.id },
                sentAt: { gt: chatSince },
              },
            }) ?? 0,
            this.prisma.moment?.count?.({
              where: {
                deletedAt: null,
                processingStatus: 'READY',
                authorId: { not: userId },
                visibilities: { some: { circleId: member.circleId } },
                createdAt: { gt: momentSince },
              },
            }) ?? 0,
          ]);
          unreadChatByCircle.set(member.circleId, Math.min(chatCount, 999));
          unreadMomentsByCircle.set(member.circleId, Math.min(momentCount, 999));
        }),
      );
    }

    const summaryCircles: HomeSummaryCircleItem[] = circles.map((circle) => ({
      circleId: circle.id,
      name: circle.name,
      avatarUrl: circle.avatarUrl ?? null,
      themeColor: circle.themeColor ?? 'sage',
      role: circle.role,
      memberCount: circle.memberCount ?? 0,
      unreadCount: unreadByCircle.get(circle.id) ?? 0,
      unreadChatCount: unreadChatByCircle.get(circle.id) ?? 0,
      unreadMomentCount: unreadMomentsByCircle.get(circle.id) ?? 0,
      upcomingEvents: eventsByCircle.get(circle.id) ?? [],
      activePolls: pollsByCircle.get(circle.id) ?? [],
      activeCall: activeCallByCircle.get(circle.id) ?? null,
      activeWheel: this.circleTools?.getActiveLiveWheelSnapshot?.(circle.id) ?? null,
      activeLocationShare: activeLocationByCircle.get(circle.id) ?? null,
    }));

    return {
      success: true,
      statusCode: 200,
      data: {
        circles: summaryCircles,
        totalUnreadCount: totalUnreadExact || unreadNotifications.length,
      },
      timestamp: now.toISOString(),
    };
  }

  /**
   * Records when the current member last viewed Chat or Moments in a Circle.
   */
  async markCircleSeen(
    circleId: string,
    userId: string,
    scope: 'chat' | 'moments',
    locale: Locale = 'vi',
  ) {
    const t = locales[locale] || locales.vi;
    if (scope !== 'chat' && scope !== 'moments') {
      throw new BadRequestException(t.circle.actionFailed);
    }
    const member = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
      select: { id: true, status: true },
    });
    if (!member || !this.isActiveMember(member)) {
      throw new ForbiddenException(t.circle.privateForbidden);
    }
    const seenAt = new Date();
    await this.prisma.circleMember.update({
      where: { id: member.id },
      data: scope === 'chat' ? { lastReadChatAt: seenAt } : { lastViewedMomentsAt: seenAt },
    });
    return {
      success: true,
      statusCode: 200,
      data: { circleId, scope, seenAt: seenAt.toISOString() },
    };
  }

  /**
   * Retrieves Circle details by ID
   */
  async findById(id: string, userId: string, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;
    const circle = await this.prisma.circle.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      include: {
        members: {
          where: { status: MemberStatus.ACTIVE },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                profile: true,
              },
            },
          },
        },
        channels: {
          orderBy: { createdAt: 'asc' },
        },
        _count: {
          select: {
            members: { where: { status: MemberStatus.ACTIVE } },
          },
        },
      },
    });

    if (!circle) {
      throw new NotFoundException(t.circle.notFound);
    }

    const currentMember = circle.members.find(
      (m) => m.userId === userId && this.isActiveMember(m),
    );

    // Only ACTIVE members can access Circle details, member roster, channels, and invite codes
    if (!currentMember) {
      throw new ForbiddenException(t.circle.privateForbidden);
    }

    return {
      success: true,
      statusCode: 200,
      data: {
        id: circle.id,
        name: circle.name,
        avatarUrl: circle.avatarUrl,
        inviteCode: circle.inviteCode,
        isPrivate: circle.isPrivate,
        maxMembers: circle.maxMembers,
        createdAt: circle.createdAt,
        updatedAt: circle.updatedAt,
        role: currentMember?.role,
        memberCount: circle._count.members,
        channels: circle.channels,
        themeColor: circle.themeColor || 'sage',
        members: circle.members.map((m) => ({
          id: m.id,
          userId: m.userId,
          role: m.role,
          nickname: m.nickname,
          joinedAt: m.joinedAt,
          user: {
            id: m.user.id,
            email: m.user.email,
            profile: m.user.profile,
          },
        })),
      },
    };
  }

  /**
   * Updates Circle metadata (General info for any member; restricted settings require OWNER role)
   */
  async update(circleId: string, userId: string, input: UpdateCircleInput, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;
    const membership = await this.prisma.circleMember.findUnique({
      where: {
        circleId_userId: {
          circleId,
          userId,
        },
      },
    });

    if (!this.isActiveMember(membership)) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    // General info (name, avatar, themeColor) can be updated by all circle members.
    // Restricted circle-level settings (isPrivate, maxMembers) require OWNER.
    const isRestrictedSettingsUpdate =
      input.isPrivate !== undefined ||
      input.maxMembers !== undefined;

    if (isRestrictedSettingsUpdate && membership!.role !== MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    let maxMembers: number | undefined;
    if (input.maxMembers !== undefined) {
      maxMembers = getEffectiveCircleCapacity(input.maxMembers);
      const currentMemberCount = await this.prisma.circleMember.count({
        where: { circleId, status: MemberStatus.ACTIVE },
      });
      if (maxMembers < currentMemberCount) {
        throw new BadRequestException(
          t.circle.maxMembersBelowCurrent.replace('{count}', String(currentMemberCount)),
        );
      }
    }

    const updatedCircle = await this.prisma.circle.update({
      where: { id: circleId },
      data: {
        ...(input.name !== undefined && { name: input.name.trim() }),
        ...(input.avatarUrl !== undefined && { avatarUrl: input.avatarUrl || null }),
        ...(input.isPrivate !== undefined && { isPrivate: input.isPrivate }),
        ...(maxMembers !== undefined && { maxMembers }),
        ...(input.themeColor !== undefined && { themeColor: input.themeColor }),
      },
    });

    await this.invalidateMembershipCache(circleId, [userId]);
    await this.invalidateCircleUserLists(circleId, [userId]);

    if (input.themeColor !== undefined && this.chatGateway) {
      this.chatGateway.broadcastCircleTheme(circleId, {
        circleId,
        themeColor: updatedCircle.themeColor || 'sage',
      });
    }

    return {
      success: true,
      statusCode: 200,
      message: t.circle.updateSuccess,
      data: {
        ...updatedCircle,
        themeColor: updatedCircle.themeColor || 'sage',
      },
    };
  }

  /**
   * Returns minimal public preview metadata for an invite code without exposing private data.
   * When viewerUserId is provided (authenticated request), also returns membershipStatus
   * (and circleId only if viewer is already an ACTIVE member).
   */
  async getInvitePreview(code: string, locale: Locale = 'vi', viewerUserId?: string) {
    const t = locales[locale] || locales.vi;
    const cleanCode = extractInviteCode(code);

    if (!cleanCode) {
      throw new NotFoundException(t.circle.inviteCodeNotFound);
    }

    const resolveMembershipState = async (circleId: string) => {
      if (!viewerUserId) {
        return { membershipStatus: 'NONE' as const, isActiveMember: false };
      }
      const member = await this.prisma.circleMember.findUnique({
        where: { circleId_userId: { circleId, userId: viewerUserId } },
        select: { status: true },
      });
      if (member?.status === MemberStatus.ACTIVE) {
        return { membershipStatus: 'ACTIVE' as const, isActiveMember: true };
      }
      const joinRequest = await this.prisma.circleJoinRequest.findUnique({
        where: { circleId_userId: { circleId, userId: viewerUserId } },
        select: { status: true },
      });
      if (joinRequest?.status === 'PENDING') {
        return { membershipStatus: 'PENDING' as const, isActiveMember: false };
      }
      return { membershipStatus: 'NONE' as const, isActiveMember: false };
    };

    const customInvite = await this.prisma.circleInvite.findUnique({
      where: { code: cleanCode },
      select: {
        expiresAt: true,
        maxUses: true,
        useCount: true,
        circle: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            isPrivate: true,
            maxMembers: true,
            deletedAt: true,
            _count: { select: { members: { where: { status: MemberStatus.ACTIVE } } } },
          },
        },
      },
    });

    if (customInvite) {
      if (!customInvite.circle || customInvite.circle.deletedAt !== null) {
        throw new NotFoundException(t.circle.inviteCodeNotFound);
      }
      if (customInvite.expiresAt && customInvite.expiresAt < new Date()) {
        throw new BadRequestException(t.circle.inviteCodeExpired);
      }
      if (customInvite.maxUses && customInvite.useCount >= customInvite.maxUses) {
        throw new BadRequestException(t.circle.inviteCodeMaxUsesReached);
      }
      const maxMembers = getEffectiveCircleCapacity(customInvite.circle.maxMembers);
      const memberCount = customInvite.circle._count.members;
      const isFull = memberCount >= maxMembers;
      const { membershipStatus, isActiveMember } = await resolveMembershipState(customInvite.circle.id);
      if (isFull && !isActiveMember) {
        throw new BadRequestException(t.circle.circleFull);
      }
      const data: CircleInvitePreview = {
        name: customInvite.circle.name,
        avatarUrl: customInvite.circle.avatarUrl,
        memberCount,
        maxMembers,
        isPrivate: customInvite.circle.isPrivate,
        isFull,
        ...(viewerUserId ? { membershipStatus } : {}),
        ...(isActiveMember ? { circleId: customInvite.circle.id } : {}),
      };
      return { success: true, statusCode: 200, data };
    }

    const circle = await this.prisma.circle.findUnique({
      where: { inviteCode: cleanCode },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        isPrivate: true,
        maxMembers: true,
        deletedAt: true,
        _count: { select: { members: { where: { status: MemberStatus.ACTIVE } } } },
      },
    });

    if (!circle || circle.deletedAt !== null) {
      throw new NotFoundException(t.circle.inviteCodeNotFound);
    }

    const maxMembers = getEffectiveCircleCapacity(circle.maxMembers);
    const memberCount = circle._count.members;
    const isFull = memberCount >= maxMembers;
    const { membershipStatus, isActiveMember } = await resolveMembershipState(circle.id);
    if (isFull && !isActiveMember) {
      throw new BadRequestException(t.circle.circleFull);
    }

    const data: CircleInvitePreview = {
      name: circle.name,
      avatarUrl: circle.avatarUrl,
      memberCount,
      maxMembers,
      isPrivate: circle.isPrivate,
      isFull,
      ...(viewerUserId ? { membershipStatus } : {}),
      ...(isActiveMember ? { circleId: circle.id } : {}),
    };
    return { success: true, statusCode: 200, data };
  }

  /**
   * Joins a Circle using an invite code (supports custom invites with expiry & max uses, and default circle inviteCode)
   */
  async joinByInviteCode(userId: string, input: JoinCircleInput, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;
    const cleanCode = extractInviteCode(input.inviteCode);
    if (!cleanCode) {
      throw new NotFoundException(t.circle.inviteCodeNotFound);
    }

    // 1. Check custom invite code first
    const customInvite = await this.prisma.circleInvite.findUnique({
      where: { code: cleanCode },
      include: {
        circle: {
          include: {
            members: { where: { userId } },
            _count: { select: { members: { where: { status: MemberStatus.ACTIVE } } } },
          },
        },
      },
    });

    if (customInvite && customInvite.circle && customInvite.circle.deletedAt === null) {
      if (customInvite.expiresAt && new Date() > customInvite.expiresAt) {
        throw new BadRequestException(t.circle.inviteCodeExpired);
      }
      if (customInvite.maxUses !== null && customInvite.useCount >= customInvite.maxUses) {
        throw new BadRequestException(t.circle.inviteCodeMaxUsesReached);
      }
      const existingCustomMember = customInvite.circle.members?.[0];
      if (this.isActiveMember(existingCustomMember)) {
        throw new ConflictException(t.circle.alreadyMember);
      }
      if (
        customInvite.circle._count.members >=
        getEffectiveCircleCapacity(customInvite.circle.maxMembers)
      ) {
        throw new BadRequestException(t.circle.circleFull);
      }

      const circle = customInvite.circle;

      // If the Circle is Private, do NOT instantly join; send a pending join request
      if (circle.isPrivate) {
        const existingRequest = await this.prisma.circleJoinRequest.findUnique({
          where: { circleId_userId: { circleId: circle.id, userId } },
        });

        if (existingRequest && existingRequest.status === 'PENDING') {
          throw new ConflictException(t.circle.joinRequestAlreadyPending);
        }

        if (existingRequest) {
          await this.prisma.circleJoinRequest.update({
            where: { id: existingRequest.id },
            data: {
              status: 'PENDING',
              message: 'Yêu cầu tham gia qua mã mời',
            },
          });
        } else {
          await this.prisma.circleJoinRequest.create({
            data: {
              circleId: circle.id,
              userId,
              status: 'PENDING',
              message: 'Yêu cầu tham gia qua mã mời',
            },
          });
        }

        await this.notificationEvents?.notifyCircle({
          circleId: circle.id, actorId: userId, targetId: circle.id, ownerOnly: true,
          type: NotificationType.CIRCLE_JOIN_REQUEST,
        });
        this.chatGateway?.emitCircleMembersUpdated(circle.id, 'JOIN_REQUEST_CREATED');

        return {
          success: true,
          statusCode: 202,
          message: t.circle.joinRequestSent,
          data: {
            id: circle.id,
            name: circle.name,
            avatarUrl: circle.avatarUrl,
            inviteCode: customInvite.code,
            isPrivate: circle.isPrivate,
            createdAt: circle.createdAt,
            updatedAt: circle.updatedAt,
            isPending: true,
          },
        };
      }

      // Public circle: instant join (restore existing LEFT/REMOVED membership or create new)
      await this.prisma.$transaction([
        this.prisma.circleMember.upsert({
          where: { circleId_userId: { circleId: customInvite.circleId, userId } },
          update: {
            role: MemberRole.MEMBER,
            status: MemberStatus.ACTIVE,
            leftAt: null,
            removedAt: null,
            clearedChatAt: null,
          },
          create: {
            circleId: customInvite.circleId,
            userId,
            role: MemberRole.MEMBER,
            status: MemberStatus.ACTIVE,
          },
        }),
        this.prisma.circleInvite.update({
          where: { id: customInvite.id },
          data: { useCount: { increment: 1 } },
        }),
      ]);

      await this.recordMembershipHistory(
        customInvite.circleId,
        userId,
        existingCustomMember ? CircleMembershipAction.REJOINED : CircleMembershipAction.JOINED,
        userId,
      );
      await this.invalidateMembershipCache(customInvite.circleId, [userId]);
      await this.chatGateway?.grantUserToCircle(customInvite.circleId, userId);
      this.chatGateway?.emitCircleMembersUpdated(customInvite.circleId, 'MEMBER_JOINED');

      return {
        success: true,
        statusCode: 200,
        message: t.circle.joinSuccess,
        data: {
          id: circle.id,
          name: circle.name,
          avatarUrl: circle.avatarUrl,
          inviteCode: circle.inviteCode,
          isPrivate: circle.isPrivate,
          createdAt: circle.createdAt,
          updatedAt: circle.updatedAt,
          role: MemberRole.MEMBER,
          memberCount: circle._count.members + 1,
        },
      };
    }

    // 2. Check standard Circle inviteCode
    const circle = await this.prisma.circle.findUnique({
      where: {
        inviteCode: cleanCode,
      },
      include: {
        members: {
          where: { userId },
        },
        _count: {
          select: { members: { where: { status: MemberStatus.ACTIVE } } },
        },
      },
    });

    if (!circle || circle.deletedAt !== null) {
      throw new NotFoundException(t.circle.inviteCodeNotFound);
    }

    const existingMember = circle.members?.[0];
    if (this.isActiveMember(existingMember)) {
      throw new ConflictException(t.circle.alreadyMember);
    }

    if (circle._count.members >= getEffectiveCircleCapacity(circle.maxMembers)) {
      throw new BadRequestException(t.circle.circleFull);
    }

    // If the Circle is Private, do NOT instantly join; send a pending join request
    if (circle.isPrivate) {
      const existingRequest = await this.prisma.circleJoinRequest.findUnique({
        where: { circleId_userId: { circleId: circle.id, userId } },
      });

      if (existingRequest && existingRequest.status === 'PENDING') {
        throw new ConflictException(t.circle.joinRequestAlreadyPending);
      }

      if (existingRequest) {
        await this.prisma.circleJoinRequest.update({
          where: { id: existingRequest.id },
          data: {
            status: 'PENDING',
            message: 'Yêu cầu tham gia qua mã mời',
          },
        });
      } else {
        await this.prisma.circleJoinRequest.create({
          data: {
            circleId: circle.id,
            userId,
            status: 'PENDING',
            message: 'Yêu cầu tham gia qua mã mời',
          },
        });
      }

      await this.notificationEvents?.notifyCircle({
        circleId: circle.id, actorId: userId, targetId: circle.id, ownerOnly: true,
        type: NotificationType.CIRCLE_JOIN_REQUEST,
      });
      this.chatGateway?.emitCircleMembersUpdated(circle.id, 'JOIN_REQUEST_CREATED');

      return {
        success: true,
        statusCode: 202,
        message: t.circle.joinRequestSent,
        data: {
          id: circle.id,
          name: circle.name,
          avatarUrl: circle.avatarUrl,
          inviteCode: circle.inviteCode,
          isPrivate: circle.isPrivate,
          createdAt: circle.createdAt,
          updatedAt: circle.updatedAt,
          isPending: true,
        },
      };
    }

    // Public circle: instant join (restore existing LEFT/REMOVED membership or create new)
    await this.prisma.circleMember.upsert({
      where: { circleId_userId: { circleId: circle.id, userId } },
      update: {
        role: MemberRole.MEMBER,
        status: MemberStatus.ACTIVE,
        leftAt: null,
        removedAt: null,
        clearedChatAt: null,
      },
      create: {
        circleId: circle.id,
        userId,
        role: MemberRole.MEMBER,
        status: MemberStatus.ACTIVE,
      },
    });

    await this.recordMembershipHistory(
      circle.id,
      userId,
      existingMember ? CircleMembershipAction.REJOINED : CircleMembershipAction.JOINED,
      userId,
    );
    await this.invalidateMembershipCache(circle.id, [userId]);
    await this.chatGateway?.grantUserToCircle(circle.id, userId);
    this.chatGateway?.emitCircleMembersUpdated(circle.id, 'MEMBER_JOINED');

    return {
      success: true,
      statusCode: 200,
      message: t.circle.joinSuccess,
      data: {
        id: circle.id,
        name: circle.name,
        avatarUrl: circle.avatarUrl,
        inviteCode: circle.inviteCode,
        isPrivate: circle.isPrivate,
        createdAt: circle.createdAt,
        updatedAt: circle.updatedAt,
        role: MemberRole.MEMBER,
        memberCount: circle._count.members + 1,
      },
    };
  }

  /**
   * Generates a new custom invite code with optional expiry and usage limits (OWNER only)
   */
  async createCustomInviteCode(
    circleId: string,
    userId: string,
    input: CreateInviteInput,
    locale: Locale = 'vi',
  ) {
    const t = locales[locale] || locales.vi;

    const member = await this.prisma.circleMember.findUnique({
      where: {
        circleId_userId: { circleId, userId },
      },
    });

    if (!member || !this.isActiveMember(member) || member.role !== MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    let code = '';
    for (let attempts = 0; attempts < 5; attempts++) {
      const candidate = crypto.randomBytes(4).toString('hex').toUpperCase();
      const existingInvite = await this.prisma.circleInvite.findUnique({
        where: { code: candidate },
        select: { id: true },
      });
      const existingCircle = await this.prisma.circle.findUnique({
        where: { inviteCode: candidate },
        select: { id: true },
      });
      if (!existingInvite && !existingCircle) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      code = crypto.randomBytes(6).toString('hex').toUpperCase();
    }

    const expiresAt =
      input.expiresInDays && input.expiresInDays > 0
        ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
        : null;

    const invite = await this.prisma.circleInvite.create({
      data: {
        circleId,
        code,
        createdById: member.id,
        expiresAt,
        maxUses: input.maxUses || null,
      },
    });

    return {
      success: true,
      statusCode: 201,
      message: t.circle.inviteCodeCreatedSuccess,
      data: invite,
    };
  }

  /**
   * Retrieves all active custom invite codes for a Circle (OWNER only)
   */
  async getCustomInvites(circleId: string, userId: string, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;

    const member = await this.prisma.circleMember.findUnique({
      where: {
        circleId_userId: { circleId, userId },
      },
    });

    if (!member || !this.isActiveMember(member) || member.role !== MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    const invites = await this.prisma.circleInvite.findMany({
      where: { circleId },
      include: {
        createdBy: {
          include: {
            user: {
              select: { id: true, email: true, profile: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      statusCode: 200,
      data: invites,
    };
  }

  /**
   * Adds new members to an existing Circle (Caller must be member of circle)
   */
  async acceptMemberInvitation(userId: string, notificationId: string, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;
    const circle = await this.prisma.$transaction(async (tx) => {
      const invitation = await tx.notification.findFirst({
        where: {
          id: notificationId,
          userId,
          type: NotificationType.CIRCLE_INVITE,
          targetType: 'circle',
          metadata: { path: ['recipientBoundInvite'], equals: true },
        },
      });
      if (!invitation?.targetId) {
        throw new NotFoundException(t.circle.inviteCodeNotFound);
      }

      const circle = await tx.circle.findFirst({
        where: { id: invitation.targetId, deletedAt: null },
        include: {
          members: { where: { userId }, select: { id: true, status: true } },
          _count: { select: { members: { where: { status: MemberStatus.ACTIVE } } } },
        },
      });
      if (!circle) throw new NotFoundException(t.circle.notFound);

      const existingMember = circle.members[0];
      if (!this.isActiveMember(existingMember)) {
        if (circle._count.members >= getEffectiveCircleCapacity(circle.maxMembers)) {
          throw new BadRequestException(t.circle.circleFull);
        }
        if (existingMember) {
          await tx.circleMember.update({
            where: { id: existingMember.id },
            data: {
              role: MemberRole.MEMBER,
              status: MemberStatus.ACTIVE,
              leftAt: null,
              removedAt: null,
              clearedChatAt: null,
            },
          });
          await this.recordMembershipHistory(
            circle.id,
            userId,
            CircleMembershipAction.REJOINED,
            userId,
            tx,
          );
        } else {
          await tx.circleMember.create({
            data: {
              circleId: circle.id,
              userId,
              role: MemberRole.MEMBER,
              status: MemberStatus.ACTIVE,
            },
          });
          await this.recordMembershipHistory(
            circle.id,
            userId,
            CircleMembershipAction.JOINED,
            userId,
            tx,
          );
        }
      }

      await tx.circleJoinRequest.updateMany({
        where: { circleId: circle.id, userId, status: 'PENDING' },
        data: { status: 'APPROVED' },
      });

      await tx.notification.update({
        where: { id: notificationId },
        data: {
          dedupeKey: null,
          isRead: true,
          readAt: new Date(),
          metadata: { circleId: circle.id, circleName: circle.name },
        },
      });

      return {
        id: circle.id,
        name: circle.name,
        avatarUrl: circle.avatarUrl,
        inviteCode: circle.inviteCode,
        isPrivate: circle.isPrivate,
        createdAt: circle.createdAt,
        updatedAt: circle.updatedAt,
      };
    }, { isolationLevel: 'Serializable' });

    await this.invalidateMembershipCache(circle.id, [userId]);
    await this.chatGateway?.grantUserToCircle(circle.id, userId);
    this.chatGateway?.emitCircleMembersUpdated(circle.id, 'MEMBER_JOINED');
    return { success: true, statusCode: 200, message: t.circle.joinSuccess, data: circle };
  }

  async addMembers(
    circleId: string,
    userId: string,
    memberIds: string[],
    locale: Locale = 'vi',
  ) {
    const t = locales[locale] || locales.vi;

    const caller = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
    });
    if (!this.isActiveMember(caller)) {
      throw new ForbiddenException(t.circle.privateForbidden);
    }

    const circle = await this.prisma.circle.findUnique({
      where: { id: circleId },
      include: {
        _count: { select: { members: { where: { status: MemberStatus.ACTIVE } } } },
      },
    });

    if (!circle || circle.deletedAt !== null) {
      throw new NotFoundException(t.circle.notFound);
    }

    // Filter out users who are ALREADY ACTIVE members in circle (allow re-inviting LEFT/REMOVED users)
    const existingMembers = await this.prisma.circleMember.findMany({
      where: { circleId, userId: { in: memberIds }, status: MemberStatus.ACTIVE },
      select: { userId: true },
    });
    const existingUserIds = new Set(existingMembers.map((m) => m.userId));
    const newMemberIds = Array.from(new Set(memberIds)).filter((id) => !existingUserIds.has(id));

    if (newMemberIds.length === 0) {
      return {
        success: true,
        statusCode: 200,
        message: t.circle.addMembersSuccess,
        data: [],
      };
    }

    // Check capacity (max 50)
    const effectiveMax = getEffectiveCircleCapacity(circle.maxMembers);
    const projectedCount = circle._count.members + newMemberIds.length;
    if (projectedCount > effectiveMax) {
      throw new BadRequestException(t.circle.circleFull);
    }

    await this.notificationEvents?.notifyCircleInvite(userId, circleId, newMemberIds);

    return {
      success: true,
      statusCode: 200,
      message: t.circle.addMembersSuccess,
      data: newMemberIds,
    };
  }

  /**
   * Retrieves all members of a Circle
   */
  async getMembers(circleId: string, userId: string, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;

    const circle = await this.prisma.circle.findUnique({
      where: { id: circleId },
      select: { id: true, isPrivate: true, deletedAt: true },
    });

    if (!circle || circle.deletedAt !== null) {
      throw new NotFoundException(t.circle.notFound);
    }

    const membership = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
    });
    if (!this.isActiveMember(membership)) {
      throw new ForbiddenException(t.circle.privateForbidden);
    }

    const members = await this.prisma.circleMember.findMany({
      where: { circleId, status: MemberStatus.ACTIVE },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: true,
          },
        },
      },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
    });

    return {
      success: true,
      statusCode: 200,
      data: members.map((m) => ({
        id: m.id,
        userId: m.userId,
        role: m.role,
        nickname: m.nickname,
        joinedAt: m.joinedAt,
        user: {
          id: m.user.id,
          email: m.user.email,
          profile: m.user.profile,
        },
      })),
    };
  }

  /**
   * Removes a member from Circle (OWNER only, cannot remove self or another owner)
   */
  async removeMember(
    circleId: string,
    userId: string,
    targetMemberId: string,
    locale: Locale = 'vi',
  ) {
    const t = locales[locale] || locales.vi;

    const caller = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
    });

    if (!this.isActiveMember(caller) || caller!.role !== MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    const target = await this.prisma.circleMember.findUnique({
      where: { id: targetMemberId },
    });

    if (!target || !this.isActiveMember(target) || target.circleId !== circleId) {
      throw new NotFoundException(t.circle.notFound);
    }

    // Cannot remove owner
    if (target!.role === MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    // Cannot remove self via kick (use leave instead)
    if (target!.id === caller!.id) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    // Soft-remove membership to preserve all historical data created by this member
    await this.prisma.circleMember.update({
      where: { id: targetMemberId },
      data: {
        status: MemberStatus.REMOVED,
        removedAt: new Date(),
      },
    });

    await this.recordMembershipHistory(
      circleId,
      target!.userId,
      CircleMembershipAction.REMOVED,
      userId,
    );
    const circleInfo = await this.prisma.circle.findUnique({
      where: { id: circleId },
      select: { name: true },
    });

    await this.invalidateMembershipCache(circleId, [target!.userId]);
    await this.chatGateway?.revokeUserFromCircle(
      circleId,
      target!.userId,
      'REMOVED',
      circleInfo?.name,
    );
    this.chatGateway?.emitCircleMembersUpdated(circleId, 'MEMBER_REMOVED');
    await this.notificationEvents?.notifyDirectUser(
      target!.userId,
      circleId,
      NotificationType.CIRCLE_MEMBER_REMOVED,
    );

    return {
      success: true,
      statusCode: 200,
      message: t.circle.updateSuccess,
    };
  }

  /**
   * Updates a member's nickname in the Circle (Caller must be in Circle)
   */
  async updateMemberNickname(
    circleId: string,
    userId: string,
    targetMemberId: string,
    nickname?: string | null,
    locale: Locale = 'vi',
  ) {
    const t = locales[locale] || locales.vi;

    const caller = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
    });

    if (!this.isActiveMember(caller)) {
      throw new ForbiddenException(t.circle.privateForbidden);
    }

    const target = await this.prisma.circleMember.findUnique({
      where: { id: targetMemberId },
    });

    if (!target || !this.isActiveMember(target) || target.circleId !== circleId) {
      throw new NotFoundException(t.circle.notFound);
    }

    const cleanNickname = nickname?.trim() || null;

    const updated = await this.prisma.circleMember.update({
      where: { id: targetMemberId },
      data: { nickname: cleanNickname },
      include: {
        user: { select: { id: true, email: true, profile: true } },
      },
    });

    await this.invalidateMembershipCache(circleId, [target.userId]);
    this.chatGateway?.emitCircleMembersUpdated(circleId, 'NICKNAME_UPDATED');

    return {
      success: true,
      statusCode: 200,
      message: t.circle.nicknameUpdated,
      data: {
        id: updated.id,
        userId: updated.userId,
        role: updated.role,
        nickname: updated.nickname,
        joinedAt: updated.joinedAt,
        user: updated.user,
      },
    };
  }

  /**
   * Leaves a Circle (Owner must transfer ownership if other members exist)
   */
  async leaveCircle(circleId: string, userId: string, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;

    const caller = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
      include: {
        user: { select: { email: true, profile: { select: { displayName: true } } } },
      },
    });

    if (!this.isActiveMember(caller)) {
      throw new NotFoundException(t.circle.notFound);
    }

    if (caller!.role === MemberRole.OWNER) {
      const memberCount = await this.prisma.circleMember.count({
        where: { circleId, status: MemberStatus.ACTIVE },
      });
      if (memberCount > 1) {
        throw new ForbiddenException(t.circle.ownerCannotLeaveMustTransfer);
      }
    }

    // Soft-leave membership to preserve all historical data created by this member
    await this.prisma.circleMember.update({
      where: { id: caller!.id },
      data: {
        status: MemberStatus.LEFT,
        leftAt: new Date(),
      },
    });

    await this.recordMembershipHistory(
      circleId,
      userId,
      CircleMembershipAction.LEFT,
      userId,
    );
    await this.invalidateMembershipCache(circleId, [userId]);
    await this.chatGateway?.revokeUserFromCircle(circleId, userId, 'LEFT');
    this.chatGateway?.emitCircleMembersUpdated(circleId, 'MEMBER_LEFT');
    const leaverName =
      caller?.nickname?.trim() ||
      (caller as any)?.user?.profile?.displayName?.trim() ||
      (caller as any)?.user?.email?.split('@')[0] ||
      undefined;
    await this.notificationEvents?.notifyCircle({
      circleId,
      actorId: userId,
      targetId: circleId,
      type: NotificationType.CIRCLE_MEMBER_LEFT,
      memberName: leaverName,
    });

    return {
      success: true,
      statusCode: 200,
      message: t.circle.updateSuccess,
    };
  }

  /**
   * Transfers ownership to another member (OWNER only, demoting old owner to MEMBER)
   */
  async transferOwnership(
    circleId: string,
    userId: string,
    newOwnerMemberId: string,
    locale: Locale = 'vi',
  ) {
    const t = locales[locale] || locales.vi;

    const caller = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
    });

    if (!this.isActiveMember(caller) || caller!.role !== MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    const target = await this.prisma.circleMember.findUnique({
      where: { id: newOwnerMemberId },
    });

    if (!this.isActiveMember(target) || target!.circleId !== circleId || target!.id === caller!.id) {
      throw new NotFoundException(t.circle.notFound);
    }

    await this.prisma.$transaction([
      this.prisma.circleMember.update({
        where: { id: caller!.id },
        data: { role: MemberRole.MEMBER },
      }),
      this.prisma.circleMember.update({
        where: { id: target!.id },
        data: { role: MemberRole.OWNER },
      }),
    ]);

    await this.invalidateMembershipCache(circleId, [caller!.userId, target!.userId]);
    this.chatGateway?.emitCircleMembersUpdated(circleId, 'OWNERSHIP_TRANSFERRED');

    return {
      success: true,
      statusCode: 200,
      message: t.circle.updateSuccess,
    };
  }

  /**
   * Submits a request to join a private Circle
   */
  async requestToJoin(
    circleId: string,
    userId: string,
    input: CreateJoinRequestInput,
    locale: Locale = 'vi',
  ) {
    const t = locales[locale] || locales.vi;

    const circle = await this.prisma.circle.findUnique({
      where: { id: circleId },
      include: {
        members: { where: { userId, status: MemberStatus.ACTIVE } },
      },
    });

    if (!circle || circle.deletedAt !== null) {
      throw new NotFoundException(t.circle.notFound);
    }

    if (circle.members && circle.members.length > 0) {
      throw new ConflictException(t.circle.joinRequestAlreadyMember);
    }

    const currentMemberCount = await this.prisma.circleMember.count({
      where: { circleId, status: MemberStatus.ACTIVE },
    });
    if (currentMemberCount >= getEffectiveCircleCapacity(circle.maxMembers)) {
      throw new BadRequestException(t.circle.circleFull);
    }

    const existingRequest = await this.prisma.circleJoinRequest.findUnique({
      where: { circleId_userId: { circleId, userId } },
    });

    if (existingRequest && existingRequest.status === 'PENDING') {
      throw new ConflictException(t.circle.joinRequestAlreadyPending);
    }

    if (existingRequest) {
      await this.prisma.circleJoinRequest.update({
        where: { id: existingRequest.id },
        data: {
          status: 'PENDING',
          message: input.message?.trim() || null,
        },
      });
    } else {
      await this.prisma.circleJoinRequest.create({
        data: {
          circleId,
          userId,
          message: input.message?.trim() || null,
          status: 'PENDING',
        },
      });
    }

    await this.notificationEvents?.notifyCircle({
      circleId, actorId: userId, targetId: circleId, ownerOnly: true, type: NotificationType.CIRCLE_JOIN_REQUEST,
    });
    this.chatGateway?.emitCircleMembersUpdated(circleId, 'JOIN_REQUEST_CREATED');

    return {
      success: true,
      statusCode: 201,
      message: t.circle.joinRequestSent,
    };
  }

  /**
   * Retrieves all pending join requests for a Circle (OWNER only)
   */
  async getJoinRequests(circleId: string, userId: string, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;

    const caller = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
    });

    if (!this.isActiveMember(caller) || caller!.role !== MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    const requests = await this.prisma.circleJoinRequest.findMany({
      where: { circleId, status: 'PENDING' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      statusCode: 200,
      data: requests,
    };
  }

  /**
   * Reviews (Approve/Reject) a join request (OWNER only)
   */
  async reviewJoinRequest(
    circleId: string,
    userId: string,
    requestId: string,
    input: ReviewJoinRequestInput,
    locale: Locale = 'vi',
  ) {
    const t = locales[locale] || locales.vi;

    const caller = await this.prisma.circleMember.findUnique({
      where: { circleId_userId: { circleId, userId } },
    });

    if (!this.isActiveMember(caller) || caller!.role !== MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.updateForbidden);
    }

    const request = await this.prisma.circleJoinRequest.findFirst({
      where: { id: requestId, circleId, status: 'PENDING' },
    });

    if (!request) {
      throw new NotFoundException(t.circle.notFound);
    }

    if (input.status === 'APPROVED') {
      const circleData = await this.prisma.circle.findUnique({
        where: { id: circleId },
        select: { maxMembers: true },
      });
      const currentMemberCount = await this.prisma.circleMember.count({
        where: { circleId, status: MemberStatus.ACTIVE },
      });
      if (currentMemberCount >= getEffectiveCircleCapacity(circleData?.maxMembers)) {
        throw new BadRequestException(t.circle.circleFull);
      }

      const existingMembership = await this.prisma.circleMember.findUnique({
        where: { circleId_userId: { circleId, userId: request.userId } },
        select: { id: true },
      });

      await this.prisma.$transaction([
        this.prisma.circleMember.upsert({
          where: { circleId_userId: { circleId, userId: request.userId } },
          update: {
            role: MemberRole.MEMBER,
            status: MemberStatus.ACTIVE,
            leftAt: null,
            removedAt: null,
            clearedChatAt: null,
          },
          create: {
            circleId,
            userId: request.userId,
            role: MemberRole.MEMBER,
            status: MemberStatus.ACTIVE,
          },
        }),
        this.prisma.circleJoinRequest.update({
          where: { id: requestId },
          data: { status: 'APPROVED' },
        }),
      ]);

      await this.recordMembershipHistory(
        circleId,
        request.userId,
        existingMembership ? CircleMembershipAction.REJOINED : CircleMembershipAction.JOINED,
        userId,
      );
      await this.invalidateMembershipCache(circleId, [request.userId]);
      await this.chatGateway?.grantUserToCircle(circleId, request.userId);
      this.chatGateway?.emitCircleMembersUpdated(circleId, 'JOIN_REQUEST_APPROVED');
      await this.notificationEvents?.notifyCircle({
        circleId,
        actorId: userId,
        targetId: circleId,
        userIds: [request.userId],
        type: NotificationType.CIRCLE_JOIN_APPROVED,
      });

      return {
        success: true,
        statusCode: 200,
        message: t.circle.joinRequestApproved,
      };
    } else {
      await this.prisma.circleJoinRequest.update({
        where: { id: requestId },
        data: { status: 'REJECTED' },
      });
      this.chatGateway?.emitCircleMembersUpdated(circleId, 'JOIN_REQUEST_REJECTED');

      return {
        success: true,
        statusCode: 200,
        message: t.circle.joinRequestRejected,
      };
    }
  }

  /**
   * DELETE /api/v1/circles/:id — Dissolve / Delete Circle (Owner only)
   */
  async deleteCircle(circleId: string, userId: string, locale: Locale = 'vi') {
    const t = locales[locale] || locales.vi;
    const circle = await this.prisma.circle.findUnique({
      where: { id: circleId },
      include: {
        members: { where: { userId, status: MemberStatus.ACTIVE } },
      },
    });

    if (!circle || circle.deletedAt !== null) {
      throw new NotFoundException(t.circle.notFound);
    }

    const caller = circle.members[0];
    if (!caller || caller.role !== MemberRole.OWNER) {
      throw new ForbiddenException(t.circle.ownerCannotLeaveMustTransfer || 'Chỉ trưởng nhóm mới có quyền giải tán Vòng tròn');
    }

    await this.prisma.circle.update({
      where: { id: circleId },
      data: { deletedAt: new Date() },
    });

    await this.invalidateMembershipCache(circleId, [userId]);
    await this.invalidateCircleUserLists(circleId, [userId]);

    return {
      success: true,
      statusCode: 200,
      message: t.circle.deleteCircleSuccess || 'Đã giải tán Vòng tròn thành công!',
    };
  }

  /**
   * POST /api/v1/circles/:id/reports — Submit report for Circle or Member
   */
  async createReport(
    circleId: string,
    userId: string,
    input: CreateReportInput,
    locale: Locale = 'vi',
  ) {
    const reasons: Record<string, string> = { threat: 'THREAT', harassment: 'HARASSMENT', spam: 'SPAM', privacy: 'PRIVACY' };
    const reason = reasons[input.reason.toLowerCase()] ?? 'OTHER';
    const parsed = reportSchema.safeParse({
      kind: input.targetType === 'USER' ? 'USER' : 'CIRCLE',
      targetId: input.targetType === 'USER' ? input.targetUserId : circleId,
      circleId,
      reason,
      note: [reason === 'OTHER' ? input.reason : null, input.details].filter(Boolean).join('\n').slice(0, 1000),
    });
    if (!parsed.success) throw new BadRequestException();
    const data = await this.moderation.report(userId, parsed.data);
    return {
      success: true,
      statusCode: 201,
      message: locales[locale].circle.reportSubmittedSuccess,
      data,
    };
  }
}
