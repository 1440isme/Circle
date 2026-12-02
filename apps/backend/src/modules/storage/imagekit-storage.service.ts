import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { CIRCLE_ATTACHMENT_ROUTE, Locale, locales, parseCircleAttachment } from '@circle/shared';
import { DirectUploadResponse } from '@circle/types';
import { PrismaService } from '../../database/prisma.service';
import { DirectUploadDto } from './dto/storage.dto';

const SQUARE_MOMENT_SIZE = 720;

const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.heic', '.heif']);
const momentVideoExtensions = new Set(['.mp4', '.mov', '.webm']);
const privateMediaPattern = /^\/api\/v1\/storage\/private-media\/(moments|albums)\/([\w-]{1,64})\/([0-9a-f-]{36}\.[a-z0-9]{1,10})$/;

export function parsePrivateMedia(value: string) {
  const match = typeof value === 'string' ? value.match(privateMediaPattern) : null;
  return match && match[0] === value ? { folder: match[1], scope: match[2], name: match[3] } : null;
}

export function mapMomentMedia(url: string, map: (url: string) => string): string {
  const parts = url.split('#pip=');
  if (!parts[1]) return map(url);
  let decoded: string;
  try {
    decoded = decodeURIComponent(parts[1]);
  } catch {
    return map(parts[0]!);
  }
  const [pip, corner] = decoded.split('#corner=');
  return pip
    ? map(parts[0]!) + '#pip=' + encodeURIComponent(map(pip) + (corner ? '#corner=' + corner : ''))
    : map(parts[0]!);
}

const storedExtensions = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.heic', '.heif',
  '.pdf', '.zip', '.rar', '.7z', '.txt', '.csv', '.json',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.mp3', '.m4a', '.wav', '.mp4', '.mov', '.webm',
]);

@Injectable()
export class ImageKitStorageService {
  private readonly logger = new Logger(ImageKitStorageService.name);
  private readonly endpoint: string;
  private readonly privateKey: string;
  readonly enabled: boolean;

  constructor(config: ConfigService, private readonly prisma: PrismaService) {
    this.enabled = config.get('IMAGEKIT_CIRCLE_ATTACHMENTS_ENABLED') === 'true';
    this.endpoint = config.get<string>('IMAGEKIT_URL_ENDPOINT', '').trim().replace(/\/+$/, '');
    this.privateKey = config.get<string>('IMAGEKIT_PRIVATE_KEY', '').trim();
    if (this.enabled && (!/^https:\/\/ik\.imagekit\.io\/[\w-]+$/.test(this.endpoint) ||
      !this.privateKey.startsWith('private_'))) {
      throw new Error('ImageKit is enabled but its endpoint or private key is missing or invalid.');
    }
  }

  async checkMembership(userId: string, circleId: string | undefined, locale: Locale): Promise<string> {
    if (!circleId || !/^[\w-]{1,64}$/.test(circleId)) {
      throw new BadRequestException(locales[locale].storage.invalidFileType);
    }
    const member = await this.prisma.circleMember.findFirst({
      where: { circleId, userId, circle: { deletedAt: null } },
      select: { id: true },
    });
    if (!member) throw new ForbiddenException(locales[locale].chat.notCircleMember);
    return circleId;
  }

  async upload(
    userId: string, dto: DirectUploadDto, buffer: Buffer, locale: Locale,
  ): Promise<DirectUploadResponse> {
    const scope = dto.folder === 'attachments' || dto.folder === 'albums'
      ? await this.checkMembership(userId, dto.circleId, locale)
      : userId;
    const extension = extname(dto.fileName).toLowerCase();
    const allowed = dto.folder === 'attachments' ? storedExtensions.has(extension)
      : imageExtensions.has(extension) || (dto.folder === 'moments' && momentVideoExtensions.has(extension));
    if (!allowed) {
      throw new BadRequestException(locales[locale].storage.invalidFileType);
    }
    const objectName = randomUUID() + extension;
    const folder = `/circle/${dto.folder}/${scope}`;
    const path = `${folder}/${objectName}`;
    const form = new FormData();
    form.set('file', new Blob([Uint8Array.from(buffer)]), objectName);
    form.set('fileName', objectName);
    form.set('folder', folder);
    form.set('isPrivateFile', String(dto.folder !== 'avatars'));
    form.set('useUniqueFileName', 'false');
    form.set('overwriteFile', 'false');
    if (dto.squareMoment) {
      const pre = `w-${SQUARE_MOMENT_SIZE},h-${SQUARE_MOMENT_SIZE},c-maintain_ratio`;
      form.set('transformation', JSON.stringify({ pre }));
    }

    const authorization = 'Basic ' + Buffer.from(this.privateKey + ':').toString('base64');
    let fileId: string | undefined;
    let fileSize = buffer.length;

    try {
      const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
        method: 'POST',
        headers: { Authorization: authorization },
        body: form,
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        this.logger.warn(`ImageKit upload rejected (HTTP ${response.status})`);
        throw new Error('ImageKit upload rejected');
      }
      const result = await response.json() as { filePath?: unknown; fileId?: unknown } | null;
      if (typeof result?.fileId !== 'string' || result.filePath !== path) {
        throw new Error('Unexpected ImageKit upload response');
      }
      fileId = result.fileId;
      if (dto.squareMoment) {
        fileSize = (await this.waitForSquareMoment(fileId, authorization)) ?? fileSize;
      }
    } catch {
      if (dto.squareMoment && fileId) {
        await this.removeUnpublishedMoment(fileId, authorization);
        throw new ServiceUnavailableException(locales[locale].storage.momentSquareUnavailable);
      }
      throw new ServiceUnavailableException(locales[locale].storage.uploadFailed);
    }

