import {
  Injectable,
  BadRequestException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { StartLiveLocationDto, UpdateLiveLocationDto, SetMeetingPointDto } from '../dto/circle-tools.dto';
import { RedisService } from '../../../database/redis.service';
import { ChatGateway } from '../../chat/chat.gateway';
import { CircleToolsSupportService, PUBLIC_TOOL_USER_SELECT } from './circle-tools-support.service';

@Injectable()
export class LiveLocationService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly support: CircleToolsSupportService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
    @Optional() private readonly redis?: RedisService,
  ) {}

  async getActiveLiveLocations(circleId: string, userId: string) {
    await this.support.getMemberOrThrow(circleId, userId);

    const now = new Date();
    // Auto-mark expired records as inactive
    await this.prisma.liveLocationShare.updateMany({
      where: {
        circleId,
        isActive: true,
        expiresAt: { lte: now },
      },
      data: {
        isActive: false,
      },
    });

    const shares = await this.prisma.liveLocationShare.findMany({
      where: {
        circleId,
        isActive: true,
        expiresAt: { gt: now },
      },
      include: {
        member: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (!this.redis || shares.length === 0) {
      return shares;
    }

    return Promise.all(
      shares.map(async (share) => {
        try {
          const cached = await this.redis!.get(this.getLiveLocationCacheKey(circleId, share.memberId));
          if (!cached) return share;
          const parsed = JSON.parse(cached);
          return {
            ...share,
            latitude: typeof parsed.latitude === 'number' ? parsed.latitude : share.latitude,
            longitude: typeof parsed.longitude === 'number' ? parsed.longitude : share.longitude,
            updatedAt: parsed.updatedAt ? new Date(parsed.updatedAt) : share.updatedAt,
          };
        } catch {
          return share;
        }
      }),
    );
  }

  private getLiveLocationCacheKey(circleId: string, memberId: string): string {
    return `live_location:${circleId}:${memberId}`;
  }

  private getLiveLocationDbWriteKey(circleId: string, memberId: string): string {
    return `live_location_db_write:${circleId}:${memberId}`;
  }

  async startLiveLocation(circleId: string, userId: string, dto: StartLiveLocationDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const duration = [15, 30, 60].includes(dto.shareDuration) ? dto.shareDuration : 30;
    const expiresAt = new Date(Date.now() + duration * 60 * 1000);

    const existingShare = await this.prisma.liveLocationShare.findFirst({
      where: {
        circleId,
        memberId: member.id,
      },
      orderBy: { updatedAt: 'desc' },
    });

    let record;
    if (existingShare) {
      record = await this.prisma.liveLocationShare.update({
        where: { id: existingShare.id },
        data: {
          latitude: dto.latitude,
          longitude: dto.longitude,
          shareDuration: duration,
          expiresAt,
          isActive: true,
        },
        include: {
          member: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
      });
    } else {
      record = await this.prisma.liveLocationShare.create({
        data: {
          circleId,
          memberId: member.id,
          latitude: dto.latitude,
          longitude: dto.longitude,
          shareDuration: duration,
          expiresAt,
          isActive: true,
        },
        include: {
          member: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
      });
    }

    if (this.redis) {
      try {
        await this.redis.set(
          this.getLiveLocationCacheKey(circleId, member.id),
          JSON.stringify(record),
          duration * 60,
        );
        await this.redis.set(this.getLiveLocationDbWriteKey(circleId, member.id), '1', 30);
      } catch {
        // Non-blocking
      }
    }

    this.chatGateway?.broadcastLiveLocationUpdated(circleId, record);
    return record;
  }

  async updateLiveLocation(circleId: string, userId: string, dto: UpdateLiveLocationDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const now = new Date();
    const cacheKey = this.getLiveLocationCacheKey(circleId, member.id);
    const dbWriteKey = this.getLiveLocationDbWriteKey(circleId, member.id);

    let cachedShare: any = null;
    if (this.redis) {
      try {
        const raw = await this.redis.get(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.expiresAt && new Date(parsed.expiresAt) > now && parsed.isActive) {
            cachedShare = parsed;
          }
        }
      } catch {
        cachedShare = null;
      }
    }

    const activeShare = cachedShare ?? (await this.prisma.liveLocationShare.findFirst({
      where: {
        circleId,
        memberId: member.id,
        isActive: true,
        expiresAt: { gt: now },
      },
      include: {
        member: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
    }));

    if (!activeShare) {
      throw new BadRequestException('Phiên chia sẻ vị trí không tồn tại hoặc đã hết hạn');
    }

    const ttlRemaining = Math.max(
      1,
      Math.ceil((new Date(activeShare.expiresAt).getTime() - now.getTime()) / 1000),
    );

    const nextPayload = {
      ...activeShare,
      latitude: dto.latitude,
      longitude: dto.longitude,
      updatedAt: now.toISOString(),
      member: activeShare.member ?? {
        id: member.id,
        userId: member.userId,
        nickname: member.nickname ?? null,
        user: member.user ? { id: member.user.id, profile: member.user.profile ?? null } : undefined,
      },
    };

    let shouldWriteDb = true;
    if (this.redis) {
      try {
        await this.redis.set(cacheKey, JSON.stringify(nextPayload), ttlRemaining);
        const recentWrite = await this.redis.get(dbWriteKey);
        if (recentWrite) {
          shouldWriteDb = false;
        }
      } catch {
        shouldWriteDb = true;
      }
    }

    let resultPayload = nextPayload;
    if (shouldWriteDb) {
      const updated = await this.prisma.liveLocationShare.update({
        where: { id: activeShare.id },
        data: {
          latitude: dto.latitude,
          longitude: dto.longitude,
        },
        include: {
          member: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
      });
      resultPayload = updated;
      if (this.redis) {
        try {
          await this.redis.set(dbWriteKey, '1', 30);
          await this.redis.set(cacheKey, JSON.stringify(updated), ttlRemaining);
        } catch {
          // Non-blocking
        }
      }
    }

    // Broadcast delta immediately regardless of DB write coalescing (E6)
    this.chatGateway?.broadcastLiveLocationUpdated(circleId, resultPayload);
    return resultPayload;
  }

  async stopLiveLocation(circleId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    await this.prisma.liveLocationShare.updateMany({
      where: {
        circleId,
        memberId: member.id,
        isActive: true,
      },
      data: {
        isActive: false,
      },
    });

    if (this.redis) {
      try {
        await this.redis.del(this.getLiveLocationCacheKey(circleId, member.id));
        await this.redis.del(this.getLiveLocationDbWriteKey(circleId, member.id));
      } catch {
        // Non-blocking
      }
    }

    this.chatGateway?.broadcastLiveLocationStopped(circleId, {
      circleId,
      memberId: member.id,
    });

    return { success: true, stopped: true };
  }


  async getMeetingPoint(circleId: string, userId: string) {
    await this.support.getMemberOrThrow(circleId, userId);
    return this.prisma.circleMeetingPoint.findUnique({
      where: { circleId },
    });
  }

  async setMeetingPoint(circleId: string, userId: string, dto: SetMeetingPointDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const meetingPoint = await this.prisma.circleMeetingPoint.upsert({
      where: { circleId },
      update: {
        title: dto.title.trim(),
        latitude: dto.latitude,
        longitude: dto.longitude,
        address: dto.address?.trim() || null,
        updatedById: member.id,
      },
      create: {
        circleId,
        title: dto.title.trim(),
        latitude: dto.latitude,
        longitude: dto.longitude,
        address: dto.address?.trim() || null,
        updatedById: member.id,
      },
    });

    this.chatGateway?.broadcastMeetingPointUpdated(circleId, meetingPoint);
    return meetingPoint;
  }

  async deleteMeetingPoint(circleId: string, userId: string) {
    await this.support.getMemberOrThrow(circleId, userId);

    await this.prisma.circleMeetingPoint.deleteMany({
      where: { circleId },
    });

    this.chatGateway?.broadcastMeetingPointUpdated(circleId, null);
    return { success: true };
  }
}
