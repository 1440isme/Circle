import { z } from 'zod';
import { locales, Locale } from '../locales';

/**
 * Creates localized Moment Zod validation schemas based on the active client locale.
 * Strictly guarantees zero hardcoded language strings.
 */
export function createMomentSchemas(locale: Locale = 'vi') {
  const dict = locales[locale] || locales.vi;
  const v = dict.validation;

  const createMomentSchema = z.object({
    photoUrl: z
      .string()
      .trim()
      .min(1, v.momentPhotoUrlRequired)
      .refine(
        (val) =>
          val.startsWith('http://') ||
          val.startsWith('https://') ||
          val.startsWith('blob:') ||
          val.startsWith('/'),
        v.momentPhotoUrlInvalid,
      ),
    mediaType: z.enum(['IMAGE', 'VIDEO']).optional().default('IMAGE'),
    caption: z
      .string()
      .trim()
      .max(80, v.momentCaptionMaxLength)
      .optional()
      .or(z.literal('')),
    locationName: z.string().trim().max(120).optional().nullable(),
    address: z.string().trim().max(300).optional().nullable(),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
    clientDraftId: z.string().uuid().optional(),
    circleIds: z
      .array(z.string().trim())
      .min(1, v.momentCirclesRequired),
  });

  const reactMomentSchema = z.object({
    emoji: z
      .string()
      .trim()
      .min(1, v.momentEmojiInvalid)
      .max(16, v.momentEmojiInvalid),
  });

  const replyMomentSchema = z.object({
    message: z
      .string()
      .trim()
      .min(1, v.momentReplyMessageRequired)
      .max(2000, v.momentReplyMessageMaxLength),
    circleId: z
      .string()
      .trim()
      .min(1, v.momentReplyCircleRequired),
  });

  return {
    createMomentSchema,
    reactMomentSchema,
    replyMomentSchema,
  };
}

export type CreateMomentSchemaType = ReturnType<typeof createMomentSchemas>['createMomentSchema'];
export type ReactMomentSchemaType = ReturnType<typeof createMomentSchemas>['reactMomentSchema'];
export type ReplyMomentSchemaType = ReturnType<typeof createMomentSchemas>['replyMomentSchema'];

export type CreateMomentInput = z.input<CreateMomentSchemaType>;
export type CreateMomentOutput = z.output<CreateMomentSchemaType>;
export type ReactMomentInput = z.input<ReactMomentSchemaType>;
export type ReplyMomentInput = z.input<ReplyMomentSchemaType>;
export type ReplyMomentOutput = z.output<ReplyMomentSchemaType>;
