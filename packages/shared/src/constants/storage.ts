export const MAX_STORAGE_FILE_MB = 8;
export const MAX_STORAGE_FILE_BYTES = MAX_STORAGE_FILE_MB * 1_000_000;

export const CIRCLE_ATTACHMENT_ROUTE = '/storage/circle-attachments';
const circleAttachmentPattern = /^\/api\/v1\/storage\/circle-attachments\/([\w-]{1,64})\/([0-9a-f-]{36}\.[a-z0-9]{1,10})$/;

export function parseCircleAttachment(value?: string | null) {
  const match = value?.match(circleAttachmentPattern);
  if (!match || match[0] !== value) return null;
  const [, circleId, objectName] = match;
  if (!circleId || !objectName) return null;
  return { circleId, objectName, apiPath: `${CIRCLE_ATTACHMENT_ROUTE}/${circleId}/${objectName}` };
}
