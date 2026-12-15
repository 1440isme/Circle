import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { getAvatarInitials, normalizeAvatarUrl } from '@circle/shared';
import { Text } from './UserTypography';
import { useThemeStore } from '../../stores/theme.store';
import { buildImageKitThumbnailUrl, resolveMobileMediaUrl } from '../../services/api';

interface AvatarProps {
  /** Display name (user) or circle name — used to draw the default initials avatar. */
  name?: string | null;
  /** Uploaded avatar URL. When present it always wins over the default initials. */
  src?: string | null;
  /** Pixel size (width = height). Default 36. */
  size?: number;
  /** 'user' = round, 'circle' = rounded square. */
  variant?: 'user' | 'circle';
  style?: StyleProp<ViewStyle>;
}

/**
 * Single avatar renderer for Mobile (SSOT with web `Avatar`):
 * uploaded image -> else default initials (UPPERCASE, first+last word) on brand primary.
 * Falls back to initials if the image fails to load.
 */
export const Avatar = React.memo(function Avatar({
  name,
  src,
  size = 36,
  style,
}: AvatarProps) {
  const colors = useThemeStore((s) => s.colors);
  const safeSize = typeof size === 'number' && Number.isFinite(size) && size > 0 ? size : 36;
  const safeSrc = typeof src === 'string' ? src : null;
  const safeName = typeof name === 'string' ? name : null;

  const url = useMemo(() => {
    const raw = normalizeAvatarUrl(safeSrc);
    if (!raw) return null;
    // Never mutate already-signed or path-transformed ImageKit URLs (appending tr= invalidates ik-s)
    if (/[?&]ik-s=/.test(raw) || /\/tr:/.test(raw)) {
      return resolveMobileMediaUrl(raw);
    }
    return buildImageKitThumbnailUrl(raw, 'avatar');
  }, [safeSrc]);

  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [url]);

  const imageSource = useMemo(
    () => (url ? { uri: url, cache: 'force-cache' as const } : undefined),
    [url],
  );
  const initials = useMemo(() => getAvatarInitials(safeName), [safeName]);

  const showImage = Boolean(imageSource) && failedUrl !== url;
  const radius = safeSize / 2;

  return (
    <View
      style={[
        styles.base,
        { width: safeSize, height: safeSize, borderRadius: radius, backgroundColor: colors.primary },
        style,
      ]}
    >
      {showImage && imageSource ? (
        <Image
          source={imageSource}
          style={{ width: safeSize, height: safeSize }}
          resizeMode="cover"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <Text
          allowFontScaling={false}
          style={[
            styles.initials,
            { color: colors.onPrimary, fontSize: Math.max(9, Math.round(safeSize * 0.38)) },
          ]}
        >
          {initials}
        </Text>
      )}
    </View>
  );
});
Avatar.displayName = 'Avatar';

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: {
    fontWeight: '700',
    includeFontPadding: false,
  },
});
