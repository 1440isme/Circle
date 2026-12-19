import React from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import { Text } from './UserTypography';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { MOBILE_PALETTE } from '../../constants/theme';
import { useMobileSheetPortal, useRegisterOverlayPortal } from '../../contexts/MobileSheetPortalContext';

export type MobilePopupOptionTone = 'default' | 'danger' | 'warning' | 'primary';

export interface MobilePopupOption {
  id: string;
  title: string;
  description?: string;
  icon?: any;
  rightIcon?: any;
  align?: 'left' | 'right';
  tone?: MobilePopupOptionTone;
  disabled?: boolean;
  onPress: () => void;
}

export interface MobilePopupSelectItem {
  id: string;
  label: string;
  selected?: boolean;
  onPress: () => void;
}

export interface MobileCenterPopupModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerRight?: any;
  options?: MobilePopupOption[];
  selectItems?: MobilePopupSelectItem[];
  children?: any;
  closeLabel?: string;
  hideFooter?: boolean;
  footerRight?: any;
  /** Set true when rendered inside another already-open React Native Modal (avoids iOS nested Modal lock). */
  inModal?: boolean;
  maxWidth?: number;
  cardStyle?: ViewStyle;
}

/**
 * Canonical centered popup dialog for Mobile (modeled after MobileRsvpScopeModal).
 * Supports option cards, custom body children, and safe inline overlay mode inside existing modals.
 */
export const MobileCenterPopupModal: React.FC<MobileCenterPopupModalProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  headerRight,
  options,
  selectItems,
  children,
  closeLabel,
  hideFooter = false,
  footerRight,
  inModal = false,
  maxWidth = 360,
  cardStyle,
}) => {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const { t } = useLanguageStore();

  const getToneColors = (tone: MobilePopupOptionTone = 'default') => {
    switch (tone) {
      case 'danger':
        return {
          bg: isDark ? 'rgba(185, 28, 28, 0.16)' : MOBILE_PALETTE.token_FFF1F2,
          border: isDark ? MOBILE_PALETTE.dangerDark : MOBILE_PALETTE.token_FECDD3,
          title: isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerDark,
        };
      case 'warning':
        return {
          bg: isDark ? 'rgba(217, 119, 6, 0.16)' : MOBILE_PALETTE.token_FFFBEB,
          border: isDark ? MOBILE_PALETTE.warningDark : MOBILE_PALETTE.warningBorder,
          title: isDark ? MOBILE_PALETTE.warningSoft : MOBILE_PALETTE.warningDark,
        };
      case 'primary':
        return {
          bg: isDark ? 'rgba(5, 150, 105, 0.16)' : MOBILE_PALETTE.token_F0FDF4,
          border: isDark ? MOBILE_PALETTE.primaryDark : MOBILE_PALETTE.token_A7F3D0,
          title: colors.primary,
        };
      default:
        return {
          bg: colors.canvas,
          border: colors.hairline,
          title: colors.text,
        };
    }
  };

  const content = visible ? (
    <View
      style={[
        styles.backdrop,
        StyleSheet.absoluteFill,
        { backgroundColor: colors.scrim },
      ]}
    >
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={onClose}
      />
      <View
        accessibilityViewIsModal
        style={[
          styles.card,
          {
            maxWidth,
            backgroundColor: colors.surface,
            borderColor: colors.hairline,
          },
          cardStyle,
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: colors.subtle }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {headerRight}
        </View>

        {options && options.length > 0 ? (
          <View style={styles.optionsList}>
            {options.map((opt) => {
              const toneColors = getToneColors(opt.tone);
              return (
                <TouchableOpacity
                  key={opt.id}
                  disabled={opt.disabled}
                  activeOpacity={0.75}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    opt.onPress();
                  }}
                  style={[
                    styles.optionRow,
                    {
                      backgroundColor: toneColors.bg,
                      borderColor: toneColors.border,
                      opacity: opt.disabled ? 0.55 : 1,
                    },
                  ]}
                >
                  {opt.icon ? (
                    <View style={[styles.iconBadge, { backgroundColor: colors.wash }]}>
                      {opt.icon}
                    </View>
                  ) : null}
                  <View style={styles.optionTextWrap}>
                    <Text
                      style={[
                        styles.optionTitle,
                        { color: toneColors.title },
                        (opt.align === 'right' || (opt.rightIcon && !opt.icon)) && { textAlign: 'right' },
                      ]}
                    >
                      {opt.title}
                    </Text>
                    {opt.description ? (
                      <Text
                        style={[
                          styles.optionDesc,
                          { color: colors.subtle },
                          (opt.align === 'right' || (opt.rightIcon && !opt.icon)) && { textAlign: 'right' },
                        ]}
                      >
                        {opt.description}
                      </Text>
                    ) : null}
                  </View>
                  {opt.rightIcon ? (
                    <View style={[styles.iconBadge, { backgroundColor: colors.wash }]}>
                      {opt.rightIcon}
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}

        {selectItems && selectItems.length > 0 ? (
          <ScrollView style={styles.selectList}>
            {selectItems.map((item, idx) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.65}
                onPress={() => {
                  void Haptics.selectionAsync();
                  item.onPress();
                }}
                style={[
                  styles.selectRow,
                  idx < selectItems.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.hairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.selectRowText,
                    { color: item.selected ? colors.primary : colors.text },
                    item.selected && styles.selectRowTextSelected,
                  ]}
                >
                  {item.label}
                </Text>
                {item.selected ? <Check size={18} color={colors.primary} /> : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {children}

        {!hideFooter ? (
          <View style={[styles.footer, { borderTopColor: colors.hairline }]}>
            <TouchableOpacity
              style={styles.closeBtn}
              activeOpacity={0.7}
              onPress={onClose}
            >
              <Text style={[styles.closeText, { color: colors.subtle }]}>
                {closeLabel || t.common.close}
              </Text>
            </TouchableOpacity>
            {footerRight}
          </View>
        ) : null}
      </View>
    </View>
  ) : null;

  const activePortal = useMobileSheetPortal();
  const shouldPortal = Boolean(visible && !inModal && activePortal?.isInsideModal);
  const portal = useRegisterOverlayPortal(shouldPortal, content, onClose);

  if (!visible) return null;

  if (inModal) {
    return content;
  }

  if (shouldPortal && portal?.isInsideModal) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {content}
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    zIndex: 999,
  },
  card: {
    width: '100%',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  optionsList: {
    gap: 8,
    marginTop: 14,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  optionDesc: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  selectList: {
    maxHeight: 360,
    marginTop: 12,
  },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 2,
  },
  selectRowText: {
    fontSize: 14,
    flex: 1,
    paddingRight: 12,
  },
  selectRowTextSelected: {
    fontWeight: '700',
  },
});