    return {
      publicUrl: dto.folder === 'avatars' ? this.endpoint + path
        : dto.folder === 'attachments' ? `/api/v1${CIRCLE_ATTACHMENT_ROUTE}/${scope}/${objectName}`
        : `/api/v1/storage/private-media/${dto.folder}/${scope}/${objectName}`,
      key: path.slice(1),
      fileName: dto.fileName,
      fileSize,
      contentType: dto.contentType,
    };
  }

  private async waitForSquareMoment(fileId: string, authorization: string): Promise<number | undefined> {
    const url = `https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}/metadata`;
    const signal = AbortSignal.timeout(28000);
    for (let attempt = 0; attempt < 12; attempt++) {
      if (attempt) await wait(2000, undefined, { signal });
      const response = await fetch(url, { headers: { Authorization: authorization }, redirect: 'error', signal });
      if (response.ok) {
        const metadata = await response.json() as { width?: number; height?: number; size?: number } | null;
        if (metadata?.width === SQUARE_MOMENT_SIZE && metadata.height === SQUARE_MOMENT_SIZE) {
          return metadata.size;
        }
      } else {
        await response.body?.cancel();
        if (response.status !== 404 && response.status !== 429) break;
      }
    }
    throw new Error('Square Moment asset is unavailable');
  }

  private async removeUnpublishedMoment(fileId: string, authorization: string): Promise<void> {
    try {
      const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
        method: 'DELETE',
        headers: { Authorization: authorization },
        redirect: 'error',
        signal: AbortSignal.timeout(3000),
      });
      await response.body?.cancel();
      if (!response.ok && response.status !== 404) this.logger.warn('Could not remove unpublished Moment asset');
    } catch {
      this.logger.warn('Could not remove unpublished Moment asset');
    }
  }

  async getDeliveryUrl(userId: string, circleId: string, objectName: string, locale: Locale): Promise<string> {
    const reference = parseCircleAttachment(`/api/v1${CIRCLE_ATTACHMENT_ROUTE}/${circleId}/${objectName}`);
    if (!this.enabled || !reference) throw new NotFoundException(locales[locale].chat.fileLoadError);
    await this.checkMembership(userId, reference.circleId, locale);

    const objectPath = `circle/attachments/${reference.circleId}/${reference.objectName}`;
    return this.signPath(objectPath);
  }

  signCircleAttachment(url: string, circleId: string): string {
    const ref = parseCircleAttachment(url);
    if (!this.enabled || !ref || ref.circleId !== circleId) return url;
    return this.signPath(`circle/attachments/${circleId}/${ref.objectName}`);
  }

  signPrivateMedia(url: string): string {
    const ref = parsePrivateMedia(url);
    if (!this.enabled || !ref) return url;
    return this.signPath(`circle/${ref.folder}/${ref.scope}/${ref.name}`);
  }

  signMomentVideoForPhotos(url: string): string | undefined {
    const ref = parsePrivateMedia(url);
    if (!this.enabled || ref?.folder !== 'moments' || !ref.name || !/\.(mp4|mov|webm)$/i.test(ref.name)) return undefined;

    const path = `circle/moments/${ref.scope}/${ref.name}`;
    const videoPath = ref.name.endsWith('.webm') ? `${path}/ik-video.mp4` : path;
    return this.signPath(`tr:f-mp4,vc-h264,ov-redirect_false/${videoPath}`);
  }

  async resolveMomentMedia(userId: string, circleId: string, photoUrl: string, locale: Locale) {
    await this.checkMembership(userId, circleId, locale);
    const moment = await this.prisma.moment.findFirst({
      where: { photoUrl, deletedAt: null, visibilities: { some: { circleId } } },
      select: { id: true },
    });
    if (!moment) throw new NotFoundException(locales[locale].chat.fileLoadError);
    return mapMomentMedia(photoUrl, (url) => this.signPrivateMedia(url));
  }

  private signPath(objectPath: string): string {
    const path = objectPath.endsWith('.gif') ? 'tr:orig-true/' + objectPath : objectPath;
    const expiry = Math.ceil(Date.now() / 60000) * 60 + 240;
    const signature = createHmac('sha1', this.privateKey).update(path + expiry).digest('hex');
    return `${this.endpoint}/${path}?ik-t=${expiry}&ik-s=${signature}`;
  }
}
