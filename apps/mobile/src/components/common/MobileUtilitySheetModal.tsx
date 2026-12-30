import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  ViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/UserTypography';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import {
  MobileOverlayHost,
  useMobileSheetPortal,
  useRegisterOverlayPortal,
} from '../../contexts/MobileSheetPortalContext';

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
  /** Set true when rendered inside an existing Modal (auto-detected when wrapped in MobileOverlayHost). */
  inModal?: boolean;
  /** Disable KeyboardAvoidingView wrapper for auto-height sheets that handle keyboard scrolling internally. */
  disableKeyboardAvoiding?: boolean;
  children: ViewProps['children'];
}

/**
 * Tracks ScrollView offset and smoothly scrolls the currently focused TextInput
 * into view above the software keyboard inside a fixed-frame bottom sheet.
 */
export function useSheetKeyboardAutoScroll(
  scrollViewRef: React.RefObject<React.ElementRef<typeof ScrollView> | null>,
) {
  const { height: screenHeight } = useWindowDimensions();
  const scrollOffsetRef = useRef(0);
  const keyboardHeightRef = useRef(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const scrollFocusedIntoView = useCallback(
    (kbHeight?: number) => {
      const effectiveKb = kbHeight ?? keyboardHeightRef.current;
      if (effectiveKb <= 0 || !scrollViewRef.current) return;
      const focused = TextInput.State?.currentlyFocusedInput?.() as
        | { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void }
        | null
        | undefined;
      if (!focused?.measureInWindow) return;

      focused.measureInWindow((_x, y, _w, h) => {
        if (!Number.isFinite(y) || !Number.isFinite(h)) return;
        const keyboardTop = screenHeight - effectiveKb - 24;
        if (y + h > keyboardTop) {
          const delta = y + h - keyboardTop;
          scrollViewRef.current?.scrollTo({
            y: Math.max(0, scrollOffsetRef.current + delta),
            animated: true,
          });
        }
      });
    },
    [screenHeight, scrollViewRef],
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      const kbHeight = e.endCoordinates?.height || 0;
      keyboardHeightRef.current = kbHeight;
      setKeyboardHeight(kbHeight);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => scrollFocusedIntoView(kbHeight), 120);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardHeightRef.current = 0;
      setKeyboardHeight(0);
      if (timer) clearTimeout(timer);
    });
    return () => {
      if (timer) clearTimeout(timer);
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollFocusedIntoView]);

  const onScroll = useCallback((e: { nativeEvent: { contentOffset: { y: number } } }) => {
    scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
  }, []);

  return { onScroll, scrollFocusedIntoView, keyboardHeight };
}

