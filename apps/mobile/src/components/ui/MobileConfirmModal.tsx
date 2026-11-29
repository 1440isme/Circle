import React from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  type ViewProps,
} from 'react-native';
import { Text } from './UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, AlertTriangle, Trash2, Info } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';

import { mobileIconButtonStyle, mobileIconHitSlop, mobileControlStyles, webUserRadius } from './control-styles';

export interface MobileConfirmModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  icon?: any;
  isLoading?: boolean;
  confirmDisabled?: boolean;
  children?: React.ReactElement;
}

export const MobileConfirmModal: React.FC<MobileConfirmModalProps> = ({
  visible,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  icon,
  isLoading = false,
  confirmDisabled = false,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const { t } = useLanguageStore();

  if (!visible) return null;

  const handleConfirmPress = async () => {
    if (isLoading || confirmDisabled) return;
    if (variant === 'danger') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    await onConfirm();
  };

  const confirmColor = variant === 'danger' ? colors.danger : variant === 'warning' ? colors.warning : colors.primary;
  const confirmTextColor = variant === 'danger' ? (isDark ? colors.onPrimary : colors.elevated) : colors.onPrimary;
  const Icon = variant === 'danger' ? Trash2 : variant === 'warning' ? AlertTriangle : Info;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={isLoading ? undefined : onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.scrim}
          activeOpacity={1}
          onPress={isLoading ? undefined : onClose}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            {
              backgroundColor: colors.sheetBg,
              borderColor: colors.hairline,
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleWrap}>
              {icon ?? (
                <View style={[styles.iconTile, { backgroundColor: `${confirmColor}1A` }]}>
                  <Icon size={20} color={confirmColor} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                  {title}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              disabled={isLoading}
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
              style={mobileIconButtonStyle(colors)}
              hitSlop={mobileIconHitSlop}
            >
              <X size={16} color={colors.subtle} />
            </TouchableOpacity>
          </View>

          {/* Description */}
          {description ? (
            <View style={styles.body}>
              <Text style={[styles.descriptionText, { color: colors.subtle }]}>
                {description}
              </Text>
            </View>
          ) : null}

          {children as unknown as ViewProps['children']}

          {/* Actions */}
          <View style={styles.footer}>
            <TouchableOpacity
              activeOpacity={0.7}
              disabled={isLoading}
              onPress={onClose}
              accessibilityRole="button"
              style={mobileControlStyles.actionButton}
            >
              <Text style={[styles.cancelBtnText, { color: colors.subtle }]}>
                {cancelLabel || t.common.cancel}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isLoading || confirmDisabled}
              onPress={handleConfirmPress}
              accessibilityRole="button"
              accessibilityState={{ disabled: isLoading || confirmDisabled }}
              style={[
                mobileControlStyles.actionButton,
                { backgroundColor: confirmColor, opacity: isLoading || confirmDisabled ? 0.55 : 1 },
              ]}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={confirmTextColor} />
              ) : (
                <Text style={[styles.confirmBtnText, { color: confirmTextColor }]}>
                  {confirmLabel || t.common.confirm}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.60)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  card: {
    width: '100%',
    maxWidth: 384,
    borderRadius: webUserRadius.dialog,
    borderWidth: 1,
    paddingTop: 24,
    paddingHorizontal: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: webUserRadius.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  body: {
    paddingBottom: 16,
  },
  descriptionText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 8,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  confirmBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
