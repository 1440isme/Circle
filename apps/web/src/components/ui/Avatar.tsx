'use client';

import React, { useEffect, useState } from 'react';
import { getAvatarInitials, normalizeAvatarUrl } from '@circle/shared';
import { getOptimizedMediaUrl } from '../chat/media-url';

interface AvatarProps {
  /** Display name (user) or circle name — used to draw the default initials avatar. */
  name?: string | null;
  /** Uploaded avatar URL. When present it always wins over the default initials. */
  src?: string | null;
  /** Pixel size (width = height). Default 32. */
  size?: number;
  /** 'user' | 'circle' — only affects the shape (circle avatars are rounded squares). */
  variant?: 'user' | 'circle';
  className?: string;
  title?: string;
}

/**
 * Single avatar renderer for Web (SSOT with mobile `Avatar`):
 * uploaded image -> else default initials (UPPERCASE, first+last word) on brand primary.
 * Falls back to initials if the image fails to load.
 */
export const Avatar = React.memo(function Avatar({
  name,
  src,
  size = 32,
  className = '',
  title,
}: AvatarProps) {
  const url = normalizeAvatarUrl(src);
  const optimizedUrl = getOptimizedMediaUrl(url, {
    width: Math.max(96, size * 2),
    quality: 75,
  });
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [optimizedUrl]);

  const showImage = Boolean(optimizedUrl) && failedUrl !== optimizedUrl;
  const fontSize = Math.max(9, Math.round(size * 0.38));

  return (
    <span
      title={title ?? name ?? undefined}
      style={{ width: size, height: size, minWidth: size, fontSize }}
      className={`inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-circle-primary text-circle-charcoal font-bold leading-none ${className}`}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={optimizedUrl as string}
          alt={name ?? ''}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(optimizedUrl)}
        />
      ) : (
        <span aria-hidden="true">{getAvatarInitials(name)}</span>
      )}
    </span>
  );
});
