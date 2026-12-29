import { z } from 'zod';

export const initiateCallSchema = z.object({
  callType: z.enum(['AUDIO', 'VIDEO']).default('AUDIO'),
});

export type InitiateCallInput = z.infer<typeof initiateCallSchema>;
