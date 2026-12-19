import { useState, useCallback } from 'react';
import { maxStorageBytesForContentType } from '@circle/shared';
import { apiRequest } from '../lib/api';
import { getStoredTokens } from '../lib/auth-storage';
import { useLanguageStore } from '../stores/language.store';
import { StorageFolder, PresignedUploadResponse, DirectUploadResponse, ApiResponse } from '@circle/types';
import { optimizeImage, ImageOptimizationOptions } from '../lib/image-optimizer';

interface UploadOptions {
  folder: StorageFolder;
  circleId?: string;
  file: File | Blob;
  fileName?: string;
  optimizationOptions?: ImageOptimizationOptions;
  onProgress?: (percent: number) => void;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsDataURL(blob);
  });
}

export function useUploadMedia() {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/api\/v1\/?$/, '');
  let apiUrl = rawApiUrl;
  while (apiUrl.endsWith('/')) apiUrl = apiUrl.slice(0, -1);

  const uploadMedia = useCallback(
    async ({
      folder,
      circleId,
      file,
      fileName,
      optimizationOptions,
      onProgress,
    }: UploadOptions): Promise<{ publicUrl: string; key: string; savingsPercent?: number }> => {
      setIsUploading(true);
      setProgress(0);
      setError(null);

      try {
        let uploadFile: File | Blob = file;
        let contentType = file.type || 'application/octet-stream';
        let resolvedFileName =
          fileName ||
          (file instanceof File
            ? file.name
            : `media_${Date.now()}.${contentType.split('/')[1] || 'bin'}`);
        let savingsPercent = 0;

        // Step 1: Client-side Image Optimization & EXIF Stripping
        if (/^image\/(?:jpeg|png|webp)$/.test(contentType)) {
          const maxDim = 1920;
          const optResult = await optimizeImage(file, {
            maxWidth: maxDim,
            maxHeight: maxDim,
            quality: folder === 'avatars' ? 0.85 : 0.82,
            ...optimizationOptions,
          });

          uploadFile = optResult.blob;
          contentType = optResult.file.type;
          resolvedFileName = optResult.file.name;
          savingsPercent = Math.round(optResult.savingsRatio * 100);
        }

        const fileSize = uploadFile.size;
        if (fileSize === 0) throw new Error(t.storage.invalidFileType);
        if (fileSize > maxStorageBytesForContentType(contentType)) throw new Error(t.storage.fileTooLarge);

        const uploadViaBase64Fallback = async (
          targetUrl?: string,
          presignedKey?: string,
        ): Promise<{ publicUrl: string; key: string; savingsPercent?: number }> => {
          const base64Data = await readAsDataUrl(uploadFile);
          const payload: Record<string, unknown> = {
            folder,
            circleId,
            fileName: resolvedFileName,
            contentType,
            base64Data,
            ...(presignedKey ? { key: presignedKey } : {}),
            ...(folder === 'moments' ? { squareMoment: true } : {}),
          };

          if (targetUrl) {
            const { accessToken } = getStoredTokens();
            const directRes = await fetch(targetUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept-Language': locale,
                Authorization: `Bearer ${accessToken || ''}`,
              },
              body: JSON.stringify(payload),
            });

            const directJson: ApiResponse<DirectUploadResponse> | null = await directRes
              .json()
              .catch(() => null);
            if (!directRes.ok || !directJson?.data?.publicUrl) {
              throw new Error(directJson?.message || t.storage.uploadFailed);
            }
            return {
              publicUrl: directJson.data.publicUrl,
              key: directJson.data.key,
              savingsPercent,
            };
          }

          const { data } = await apiRequest<DirectUploadResponse>('/storage/upload', {
            method: 'POST',
            headers: { 'Accept-Language': locale },
            body: JSON.stringify(payload),
          });
          if (!data?.publicUrl) throw new Error(t.storage.uploadFailed);
          return { publicUrl: data.publicUrl, key: data.key, savingsPercent };
        };

        // Step 2: Primary path — Presigned direct-to-provider upload
        const { accessToken } = getStoredTokens();
        let presignedFallbackUrl: string | undefined;
        let presignedFallbackKey: string | undefined;

        try {
          const presignedRes = await fetch(`${apiUrl}/api/v1/storage/presigned-url`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept-Language': locale,
              Authorization: `Bearer ${accessToken || ''}`,
            },
            body: JSON.stringify({
              folder,
              circleId,
              fileName: resolvedFileName,
              contentType,
              fileSize,
            }),
          });

          if (presignedRes.ok) {
            const presignedData: ApiResponse<PresignedUploadResponse> = await presignedRes.json();
            const { uploadUrl, publicUrl, key, method, headers } = presignedData.data;

            if (method === 'PUT' && uploadUrl) {
              const putOk = await new Promise<boolean>((resolve) => {
                const xhr = new XMLHttpRequest();
                xhr.open('PUT', uploadUrl);
                xhr.setRequestHeader('Content-Type', contentType);
                if (headers) {
                  for (const [k, v] of Object.entries(headers)) {
                    if (k.toLowerCase() !== 'content-type') {
                      xhr.setRequestHeader(k, v);
                    }
                  }
                }
                xhr.upload.onprogress = (evt) => {
                  if (evt.lengthComputable && evt.total > 0) {
                    const pct = Math.min(98, Math.max(15, Math.round(15 + (evt.loaded / evt.total) * 80)));
                    setProgress(pct);
                    onProgress?.(pct);
                  }
                };
                xhr.onload = () => {
                  if (xhr.status >= 200 && xhr.status < 300) {
                    resolve(true);
                  } else {
                    console.warn(
                      `[useUploadMedia] Presigned PUT failed (${xhr.status}), falling back to base64 upload`,
                    );
                    resolve(false);
                  }
                };
                xhr.onerror = () => resolve(false);
                xhr.ontimeout = () => resolve(false);
                xhr.send(uploadFile);
              });

              if (putOk) {
                setProgress(100);
                onProgress?.(100);
                return { publicUrl, key, savingsPercent };
              }
            } else {
              presignedFallbackUrl = uploadUrl;
              presignedFallbackKey = key;
            }
          } else {
            console.warn(
              `[useUploadMedia] Presigned URL request failed (${presignedRes.status}), falling back to base64 upload`,
            );
          }
        } catch (presignErr) {
          console.warn(
            '[useUploadMedia] Presigned upload path failed, falling back to base64 upload:',
            presignErr,
          );
        }

        // Step 3: Fallback path — Base64 POST upload
        const fallbackResult = await uploadViaBase64Fallback(
          presignedFallbackUrl,
          presignedFallbackKey,
        );
        setProgress(100);
        onProgress?.(100);
        return fallbackResult;
      } catch (err: any) {
        const msg = err.message || t.storage.uploadFailed;
        setError(msg);
        throw err;
      } finally {
        setIsUploading(false);
      }
    },
    [apiUrl, locale, t],
  );

  return {
    uploadMedia,
    isUploading,
    progress,
    error,
  };
}
