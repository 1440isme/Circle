import {
  Injectable,
  ForbiddenException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { MemberStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { RedisService } from '../../../database/redis.service';
import { CirclesService } from '../../circles/circles.service';
import { LiveWheelSession } from '@circle/types';

export const PUBLIC_TOOL_USER_SELECT = {
  id: true,
  profile: { select: { displayName: true, avatarUrl: true } },
} satisfies Prisma.UserSelect;

export const CIRCLE_MEMBER_USER_SELECT = {
  id: true,
  email: true,
  profile: { select: { displayName: true, avatarUrl: true } },
} satisfies Prisma.UserSelect;

// These queries feed existing, explicitly mapped chat or calendar payloads.
export const INTERNAL_CHAT_USER_SELECT = {
  id: true,
  email: true,
  isActivated: true,
  globalRole: true,
  createdAt: true,
  updatedAt: true,
  profile: {
    select: {
      id: true,
      userId: true,
      displayName: true,
      avatarUrl: true,
      bio: true,
      dateOfBirth: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.UserSelect;

export const PASTEL_WHEEL_COLORS = [
  '#FFD6A5', // Pastel Warm Apricot
  '#CAFFBF', // Pastel Mint Green
  '#9BF6FF', // Pastel Sky Cyan
  '#FFADAD', // Pastel Coral Pink
  '#BDB2FF', // Pastel Soft Lavender
  '#FDFFB6', // Pastel Cream Butter
  '#A0C4FF', // Pastel Powder Blue
  '#FFC6FF', // Pastel Light Orchid
  '#B8E0D2', // Pastel Celadon Sage
  '#FED1BA', // Pastel Peach
  '#D7E3FC', // Pastel Periwinkle
  '#FDE2E4', // Pastel Rose Blossom
];

export const DEFAULT_FOUR_WHEELS_DATA = [
  {
    title: 'Vòng 1: Trưa nay ăn gì?',
    options: ['Phở bò', 'Bún chả', 'Cơm tấm', 'Bánh mì chảo', 'Bún bò Huế', 'Gà rán'],
  },
  {
    title: 'Vòng 2: Ai trả tiền hôm nay?',
    options: ['Bình', 'Hạnh', 'Campuchia chia đều', 'Người ít tuổi nhất'],
  },
  {
    title: 'Vòng 3: Nước uống gì đây?',
    options: ['Trà sữa trân châu', 'Cà phê muối', 'Nước ép cam', 'Trà đào cam sả'],
  },
  {
    title: 'Vòng 4: Kèo tăng hai đi đâu?',
    options: ['Đi xem phim', 'Hát Karaoke', 'Dạo phố hóng gió', 'Đi về ngủ'],
  },
];

@Injectable()
export class CircleToolsSupportService {
  readonly activeLiveWheelSessions = new Map<string, LiveWheelSession>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly redis?: RedisService,
    @Optional()
    @Inject(forwardRef(() => CirclesService))
    private readonly circlesService?: CirclesService,
  ) {}

  private getMemberMetaCacheKey(circleId: string, userId: string): string {
    return `circle:${circleId}:member:${userId}:meta`;
  }

  getActiveLiveWheelSnapshot(circleId: string): LiveWheelSession | null {
    const session = this.activeLiveWheelSessions.get(circleId);
    if (!session) return null;
    if (session.stageStatus === 'finished') return null;
    if (Date.now() > session.startedAt + session.durationMs) return null;
    return session;
  }

  /**
   * Helper: verify that the user is an active member of the specified circle (G2: Redis role + meta cache).
   */
  async getMemberOrThrow(circleId: string, userId: string) {
    if (this.circlesService) {
      const role = await this.circlesService.getCachedMemberRole(circleId, userId);
      if (!role) {
        throw new ForbiddenException('Bạn không phải là thành viên của vòng tròn này');
      }
    }

    const metaKey = this.getMemberMetaCacheKey(circleId, userId);
    if (this.redis) {
      try {
        const cached = await this.redis.get(metaKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch {
        // Fall through to database
      }
    }

    const member = await this.prisma.circleMember.findUnique({
      where: {
        circleId_userId: { circleId, userId },
      },
      include: {
        user: { select: CIRCLE_MEMBER_USER_SELECT },
      },
    });

    if (
      !member ||
      member.status === MemberStatus.LEFT ||
      member.status === MemberStatus.REMOVED
    ) {
      throw new ForbiddenException('Bạn không phải là thành viên của vòng tròn này');
    }

    if (this.redis) {
      try {
        const ttl = 300 + randomInt(60);
        await this.redis.set(
          metaKey,
          JSON.stringify({
            id: member.id,
            circleId: member.circleId,
            userId: member.userId,
            role: member.role,
            status: member.status,
            nickname: member.nickname ?? null,
            user: member.user
              ? {
                  id: member.user.id,
                  email: member.user.email,
                  profile: member.user.profile ?? null,
                }
              : undefined,
          }),
          ttl,
        );
      } catch {
        // Non-blocking
      }
    }

    return member;
  }

  collabActorName(member: any): string {
    return (
      member?.user?.profile?.displayName ||
      member?.user?.email?.split('@')[0] ||
      member?.nickname ||
      'Thành viên'
    );
  }

  /**
   * Append one entry to the collaboration activity log inside the caller's
   * database transaction. One entry per action, never collapsed per actor.
   */
  async recordCollabActivity(
    tx: Pick<Prisma.TransactionClient, 'collabActivityLog'>,
    entry: {
      circleId: string;
      entityType: 'POLL' | 'CALENDAR_EVENT' | 'PLANNING_SHEET';
      entityId: string;
      actorUserId?: string | null;
      actorName?: string | null;
      action: string;
      detail?: Record<string, unknown> | null;
    },
  ): Promise<void> {
    await tx.collabActivityLog.create({
      data: {
        circleId: entry.circleId,
        entityType: entry.entityType,
        entityId: entry.entityId,
        actorUserId: entry.actorUserId ?? null,
        actorName: entry.actorName ?? null,
        action: entry.action,
        detail: (entry.detail ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  /**
   * Read the latest activity entries for an entity newest-first (issue #245),
   * scoped by circleId with deterministic tie-breaking on id.
   */
  async getCollabActivity(
    circleId: string,
    entityType: 'POLL' | 'CALENDAR_EVENT' | 'PLANNING_SHEET',
    entityId: string,
    limit = 50,
  ): Promise<any[]> {
    if (!this.prisma.collabActivityLog?.findMany) {
      return [];
    }
    const rows = await this.prisma.collabActivityLog.findMany({
      where: { circleId, entityType, entityId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    return rows.map((row: any) => ({
      id: row.id,
      entityType: row.entityType,
      entityId: row.entityId,
      actorUserId: row.actorUserId ?? null,
      actorName: row.actorName ?? null,
      action: row.action,
      detail: row.detail ?? null,
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    }));
  }

  /**
   * Helper: check if a user can edit wheel content during a live session.
   * Host (creator or OWNER) always has edit permission.
   * If allowMembersToEdit is true, all circle members can edit.
   */
  canEditLiveWheel(circleId: string, userId: string, memberRole?: string): boolean {
    const session = this.activeLiveWheelSessions.get(circleId);
    if (!session) return true;
    if (
      !session.creatorId ||
      session.creatorId === userId ||
      memberRole === 'OWNER' ||
      memberRole === 'ADMIN'
    ) {
      return true;
    }
    return Boolean(session.allowMembersToEdit);
  }
}

export function __stripEdgeChars(value: string, chars: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && chars.includes(value[start]!)) start += 1;
  while (end > start && chars.includes(value[end - 1]!)) end -= 1;
  return value.slice(start, end);
}
