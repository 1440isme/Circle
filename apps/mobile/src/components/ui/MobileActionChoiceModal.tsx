import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Text } from './UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, AlertTriangle } from 'lucide-react-native';

import { mobileIconButtonStyle, mobileIconHitSlop, mobileControlStyles, webUserRadius } from './control-styles';
import { useLanguageStore } from '../../stores/language.store';
import { useMobileSheetPortal, useRegisterOverlayPortal } from '../../contexts/MobileSheetPortalContext';

export interface MobileActionChoiceOption {
  id: string;
  title: string;
  description: string;
  icon?: any;
  isDefault?: boolean;
  variant?: 'default' | 'danger';
}

export interface MobileActionChoiceModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: any;
  options: MobileActionChoiceOption[];
  defaultSelectedId?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'default' | 'danger';
  warningText?: string | ((selectedId: string) => string | null | undefined);
  errorText?: string | null;
  onConfirm: (selectedId: string) => void | Promise<void>;
  isLoading?: boolean;
  colors: any;
  isDark?: boolean;
  t?: any;
}

export const MobileActionChoiceModal: React.FC<MobileActionChoiceModalProps> = ({
  visible,
  onClose,
  title,
  description,
  icon,
  options,
  defaultSelectedId,
  confirmLabel,
  cancelLabel,
  confirmVariant = 'danger',
  warningText,
  errorText,
  onConfirm,
  isLoading = false,
  colors,
  isDark = false,
  t: translations,
}) => {
  const appTranslations = useLanguageStore((state) => state.t);
  const t = translations ?? appTranslations;
  const insets = useSafeAreaInsets();
  const initialId = defaultSelectedId || options[0]?.id || '';
  const [selectedId, setSelectedId] = useState<string>(initialId);

  useEffect(() => {
    if (!visible) return;
    setSelectedId(initialId);
  }, [visible, initialId]);

  const currentOption = options.find((o) => o.id === selectedId) || options[0];
  const activeWarning =
    typeof warningText === 'function' ? warningText(selectedId) : warningText;

  const handleConfirm = async () => {
    if (isLoading) return;
    await onConfirm(selectedId);
  };

  const isCurrentDanger = currentOption?.variant === 'danger';
  const effectiveConfirmVariant =
    confirmVariant === 'danger' || isCurrentDanger ? 'danger' : 'default';

  const confirmTextColor = effectiveConfirmVariant === 'danger' && !isDark ? colors.elevated : colors.onPrimary;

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
          <View style={[styles.headerRow, { borderBottomColor: colors.hairline }]}>
            <View style={styles.headerTitleWrap}>
              {icon}
              <View style={{ flex: 1 }}>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                  {title}
                </Text>
                {description ? (
                  <Text style={[styles.headerSubtitle, { color: colors.subtle }]}>
                    {description}
                  </Text>
                ) : null}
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

          {/* Body Options */}
          <ScrollView contentContainerStyle={styles.body} style={styles.scrollBody}>
            {options.map((option) => {
              const isSelected = selectedId === option.id;
              const isDanger = option.variant === 'danger';
              return (
                <TouchableOpacity
                  key={option.id}
                  activeOpacity={0.8}
                  disabled={isLoading}
                  onPress={() => setSelectedId(option.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected, disabled: isLoading }}
                  style={[
                    styles.optionRow,
                    {
                      borderColor: isSelected ? (isDanger ? colors.danger : colors.primary) : colors.hairline,
                      backgroundColor: !isSelected ? 'transparent' : isDanger ? `${colors.danger}14` : colors.wash,
                    },
                  ]}
                >
                  <View style={styles.optionHeader}>
                    {/* Radio indicator */}
                    <View
                      style={[
                        styles.radioCircle,
                        {
                          borderColor: isSelected
                            ? isDanger
                              ? colors.danger
                              : colors.primary
                            : colors.subtle,
                        },
                      ]}
                    >
                      {isSelected && (
                        <View
                          style={[
                            styles.radioInnerDot,
                            {
                              backgroundColor: isDanger
                                ? colors.danger
                                : colors.primary,
                            },
                          ]}
                        />
                      )}
                    </View>

                    {option.icon
                      ? React.isValidElement(option.icon)
                        ? option.icon
                        : (() => {
                            const IconComp = option.icon as React.ComponentType<{ size?: number; color?: string }>;
                            return (
                              <IconComp
                                size={16}
                                color={isSelected && isDanger ? colors.danger : colors.text}
                              />
                            );
                          })()
                      : null}
                    <Text
                      style={[
                        styles.optionTitle,
                        {
                          color:
                            isSelected && isDanger
                              ? colors.danger
                              : colors.text,
                        },
                      ]}
                    >
                      {option.title}
                    </Text>

                    {option.isDefault && (
                      <Text style={[styles.badgeText, { color: colors.sage, backgroundColor: colors.wash }]}>
                        {t.common.default}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.optionDesc, { color: colors.subtle }]}>
                    {option.description}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {activeWarning ? (
              <View style={[styles.inlineNotice, { backgroundColor: `${colors.warning}1A`, borderColor: `${colors.warning}33` }]}>
                <AlertTriangle size={15} color={colors.warning} />
                <Text style={[styles.noticeText, { color: colors.text }]}>{activeWarning}</Text>
              </View>
            ) : null}

            {errorText ? (
              <View accessibilityRole="alert" style={[styles.inlineNotice, { backgroundColor: `${colors.danger}1A`, borderColor: `${colors.danger}33` }]}>
                <AlertTriangle size={15} color={colors.danger} />
                <Text style={[styles.noticeText, { color: colors.danger }]}>{errorText}</Text>
              </View>
            ) : null}

            {/* Actions */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={onClose}
                disabled={isLoading}
                style={[
                  mobileControlStyles.actionButton,
                  mobileControlStyles.dialogButton,
                ]}
              >
                <Text style={[styles.cancelBtnText, { color: colors.subtle }]}>
                  {cancelLabel || t.common.cancel}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleConfirm}
                disabled={isLoading}
                style={[
                  mobileControlStyles.actionButton,
                  mobileControlStyles.dialogButton,
                  { backgroundColor: effectiveConfirmVariant === 'danger' ? colors.danger : colors.primary },
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={confirmTextColor} />
                ) : null}
                <Text style={[styles.confirmBtnText, { color: confirmTextColor }]}>
                  {confirmLabel || t.common.confirm}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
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
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingHorizontal: 16,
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
    maxWidth: 448,
    maxHeight: '90%',
    borderRadius: webUserRadius.dialog,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 8,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  scrollBody: { flexGrow: 0, flexShrink: 1 },
  body: {
    padding: 24,
    gap: 12,
  },
  optionRow: {
    padding: 16,
    borderRadius: webUserRadius.surface,
    borderWidth: 1,
    minHeight: 48,
    gap: 5,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radioCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInnerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  optionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
  },
  badgeText: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: webUserRadius.capsule,
    fontSize: 10,
    fontWeight: '700',
  },
  optionDesc: {
    fontSize: 11.5,
    lineHeight: 16,
    paddingLeft: 24,
  },
  inlineNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: webUserRadius.button,
    borderWidth: 1,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  confirmBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