/**
 * Shared bottom-slide sheet modal with independent backdrop fade, sheet slide, and drag-to-expand/dismiss.
 * Supports smooth dragging up to near-full screen height (~93% respecting safe area) like the calendar sheet,
 * and portals safely above parent <Modal> boundaries when opened from inside another Modal.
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
  inModal,
  disableKeyboardAvoiding = false,
  children,
}: MobileUtilitySheetModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const t = useLanguageStore((state) => state.t);

  const { height: screenHeight } = useWindowDimensions();
  const fullSheetHeight = Math.round(
    Math.min(screenHeight * 0.93, Math.max(320, screenHeight - Math.max(insets.top + 8, 16))),
  );
  const halfSheetHeight = Math.round(Math.min(screenHeight * 0.66, fullSheetHeight));
  const autoMaxHeight = Math.round(Math.min(screenHeight * 0.86, fullSheetHeight));

  const [internalVisible, setInternalVisible] = useState(visible);
  const [isExpanded, setIsExpanded] = useState(heightPreset === 'full');
  const scrollViewRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const { onScroll: handleSheetScroll, keyboardHeight } = useSheetKeyboardAutoScroll(scrollViewRef);
  const isExpandedRef = useRef(isExpanded);
  isExpandedRef.current = isExpanded;

  const backdropOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const sheetTranslateY = useRef(
    new Animated.Value(visible ? 0 : screenHeight),
  ).current;
  const baseTargetHeight = heightPreset === 'full' ? fullSheetHeight : halfSheetHeight;
  const sheetHeightAnim = useRef(new Animated.Value(baseTargetHeight)).current;
  const measuredHeightRef = useRef(baseTargetHeight);
  const dragStartHeightRef = useRef(baseTargetHeight);
  const isDraggingHeightRef = useRef(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isDraggingHeightRef.current) {
      const target =
        heightPreset === 'full' || isExpanded
          ? fullSheetHeight
          : halfSheetHeight;
      sheetHeightAnim.setValue(target);
      if (heightPreset !== 'auto' || isExpanded) {
        measuredHeightRef.current = target;
      }
    }
  }, [fullSheetHeight, halfSheetHeight, heightPreset, isExpanded, sheetHeightAnim]);

  const sheetDragPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) => {
          if (isSubmitting || gesture.numberActiveTouches !== 1) return false;
          const absDy = Math.abs(gesture.dy);
          const absDx = Math.abs(gesture.dx);
          if (absDy <= 10 || absDy <= absDx * 1.4) return false;
          // Allow dragging down anytime, and dragging up to expand when not already full
          if (gesture.dy > 0) return true;
          return heightPreset !== 'full' && !isExpandedRef.current;
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, gesture) => {
          const canExpandUp = heightPreset !== 'full';
          const compactHeight = heightPreset === 'auto'
            ? Math.min(autoMaxHeight, Math.max(200, measuredHeightRef.current))
            : halfSheetHeight;
          if (!isDraggingHeightRef.current && gesture.dy < 0 && canExpandUp) {
            dragStartHeightRef.current = isExpandedRef.current ? fullSheetHeight : compactHeight;
          }
          if (gesture.dy < 0 && canExpandUp) {
            isDraggingHeightRef.current = true;
            const nextH = Math.min(fullSheetHeight, Math.max(compactHeight, dragStartHeightRef.current - gesture.dy));
            sheetHeightAnim.setValue(nextH);
            sheetTranslateY.setValue(0);
            backdropOpacity.setValue(1);
            return;
          }

          if (gesture.dy > 0 && isExpandedRef.current && canExpandUp) {
            isDraggingHeightRef.current = true;
            const nextH = fullSheetHeight - gesture.dy;
            if (nextH >= compactHeight) {
              sheetHeightAnim.setValue(nextH);
              sheetTranslateY.setValue(0);
              backdropOpacity.setValue(1);
            } else {
              sheetHeightAnim.setValue(compactHeight);
              const overflowDy = compactHeight - nextH;
              sheetTranslateY.setValue(overflowDy);
              const ratio = Math.max(0, Math.min(1, 1 - overflowDy / Math.max(240, screenHeight * 0.45)));
              backdropOpacity.setValue(ratio);
            }
            return;
          }

          const dy = Math.max(0, gesture.dy);
          sheetTranslateY.setValue(dy);
          const ratio = Math.max(0, Math.min(1, 1 - dy / Math.max(240, screenHeight * 0.45)));
          backdropOpacity.setValue(ratio);
        },
        onPanResponderRelease: (_, gesture) => {
          isDraggingHeightRef.current = false;
          const canExpandUp = heightPreset !== 'full';
          const compactHeight = heightPreset === 'auto'
            ? Math.min(autoMaxHeight, Math.max(200, measuredHeightRef.current))
            : halfSheetHeight;

          // Dragged UP from compact state -> expand to near-full height (~93%)
          if (canExpandUp && !isExpandedRef.current && (gesture.dy < -36 || (gesture.dy < -14 && gesture.vy < -0.45))) {
            setIsExpanded(true);
            Animated.parallel([
              Animated.spring(sheetHeightAnim, {
                toValue: fullSheetHeight,
                useNativeDriver: false,
                bounciness: 3,
              }),
              Animated.spring(sheetTranslateY, {
                toValue: 0,
                useNativeDriver: true,
                bounciness: 4,
              }),
            ]).start();
            return;
          }

          // Dragged DOWN while expanded
          if (canExpandUp && isExpandedRef.current) {
            const remainingH = fullSheetHeight - gesture.dy;
            if (remainingH < compactHeight - 75 || (gesture.dy > 140 && gesture.vy > 0.85)) {
              Keyboard.dismiss();
              onCloseRef.current();
              return;
            }
            if (gesture.dy > 55 || (gesture.dy > 20 && gesture.vy > 0.5)) {
              setIsExpanded(false);
              Animated.parallel([
                Animated.spring(sheetHeightAnim, {
                  toValue: compactHeight,
                  useNativeDriver: false,
                  bounciness: 3,
                }),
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
              return;
            }
            Animated.parallel([
              Animated.spring(sheetHeightAnim, {
                toValue: fullSheetHeight,
                useNativeDriver: false,
                bounciness: 3,
              }),
              Animated.spring(sheetTranslateY, {
                toValue: 0,
                useNativeDriver: true,
                bounciness: 4,
              }),
            ]).start();
            return;
          }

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
          isDraggingHeightRef.current = false;
          const targetH = heightPreset === 'full' || isExpandedRef.current ? fullSheetHeight : halfSheetHeight;
          Animated.parallel([
            Animated.spring(sheetHeightAnim, {
              toValue: targetH,
              useNativeDriver: false,
            }),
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
    [autoMaxHeight, backdropOpacity, fullSheetHeight, halfSheetHeight, heightPreset, isSubmitting, screenHeight, sheetHeightAnim, sheetTranslateY],
  );

  useEffect(() => {
    if (visible) {
      const startExpanded = heightPreset === 'full';
      setIsExpanded(startExpanded);
      sheetHeightAnim.setValue(startExpanded ? fullSheetHeight : halfSheetHeight);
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

  const handleClose = useCallback(() => {
    Keyboard.dismiss();
    onCloseRef.current();
  }, []);

  const handleSubmit = () => {
    Keyboard.dismiss();
    onSubmit?.();
  };

  const portal = useMobileSheetPortal();
  const usePortalOverlay = Boolean(portal && (inModal ?? portal.isInsideModal));
  const useInlineOverlay = Boolean(!usePortalOverlay && inModal);

  const sheetSizeStyle =
    heightPreset === 'full'
      ? { height: fullSheetHeight, maxHeight: fullSheetHeight }
      : heightPreset === 'half'
      ? { height: sheetHeightAnim, maxHeight: fullSheetHeight }
      : isExpanded
      ? { height: sheetHeightAnim, maxHeight: fullSheetHeight }
      : { maxHeight: autoMaxHeight };

  const useAutoKeyboardAvoiding = heightPreset === 'auto' && !isExpanded && !disableKeyboardAvoiding;
  const sheetTree = internalVisible ? (
    useAutoKeyboardAvoiding ? (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.modalRoot, (usePortalOverlay || useInlineOverlay) && styles.inlineOverlayRoot]}
        pointerEvents="box-none"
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
            {
              backgroundColor: colors.groupedCanvas,
              transform: [{ translateY: sheetTranslateY }],
            },
          ]}
        >
          <Animated.View
            onLayout={(e) => {
              if (!isDraggingHeightRef.current && !isExpandedRef.current && heightPreset === 'auto') {
                measuredHeightRef.current = e.nativeEvent.layout.height;
              }
            }}
            style={[{ width: '100%' }, sheetSizeStyle]}
          >
            <View style={{ flexShrink: 1 }}>{children}</View>
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    ) : (
      <View
        style={[styles.modalRoot, (usePortalOverlay || useInlineOverlay) && styles.inlineOverlayRoot]}
        pointerEvents="box-none"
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
          {
            backgroundColor: colors.groupedCanvas,
            transform: [{ translateY: sheetTranslateY }],
          },
        ]}
      >
        <Animated.View
          onLayout={(e) => {
            if (!isDraggingHeightRef.current && !isExpandedRef.current && heightPreset === 'auto') {
              measuredHeightRef.current = e.nativeEvent.layout.height;
            }
          }}
          style={[{ width: '100%' }, sheetSizeStyle]}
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
              ref={scrollViewRef}
              onScroll={handleSheetScroll}
              scrollEventThrottle={16}
              style={heightPreset === 'full' || isExpanded ? { flex: 1 } : { flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Math.max(insets.bottom + 24, 40) + keyboardHeight },
              ]}
            >
              {children}
            </ScrollView>
          ) : (
            <View
              style={heightPreset === 'auto' && !isExpanded ? { flexShrink: 1 } : { flex: 1 }}
            >
              {children}
            </View>
          )}
        </Animated.View>
      </Animated.View>
    </View>
    )
  ) : null;

  useRegisterOverlayPortal(usePortalOverlay && internalVisible, sheetTree, handleClose);

  if (!internalVisible) return null;
  if (usePortalOverlay) return null;
  if (useInlineOverlay) return sheetTree;

  return (
    <Modal
      visible={internalVisible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <MobileOverlayHost isModal>{sheetTree}</MobileOverlayHost>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  inlineOverlayRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    elevation: 999,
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
