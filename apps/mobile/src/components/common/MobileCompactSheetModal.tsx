import React, { useRef } from 'react';
import {
  ActivityIndicator,
  GestureResponderHandlers,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewProps,
} from 'react-native';
import { AlertCircle, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/UserTypography';
import { mobileIconButtonStyle } from '../ui/control-styles';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import {
  MobileUtilitySheetModal,
  useSheetKeyboardAutoScroll,
} from './MobileUtilitySheetModal';

export interface MobileCompactSheetPrimaryAction {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export interface MobileCompactSheetModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  errorMessage?: string | null;
  panHandlers?: GestureResponderHandlers;
  primaryAction?: MobileCompactSheetPrimaryAction;
  secondaryAction?: ViewProps['children'];
  footer?: ViewProps['children'];
  children: ViewProps['children'];
}

export const compactSheetFormStyles = StyleSheet.create({
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
});

/**
 * Shared compact auto-height bottom sheet modal (CreateCircleModal pattern).
 * Renders a clean title + circular close button header without a top handle bar,
 * and scrolls form content smoothly above the software keyboard.
 */
export function MobileCompactSheetModal({
  visible,
  onClose,
  title,
  errorMessage,
  panHandlers,
  primaryAction,
  secondaryAction,
  footer,
  children,
}: MobileCompactSheetModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const { onScroll, keyboardHeight } = useSheetKeyboardAutoScroll(scrollRef);

  return (
    <MobileUtilitySheetModal
      visible={visible}
      onClose={onClose}
      heightPreset="auto"
      hideNavBar
      scrollable={false}
      disableKeyboardAvoiding
    >
      <View
        {...(panHandlers || {})}
        style={[
          styles.sheetContainer,
          {
            backgroundColor: colors.surface,
            paddingBottom: keyboardHeight > 0 ? keyboardHeight + 12 : Math.max(insets.bottom, 20),
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {title}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={mobileIconButtonStyle(colors)}
            accessibilityLabel={t.common.close}
          >
            <X size={18} color={colors.subtle} />
          </TouchableOpacity>
        </View>

        {errorMessage ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: `${colors.danger}15`,
                borderColor: `${colors.danger}35`,
              },
            ]}
          >
            <AlertCircle size={16} color={colors.danger} />
            <Text style={[styles.errorBannerText, { color: colors.danger }]}>
              {errorMessage}
            </Text>
          </View>
        ) : null}

        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          style={styles.scrollBody}
          contentContainerStyle={styles.scrollContent}
        >
          {children}
        </ScrollView>

        {footer ??
          (primaryAction ? (
            <View style={styles.footer}>
              {secondaryAction}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={primaryAction.disabled || primaryAction.loading}
                onPress={primaryAction.onPress}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor:
                      !primaryAction.disabled && !primaryAction.loading
                        ? colors.primary
                        : colors.border,
                  },
                ]}
              >
                {primaryAction.loading ? (
                  <ActivityIndicator color={colors.onPrimary} size="small" />
                ) : (
                  <Text
                    style={[
                      styles.primaryBtnText,
                      {
                        color: !primaryAction.disabled
                          ? colors.onPrimary
                          : colors.subtle,
                      },
                    ]}
                  >
                    {primaryAction.label}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ) : null)}
      </View>
    </MobileUtilitySheetModal>
  );
}

const styles = StyleSheet.create({
  sheetContainer: {
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  scrollBody: {
    flexShrink: 1,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 8,
  },
  footer: {
    gap: 12,
    paddingTop: 16,
  },
  primaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
