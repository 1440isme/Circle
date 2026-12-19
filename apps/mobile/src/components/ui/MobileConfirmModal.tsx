import React from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  type ViewProps,
} from 'react-native';
import { Text } from './UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, AlertTriangle, Trash2, Info } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';

import { Button } from '../common/Button';
import { MobileIconButton } from '../common/MobileIconButton';
import { webUserRadius } from './control-styles';
import { useMobileSheetPortal, useRegisterOverlayPortal } from '../../contexts/MobileSheetPortalContext';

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
  const { colors } = useThemeStore();
  const { t } = useLanguageStore();

  const confirmColor = variant === 'danger' ? colors.danger : variant === 'warning' ? colors.warning : colors.primary;
  const Icon = variant === 'danger' ? Trash2 : variant === 'warning' ? AlertTriangle : Info;

  const handleConfirmPress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onConfirm();
  };

  const overlayContent = visible ? (
    <View style={[styles.overlay, StyleSheet.absoluteFill]}>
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
          <MobileIconButton
            onPress={onClose}
            disabled={isLoading}
            accessibilityLabel={t.common.close}
            icon={(color) => <X size={16} color={color} />}
          />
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
          <Button
            variant="ghost"
            size="sm"
            title={cancelLabel || t.common.cancel}
            disabled={isLoading}
            onPress={onClose}
          />
          <Button
            variant={variant}
            size="sm"
            title={confirmLabel || t.common.confirm}
            disabled={confirmDisabled}
            loading={isLoading}
            onPress={handleConfirmPress}
          />
        </View>
      </View>
    </View>
  ) : null;

  const activePortal = useMobileSheetPortal();
  const shouldPortal = Boolean(visible && activePortal?.isInsideModal);
  const portal = useRegisterOverlayPortal(shouldPortal, overlayContent, isLoading ? undefined : onClose);

  if (!visible) return null;
  if (shouldPortal && portal?.isInsideModal) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={isLoading ? undefined : onClose}
    >
      {overlayContent}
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
});
