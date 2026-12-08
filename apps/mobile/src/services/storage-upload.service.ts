import { maxStorageBytesForContentType } from '@circle/shared';
import { File } from 'expo-file-system';
import { StorageFolder, DirectUploadResponse, PresignedUploadResponse } from '@circle/types';
import { mobileApiRequest, getApiBaseUrl, ApiError, DEFAULT_REQUEST_TIMEOUT_MS } from './api';
import { useLanguageStore } from '../stores/language.store';

export interface MobileUploadOptions {
  folder: StorageFolder;
  circleId?: string;
  uri?: string;
  base64?: string;
  fileName?: string;
  contentType?: string;
  momentDraftId?: string;
  momentPart?: 'main' | 'pip';
  onTiming?: (timing: MomentUploadBreakdown) => void;
}

export interface MomentUploadBreakdown {
  fileBytes: number;
  base64Bytes: number;
  encodeMs: number;
  serializeMs: number;
  requestMs: number;
  backendMs?: number;
  backendReceiveBodyMs?: number;
  backendDecodeMs?: number;
  imageKitMs?: number;
  verificationMs?: number;
  outsideBackendHandlerMs?: number;
  receiptReused: boolean;
}

function resolveMobilePublicUrl(url: string): string {
  if (!url) return url;
  if (url.includes('localhost:4000') || url.includes('127.0.0.1:4000')) {
    const mobileBase = getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
    return url.replace(/http:\/\/(localhost|127\.0\.0\.1):4000/, mobileBase);
  }
  return url;
}

