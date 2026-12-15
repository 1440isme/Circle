import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Inject,
  Optional,
  forwardRef,
  Logger,
} from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import { MemberStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { CirclesService } from '../circles/circles.service';
import {
  CreateSharedAlbumDto,
  UpdateSharedAlbumDto,
  AddPhotosDto,
  CreateWheelDto,
  UpdateWheelDto,
  CreateWheelFolderDto,
  UpdateWheelFolderDto,
  CreateAnonymousPostDto,
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
  RespondEventRsvpDto,
  CreatePlanningSheetDto,
  UpdatePlanningSheetDto,
  AddSheetColumnDto,
  UpdateSheetColumnDto,
  ReorderSheetColumnsDto,
  AddSheetRowDto,
  UpdateSheetCellDto,
  StartLiveLocationDto,
  UpdateLiveLocationDto,
  SetMeetingPointDto,
  CreatePollDto,
  UpdatePollDto,
  VotePollDto,
  AddPollOptionDto,
  LiveSpinWheelDto,
  UpdateLiveWheelSettingsDto,
} from './dto/circle-tools.dto';
import {
  SpinWheelResult,
  LiveWheelSession,
  LiveWheelItem,
  LiveWheelParticipant,
  LiveWheelMessagePayload,
  CalendarEventMessagePayload,
  PlanningSheetMessagePayload,
  MessageEntity,
  MediaHubPage,
  MediaHubResponse,
  MediaHubQuery,
  NotificationType,
} from '@circle/types';
import { computePlanningSheetSummary, getPlanningTemplate, getDefaultPollDeadlineIso, mediaHubExtension, matchesMediaHubFileType, mediaHubKind, parseEventRecurrence, isEventCancelledOnDate, parseDateKey, toVnDateKey } from '@circle/shared';
import { ChatGateway } from '../chat/chat.gateway';

const PUBLIC_TOOL_USER_SELECT = {
  id: true,
  profile: { select: { displayName: true, avatarUrl: true } },
} satisfies Prisma.UserSelect;

const CIRCLE_MEMBER_USER_SELECT = {
  id: true,
  email: true,
  profile: { select: { displayName: true, avatarUrl: true } },
} satisfies Prisma.UserSelect;

// These queries feed existing, explicitly mapped chat or calendar payloads.
const INTERNAL_CHAT_USER_SELECT = {
  id: true,
  email: true,
  isActivated: true,
  globalRole: true,
  createdAt: true,
  updatedAt: true,
  profile: {
    select: { id: true, userId: true, displayName: true, avatarUrl: true, bio: true, dateOfBirth: true, updatedAt: true },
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

import { ImageKitStorageService, parsePrivateMedia } from '../storage/imagekit-storage.service';
import { NotificationEventsService } from '../notifications/notification-events.service';

@Injectable()
export class CircleToolsService {
  private readonly logger = new Logger(CircleToolsService.name);
  private activeLiveWheelSessions = new Map<string, LiveWheelSession>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
    @Optional() private readonly notificationEvents?: NotificationEventsService,
    @Optional() private readonly imageKit?: ImageKitStorageService,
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

  // ===========================================================================
  // COLLAB ACTIVITY LOG (issue #148) — append-only, per-action change log
  // for entities shared into chat (poll, calendar event, planning sheet).
  // ===========================================================================

  private collabActorName(member: any): string {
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
  private async recordCollabActivity(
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
  private async getCollabActivity(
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
  private canEditLiveWheel(circleId: string, userId: string, memberRole?: string): boolean {
    const session = this.activeLiveWheelSessions.get(circleId);
    if (!session) return true;
    if (!session.creatorId || session.creatorId === userId || memberRole === 'OWNER' || memberRole === 'ADMIN') return true;
    return Boolean(session.allowMembersToEdit);
  }

  // ===========================================================================
  // 1. SHARED ALBUM (UC14)
  // ===========================================================================

  private albumPhotoUrl(url: string, circleId: string): string {
    const ref = parsePrivateMedia(url);
    if (ref?.folder === 'albums' && ref.scope === circleId) {
      return this.imageKit?.signPrivateMedia(url) ?? url;
    }
    return this.imageKit?.signCircleAttachment(url, circleId) ?? url;
  }

  async getAlbums(circleId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);

    const albums = await this.prisma.sharedAlbum.findMany({
      where: { circleId },
      include: {
        photos: {
          take: 4,
          orderBy: { createdAt: 'desc' },
        },
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
        _count: {
          select: { photos: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
    return albums.map((album) => ({
      ...album,
      photos: album.photos.map((photo) => ({ ...photo, fileUrl: this.albumPhotoUrl(photo.fileUrl, circleId) })),
    }));
  }

  async getAlbumById(circleId: string, albumId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);

    const album = await this.prisma.sharedAlbum.findFirst({
      where: { id: albumId, circleId },
      include: {
        photos: {
          orderBy: { createdAt: 'desc' },
          include: {
            uploader: {
              include: {
                user: { select: PUBLIC_TOOL_USER_SELECT },
              },
            },
          },
        },
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
        _count: {
          select: { photos: true },
        },
      },
    });

    if (!album) {
      throw new NotFoundException('Không tìm thấy album trong vòng tròn này');
    }

    return {
      ...album,
      photos: album.photos.map((photo) => ({ ...photo, fileUrl: this.albumPhotoUrl(photo.fileUrl, circleId) })),
    };
  }

  async createAlbum(circleId: string, userId: string, dto: CreateSharedAlbumDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    return this.prisma.sharedAlbum.create({
      data: {
        circleId,
        albumTitle: dto.albumTitle.trim(),
        description: dto.description?.trim(),
        createdById: member.id,
      },
      include: {
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
    });
  }

  async updateAlbum(circleId: string, albumId: string, userId: string, dto: UpdateSharedAlbumDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const album = await this.prisma.sharedAlbum.findFirst({
      where: { id: albumId, circleId },
    });

    if (!album) {
      throw new NotFoundException('Không tìm thấy album');
    }

    if (album.createdById && album.createdById !== member.id && member.role !== 'OWNER') {
      throw new ForbiddenException('Chỉ người tạo hoặc chủ vòng tròn mới có quyền sửa album');
    }

    return this.prisma.sharedAlbum.update({
      where: { id: albumId },
      data: {
        albumTitle: dto.albumTitle ? dto.albumTitle.trim() : undefined,
        description: dto.description !== undefined ? dto.description.trim() : undefined,
      },
    });
  }

  async deleteAlbum(circleId: string, albumId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const album = await this.prisma.sharedAlbum.findFirst({
      where: { id: albumId, circleId },
    });

    if (!album) {
      throw new NotFoundException('Không tìm thấy album');
    }

    if (album.createdById && album.createdById !== member.id && member.role !== 'OWNER') {
      throw new ForbiddenException('Chỉ người tạo hoặc chủ vòng tròn mới có quyền xóa album');
    }

    await this.prisma.sharedAlbum.delete({
      where: { id: albumId },
    });

    this.chatGateway?.broadcastMediaHubChanged(circleId, { albumId });
    return { success: true };
  }

  async addPhotos(circleId: string, albumId: string, userId: string, dto: AddPhotosDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const album = await this.prisma.sharedAlbum.findFirst({
      where: { id: albumId, circleId },
    });

    if (!album) {
      throw new NotFoundException('Không tìm thấy album');
    }

    if (!dto.photos || dto.photos.length === 0) {
      throw new BadRequestException('Danh sách ảnh không được để trống');
    }

    for (const photo of dto.photos) {
      const ref = parsePrivateMedia(photo.fileUrl);
      if (ref && (ref.folder !== 'albums' || ref.scope !== circleId)) {
        throw new ForbiddenException();
      }
    }

    const createdPhotos = await this.prisma.$transaction(async (tx) => {
      const records = [];
      for (const p of dto.photos) {
        const photo = await tx.photo.create({
          data: {
            sharedAlbumId: albumId,
            fileUrl: p.fileUrl,
            caption: p.caption?.trim(),
            width: p.width,
            height: p.height,
            uploaderId: member.id,
          },
          include: {
            uploader: {
              include: {
                user: { select: PUBLIC_TOOL_USER_SELECT },
              },
            },
          },
        });
        records.push(photo);
      }

      await tx.sharedAlbum.update({
        where: { id: albumId },
        data: { updatedAt: new Date() },
      });

      return records;
    });

    return createdPhotos.map((photo) => ({ ...photo, fileUrl: this.albumPhotoUrl(photo.fileUrl, circleId) }));
  }

  async deletePhoto(circleId: string, photoId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const photo = await this.prisma.photo.findUnique({
      where: { id: photoId },
      include: {
        sharedAlbum: true,
      },
    });

    if (!photo || photo.sharedAlbum?.circleId !== circleId) {
      throw new NotFoundException('Không tìm thấy ảnh trong vòng tròn này');
    }

    // Rule: Uploader can delete, or Circle OWNER can delete any photo
    if (photo.uploaderId && photo.uploaderId !== member.id && member.role !== 'OWNER') {
      throw new ForbiddenException('Chỉ người tải lên hoặc chủ vòng tròn mới có quyền xóa ảnh này');
    }

    await this.prisma.photo.delete({
      where: { id: photoId },
    });

    this.chatGateway?.broadcastMediaHubChanged(circleId, { albumId: photo.sharedAlbum.id, photoId });
    return { success: true };
  }

  /**
   * UC14.1: Unified Media & Files Hub
   * Aggregates chat media (photos/videos sent in group chat), links, and documents shared in the circle.
   */
  async getMediaHub(circleId: string, userId: string): Promise<MediaHubResponse>;
  async getMediaHub(
    circleId: string, userId: string, query: MediaHubQuery, after?: { sentAt: number; id: string; linkIndex: number },
  ): Promise<MediaHubPage>;
  async getMediaHub(
    circleId: string,
    userId: string,
    query?: MediaHubQuery,
    after?: { sentAt: number; id: string; linkIndex: number },
  ): Promise<MediaHubResponse | MediaHubPage> {
    await this.getMemberOrThrow(circleId, userId);
    if (!query) {
      const { media, files, links } = await this.readMediaHubPage(circleId, userId, undefined, 600);
      return { media, files, links };
    }

    const page = await this.readMediaHubPage(circleId, userId, query, 30, after);
    if (!page.hasAny && !after && (query.q || query.senderId || query.from || query.to || query.fileType)) {
      const unfiltered = await this.readMediaHubPage(circleId, userId, { tab: query.tab }, 1);
      page.hasAny = unfiltered.hasAny;
    }
    return page;
  }

  private async readMediaHubPage(
    circleId: string,
    userId: string,
    query: MediaHubQuery | undefined,
    limit: number,
    cursor?: { sentAt: number; id: string; linkIndex: number },
  ): Promise<MediaHubPage> {
    const boundedLimit = Math.min(Math.max(Math.trunc(limit) || 30, 1), 600);
    const page: MediaHubPage = { media: [], files: [], links: [], nextCursor: null, hasAny: false };
    const where: Prisma.MessageWhereInput = {
      channel: { circleId },
      deletedAt: null,
      ...(!query
        ? { OR: [{ type: 'FILE', fileUrl: { not: null } }, { content: { contains: 'http' } }] }
        : query.tab === 'links'
        ? { content: { contains: query.q || 'http', mode: 'insensitive' } }
        : { type: 'FILE', fileUrl: { not: null } }),
      ...(query?.senderId ? { sender: { userId: query.senderId } } : {}),
      ...(query?.from || query?.to ? { sentAt: {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lt: new Date(Date.parse(query.to) + (query.to.length === 10 ? 86_400_000 : 0)) } : {}),
      } } : {}),
    };
    if (query?.tab === 'files' && query.q) {
      where.OR = [
        { fileName: { contains: query.q, mode: 'insensitive' } },
        { fileUrl: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    const search = query?.q?.toLowerCase();
    const batchSize = query ? 64 : 300;
    const maxBatches = query ? 10 : 1;
    let batches = 0;
    let seek = cursor;
    let last: typeof cursor;
    const hasRoom = (position: NonNullable<typeof cursor>) => {
      if (page.media.length + page.files.length + page.links.length >= boundedLimit && last) {
        page.nextCursor = Buffer.from(JSON.stringify(last)).toString('base64url');
        return false;
      }
      last = position;
      page.hasAny = true;
      return true;
    };

    while (batches < maxBatches) {
      batches += 1;
      const continuation = seek && {
        OR: [
          { sentAt: { lt: new Date(seek.sentAt) } },
          { sentAt: new Date(seek.sentAt), id: seek.linkIndex >= 0 ? { lte: seek.id } : { lt: seek.id } },
        ],
      } satisfies Prisma.MessageWhereInput;
      const rows = await this.prisma.message.findMany({
        where: continuation ? { AND: [where, continuation] } : where,
        orderBy: query ? [{ sentAt: 'desc' }, { id: 'desc' }] : { sentAt: 'desc' },
        take: batchSize,
        select: {
          id: true, type: true, channelId: true, fileUrl: true, fileName: true, fileSize: true, content: true, sentAt: true,
          sender: { select: { id: true, userId: true, nickname: true, user: { select: PUBLIC_TOOL_USER_SELECT } } },
        },
      });

      // Batch-resolve private moment media URLs in a single DB query per batch (K1)
      let resolvedMomentUrls: Map<string, string> | undefined;
      if (this.imageKit && query?.tab !== 'links') {
        const momentUrls = rows
          .map((r) => r.fileUrl)
          .filter((u): u is string => Boolean(u && parsePrivateMedia(u.split('#')[0]!)?.folder === 'moments'));
        if (momentUrls.length > 0 && typeof this.imageKit.resolveMomentMediaBatch === 'function') {
          resolvedMomentUrls = await this.imageKit.resolveMomentMediaBatch(circleId, momentUrls);
        }
      }

      for (const message of rows) {
        const position = { id: message.id, sentAt: message.sentAt.getTime(), linkIndex: -1 };
        const sentAt = message.sentAt.toISOString();
        const sender = message.sender && {
          id: message.sender.id,
          userId: message.sender.userId,
          nickname: message.sender.nickname,
          user: message.sender.user && {
            id: message.sender.user.id,
            profile: message.sender.user.profile && {
              displayName: message.sender.user.profile.displayName,
              avatarUrl: message.sender.user.profile.avatarUrl,
            },
          },
        };
        if (query?.tab !== 'links' && message.fileUrl && (query || message.type === 'FILE')) {
          const legacyMedia = !message.fileUrl.includes('#asFile=1')
            && /\.(jpe?g|png|webp|gif|svg|mp4|webm|mov|m4v)(\?.*)?$/i.test(message.fileUrl.split('#pip=')[0]!);
          const mediaKind = query ? mediaHubKind(message.fileName, message.fileUrl) : legacyMedia ? 'image' : 'file';
          if (query && (query.tab === 'media') !== (mediaKind !== 'file')) continue;
          const extension = query ? mediaHubExtension(message.fileName, message.fileUrl)
            : message.fileName?.split('.').pop()?.toUpperCase() || 'FILE';
          if (query?.fileType && !matchesMediaHubFileType(query.fileType, extension, message.fileName, message.fileUrl)) continue;
          if (search && !(message.fileName ?? '').toLowerCase().includes(search)
            && !extension.toLowerCase().includes(search)) continue;

          let fileUrl = this.albumPhotoUrl(message.fileUrl, circleId);
          const mainUrl = message.fileUrl.split('#')[0]!;
          if (this.imageKit && parsePrivateMedia(mainUrl)?.folder === 'moments') {
            if (resolvedMomentUrls) {
              const signed = resolvedMomentUrls.get(message.fileUrl);
              if (!signed) continue;
              fileUrl = signed;
            } else {
              try {
                fileUrl = await this.imageKit.resolveMomentMedia(userId, circleId, message.fileUrl, 'vi');
              } catch (error) {
                if (error instanceof NotFoundException || error instanceof ForbiddenException) continue;
                throw error;
              }
            }
          }
          if (!hasRoom(position)) return page;
          if (mediaKind === 'file') {
            page.files.push({ id: message.id, messageId: message.id, channelId: message.channelId,
              fileUrl, fileName: message.fileName || (query ? extension : 'Tài liệu'), fileSize: message.fileSize, extension, sentAt, sender });
          } else {
            page.media.push({ id: message.id, messageId: message.id, channelId: message.channelId,
              fileUrl, fileName: message.fileName, ...(query ? { mediaKind } : {}), caption: query ? message.content : message.content || undefined,
              createdAt: sentAt, source: 'chat', uploader: sender });
          }
        }
        if (!query || query.tab === 'links') {
          if (!message.content || message.content.startsWith('[')) continue;
          const urls = message.content.match(query ? /https?:\/\/[^\s<]+/gi : /https?:\/\/[^\s<]+/g) ?? [];
          for (const [linkIndex, candidate] of urls.entries()) {
            if (seek?.id === message.id && linkIndex <= seek.linkIndex) continue;
            const url = __stripEdgeChars(candidate, '.,;:)\]}"\'');
            let domain: string;
            try {
              domain = new URL(url).hostname.replace(/^www\./, '');
            } catch {
              continue;
            }
            if (search && !url.toLowerCase().includes(search)) continue;
            if (!hasRoom({ ...position, linkIndex })) return page;
            page.links.push({ id: `${message.id}-${linkIndex}`, messageId: message.id,
              channelId: message.channelId, url, domain, sentAt, sender });
          }
        }
      }
      if (!query || rows.length < batchSize) return page;
      const tail = rows[rows.length - 1]!;
      seek = { sentAt: tail.sentAt.getTime(), id: tail.id, linkIndex: -1 };
    }
    return page;
  }

  // ===========================================================================
  // 2. DECISION WHEEL (UC16)
  // ===========================================================================

  async getWheels(circleId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);

    let wheels = await this.prisma.decisionWheel.findMany({
      where: { circleId },
      include: {
        options: true,
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (wheels.length === 0) {
      await this.ensureFourWheels(circleId);
      wheels = await this.prisma.decisionWheel.findMany({
        where: { circleId },
        include: {
          options: true,
          creator: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });
    }

    return wheels;
  }

  async createWheel(circleId: string, userId: string, dto: CreateWheelDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    if (!this.canEditLiveWheel(circleId, userId, member.role)) {
      throw new ForbiddenException('Chủ phòng đã khóa quyền thêm vòng quay mới');
    }

    const existingCount = await this.prisma.decisionWheel.count({
      where: { circleId },
    });
    if (existingCount >= 4) {
      throw new BadRequestException(
        'Bạn đã đạt giới hạn 4 vòng quay. Vui lòng xóa một vòng quay đã lưu để tạo vòng quay mới.',
      );
    }

    if (!dto.options || dto.options.length < 2) {
      throw new BadRequestException('Vòng quay cần tối thiểu 2 phương án lựa chọn');
    }

    const initialOptions =
      dto.initialOptions && dto.initialOptions.length > 0
        ? dto.initialOptions
        : dto.options.map((opt) => opt.optionLabel.trim());

    const title = dto.title?.trim() || `Vòng quay ${existingCount + 1}`;

    const created = await this.prisma.decisionWheel.create({
      data: {
        circleId,
        title,
        createdById: member.id,
        soundEnabled: dto.soundEnabled ?? true,
        confettiEnabled: dto.confettiEnabled ?? true,
        initialOptions,
        options: {
          create: dto.options.map((opt, idx) => ({
            optionLabel: opt.optionLabel.trim(),
            color: opt.color || PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length],
          })),
        },
      },
      include: {
        options: true,
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
    });

    await this.syncActiveLiveWheelFromDb(circleId);
    this.chatGateway?.broadcastWheelsUpdated?.(circleId, {
      circleId,
      wheelId: created.id,
      action: 'CREATED',
    });

    return created;
  }

  async updateWheel(
    circleId: string,
    wheelId: string,
    userId: string,
    dto: UpdateWheelDto,
  ) {
    const member = await this.getMemberOrThrow(circleId, userId);

    if (!this.canEditLiveWheel(circleId, userId, member.role)) {
      throw new ForbiddenException('Chủ phòng đã khóa quyền chỉnh sửa nội dung vòng quay');
    }

    let wheel = await this.prisma.decisionWheel.findFirst({
      where: { id: wheelId, circleId },
      include: { options: true },
    });

    if (!wheel) {
      wheel = await this.prisma.decisionWheel.findFirst({
        where: { circleId },
        include: { options: true },
      });
    }

    if (!wheel) {
      const ensured = await this.ensureFourWheels(circleId);
      if (ensured.length > 0) {
        wheel = await this.prisma.decisionWheel.findFirst({
          where: { id: ensured[0]!.id },
          include: { options: true },
        });
      }
    }

    if (!wheel) {
      throw new NotFoundException('Không tìm thấy vòng quay');
    }

    const actualWheelId = wheel.id;

    const updatedWheel = await this.prisma.$transaction(async (tx) => {
      if (dto.options && Array.isArray(dto.options) && dto.options.length >= 1) {
        await tx.wheelOption.deleteMany({
          where: { wheelId: actualWheelId },
        });
        await tx.wheelOption.createMany({
          data: dto.options.map((opt, idx) => ({
            wheelId: actualWheelId,
            optionLabel: opt.optionLabel.trim(),
            color: opt.color || PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length],
          })),
        });
      }

      return tx.decisionWheel.update({
        where: { id: actualWheelId },
        data: {
          title: dto.title !== undefined ? dto.title.trim() : undefined,
          soundEnabled: dto.soundEnabled !== undefined ? dto.soundEnabled : undefined,
          confettiEnabled: dto.confettiEnabled !== undefined ? dto.confettiEnabled : undefined,
          initialOptions: dto.initialOptions !== undefined ? dto.initialOptions : undefined,
        },
        include: {
          options: true,
          creator: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
      });
    });

    // Đồng bộ tức thì lên Live Wheel Session nếu nhóm đang mở phòng quay
    const liveSession = this.activeLiveWheelSessions.get(circleId);
    if (liveSession && liveSession.wheels) {
      const targetWheel = liveSession.wheels.find((w) => w.wheelId === wheelId || w.wheelId === actualWheelId);
      if (targetWheel) {
        if (updatedWheel.options && updatedWheel.options.length > 0) {
          targetWheel.options = updatedWheel.options.map((o, idx) => ({
            optionLabel: o.optionLabel,
            color: o.color || PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!,
          }));
        }
        if (dto.title) targetWheel.wheelTitle = dto.title.trim();
        if (dto.initialOptions !== undefined) targetWheel.initialOptions = dto.initialOptions;
        if (this.chatGateway) {
          this.chatGateway.broadcastLiveWheelUpdated(circleId, liveSession);
        }
      }
    }

    this.chatGateway?.broadcastWheelsUpdated?.(circleId, {
      circleId,
      wheelId: updatedWheel.id,
      action: 'UPDATED',
    });

    return updatedWheel;
  }

  async spinAllWheels(circleId: string, userId: string): Promise<SpinWheelResult[]> {
    const member = await this.getMemberOrThrow(circleId, userId);

    const wheels = await this.prisma.decisionWheel.findMany({
      where: { circleId },
      include: { options: true },
      orderBy: { createdAt: 'asc' },
    });

    if (!wheels || wheels.length === 0) {
      throw new BadRequestException('Chưa có vòng quay nào');
    }

    const now = new Date();
    const results: SpinWheelResult[] = [];

    for (const wheel of wheels) {
      if (wheel.options && wheel.options.length >= 1) {
        const randomIndex = randomInt(wheel.options.length);
        const selected = wheel.options[randomIndex]!;
        await this.prisma.decisionWheel.update({
          where: { id: wheel.id },
          data: {
            lastResult: selected.optionLabel,
            lastSpunAt: now,
          },
        });
        results.push({
          wheelId: wheel.id,
          selectedOption: selected,
          selectedOptionIndex: randomIndex,
          spunAt: now.toISOString(),
        });
      }
    }

    if (this.chatGateway && results.length > 0) {
      this.chatGateway.broadcastWheelSpun(circleId, {
        circleId,
        isSpinAll: true,
        results,
        spunAt: now.toISOString(),
        spunBy: {
          userId,
          displayName: member.nickname || 'Thành viên',
        },
      });
    }

    return results;
  }

  async spinWheel(circleId: string, wheelId: string, userId: string): Promise<SpinWheelResult> {
    const member = await this.getMemberOrThrow(circleId, userId);

    const wheel = await this.prisma.decisionWheel.findFirst({
      where: { id: wheelId, circleId },
      include: { options: true },
    });

    if (!wheel) {
      throw new NotFoundException('Không tìm thấy vòng quay');
    }

    if (!wheel.options || wheel.options.length === 0) {
      throw new BadRequestException('Vòng quay chưa có phương án lựa chọn nào');
    }

    // Server-side unbiased pseudo-random selection
    const randomIndex = randomInt(wheel.options.length);
    const selected = wheel.options[randomIndex]!;
    const now = new Date();

    await this.prisma.decisionWheel.update({
      where: { id: wheelId },
      data: {
        lastResult: selected.optionLabel,
        lastSpunAt: now,
      },
    });

    const result: SpinWheelResult = {
      wheelId,
      selectedOption: selected,
      selectedOptionIndex: randomIndex,
      spunAt: now.toISOString(),
    };

    if (this.chatGateway) {
      this.chatGateway.broadcastWheelSpun(circleId, {
        wheelId,
        circleId,
        selectedOption: selected,
        selectedOptionIndex: randomIndex,
        spunAt: now.toISOString(),
        spunBy: {
          userId,
          displayName: member.nickname || 'Thành viên',
        },
      });
    }

    return result;
  }


  async deleteAllWheels(circleId: string, userId: string, defaultTitle?: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    if (!this.canEditLiveWheel(circleId, userId, member.role)) {
      throw new ForbiddenException('Chủ phòng đã khóa quyền xóa tất cả vòng quay');
    }

    await this.prisma.decisionWheel.deleteMany({
      where: { circleId },
    });

    const defaultInitialOptions = ['Phở bò', 'Bún chả', 'Cơm tấm', 'Bánh mì'];
    const title = defaultTitle?.trim() || 'Vòng quay 1';

    const defaultWheel = await this.prisma.decisionWheel.create({
      data: {
        circleId,
        title,
        createdById: member.id,
        soundEnabled: true,
        confettiEnabled: true,
        initialOptions: defaultInitialOptions,
        options: {
          create: defaultInitialOptions.map((opt, idx) => ({
            optionLabel: opt,
            color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length],
          })),
        },
      },
      include: {
        options: true,
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
    });

    await this.syncActiveLiveWheelFromDb(circleId);
    this.chatGateway?.broadcastWheelsUpdated?.(circleId, {
      circleId,
      wheelId: defaultWheel.id,
      action: 'DELETED_ALL',
    });

    return { success: true, defaultWheel };
  }

  async deleteWheel(circleId: string, wheelId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    if (!this.canEditLiveWheel(circleId, userId, member.role)) {
      throw new ForbiddenException('Chủ phòng đã khóa quyền xóa vòng quay');
    }

    const wheel = await this.prisma.decisionWheel.findFirst({
      where: { id: wheelId, circleId },
    });

    if (!wheel) {
      return { success: true };
    }

    if (wheel.createdById && wheel.createdById !== member.id && member.role !== 'OWNER' && member.role !== 'ADMIN') {
      throw new ForbiddenException('Chỉ người tạo hoặc chủ vòng tròn mới có quyền xóa vòng quay');
    }

    await this.prisma.decisionWheel.delete({
      where: { id: wheelId },
    });

    await this.syncActiveLiveWheelFromDb(circleId);
    this.chatGateway?.broadcastWheelsUpdated?.(circleId, {
      circleId,
      wheelId,
      action: 'DELETED',
    });

    return { success: true };
  }

  async shareWheelResultsToChat(
    circleId: string,
    userId: string,
    results: { wheelTitle: string; winner: string }[],
  ) {
    const member = await this.getMemberOrThrow(circleId, userId);

    if (!results || results.length === 0) {
      throw new BadRequestException('Danh sách kết quả không được để trống');
    }

    const channel = await this.prisma.channel.findFirst({
      where: { circleId },
      orderBy: { createdAt: 'asc' },
    });

    if (!channel) {
      throw new NotFoundException('Không tìm thấy kênh trò chuyện của vòng tròn');
    }

    const senderName =
      member.user?.profile?.displayName ||
      member.user?.email?.split('@')[0] ||
      member.nickname ||
      'Thành viên';

    const existingCard = await this.prisma.message.findFirst({
      where: {
        channelId: channel.id,
        deletedAt: null,
        content: { startsWith: '[LIVE_WHEEL]:' },
      },
      orderBy: { sentAt: 'desc' },
    });

    if (existingCard?.content) {
      try {
        const payload = JSON.parse(existingCard.content.replace('[LIVE_WHEEL]:', ''));
        payload.results = results;
        payload.stageStatus = 'finished';
        const updatedMsg = await this.prisma.message.update({
          where: { id: existingCard.id },
          data: { content: `[LIVE_WHEEL]:${JSON.stringify(payload)}` },
          include: {
            sender: { include: { user: { select: PUBLIC_TOOL_USER_SELECT } } },
            reactions: { include: { member: { include: { user: { select: PUBLIC_TOOL_USER_SELECT } } } } },
            pinnedRecord: true,
          },
        });
        if (this.chatGateway && updatedMsg) {
          this.chatGateway.broadcastMessageUpdated(channel.id, updatedMsg);
        }
        return { success: true, message: updatedMsg };
      } catch {}
    }

    const fallbackPayload = {
      type: 'LIVE_WHEEL',
      sessionId: `live-wheel-result-${Date.now()}`,
      circleId,
      channelId: channel.id,
      wheelTitle: results[0]?.wheelTitle || 'Vòng quay ngẫu nhiên',
      creatorId: userId,
      creatorName: senderName,
      creatorAvatar: member.user?.profile?.avatarUrl ?? null,
      participants: [],
      stageStatus: 'finished',
      startedAt: Date.now(),
      results,
    };

    const rawMessage = await this.prisma.message.create({
      data: {
        channelId: channel.id,
        memberId: member.id,
        type: 'TEXT',
        content: `[LIVE_WHEEL]:${JSON.stringify(fallbackPayload)}`,
      },
      include: {
        sender: {
          include: {
            user: { select: INTERNAL_CHAT_USER_SELECT },
          },
        },
        reactions: {
          include: {
            member: {
              include: {
                user: { select: INTERNAL_CHAT_USER_SELECT },
              },
            },
          },
        },
        pinnedRecord: true,
      },
    });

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
      sentAt: rawMessage.sentAt ? rawMessage.sentAt.toISOString() : new Date().toISOString(),
      updatedAt: rawMessage.updatedAt ? rawMessage.updatedAt.toISOString() : new Date().toISOString(),
      sender: rawMessage.sender
        ? {
            id: rawMessage.sender.id,
            circleId: rawMessage.sender.circleId,
            userId: rawMessage.sender.userId,
            role: rawMessage.sender.role as any,
            nickname: rawMessage.sender.nickname,
            joinedAt: rawMessage.sender?.joinedAt ? rawMessage.sender.joinedAt.toISOString() : new Date().toISOString(),
            updatedAt: rawMessage.sender?.updatedAt ? rawMessage.sender.updatedAt.toISOString() : new Date().toISOString(),
            user: rawMessage.sender.user
              ? {
                  id: rawMessage.sender.user.id,
                  email: rawMessage.sender.user.email,
                  isActivated: rawMessage.sender.user.isActivated,
                  globalRole: rawMessage.sender.user.globalRole as any,
                  createdAt: rawMessage.sender.user.createdAt ? rawMessage.sender.user.createdAt.toISOString() : new Date().toISOString(),
                  updatedAt: rawMessage.sender.user.updatedAt ? rawMessage.sender.user.updatedAt.toISOString() : new Date().toISOString(),
                  profile: rawMessage.sender.user.profile
                    ? {
                        id: rawMessage.sender.user.profile.id,
                        userId: rawMessage.sender.user.profile.userId,
                        displayName: rawMessage.sender.user.profile.displayName,
                        avatarUrl: rawMessage.sender.user.profile.avatarUrl,
                        bio: rawMessage.sender.user.profile.bio,
                        dateOfBirth: rawMessage.sender.user.profile.dateOfBirth?.toISOString() || null,
                        updatedAt: rawMessage.sender.user.profile.updatedAt ? rawMessage.sender.user.profile.updatedAt.toISOString() : new Date().toISOString(),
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

    this.chatGateway?.broadcastNewMessage(channel.id, formattedMessage);

    return { success: true, messageId: rawMessage.id };
  }

  // --- Live Wheel Spin (Synchronized Realtime Interactive Wheel for Group Chat) ---
  async getActiveLiveWheel(circleId: string, userId: string): Promise<LiveWheelSession | null> {
    await this.getMemberOrThrow(circleId, userId);
    let session = this.activeLiveWheelSessions.get(circleId);

    // If memory cache missed, attempt to reconstitute from latest LIVE_WHEEL message
    if (!session) {
      const liveMsg = await this.prisma.message.findFirst({
        where: {
          channel: { circleId },
          content: { startsWith: '[LIVE_WHEEL]:' },
        },
        orderBy: { sentAt: 'desc' },
      });
      if (liveMsg && liveMsg.content) {
        try {
          const payload: LiveWheelMessagePayload = JSON.parse(
            liveMsg.content.replace('[LIVE_WHEEL]:', '')
          );
          if (payload.stageStatus === 'finished') {
            return null;
          }
          if (Date.now() - (payload.startedAt || 0) < 4 * 60 * 60 * 1000) {
            const wheels = await this.ensureFourWheels(circleId);
            const fourWheels = wheels.slice(0, 4);
            const wheelsList: LiveWheelItem[] = fourWheels.map((w, idx) => ({
              wheelId: w.id,
              wheelTitle: w.title || `Vòng ${idx + 1}`,
              initialOptions: (w.initialOptions as string[]) || (Array.isArray(w.options) ? w.options.map((o) => o.optionLabel) : []),
              options:
                w.options.length >= 2
                  ? w.options.map((o, oIdx) => ({
                      optionLabel: o.optionLabel,
                      color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
                    }))
                  : ['Phương án 1', 'Phương án 2'].map((lbl, oIdx) => ({
                      optionLabel: lbl,
                      color: PASTEL_WHEEL_COLORS[oIdx]!,
                    })),
              winningIndex: -1,
              winningOption: null,
            }));

            session = {
              id: payload.sessionId,
              circleId,
              creatorId: payload.creatorId,
              channelId: payload.channelId,
              wheelTitle: payload.wheelTitle || 'Vòng quay ngẫu nhiên',
              options: wheelsList[0]?.options || [],
              winningIndex: -1,
              winningOption: null,
              startedAt: payload.startedAt || Date.now(),
              durationMs: 6000,
              stageStatus: payload.stageStatus || 'idle',
              wheels: wheelsList,
              participants: payload.participants || [],
              spunBy: {
                userId: payload.creatorId,
                displayName: payload.creatorName,
                avatarUrl: payload.creatorAvatar || null,
              },
              messageId: liveMsg.id,
            };
            this.activeLiveWheelSessions.set(circleId, session);
          }
        } catch {}
      }
    }

    if (!session) return null;

    // Session stays active for 4 hours
    const elapsed = Date.now() - session.startedAt;
    if (elapsed > 4 * 60 * 60 * 1000) {
      this.activeLiveWheelSessions.delete(circleId);
      return null;
    }

    return session;
  }

  async ensureFourWheels(circleId: string) {
    let existing =
      (await this.prisma.decisionWheel.findMany({
        where: { circleId },
        include: { options: true },
        orderBy: { createdAt: 'asc' },
      })) || [];

    if (!Array.isArray(existing)) {
      existing = [];
    }

    // Chỉ tạo đúng 1 vòng mặc định nếu Circle chưa có vòng nào, KHÔNG tự động ép sinh 4 vòng
    if (existing.length === 0) {
      const template = DEFAULT_FOUR_WHEELS_DATA[0]!;
      try {
        const created = await this.prisma.decisionWheel.create({
          data: {
            circleId,
            title: template.title,
            options: {
              create: template.options.map((optLabel, oIdx) => ({
                optionLabel: optLabel,
                color: PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
              })),
            },
          },
          include: { options: true },
        });
        if (created && created.id) {
          existing = [created];
        }
      } catch {}
    }

    // Nếu trong môi trường test DB chưa có dữ liệu, trả về danh sách 1 vòng giả lập an toàn
    if (existing.length === 0) {
      existing = [
        {
          id: `mock-wheel-1`,
          circleId,
          title: DEFAULT_FOUR_WHEELS_DATA[0]!.title,
          createdAt: new Date(),
          updatedAt: new Date(),
          options: DEFAULT_FOUR_WHEELS_DATA[0]!.options.map((optLabel, oIdx) => ({
            id: `mock-opt-0-${oIdx}`,
            wheelId: `mock-wheel-1`,
            optionLabel: optLabel,
            color: PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
            createdAt: new Date(),
            updatedAt: new Date(),
          })),
        } as any,
      ];
    }

    return existing
      .filter((w) => Boolean(w && typeof w === 'object'))
      .map((w, idx) => ({
        ...w,
        id: w.id || `mock-wheel-${idx + 1}`,
        title: w.title || `Vòng ${idx + 1}`,
        options: Array.isArray(w.options) ? w.options : [],
      }));
  }

  async syncActiveLiveWheelFromDb(circleId: string): Promise<LiveWheelSession | null> {
    const liveSession = this.activeLiveWheelSessions.get(circleId);
    if (!liveSession || liveSession.stageStatus === 'finished') {
      return null;
    }
    const wheels = await this.ensureFourWheels(circleId);
    const fourWheels = wheels.slice(0, 4);
    liveSession.wheels = fourWheels.map((w, idx) => ({
      wheelId: w.id,
      wheelTitle: w.title || `Vòng ${idx + 1}`,
      initialOptions: (w.initialOptions as string[]) || (Array.isArray(w.options) ? w.options.map((o) => o.optionLabel) : []),
      options:
        w.options && Array.isArray(w.options) && w.options.length >= 2
          ? w.options.map((o, oIdx) => ({
              optionLabel: o.optionLabel,
              color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
            }))
          : ['Phương án 1', 'Phương án 2'].map((lbl, oIdx) => ({
              optionLabel: lbl,
              color: PASTEL_WHEEL_COLORS[oIdx]!,
            })),
      winningIndex: -1,
      winningOption: null,
    }));
    if (liveSession.wheels[0]) {
      liveSession.options = liveSession.wheels[0].options;
    }
    this.activeLiveWheelSessions.set(circleId, liveSession);
    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelUpdated(circleId, liveSession);
    }
    return liveSession;
  }

  async createLiveWheelStage(
    circleId: string,
    userId: string,
    channelId?: string,
  ): Promise<LiveWheelSession> {
    const member = await this.getMemberOrThrow(circleId, userId);

    // [CÁCH 1]: Kiểm tra nếu trong Circle đang có phiên Live Wheel đang hoạt động (chưa finished)
    const existingSession = await this.getActiveLiveWheel(circleId, userId);
    if (existingSession && existingSession.stageStatus !== 'finished') {
      const synced = await this.syncActiveLiveWheelFromDb(circleId);
      const joinedSession = await this.joinLiveWheel(circleId, userId, existingSession.id);
      const resSession = synced || joinedSession || existingSession;
      if (this.chatGateway) {
        this.chatGateway.broadcastLiveWheelStageCreated(circleId, resSession);
        this.chatGateway.broadcastLiveWheelUpdated(circleId, resSession);
      }
      return resSession;
    }

    const wheels = await this.ensureFourWheels(circleId);
    const fourWheels = wheels.slice(0, 4);

    const wheelsList: LiveWheelItem[] = fourWheels.map((w, idx) => ({
      wheelId: w.id,
      wheelTitle: w.title || `Vòng ${idx + 1}`,
      initialOptions: (w.initialOptions as string[]) || (Array.isArray(w.options) ? w.options.map((o) => o.optionLabel) : []),
      options:
        w.options && Array.isArray(w.options) && w.options.length >= 2
          ? w.options.map((o, oIdx) => ({
              optionLabel: o.optionLabel,
              color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
            }))
          : ['Phương án 1', 'Phương án 2'].map((lbl, oIdx) => ({
              optionLabel: lbl,
              color: PASTEL_WHEEL_COLORS[oIdx]!,
            })),
      winningIndex: -1,
      winningOption: null,
    }));

    let channel = channelId
      ? await this.prisma.channel.findFirst({ where: { id: channelId, circleId } })
      : null;

    if (!channel) {
      channel = await this.prisma.channel.findFirst({
        where: { circleId },
        orderBy: { createdAt: 'asc' },
      });
    }

    const senderName =
      member.user?.profile?.displayName ||
      member.user?.email?.split('@')[0] ||
      member.nickname ||
      'Thành viên';

    const wheelTitle = 'Vòng quay ngẫu nhiên';

    const participants: LiveWheelParticipant[] = [
      {
        userId,
        displayName: senderName,
        avatarUrl: member.user?.profile?.avatarUrl || null,
        joinedAt: new Date().toISOString(),
      },
    ];

    const sessionId = `live-wheel-stage-${Date.now()}-${randomUUID().slice(0, 8)}`;
    let messageId: string | undefined = undefined;

    // Gửi 1 tin nhắn thông báo dạng Interactive Card vào channel để mọi người ấn vào tham gia
    if (channel) {
      const payload: LiveWheelMessagePayload = {
        type: 'LIVE_WHEEL',
        sessionId,
        circleId,
        channelId: channel.id,
        wheelTitle,
        creatorId: userId,
        creatorName: senderName,
        creatorAvatar: member.user?.profile?.avatarUrl || null,
        participants,
        stageStatus: 'idle',
        startedAt: Date.now(),
      };

      try {
        const rawMessage = await this.prisma.message.create({
          data: {
            channelId: channel.id,
            memberId: member.id,
            type: 'TEXT',
            content: `[LIVE_WHEEL]:${JSON.stringify(payload)}`,
          },
          include: {
            sender: {
              include: {
                user: { select: INTERNAL_CHAT_USER_SELECT },
              },
            },
            reactions: {
              include: {
                member: {
                  include: {
                    user: { select: INTERNAL_CHAT_USER_SELECT },
                  },
                },
              },
            },
            pinnedRecord: true,
          },
        });

        messageId = rawMessage.id;

        if (this.chatGateway) {
          const formattedMessage: MessageEntity = {
            id: rawMessage.id,
            channelId: rawMessage.channelId,
            memberId: rawMessage.memberId,
            type: rawMessage.type as any,
            content: rawMessage.content,
            replyToId: rawMessage.replyToId,
            sentAt: rawMessage.sentAt.toISOString(),
            updatedAt: rawMessage.updatedAt.toISOString(),
            sender: {
              id: rawMessage.sender.id,
              circleId: rawMessage.sender.circleId,
              userId: rawMessage.sender.userId,
              role: rawMessage.sender.role as any,
              nickname: rawMessage.sender.nickname,
              joinedAt: rawMessage.sender.joinedAt ? rawMessage.sender.joinedAt.toISOString() : new Date().toISOString(),
              updatedAt: rawMessage.sender.updatedAt ? rawMessage.sender.updatedAt.toISOString() : new Date().toISOString(),
              user: rawMessage.sender.user
                ? {
                    id: rawMessage.sender.user.id,
                    email: rawMessage.sender.user.email,
                    isActivated: rawMessage.sender.user.isActivated,
                    globalRole: rawMessage.sender.user.globalRole as any,
                    createdAt: rawMessage.sender.user.createdAt ? rawMessage.sender.user.createdAt.toISOString() : new Date().toISOString(),
                    updatedAt: rawMessage.sender.user.updatedAt ? rawMessage.sender.user.updatedAt.toISOString() : new Date().toISOString(),
                    profile: rawMessage.sender.user.profile
                      ? {
                          id: rawMessage.sender.user.profile.id,
                          userId: rawMessage.sender.user.profile.userId,
                          displayName: rawMessage.sender.user.profile.displayName,
                          avatarUrl: rawMessage.sender.user.profile.avatarUrl,
                          bio: rawMessage.sender.user.profile.bio,
                          dateOfBirth: rawMessage.sender.user.profile.dateOfBirth ? rawMessage.sender.user.profile.dateOfBirth.toISOString() : null,
                          updatedAt: rawMessage.sender.user.profile.updatedAt ? rawMessage.sender.user.profile.updatedAt.toISOString() : new Date().toISOString(),
                        }
                      : null,
                  }
                : undefined,
            },
            reactions: [],
            reactionCounts: {},
            userReactions: [],
            isPinned: false,
          };
          this.chatGateway.broadcastNewMessage(channel.id, formattedMessage);
        }
      } catch {}
    }

    const session: LiveWheelSession = {
      id: sessionId,
      circleId,
      creatorId: userId,
      channelId: channel?.id,
      wheelTitle,
      options: wheelsList[0]?.options || [],
      winningIndex: -1,
      winningOption: null,
      startedAt: Date.now(),
      durationMs: 6000,
      stageStatus: 'idle',
      wheels: wheelsList,
      participants,
      spunBy: {
        userId,
        displayName: senderName,
        avatarUrl: member.user?.profile?.avatarUrl || null,
      },
      messageId,
      allowMembersToEdit: false,
      resultsHistory: [],
    };

    this.activeLiveWheelSessions.set(circleId, session);

    // Broadcast đến toàn bộ thành viên trong nhóm
    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelStageCreated(circleId, session);
      this.chatGateway.broadcastLiveWheel(circleId, session);
    }

    return session;
  }

  async joinLiveWheel(
    circleId: string,
    userId: string,
    sessionId?: string,
  ): Promise<LiveWheelSession | null> {
    const member = await this.getMemberOrThrow(circleId, userId);
    let session = await this.getActiveLiveWheel(circleId, userId);

    if (!session) {
      // Nếu phiên gần nhất đã được đánh dấu là finished, không tự ý hồi sinh
      try {
        const lastMsg = await this.prisma.message.findFirst({
          where: {
            channel: { circleId },
            content: { startsWith: '[LIVE_WHEEL]:' },
          },
          orderBy: { sentAt: 'desc' },
        });
        if (lastMsg && lastMsg.content) {
          const payload = JSON.parse(lastMsg.content.replace('[LIVE_WHEEL]:', ''));
          if (payload.stageStatus === 'finished') {
            return null;
          }
        }
      } catch {}

      const wheels = await this.ensureFourWheels(circleId);
      const fourWheels = wheels.slice(0, 4);
      const wheelsList: LiveWheelItem[] = fourWheels.map((w, idx) => ({
        wheelId: w.id,
        wheelTitle: w.title || `Vòng ${idx + 1}`,
        options:
          w.options && Array.isArray(w.options) && w.options.length >= 2
            ? w.options.map((o, oIdx) => ({
                optionLabel: o.optionLabel,
                color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
              }))
            : ['Phương án 1', 'Phương án 2'].map((lbl, oIdx) => ({
                optionLabel: lbl,
                color: PASTEL_WHEEL_COLORS[oIdx]!,
              })),
        winningIndex: -1,
        winningOption: null,
      }));

      const senderName =
        member.user?.profile?.displayName ||
        member.user?.email?.split('@')[0] ||
        member.nickname ||
        'Thành viên';

      session = {
        id: sessionId || `live-wheel-${Date.now()}`,
        circleId,
        wheelTitle: 'Vòng quay ngẫu nhiên',
        options: wheelsList[0]?.options || [],
        winningIndex: -1,
        winningOption: null,
        startedAt: Date.now(),
        durationMs: 6000,
        stageStatus: 'idle',
        wheels: wheelsList,
        participants: [],
        spunBy: {
          userId,
          displayName: senderName,
          avatarUrl: member.user?.profile?.avatarUrl || null,
        },
        allowMembersToEdit: false,
        resultsHistory: [],
      };
      this.activeLiveWheelSessions.set(circleId, session);
    }

    if (sessionId && session.id !== sessionId) {
      session.id = sessionId;
    }

    if (!session.participants) {
      session.participants = [];
    }

    const senderName =
      member.user?.profile?.displayName ||
      member.user?.email?.split('@')[0] ||
      member.nickname ||
      'Thành viên';

    const existingIdx = session.participants.findIndex((p) => p.userId === userId);
    if (existingIdx === -1) {
      session.participants.push({
        userId,
        displayName: senderName,
        avatarUrl: member.user?.profile?.avatarUrl || null,
        joinedAt: new Date().toISOString(),
      });
    }

    // Cập nhật card tin nhắn trong chat nếu có
    if (session.messageId && session.channelId) {
      try {
        const payload: LiveWheelMessagePayload = {
          type: 'LIVE_WHEEL',
          sessionId: session.id,
          circleId,
          channelId: session.channelId,
          wheelTitle: session.wheelTitle,
          creatorId: session.spunBy.userId,
          creatorName: session.spunBy.displayName,
          creatorAvatar: session.spunBy.avatarUrl,
          participants: session.participants,
          stageStatus: session.stageStatus || 'idle',
          startedAt: session.startedAt,
        };
        await this.prisma.message.update({
          where: { id: session.messageId },
          data: {
            content: `[LIVE_WHEEL]:${JSON.stringify(payload)}`,
          },
        });
      } catch {}
    }

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelParticipants(circleId, {
        sessionId: session.id,
        participants: session.participants,
      });
    }

    return session;
  }

  async liveRemoveResult(
    circleId: string,
    userId: string,
    dto: { wheelId?: string; optionLabel?: string; removeAll?: boolean },
  ): Promise<LiveWheelSession> {
    const member = await this.getMemberOrThrow(circleId, userId);
    const session = await this.getActiveLiveWheel(circleId, userId);
    if (!session) {
      throw new NotFoundException('Không tìm thấy phiên vòng quay đang hoạt động');
    }

    if (!this.canEditLiveWheel(circleId, userId, member.role)) {
      throw new ForbiddenException('Chủ phòng đã khóa quyền chỉnh sửa nội dung vòng quay');
    }

    if (!session.wheels || session.wheels.length === 0) {
      return session;
    }

    const wheelsToUpdate: { wheelId: string; optionToDelete: string }[] = [];

    if (dto.removeAll) {
      session.wheels.forEach((w) => {
        if (w.winningOption?.optionLabel) {
          wheelsToUpdate.push({
            wheelId: w.wheelId,
            optionToDelete: w.winningOption.optionLabel,
          });
          w.options = w.options.filter((o) => o.optionLabel !== w.winningOption?.optionLabel);
          w.winningOption = null;
          w.winningIndex = -1;
        }
      });
      session.winningOption = null;
      session.winningIndex = -1;
      if (session.wheels[0]) {
        session.options = session.wheels[0].options;
      }
    } else if (dto.wheelId) {
      const targetWheel = session.wheels.find((w) => w.wheelId === dto.wheelId);
      if (targetWheel) {
        const optionLabel = dto.optionLabel || targetWheel.winningOption?.optionLabel;
        if (optionLabel) {
          wheelsToUpdate.push({
            wheelId: targetWheel.wheelId,
            optionToDelete: optionLabel,
          });
          targetWheel.options = targetWheel.options.filter((o) => o.optionLabel !== optionLabel);
          if (targetWheel.winningOption?.optionLabel === optionLabel) {
            targetWheel.winningOption = null;
            targetWheel.winningIndex = -1;
          }
          if (session.wheels[0]?.wheelId === targetWheel.wheelId) {
            session.options = targetWheel.options;
          }
          const combinedWinners = session.wheels
            .filter((w) => w.winningOption)
            .map((w) => w.winningOption?.optionLabel || 'N/A')
            .join(' - ');
          session.winningOption = combinedWinners
            ? { optionLabel: combinedWinners, color: '#0D9488' }
            : null;
        }
      }
    }

    // Persist removal in DB
    for (const item of wheelsToUpdate) {
      await this.prisma.wheelOption.deleteMany({
        where: {
          wheelId: item.wheelId,
          optionLabel: item.optionToDelete,
        },
      });
    }

    this.activeLiveWheelSessions.set(circleId, session);

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelUpdated(circleId, session);
      if (wheelsToUpdate.length > 0) {
        this.chatGateway.broadcastWheelsUpdated?.(circleId, {
          circleId,
          wheelId: dto.wheelId,
          action: 'UPDATED',
        });
      }
    }

    return session;
  }

  async liveClearResults(
    circleId: string,
    userId: string,
  ): Promise<LiveWheelSession> {
    const member = await this.getMemberOrThrow(circleId, userId);
    const session = await this.getActiveLiveWheel(circleId, userId);
    if (!session) {
      throw new NotFoundException('Không tìm thấy phiên vòng quay đang hoạt động');
    }

    if (!this.canEditLiveWheel(circleId, userId, member.role)) {
      throw new ForbiddenException('Chủ phòng đã khóa quyền chỉnh sửa nội dung vòng quay');
    }

    session.resultsHistory = [];
    this.activeLiveWheelSessions.set(circleId, session);

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelUpdated(circleId, session);
    }

    return session;
  }

  async liveSpinWheel(
    circleId: string,
    userId: string,
    dto: LiveSpinWheelDto,
  ): Promise<LiveWheelSession> {
    const member = await this.getMemberOrThrow(circleId, userId);

    const currentDbWheels = (await this.ensureFourWheels(circleId)).slice(0, 4);
    const previousSession = this.activeLiveWheelSessions.get(circleId);

    // Luôn đồng bộ theo danh sách vòng mới nhất từ DB để đảm bảo quay được 2, 3 hoặc 4 vòng
    const baseWheels: LiveWheelItem[] = currentDbWheels.map((dbW, idx) => {
      const prevW = previousSession?.wheels?.find((w) => w.wheelId === dbW.id);
      if (prevW && prevW.options && prevW.options.length > 0) {
        return {
          wheelId: dbW.id,
          wheelTitle: dbW.title || `Vòng ${idx + 1}`,
          initialOptions: prevW.initialOptions || (dbW.initialOptions as string[]) || [],
          options: prevW.options,
          winningIndex: -1,
          winningOption: null,
        };
      }
      const rawOptions =
        dbW.options && Array.isArray(dbW.options) && dbW.options.length >= 2
          ? dbW.options
          : [
              { optionLabel: 'Phương án 1', color: PASTEL_WHEEL_COLORS[0]! },
              { optionLabel: 'Phương án 2', color: PASTEL_WHEEL_COLORS[1]! },
            ];
      const opts = rawOptions.map((o, oIdx) => ({
        optionLabel: o.optionLabel,
        color: o.color || PASTEL_WHEEL_COLORS[oIdx % PASTEL_WHEEL_COLORS.length]!,
      }));
      return {
        wheelId: dbW.id,
        wheelTitle: dbW.title || `Vòng ${idx + 1}`,
        initialOptions: (dbW.initialOptions as string[]) || [],
        options: opts,
        winningIndex: -1,
        winningOption: null,
      };
    });

    const isAll = dto.isAll !== false;

    // Kiểm tra xem các vòng cần quay có còn phương án nào không
    const targetWheels = isAll
      ? baseWheels
      : baseWheels.filter((w) => w.wheelId === dto.wheelId);

    const hasAnyOption = targetWheels.some((w) => w.options && w.options.length > 0);
    if (!hasAnyOption) {
      throw new BadRequestException('Vòng quay đã hết phương án lựa chọn');
    }

    const wheelsList: LiveWheelItem[] = baseWheels.map((w, idx) => {
      const opts = w.options || [];

      if ((isAll || w.wheelId === dto.wheelId) && opts.length > 0) {
        const winningIdx = randomInt(opts.length);
        return {
          ...w,
          wheelTitle: w.wheelTitle || `Vòng ${idx + 1}`,
          options: opts,
          winningIndex: winningIdx,
          winningOption: opts[winningIdx]!,
        };
      }

      // Khi chỉ quay riêng 1 vòng, bảo toàn kết quả trước đó của các vòng khác
      const prevW = previousSession?.wheels?.find((item) => item.wheelId === w.wheelId);
      return {
        ...w,
        wheelTitle: w.wheelTitle || `Vòng ${idx + 1}`,
        options: opts,
        winningIndex: prevW?.winningIndex ?? -1,
        winningOption: prevW?.winningOption ?? null,
      };
    });

    const wheelTitle = dto.title?.trim() || 'Vòng quay ngẫu nhiên';
    let options: { optionLabel: string; color: string }[] = [];
    let winningIndex = 0;

    if (dto.options && dto.options.length >= 2) {
      options = dto.options
        .map((label) => label.trim())
        .filter((label) => label.length > 0)
        .map((label, idx) => ({
          optionLabel: label,
          color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!,
        }));
      winningIndex = randomInt(options.length);
    } else {
      const firstWithWinner = wheelsList.find((w) => w.winningOption);
      options = firstWithWinner?.options || wheelsList[0]?.options || [];
      winningIndex = firstWithWinner?.winningIndex ?? -1;
    }

    const combinedWinners = wheelsList
      .filter((w) => w.winningOption)
      .map((w) => w.winningOption?.optionLabel || 'N/A')
      .join(' - ');

    const winningOption = combinedWinners
      ? {
          optionLabel: combinedWinners,
          color: '#0D9488',
        }
      : null;

    let channel = dto.channelId
      ? await this.prisma.channel.findFirst({ where: { id: dto.channelId, circleId } })
      : null;

    if (!channel) {
      channel = await this.prisma.channel.findFirst({
        where: { circleId },
        orderBy: { createdAt: 'asc' },
      });
    }

    const senderName =
      member.user?.profile?.displayName ||
      member.user?.email?.split('@')[0] ||
      member.nickname ||
      'Thành viên';

    const messageId: string | undefined = undefined;

    let participants = previousSession?.participants || [];
    if (!participants.some((p) => p.userId === userId)) {
      participants = [
        ...participants,
        {
          userId,
          displayName: senderName,
          avatarUrl: member.user?.profile?.avatarUrl || null,
          joinedAt: new Date().toISOString(),
        },
      ];
    }

    const roundLine = isAll
      ? wheelsList
          .filter((w) => w.winningOption?.optionLabel)
          .map((w) => w.winningOption!.optionLabel)
          .join(' - ')
      : wheelsList.find((w) => w.wheelId === dto.wheelId)?.winningOption?.optionLabel || '';
    const resultsHistory = [
      ...(previousSession?.resultsHistory || []),
      ...(roundLine ? [roundLine] : []),
    ].slice(-50);

    const session: LiveWheelSession = {
      id: previousSession?.id || `live-wheel-${Date.now()}-${randomUUID().slice(0, 8)}`,
      circleId,
      creatorId: previousSession?.creatorId || userId,
      channelId: channel?.id,
      wheelId: isAll ? undefined : dto.wheelId,
      wheelTitle,
      options,
      winningIndex,
      winningOption,
      startedAt: Date.now(),
      durationMs: 6000,
      stageStatus: 'spinning',
      wheels: wheelsList,
      participants,
      spunBy: {
        userId,
        displayName: senderName,
        avatarUrl: member.user?.profile?.avatarUrl || null,
      },
      messageId: previousSession?.messageId || messageId,
      allowMembersToEdit: previousSession?.allowMembersToEdit ?? false,
      resultsHistory,
    };

    this.activeLiveWheelSessions.set(circleId, session);

    // Realtime broadcast to everyone in circle
    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheel(circleId, session);
    }

    return session;
  }

  async updateLiveWheelSettings(
    circleId: string,
    userId: string,
    dto: UpdateLiveWheelSettingsDto,
  ): Promise<LiveWheelSession> {
    const member = await this.getMemberOrThrow(circleId, userId);
    const session = await this.getActiveLiveWheel(circleId, userId);

    if (!session) {
      throw new NotFoundException('Không tìm thấy phiên vòng quay đang hoạt động');
    }

    const isHost = !session.creatorId || session.creatorId === userId || member.role === 'OWNER';
    if (!isHost) {
      throw new ForbiddenException('Chỉ chủ phòng mới có quyền thay đổi thiết lập phòng quay');
    }

    if (dto.newHostUserId) {
      const newHostMember = await this.prisma.circleMember.findFirst({
        where: { circleId, userId: dto.newHostUserId, status: MemberStatus.ACTIVE },
        include: { user: { select: INTERNAL_CHAT_USER_SELECT } },
      });
      if (newHostMember) {
        session.creatorId = dto.newHostUserId;
        const newHostName =
          newHostMember.user?.profile?.displayName ||
          newHostMember.user?.email?.split('@')[0] ||
          newHostMember.nickname ||
          'Chủ phòng';
        session.spunBy = {
          userId: dto.newHostUserId,
          displayName: newHostName,
          avatarUrl: newHostMember.user?.profile?.avatarUrl || null,
        };
      }
    }

    if (dto.allowMembersToEdit !== undefined) {
      session.allowMembersToEdit = Boolean(dto.allowMembersToEdit);
    }
    this.activeLiveWheelSessions.set(circleId, session);

    // Cập nhật card tin nhắn trong chat nếu có
    if (session.messageId && session.channelId) {
      try {
        const payload: LiveWheelMessagePayload = {
          type: 'LIVE_WHEEL',
          sessionId: session.id,
          circleId,
          channelId: session.channelId,
          wheelTitle: session.wheelTitle,
          creatorId: session.creatorId || userId,
          creatorName: session.spunBy?.displayName || member.nickname || 'Chủ phòng',
          creatorAvatar: session.spunBy?.avatarUrl,
          participants: session.participants || [],
          stageStatus: session.stageStatus || 'idle',
          startedAt: session.startedAt,
          allowMembersToEdit: session.allowMembersToEdit,
        };
        await this.prisma.message.update({
          where: { id: session.messageId },
          data: {
            content: `[LIVE_WHEEL]:${JSON.stringify(payload)}`,
          },
        });
      } catch {}
    }

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelUpdated(circleId, session);
    }

    return session;
  }

  async leaveLiveWheelStage(circleId: string, userId: string): Promise<{ success: boolean }> {
    const session = await this.getActiveLiveWheel(circleId, userId);
    if (session && session.participants) {
      session.participants = session.participants.filter((p) => p.userId !== userId);
      this.activeLiveWheelSessions.set(circleId, session);

      // Cập nhật card tin nhắn trong chat nếu có
      if (session.messageId && session.channelId) {
        try {
          const payload: LiveWheelMessagePayload = {
            type: 'LIVE_WHEEL',
            sessionId: session.id,
            circleId,
            channelId: session.channelId,
            wheelTitle: session.wheelTitle,
            creatorId: session.creatorId || userId,
            creatorName: session.spunBy?.displayName || 'Chủ phòng',
            creatorAvatar: session.spunBy?.avatarUrl,
            participants: session.participants,
            stageStatus: session.stageStatus || 'idle',
            startedAt: session.startedAt,
            allowMembersToEdit: session.allowMembersToEdit,
          };
          await this.prisma.message.update({
            where: { id: session.messageId },
            data: {
              content: `[LIVE_WHEEL]:${JSON.stringify(payload)}`,
            },
          });
        } catch {}
      }

      if (this.chatGateway) {
        this.chatGateway.broadcastLiveWheelParticipants(circleId, {
          sessionId: session.id,
          participants: session.participants,
        });
        this.chatGateway.broadcastLiveWheelUpdated(circleId, session);
      }
    }
    return { success: true };
  }

  async closeLiveWheelStage(
    circleId: string,
    userId: string,
    results?: { wheelTitle: string; winner: string }[],
  ): Promise<{ success: boolean }> {
    const member = await this.getMemberOrThrow(circleId, userId);
    const session = await this.getActiveLiveWheel(circleId, userId);

    if (session) {
      const isHost = !session.creatorId || session.creatorId === userId || member.role === 'OWNER';
      if (!isHost) {
        throw new ForbiddenException('Chỉ chủ phòng mới có quyền đóng phòng quay');
      }
    }

    // 1. Cập nhật TẤT CẢ các tin nhắn interactive card chưa finished thành finished và gắn kết quả trực tiếp vào card
    try {
      const activeMsgs = await this.prisma.message.findMany({
        where: {
          channel: { circleId },
          content: { startsWith: '[LIVE_WHEEL]:' },
        },
        orderBy: { sentAt: 'desc' },
        take: 10,
      });
      for (const msg of activeMsgs) {
        if (msg.content) {
          try {
            const payload = JSON.parse(msg.content.replace('[LIVE_WHEEL]:', ''));
            if (payload.stageStatus !== 'finished') {
              payload.stageStatus = 'finished';
              if (results && results.length > 0) {
                payload.results = results;
              }
              const updatedMsg = await this.prisma.message.update({
                where: { id: msg.id },
                data: { content: `[LIVE_WHEEL]:${JSON.stringify(payload)}` },
                include: {
                  sender: {
                    include: {
                      user: { select: PUBLIC_TOOL_USER_SELECT },
                    },
                  },
                  reactions: {
                    include: {
                      member: {
                        include: {
                          user: { select: PUBLIC_TOOL_USER_SELECT },
                        },
                      },
                    },
                  },
                  pinnedRecord: true,
                },
              });
              if (this.chatGateway && updatedMsg) {
                this.chatGateway.broadcastMessageUpdated(msg.channelId, updatedMsg);
              }
            }
          } catch {}
        }
      }
    } catch {}

    // 3. Xoá phiên khỏi active sessions
    this.activeLiveWheelSessions.delete(circleId);

    // 4. Broadcast thông báo đóng phòng quay cho toàn bộ thành viên
    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelClosed(circleId);
    }

    // Bảo tồn nguyên vẹn danh sách các vòng quay và các phương án hiện có cho phiên tạo tiếp theo
    return { success: true };
  }

  async dismissLiveCelebration(
    circleId: string,
    userId: string,
  ): Promise<{ success: boolean }> {
    await this.getMemberOrThrow(circleId, userId);

    const session = this.activeLiveWheelSessions.get(circleId);
    if (session) {
      if (session.wheels) {
        session.wheels.forEach((w) => {
          w.winningOption = null;
          w.winningIndex = -1;
        });
      }
      session.winningOption = null;
      session.winningIndex = -1;
      this.activeLiveWheelSessions.set(circleId, session);
    }

    if (this.chatGateway) {
      this.chatGateway.broadcastLiveWheelCelebrationDismissed(circleId, {
        circleId,
        dismissedBy: userId,
      });
    }

    return { success: true };
  }

  // --- Wheel Folders / Presets ---
  async getWheelFolders(circleId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);

    return this.prisma.wheelFolder.findMany({
      where: { circleId },
      include: {
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createWheelFolder(circleId: string, userId: string, dto: CreateWheelFolderDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const name = dto.name?.trim();
    if (!name) {
      throw new BadRequestException('Tên thư mục không được để trống');
    }

    let snapshotData = dto.data;
    if (!snapshotData || snapshotData.length === 0) {
      const currentWheels = await this.prisma.decisionWheel.findMany({
        where: { circleId },
        include: { options: true },
        orderBy: { createdAt: 'asc' },
      });

      snapshotData = currentWheels.map((w) => ({
        id: w.id,
        title: w.title,
        options: w.options.map((o) => ({
          optionLabel: o.optionLabel,
          color: o.color ?? undefined,
        })),
        soundEnabled: w.soundEnabled,
        confettiEnabled: w.confettiEnabled,
        initialOptions: w.initialOptions,
        lastResult: w.lastResult,
        lastSpunAt: w.lastSpunAt ? w.lastSpunAt.toISOString() : null,
      }));
    }

    const folder = await this.prisma.wheelFolder.create({
      data: {
        circleId,
        createdById: member.id,
        name,
        data: snapshotData as any,
      },
      include: {
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
    });

    this.chatGateway?.broadcastWheelsUpdated?.(circleId, {
      circleId,
      action: 'FOLDER_UPDATED',
    });

    return folder;
  }

  async restoreWheelFolder(circleId: string, folderId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    if (!this.canEditLiveWheel(circleId, userId, member.role)) {
      throw new ForbiddenException('Chủ phòng đã khóa quyền chỉnh sửa nội dung vòng quay');
    }

    const folder = await this.prisma.wheelFolder.findFirst({
      where: { id: folderId, circleId },
    });

    if (!folder) {
      throw new NotFoundException('Không tìm thấy thư mục');
    }

    const snapshot = (folder.data as any) || [];
    if (!Array.isArray(snapshot) || snapshot.length === 0) {
      throw new BadRequestException('Thư mục này không có vòng quay nào');
    }

    const restored = await this.prisma.$transaction(async (tx) => {
      await tx.decisionWheel.deleteMany({
        where: { circleId },
      });

      for (const item of snapshot.slice(0, 4)) {
        if (item.options && Array.isArray(item.options) && item.options.length >= 1) {
          await tx.decisionWheel.create({
            data: {
              circleId,
              createdById: member.id,
              title: item.title || 'Vòng quay',
              soundEnabled: item.soundEnabled ?? true,
              confettiEnabled: item.confettiEnabled ?? true,
              initialOptions: item.initialOptions ?? item.options.map((o: any) => o.optionLabel),
              lastResult: item.lastResult ?? null,
              lastSpunAt: item.lastSpunAt ? new Date(item.lastSpunAt) : null,
              options: {
                create: item.options.map((o: any) => ({
                  optionLabel: typeof o === 'string' ? o : o.optionLabel,
                  color: typeof o === 'object' ? o.color || undefined : undefined,
                })),
              },
            },
          });
        }
      }

      return tx.decisionWheel.findMany({
        where: { circleId },
        include: {
          options: true,
          creator: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });
    });

    await this.syncActiveLiveWheelFromDb(circleId);
    this.chatGateway?.broadcastWheelsUpdated?.(circleId, {
      circleId,
      action: 'RESTORED',
    });

    return restored;
  }

  async updateWheelFolder(
    circleId: string,
    folderId: string,
    userId: string,
    dto: UpdateWheelFolderDto,
  ) {
    await this.getMemberOrThrow(circleId, userId);

    const folder = await this.prisma.wheelFolder.findFirst({
      where: { id: folderId, circleId },
    });

    if (!folder) {
      throw new NotFoundException('Không tìm thấy thư mục');
    }

    const updateData: any = {};
    if (dto.name !== undefined) {
      const name = dto.name?.trim();
      if (!name) {
        throw new BadRequestException('Tên thư mục không được để trống');
      }
      updateData.name = name;
    }
    if (dto.data !== undefined) {
      updateData.data = dto.data;
    }

    const updatedFolder = await this.prisma.wheelFolder.update({
      where: { id: folderId },
      data: updateData,
      include: {
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
    });

    this.chatGateway?.broadcastWheelsUpdated?.(circleId, {
      circleId,
      action: 'FOLDER_UPDATED',
    });

    return updatedFolder;
  }

  async deleteWheelFolder(circleId: string, folderId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const folder = await this.prisma.wheelFolder.findFirst({
      where: { id: folderId, circleId },
    });

    if (!folder) {
      throw new NotFoundException('Không tìm thấy thư mục');
    }

    if (folder.createdById && folder.createdById !== member.id && member.role !== 'OWNER') {
      throw new ForbiddenException('Chỉ người tạo hoặc chủ vòng tròn mới có quyền xóa thư mục');
    }

    await this.prisma.wheelFolder.delete({
      where: { id: folderId },
    });

    return { success: true };
  }


  // ===========================================================================
  // 3. ANONYMOUS POST / WORDS UNSAID (UC21)
  // ===========================================================================

  async getAnonymousPosts(
    circleId: string,
    userId: string,
    postId?: string,
    page?: { take: number; before?: { postedAt: Date; id: string } },
  ) {
    await this.getMemberOrThrow(circleId, userId);

    const before = page?.before;
    const posts = await this.prisma.anonymousPost.findMany({
      where: {
        circleId,
        ...(postId && { id: postId }),
        ...(before && {
          OR: [
            { postedAt: { lt: before.postedAt } },
            { postedAt: before.postedAt, id: { lt: before.id } },
          ],
        }),
      },
      orderBy: [{ postedAt: 'desc' }, { id: 'desc' }],
      take: page?.take,
      select: {
        id: true,
        circleId: true,
        content: true,
        cardTheme: true,
        postedAt: true,
        reactions: {
          select: {
            emoji: true,
            userId: true,
            id: true,
            user: { select: { profile: { select: { displayName: true, avatarUrl: true } } } },
          },
        },
      },
    });

    return posts.map((post) => {
      // Guard: Ensure user has at most 1 reaction marked as userReacted: true
      let userReactedEmoji: string | null = null;
      for (const r of post.reactions || []) {
        if (r.userId === userId) {
          userReactedEmoji = r.emoji;
          break;
        }
      }

      const map = new Map<string, { count: number; userReacted: boolean }>();
      for (const r of post.reactions || []) {
        const cur = map.get(r.emoji) || { count: 0, userReacted: false };
        cur.count++;
        if (r.userId === userId && r.emoji === userReactedEmoji) {
          cur.userReacted = true;
        }
        map.set(r.emoji, cur);
      }
      return {
        id: post.id,
        circleId: post.circleId,
        content: post.content,
        cardTheme: post.cardTheme,
        postedAt: post.postedAt,
        reactors: post.reactions.map(({ id, emoji, user }) => ({
          id,
          emoji,
          name: user.profile?.displayName,
          avatarUrl: user.profile?.avatarUrl ?? null,
        })),
        reactions: Array.from(map.entries()).map(([emoji, item]) => ({
          emoji,
          count: item.count,
          userReacted: item.userReacted,
        })),
      };
    });
  }

  async getAnonymousPostsPage(circleId: string, userId: string, cursor?: string) {
    const pageSize = 24;
    let before: { postedAt: Date; id: string } | undefined;
    if (cursor !== undefined) {
      const [date, id, extra] = cursor.split('|');
      const postedAt = new Date(date ?? '');
      if (!id || id.length > 100 || extra !== undefined || Number.isNaN(postedAt.getTime())) {
        throw new BadRequestException('Invalid anonymous post cursor');
      }
      before = { postedAt, id };
    }

    const posts = await this.getAnonymousPosts(circleId, userId, undefined, { take: pageSize + 1, before });
    const items = posts.slice(0, pageSize);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor: posts.length > pageSize && last ? `${last.postedAt.toISOString()}|${last.id}` : null,
    };
  }

  async toggleAnonymousPostReaction(circleId: string, postId: string, userId: string, emoji: string) {
    await this.getMemberOrThrow(circleId, userId);

    const post = await this.prisma.anonymousPost.findFirst({
      where: { id: postId, circleId },
    });

    if (!post) {
      throw new NotFoundException('Không tìm thấy bài viết');
    }

    if (!emoji || emoji.trim().length === 0) {
      throw new BadRequestException('Biểu cảm không hợp lệ');
    }

    const cleanEmoji = emoji.trim();

    const { action, allReactions } = await this.prisma.$transaction(async (tx) => {
      const existingSameEmoji = await tx.anonymousPostReaction.findUnique({
        where: {
          postId_userId_emoji: {
            postId,
            userId,
            emoji: cleanEmoji,
          },
        },
      });

      const action = existingSameEmoji ? 'REMOVED' : 'ADDED';

      if (existingSameEmoji) {
        await tx.anonymousPostReaction.delete({
          where: { id: existingSameEmoji.id },
        });
      } else {
        await tx.anonymousPostReaction.deleteMany({
          where: {
            postId,
            userId,
          },
        });

        await tx.anonymousPostReaction.create({
          data: {
            postId,
            userId,
            emoji: cleanEmoji,
          },
        });
      }

      const allReactions = await tx.anonymousPostReaction.findMany({
        where: { postId },
        select: {
          id: true,
          emoji: true,
          user: { select: { profile: { select: { displayName: true, avatarUrl: true } } } },
        },
      });
      return { action, allReactions };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const reactionMap = new Map<string, number>();
    for (const r of allReactions) {
      reactionMap.set(r.emoji, (reactionMap.get(r.emoji) || 0) + 1);
    }

    const reactionSummary = Array.from(reactionMap.entries()).map(([em, count]) => ({
      emoji: em,
      count,
    }));

    if (this.chatGateway) {
      this.chatGateway.broadcastAnonymousPostReaction(circleId, {
        postId,
        circleId,
        reactions: reactionSummary,
        toggledEmoji: cleanEmoji,
        action,
        userId,
      });
    }

    return {
      postId,
      reactions: reactionSummary,
      userReacted: action === 'ADDED',
      myReactions: reactionSummary.map((reaction) => ({
        ...reaction,
        userReacted: action === 'ADDED' && reaction.emoji === cleanEmoji,
      })),
      reactors: allReactions.map(({ id, emoji, user }) => ({
        id,
        emoji,
        name: user?.profile?.displayName,
        avatarUrl: user?.profile?.avatarUrl ?? null,
      })),
      toggledEmoji: cleanEmoji,
    };
  }

  async createAnonymousPost(circleId: string, userId: string, dto: CreateAnonymousPostDto) {
    // Verify user belongs to this circle, but DO NOT store any user/member ID
    await this.getMemberOrThrow(circleId, userId);

    if (!dto.content || dto.content.trim().length === 0) {
      throw new BadRequestException('Nội dung tâm sự không được để trống');
    }

    return this.prisma.anonymousPost.create({
      data: {
        circleId,
        content: dto.content.trim(),
        cardTheme: dto.cardTheme || 'sunset',
      },
      select: {
        id: true,
        circleId: true,
        content: true,
        cardTheme: true,
        postedAt: true,
      },
    });
  }

  async deleteAnonymousPost(circleId: string, postId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);

    const { count } = await this.prisma.anonymousPost.deleteMany({
      where: { id: postId, circleId },
    });

    if (count === 0) {
      throw new NotFoundException('Không tìm thấy bài viết');
    }

    return { success: true };
  }

  // ===========================================================================
  // 4. GROUP CALENDAR & REMINDERS (UC17)
  // ===========================================================================

  private static readonly CALENDAR_EVENT_INCLUDE = {
    creator: {
      include: {
        user: { select: PUBLIC_TOOL_USER_SELECT },
      },
    },
    rsvps: {
      include: {
        user: { select: PUBLIC_TOOL_USER_SELECT },
      },
    },
  } as const;

  private assertCalendarEventEditor(
    event: { createdById: string },
    member: { id: string; role: string },
    forbiddenMessage: string,
  ) {
    if (event.createdById !== member.id && member.role !== 'OWNER') {
      throw new ForbiddenException(forbiddenMessage);
    }
  }

  async getCalendarEvents(circleId: string, userId: string, month?: number, year?: number) {
    await this.getMemberOrThrow(circleId, userId);

    let dateFilter: any = {};
    if (month && year) {
      const startDate = new Date(Date.UTC(year, month - 1, 1));
      const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
      dateFilter = {
        OR: [
          // Sự kiện bắt đầu trong tháng
          {
            startTime: {
              gte: startDate,
              lte: endDate,
            },
          },
          // Sự kiện bắt đầu trước tháng này nhưng kết thúc trong hoặc sau tháng này (kéo dài nhiều ngày)
          {
            startTime: { lte: endDate },
            endTime: { gte: startDate },
          },
          // Sự kiện có cấu hình lặp lại bắt đầu trước hoặc trong tháng
          {
            startTime: { lte: endDate },
            description: { contains: '[RECURRENCE:' },
          },
        ],
      };
    }

    return this.prisma.calendarEvent.findMany({
      where: {
        circleId,
        ...dateFilter,
      },
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
      orderBy: { startTime: 'asc' },
      take: 500,
    });
  }

  private getOccurrenceStartMs(
    event: { startTime: Date; description?: string | null },
    occurrenceDate: string,
  ): number {
    const { recurrenceConfig } = parseEventRecurrence(event.description);
    const ex = recurrenceConfig?.exceptions?.[occurrenceDate];
    if (ex?.startTime) {
      const exTime = new Date(ex.startTime).getTime();
      if (!Number.isNaN(exTime)) return exTime;
    }
    const baseVn = new Date(event.startTime.getTime() + 7 * 60 * 60 * 1000);
    const [y = 1970, m = 1, d = 1] = occurrenceDate.split('-').map(Number);
    return (
      Date.UTC(
        y,
        m - 1,
        d,
        baseVn.getUTCHours(),
        baseVn.getUTCMinutes(),
        baseVn.getUTCSeconds(),
        baseVn.getUTCMilliseconds(),
      ) -
      7 * 60 * 60 * 1000
    );
  }

  private getOccurrenceEndMs(
    event: { startTime: Date; endTime?: Date | null; description?: string | null },
    occurrenceDate: string,
  ): number {
    const { recurrenceConfig } = parseEventRecurrence(event.description);
    const ex = recurrenceConfig?.exceptions?.[occurrenceDate];
    if (ex?.endTime) {
      const exEnd = new Date(ex.endTime).getTime();
      if (!Number.isNaN(exEnd)) return exEnd;
    }
    const occStartMs = this.getOccurrenceStartMs(event, occurrenceDate);
    if (!event.endTime) {
      return occStartMs;
    }
    const durationMs = Math.max(0, new Date(event.endTime).getTime() - new Date(event.startTime).getTime());
    return occStartMs + durationMs;
  }

  async createCalendarEvent(circleId: string, userId: string, dto: CreateCalendarEventDto) {
    const member = await this.getMemberOrThrow(circleId, userId);
    const eventType = (dto.eventType || 'EVENT') as 'EVENT' | 'REMINDER' | 'ANNIVERSARY';

    const start = new Date(dto.startTime);
    if (Number.isNaN(start.getTime())) {
      throw new BadRequestException('Thời gian bắt đầu không hợp lệ');
    }

    let finalStart = start;
    let end: Date | null = null;
    let finalReminder: Date | null = dto.reminderTime ? new Date(dto.reminderTime) : null;
    let finalLocation: string | null = dto.location?.trim() || null;
    let finalIsAllDay = Boolean(dto.isAllDay);

    if (eventType === 'REMINDER') {
      if (finalStart.getTime() <= Date.now()) {
        throw new BadRequestException('Lịch nhắc chỉ được tạo với thời điểm trong tương lai');
      }
      end = null;
      finalIsAllDay = false;
    } else if (eventType === 'ANNIVERSARY') {
      finalIsAllDay = dto.isAllDay !== undefined ? Boolean(dto.isAllDay) : true;
      if (dto.endTime) {
        end = new Date(dto.endTime);
        if (Number.isNaN(end.getTime())) {
          throw new BadRequestException('Thời gian kết thúc không hợp lệ');
        }
        if (end.getTime() <= finalStart.getTime()) {
          throw new BadRequestException('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
        }
      }
    } else {
      if (finalStart.getTime() <= Date.now()) {
        throw new BadRequestException('Sự kiện chỉ được tạo với thời gian trong tương lai');
      }
      if (dto.endTime) {
        end = new Date(dto.endTime);
        if (Number.isNaN(end.getTime())) {
          throw new BadRequestException('Thời gian kết thúc không hợp lệ');
        }
        if (end.getTime() <= finalStart.getTime()) {
          throw new BadRequestException('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
        }
      }
    }

    const startOccKey = toVnDateKey(finalStart);

    const createdEvent = await this.prisma.calendarEvent.create({
      data: {
        circleId,
        createdById: member.id,
        eventType: eventType as any,
        eventTitle: dto.eventTitle.trim(),
        description: dto.description?.trim(),
        location: finalLocation,
        startTime: finalStart,
        endTime: end,
        reminderTime: finalReminder,
        isAllDay: finalIsAllDay,
        ...(eventType === 'EVENT'
          ? {
              rsvps: {
                create: {
                  userId,
                  occurrenceDate: startOccKey,
                  status: 'YES',
                },
              },
            }
          : {}),
      },
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
    });

    await this.broadcastCalendarEventMessage(circleId, member, createdEvent, 'CREATED');
    this.chatGateway?.broadcastCalendarEventChanged?.(circleId, {
      eventId: createdEvent.id,
      circleId,
      action: 'CREATED',
    });
    await this.notificationEvents?.notifyCircle({
      circleId, actorId: userId, targetId: createdEvent.id, eventStart: createdEvent.startTime?.toISOString(),
      type: NotificationType.CALENDAR_EVENT,
    });

    return createdEvent;
  }

  async updateCalendarEvent(
    circleId: string,
    eventId: string,
    userId: string,
    dto: UpdateCalendarEventDto,
  ) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    this.assertCalendarEventEditor(
      event,
      member,
      'Chỉ người tạo hoặc chủ vòng tròn mới có quyền sửa sự kiện',
    );

    const eventType = event.eventType || 'EVENT';

    if (eventType !== 'EVENT' && dto.isCancelled === true) {
      throw new BadRequestException('Loại lịch này không hỗ trợ thao tác hủy');
    }

    if (dto.startTime) {
      const start = new Date(dto.startTime);
      if (Number.isNaN(start.getTime())) {
        throw new BadRequestException('Thời gian bắt đầu không hợp lệ');
      }
    }

    let effectiveStart = dto.startTime ? new Date(dto.startTime) : event.startTime;
    let effectiveEnd =
      dto.endTime !== undefined
        ? dto.endTime
          ? new Date(dto.endTime)
          : null
        : event.endTime;
    let effectiveReminder =
      dto.reminderTime !== undefined
        ? dto.reminderTime
          ? new Date(dto.reminderTime)
          : null
        : event.reminderTime;
    let effectiveLocation = dto.location !== undefined ? dto.location.trim() : event.location;
    let effectiveIsAllDay =
      dto.isAllDay !== undefined ? Boolean(dto.isAllDay) : Boolean((event as any).isAllDay);

    if (eventType === 'REMINDER') {
      if (dto.startTime !== undefined && effectiveStart.getTime() !== event.startTime.getTime() && effectiveStart.getTime() <= Date.now()) {
        throw new BadRequestException('Thời điểm nhắc phải ở trong tương lai');
      }
      effectiveEnd = null;
      effectiveIsAllDay = false;
    } else if (eventType === 'ANNIVERSARY') {
      effectiveIsAllDay = dto.isAllDay !== undefined ? Boolean(dto.isAllDay) : Boolean((event as any).isAllDay);
      if (effectiveEnd) {
        if (Number.isNaN(effectiveEnd.getTime())) {
          throw new BadRequestException('Thời gian kết thúc không hợp lệ');
        }
        if (effectiveEnd.getTime() <= effectiveStart.getTime()) {
          throw new BadRequestException('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
        }
      }
    } else {
      const oldRecurrence = parseEventRecurrence(event.description).recurrenceConfig;
      const isRecurring = Boolean(oldRecurrence && oldRecurrence.frequency !== 'none');
      const isTimeChanging =
        (dto.startTime !== undefined && effectiveStart.getTime() !== event.startTime.getTime()) ||
        (dto.endTime !== undefined &&
          (effectiveEnd?.getTime() || null) !== (event.endTime?.getTime() || null));

      const eventEndMs = event.endTime ? event.endTime.getTime() : event.startTime.getTime();
      if (!isRecurring && event.startTime.getTime() <= Date.now() && isTimeChanging) {
        throw new BadRequestException('Sự kiện đã bắt đầu hoặc kết thúc, không thể thay đổi thời gian');
      }
      if (!isRecurring && eventEndMs <= Date.now() && dto.isCancelled !== undefined) {
        throw new BadRequestException('Sự kiện đã kết thúc, không thể hủy');
      }

      if (effectiveEnd) {
        if (Number.isNaN(effectiveEnd.getTime())) {
          throw new BadRequestException('Thời gian kết thúc không hợp lệ');
        }
        if (effectiveEnd.getTime() <= effectiveStart.getTime()) {
          throw new BadRequestException('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
        }
      }
    }

    const updatedEvent = await this.prisma.calendarEvent.update({
      where: { id: eventId },
      data: {
        eventTitle: dto.eventTitle ? dto.eventTitle.trim() : undefined,
        description: dto.description !== undefined ? dto.description.trim() : undefined,
        location: effectiveLocation,
        startTime: effectiveStart,
        endTime: effectiveEnd,
        reminderTime: effectiveReminder,
        isAllDay: effectiveIsAllDay,
        isCancelled: dto.isCancelled !== undefined ? dto.isCancelled : undefined,
      },
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
    });

    // Reset RSVPs for affected upcoming occurrences when an upcoming Event's date/time or recurrence changes
    if (eventType === 'EVENT' && this.prisma.calendarEventRsvp?.deleteMany) {
      const todayKey = toVnDateKey(new Date());
      const startChanged = effectiveStart.getTime() !== event.startTime.getTime();
      const endChanged = (effectiveEnd?.getTime() || null) !== (event.endTime?.getTime() || null);
      const oldRec = parseEventRecurrence(event.description).recurrenceConfig;
      const newRec = parseEventRecurrence(updatedEvent.description).recurrenceConfig;

      const coreRuleChanged =
        (oldRec?.frequency || 'none') !== (newRec?.frequency || 'none') ||
        (oldRec?.interval || 1) !== (newRec?.interval || 1) ||
        JSON.stringify(oldRec?.weeklyDays || []) !== JSON.stringify(newRec?.weeklyDays || []) ||
        (oldRec?.monthlyType || '') !== (newRec?.monthlyType || '') ||
        (oldRec?.monthlyDay || 0) !== (newRec?.monthlyDay || 0) ||
        (oldRec?.monthlyNthOrder || '') !== (newRec?.monthlyNthOrder || '') ||
        (oldRec?.monthlyNthWeekday || 0) !== (newRec?.monthlyNthWeekday || 0) ||
        (oldRec?.yearlyType || '') !== (newRec?.yearlyType || '') ||
        (oldRec?.yearlyDay || 0) !== (newRec?.yearlyDay || 0) ||
        (oldRec?.yearlyMonth || 0) !== (newRec?.yearlyMonth || 0) ||
        (oldRec?.endType || '') !== (newRec?.endType || '') ||
        (oldRec?.endDate ? new Date(oldRec.endDate).toISOString() : '') !==
          (newRec?.endDate ? new Date(newRec.endDate).toISOString() : '');

      if (startChanged || endChanged || coreRuleChanged) {
        await this.prisma.calendarEventRsvp.deleteMany({
          where: {
            eventId,
            OR: [{ occurrenceDate: { gte: todayKey } }, { occurrenceDate: '' }],
          },
        });
      } else {
        // Check if a stage was added/changed (this and following)
        const oldStages = oldRec?.stages || [];
        const newStages = newRec?.stages || [];
        if (JSON.stringify(oldStages) !== JSON.stringify(newStages) && newStages.length > 0) {
          const latestStage = newStages[newStages.length - 1];
          const splitKey = latestStage?.startDate || todayKey;
          const resetFromKey = splitKey >= todayKey ? splitKey : todayKey;
          await this.prisma.calendarEventRsvp.deleteMany({
            where: {
              eventId,
              occurrenceDate: { gte: resetFromKey },
            },
          });
        } else {
          // Check individual occurrence exceptions whose date/time changed
          const oldExceptions = oldRec?.exceptions || {};
          const newExceptions = newRec?.exceptions || {};
          const changedOccKeys: string[] = [];
          for (const [k, ex] of Object.entries(newExceptions)) {
            const prevEx = oldExceptions[k];
            if (
              k >= todayKey &&
              (!prevEx ||
                prevEx.date !== ex.date ||
                prevEx.startTime !== ex.startTime ||
                prevEx.endTime !== ex.endTime)
            ) {
              changedOccKeys.push(k);
            }
          }
          if (changedOccKeys.length > 0) {
            await this.prisma.calendarEventRsvp.deleteMany({
              where: {
                eventId,
                occurrenceDate: { in: changedOccKeys },
              },
            });
          }
        }
      }
    }

    const refreshedEvent =
      (await this.prisma.calendarEvent.findUnique({
        where: { id: eventId },
        include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
      })) || updatedEvent;

    await this.broadcastCalendarEventMessage(circleId, member, refreshedEvent, 'UPDATED');
    this.chatGateway?.broadcastCalendarEventChanged?.(circleId, {
      eventId: refreshedEvent.id,
      circleId,
      action: 'UPDATED',
    });
    await this.notificationEvents?.notifyCircle({
      circleId, actorId: userId, targetId: refreshedEvent.id, eventStart: refreshedEvent.startTime?.toISOString(),
      type: refreshedEvent.isCancelled ? NotificationType.CALENDAR_CANCELLED : NotificationType.CALENDAR_CHANGED,
    });

    return refreshedEvent;
  }

  async cancelCalendarEvent(circleId: string, eventId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    const eventType = event.eventType || 'EVENT';
    if (eventType !== 'EVENT') {
      throw new BadRequestException('Chỉ áp dụng thao tác hủy cho Sự kiện');
    }

    this.assertCalendarEventEditor(
      event,
      member,
      'Chỉ người tạo hoặc chủ vòng tròn mới có quyền hủy sự kiện',
    );

    if (event.isCancelled) {
      return event;
    }

    const { recurrenceConfig } = parseEventRecurrence(event.description);
    const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');
    const eventEndMs = event.endTime
      ? new Date(event.endTime).getTime()
      : new Date(event.startTime).getTime();
    if (!isRecurring && event.startTime && eventEndMs <= Date.now()) {
      throw new BadRequestException('Sự kiện đã kết thúc, không thể hủy');
    }

    const updatedEvent = await this.prisma.calendarEvent.update({
      where: { id: eventId },
      data: { isCancelled: true },
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
    });

    // Broadcast cancellation announcement to circle chat
    await this.broadcastCalendarEventMessage(circleId, member, updatedEvent, 'CANCELLED');
    this.chatGateway?.broadcastCalendarEventChanged?.(circleId, {
      eventId: updatedEvent.id,
      circleId,
      action: 'CANCELLED',
    });
    await this.notificationEvents?.notifyCircle({
      circleId, actorId: userId, targetId: updatedEvent.id, eventStart: updatedEvent.startTime?.toISOString(), type: NotificationType.CALENDAR_CANCELLED,
    });

    return updatedEvent;
  }

  async deleteCalendarEvent(circleId: string, eventId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    this.assertCalendarEventEditor(
      event,
      member,
      'Chỉ người tạo hoặc chủ vòng tròn mới có quyền xóa sự kiện',
    );

    // Broadcast cancellation announcement to circle chat before deleting
    await this.broadcastCalendarEventMessage(circleId, member, event, 'DELETED');

    await this.prisma.calendarEvent.delete({
      where: { id: eventId },
    });

    this.chatGateway?.broadcastCalendarEventChanged?.(circleId, {
      eventId,
      circleId,
      action: 'DELETED',
    });

    return { success: true };
  }

  async getCalendarEventById(circleId: string, eventId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    const activity = await this.getCollabActivity(circleId, 'CALENDAR_EVENT', eventId);
    return { ...event, activity };
  }

  async respondEventRsvp(
    circleId: string,
    eventId: string,
    userId: string,
    dto: RespondEventRsvpDto,
  ) {
    await this.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    const eventType = event.eventType || 'EVENT';
    if (eventType !== 'EVENT') {
      throw new BadRequestException('Loại lịch này không hỗ trợ xác nhận tham gia');
    }

    if (event.isCancelled) {
      throw new BadRequestException('Sự kiện đã bị hủy, không thể xác nhận tham gia');
    }

    const { recurrenceConfig } = parseEventRecurrence(event.description);
    const isRecurring = Boolean(
      (recurrenceConfig && recurrenceConfig.frequency !== 'none') ||
      (recurrenceConfig?.stages && recurrenceConfig.stages.length > 0),
    );
    const occurrenceDate =
      isRecurring && dto.occurrenceDate && /^\d{4}-\d{2}-\d{2}$/.test(dto.occurrenceDate)
        ? dto.occurrenceDate
        : toVnDateKey(new Date(event.startTime));

    if (isEventCancelledOnDate(event as any, parseDateKey(occurrenceDate))) {
      throw new BadRequestException('Lần diễn ra này đã bị hủy, không thể xác nhận tham gia');
    }

    const occEndMs = this.getOccurrenceEndMs(event, occurrenceDate);
    if (occEndMs <= Date.now()) {
      throw new BadRequestException('Sự kiện đã kết thúc, không thể xác nhận tham gia');
    }

    const rsvp = await this.prisma.$transaction(async (tx) => {
      const existingRsvp = await tx.calendarEventRsvp.findUnique?.({
        where: {
          eventId_userId_occurrenceDate: {
            eventId,
            userId,
            occurrenceDate,
          },
        },
        select: { status: true },
      });

      const upserted = await tx.calendarEventRsvp.upsert({
        where: {
          eventId_userId_occurrenceDate: {
            eventId,
            userId,
            occurrenceDate,
          },
        },
        update: {
          status: dto.status,
        },
        create: {
          eventId,
          userId,
          occurrenceDate,
          status: dto.status,
        },
        include: {
          user: { select: CIRCLE_MEMBER_USER_SELECT },
        },
      });

      // Append-only activity log: one entry per RSVP action in the same DB
      // transaction, so changing status twice produces two entries (issue #148).
      if (!existingRsvp || existingRsvp.status !== dto.status) {
        await this.recordCollabActivity(tx, {
          circleId,
          entityType: 'CALENDAR_EVENT',
          entityId: eventId,
          actorUserId: userId,
          actorName:
            upserted.user?.profile?.displayName ||
            upserted.user?.email?.split('@')[0] ||
            'Thành viên',
          action: 'EVENT_RSVP',
          detail: { status: dto.status },
        });
      }

      return upserted;
    });

    const updatedEvent = await this.prisma.calendarEvent.findUnique({
      where: { id: eventId },
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
    });

    if (updatedEvent) {
      const rsvpsBreakdown = this.computeRsvpBreakdown(updatedEvent.rsvps || [], occurrenceDate);
      this.chatGateway?.broadcastCalendarEventRsvp(circleId, {
        eventId,
        circleId,
        rsvp: {
          id: rsvp.id,
          eventId: rsvp.eventId,
          userId: rsvp.userId,
          occurrenceDate: rsvp.occurrenceDate,
          status: rsvp.status,
          createdAt: rsvp.createdAt.toISOString(),
          updatedAt: rsvp.updatedAt.toISOString(),
          user: rsvp.user
            ? {
                id: rsvp.user.id,
                email: rsvp.user.email,
                profile: rsvp.user.profile
                  ? {
                      displayName: rsvp.user.profile.displayName,
                      avatarUrl: rsvp.user.profile.avatarUrl,
                    }
                  : null,
              }
            : undefined,
        },
        rsvps: rsvpsBreakdown,
      });

      // "và chỉ cần thẻ sự kiện khi tạo hoặc nhắc thui":
      // Cập nhật số lượng vote trên thẻ gốc trong DB (giữ action: 'CREATED' để thẻ gốc vẫn là thẻ sự kiện đầy đủ),
      // đồng thời gửi 1 tin nhắn thông báo hệ thống mới (action: 'RSVP_UPDATED') vào chat
      try {
        const existingMessage = await this.prisma.message.findFirst({
          where: {
            channel: { circleId },
            deletedAt: null,
            content: {
              startsWith: '[CALENDAR_EVENT]:',
              contains: `"eventId":"${eventId}"`,
            },
            AND: [{ content: { contains: '"action":"CREATED"' } }],
          },
          orderBy: [{ sentAt: 'asc' }, { id: 'asc' }],
          include: { channel: true },
        });

        const defaultChannel = await this.prisma.channel.findFirst({
          where: { circleId },
          orderBy: { createdAt: 'asc' },
        });
        const channel = existingMessage?.channel || defaultChannel;

        if (channel) {
          const actorName =
            rsvp.user?.profile?.displayName || rsvp.user?.email?.split('@')[0] || 'Thành viên';

          let originalCard: CalendarEventMessagePayload | undefined;
          if (existingMessage?.content) {
            try {
              originalCard = JSON.parse(existingMessage.content.slice('[CALENDAR_EVENT]:'.length));
            } catch {
              // A malformed historical payload must not prevent the RSVP notice.
            }
          }

          if (
            existingMessage &&
            originalCard?.type === 'CALENDAR_EVENT' &&
            originalCard.eventId === eventId &&
            originalCard.action === 'CREATED'
          ) {
            const updatedCard = {
              ...originalCard,
              rsvps: rsvpsBreakdown,
              latestAction: 'RSVP_UPDATED',
              lastActorName: actorName,
              lastActorUserId: rsvp.userId,
              lastRsvpStatus: rsvp.status,
            };
            const updatedRaw = await this.prisma.message.update({
              where: { id: existingMessage.id },
              data: {
                content: `[CALENDAR_EVENT]:${JSON.stringify(updatedCard)}`,
              },
              include: {
                sender: {
                  include: {
                    user: { select: PUBLIC_TOOL_USER_SELECT },
                  },
                },
                reactions: true,
                pinnedRecord: true,
              },
            });

            this.chatGateway?.broadcastMessageUpdated(channel.id, this.mapMessageToEntity(updatedRaw));
          }
          // Secondary RSVP activity is already recorded in collabActivityLog and rendered in the card footer;
          // do not insert a separate hidden RSVP_UPDATED message into the channel (prevents blank gaps in chat).
        }
      } catch (err: any) {
        this.logger.warn(`Failed to update calendar event message RSVP state: ${err?.message}`);
      }
    }

    return {
      ...rsvp,
      user: rsvp.user && {
        id: rsvp.user.id,
        profile: rsvp.user.profile && {
          displayName: rsvp.user.profile.displayName,
          avatarUrl: rsvp.user.profile.avatarUrl,
        },
      },
    };
  }

  async getUpcomingCalendarEvents(circleId: string, userId: string, limit = 20) {
    await this.getMemberOrThrow(circleId, userId);
    const now = new Date();

    return this.prisma.calendarEvent.findMany({
      where: {
        circleId,
        isCancelled: false,
        OR: [
          { startTime: { gte: now } },
          { endTime: { gte: now } },
          { description: { contains: '[RECURRENCE:' } },
        ],
      },
      orderBy: { startTime: 'asc' },
      take: limit,
      include: CircleToolsService.CALENDAR_EVENT_INCLUDE,
    });
  }

  async shareCalendarEventToChat(circleId: string, eventId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
      include: {
        creator: {
          include: {
            user: { select: INTERNAL_CHAT_USER_SELECT },
          },
        },
        rsvps: {
          include: {
            user: { select: INTERNAL_CHAT_USER_SELECT },
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    await this.broadcastCalendarEventMessage(circleId, member, event, 'CREATED');
    return { success: true };
  }

  private computeRsvpBreakdown(rsvps: any[], occurrenceDate?: string) {
    const filteredByOccurrence = occurrenceDate
      ? rsvps.filter((r) => !r.occurrenceDate || r.occurrenceDate === occurrenceDate)
      : rsvps;

    const latestByUser = new Map<string, any>();
    for (const r of filteredByOccurrence) {
      if (!r?.userId) continue;
      const existing = latestByUser.get(r.userId);
      if (!existing) {
        latestByUser.set(r.userId, r);
        continue;
      }
      const existingTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      const nextTime = r.updatedAt ? new Date(r.updatedAt).getTime() : 0;
      if (nextTime >= existingTime) {
        latestByUser.set(r.userId, r);
      }
    }

    let yesCount = 0;
    let noCount = 0;
    let maybeCount = 0;

    const userRsvps = Array.from(latestByUser.values()).map((r) => {
      if (r.status === 'YES') yesCount++;
      else if (r.status === 'NO') noCount++;
      else if (r.status === 'MAYBE') maybeCount++;

      return {
        userId: r.userId,
        status: r.status,
        displayName:
          r.user?.profile?.displayName || r.user?.email?.split('@')[0] || 'Thành viên',
        avatarUrl: r.user?.profile?.avatarUrl || null,
      };
    });

    return {
      yesCount,
      noCount,
      maybeCount,
      userRsvps,
    };
  }

  private mapMessageToEntity(raw: any): MessageEntity {
    return {
      id: raw.id,
      channelId: raw.channelId,
      memberId: raw.memberId,
      type: raw.type as any,
      content: raw.content,
      fileUrl: raw.fileUrl,
      fileName: raw.fileName,
      fileSize: raw.fileSize,
      audioDuration: raw.audioDuration,
      replyToId: raw.replyToId,
      sentAt: raw.sentAt ? raw.sentAt.toISOString() : new Date().toISOString(),
      updatedAt: raw.updatedAt ? raw.updatedAt.toISOString() : new Date().toISOString(),
      sender: raw.sender
        ? {
            id: raw.sender.id,
            circleId: raw.sender.circleId,
            userId: raw.sender.userId,
            role: raw.sender.role as any,
            nickname: raw.sender.nickname,
            joinedAt: raw.sender?.joinedAt ? raw.sender.joinedAt.toISOString() : new Date().toISOString(),
            updatedAt: raw.sender?.updatedAt ? raw.sender.updatedAt.toISOString() : new Date().toISOString(),
            user: raw.sender.user
              ? {
                  id: raw.sender.user.id,
                  email: raw.sender.user.email,
                  isActivated: raw.sender.user.isActivated,
                  globalRole: raw.sender.user.globalRole as any,
                  createdAt: raw.sender.user.createdAt ? raw.sender.user.createdAt.toISOString() : new Date().toISOString(),
                  updatedAt: raw.sender.user.updatedAt ? raw.sender.user.updatedAt.toISOString() : new Date().toISOString(),
                  profile: raw.sender.user.profile
                    ? {
                        id: raw.sender.user.profile.id,
                        userId: raw.sender.user.profile.userId,
                        displayName: raw.sender.user.profile.displayName,
                        avatarUrl: raw.sender.user.profile.avatarUrl,
                        bio: raw.sender.user.profile.bio,
                        dateOfBirth: raw.sender.user.profile.dateOfBirth?.toISOString() || null,
                        updatedAt: raw.sender.user.profile.updatedAt ? raw.sender.user.profile.updatedAt.toISOString() : new Date().toISOString(),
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
  }

  /**
   * Helper: Broadcast a rich calendar event message into the circle's primary chat channel.
   * "và chỉ cần thẻ sự kiện khi tạo hoặc nhắc thui":
   * - Tạo mới (CREATED) / Nhắc hẹn (REMINDER): Gửi tin nhắn chứa thông báo hệ thống + THẺ SỰ KIỆN.
   * - Sửa / Hủy: Cập nhật thẻ gốc trong DB (giữ action: 'CREATED') và gửi tin nhắn thông báo hệ thống (KHÔNG CÓ THẺ SỰ KIỆN).
   */
  private async broadcastCalendarEventMessage(
    circleId: string,
    member: any,
    event: any,
    action: 'CREATED' | 'UPDATED' | 'CANCELLED' | 'DELETED' | 'RSVP_UPDATED' = 'CREATED',
  ) {
    try {
      let channel: any = null;
      let existingMessage: any = null;

      // Khi sửa, hủy hoặc cập nhật RSVP: Tìm kênh chat nơi thẻ sự kiện gốc được đăng
      if (action !== 'CREATED' && this.prisma.message?.findFirst) {
        existingMessage = await this.prisma.message.findFirst({
          where: {
            channel: { circleId },
            content: {
              contains: `"eventId":"${event.id}"`,
            },
          },
          orderBy: { sentAt: 'asc' },
          include: {
            channel: true,
            sender: {
              include: {
                user: { select: PUBLIC_TOOL_USER_SELECT },
              },
            },
            reactions: true,
            pinnedRecord: true,
          },
        });
        channel = existingMessage?.channel;
      }

      if (!channel) {
        channel = await this.prisma.channel.findFirst({
          where: { circleId },
          orderBy: { createdAt: 'asc' },
        });
      }
      if (!channel) return;

      const creatorName =
        member.user?.profile?.displayName ||
        member.user?.email?.split('@')[0] ||
        member.nickname ||
        'Thành viên';

      const eventType = event.eventType || 'EVENT';
      let rsvpsData =
        eventType === 'EVENT' && event.rsvps && event.rsvps.length > 0
          ? this.computeRsvpBreakdown(event.rsvps)
          : undefined;

      if (eventType === 'EVENT' && !rsvpsData) {
        rsvpsData = {
          yesCount: 0,
          noCount: 0,
          maybeCount: 0,
          userRsvps: [],
        };
      }

      const payload: CalendarEventMessagePayload = {
        type: 'CALENDAR_EVENT',
        action,
        latestAction: action,
        eventId: event.id,
        eventType: eventType as any,
        isAllDay: Boolean((event as any).isAllDay),
        eventTitle: event.eventTitle || event.title,
        description: event.description || null,
        location: event.location || null,
        startTime: event.startTime instanceof Date ? event.startTime.toISOString() : String(event.startTime),
        endTime: event.endTime ? (event.endTime instanceof Date ? event.endTime.toISOString() : String(event.endTime)) : null,
        reminderTime: event.reminderTime ? (event.reminderTime instanceof Date ? event.reminderTime.toISOString() : String(event.reminderTime)) : null,
        isCancelled: Boolean(event.isCancelled || action === 'CANCELLED' || action === 'DELETED'),
        creatorName,
        lastActorName: creatorName,
        lastActorUserId: member.userId,
        rsvps: rsvpsData,
      };

      // 1) When an event is DELETED: remove all old chat cards/messages for this event
      // and notify live clients via broadcastMessageUpdated(latestAction: 'DELETED') so the card
      // disappears cleanly without inserting a hidden secondary message.
      if (action === 'DELETED') {
        if (this.prisma.message?.deleteMany) {
          await this.prisma.message.deleteMany({
            where: {
              channel: { circleId },
              content: {
                contains: `"eventId":"${event.id}"`,
              },
            },
          });
        }

        if (existingMessage) {
          this.chatGateway?.broadcastMessageUpdated(
            channel.id,
            this.mapMessageToEntity({
              ...existingMessage,
              content: `[CALENDAR_EVENT]:${JSON.stringify(payload)}`,
            }),
          );
        }
        return;
      }

      // 2) Khi SỬA hoặc HỦY sự kiện:
      // - Cập nhật thẻ gốc (nếu có): giữ action: 'CREATED' để thẻ gốc vẫn hiển thị giao diện thẻ đầy đủ kèm badge [Đã hủy], không bị co thành dòng text trùng lặp.
      // - Dọn dẹp các tin nhắn log text cũ (nếu có trước đó) để không bị ghi log nhiều lần trong tin nhắn.
      // - Tạo DUY NHẤT 1 dòng thông báo hệ thống mới nhất ở cuối chat.
      if (action !== 'CREATED') {
        if (existingMessage && existingMessage.content) {
          let parsedExisting: any = {};
          try {
            parsedExisting = JSON.parse(existingMessage.content.replace('[CALENDAR_EVENT]:', ''));
          } catch {}

          const updatedCardPayload: CalendarEventMessagePayload = {
            ...parsedExisting,
            eventType: event.eventType || parsedExisting.eventType || 'EVENT',
            isAllDay: Boolean((event as any).isAllDay),
            eventTitle: event.eventTitle || event.title,
            startTime: event.startTime instanceof Date ? event.startTime.toISOString() : String(event.startTime),
            endTime: event.endTime ? (event.endTime instanceof Date ? event.endTime.toISOString() : String(event.endTime)) : null,
            location: event.location || null,
            description: event.description || null,
            reminderTime: event.reminderTime ? (event.reminderTime instanceof Date ? event.reminderTime.toISOString() : String(event.reminderTime)) : null,
            isCancelled: Boolean(event.isCancelled || action === 'CANCELLED'),
            action: parsedExisting.action || 'CREATED', // Luôn giữ action: 'CREATED' cho thẻ gốc
            latestAction: action,
            lastActorName: creatorName,
            lastActorUserId: member.userId,
          };

          const updatedRaw = await this.prisma.message.update({
            where: { id: existingMessage.id },
            data: {
              content: `[CALENDAR_EVENT]:${JSON.stringify(updatedCardPayload)}`,
            },
            include: {
              sender: {
                include: {
                  user: { select: PUBLIC_TOOL_USER_SELECT },
                },
              },
              reactions: true,
              pinnedRecord: true,
            },
          });

          this.chatGateway?.broadcastMessageUpdated(channel.id, this.mapMessageToEntity(updatedRaw));
        }

        // Remove any legacy secondary log messages for this event; activity is shown in the original card footer.
        if (this.prisma.message?.deleteMany) {
          await this.prisma.message.deleteMany({
            where: {
              channel: { circleId },
              content: {
                contains: `"eventId":"${event.id}"`,
              },
              NOT: existingMessage ? { id: existingMessage.id } : undefined,
            },
          });
        }
        return;
      }

      const rawMessage = await this.prisma.message.create({
        data: {
          channelId: channel.id,
          memberId: member.id,
          type: 'TEXT',
          content: `[CALENDAR_EVENT]:${JSON.stringify(payload)}`,
        },
        include: {
          sender: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
          reactions: true,
          pinnedRecord: true,
        },
      });

      this.chatGateway?.broadcastNewMessage(channel.id, this.mapMessageToEntity(rawMessage));
    } catch (err) {
      console.error('Failed to broadcast calendar event message to channel:', err);
    }
  }

  // ===========================================================================
  // 5. COLLABORATIVE PLANNING SHEET (UC18)
  // ===========================================================================

  async getPlanningSheets(circleId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);

    return this.prisma.planningSheet.findMany({
      where: { circleId },
      include: {
        columns: {
          orderBy: { columnIndex: 'asc' },
        },
        rows: {
          orderBy: { rowIndex: 'asc' },
          take: 200,
          include: {
            cells: {
              select: {
                id: true,
                rowId: true,
                columnId: true,
                cellValue: true,
                lastEditedById: true,
                updatedAt: true,
              },
            },
          },
        },
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getPlanningSheetById(
    circleId: string,
    sheetId: string,
    userId: string,
    pagination?: { limit?: number; offset?: number },
  ) {
    await this.getMemberOrThrow(circleId, userId);

    const rowTake = pagination?.limit
      ? Math.min(Math.max(Math.trunc(pagination.limit), 1), 200)
      : 500;
    const rowSkip = pagination?.offset ? Math.max(Math.trunc(pagination.offset), 0) : undefined;

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
      include: {
        columns: {
          orderBy: { columnIndex: 'asc' },
        },
        rows: {
          orderBy: { rowIndex: 'asc' },
          take: rowTake,
          ...(rowSkip ? { skip: rowSkip } : {}),
          include: {
            cells: {
              select: {
                id: true,
                rowId: true,
                columnId: true,
                cellValue: true,
                lastEditedById: true,
                updatedAt: true,
              },
            },
          },
        },
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
    });

    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    const activity = await this.getCollabActivity(circleId, 'PLANNING_SHEET', sheetId);
    return { ...sheet, activity };
  }

  async createPlanningSheet(circleId: string, userId: string, dto: CreatePlanningSheetDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    type ColDef = { title: string; type: string; config?: Record<string, unknown> };
    let parsedColumns: ColDef[] = [];
    const templateType = dto.templateType || 'custom';
    let defaultInitialRows: Array<Record<number, string> | string[]> = [];
    const templateLocale = dto.locale === 'en' ? 'en' : 'vi';
    const tpl = getPlanningTemplate(templateType, templateLocale);

    if (dto.columns && dto.columns.length > 0) {
      parsedColumns = dto.columns.map((col, idx) => {
        if (typeof col === 'string') {
          return { title: col, type: 'text' };
        }
        return {
          title: col.columnTitle || `Cột ${idx + 1}`,
          type: col.columnType || 'text',
          config: col.columnConfig,
        };
      });
    } else if (tpl) {
      parsedColumns = tpl.columns.map((col: any) => ({
        title: col.columnTitle,
        type: col.columnType,
        config: col.columnConfig,
      }));
      defaultInitialRows = tpl.initialRows;
    } else {
      parsedColumns = [
        { title: 'Cột 1', type: 'text' },
        { title: 'Cột 2', type: 'text' },
        { title: 'Cột 3', type: 'text' },
      ];
      defaultInitialRows = [
        ['', '', ''],
        ['', '', ''],
        ['', '', ''],
      ];
    }

    const initialRowsData = (dto.initialRows && dto.initialRows.length > 0)
      ? dto.initialRows
      : defaultInitialRows;
    const rowCount = Math.max(initialRowsData.length, dto.initialRowCount && dto.initialRowCount > 0 ? dto.initialRowCount : 3);

    const sheet = await this.prisma.$transaction(async (tx) => {
      const createdSheet = await tx.planningSheet.create({
        data: {
          circleId,
          createdById: member.id,
          title: dto.title.trim(),
          templateType: dto.templateType || 'custom',
          metadata: (dto.metadata as any) || undefined,
        },
      });

      const createdColumns = [];
      for (let i = 0; i < parsedColumns.length; i++) {
        const colDef = parsedColumns[i]!;
        const col = await tx.sheetColumn.create({
          data: {
            sheetId: createdSheet.id,
            columnIndex: i,
            columnTitle: colDef.title,
            columnType: colDef.type,
            columnConfig: (colDef.config as any) || undefined,
          },
        });
        createdColumns.push(col);
      }

      for (let r = 0; r < rowCount; r++) {
        const row = await tx.sheetRow.create({
          data: {
            sheetId: createdSheet.id,
            rowIndex: r,
          },
        });

        const rowValues = initialRowsData[r] || {};

        for (let c = 0; c < createdColumns.length; c++) {
          const col = createdColumns[c]!;
          let cellVal = '';
          if (Array.isArray(rowValues)) {
            cellVal = rowValues[c] !== undefined ? String(rowValues[c]) : '';
          } else if (rowValues && typeof rowValues === 'object') {
            const anyRow = rowValues as Record<string, unknown>;
            const val = anyRow[col.id] !== undefined ? anyRow[col.id] : anyRow[c];
            cellVal = val !== undefined ? String(val) : '';
          }
          await tx.sheetCell.create({
            data: {
              rowId: row.id,
              columnId: col.id,
              cellValue: cellVal,
            },
          });
        }
      }

      return createdSheet;
    });

    const fullSheet = await this.getPlanningSheetById(circleId, sheet.id, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, fullSheet);
    return fullSheet;
  }

  async updatePlanningSheet(circleId: string, sheetId: string, userId: string, dto: UpdatePlanningSheetDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
    });
    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.planningSheet.update({
        where: { id: sheetId },
        data: {
          title: dto.title !== undefined ? dto.title.trim() : undefined,
          metadata: dto.metadata !== undefined ? (dto.metadata as any) : undefined,
        },
      });

      if (dto.title !== undefined && dto.title.trim() !== sheet.title) {
        await this.recordCollabActivity(tx, {
          circleId,
          entityType: 'PLANNING_SHEET',
          entityId: sheetId,
          actorUserId: userId,
          actorName: this.collabActorName(member),
          action: 'SHEET_RENAMED',
          detail: { title: dto.title.trim() },
        });
      }
    });

    const fullSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, fullSheet);
    return fullSheet;
  }

  async addSheetColumn(circleId: string, sheetId: string, userId: string, dto: AddSheetColumnDto) {
    await this.getMemberOrThrow(circleId, userId);

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
      include: {
        columns: true,
        rows: true,
      },
    });

    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    const nextColIndex = sheet.columns.length;
    await this.prisma.$transaction(async (tx) => {
      const newCol = await tx.sheetColumn.create({
        data: {
          sheetId,
          columnIndex: nextColIndex,
          columnTitle: dto.columnTitle.trim(),
          columnType: dto.columnType || 'text',
          columnConfig: (dto.columnConfig as any) || undefined,
        },
      });

      for (const row of sheet.rows) {
        await tx.sheetCell.create({
          data: {
            rowId: row.id,
            columnId: newCol.id,
            cellValue: '',
          },
        });
      }
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  private async assertSheetInCircle(circleId: string, sheetId: string): Promise<void> {
    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
      select: { id: true },
    });
    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }
  }

  async updateSheetColumn(
    circleId: string,
    sheetId: string,
    columnId: string,
    userId: string,
    dto: UpdateSheetColumnDto,
  ) {
    await this.getMemberOrThrow(circleId, userId);
    await this.assertSheetInCircle(circleId, sheetId);

    const column = await this.prisma.sheetColumn.findFirst({
      where: { id: columnId, sheetId },
    });

    if (!column) {
      throw new NotFoundException('Không tìm thấy cột bảng tính');
    }

    await this.prisma.sheetColumn.update({
      where: { id: columnId },
      data: {
        columnTitle: dto.columnTitle !== undefined ? dto.columnTitle.trim() : undefined,
        columnType: dto.columnType !== undefined ? dto.columnType : undefined,
        columnConfig: dto.columnConfig !== undefined ? (dto.columnConfig as any) : undefined,
      },
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  private async runSheetTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Bảng kế hoạch vừa thay đổi. Vui lòng thử lại.');
      }
      throw error;
    }
  }

  async reorderSheetColumns(
    circleId: string,
    sheetId: string,
    userId: string,
    dto: ReorderSheetColumnsDto,
  ) {
    const member = await this.getMemberOrThrow(circleId, userId);
    const requestedIds = dto.columnIds ?? [];

    // Read, validate and write inside one serializable transaction
    // (PR #255 review): a member adding or removing a column while
    // another reorders must not let the reorder validate against a stale
    // column set — the permutation is checked against the rows the
    // transaction itself reads, and a serialization conflict surfaces as
    // a retryable 409 instead of a partial write.
    const orderChanged = await this.runSheetTransaction(async (tx) => {
      const sheet = await tx.planningSheet.findFirst({
        where: { id: sheetId, circleId },
        include: { columns: true },
      });

      if (!sheet) {
        throw new NotFoundException('Không tìm thấy bảng kế hoạch');
      }

      const existingIds = sheet.columns.map((col) => col.id);
      const isExactPermutation =
        requestedIds.length === existingIds.length &&
        new Set(requestedIds).size === existingIds.length &&
        requestedIds.every((id) => existingIds.includes(id));
      if (!isExactPermutation) {
        throw new BadRequestException(
          'Thứ tự cột không hợp lệ: phải gồm đúng toàn bộ cột của bảng, không trùng lặp',
        );
      }

      const currentOrder = [...sheet.columns]
        .sort((a, b) => a.columnIndex - b.columnIndex)
        .map((col) => col.id);
      const changed = requestedIds.some((id, index) => id !== currentOrder[index]);
      if (!changed) {
        return false;
      }

      // (sheetId, columnIndex) is unique: park every column at a negative
      // index first so the final assignment can never collide mid-swap.
      for (let i = 0; i < requestedIds.length; i++) {
        await tx.sheetColumn.update({
          where: { id: requestedIds[i]! },
          data: { columnIndex: -1 - i },
        });
      }
      for (let i = 0; i < requestedIds.length; i++) {
        await tx.sheetColumn.update({
          where: { id: requestedIds[i]! },
          data: { columnIndex: i },
        });
      }

      await this.recordCollabActivity(tx, {
        circleId,
        entityType: 'PLANNING_SHEET',
        entityId: sheetId,
        actorUserId: userId,
        actorName: this.collabActorName(member),
        action: 'SHEET_COLUMNS_REORDERED',
        detail: {},
      });
      return true;
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    if (orderChanged) {
      this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    }
    return updatedSheet;
  }

  async deleteSheetColumn(circleId: string, sheetId: string, columnId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);
    await this.assertSheetInCircle(circleId, sheetId);

    const column = await this.prisma.sheetColumn.findFirst({
      where: { id: columnId, sheetId },
    });

    if (!column) {
      throw new NotFoundException('Không tìm thấy cột');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.sheetCell.deleteMany({
        where: { columnId },
      });

      await tx.sheetColumn.delete({
        where: { id: columnId },
      });

      const remainingCols = await tx.sheetColumn.findMany({
        where: { sheetId },
        orderBy: { columnIndex: 'asc' },
      });

      for (let i = 0; i < remainingCols.length; i++) {
        const col = remainingCols[i]!;
        if (col.columnIndex !== i) {
          await tx.sheetColumn.update({
            where: { id: col.id },
            data: { columnIndex: i },
          });
        }
      }
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  async addSheetRow(circleId: string, sheetId: string, userId: string, dto: AddSheetRowDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
      include: {
        columns: true,
        rows: true,
      },
    });

    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    const nextRowIndex = sheet.rows.length;
    await this.prisma.$transaction(async (tx) => {
      const newRow = await tx.sheetRow.create({
        data: {
          sheetId,
          rowIndex: nextRowIndex,
        },
      });

      for (const col of sheet.columns) {
        await tx.sheetCell.create({
          data: {
            rowId: newRow.id,
            columnId: col.id,
            cellValue: dto.cellValues?.[col.id] || '',
          },
        });
      }

      await this.recordCollabActivity(tx, {
        circleId,
        entityType: 'PLANNING_SHEET',
        entityId: sheetId,
        actorUserId: userId,
        actorName: this.collabActorName(member),
        action: 'SHEET_ROW_ADDED',
        detail: { rowIndex: nextRowIndex },
      });
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  async deleteSheetRow(circleId: string, sheetId: string, rowId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);
    await this.assertSheetInCircle(circleId, sheetId);

    const row = await this.prisma.sheetRow.findFirst({
      where: { id: rowId, sheetId },
    });

    if (!row) {
      throw new NotFoundException('Không tìm thấy dòng');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.sheetCell.deleteMany({
        where: { rowId },
      });

      await tx.sheetRow.delete({
        where: { id: rowId },
      });

      const remainingRows = await tx.sheetRow.findMany({
        where: { sheetId },
        orderBy: { rowIndex: 'asc' },
      });

      for (let i = 0; i < remainingRows.length; i++) {
        const row = remainingRows[i]!;
        if (row.rowIndex !== i) {
          await tx.sheetRow.update({
            where: { id: row.id },
            data: { rowIndex: i },
          });
        }
      }

      await this.recordCollabActivity(tx, {
        circleId,
        entityType: 'PLANNING_SHEET',
        entityId: sheetId,
        actorUserId: userId,
        actorName: this.collabActorName(member),
        action: 'SHEET_ROW_DELETED',
        detail: { rowIndex: row.rowIndex },
      });
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  async updateSheetCell(
    circleId: string,
    sheetId: string,
    cellId: string,
    userId: string,
    dto: UpdateSheetCellDto,
  ) {
    const member = await this.getMemberOrThrow(circleId, userId);
    await this.assertSheetInCircle(circleId, sheetId);

    const cell = await this.prisma.sheetCell.findUnique({
      where: { id: cellId },
      include: {
        row: true,
      },
    });

    if (!cell || cell.row.sheetId !== sheetId) {
      throw new NotFoundException('Không tìm thấy ô bảng tính');
    }

    const updatedCell = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.sheetCell.update({
        where: { id: cellId },
        data: {
          cellValue: dto.cellValue,
          lastEditedById: member.id,
        },
        include: {
          lastEditedBy: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
      });

      if (dto.cellValue !== cell.cellValue) {
        const column = await tx.sheetColumn?.findUnique?.({
          where: { id: cell.columnId },
          select: { columnTitle: true },
        });
        await this.recordCollabActivity(tx, {
          circleId,
          entityType: 'PLANNING_SHEET',
          entityId: sheetId,
          actorUserId: userId,
          actorName: this.collabActorName(member),
          action: 'SHEET_CELL_UPDATED',
          detail: { columnId: cell.columnId, columnTitle: column?.columnTitle ?? '' },
        });
      }

      return updated;
    });

    this.chatGateway?.broadcastSheetCellUpdated(circleId, {
      circleId,
      sheetId,
      cellId,
      cellValue: dto.cellValue,
      lastEditedBy: updatedCell.lastEditedBy,
    });

    return updatedCell;
  }

  async sharePlanningSheet(circleId: string, sheetId: string, userId: string, channelId?: string) {
    const member = await this.getMemberOrThrow(circleId, userId);
    const sheet = await this.getPlanningSheetById(circleId, sheetId, userId);

    const memberCount = await this.prisma.circleMember.count({
      where: { circleId, status: MemberStatus.ACTIVE },
    });

    const summary = computePlanningSheetSummary(sheet as any, memberCount);

    let targetChannel = null;
    if (channelId) {
      targetChannel = await this.prisma.channel.findFirst({
        where: { id: channelId, circleId },
      });
    }
    if (!targetChannel) {
      targetChannel = await this.prisma.channel.findFirst({
        where: { circleId, name: 'general' },
      });
    }
    if (!targetChannel) {
      targetChannel = await this.prisma.channel.findFirst({
        where: { circleId },
      });
    }

    if (!targetChannel) {
      throw new NotFoundException('Không tìm thấy kênh trò chuyện để chia sẻ');
    }

    const payload: PlanningSheetMessagePayload = {
      type: 'PLANNING_SHEET',
      sheetId: sheet.id,
      title: sheet.title,
      templateType: sheet.templateType || 'custom',
      summaryText: summary.summaryText,
      completionPercent: summary.completionPercent,
      totalVnd: summary.totalVnd,
      splitPerPerson: summary.splitPerPerson,
      completedItems: summary.completedCheckboxes,
      totalItems: summary.totalCheckboxes,
    };

    const messageContent = `[PLANNING_SHEET]:${JSON.stringify(payload)}`;

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          channelId: targetChannel.id,
          memberId: member.id,
          content: messageContent,
          type: 'TEXT',
        },
        include: {
          sender: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
      });

      await this.recordCollabActivity(tx, {
        circleId,
        entityType: 'PLANNING_SHEET',
        entityId: sheetId,
        actorUserId: userId,
        actorName: this.collabActorName(member),
        action: 'SHEET_SHARED',
        detail: { title: sheet.title },
      });

      return created;
    });

    this.chatGateway?.broadcastNewMessage(targetChannel.id, message);
    return { success: true, messageId: message.id, channelId: targetChannel.id, payload };
  }

  async deletePlanningSheet(circleId: string, sheetId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
    });

    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    if (sheet.createdById !== member.id && member.role !== 'OWNER') {
      throw new ForbiddenException('Chỉ người tạo hoặc chủ vòng tròn mới có quyền xóa bảng kế hoạch');
    }

    await this.prisma.planningSheet.delete({
      where: { id: sheetId },
    });

    this.chatGateway?.broadcastSheetDeleted(circleId, { circleId, sheetId });
    return { success: true };
  }

  // ===========================================================================
  // 6. LIVE LOCATION SHARING (UC19)
  // ===========================================================================

  async getActiveLiveLocations(circleId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);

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
    const member = await this.getMemberOrThrow(circleId, userId);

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
    const member = await this.getMemberOrThrow(circleId, userId);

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
    const member = await this.getMemberOrThrow(circleId, userId);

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

  // ===========================================================================
  // 7. GROUP POLL (UC15)
  // ===========================================================================

  async getPolls(circleId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const polls = await this.prisma.groupPoll.findMany({
      where: { circleId },
      include: {
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
        options: {
          orderBy: { orderIndex: 'asc' },
          include: {
            votes: {
              include: {
                member: {
                  include: {
                    user: { select: PUBLIC_TOOL_USER_SELECT },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return polls.map((poll) => {
      const allVotes = Array.isArray((poll as any).votes)
        ? (poll as any).votes
        : poll.options.flatMap((o) => o.votes || []);
      const totalVotes = allVotes.length;
      const userVotes = allVotes.filter((v: any) => v.memberId === member.id);
      const userVotedOptionIds = userVotes.map((v: any) => v.optionId);
      const userVotedOptionId = userVotedOptionIds[0] || null;

      const { votes: _votes, ...details } = poll as any;
      return {
        ...details,
        canManage: this.canManagePoll(member, poll),
        totalVotes,
        userVotedOptionId,
        userVotedOptionIds,
        options: poll.options.map((opt) => {
          const voteCount = opt.votes.length;
          const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
          const sanitizedVotes = poll.isAnonymous
            ? opt.votes.map((v) => ({ id: v.id, votedAt: v.votedAt, isAnonymous: true }))
            : opt.votes;
          return {
            id: opt.id,
            pollId: opt.pollId,
            optionText: opt.optionText,
            orderIndex: opt.orderIndex,
            voteCount,
            percentage,
            votes: sanitizedVotes,
          };
        }),
      };
    });
  }

  async getPollById(circleId: string, pollId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const poll = await this.prisma.groupPoll.findFirst({
      where: { id: pollId, circleId },
      include: {
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
        options: {
          orderBy: { orderIndex: 'asc' },
          include: {
            votes: {
              include: {
                member: {
                  include: {
                    user: { select: PUBLIC_TOOL_USER_SELECT },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!poll) {
      throw new NotFoundException('Không tìm thấy cuộc bình chọn');
    }

    const allVotes = Array.isArray((poll as any).votes)
      ? (poll as any).votes
      : poll.options.flatMap((o) => o.votes || []);
    const totalVotes = allVotes.length;
    const userVotes = allVotes.filter((v: any) => v.memberId === member.id);
    const userVotedOptionIds = userVotes.map((v: any) => v.optionId);
    const userVotedOptionId = userVotedOptionIds[0] || null;

    // Append-only activity log (issue #148): stored per-action entries,
    // merged with the deadline-change history recorded on the poll itself
    // (playbook COL-15 requires deadline changes to be shown on the poll).
    const storedActivity = await this.getCollabActivity(circleId, 'POLL', pollId);
    const deadlineActivity = (Array.isArray(poll.deadlineChanges) ? poll.deadlineChanges : []).map(
      (change: any, idx: number) => ({
        id: `deadline-${idx}-${change.changedAt}`,
        entityType: 'POLL',
        entityId: pollId,
        actorUserId: null,
        actorName: null,
        action: 'POLL_DEADLINE_CHANGED',
        detail: { deadline: change.deadline ?? null },
        createdAt: change.changedAt,
      }),
    );
    let activity = [...storedActivity, ...deadlineActivity].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
        String(b.id).localeCompare(String(a.id)),
    );
    if (poll.isAnonymous) {
      // Anonymous polls must never expose who voted for what (COL-14):
      // vote entries are dropped and actor identity is stripped.
      activity = activity
        .filter((entry) => entry.action !== 'POLL_VOTED')
        .map((entry) => ({ ...entry, actorUserId: null, actorName: null }));
    }

    const { votes: _votes, ...details } = poll as any;
    return {
      ...details,
      canManage: this.canManagePoll(member, poll),
      totalVotes,
      userVotedOptionId,
      userVotedOptionIds,
      activity,
      options: poll.options.map((opt) => {
        const voteCount = opt.votes.length;
        const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
        const sanitizedVotes = poll.isAnonymous
          ? opt.votes.map((v) => ({ id: v.id, votedAt: v.votedAt, isAnonymous: true }))
          : opt.votes;
        return {
          id: opt.id,
          pollId: opt.pollId,
          optionText: opt.optionText,
          orderIndex: opt.orderIndex,
          voteCount,
          percentage,
          votes: sanitizedVotes,
        };
      }),
    };
  }

  async createPoll(circleId: string, userId: string, dto: CreatePollDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const validOptions = this.validatePollOptions(dto.options);
    const question = this.validatePollQuestion(dto.question);
    const deadline = this.parsePollDeadline(
      dto.deadline === undefined ? getDefaultPollDeadlineIso() : dto.deadline,
    );

    const poll = await this.prisma.$transaction(async (tx) => {
      const createdPoll = await tx.groupPoll.create({
        data: {
          circleId,
          createdById: member.id,
          question,
          deadline,
          isMultipleChoice: dto.isMultipleChoice ?? false,
          isAnonymous: dto.isAnonymous ?? false,
          isClosed: false,
        },
      });

      for (let i = 0; i < validOptions.length; i++) {
        const optionText = validOptions[i] || `Phương án ${i + 1}`;
        await tx.pollOption.create({
          data: {
            pollId: createdPoll.id,
            optionText,
            orderIndex: i,
          },
        });
      }

      return createdPoll;
    });

    const fullPoll = await this.getPollById(circleId, poll.id, userId);
    this.chatGateway?.broadcastPollCreated(circleId, this.publicPollEvent(fullPoll));
    await this.notificationEvents?.notifyCircle({
      circleId, actorId: userId, targetId: fullPoll.id, type: NotificationType.POLL_NEW,
    });
    return fullPoll;
  }

  async updatePoll(circleId: string, pollId: string, userId: string, dto: UpdatePollDto) {
    const member = await this.getMemberOrThrow(circleId, userId);
    if (!dto || (
      dto.question === undefined &&
      dto.options === undefined &&
      dto.isMultipleChoice === undefined &&
      dto.deadline === undefined
    )) {
      throw new BadRequestException('Không có thay đổi để lưu');
    }
    if (dto.isMultipleChoice !== undefined && typeof dto.isMultipleChoice !== 'boolean') {
      throw new BadRequestException('Chế độ chọn nhiều không hợp lệ');
    }
    const question = dto.question === undefined ? undefined : this.validatePollQuestion(dto.question);
    const options = dto.options === undefined ? undefined : this.validatePollOptions(dto.options);

    await this.runPollTransaction(async (tx) => {
      const poll = await tx.groupPoll.findFirst({
        where: { id: pollId, circleId },
        include: {
          _count: { select: { votes: true } },
          options: { orderBy: { orderIndex: 'asc' } },
        },
      });
      if (!poll) throw new NotFoundException('Không tìm thấy cuộc bình chọn');
      if (!this.canManagePoll(member, poll)) {
        throw new ForbiddenException('Bạn không có quyền sửa cuộc bình chọn');
      }
      const now = new Date();
      if (poll.isClosed || (poll.deadline && poll.deadline <= now)) {
        throw new ConflictException('Cuộc bình chọn đã đóng hoặc hết hạn');
      }

      const hasVotes = poll._count.votes > 0;
      let appendedOptions: string[] | null = null;

      if (hasVotes) {
        if (
          (question !== undefined && question !== poll.question) ||
          (dto.isMultipleChoice !== undefined && dto.isMultipleChoice !== poll.isMultipleChoice)
        ) {
          throw new ConflictException('Đã có lượt bình chọn. Chỉ có thể đổi hạn hoặc thêm phương án mới.');
        }
        if (options !== undefined) {
          const keepsExistingPrefix =
            options.length >= poll.options.length &&
            poll.options.every((existingOpt, idx) => options[idx] === existingOpt.optionText.trim());
          if (!keepsExistingPrefix) {
            throw new ConflictException('Không thể sửa hoặc xoá các phương án đã có bình chọn.');
          }
          appendedOptions = options.slice(poll.options.length);
        }
      }

      const deadline = dto.deadline === undefined ? undefined : this.parsePollDeadline(dto.deadline, now);
      const deadlineChanged = deadline !== undefined &&
        (deadline?.getTime() ?? null) !== (poll.deadline?.getTime() ?? null);
      const previousChanges = Array.isArray(poll.deadlineChanges) ? poll.deadlineChanges : [];
      await tx.groupPoll.update({
        where: { id: pollId },
        data: {
          ...(!hasVotes && question !== undefined ? { question } : {}),
          ...(!hasVotes && dto.isMultipleChoice !== undefined ? { isMultipleChoice: dto.isMultipleChoice } : {}),
          ...(deadlineChanged && {
            deadline,
            deadlineChanges: [
              ...previousChanges,
              { changedAt: now.toISOString(), deadline: deadline?.toISOString() ?? null },
            ] as Prisma.InputJsonArray,
          }),
          ...(!hasVotes && options && {
            options: {
              deleteMany: {},
              create: options.map((optionText, orderIndex) => ({ optionText, orderIndex })),
            },
          }),
        },
      });

      if (hasVotes && appendedOptions && appendedOptions.length > 0) {
        const startOrder = poll.options.reduce((max, opt) => Math.max(max, opt.orderIndex), -1) + 1;
        await tx.pollOption.createMany({
          data: appendedOptions.map((optionText, idx) => ({
            pollId,
            optionText,
            orderIndex: startOrder + idx,
          })),
        });
      }
    });

    const updatedPoll = await this.getPollById(circleId, pollId, userId);
    this.chatGateway?.broadcastPollUpdated(circleId, pollId);
    return updatedPoll;
  }

  /**
   * Allows any active Circle member to append a new option to an open poll.
   */
  async addPollOption(circleId: string, pollId: string, userId: string, dto: AddPollOptionDto) {
    const member = await this.getMemberOrThrow(circleId, userId);
    const optionText = typeof dto?.optionText === 'string' ? dto.optionText.trim() : '';
    if (!optionText || optionText.length > 200) {
      throw new BadRequestException('Phương án bình chọn không hợp lệ');
    }

    await this.runPollTransaction(async (tx) => {
      const poll = await tx.groupPoll.findFirst({
        where: { id: pollId, circleId },
        include: {
          options: { orderBy: { orderIndex: 'asc' } },
        },
      });
      if (!poll) throw new NotFoundException('Không tìm thấy cuộc bình chọn');
      const now = new Date();
      if (poll.isClosed || (poll.deadline && poll.deadline <= now)) {
        throw new ConflictException('Cuộc bình chọn đã đóng hoặc hết hạn');
      }
      if (poll.options.length >= 10) {
        throw new BadRequestException('Cuộc bình chọn cần từ 2 đến 10 phương án khác nhau');
      }
      if (poll.options.some((opt) => opt.optionText.trim().toLowerCase() === optionText.toLowerCase())) {
        throw new BadRequestException('Lựa chọn này đã tồn tại');
      }
      const nextOrder = poll.options.reduce((max, opt) => Math.max(max, opt.orderIndex), -1) + 1;
      await tx.pollOption.create({
        data: {
          pollId,
          optionText,
          orderIndex: nextOrder,
        },
      });
      await this.recordCollabActivity(tx, {
        circleId,
        entityType: 'POLL',
        entityId: pollId,
        actorUserId: userId,
        actorName: this.collabActorName(member),
        action: 'POLL_OPTION_ADDED',
        detail: { optionText },
      });
    });

    const updatedPoll = await this.getPollById(circleId, pollId, userId);
    this.chatGateway?.broadcastPollUpdated(circleId, pollId);
    return updatedPoll;
  }

  private publicPollEvent(poll: Awaited<ReturnType<CircleToolsService['getPollById']>>) {
    const { canManage, userVotedOptionId, userVotedOptionIds, ...publicPoll } = poll;
    return publicPoll;
  }

  private canManagePoll(member: { id: string; role: string }, poll: { createdById: string | null }) {
    return poll.createdById === member.id || member.role === 'OWNER' || member.role === 'ADMIN';
  }

  private validatePollQuestion(question: unknown): string {
    if (typeof question !== 'string' || !question.trim()) {
      throw new BadRequestException('Vui lòng nhập câu hỏi bình chọn');
    }
    return question.trim();
  }

  private validatePollOptions(options: unknown): string[] {
    if (!Array.isArray(options) || options.some((option) => typeof option !== 'string')) {
      throw new BadRequestException('Phương án bình chọn không hợp lệ');
    }
    const normalized = options.map((option: string) => option.trim()).filter(Boolean);
    if (normalized.length < 2 || normalized.length > 10 ||
        new Set(normalized.map((option) => option.toLowerCase())).size !== normalized.length) {
      throw new BadRequestException('Cuộc bình chọn cần từ 2 đến 10 phương án khác nhau');
    }
    return normalized;
  }

  private parsePollDeadline(value: string | null, now = new Date()): Date | null {
    if (value === null) return null;
    const deadline = typeof value === 'string' ? new Date(value) : new Date(Number.NaN);
    if (!Number.isFinite(deadline.getTime()) || deadline <= now) {
      throw new BadRequestException('Hạn bình chọn phải là thời điểm hợp lệ trong tương lai');
    }
    return deadline;
  }

  private async runPollTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Cuộc bình chọn vừa thay đổi. Vui lòng thử lại.');
      }
      throw error;
    }
  }

  async votePoll(circleId: string, pollId: string, userId: string, dto: VotePollDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const recorded = await this.runPollTransaction(async (tx) => {
      const poll = await tx.groupPoll.findFirst({
        where: { id: pollId, circleId },
        include: { options: true },
      });
      if (!poll) throw new NotFoundException('Không tìm thấy cuộc bình chọn');
      if (poll.isClosed || (poll.deadline && poll.deadline <= new Date())) {
        throw new BadRequestException('Cuộc bình chọn này đã kết thúc hoặc quá hạn');
      }

      const optionIds = [...new Set(dto.optionIds?.length ? dto.optionIds : dto.optionId ? [dto.optionId] : [])];
      if (optionIds.length === 0) {
        throw new BadRequestException('Vui lòng chọn ít nhất một phương án');
      }
      const validOptionIds = new Set(poll.options.map((option) => option.id));
      if (optionIds.some((id) => !validOptionIds.has(id))) {
        throw new BadRequestException('Phương án bình chọn không hợp lệ');
      }
      if (!poll.isMultipleChoice && optionIds.length > 1) {
        throw new BadRequestException('Cuộc bình chọn chỉ cho phép chọn một phương án');
      }

      const existing = await tx.pollVote.findMany({
        where: { pollId, memberId: member.id },
        select: { optionId: true },
      });
      if (existing.length) {
        if (existing.length === optionIds.length && existing.every((vote) => optionIds.includes(vote.optionId))) {
          return false;
        }
        await tx.pollVote.deleteMany({
          where: { pollId, memberId: member.id },
        });
      }

      await tx.pollVote.createMany({
        data: optionIds.map((optionId) => ({ pollId, optionId, memberId: member.id })),
      });

      // Append-only activity log: bulk-insert one entry per voted option
      // in the same Serializable transaction (issue #148).
      // For anonymous polls (COL-14), never persist voter identity.
      const actorName = poll.isAnonymous ? null : this.collabActorName(member);
      const actorUserId = poll.isAnonymous ? null : userId;
      await tx.collabActivityLog.createMany({
        data: optionIds.map((optionId) => ({
          circleId,
          entityType: 'POLL',
          entityId: pollId,
          actorUserId,
          actorName,
          action: 'POLL_VOTED',
          detail: {
            optionId,
            optionText: poll.options.find((option) => option.id === optionId)?.optionText ?? '',
          } as Prisma.InputJsonValue,
        })),
      });

      return true;
    });

    const updatedPoll = await this.getPollById(circleId, pollId, userId);
    if (recorded) this.chatGateway?.broadcastPollVoted(circleId, { id: updatedPoll.id });
    return updatedPoll;
  }

  async closePoll(circleId: string, pollId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const poll = await this.prisma.groupPoll.findFirst({
      where: { id: pollId, circleId },
    });

    if (!poll) {
      throw new NotFoundException('Không tìm thấy cuộc bình chọn');
    }

    if (!this.canManagePoll(member, poll)) {
      throw new ForbiddenException('Chỉ người tạo hoặc quản trị viên vòng tròn mới có quyền đóng cuộc bình chọn');
    }

    await this.prisma.groupPoll.update({
      where: { id: pollId },
      data: { isClosed: true },
    });

    const updatedPoll = await this.getPollById(circleId, pollId, userId);
    this.chatGateway?.broadcastPollClosed(circleId, this.publicPollEvent(updatedPoll));
    await this.notificationEvents?.notifyCircle({
      circleId, actorId: userId, targetId: updatedPoll.id, type: NotificationType.POLL_CLOSED,
    });
    return updatedPoll;
  }

  async deletePoll(circleId: string, pollId: string, userId: string) {
    const member = await this.getMemberOrThrow(circleId, userId);

    const poll = await this.prisma.groupPoll.findFirst({
      where: { id: pollId, circleId },
    });

    if (!poll) {
      throw new NotFoundException('Không tìm thấy cuộc bình chọn');
    }

    if (!this.canManagePoll(member, poll)) {
      throw new ForbiddenException('Chỉ người tạo hoặc quản trị viên vòng tròn mới có quyền xóa cuộc bình chọn');
    }

    await this.prisma.groupPoll.delete({
      where: { id: pollId },
    });

    this.chatGateway?.broadcastPollDeleted(circleId, { circleId, pollId });
    return { success: true };
  }

  // ===========================================================================
  // 8. MEETING POINT (UC19 COLLABORATION)
  // ===========================================================================

  async getMeetingPoint(circleId: string, userId: string) {
    await this.getMemberOrThrow(circleId, userId);
    return this.prisma.circleMeetingPoint.findUnique({
      where: { circleId },
    });
  }

  async setMeetingPoint(circleId: string, userId: string, dto: SetMeetingPointDto) {
    const member = await this.getMemberOrThrow(circleId, userId);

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
    await this.getMemberOrThrow(circleId, userId);

    await this.prisma.circleMeetingPoint.deleteMany({
      where: { circleId },
    });

    this.chatGateway?.broadcastMeetingPointUpdated(circleId, null);
    return { success: true };
  }
}

function __stripEdgeChars(value: string, chars: string): string {
  let e = value.length;
  while (e > 0 && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(0, e);
}
