import { z } from 'zod';

import { MAX_STORAGE_FILE_BYTES, MAX_STORAGE_FILE_MB, MAX_VIDEO_STORAGE_FILE_BYTES, MAX_VIDEO_STORAGE_FILE_MB } from '../constants/storage';

export const storageFolderSchema = z.enum([
  'moments',
  'avatars',
  'attachments',
  'albums',
]);

const circleIdSchema = z.string().regex(/^[\w-]{1,64}$/).optional();

export const presignedUploadSchema = z.object({
  folder: storageFolderSchema,
  circleId: circleIdSchema,
  fileName: z
    .string()
    .min(1, 'Tên tệp không được để trống / File name cannot be empty')
    .max(255, 'Tên tệp quá dài / File name too long'),
  contentType: z
    .string()
    .min(1, 'Định dạng tệp không được để trống / Content type cannot be empty')
    .max(100),
  fileSize: z
    .number()
    .int()
    .positive('Kích thước tệp phải lớn hơn 0 / File size must be positive')
    .max(MAX_VIDEO_STORAGE_FILE_BYTES, `Kích thước tệp tối đa ${MAX_VIDEO_STORAGE_FILE_MB} MB / Max file size is ${MAX_VIDEO_STORAGE_FILE_MB} MB`)
    .optional(),
}).superRefine((value, ctx) => {
  // Issue #250: the 50 MB ceiling applies to videos only; other files stay at 8 MB.
  if (
    value.fileSize != null &&
    !value.contentType.toLowerCase().startsWith('video/') &&
    value.fileSize > MAX_STORAGE_FILE_BYTES
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['fileSize'],
      message: `Kích thước tệp tối đa ${MAX_STORAGE_FILE_MB} MB / Max file size is ${MAX_STORAGE_FILE_MB} MB`,
    });
  }
});

export type PresignedUploadInput = z.infer<typeof presignedUploadSchema>;

export const directUploadSchema = z.object({
  folder: storageFolderSchema,
  circleId: circleIdSchema,
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(100),
  base64Data: z.string().min(1, 'Dữ liệu tệp không được để trống'),
  key: z.string().max(500).optional(),
  squareMoment: z.literal(true).optional(),
  momentDraftId: z.string().uuid().optional(),
  momentPart: z.enum(["main", "pip"]).optional(),
}).refine((upload) => {
  if (!upload.momentDraftId && !upload.momentPart) return true;
  if (upload.folder !== 'moments' || !upload.momentDraftId || !upload.momentPart) return false;
  if (upload.contentType.startsWith('video/')) {
    return upload.momentPart === 'main' && /\.(mp4|mov|webm)$/i.test(upload.fileName);
  }
  return upload.squareMoment === true;
}, { path: ['momentDraftId'] }).refine((upload) => !upload.squareMoment || upload.folder === 'moments', {
  path: ['squareMoment'],
});

export type DirectUploadInput = z.infer<typeof directUploadSchema>;
