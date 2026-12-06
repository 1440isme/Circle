import React from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import { Text } from '../ui/UserTypography';
import { useThemeStore } from '../../stores/theme.store';
import { Button } from './Button';
import { MobileIconButton } from './MobileIconButton';

export type MobileNoticeVariant = 'error' | 'success' | 'info';

export function MobileNoticeBanner({
  variant = 'info',
  message,
  actionLabel,
  onAction,
  closeLabel,
  onClose,
  style,
}: {
  variant?: MobileNoticeVariant;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  closeLabel?: string;
  onClose?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useThemeStore();
  const Icon = variant === 'error'
    ? AlertCircle
    : variant === 'success'
      ? CheckCircle2
      : Info;
  const tint = variant === 'error'
    ? colors.danger
    : variant === 'success'
      ? colors.success
      : colors.info;

  return (
    <View
      accessibilityLiveRegion={variant === 'error' ? 'assertive' : 'polite'}
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: tint },
        style,
      ]}
    >
      <Icon size={16} color={tint} />
      <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          onPress={onAction}
          variant="ghost"
          size="sm"
          textStyle={{ color: tint }}
          style={styles.action}
        />
      ) : null}
      {closeLabel && onClose ? (
        <MobileIconButton
          accessibilityLabel={closeLabel}
          icon={(color) => <X size={15} color={color} />}
          onPress={onClose}
          style={styles.close}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
  },
  message: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  close: {
    minWidth: 44,
    minHeight: 44,
  },
  action: {
    minHeight: 44,
    paddingHorizontal: 4,
  },
});
