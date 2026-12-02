import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { useThemeStore } from '../../stores/theme.store';

/**
 * MobilePill — the single shared pill component for every mobile tool tab.
 *
 * Mirrors the web `Pill` (apps/web/src/components/ui/Pill.tsx): the canonical
 * form is the media (Albums) tab pill — 36pt tall, fully rounded, surface
 * background, hairline border, bold 12pt label. Planning detail pills and
 * every tab sub-pill must render through this component instead of local
 * StyleSheet copies so the design stays identical across tabs.
 *
 * Renders a TouchableOpacity when `onPress` is provided, otherwise a View.
 * Children are rendered as-is; plain strings are wrapped in the pill's
 * label Text style.
 */

export type MobilePillVariant =
  | 'glass'
  | 'primary'
  | 'tint'
  | 'success'
  | 'warning'
  | 'muted';
export type MobilePillSize = 'md' | 'sm';

interface MobilePillProps {
  children: ViewProps['children'];
  onPress?: () => void;
  variant?: MobilePillVariant;
  size?: MobilePillSize;
  active?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  align?: 'center' | 'between' | 'start';
}

export function MobilePill({
  children,
  onPress,
  variant = 'glass',
  size = 'md',
  active = false,
  disabled = false,
  accessibilityLabel,
  style,
  align = 'center',
}: MobilePillProps) {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';

  const palette = (() => {
    if (active || variant === 'primary') {
      return {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        textColor: '#FFFFFF',
      };
    }
    switch (variant) {
      case 'tint':
        return {
          backgroundColor: isDark ? 'rgba(84, 180, 166, 0.18)' : 'rgba(84, 180, 166, 0.14)',
          borderColor: colors.primary,
          textColor: colors.primary,
        };
      case 'success':
        return {
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          borderColor: 'rgba(16, 185, 129, 0.35)',
          textColor: isDark ? '#34D399' : '#059669',
        };
      case 'warning':
        return {
          backgroundColor: 'rgba(245, 158, 11, 0.15)',
          borderColor: 'rgba(245, 158, 11, 0.35)',
          textColor: isDark ? '#FBBF24' : '#D97706',
        };
      case 'muted':
        return {
          backgroundColor: colors.wash,
          borderColor: colors.hairline,
          textColor: colors.subtle,
        };
      case 'glass':
      default:
        return {
          backgroundColor: colors.surface,
          borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : colors.hairline,
          textColor: colors.text,
        };
    }
  })();

  const containerStyle: StyleProp<ViewStyle> = [
    size === 'md' ? styles.md : styles.sm,
    {
      backgroundColor: palette.backgroundColor,
      borderColor: palette.borderColor,
      justifyContent:
        align === 'between' ? 'space-between' : align === 'start' ? 'flex-start' : 'center',
      opacity: disabled ? 0.5 : 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.25 : 0.06,
      shadowRadius: 4,
      elevation: 2,
    },
    style,
  ];

  const content: ViewProps['children'] =
    typeof children === 'string' ? (
      <Text
        style={{
          fontSize: size === 'md' ? 12.5 : 11.5,
          fontWeight: '700',
          color: palette.textColor,
        }}
      >
        {children}
      </Text>
    ) : (
      children
    );

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel}
        style={containerStyle}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={containerStyle}>{content}</View>;
}

/**
 * MobilePillGroup — segmented-control shell wrapping MobilePillSegment
 * items (tab switchers). Same surface/hairline form as MobilePill.
 */
export function MobilePillGroup({
  children,
  style,
}: {
  children: ViewProps['children'];
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  return (
    <View
      style={[
        styles.group,
        {
          backgroundColor: colors.surface,
          borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : colors.hairline,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** MobilePillSegment — one segment inside a MobilePillGroup. */
export function MobilePillSegment({
  children,
  onPress,
  active = false,
  accessibilityLabel,
}: {
  children: ViewProps['children'];
  onPress: () => void;
  active?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = useThemeStore();
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.segment,
        { backgroundColor: active ? colors.primary : 'transparent' },
      ]}
    >
      {typeof children === 'string' ? (
        <Text
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: active ? '#FFFFFF' : colors.subtle,
          }}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  md: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sm: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
});
