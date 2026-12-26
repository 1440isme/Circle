import {
  Controller,
  Post,
  Get,
  Body,
  Headers,
  Header,
  Param,
  Query,
  Req,
  Res,
  NotFoundException,
  BadRequestException,
  ServiceUnavailableException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { StorageService } from './storage.service';
import { ImageKitStorageService, type MomentUploadTiming } from './imagekit-storage.service';
import { CloudinaryVideoService } from './cloudinary-video.service';
import { PresignedUploadDto, DirectUploadDto } from './dto/storage.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { directUploadSchema, locales, maxStorageBytesForContentType, presignedUploadSchema, resolveLocale } from '@circle/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ApiResponse, PresignedUploadResponse, DirectUploadResponse, ResolveStorageMediaBatchResponse, StorageMediaVariant } from '@circle/types';

function parseMediaVariant(value: unknown): StorageMediaVariant | undefined {
  if (value === 'thumb' || value === 'grid' || value === 'full') return value;
  return undefined;
}

@Controller('storage')
export class StorageController {
  constructor(
    private readonly storageService: StorageService,
    private readonly imageKit: ImageKitStorageService,
    private readonly cloudinaryVideo: CloudinaryVideoService,
  ) {}

  /**
   * POST /api/v1/storage/presigned-url (or /presign) — Generate presigned upload URL
   */
  @Post(['presigned-url', 'presign'])
  @HttpCode(HttpStatus.OK)
  async getPresignedUrl(
    @CurrentUser('id') userId: string,
    @Body(new ZodValidationPipe(presignedUploadSchema)) dto: PresignedUploadDto,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<PresignedUploadResponse>> {
    const locale = resolveLocale(undefined, acceptLanguage);
    const useImageKit = this.imageKit.enabled;
    if (useImageKit && (dto.folder === 'attachments' || dto.folder === 'albums')) await this.imageKit.checkMembership(userId, dto.circleId, locale);
    const result = await this.storageService.getPresignedUploadUrl(userId, dto, locale, useImageKit);

    return {
      success: true,
      statusCode: HttpStatus.OK,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * POST /api/v1/storage/upload — Direct upload fallback (base64 payload)
   */
  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  async directUpload(
    @CurrentUser('id') userId: string,
    @Body(new ZodValidationPipe(directUploadSchema)) dto: DirectUploadDto,
    @Headers('accept-language') acceptLanguage?: string,
    @Res({ passthrough: true }) response?: Response,
  ): Promise<ApiResponse<DirectUploadResponse>> {
    const startedAt = performance.now();
    const locale = resolveLocale(undefined, acceptLanguage);
    const t = locales[locale] || locales.vi;

    if (!dto.base64Data) {
      throw new BadRequestException(t.storage.invalidFileType);
    }

    // Strip optional data:mime/type;base64, prefix (including parameters like codecs=vp8,opus)
    const base64Clean = dto.base64Data.includes(';base64,')
      ? dto.base64Data.split(';base64,')[1]!
      : dto.base64Data.replace(/^data:[^;]+;base64,/, '');
    const decodeStartedAt = performance.now();
    const buffer = Buffer.from(base64Clean, 'base64');
    const decodeMs = performance.now() - decodeStartedAt;

    if (buffer.length === 0) {
      throw new BadRequestException(t.storage.invalidFileType);
    }

    const isVideoByName = /\.(mp4|mov|webm|m4v)$/i.test(dto.fileName);
    if (
      buffer.length >
      maxStorageBytesForContentType(isVideoByName ? 'video/mp4' : dto.contentType)
    ) {
      throw new BadRequestException(t.storage.fileTooLarge);
    }

    if (dto.squareMoment && !this.imageKit.enabled) {
      throw new ServiceUnavailableException(t.storage.momentSquareUnavailable);
    }

    const isAudioUpload = dto.contentType.toLowerCase().startsWith('audio/');
    const isVideoUpload =
      !isAudioUpload &&
      (dto.contentType.toLowerCase().startsWith('video/') ||
        /\.(mp4|mov|webm|m4v)$/i.test(dto.fileName));

    const timing: MomentUploadTiming | undefined = dto.folder === 'moments' ? {} : undefined;
    let result: DirectUploadResponse;
    if (isVideoUpload && this.cloudinaryVideo.enabled) {
      const scope = dto.folder === 'attachments' ? dto.circleId : userId;
      if (dto.folder === 'attachments' && dto.circleId) {
        await this.imageKit.assertCircleMember(userId, dto.circleId, locale);
      }
      const preparedVideo = await this.imageKit.prepareVideoForStorage(buffer, dto.fileName, dto.contentType);
      result = await this.cloudinaryVideo.uploadVideo(
        scope || userId,
        dto,
        preparedVideo.buffer,
        preparedVideo.fileName,
        preparedVideo.contentType,
        locale,
      );
    } else {
      result = this.imageKit.enabled
        ? await this.imageKit.upload(userId, dto, buffer, locale, timing)
        : await this.storageService.saveDirectUpload(
          userId,
          dto.folder,
          dto.fileName,
          dto.contentType,
          buffer,
          dto.key,
          locale,
        );
    }

    if (timing && response) {
      const metrics = [`backend;dur=${(performance.now() - startedAt).toFixed(1)}`, `decode;dur=${decodeMs.toFixed(2)}`];
      if (typeof response.locals?.uploadBodyMs === 'number') metrics.push(`requestbody;dur=${response.locals.uploadBodyMs.toFixed(1)}`);
      if (timing.imageKitMs !== undefined) metrics.push(`imagekit;dur=${timing.imageKitMs.toFixed(1)}`);
      if (timing.verificationMs !== undefined) metrics.push(`verification;dur=${timing.verificationMs.toFixed(1)}`);
      if (timing.reused) metrics.push('reused;dur=0');
      response.setHeader('Server-Timing', metrics.join(', '));
    }

    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      message: t.storage.uploadSuccess,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('moment-delivery/:circleId')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  async getMomentDelivery(
    @CurrentUser('id') userId: string,
    @Param('circleId') circleId: string,
    @Body('photoUrl') photoUrl: unknown,
    @Body('variant') bodyVariant?: unknown,
    @Query('variant') queryVariant?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ url: string }>> {
    if (typeof photoUrl !== 'string' || photoUrl.length > 2048) throw new BadRequestException();
    const variant = parseMediaVariant(bodyVariant ?? queryVariant);
    const url = await this.imageKit.resolveMomentMedia(
      userId, circleId, photoUrl, resolveLocale(undefined, acceptLanguage), variant,
    );
    return { success: true, statusCode: HttpStatus.OK, data: { url }, timestamp: new Date().toISOString() };
  }

  @Get('circle-attachments/:circleId/:objectName')
  @Header('Cache-Control', 'private, no-store')
  async getCircleAttachment(
    @CurrentUser('id') userId: string,
    @Param('circleId') circleId: string,
    @Param('objectName') objectName: string,
    @Query('variant') variant?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ url: string }>> {
    const url = await this.imageKit.getDeliveryUrl(
      userId, circleId, objectName, resolveLocale(undefined, acceptLanguage), parseMediaVariant(variant),
    );
    return { success: true, statusCode: HttpStatus.OK, data: { url }, timestamp: new Date().toISOString() };
  }

  @Get('resolve')
  @Header('Cache-Control', 'private, no-store')
  async resolveMedia(
    @CurrentUser('id') userId: string,
    @Query('url') url: string,
    @Query('variant') variant?: string,
    @Query('circleId') circleId?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<{ url: string }>> {
    if (typeof url !== 'string' || !url.trim() || url.length > 2048) {
      throw new BadRequestException('Invalid media URL');
    }
    const resolvedUrl = await this.imageKit.resolveMediaUrl(
      userId,
      url.trim(),
      resolveLocale(undefined, acceptLanguage),
      { circleId: circleId?.trim() || undefined, variant: parseMediaVariant(variant) },
    );
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data: { url: resolvedUrl },
      timestamp: new Date().toISOString(),
    };
  }

  @Post('resolve-batch')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  async resolveMediaBatch(
    @CurrentUser('id') userId: string,
    @Body() body: { urls?: unknown; variant?: unknown; circleId?: unknown },
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ApiResponse<ResolveStorageMediaBatchResponse>> {
    if (!Array.isArray(body?.urls) || body.urls.length > 100) {
      throw new BadRequestException('urls must be an array of at most 100 items');
    }
    const urls = body.urls.filter((u): u is string => typeof u === 'string' && u.length > 0 && u.length <= 2048);
    if (urls.length !== body.urls.length) {
      throw new BadRequestException('Each URL must be a non-empty string up to 2048 characters');
    }
    const circleId = typeof body.circleId === 'string' && body.circleId.trim() ? body.circleId.trim() : undefined;
    const resolved = await this.imageKit.resolveMediaBatch(
      userId,
      urls,
      resolveLocale(undefined, acceptLanguage),
      { circleId, variant: parseMediaVariant(body.variant) },
    );
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data: { resolved },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * GET /api/v1/storage/raw/* — Serve raw media buffer for local fallback mode
   */
  @Public()
  @Get('raw/*key')
  async getRawMedia(@Req() req: Request, @Res() res: Response) {
    const segments = req.params.key;
    const key = Array.isArray(segments) ? segments.join('/') : segments ?? '';
    const file = this.storageService.getLocalFile(key);
    if (!file) throw new NotFoundException('Media file not found');

    const inlineType = /^(?:image\/(?:avif|gif|heic|jpeg|png|webp)|video\/(?:mp4|webm|quicktime)|audio\/(?:aac|m4a|x-m4a|mpeg|mp4|ogg|wav|webm))$/;
    const contentType = file.contentType.split(';')[0]?.trim().toLowerCase() ?? '';
    const inline = inlineType.test(contentType);
    res.setHeader('Content-Type', inline ? contentType : 'application/octet-stream');
    if (!inline) res.setHeader('Content-Disposition', 'attachment');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    let start = 0;
    let end = file.size - 1;
    if (req.headers.range) {
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if (range) {
        if (range[1]) {
          start = Number(range[1]);
          if (range[2]) end = Math.min(Number(range[2]), end);
        } else if (range[2]) {
          start = Math.max(0, file.size - Number(range[2]));
        }
      }
      if (!range || (!range[1] && !range[2]) || start > end || !Number.isSafeInteger(start)) {
        res.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE);
        res.setHeader('Content-Range', `bytes */${file.size}`);
        res.end();
        return;
      }
      res.status(HttpStatus.PARTIAL_CONTENT);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${file.size}`);
    }

    res.setHeader('Content-Length', Math.max(0, end - start + 1));
    if (req.method === 'HEAD' || file.size === 0) {
      res.end();
      return;
    }

    await pipeline(createReadStream(file.path, { start, end }), res);
  }
}
