import React from 'react';
import { StyleSheet, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import { Text } from '../ui/UserTypography';
import { useThemeStore } from '../../stores/theme.store';

/**
 * MobileNoticeBanner — the single shared notice (mobile), mirroring the web
 * NoticeBanner. Two forms:
 * - default (in-flow): rounded-16 banner for persistent messages at the top
 *   of a view.
 * - `floating`: the pill form that floats under a floating header (the form
 *   the chat notice converged on), positioned by the caller via `style`.
 */

export type MobileNoticeVariant = 'error' | 'success' | 'info';

export function MobileNoticeBanner({
  variant = 'info',
  message,
  onClose,
  floating = false,
  style,
}: {
  variant?: MobileNoticeVariant;
  message: string;
  onClose?: () => void;
  floating?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';

  const palette =
    variant === 'error'
      ? {
          bg: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
          border: colors.danger,
          text: colors.danger,
          Icon: AlertCircle,
        }
      : variant === 'success'
        ? {
            bg: isDark ? 'rgba(84, 180, 166, 0.2)' : '#E6F4F1',
            border: colors.sage,
            text: colors.text,
            Icon: CheckCircle2,
          }
        : {
            bg: isDark ? 'rgba(84, 180, 166, 0.2)' : '#E6F4F1',
            border: colors.sage,
            text: colors.text,
            Icon: Info,
          };
  const Icon = palette.Icon;

  return (
    <View
      style={[
        floating ? styles.floating : styles.inFlow,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      <Icon size={15} color={variant === 'error' ? colors.danger : colors.sage} />
      <Text
        numberOfLines={floating ? 2 : undefined}
        style={{ flex: 1, fontSize: 12.5, fontWeight: '600', color: palette.text }}
      >
        {message}
      </Text>
      {onClose && (
        <TouchableOpacity
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={onClose}
          accessibilityLabel="Dismiss"
        >
          <X size={14} color={colors.subtle} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inFlow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  floating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },
});
