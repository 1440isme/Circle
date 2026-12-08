export const MAX_STORAGE_FILE_MB = 8;
export const MAX_STORAGE_FILE_BYTES = MAX_STORAGE_FILE_MB * 1_000_000;
export const MAX_VIDEO_STORAGE_FILE_MB = 50;
export const MAX_VIDEO_STORAGE_FILE_BYTES = MAX_VIDEO_STORAGE_FILE_MB * 1_000_000;

/**
 * Issue #250: videos get the 50 MB ceiling; every other file stays at 8 MB.
 * Single source of truth for client and backend size checks.
 */
export function maxStorageBytesForContentType(contentType?: string | null): number {
  return contentType?.toLowerCase().startsWith('video/')
    ? MAX_VIDEO_STORAGE_FILE_BYTES
    : MAX_STORAGE_FILE_BYTES;
}

export const CIRCLE_ATTACHMENT_ROUTE = '/storage/circle-attachments';
export const AS_FILE_FRAGMENT = '#asFile=1';
const circleAttachmentPattern = /^\/api\/v1\/storage\/circle-attachments\/([\w-]{1,64})\/([0-9a-f-]{36}\.[a-z0-9]{1,10})$/;

export function parseCircleAttachment(value?: string | null) {
  const cleanValue = value?.endsWith(AS_FILE_FRAGMENT)
    ? value.slice(0, -AS_FILE_FRAGMENT.length)
    : value;
  const match = cleanValue?.match(circleAttachmentPattern);
  if (!match || match[0] !== cleanValue) return null;
  const [, circleId, objectName] = match;
  if (!circleId || !objectName) return null;
  return { circleId, objectName, apiPath: `${CIRCLE_ATTACHMENT_ROUTE}/${circleId}/${objectName}` };
}
