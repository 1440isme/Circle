import { z } from 'zod';
import { locales, Locale } from '../locales';

/**
 * Creates localized Circle Tools Zod validation schemas based on the active client locale.
 * Strictly guarantees zero hardcoded language strings.
 */
export function createCircleToolsSchemas(locale: Locale = 'vi') {
  const dict = locales[locale] || locales.vi;
  const v = dict.validation;

  // Shared Album (UC14)
  const createAlbumSchema = z.object({
    albumTitle: z
      .string()
      .trim()
      .min(1, v.albumTitleRequired)
      .max(100, v.albumTitleMaxLength),
    description: z
      .string()
      .trim()
      .max(500, v.albumDescMaxLength)
      .optional(),
  });

  const updateAlbumSchema = createAlbumSchema.partial();

  const addPhotosSchema = z.object({
    photos: z
      .array(
        z.object({
          fileUrl: z
            .string()
            .trim()
            .min(1, v.albumPhotoUrlRequired),
          caption: z.string().trim().max(200).optional(),
          width: z.number().int().positive().optional(),
          height: z.number().int().positive().optional(),
        })
      )
      .min(1, v.albumPhotosRequired),
  });

  // Decision Wheel (UC16)
  const createWheelSchema = z.object({
    title: z
      .string()
      .trim()
      .min(1, v.wheelTitleRequired)
      .max(100, v.wheelTitleMaxLength),
    options: z
      .array(
        z.object({
          optionLabel: z
            .string()
            .trim()
            .min(1, v.wheelOptionRequired)
            .max(50, v.wheelOptionMaxLength),
          color: z.string().optional(),
        })
      )
      .min(2, v.wheelOptionsMin)
      .max(24, v.wheelOptionsMax),
  });

  // Anonymous Post / Words Unsaid (UC21)
  const createAnonymousPostSchema = z.object({
    content: z
      .string()
      .trim()
      .min(1, v.anonymousPostContentRequired)
      .max(1000, v.anonymousPostContentMaxLength),
    cardTheme: z.string().optional().default('sunset'),
  });

  // Group Calendar & Reminders (UC17)
  const createCalendarEventSchema = z.object({
    eventType: z.enum(['EVENT', 'REMINDER', 'ANNIVERSARY']).optional().default('EVENT'),
    eventTitle: z
      .string()
      .trim()
      .min(1, v.calendarEventTitleRequired)
      .max(100, v.calendarEventTitleMaxLength),
    description: z.string().trim().max(1000).optional(),
    location: z.string().trim().max(200).optional(),
    startTime: z
      .string()
      .datetime({ message: v.calendarStartTimeInvalid }),
    endTime: z
      .string()
      .datetime({ message: v.calendarEndTimeInvalid })
      .optional()
      .nullable(),
    reminderTime: z
      .string()
      .datetime({ message: v.calendarReminderTimeInvalid })
      .optional()
      .nullable(),
    isAllDay: z.boolean().optional().default(false),
  });

  const updateCalendarEventSchema = createCalendarEventSchema.omit({ eventType: true }).partial();

  return {
    createAlbumSchema,
    updateAlbumSchema,
    addPhotosSchema,
    createWheelSchema,
    createAnonymousPostSchema,
    createCalendarEventSchema,
    updateCalendarEventSchema,
  };
}
