import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CreateSharedAlbumDto, UpdateSharedAlbumDto, AddPhotosDto } from '../dto/circle-tools.dto';
import { MediaHubPage, MediaHubResponse, MediaHubQuery } from '@circle/types';
import { mediaHubExtension, matchesMediaHubFileType, mediaHubKind } from '@circle/shared';
import { ChatGateway } from '../../chat/chat.gateway';
import { ImageKitStorageService, parsePrivateMedia } from '../../storage/imagekit-storage.service';
import { CircleToolsSupportService, PUBLIC_TOOL_USER_SELECT, __stripEdgeChars } from './circle-tools-support.service';

@Injectable()
export class SharedAlbumService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly support: CircleToolsSupportService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
    @Optional() private readonly imageKit?: ImageKitStorageService,
  ) {}

  private albumPhotoUrl(url: string, circleId: string): string {
    const ref = parsePrivateMedia(url);
    if (ref?.folder === 'albums' && ref.scope === circleId) {
      return this.imageKit?.signPrivateMedia(url) ?? url;
    }
    return this.imageKit?.signCircleAttachment(url, circleId) ?? url;
  }

  async getAlbums(circleId: string, userId: string) {
    await this.support.getMemberOrThrow(circleId, userId);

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
    await this.support.getMemberOrThrow(circleId, userId);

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
    const member = await this.support.getMemberOrThrow(circleId, userId);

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
    const member = await this.support.getMemberOrThrow(circleId, userId);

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
    const member = await this.support.getMemberOrThrow(circleId, userId);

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
    const member = await this.support.getMemberOrThrow(circleId, userId);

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
    const member = await this.support.getMemberOrThrow(circleId, userId);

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
    await this.support.getMemberOrThrow(circleId, userId);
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

}
