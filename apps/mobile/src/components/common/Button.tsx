import React from 'react';
import {
  Pressable,
  ActivityIndicator,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
  type ViewProps,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import { useThemeStore } from '../../stores/theme.store';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'warning';
  size?: 'sm' | 'md';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: ViewProps['children'];
  trailingIcon?: ViewProps['children'];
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
  const palette = {
    primary: {
      background: isDark ? colors.primary : colors.charcoal,
      border: 'transparent',
      text: isDark ? colors.onPrimary : colors.elevated,
    },
    secondary: { background: colors.wash, border: 'transparent', text: colors.sage },
    outline: { background: 'transparent', border: colors.hairline, text: colors.sage },
    ghost: { background: 'transparent', border: 'transparent', text: colors.sage },
    danger: { background: colors.danger, border: colors.danger, text: isDark ? colors.onPrimary : colors.elevated },
    warning: { background: colors.warning, border: colors.warning, text: isDark ? colors.onPrimary : colors.elevated },
  }[variant];
  const isDisabled = disabled && !loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' ? styles.small : styles.medium,
        {
          backgroundColor: isDisabled ? colors.border : palette.background,
          borderColor: palette.border,
          borderWidth: variant === 'outline'
            ? StyleSheet.hairlineWidth
            : 0,
          opacity: pressed && !disabled && !loading ? 0.88 : 1,
          transform: [{ scale: pressed && !disabled && !loading ? 0.98 : 1 }],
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
              size === 'sm' ? styles.textSmall : styles.text,
              { color: isDisabled ? colors.subtle : palette.text },
              textStyle,
            ]}
          >
            {title}
          </Text>
          {trailingIcon}
        </>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  medium: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 16,
  },
  small: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  text: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  textSmall: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
});
