import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { promisify } from 'node:util';
import { CIRCLE_ATTACHMENT_ROUTE, Locale, locales, parseCircleAttachment } from '@circle/shared';
import { DirectUploadResponse, StorageMediaVariant } from '@circle/types';
import { MemberStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { DirectUploadDto } from './dto/storage.dto';
import { readJpegDimensions } from './jpeg-dimensions';

const SQUARE_MOMENT_SIZE = 720;

export interface MomentUploadTiming {
  imageKitMs?: number;
  verificationMs?: number;
  reused?: boolean;
}

const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.heic', '.heif']);
const momentVideoExtensions = new Set(['.mp4', '.mov', '.webm']);
const transcodableVideoExtensions = new Set(['.webm', '.mov', '.m4v']);
const execFileAsync = promisify(execFile);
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
  '.mp3', '.m4a', '.aac', '.ogg', '.wav', '.mp4', '.mov', '.webm',
]);

const originalDeliveryExtensions = new Set([
  '.gif', '.webm', '.mp4', '.mov', '.m4v', '.m4a', '.mp3', '.ogg', '.wav', '.aac',
]);

@Injectable()
export class ImageKitStorageService {
  private readonly logger = new Logger(ImageKitStorageService.name);
  private readonly endpoint: string;
  private readonly privateKey: string;
  readonly enabled: boolean;

