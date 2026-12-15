import { z } from 'zod';
import { locales, Locale } from '../locales';
import { MAX_STORAGE_FILE_BYTES, MAX_VIDEO_STORAGE_FILE_BYTES } from '../constants/storage';

export const storageFolderSchema = z.enum([
  'moments',
  'avatars',
  'attachments',
  'albums',
]);

const circleIdSchema = z.string().regex(/^[\w-]{1,64}$/).optional();

/**
 * Creates localized Storage Zod validation schemas based on the active client locale.
 * Strictly guarantees zero hardcoded language strings.
 */
export function createStorageSchemas(locale: Locale = 'vi') {
  const dict = locales[locale] || locales.vi;
  const v = dict.validation;

  const presignedUploadSchema = z.object({
    folder: storageFolderSchema,
    circleId: circleIdSchema,
    fileName: z
      .string()
      .min(1, v.storageFileNameRequired)
      .max(255, v.storageFileNameTooLong),
    contentType: z
      .string()
      .min(1, v.storageContentTypeRequired)
      .max(100),
    fileSize: z
      .number()
      .int()
      .positive(v.storageFileSizePositive)
      .max(MAX_VIDEO_STORAGE_FILE_BYTES, v.storageVideoFileSizeMax)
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
        message: v.storageFileSizeMax,
      });
    }
  });

  const directUploadSchema = z.object({
    folder: storageFolderSchema,
    circleId: circleIdSchema,
    fileName: z.string().min(1, v.storageFileNameRequired).max(255, v.storageFileNameTooLong),
    contentType: z.string().min(1, v.storageContentTypeRequired).max(100),
    base64Data: z.string().min(1, v.storageBase64DataRequired),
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

  return {
    presignedUploadSchema,
    directUploadSchema,
  };
}

// Default export schemas (default to Vietnamese locale for backward compatibility)
const defaultSchemas = createStorageSchemas('vi');

export const presignedUploadSchema = defaultSchemas.presignedUploadSchema;
export const directUploadSchema = defaultSchemas.directUploadSchema;

export type PresignedUploadInput = z.infer<typeof presignedUploadSchema>;
export type DirectUploadInput = z.infer<typeof directUploadSchema>;
