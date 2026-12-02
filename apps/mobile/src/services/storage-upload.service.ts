import { MAX_STORAGE_FILE_BYTES } from '@circle/shared';
import { StorageFolder, DirectUploadResponse } from '@circle/types';
import { mobileApiRequest, getApiBaseUrl } from './api';
import { useLanguageStore } from '../stores/language.store';

export interface MobileUploadOptions {
  folder: StorageFolder;
  circleId?: string;
  uri?: string;
  base64?: string;
  fileName?: string;
  contentType?: string;
}

function resolveMobilePublicUrl(url: string): string {
  if (!url) return url;
  if (url.includes('localhost:4000') || url.includes('127.0.0.1:4000')) {
    const mobileBase = getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
    return url.replace(/http:\/\/(localhost|127\.0\.0\.1):4000/, mobileBase);
  }
  return url;
}

export async function uploadMobileMedia({
  folder,
  circleId,
  uri,
  base64,
  fileName,
  contentType = 'image/jpeg',
}: MobileUploadOptions): Promise<{ publicUrl: string; key: string }> {
  const { storage: t } = useLanguageStore.getState().t;
  const ext = contentType.includes('mp4')
    ? 'mp4'
    : contentType.includes('webm')
      ? 'webm'
      : contentType.includes('gif')
        ? 'gif'
        : contentType.includes('png')
          ? 'png'
          : 'jpg';
  const resolvedFileName =
    fileName || `mobile_${folder}_${Date.now()}.${ext}`;

  // If already an HTTP/HTTPS URL, return directly
  if (uri && (uri.startsWith('http://') || uri.startsWith('https://'))) {
    return { publicUrl: resolveMobilePublicUrl(uri), key: uri };
  }

  // 1. Resolve base64 payload
  let base64Payload = base64;
  if (!base64Payload && uri && uri.startsWith('data:')) {
    base64Payload = uri.includes(';base64,')
      ? uri.split(';base64,')[1]!
      : uri.replace(/^data:[^;]+;base64,/, '');
  }

  // If still no base64 and we have a local file:// uri, convert blob to base64 for reliable transfer
  if (!base64Payload && uri) {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      if (blob.size > MAX_STORAGE_FILE_BYTES) throw new Error(t.fileTooLarge);
      base64Payload = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = (reader.result as string) || '';
          resolve(
            result.includes(';base64,')
              ? result.split(';base64,')[1]!
              : result.replace(/^data:[^;]+;base64,/, ''),
          );
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      if (error instanceof Error && error.message === t.fileTooLarge) throw error;
      throw new Error(t.uploadFailed);
    }
  }

  if (!base64Payload) throw new Error(t.invalidFileType);
  const encoded = base64Payload.replace(/\s/g, '');
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  const byteLength = Math.floor(encoded.length * 3 / 4) - padding;
  if (byteLength <= 0) throw new Error(t.invalidFileType);
  if (byteLength > MAX_STORAGE_FILE_BYTES) throw new Error(t.fileTooLarge);

  const { data } = await mobileApiRequest<DirectUploadResponse>('/storage/upload', {
    method: 'POST',
    body: JSON.stringify({ folder, circleId, fileName: resolvedFileName, contentType, base64Data: encoded, squareMoment: folder === 'moments' ? true : undefined }),
  });
  if (!data?.publicUrl) throw new Error(t.uploadFailed);
  return { publicUrl: resolveMobilePublicUrl(data.publicUrl), key: data.key };
}