  constructor(config: ConfigService, private readonly prisma: PrismaService) {
    this.enabled = config.get('IMAGEKIT_CIRCLE_ATTACHMENTS_ENABLED') === 'true';
    this.endpoint = __stripEdgeChars(config.get<string>('IMAGEKIT_URL_ENDPOINT', '').trim(), '/');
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
      where: { circleId, userId, status: MemberStatus.ACTIVE, circle: { deletedAt: null } },
      select: { id: true },
    });
    if (!member) throw new ForbiddenException(locales[locale].chat.notCircleMember);
    return circleId;
  }

  async upload(
    userId: string, dto: DirectUploadDto, buffer: Buffer, locale: Locale,
    timing?: MomentUploadTiming,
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
    if (dto.momentDraftId && dto.momentPart) {
      return this.stageMomentUpload(userId, dto, buffer, locale, timing);
    }

    const { imageKitId: _imageKitId, mediaReady: _mediaReady, ...result } = await this.uploadToImageKit(scope, dto, buffer, locale, false, timing);
    return result;
  }

  private async uploadToImageKit(
    scope: string, dto: DirectUploadDto, buffer: Buffer, locale: Locale, deferVerification = false,
    timing?: MomentUploadTiming,
  ): Promise<DirectUploadResponse & { imageKitId: string; mediaReady: boolean }> {
    const rawExtension = extname(dto.fileName).toLowerCase();
    const isMomentVideo = dto.folder === 'moments' && momentVideoExtensions.has(rawExtension);
    const requiresSquareImage = dto.squareMoment && !isMomentVideo;
    const expectsJpeg = deferVerification && requiresSquareImage && (rawExtension === '.jpg' || rawExtension === '.jpeg');
    const dimensions = expectsJpeg ? readJpegDimensions(buffer) : null;
    if (expectsJpeg && !dimensions) throw new BadRequestException(locales[locale].storage.invalidFileType);
    const alreadySquare = dimensions?.width === SQUARE_MOMENT_SIZE && dimensions.height === SQUARE_MOMENT_SIZE;
    const isAudioUpload = dto.contentType.toLowerCase().startsWith('audio/');
    const prepared = !isAudioUpload && transcodableVideoExtensions.has(rawExtension)
      ? await this.transcodeVideoToMp4(buffer, rawExtension)
      : { buffer, extension: rawExtension };
    const uploadBuffer = prepared.buffer;
    const extension = prepared.extension;
    const objectName = randomUUID() + extension;
    const folder = `/circle/${dto.folder}/${scope}`;
    const path = `${folder}/${objectName}`;
    const form = new FormData();
    form.set('file', new Blob([Uint8Array.from(uploadBuffer)]), objectName);
    form.set('fileName', objectName);
    form.set('folder', folder);
    form.set('isPrivateFile', String(dto.folder !== 'avatars'));
    form.set('useUniqueFileName', 'false');
    form.set('overwriteFile', 'false');
    if (requiresSquareImage && !alreadySquare) {
      const pre = `w-${SQUARE_MOMENT_SIZE},h-${SQUARE_MOMENT_SIZE},c-maintain_ratio`;
      form.set('transformation', JSON.stringify({ pre }));
    }

    const authorization = 'Basic ' + Buffer.from(this.privateKey + ':').toString('base64');
    let fileId: string | undefined;
    let fileSize = uploadBuffer.length;
    let squareImageReady = false;

    try {
      const imageKitStartedAt = performance.now();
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
      const result = await response.json() as {
        filePath?: unknown; fileId?: unknown; fileType?: unknown; width?: unknown; height?: unknown;
      } | null;
      if (timing) timing.imageKitMs = performance.now() - imageKitStartedAt;
      if (typeof result?.fileId !== 'string' || result.filePath !== path) {
        throw new Error('Unexpected ImageKit upload response');
      }
      fileId = result.fileId;
      squareImageReady = result.fileType === 'image' && imageExtensions.has(extension) && (
        (result.width === SQUARE_MOMENT_SIZE && result.height === SQUARE_MOMENT_SIZE) ||
        Boolean(alreadySquare && result.width === undefined && result.height === undefined)
      );
      if (requiresSquareImage && !deferVerification) {
        const verificationStartedAt = performance.now();
        fileSize = (await this.waitForSquareMoment(fileId, authorization)) ?? fileSize;
        if (timing) timing.verificationMs = performance.now() - verificationStartedAt;
      }
    } catch {
      if (requiresSquareImage && fileId && !deferVerification) {
        await this.removeUnpublishedMoment(fileId, authorization);
        throw new ServiceUnavailableException(locales[locale].storage.momentSquareUnavailable);
      }
      throw new ServiceUnavailableException(locales[locale].storage.uploadFailed);
    }

    return {
      imageKitId: fileId!,
      mediaReady: isMomentVideo || squareImageReady,
      publicUrl: dto.folder === 'avatars' ? this.endpoint + path
        : dto.folder === 'attachments' ? `/api/v1${CIRCLE_ATTACHMENT_ROUTE}/${scope}/${objectName}`
        : `/api/v1/storage/private-media/${dto.folder}/${scope}/${objectName}`,
      key: path.slice(1),
      fileName: dto.fileName,
      fileSize,
      contentType: dto.contentType,
    };
  }

  private async stageMomentUpload(
    userId: string, dto: DirectUploadDto, buffer: Buffer, locale: Locale, timing?: MomentUploadTiming,
  ): Promise<DirectUploadResponse> {
    const identity = { ownerId: userId, draftId: dto.momentDraftId!, part: dto.momentPart! };
    const file = await this.prisma.momentProcessingFile.upsert({
      where: { ownerId_draftId_part: identity },
      create: identity,
      update: { part: identity.part },
    });
    const response = (publicUrl: string, key: string): DirectUploadResponse => ({
      publicUrl, key, fileName: dto.fileName, contentType: dto.contentType, fileSize: buffer.length,
    });
    if (file.publicUrl && file.key && file.imageKitId) {
      if (timing) timing.reused = true;
      return response(file.publicUrl, file.key);
    }

    const token = randomUUID();
    const now = new Date();
    const claim = await this.prisma.momentProcessingFile.updateMany({
      where: { id: file.id, status: 'UPLOADING', OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] },
      data: { leaseToken: token, leaseUntil: new Date(now.getTime() + 45000) },
    });
    if (!claim.count) throw new ConflictException();
    try {
      const result = await this.uploadToImageKit(userId, dto, buffer, locale, true, timing);
      const registered = await this.prisma.momentProcessingFile.updateMany({
        where: { id: file.id, leaseToken: token },
        data: {
          imageKitId: result.imageKitId, publicUrl: result.publicUrl, key: result.key,
          status: result.mediaReady ? 'READY' : 'PENDING', leaseUntil: null, leaseToken: null,
        },
      });
      if (!registered.count) throw new ConflictException();
      return response(result.publicUrl, result.key);
    } catch (error) {
      await this.prisma.momentProcessingFile.updateMany({
        where: { id: file.id, leaseToken: token }, data: { leaseUntil: null, leaseToken: null },
      });
      throw error;
    }
  }

  async checkStagedMomentFile(fileId: string): Promise<'READY' | 'WAIT' | 'FAILED'> {
    const response = await fetch('https://api.imagekit.io/v1/files/' + encodeURIComponent(fileId) + '/metadata', {
      headers: { Authorization: 'Basic ' + Buffer.from(this.privateKey + ':').toString('base64') },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return response.status === 404 || response.status === 429 || response.status >= 500 ? 'WAIT' : 'FAILED';
    }
    const asset = await response.json() as { width?: number; height?: number } | null;
    return asset?.width === SQUARE_MOMENT_SIZE && asset.height === SQUARE_MOMENT_SIZE ? 'READY' : 'WAIT';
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

  async getDeliveryUrl(
    userId: string,
    circleId: string,
    objectName: string,
    locale: Locale,
    variant?: StorageMediaVariant,
  ): Promise<string> {
    const reference = parseCircleAttachment(`/api/v1${CIRCLE_ATTACHMENT_ROUTE}/${circleId}/${objectName}`);
    if (!this.enabled || !reference) throw new NotFoundException(locales[locale].chat.fileLoadError);
    await this.checkMembership(userId, reference.circleId, locale);

    const objectPath = `circle/attachments/${reference.circleId}/${reference.objectName}`;
    return this.signPath(objectPath, variant);
  }

  signCircleAttachment(url: string, circleId: string, variant?: StorageMediaVariant): string {
    const ref = parseCircleAttachment(url);
    if (!this.enabled || !ref || ref.circleId !== circleId) return url;
    return this.signPath(`circle/attachments/${circleId}/${ref.objectName}`, variant);
  }

  signPrivateMedia(url: string, variant?: StorageMediaVariant): string {
    const ref = parsePrivateMedia(url);
    if (!this.enabled || !ref) return url;
    return this.signPath(`circle/${ref.folder}/${ref.scope}/${ref.name}`, variant);
  }

  signMomentVideoForPhotos(url: string): string | undefined {
    const ref = parsePrivateMedia(url);
    if (!this.enabled || ref?.folder !== 'moments' || !ref.name || !/\.(mp4|mov|webm)$/i.test(ref.name)) return undefined;

    const path = `circle/moments/${ref.scope}/${ref.name}`;
    if (ref.name.toLowerCase().endsWith('.mp4')) {
      return this.signPath(path);
    }
    const videoPath = ref.name.endsWith('.webm') ? `${path}/ik-video.mp4` : path;
    return this.signPath(`tr:f-mp4,vc-h264,ov-redirect_false/${videoPath}`);
  }

  resolveCloudMediaUrl(url?: string | null): string | null | undefined {
    if (!url || !this.enabled) return url;
    const clean = url.split('#')[0] ?? url;
    const attachment = parseCircleAttachment(clean);
    if (attachment) {
      return this.signPath(`circle/attachments/${attachment.circleId}/${attachment.objectName}`);
    }
    if (parsePrivateMedia(clean)) {
      return mapMomentMedia(url, (entry) => this.signPrivateMedia(entry));
    }
    return url;
  }

  async assertCircleMember(userId: string, circleId: string, locale: Locale): Promise<void> {
    await this.checkMembership(userId, circleId, locale);
  }

  async prepareVideoForStorage(
    buffer: Buffer,
    fileName: string,
    contentType: string,
  ): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
    const rawExtension = extname(fileName).toLowerCase();
    if (!transcodableVideoExtensions.has(rawExtension)) {
      return { buffer, fileName, contentType };
    }
    const prepared = await this.transcodeVideoToMp4(buffer, rawExtension);
    if (prepared.extension === '.mp4' && rawExtension !== '.mp4') {
      const baseName = fileName.slice(0, fileName.length - rawExtension.length) || 'video';
      return {
        buffer: prepared.buffer,
        fileName: `${baseName}.mp4`,
        contentType: 'video/mp4',
      };
    }
    return { buffer: prepared.buffer, fileName, contentType };
  }

  private async transcodeVideoToMp4(buffer: Buffer, extension: string): Promise<{ buffer: Buffer; extension: string }> {
    let workDir: string | undefined;
    try {
      workDir = await mkdtemp(join(tmpdir(), 'circle-video-'));
      const inputPath = join(workDir, `input${extension}`);
      const outputPath = join(workDir, 'output.mp4');
      await writeFile(inputPath, buffer);
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i', inputPath,
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-crf', '23',
          '-pix_fmt', 'yuv420p',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-movflags', '+faststart',
          outputPath,
        ],
        { timeout: 30000 },
      );
      const mp4Buffer = await readFile(outputPath);
      if (mp4Buffer.length > 0) {
        return { buffer: mp4Buffer, extension: '.mp4' };
      }
    } catch (error) {
      this.logger.warn(`Local ffmpeg MP4 transcode skipped for ${extension}; uploading original file (${(error as Error)?.message ?? 'unknown'})`);
    } finally {
      if (workDir) {
        await rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
    }
    return { buffer, extension };
  }

  async resolveMomentMedia(
    userId: string,
    circleId: string,
    photoUrl: string,
    locale: Locale,
    variant?: StorageMediaVariant,
  ) {
    await this.checkMembership(userId, circleId, locale);
    const moment = await this.prisma.moment.findFirst({
      where: {
        processingStatus: 'READY',
        photoUrl,
        deletedAt: null,
        visibilities: { some: { circleId } },
      },
      select: { id: true },
    });
    if (!moment) throw new NotFoundException(locales[locale].chat.fileLoadError);
    return mapMomentMedia(photoUrl, (url) => this.signPrivateMedia(url, variant));
  }

  async resolveMomentMediaBatch(
    circleId: string,
    photoUrls: string[],
    variant?: StorageMediaVariant,
  ): Promise<Map<string, string>> {
    const resolved = new Map<string, string>();
    const uniqueUrls = [...new Set(photoUrls.filter(Boolean))];
    if (uniqueUrls.length === 0) return resolved;

    const moments = await this.prisma.moment.findMany({
      where: {
        processingStatus: 'READY',
        deletedAt: null,
        photoUrl: { in: uniqueUrls },
        visibilities: { some: { circleId } },
      },
      select: { photoUrl: true },
    });

    for (const m of moments) {
      resolved.set(
        m.photoUrl,
        mapMomentMedia(m.photoUrl, (url) => this.signPrivateMedia(url, variant)),
      );
    }
    return resolved;
  }

  applyPublicImageKitVariant(url: string, variant?: StorageMediaVariant): string {
    if (!url || !variant || variant === 'full') return url;
    if (!url.startsWith('https://ik.imagekit.io/')) return url;
    if (url.includes('ik-s=') || url.includes('tr=') || url.includes('/tr:')) return url;
    const ext = extname(url.split('?')[0] ?? url).toLowerCase();
    if (originalDeliveryExtensions.has(ext)) return url;
    const tr = variant === 'thumb' ? 'tr=w-200,q-75' : 'tr=w-600,q-80';
    const hashIdx = url.indexOf('#');
    const base = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
    const hash = hashIdx >= 0 ? url.slice(hashIdx) : '';
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}${tr}${hash}`;
  }

  async resolveMediaUrl(
    userId: string,
    url: string,
    locale: Locale,
    options?: { circleId?: string; variant?: StorageMediaVariant },
  ): Promise<string> {
    const batch = await this.resolveMediaBatch(userId, [url], locale, options);
    const resolved = batch[url];
    if (!resolved) {
      throw new NotFoundException(locales[locale].chat.fileLoadError);
    }
    return resolved;
  }

  async resolveMediaBatch(
    userId: string,
    urls: string[],
    locale: Locale,
    options?: { circleId?: string; variant?: StorageMediaVariant },
  ): Promise<Record<string, string>> {
    const uniqueUrls = [...new Set(urls.filter((u): u is string => typeof u === 'string' && u.length > 0 && u.length <= 2048))];
    const resolved: Record<string, string> = {};
    if (uniqueUrls.length === 0) return resolved;

    const variant = options?.variant;
    const circleAttachmentItems: Array<{ raw: string; circleId: string; objectName: string }> = [];
    const albumItems: Array<{ raw: string; circleId: string }> = [];
    const momentUrls: string[] = [];
    const passthroughUrls: string[] = [];

    for (const raw of uniqueUrls) {
      const clean = raw.split('#')[0] ?? raw;
      const att = parseCircleAttachment(raw);
      if (att) {
        circleAttachmentItems.push({ raw, circleId: att.circleId, objectName: att.objectName });
        continue;
      }
      const priv = parsePrivateMedia(clean);
      if (priv?.folder === 'moments') {
        momentUrls.push(raw);
        continue;
      }
      if (priv?.folder === 'albums' && priv.scope) {
        albumItems.push({ raw, circleId: priv.scope });
        continue;
      }
      passthroughUrls.push(raw);
    }

    const circleIdsToCheck = new Set<string>([
      ...circleAttachmentItems.map((i) => i.circleId),
      ...albumItems.map((i) => i.circleId),
    ]);
    if (options?.circleId && momentUrls.length > 0) {
      circleIdsToCheck.add(options.circleId);
    }

    const authorizedCircles = new Set<string>();
    for (const cid of circleIdsToCheck) {
      await this.checkMembership(userId, cid, locale);
      authorizedCircles.add(cid);
    }

    for (const item of circleAttachmentItems) {
      if (!this.enabled) {
        resolved[item.raw] = item.raw;
      } else if (authorizedCircles.has(item.circleId)) {
        const signed = this.signPath(`circle/attachments/${item.circleId}/${item.objectName}`, variant);
        resolved[item.raw] = item.raw.endsWith('#asFile=1') ? `${signed}#asFile=1` : signed;
      }
    }

    for (const item of albumItems) {
      if (!this.enabled) {
        resolved[item.raw] = item.raw;
      } else if (authorizedCircles.has(item.circleId)) {
        resolved[item.raw] = this.signPrivateMedia(item.raw, variant);
      }
    }

    if (momentUrls.length > 0) {
      if (!this.enabled) {
        for (const raw of momentUrls) resolved[raw] = raw;
      } else {
        const cleanMomentUrls = [...new Set(momentUrls.map((u) => u.split('#')[0] ?? u).filter(Boolean))];
        const moments = await this.prisma.moment.findMany({
          where: {
            processingStatus: 'READY',
            deletedAt: null,
            OR: [
              { photoUrl: { in: momentUrls } },
              ...cleanMomentUrls.map((u) => ({ photoUrl: { startsWith: `${u}#` } })),
            ],
            visibilities: {
              some: options?.circleId
                ? { circleId: options.circleId }
                : {
                    circle: {
                      deletedAt: null,
                      members: { some: { userId, status: MemberStatus.ACTIVE } },
                    },
                  },
            },
          },
          select: { photoUrl: true },
        });
        const authorizedPhotoUrls = new Set(moments.map((m) => m.photoUrl));
        const authorizedBases = new Set(moments.map((m) => m.photoUrl.split('#')[0] ?? m.photoUrl));
        for (const raw of momentUrls) {
          const base = raw.split('#')[0] ?? raw;
          if (authorizedPhotoUrls.has(raw) || authorizedBases.has(base)) {
            resolved[raw] = mapMomentMedia(raw, (u) => this.signPrivateMedia(u, variant));
          }
        }
      }
    }

    for (const raw of passthroughUrls) {
      resolved[raw] = this.applyPublicImageKitVariant(raw, variant);
    }

    return resolved;
  }

  private getVariantTransform(variant?: StorageMediaVariant): string {
    if (variant === 'thumb') return 'tr:w-200,q-75/';
    if (variant === 'grid') return 'tr:w-600,q-80/';
    return '';
  }

  private signPath(objectPath: string, variant?: StorageMediaVariant): string {
    const ext = extname(objectPath).toLowerCase();
    const path = originalDeliveryExtensions.has(ext)
      ? 'tr:orig-true/' + objectPath
      : `${this.getVariantTransform(variant)}${objectPath}`;
    const expiry = Math.ceil(Date.now() / 60000) * 60 + 240;
    const signature = createHmac('sha1', this.privateKey).update(path + expiry).digest('hex');
    return `${this.endpoint}/${path}?ik-t=${expiry}&ik-s=${signature}`;
  }
}

function __stripEdgeChars(value: string, chars: string): string {
  let e = value.length;
  while (e > 0 && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(0, e);
}
