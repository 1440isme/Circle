import { z } from 'zod';
import { locales, Locale } from '../locales';

/**
 * Creates localized WebRTC Call validation schemas.
 */
export function createCallSchemas(locale: Locale = 'vi') {
  const dict = locales[locale] || locales.vi;
  const v = dict.validation;

  const initiateCallSchema = z.object({
    callType: z.enum(['AUDIO', 'VIDEO']).optional().default('AUDIO'),
  });

  const signalPayloadSchema = z.object({
    callSessionId: z.string().min(1, v.callSessionIdRequired),
    targetUserId: z.string().optional(),
    signal: z.any(),
  });

  return {
    initiateCallSchema,
    signalPayloadSchema,
  };
}

export type InitiateCallSchemaInput = z.infer<
  ReturnType<typeof createCallSchemas>['initiateCallSchema']
>;
export type SignalPayloadSchemaInput = z.infer<
  ReturnType<typeof createCallSchemas>['signalPayloadSchema']
>;
