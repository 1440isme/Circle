import React from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import { useThemeStore } from '../../stores/theme.store';

/**
 * Button — the single shared button for common actions on mobile.
 *
 * Design language: iOS 26/27 — generous continuous corners (16pt radius at
 * full size, capsule at dialog size), bold label, soft shadow on filled
 * variants, brand color in both themes. Previously this component existed
 * but was barely adopted (and its light-mode primary was charcoal instead
 * of the brand color); it is now the standard that dialog button pairs and
 * form CTAs should use instead of hand-rolled TouchableOpacity copies.
 *
 * Variants: primary / secondary / outline / ghost / danger.
 * Sizes: `md` = 48pt form button; `sm` = 38pt capsule for dialog pairs.
 */

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'warning';
  size?: 'md' | 'sm';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon,
  trailingIcon,
}) => {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';

  const palette = (() => {
    switch (variant) {
      case 'primary':
        return { bg: colors.primary, border: colors.primary, text: colors.onPrimary };
      case 'danger':
        return { bg: '#DC2626', border: '#DC2626', text: '#FFFFFF' };
      case 'warning':
        return { bg: colors.warning, border: colors.warning, text: colors.onPrimary };
      case 'secondary':
        return {
          bg: colors.surface,
          border: isDark ? 'rgba(255, 255, 255, 0.12)' : colors.hairline,
          text: colors.text,
        };
      case 'outline':
        return { bg: 'transparent', border: colors.hairline, text: colors.text };
      case 'ghost':
        return { bg: 'transparent', border: 'transparent', text: colors.primary };
    }
  })();

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[
        size === 'md' ? styles.md : styles.sm,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth:
            variant === 'outline' || variant === 'secondary'
              ? StyleSheet.hairlineWidth
              : 0,
          opacity: disabled && !loading ? 0.5 : 1,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity:
            variant === 'primary' || variant === 'danger' || variant === 'warning'
              ? isDark
                ? 0.3
                : 0.12
              : 0,
          shadowRadius: 6,
          elevation:
            variant === 'primary' || variant === 'danger' || variant === 'warning' ? 2 : 0,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} size="small" />
      ) : (
        <>
          {icon}
          <Text
            style={[
              size === 'md' ? styles.textMd : styles.textSm,
              { color: palette.text },
              textStyle,
            ]}
          >
            {title}
          </Text>
          {trailingIcon}
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  md: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sm: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textMd: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  textSm: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
});
