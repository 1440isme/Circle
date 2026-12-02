import { useState, useCallback } from 'react';
import { MAX_STORAGE_FILE_BYTES } from '@circle/shared';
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
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function useUploadMedia() {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');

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
          const maxDim = folder === 'avatars' ? 512 : 1920;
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

          if (savingsPercent > 0) {
            console.log(
              `[ImageOptimizer] Optimized ${file.size}B ➔ ${optResult.optimizedSize}B (-${savingsPercent}%) [EXIF stripped]`,
            );
          }
        }

        const fileSize = uploadFile.size;
        if (fileSize === 0) throw new Error(t.storage.invalidFileType);
        if (fileSize > MAX_STORAGE_FILE_BYTES) throw new Error(t.storage.fileTooLarge);

        if (folder === 'moments') {
          const { data } = await apiRequest<DirectUploadResponse>('/storage/upload', {
            method: 'POST',
            headers: { 'Accept-Language': locale },
            body: JSON.stringify({
              folder,
              circleId,
              fileName: resolvedFileName,
              contentType,
              base64Data: await readAsDataUrl(uploadFile),
              squareMoment: true,
            }),
          });
          if (!data?.publicUrl) throw new Error(t.storage.uploadFailed);
          setProgress(100);
          onProgress?.(100);
          return { publicUrl: data.publicUrl, key: data.key, savingsPercent };
        }

        const { accessToken } = getStoredTokens();
        // Step 2: Request presigned upload URL from backend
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

        if (!presignedRes.ok) {
          throw new Error(t.storage.presignedUrlError);
        }

        const presignedData: ApiResponse<PresignedUploadResponse> = await presignedRes.json();
        let { uploadUrl, publicUrl, key, method, headers } = presignedData.data;

        // Step 3: Upload file
        if (method === 'PUT') {
          // Direct Cloudflare R2 S3 Upload
          const putRes = await fetch(uploadUrl, {
            method: 'PUT',
            headers: {
              'Content-Type': contentType,
              ...(headers || {}),
            },
            body: uploadFile,
          });

          if (!putRes.ok) {
            throw new Error(t.storage.uploadFailed);
          }
        } else {
          // Direct / Fallback POST Upload via base64
          const base64Data = await readAsDataUrl(uploadFile);

          const directRes = await fetch(uploadUrl, {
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
              base64Data,
              key,
            }),
          });

          const directJson: ApiResponse<DirectUploadResponse> | null = await directRes.json().catch(() => null);
          if (!directRes.ok || !directJson?.data) {
            throw new Error(directJson?.message || t.storage.uploadFailed);
          }


          if (directJson.data.publicUrl) {
            publicUrl = directJson.data.publicUrl;
            key = directJson.data.key;
          }
        }

        setProgress(100);
        onProgress?.(100);
        return { publicUrl, key, savingsPercent };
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
