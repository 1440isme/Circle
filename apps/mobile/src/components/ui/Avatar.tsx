import React, { useEffect, useState } from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { getAvatarInitials, normalizeAvatarUrl } from '@circle/shared';
import { Text } from './UserTypography';
import { useThemeStore } from '../../stores/theme.store';
import { buildImageKitThumbnailUrl } from '../../services/api';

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
  const raw = normalizeAvatarUrl(src);
  const url = raw ? buildImageKitThumbnailUrl(raw, 'avatar') : null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [url]);

  const showImage = Boolean(url) && failedUrl !== url;
  const radius = size / 2;

  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: radius, backgroundColor: colors.primary },
        style,
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri: url as string, cache: 'force-cache' }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <Text
          allowFontScaling={false}
          style={[styles.initials, { color: colors.onPrimary, fontSize: Math.max(9, Math.round(size * 0.38)) }]}
        >
          {getAvatarInitials(name)}
        </Text>
      )}
    </View>
  );
});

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
