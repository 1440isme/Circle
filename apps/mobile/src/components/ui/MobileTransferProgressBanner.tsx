import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Text } from './UserTypography';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';

export interface MobileTransferProgressBannerProps {
  mode: 'upload' | 'download';
  /** Normalized progress in 0..1 */
  progress: number;
  /** Optional batch progress e.g. "2/5" */
  batchLabel?: string;
  /** Render in light-on-dark surface (for dark media preview backdrop) */
  overlayDark?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function MobileTransferProgressBanner({
  mode,
  progress,
  batchLabel,
  overlayDark = false,
  style,
}: MobileTransferProgressBannerProps) {
  const { colors } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const percent = Math.round(clamped * 100);

  const labelTemplate = mode === 'upload' ? t.storage.uploading : t.storage.downloading;
  const primaryText = labelTemplate.replace('{percent}', String(percent));
  const titleWithBatch = batchLabel ? `${primaryText} (${batchLabel})` : primaryText;

  const containerBg = overlayDark ? 'rgba(22, 24, 27, 0.92)' : colors.surface;
  const containerBorder = overlayDark ? 'rgba(255, 255, 255, 0.16)' : colors.hairline;
  const textColor = overlayDark ? '#FFFFFF' : colors.text;
  const subtleColor = overlayDark ? 'rgba(255, 255, 255, 0.72)' : colors.subtle;
  const trackBg = overlayDark ? 'rgba(255, 255, 255, 0.18)' : colors.wash;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={[
        styles.card,
        {
          backgroundColor: containerBg,
          borderColor: containerBorder,
        },
        style,
      ]}
    >
      <View style={styles.topRow}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text numberOfLines={1} style={[styles.title, { color: textColor }]}>
          {titleWithBatch}
        </Text>
      </View>

      <View style={[styles.track, { backgroundColor: trackBg }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.max(4, percent)}%`,
              backgroundColor: colors.primary,
            },
          ]}
        />
      </View>

      <Text style={[styles.notice, { color: subtleColor }]}>
        {t.storage.loadingStayNotice}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  notice: {
    fontSize: 11.5,
    fontWeight: '500',
    lineHeight: 16,
  },
});
