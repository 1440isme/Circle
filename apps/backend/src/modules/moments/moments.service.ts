import {
  BadRequestException,
  ConflictException,
  GoneException,
  ForbiddenException,
  Injectable,
  Optional,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, MemberStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ChatGateway } from '../chat/chat.gateway';
import {
  CreateMomentInput,
  ReplyMomentInput,
  Locale,
  locales,
} from '@circle/shared';
import { MomentEntity, MessageEntity } from '@circle/types';

import { ImageKitStorageService, mapMomentMedia, parsePrivateMedia } from '../storage/imagekit-storage.service';
import { NotificationEventsService } from '../notifications/notification-events.service';
import { MomentProcessingWorker } from './moment-processing.worker';

const MOMENT_INCLUDE = {
  author: {
    select: {
      id: true,
      email: true,
      profile: {
        select: {
          displayName: true,
          avatarUrl: true,
        },
      },
    },
  },
  visibilities: {
    include: {
      circle: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
        },
      },
    },
  },
  reactions: {
    take: 100,
    orderBy: { createdAt: 'desc' as const },
    include: {
      user: {
        select: {
          id: true,
          profile: {
            select: {
              displayName: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  },
};

@Injectable()
export class MomentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatGateway: ChatGateway,
    @Optional() private readonly notificationEvents?: NotificationEventsService,
    @Optional() private readonly imageKit?: ImageKitStorageService,
    @Optional() private readonly processingWorker?: MomentProcessingWorker,
  ) {}

  /**
   * Helper to format moments with reaction aggregates and current user reaction state
   */
  private transformMoments(moments: any[], currentUserId: string): MomentEntity[] {
    return moments.map((m) => {
      const isAuthor = m.authorId === currentUserId;
      const reactionCounts: Record<string, number> = {};
      let userReaction: string | null = null;

      if (Array.isArray(m.reactions)) {
        for (const r of m.reactions) {
          if (isAuthor) {
            reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
          }
          if (r.userId === currentUserId) {
            userReaction = r.emoji;
          }
        }
      }

      return {
        id: m.id,
        authorId: m.authorId,
        processingStatus: m.processingStatus ?? 'READY',
        photoUrl: m.processingStatus && m.processingStatus !== 'READY' ? '' : this.imageKit ? mapMomentMedia(m.photoUrl, (url) => this.imageKit!.signPrivateMedia(url)) : m.photoUrl,
        mediaType: m.mediaType || 'IMAGE',
        ...(m.mediaType === 'VIDEO' && (!m.processingStatus || m.processingStatus === 'READY') && {
          photoLibraryVideoUrl: this.imageKit?.signMomentVideoForPhotos(m.photoUrl),
        }),
        caption: m.caption,
        locationName: m.locationName || null,
        address: m.address || null,
        latitude: m.latitude !== undefined && m.latitude !== null ? Number(m.latitude) : null,
        longitude: m.longitude !== undefined && m.longitude !== null ? Number(m.longitude) : null,
        capturedAt: m.capturedAt ? m.capturedAt.toISOString() : m.createdAt.toISOString(),
        createdAt: m.createdAt.toISOString(),
        updatedAt: m.updatedAt ? m.updatedAt.toISOString() : m.createdAt.toISOString(),
        author: m.author
          ? {
              id: m.author.id,
              email: m.author.email,
              profile: m.author.profile
                ? {
                    displayName: m.author.profile.displayName,
                    avatarUrl: m.author.profile.avatarUrl,
                  }
                : null,
            }
          : undefined,
        visibilities: Array.isArray(m.visibilities)
          ? m.visibilities.map((v: any) => ({
              id: v.id,
              momentId: v.momentId,
              circleId: v.circleId,
              createdAt: v.createdAt.toISOString(),
              circle: v.circle
                ? {
                    id: v.circle.id,
                    name: v.circle.name,
                    avatarUrl: v.circle.avatarUrl,
                  }
                : undefined,
            }))
          : [],
        reactions: isAuthor && Array.isArray(m.reactions)
          ? m.reactions.map((r: any) => ({
              id: r.id,
              momentId: r.momentId,
              userId: r.userId,
              emoji: r.emoji,
              createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : (r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString()),
              user: r.user
                ? {
                    id: r.user.id,
                    displayName: r.user.profile?.displayName || 'User',
                    avatarUrl: r.user.profile?.avatarUrl,
                  }
                : undefined,
            }))
          : [],
        reactionCounts: isAuthor ? reactionCounts : {},
        userReaction,
      };
    });
  }

  /**
   * POST /api/v1/moments — Publish a new moment visible to selected circles (Circle-based Privacy)
   */
  async create(userId: string, dto: CreateMomentInput, locale: Locale = 'vi'): Promise<MomentEntity> {
    const dict = locales[locale] || locales.vi;

    if (!Array.isArray(dto.circleIds) || dto.circleIds.length === 0) {
      throw new BadRequestException(dict.validation.momentCirclesRequired);
    }

    // Verify user is an ACTIVE member of all selected circles
    const memberships = await this.prisma.circleMember.findMany({
      where: {
        userId,
        circleId: { in: dto.circleIds },
        status: MemberStatus.ACTIVE,
      },
      select: { circleId: true },
    });

    const memberCircleIds = new Set(memberships.map((m) => m.circleId));
    const unauthorizedCircles = dto.circleIds.filter((id) => !memberCircleIds.has(id));

    if (unauthorizedCircles.length > 0) {
      throw new ForbiddenException(dict.circle.privateForbidden);
    }

    const mediaUrls: string[] = [];
    mapMomentMedia(dto.photoUrl, (url) => {
      mediaUrls.push(url);
      const ref = parsePrivateMedia(url);
      if (ref && (ref.folder !== 'moments' || ref.scope !== userId)) {
        throw new ForbiddenException(dict.circle.privateForbidden);
      }
      return url;
    });

    const data = {
      authorId: userId,
      photoUrl: dto.photoUrl.trim(),
      mediaType: dto.mediaType === 'VIDEO' ? 'VIDEO' as const : 'IMAGE' as const,
      caption: dto.caption?.trim() || null,
      locationName: dto.locationName?.trim() || null,
      address: dto.address?.trim() || null,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      visibilities: { create: [...new Set(dto.circleIds)].map((circleId) => ({ circleId })) },
    };

    if (dto.clientDraftId) {
      const draftId = dto.clientDraftId;
      const identity = { authorId: userId, clientDraftId: draftId };
      const findExisting = () => this.prisma.moment.findUnique({
        where: { authorId_clientDraftId: identity }, include: MOMENT_INCLUDE,
      });
      const existing = await findExisting();
      if (existing?.deletedAt) throw new GoneException();
      if (existing) return this.transformMoments([existing], userId)[0]!;

      try {
        const staged = await this.prisma.$transaction(async (tx) => {
          const files = await tx.momentProcessingFile.findMany({
            where: { ownerId: userId, draftId },
          });
          if (files.length === 0 && data.mediaType === 'VIDEO') {
            return tx.moment.create({
              data: {
                ...data,
                clientDraftId: draftId,
                processingStatus: 'READY',
                publicationPending: false,
              },
              include: MOMENT_INCLUDE,
            });
          }
          const main = files.find(({ part }) => part === 'main');
          const pip = files.find(({ part }) => part === 'pip');
          if (files.some((file) => !['PENDING', 'READY'].includes(file.status) || file.momentId !== null) ||
              !main?.imageKitId || main.publicUrl !== mediaUrls[0] ||
              mediaUrls.length !== (pip ? 2 : 1) ||
              (pip && (!pip.imageKitId || pip.publicUrl !== mediaUrls[1] || data.mediaType === 'VIDEO'))) {
            throw new BadRequestException(dict.validation.momentPhotoUrlInvalid);
          }
          const ready = files.every((file) => file.status === 'READY');
          const moment = await tx.moment.create({
            data: { ...data, clientDraftId: draftId, processingStatus: ready ? 'READY' : 'PROCESSING', publicationPending: ready },
            include: MOMENT_INCLUDE,
          });
          const linked = await tx.momentProcessingFile.updateMany({
            where: { id: { in: files.map(({ id }) => id) }, momentId: null },
            data: { momentId: moment.id },
          });
          if (linked.count !== files.length) throw new ConflictException();
          return moment;
        });
        if (staged.processingStatus === 'READY') {
          await this.notificationEvents?.notifyMoment(userId, staged.id, dto.circleIds);
          const formatted = this.transformMoments([staged], userId)[0]!;
          this.chatGateway.broadcastMomentNew?.(dto.circleIds, formatted);
          return formatted;
        }
        this.processingWorker?.wake();
        return this.transformMoments([staged], userId)[0]!;
      } catch (error) {
        const replay = await findExisting();
        if (replay?.deletedAt) throw new GoneException();
        if (replay) return this.transformMoments([replay], userId)[0]!;
        throw error;
      }
    }

    if (this.imageKit && await this.prisma.momentProcessingFile.findFirst({
      where: { publicUrl: { in: mediaUrls } }, select: { id: true },
    })) throw new BadRequestException(dict.validation.momentPhotoUrlInvalid);

    const moment = await this.prisma.moment.create({ data, include: MOMENT_INCLUDE });

    await this.notificationEvents?.notifyMoment(userId, moment.id, dto.circleIds);

    const formatted = this.transformMoments([moment], userId)[0]!;
    this.chatGateway.broadcastMomentNew?.(dto.circleIds, formatted);

    return formatted;
  }

  async retryProcessing(userId: string, id: string): Promise<MomentEntity> {
    const moment = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.moment.findFirst({
        where: { id, authorId: userId, deletedAt: null }, include: MOMENT_INCLUDE,
      });
      if (!existing) throw new NotFoundException();
      if (existing.processingStatus !== 'FAILED') return existing;
      const claimed = await tx.moment.updateMany({
        where: { id, processingStatus: 'FAILED', deletedAt: null },
        data: { processingStatus: 'PROCESSING' },
      });
      if (!claimed.count) return tx.moment.findUniqueOrThrow({ where: { id }, include: MOMENT_INCLUDE });
      await tx.momentProcessingFile.updateMany({
        where: { momentId: id, status: 'FAILED' },
        data: { status: 'PENDING', attempts: 0, nextAttemptAt: new Date(), leaseToken: null, leaseUntil: null },
      });
      return { ...existing, processingStatus: 'PROCESSING' as const };
    });
    this.processingWorker?.wake();
    return this.transformMoments([moment], userId)[0]!;
  }

  private resolvePageLimit(limit?: number): number {
    if (!limit || !Number.isFinite(limit)) return 50;
    return Math.min(Math.max(Math.trunc(limit), 1), 50);
  }

  /**
   * GET /api/v1/moments/feed — Get aggregated moments feed from all Circles user belongs to
   */
  async getFeed(
    userId: string,
    _locale: Locale = 'vi',
    pagination?: { cursor?: string; limit?: number },
  ): Promise<MomentEntity[]> {
    // 1. Get all circles user is currently an ACTIVE member of
    const memberships = await this.prisma.circleMember.findMany({
      where: { userId, status: MemberStatus.ACTIVE },
      select: { circleId: true },
    });

    const circleIds = memberships.map((m) => m.circleId);
    if (circleIds.length === 0) {
      return [];
    }

    const take = this.resolvePageLimit(pagination?.limit);
    const cursor = pagination?.cursor?.trim();

    // 2. Fetch moments visible to at least one of user's circles
    const moments = await this.prisma.moment.findMany({
      where: {
        deletedAt: null,
        processingStatus: 'READY',
        visibilities: {
          some: {
            circleId: { in: circleIds },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      ...(cursor && { skip: 1, cursor: { id: cursor } }),
      include: MOMENT_INCLUDE,
    });

    return this.transformMoments(moments, userId);
  }

  /**
   * GET /api/v1/moments/me — Get user's personal moments archive/history (Owner moments)
   */
  async getMyMoments(
    userId: string,
    pagination?: { cursor?: string; limit?: number; circleId?: string },
  ): Promise<MomentEntity[]> {
    const take = this.resolvePageLimit(pagination?.limit);
    const cursor = pagination?.cursor?.trim();

    const moments = await this.prisma.moment.findMany({
      where: {
        authorId: userId,
        deletedAt: null,
        ...(pagination?.circleId && { visibilities: { some: { circleId: pagination.circleId } } }),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      ...(cursor && { skip: 1, cursor: { id: cursor } }),
      include: MOMENT_INCLUDE,
    });

    return this.transformMoments(moments, userId);
  }

  /**
   * GET /api/v1/moments/circle/:circleId — Get moments shared within a specific Circle
   */
  async getByCircle(
    userId: string,
    circleId: string,
    locale: Locale = 'vi',
    pagination?: { cursor?: string; limit?: number },
  ): Promise<MomentEntity[]> {
    const dict = locales[locale] || locales.vi;

    // Verify user is an ACTIVE member of this Circle
    const member = await this.prisma.circleMember.findFirst({
      where: { userId, circleId, status: MemberStatus.ACTIVE },
      select: { id: true },
    });

    if (!member) {
      throw new ForbiddenException(dict.circle.privateForbidden);
    }

    const take = this.resolvePageLimit(pagination?.limit);
    const cursor = pagination?.cursor?.trim();

    const moments = await this.prisma.moment.findMany({
      where: {
        deletedAt: null,
        processingStatus: 'READY',
        visibilities: {
          some: { circleId },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      ...(cursor && { skip: 1, cursor: { id: cursor } }),
      include: MOMENT_INCLUDE,
    });

    return this.transformMoments(moments, userId);
  }

  /**
   * POST /api/v1/moments/:id/react — React with emoji or toggle off existing reaction
   */
  async react(
    userId: string,
    momentId: string,
    emoji: string,
    locale: Locale = 'vi',
  ): Promise<{ reacted: boolean; emoji: string }> {
    const dict = locales[locale] || locales.vi;

    const moment = await this.prisma.moment.findUnique({
      where: { id: momentId },
      include: {
        visibilities: { select: { circleId: true } },
      },
    });

    if (!moment || moment.deletedAt || (moment.processingStatus && moment.processingStatus !== 'READY')) {
      throw new NotFoundException(dict.moments.momentNotFound);
    }

    // Author cannot react to their own moment
    if (moment.authorId === userId) {
      throw new ForbiddenException(dict.moments.cannotReactOwnMoment);
    }

    // Verify user has access to this moment (ACTIVE member of at least one visible circle)
    const circleIds = moment.visibilities.map((v) => v.circleId);
    const membership = await this.prisma.circleMember.findFirst({
      where: {
        userId,
        circleId: { in: circleIds },
        status: MemberStatus.ACTIVE,
      },
      select: { id: true },
    });

    if (!membership) {
      throw new ForbiddenException(dict.circle.privateForbidden);
    }

    const where = { momentId, userId };
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const reacted = await this.prisma.$transaction(async (tx) => {
          const existing = await tx.momentReaction.findMany({ where });
          if (existing.length) await tx.momentReaction.deleteMany({ where });
          if (existing.some((reaction) => reaction.emoji === emoji)) return false;

          await tx.momentReaction.create({ data: { ...where, emoji } });
          return true;
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

        this.chatGateway.broadcastMomentReaction?.(circleIds, { momentId, userId, emoji, reacted });
        return { reacted, emoji };
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) ||
            !['P2002', 'P2034'].includes(error.code)) {
          throw error;
        }
      }
    }

    throw new ConflictException();
  }

  /**
   * DELETE /api/v1/moments/:id — Delete a moment (author only)
   */
  async delete(userId: string, momentId: string, locale: Locale = 'vi'): Promise<{ success: boolean }> {
    const dict = locales[locale] || locales.vi;

    const moment = await this.prisma.moment.findUnique({
      where: { id: momentId },
      include: {
        visibilities: { select: { circleId: true } },
      },
    });

    if (!moment || moment.deletedAt) {
      throw new NotFoundException(dict.moments.momentNotFound);
    }

    if (moment.authorId !== userId) {
      throw new ForbiddenException(dict.circle.updateForbidden);
    }

    await this.prisma.moment.update({
      where: { id: momentId },
      data: { deletedAt: new Date() },
    });

    const circleIds = Array.isArray(moment.visibilities)
      ? moment.visibilities.map((v) => v.circleId)
      : [];
    this.chatGateway.broadcastMomentDeleted?.(circleIds, momentId);

    return { success: true };
  }

  /**
   * POST /api/v1/moments/:id/reply — Reply to a Moment by sending a message with photo quote directly into the Circle's group chat
   */
  async replyMoment(
    userId: string,
    momentId: string,
    dto: ReplyMomentInput,
    locale: Locale = 'vi',
  ): Promise<MessageEntity> {
    const dict = locales[locale] || locales.vi;

    // 1. Verify Moment existence and not deleted
    const moment = await this.prisma.moment.findUnique({
      where: { id: momentId },
      include: {
        author: {
          include: {
            profile: true,
          },
        },
        visibilities: {
          select: { circleId: true },
        },
      },
    });

    if (!moment || moment.deletedAt || (moment.processingStatus && moment.processingStatus !== 'READY')) {
      throw new NotFoundException(dict.moments.momentNotFound || dict.auth.userNotFound);
    }

    // 2. Verify Moment is shared with target Circle
    const isVisibleInCircle = moment.visibilities.some((v) => v.circleId === dto.circleId);
    if (!isVisibleInCircle) {
      throw new ForbiddenException(dict.moments.momentNotVisibleInCircle || dict.circle.privateForbidden);
    }

    // 3. Verify user is an active member of this Circle
    const member = await this.prisma.circleMember.findUnique({
      where: {
        circleId_userId: {
          circleId: dto.circleId,
          userId,
        },
      },
      include: {
        user: {
          include: {
            profile: true,
          },
        },
      },
    });

    if (
      !member ||
      member.status === MemberStatus.LEFT ||
      member.status === MemberStatus.REMOVED
    ) {
      throw new ForbiddenException(dict.chat.notCircleMember);
    }

    // 4. Find or create the primary text channel for this Circle
    let channel = await this.prisma.channel.findFirst({
      where: {
        circleId: dto.circleId,
        type: 'TEXT',
      },
      orderBy: { createdAt: 'asc' },
    });

    if (!channel) {
      channel = await this.prisma.channel.create({
        data: {
          circleId: dto.circleId,
          name: 'general',
          type: 'TEXT',
        },
      });
    }

    // 5. Build moment quote title and structured metadata
    const momentAuthorName =
      moment.author?.profile?.displayName || moment.author?.email?.split('@')[0] || 'User';
    const momentAuthorAvatar = moment.author?.profile?.avatarUrl || null;
    const quoteTitle = moment.caption
      ? dict.moments.quoteMomentCaption.replace('{caption}', moment.caption)
      : dict.moments.quoteMomentAuthor.replace('{author}', momentAuthorName);

    const momentMetadata = JSON.stringify({
      type: 'MOMENT_REPLY',
      momentId: moment.id,
      authorName: momentAuthorName,
      authorAvatar: momentAuthorAvatar,
      caption: moment.caption || null,
      createdAt: moment.createdAt ? (typeof moment.createdAt.toISOString === 'function' ? moment.createdAt.toISOString() : String(moment.createdAt)) : new Date().toISOString(),
      fallbackTitle: quoteTitle,
    });

    // 6. Create Message in Circle's Channel
    const rawMessage = await this.prisma.message.create({
      data: {
        channelId: channel.id,
        memberId: member.id,
        type: 'FILE',
        content: dto.message.trim(),
        fileUrl: moment.photoUrl,
        fileName: momentMetadata,
        fileSize: 0,
      },
      include: {
        sender: {
          include: {
            user: {
              select: {
                id: true,
                profile: {
                  select: {
                    displayName: true,
                    avatarUrl: true,
                  },
                },
              },
            },
          },
        },
        reactions: {
          take: 100,
          orderBy: { createdAt: 'desc' },
          include: {
            member: {
              include: {
                user: {
                  select: {
                    id: true,
                    profile: {
                      select: {
                        displayName: true,
                        avatarUrl: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        pinnedRecord: true,
      },
    });

    // 7. Format message entity (compact sender without email/bio/dateOfBirth)
    const formattedMessage: MessageEntity = {
      id: rawMessage.id,
      channelId: rawMessage.channelId,
      memberId: rawMessage.memberId,
      type: rawMessage.type as any,
      content: rawMessage.content,
      fileUrl: rawMessage.fileUrl,
      fileName: rawMessage.fileName,
      fileSize: rawMessage.fileSize,
      audioDuration: rawMessage.audioDuration,
      replyToId: rawMessage.replyToId,
      sentAt: rawMessage.sentAt.toISOString(),
      updatedAt: rawMessage.updatedAt.toISOString(),
      sender: rawMessage.sender
        ? {
            id: rawMessage.sender.id,
            circleId: rawMessage.sender.circleId,
            userId: rawMessage.sender.userId,
            role: rawMessage.sender.role as any,
            nickname: rawMessage.sender.nickname,
            joinedAt: rawMessage.sender.joinedAt.toISOString(),
            updatedAt: rawMessage.sender.updatedAt.toISOString(),
            user: rawMessage.sender.user
              ? {
                  id: rawMessage.sender.user.id,
                  profile: rawMessage.sender.user.profile
                    ? {
                        displayName: rawMessage.sender.user.profile.displayName,
                        avatarUrl: rawMessage.sender.user.profile.avatarUrl,
                      }
                    : null,
                }
              : undefined,
          }
        : undefined,
      replyTo: null,
      reactions: [],
      reactionCounts: {},
      userReactions: [],
      isPinned: false,
    };

    // 8. Broadcast realtime message to all Circle members in the channel
    this.chatGateway.broadcastNewMessage(channel.id, formattedMessage);

    return formattedMessage;
  }
}
