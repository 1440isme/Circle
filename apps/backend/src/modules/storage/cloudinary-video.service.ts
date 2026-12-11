import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { Locale, locales } from '@circle/shared';
import { DirectUploadResponse } from '@circle/types';
import { DirectUploadDto } from './dto/storage.dto';

@Injectable()
export class CloudinaryVideoService {
  private readonly logger = new Logger(CloudinaryVideoService.name);
  private readonly cloudName: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;

  constructor(private readonly configService: ConfigService) {
    this.cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME', '').trim();
    this.apiKey = this.configService.get<string>('CLOUDINARY_API_KEY', '').trim();
    this.apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET', '').trim();
  }

  get enabled(): boolean {
    return Boolean(this.cloudName && this.apiKey && this.apiSecret);
  }

  async uploadVideo(
    scope: string,
    dto: DirectUploadDto,
    buffer: Buffer,
    fileName: string,
    contentType: string,
    locale: Locale,
  ): Promise<DirectUploadResponse> {
    if (!this.enabled) {
      throw new ServiceUnavailableException(locales[locale].storage.uploadFailed);
    }

    const folder = `circle/${dto.folder}/${scope}`;
    const publicId = randomUUID();
    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${this.apiSecret}`;
    const signature = createHash('sha256').update(paramsToSign).digest('hex');

    const ext = extname(fileName).toLowerCase() || '.mp4';
    const form = new FormData();
    form.set('file', new Blob([Uint8Array.from(buffer)], { type: contentType }), `${publicId}${ext}`);
    form.set('api_key', this.apiKey);
    form.set('timestamp', String(timestamp));
    form.set('folder', folder);
    form.set('public_id', publicId);
    form.set('signature', signature);
    form.set('signature_algorithm', 'sha256');

    try {
      const response = await fetch(`https://api.cloudinary.com/v1_1/${this.cloudName}/video/upload`, {
        method: 'POST',
        body: form,
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        this.logger.warn(`Cloudinary video upload rejected (HTTP ${response.status}): ${errorText}`);
        throw new Error(`Cloudinary upload failed (${response.status})`);
      }

      const result = await response.json() as {
        secure_url?: unknown;
        public_id?: unknown;
        bytes?: unknown;
      } | null;

      if (typeof result?.secure_url !== 'string' || typeof result?.public_id !== 'string') {
        throw new Error('Unexpected Cloudinary upload response');
      }

      return {
        key: result.public_id,
        publicUrl: result.secure_url,
        fileName,
        contentType,
        fileSize: typeof result.bytes === 'number' ? result.bytes : buffer.length,
      };
    } catch (error) {
      this.logger.error(`Cloudinary video upload failed: ${(error as Error)?.message ?? 'unknown'}`);
      throw new ServiceUnavailableException(locales[locale].storage.uploadFailed);
    }
  }
}
