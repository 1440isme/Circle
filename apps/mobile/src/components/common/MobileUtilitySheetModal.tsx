import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
  ViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/UserTypography';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';

export interface MobileUtilitySheetModalProps {
  visible: boolean;
  title?: string;
  submitLabel?: string;
  onClose: () => void;
  onSubmit?: () => void;
  isSubmitting?: boolean;
  submitDisabled?: boolean;
  heightPreset?: 'full' | 'half' | 'auto';
  hideNavBar?: boolean;
  scrollable?: boolean;
  children: ViewProps['children'];
}

/**
 * Shared bottom-slide sheet modal with independent backdrop fade and sheet slide animations.
 * Keeps the dimmed backdrop fading in place while only the sheet slides up from the bottom.
 */
export function MobileUtilitySheetModal({
  visible,
  title = '',
  submitLabel,
  onClose,
  onSubmit,
  isSubmitting = false,
  submitDisabled = false,
  heightPreset = 'full',
  hideNavBar = false,
  scrollable = true,
  children,
}: MobileUtilitySheetModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const t = useLanguageStore((state) => state.t);

  const { height: screenHeight } = useWindowDimensions();
  const [internalVisible, setInternalVisible] = useState(visible);
  const backdropOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const sheetTranslateY = useRef(
    new Animated.Value(visible ? 0 : screenHeight),
  ).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const sheetDragPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          !isSubmitting &&
          gesture.numberActiveTouches === 1 &&
          gesture.dy > 10 &&
          gesture.dy > Math.abs(gesture.dx) * 1.4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, gesture) => {
          const dy = Math.max(0, gesture.dy);
          sheetTranslateY.setValue(dy);
          const ratio = Math.max(0, Math.min(1, 1 - dy / Math.max(240, screenHeight * 0.45)));
          backdropOpacity.setValue(ratio);
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > 85 || (gesture.dy > 32 && gesture.vy > 0.65)) {
            Keyboard.dismiss();
            onCloseRef.current();
            return;
          }
          Animated.parallel([
            Animated.spring(sheetTranslateY, {
              toValue: 0,
              useNativeDriver: true,
              bounciness: 4,
            }),
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 140,
              useNativeDriver: true,
            }),
          ]).start();
        },
        onPanResponderTerminate: () => {
          Animated.parallel([
            Animated.spring(sheetTranslateY, {
              toValue: 0,
              useNativeDriver: true,
            }),
            Animated.timing(backdropOpacity, {
              toValue: 1,
              duration: 140,
              useNativeDriver: true,
            }),
          ]).start();
        },
      }),
    [backdropOpacity, isSubmitting, screenHeight, sheetTranslateY],
  );

  useEffect(() => {
    if (visible) {
      setInternalVisible(true);
      backdropOpacity.setValue(0);
      sheetTranslateY.setValue(screenHeight);
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else if (internalVisible) {
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: screenHeight,
          duration: 200,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setInternalVisible(false);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!internalVisible) return null;

  const handleClose = () => {
    Keyboard.dismiss();
    onClose();
  };

  const handleSubmit = () => {
    Keyboard.dismiss();
    onSubmit?.();
  };

  const sheetSizeStyle =
    heightPreset === 'full'
      ? { maxHeight: '92%' as const, minHeight: 240 }
      : heightPreset === 'half'
      ? { maxHeight: '66%' as const }
      : { maxHeight: '84%' as const };

  return (
    <Modal
      visible={internalVisible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalRoot}
      >
        <Animated.View
          style={[
            styles.backdrop,
            { opacity: backdropOpacity, backgroundColor: colors.scrim },
          ]}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={handleClose}
            accessibilityLabel={t.common.close}
          />
        </Animated.View>

        <Animated.View
          {...(hideNavBar && !scrollable ? sheetDragPanResponder.panHandlers : {})}
          style={[
            styles.sheetContent,
            sheetSizeStyle,
            {
              backgroundColor: colors.groupedCanvas,
              transform: [{ translateY: sheetTranslateY }],
            },
          ]}
        >
          {!hideNavBar && (
            <View
              {...sheetDragPanResponder.panHandlers}
              style={[
                styles.navBar,
                {
                  backgroundColor: colors.surface,
                  borderBottomColor: colors.hairline,
                },
              ]}
            >
              <TouchableOpacity
                onPress={handleClose}
                disabled={isSubmitting}
                style={styles.navBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={t.common.cancel}
              >
                <Text style={[styles.cancelText, { color: colors.primary }]}>
                  {t.common.cancel}
                </Text>
              </TouchableOpacity>

              <Text style={[styles.navTitle, { color: colors.text }]} numberOfLines={1}>
                {title}
              </Text>

              {onSubmit && submitLabel ? (
                <TouchableOpacity
                  onPress={handleSubmit}
                  disabled={isSubmitting || submitDisabled}
                  style={styles.navBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={submitLabel}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text
                      style={[
                        styles.submitText,
                        {
                          color: colors.primary,
                          opacity: submitDisabled ? 0.5 : 1,
                        },
                      ]}
                    >
                      {submitLabel}
                    </Text>
                  )}
                </TouchableOpacity>
              ) : (
                <View style={styles.navBtn} />
              )}
            </View>
          )}

          {scrollable ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Math.max(insets.bottom + 24, 40) },
              ]}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={heightPreset === 'auto' ? { flexShrink: 1 } : { flex: 1 }}>{children}</View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheetContent: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    overflow: 'hidden',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: {
    paddingVertical: 4,
    paddingHorizontal: 4,
    minWidth: 48,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    flex: 1,
    marginHorizontal: 8,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '400',
  },
  submitText: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'right',
  },
  scrollContent: {
    padding: 16,
  },
});