async function requestPresignedUpload(payload: {
  folder: StorageFolder;
  circleId?: string;
  fileName: string;
  contentType: string;
  fileSize?: number;
}): Promise<PresignedUploadResponse | null> {
  const body = JSON.stringify(payload);
  try {
    const res = await mobileApiRequest<PresignedUploadResponse>('/storage/presign', {
      method: 'POST',
      body,
    });
    return res.data ?? null;
  } catch (err) {
    // Fallback to legacy route name `/storage/presigned-url` if `/storage/presign` is not mounted
    if (err instanceof ApiError && (err.statusCode === 404 || err.statusCode === 405)) {
      try {
        const legacyRes = await mobileApiRequest<PresignedUploadResponse>('/storage/presigned-url', {
          method: 'POST',
          body,
        });
        return legacyRes.data ?? null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function tryPresignedDirectUpload(params: {
  folder: StorageFolder;
  circleId?: string;
  sourceUri: string;
  fileName: string;
  contentType: string;
  fileTooLargeMessage: string;
}): Promise<{ publicUrl: string; key: string } | null> {
  const { folder, circleId, sourceUri, fileName, contentType, fileTooLargeMessage } = params;

  // Read binary blob from local URI without base64 bloat
  let blob: Blob;
  try {
    const localRes = await fetch(sourceUri);
    if (!localRes.ok) return null;
    blob = await localRes.blob();
  } catch {
    return null;
  }

  if (blob.size <= 0) return null;
  if (blob.size > maxStorageBytesForContentType(contentType)) {
    throw new Error(fileTooLargeMessage);
  }

  const presign = await requestPresignedUpload({
    folder,
    circleId,
    fileName,
    contentType,
    fileSize: blob.size,
  });

  if (!presign?.uploadUrl || !presign?.publicUrl) {
    return null;
  }

  // If backend returned local fallback POST /storage/upload, let the base64 fallback handle it
  if (presign.method !== 'PUT' || presign.uploadUrl.includes('/storage/upload')) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(DEFAULT_REQUEST_TIMEOUT_MS, 45_000));
  try {
    const uploadRes = await fetch(presign.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        ...(presign.headers ?? {}),
      },
      body: blob,
      signal: controller.signal,
    });
    if (!uploadRes.ok) {
      return null;
    }
    return {
      publicUrl: resolveMobilePublicUrl(presign.publicUrl),
      key: presign.key,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function uploadMobileMedia({
  folder,
  circleId,
  uri,
  base64,
  fileName,
  momentDraftId,
  momentPart,
  onTiming,
  contentType = 'image/jpeg',
}: MobileUploadOptions): Promise<{ publicUrl: string; key: string }> {
  const { storage: t } = useLanguageStore.getState().t;
  const ext = contentType.includes('m4a') || (contentType.startsWith('audio/') && contentType.includes('mp4'))
    ? 'm4a'
    : contentType.includes('aac')
      ? 'aac'
      : contentType.includes('ogg')
        ? 'ogg'
        : contentType.includes('mpeg')
          ? 'mp3'
          : contentType.includes('wav')
            ? 'wav'
            : contentType.includes('mp4')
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

  // Resolve bare absolute paths (e.g., ViewShot or audio recorder) as file:// URIs
  const localFileUri = uri
    ? uri.startsWith('/') && !uri.startsWith('//')
      ? `file://${uri}`
      : uri.startsWith('file://')
        ? uri
        : undefined
    : undefined;

  const squareMoment = folder === 'moments' && contentType.startsWith('image/') ? true : undefined;

  // A3 Mobile: Prefer presigned direct-to-provider upload when we have a file/blob URI
  // and do not require server-side ImageKit moment square-crop processing.
  if (uri && !uri.startsWith('data:') && !squareMoment) {
    const presignedResult = await tryPresignedDirectUpload({
      folder,
      circleId,
      sourceUri: localFileUri ?? uri,
      fileName: resolvedFileName,
      contentType,
      fileTooLargeMessage: t.fileTooLarge,
    });
    if (presignedResult) {
      return presignedResult;
    }
  }

  // Base64 direct upload fallback (for local dev, ImageKit squareMoment, or when presign is unavailable)
  const encodeStartedAt = performance.now();
  let base64Payload = base64;
  if (!base64Payload && uri && uri.startsWith('data:')) {
    base64Payload = uri.includes(';base64,')
      ? uri.split(';base64,')[1]!
      : uri.replace(/^data:[^;]+;base64,/, '');
  }

  if (!base64Payload && uri) {
    try {
      if (localFileUri?.startsWith('file://')) {
        const file = new File(localFileUri);
        if (file.size > maxStorageBytesForContentType(contentType)) throw new Error(t.fileTooLarge);
        base64Payload = await file.base64();
      } else {
        const response = await fetch(uri);
        if (folder === 'moments' && (!response.ok || response.headers.get('content-type')?.includes('json'))) {
          throw new Error(t.invalidFileType);
        }
        const blob = await response.blob();
        if (blob.size > maxStorageBytesForContentType(contentType)) throw new Error(t.fileTooLarge);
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
      }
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
  if (byteLength > maxStorageBytesForContentType(contentType)) throw new Error(t.fileTooLarge);

  const serializeStartedAt = performance.now();
  const body = JSON.stringify({
    folder,
    circleId,
    fileName: resolvedFileName,
    contentType,
    base64Data: encoded,
    momentDraftId,
    momentPart,
    squareMoment,
  });
  const requestStartedAt = performance.now();
  let serverTiming: string | null = null;
  const { data } = await mobileApiRequest<DirectUploadResponse>('/storage/upload', {
    method: 'POST',
    body,
    onResponse: onTiming ? (response) => { serverTiming = response.headers.get('Server-Timing'); } : undefined,
  });
  if (!data?.publicUrl) throw new Error(t.uploadFailed);
  if (onTiming) {
    const requestMs = Math.round(performance.now() - requestStartedAt);
    const timings = new Map((serverTiming ?? '').split(',').flatMap((entry) => {
      const match = /^\s*([a-z]+);dur=(\d+(?:\.\d+)?)\s*$/.exec(entry);
      return match ? [[match[1], Number(match[2])] as const] : [];
    }));
    const backendMs = timings.get('backend');
    onTiming({
      fileBytes: byteLength,
      base64Bytes: encoded.length,
      encodeMs: Math.round(serializeStartedAt - encodeStartedAt),
      serializeMs: Math.round(requestStartedAt - serializeStartedAt),
      requestMs,
      backendMs,
      backendReceiveBodyMs: timings.get('requestbody'),
      backendDecodeMs: timings.get('decode'),
      imageKitMs: timings.get('imagekit'),
      verificationMs: timings.get('verification'),
      outsideBackendHandlerMs: backendMs === undefined ? undefined : Math.max(0, Math.round(requestMs - backendMs)),
      receiptReused: timings.has('reused'),
    });
  }
  return { publicUrl: resolveMobilePublicUrl(data.publicUrl), key: data.key };
}
