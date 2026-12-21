export interface MediaTransformOptions {
  width: number;
  height?: number;
  quality?: number;
}

/**
 * Appends CDN resize/quality transform parameters for ImageKit and Cloudinary URLs.
 * Signed ImageKit URLs (`ik-s`) are returned untouched to preserve HMAC signature validity.
 */
export function getOptimizedMediaUrl(
  url: string | null | undefined,
  options: MediaTransformOptions,
): string | null {
  if (!url) return null;
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }

  try {
    const parsed = new URL(url);
    const width = Math.max(16, Math.round(options.width));
    const quality = Math.min(100, Math.max(30, Math.round(options.quality ?? 75)));

    if (parsed.hostname === 'ik.imagekit.io') {
      // Do not mutate signed private URLs or already-transformed URLs
      if (
        parsed.searchParams.has('ik-s') ||
        parsed.searchParams.has('ik-t') ||
        parsed.searchParams.has('tr') ||
        parsed.pathname.includes('/tr:')
      ) {
        return url;
      }
      const parts = [`w-${width}`];
      if (options.height) {
        parts.push(`h-${Math.max(16, Math.round(options.height))}`);
      }
      parts.push(`q-${quality}`);
      parsed.searchParams.set('tr', parts.join(','));
      return parsed.toString();
    }

    if (parsed.hostname === 'res.cloudinary.com' && parsed.pathname.includes('/image/upload/')) {
      const marker = '/image/upload/';
      const idx = parsed.pathname.indexOf(marker);
      const after = parsed.pathname.slice(idx + marker.length);
      if (!after.startsWith('w_') && !after.startsWith('c_') && !after.startsWith('f_')) {
        const parts = [`w_${width}`];
        if (options.height) {
          parts.push(`h_${Math.max(16, Math.round(options.height))}`);
        }
        parts.push(`q_${quality}`, 'f_auto');
        parsed.pathname =
          parsed.pathname.slice(0, idx + marker.length) + parts.join(',') + '/' + after;
        return parsed.toString();
      }
    }

    return url;
  } catch {
    return url;
  }
}
