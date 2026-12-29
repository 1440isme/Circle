import {
  Injectable,
  Logger,
  BadRequestException,
  InternalServerErrorException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import {
  PresignedUploadRequest,
  PresignedUploadResponse,
  DirectUploadResponse,
} from '@circle/types';
import { Locale, locales, maxStorageBytesForContentType, stripEdgeChars } from '@circle/shared';

const LOCAL_USAGE_TTL_MS = 60_000;

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  private readonly accountId: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly bucketName: string;
  private readonly publicDomain: string;
  private readonly apiUrl: string;
  private readonly isR2Configured: boolean;

  private readonly localRoot: string;
  private readonly localCapacityBytes: number;
  private localUsedBytes: number | undefined;
  private localUsageMeasuredAt = 0;

  constructor(private readonly configService: ConfigService) {
    this.accountId = this.configService.get<string>('CLOUDFLARE_R2_ACCOUNT_ID', '');
    this.accessKeyId = this.configService.get<string>('CLOUDFLARE_R2_ACCESS_KEY_ID', '');
    this.secretAccessKey = this.configService.get<string>(
      'CLOUDFLARE_R2_SECRET_ACCESS_KEY',
      '',
    );
    this.bucketName = this.configService.get<string>(
      'CLOUDFLARE_R2_BUCKET_NAME',
      'circle-media-dev',
    );
    this.publicDomain = this.configService.get<string>(
      'CLOUDFLARE_R2_PUBLIC_DOMAIN',
      '',
    );
    this.apiUrl = this.configService.get<string>('API_URL', 'http://localhost:4000');
    this.localRoot = path.resolve(this.configService.get<string>('STORAGE_LOCAL_PATH') || 'uploads');
    const capacity = Number(this.configService.get<string>('STORAGE_LOCAL_CAPACITY_BYTES', '8000000000'));
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      throw new Error('STORAGE_LOCAL_CAPACITY_BYTES must be a positive integer');
    }
    this.localCapacityBytes = capacity;

    this.isR2Configured = Boolean(
      this.accountId &&
        this.accessKeyId &&
        this.secretAccessKey &&
        this.accountId !== 'your-r2-account-id' &&
        this.accessKeyId !== 'your-r2-access-key-id' &&
        this.secretAccessKey !== 'your-r2-secret-access-key',
    );

    if (this.isR2Configured) {
      this.logger.log(`Cloudflare R2 Storage initialized (Bucket: ${this.bucketName})`);
      if (!this.publicDomain) {
        this.logger.warn(
          'CLOUDFLARE_R2_PUBLIC_DOMAIN is not set. Note that Cloudflare R2 direct S3 endpoints require authorization and do not support anonymous public reads via <img> tags. Please configure a public r2.dev URL or custom domain in production.',
        );
      }
    } else {
      this.logger.log(
        'Cloudflare R2 not configured. Using persistent local media storage.',
      );
    }
  }

  /**
   * Sanitizes and builds a unique storage key:
   * e.g. moments/2026-10/cm1234_abc123_photo.jpg
   */
  generateKey(folder: string, originalFileName: string, userId?: string): string {
    const cleanName = originalFileName
      .replace(/\.\./g, '_')
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_')
      .slice(0, 100);
    const datePrefix = new Date().toISOString().slice(0, 7); // YYYY-MM
    const randomHex = crypto.randomBytes(8).toString('hex');
    const userPrefix = userId ? `${userId.slice(0, 8)}_` : '';

    return `${folder}/${datePrefix}/${userPrefix}${randomHex}_${cleanName}`;
  }

  /**
   * AWS Signature Version 4 HMAC-SHA256 Presigned PUT URL generator for Cloudflare R2
   */
  createR2PresignedPutUrl(
    key: string,
    _contentType: string,
    expiresInSeconds: number = 3600,
  ): string {
    const region = 'auto';
    const service = 's3';
    const host = `${this.accountId}.r2.cloudflarestorage.com`;
    const endpoint = `https://${host}`;

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ''); // YYYYMMDDTHHMMSSZ
    const dateStamp = amzDate.slice(0, 8); // YYYYMMDD

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

    // Query parameters for SigV4 presigned URL
    const queryParams: Record<string, string> = {
      'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
      'X-Amz-Credential': `${this.accessKeyId}/${credentialScope}`,
      'X-Amz-Date': amzDate,
      'X-Amz-Expires': expiresInSeconds.toString(),
      'X-Amz-SignedHeaders': 'host',
    };

    // Canonical URI & Query
    const canonicalUri = `/${this.bucketName}/${key.split('/').map(encodeURIComponent).join('/')}`;
    const canonicalQueryString = Object.keys(queryParams)
      .sort((a, b) => a.localeCompare(b))
      .map(
        (k) =>
          `${encodeURIComponent(k)}=${encodeURIComponent(queryParams[k] || '')}`,
      )
      .join('&');

    const canonicalHeaders = `host:${host}\n`;
    const signedHeaders = 'host';
    const payloadHash = 'UNSIGNED-PAYLOAD';

    const canonicalRequest = [
      'PUT',
      canonicalUri,
      canonicalQueryString,
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
    ].join('\n');

    // Calculate signature keys
    const kDate = crypto
      .createHmac('sha256', `AWS4${this.secretAccessKey}`)
      .update(dateStamp)
      .digest();
    const kRegion = crypto.createHmac('sha256', kDate).update(region).digest();
    const kService = crypto.createHmac('sha256', kRegion).update(service).digest();
    const kSigning = crypto
      .createHmac('sha256', kService)
      .update('aws4_request')
      .digest();
    const signature = crypto
      .createHmac('sha256', kSigning)
      .update(stringToSign)
      .digest('hex');

    return `${endpoint}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
  }

  /**
   * Constructs the public CDN URL for a stored asset
   */
  getPublicUrl(key: string): string {
    if (this.isR2Configured) {
      if (this.publicDomain) {
        const base = stripEdgeChars(this.publicDomain, '/');
        return `${base}/${key}`;
      }
      return `https://${this.bucketName}.${this.accountId}.r2.cloudflarestorage.com/${key}`;
    }
    // Local development fallback endpoint
    return `${this.apiUrl}/api/v1/storage/raw/${encodeURIComponent(key)}`;
  }

  /**
   * Generates a presigned URL or direct upload contract for clients
   */
  async getPresignedUploadUrl(
    userId: string,
    dto: PresignedUploadRequest & { circleId?: string },
    locale: Locale = 'vi',
    requireDirectUpload = false,
  ): Promise<PresignedUploadResponse> {
    const t = locales[locale] || locales.vi;

    if (!dto.fileName || !dto.contentType) {
      throw new BadRequestException(t.storage.invalidFileType);
    }

    const key = this.generateKey(dto.folder, dto.fileName, userId);
    const expiresInSeconds = 3600; // 1 hour
    const publicUrl = this.getPublicUrl(key);

    if (this.isR2Configured && !requireDirectUpload) {
      try {
        const uploadUrl = this.createR2PresignedPutUrl(
          key,
          dto.contentType,
          expiresInSeconds,
        );

        return {
          uploadUrl,
          publicUrl,
          key,
          method: 'PUT',
          headers: {
            'Content-Type': dto.contentType,
          },
          expiresInSeconds,
        };
      } catch (err: any) {
        this.logger.error(`Presigned URL generation failed: ${err.message}`, err.stack);
        throw new InternalServerErrorException(t.storage.presignedUrlError);
      }
    }

    // Local / Dev fallback mode
    return {
      uploadUrl: `${this.apiUrl}/api/v1/storage/upload`,
      publicUrl,
      key,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      expiresInSeconds,
    };
  }

  /**
   * Stores a binary buffer (Direct Upload or Fallback)
   */
  async saveDirectUpload(
    userId: string,
    folder: string,
    fileName: string,
    contentType: string,
    buffer: Buffer,
    customKey?: string,
    locale: Locale = 'vi',
  ): Promise<DirectUploadResponse> {
    const t = locales[locale].storage;
    if (buffer.length === 0) throw new BadRequestException(t.invalidFileType);
    if (buffer.length > maxStorageBytesForContentType(contentType)) throw new BadRequestException(t.fileTooLarge);

    // A client may reuse the key issued to it, while writes to existing objects are rejected.
    const suggestedKey = customKey?.split('/').at(-1);
    const key = customKey && customKey.startsWith(`${folder}/`) &&
      suggestedKey?.startsWith(`${userId.slice(0, 8)}_`) && this.resolveLocalPath(customKey)
      ? customKey
      : this.generateKey(folder, fileName, userId);
    const diskPath = this.resolveLocalPath(key);
    if (!diskPath) throw new BadRequestException(t.invalidFileType);
    const contentTypePath = `${diskPath}.content-type`;

    try {
      // The check and the write are synchronous within a process. Measuring again every minute also counts
      // the files of other processes that share the volume.
      if (this.localUsedBytes === undefined || Date.now() - this.localUsageMeasuredAt > LOCAL_USAGE_TTL_MS) {
        this.localUsedBytes = this.measureLocalBytes(this.localRoot);
        this.localUsageMeasuredAt = Date.now();
      }
      const currentSize = this.localUsedBytes;
      const metadataSize = Buffer.byteLength(contentType);
      if (currentSize + buffer.length + metadataSize > this.localCapacityBytes) {
        throw new HttpException(t.capacityReached, HttpStatus.TOO_MANY_REQUESTS);
      }
      fs.mkdirSync(path.dirname(diskPath), { recursive: true });
      const descriptor = fs.openSync(diskPath, 'wx');
      try {
        fs.writeFileSync(descriptor, buffer);
      } catch (error) {
        fs.rmSync(diskPath, { force: true });
        throw error;
      } finally {
        fs.closeSync(descriptor);
      }
      this.localUsedBytes = currentSize + buffer.length;
      try {
        fs.writeFileSync(contentTypePath, contentType);
        this.localUsedBytes += metadataSize;
      } catch {
        // Reads can infer the format if persisting metadata is unavailable.
        this.logger.warn('Could not persist local media content type.');
      }
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.localUsedBytes = undefined;
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new HttpException(t.uploadFailed, HttpStatus.CONFLICT);
      }
      this.logger.error('Could not persist local media.');
      throw new InternalServerErrorException(t.uploadFailed);
    }

    return {
      publicUrl: `${this.apiUrl}/api/v1/storage/raw/${encodeURIComponent(key)}`,
      key,
      fileName,
      fileSize: buffer.length,
      contentType,
    };
  }

  private resolveLocalPath(key: string): string | null {
    const parts = key.split('/');
    if (parts.length !== 3 || !['moments', 'avatars', 'attachments', 'albums'].includes(parts[0] ?? '') ||
        !/^\d{4}-\d{2}$/.test(parts[1] ?? '') ||
        !/^[a-z0-9_-][a-z0-9._-]{0,150}$/i.test(parts[2] ?? '') ||
        key.endsWith('.content-type')) {
      return null;
    }
    return path.join(this.localRoot, ...parts);
  }

  private measureLocalBytes(directory: string): number {
    if (!fs.existsSync(directory)) return 0;
    return fs.readdirSync(directory, { withFileTypes: true }).reduce((total, entry) => {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) return total + this.measureLocalBytes(file);
      if (entry.isFile()) return total + fs.statSync(file).size;
      return total;
    }, 0);
  }

  /**
   * Opens persistent local media. Older objects may lack a content type record.
   */
  getLocalFile(key: string): { path: string; size: number; contentType: string } | null {
    const diskPath = this.resolveLocalPath(key);
    if (!diskPath) return null;

    try {
      const file = fs.statSync(diskPath, { throwIfNoEntry: false });
      if (!file?.isFile()) return null;

      const metadata = `${diskPath}.content-type`;
      const extensionTypes: Record<string, string> = {
        '.avif': 'image/avif', '.gif': 'image/gif', '.heic': 'image/heic', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm',
        '.mov': 'video/quicktime', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
        '.wav': 'audio/wav', '.pdf': 'application/pdf', '.zip': 'application/zip',
      };
      const storedType = fs.existsSync(metadata) ? fs.readFileSync(metadata, 'utf8') : '';
      const inferredType = extensionTypes[path.extname(key).toLowerCase()] || 'application/octet-stream';
      return { path: diskPath, size: file.size, contentType: storedType || inferredType };
    } catch {
      this.logger.warn('Could not read local media metadata.');
      return null;
    }
  }
}
