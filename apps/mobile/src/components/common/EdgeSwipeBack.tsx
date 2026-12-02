import React from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import { usePagerLock } from '../../context/PagerLockContext';

/**
 * EdgeSwipeBack — the standard left-edge swipe-to-go-back wrapper (mobile).
 *
 * Replaces the old PanResponder hook (`useEdgeSwipeDismiss`), whose
 * responder negotiation fought with scroll views and the workspace pager.
 * This uses a native gesture recognizer restricted to a 28pt strip on the
 * left edge: it activates only on a clearly rightward, mostly-horizontal
 * drag that starts in the strip, and fires `onBack` on release past 60pt
 * (or a 30pt flick at >= 350pt/s), matching iOS conventions.
 *
 * While the gesture is active it locks the workspace pager (when inside
 * one) so the underlying page does not drag along. The wrapper renders its
 * own GestureHandlerRootView so it also works inside React Native Modals
 * (tool views), whose native hierarchy is separate from the app root.
 */
export function EdgeSwipeBack({
  onBack,
  enabled = true,
  children,
  style,
}: {
  onBack: () => void;
  enabled?: boolean;
  // ViewProps['children'] avoids the dual @types/react ReactNode clash that
  // also affects MobilePill/MobileEmptyState in this repo.
  children: ViewProps['children'];
  style?: StyleProp<ViewStyle>;
}) {
  const { setLocked } = usePagerLock();
  const onBackRef = React.useRef(onBack);
  onBackRef.current = onBack;

  const edgePan = usePanGesture({
    enabled,
    // Activate only when the finger leaves the range to the RIGHT
    // (translationX > 12); leftward movement never activates it.
    activeOffsetX: [-10000, 12],
    // Fail fast on a clear leftward drag or a mostly-vertical drag so
    // scroll views and the pager can take those gestures instead.
    failOffsetX: [-24, 10000],
    failOffsetY: [-16, 16],
    hitSlop: { left: 0, width: 28 },
    onActivate: () => {
      setLocked(true);
    },
    onDeactivate: (event) => {
      if (!enabled) return;
      const { translationX, velocityX } = event;
      if (translationX >= 60 || (translationX >= 30 && velocityX >= 350)) {
        onBackRef.current();
      }
    },
    onFinalize: () => {
      setLocked(false);
    },
  });

  return (
    <GestureHandlerRootView style={styles.root}>
      <GestureDetector gesture={edgePan}>
        <View style={[styles.root, style]}>{children}</View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
