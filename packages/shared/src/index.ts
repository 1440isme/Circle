/**
 * CIRCLE — Shared Utilities, Constants & Validators
 */

export const APP_NAME = "CIRCLE";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export function sanitizeText(input: string): string {
  return input.trim();
}

// Validation schemas & types
export * from "./validators/auth.validator";
export * from "./validators/circle.validator";
export * from "./validators/moment.validator";
export * from "./validators/chat.validator";
export * from "./constants/storage";
export * from "./constants/brand";
export * from "./validators/storage.validator";
export * from "./validators/calls.validator";
export * from "./validators/circle-tools.validator";

// Locales & Bilingual Support (vi, en)
export * from "./locales";

// Design Tokens & Theme Colors (SSOT for Web & Mobile)
export * from "./theme/colors";

// Full Comprehensive Emoji Catalog
export * from "./constants/emojis";

// Collaborative Planning Engine & Templates (UC18)
export * from "./planning";

// Geo & Distance Utilities (UC19)
export * from "./utils/text";
export * from "./utils/distance";
export * from "./utils/location-search";
export * from "./utils/chat-preview";
export * from './utils/poll-deadline';
export * from './utils/notifications';
export * from './utils/moment';
export * from './utils/chat-message-actions';
export * from './utils/media-hub';
export * from './utils/words-unsaid';
export * from './utils/calendar-recurrence';
export * from './utils/calendar-rsvp';
export * from './utils/circle-capacity';
export * from './utils/circle-invite';

export * from './utils/moment-api';
export * from './utils/avatar';

// Group call engine shared by Web and Mobile
export * from './calls/quality';
export * from './calls/grid';
export * from './calls/rtc';
export * from './calls/call-mesh';
