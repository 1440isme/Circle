import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
  type ViewProps,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useThemeStore } from '../../stores/theme.store';
import { mobileIconHitSlop, webUserRadius } from '../ui/control-styles';
import { NativeGlassView } from './MobilePillNavigation';

// Set by MobilePillGroup: segments inside a group let the group's sliding
// indicator provide the selected surface instead of their own fill.
// `glass` switches the selected label to the plain label color (native
// Liquid Glass look); without glass the indicator is a solid primary
// capsule and the label uses onPrimary, matching the previous design.
const PillGroupSlidingContext = createContext<{ glass: boolean } | null>(null);

interface MobilePillProps {
  children: ViewProps['children'];
  onPress?: () => void;
  variant?: 'surface' | 'primary' | 'success' | 'warning' | 'muted' | 'danger';
  size?: 'md' | 'sm';
  active?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  segment?: boolean;
}

export function MobilePill({
  children,
  onPress,
  variant = 'surface',
  size = 'md',
  active,
  disabled,
  accessibilityLabel,
  style,
  segment = false,
}: MobilePillProps) {
  const colors = useThemeStore((state) => state.colors);
  const slidingGroup = useContext(PillGroupSlidingContext);
  const inSlidingGroup = segment && slidingGroup !== null;
  const palettes = {
    surface: [colors.glass, colors.hairline, colors.text],
    primary: [colors.primary, colors.primary, colors.onPrimary],
    muted: [colors.elevated, colors.hairline, colors.subtle],
    success: [colors.wash, colors.hairline, colors.success],
    warning: [colors.surface, colors.warning, colors.text],
    danger: [colors.glass, colors.danger, colors.danger],
  };
  const [paletteBackground, paletteBorder, paletteColor] = palettes[active ? 'primary' : variant];
  const backgroundColor = inSlidingGroup ? 'transparent' : paletteBackground;
  const borderColor = inSlidingGroup ? 'transparent' : paletteBorder;
  const color = inSlidingGroup
    ? active
      ? slidingGroup.glass
        ? colors.text
        : colors.onPrimary
      : colors.subtle
    : paletteColor;
  const pillStyle = [
    styles.pill,
    size === 'sm' ? styles.small : styles.medium,
    segment && styles.segment,
    {
      backgroundColor: segment && !active && !inSlidingGroup ? 'transparent' : backgroundColor,
      borderColor,
      opacity: disabled ? 0.5 : 1,
    },
    style,
  ];
  const content = (Array.isArray(children) ? children : [children]).map((child, index) =>
    typeof child === 'string' || typeof child === 'number' ? (
      <Text key={index} numberOfLines={1} style={[styles.label, size === 'sm' && styles.smallLabel, { color }]}>
        {child}
      </Text>
    ) : child,
  );

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled, selected: active }}
        hitSlop={mobileIconHitSlop}
        style={pillStyle}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={pillStyle}>{content}</View>;
}

interface SegmentLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function MobilePillGroup({
  children,
  style,
}: {
  children: ViewProps['children'];
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useThemeStore((state) => state.colors);
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  // Local binding so TypeScript narrows the null check at JSX usage sites
  // (narrowing does not apply to imported bindings directly).
  const GlassView = NativeGlassView;
  const useNativeGlass = GlassView !== null;

  // Children.toArray is typed by the app's React types, while View children
  // use react-native's bundled React types — the two ReactNode universes
  // differ (bigint/Promise members), so keep the array in the View universe
  // for the JSX rendering below to type-check.
  const childArray = React.Children.toArray(children) as unknown as ViewProps['children'][];
  const activeIndex = childArray.findIndex(
    (child) => React.isValidElement(child) && (child.props as { active?: boolean }).active,
  );
  const [layouts, setLayouts] = useState<Record<number, SegmentLayout>>({});
  const activeLayout = activeIndex >= 0 ? layouts[activeIndex] : undefined;

  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);
  const indicatorOpacity = useSharedValue(0);

  useEffect(() => {
    if (activeLayout) {
      const spring = { damping: 28, stiffness: 360, mass: 0.8 };
      indicatorX.value = withSpring(activeLayout.x, spring);
      indicatorWidth.value = withSpring(activeLayout.width, spring);
      indicatorOpacity.value = withTiming(1, { duration: 160 });
    } else {
      indicatorOpacity.value = withTiming(0, { duration: 160 });
    }
  }, [activeLayout, indicatorOpacity, indicatorWidth, indicatorX]);

  const indicatorAnimatedStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    width: indicatorWidth.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  return (
    <View
      style={[
        styles.group,
        {
          backgroundColor: useNativeGlass ? 'transparent' : colors.glass,
          borderColor: colors.hairline,
        },
        style,
      ]}
    >
      {useNativeGlass ? (
        <GlassView
          colorScheme={resolvedTheme}
          glassEffectStyle="regular"
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.groupGlass]}
        />
      ) : null}

      {/* Sliding selection indicator behind the active segment: a native
          Liquid Glass capsule on iOS 26+, a solid primary capsule with the
          same spring motion on Android and older iOS. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.segmentIndicator,
          {
            top: activeLayout?.y ?? 4,
            height: activeLayout?.height ?? 32,
          },
          !useNativeGlass && { backgroundColor: colors.primary },
          indicatorAnimatedStyle,
        ]}
      >
        {useNativeGlass ? (
          <GlassView
            colorScheme={resolvedTheme}
            glassEffectStyle="regular"
            isInteractive
            style={styles.segmentIndicatorGlass}
          />
        ) : null}
      </Animated.View>

      <PillGroupSlidingContext.Provider value={{ glass: useNativeGlass }}>
        {childArray.map((child, index) => (
          <View
            key={(child as { key?: string }).key ?? index}
            onLayout={(event) => {
              const { x, y, width, height } = event.nativeEvent.layout;
              setLayouts((previous) => {
                const existing = previous[index];
                if (
                  existing &&
                  existing.x === x &&
                  existing.y === y &&
                  existing.width === width &&
                  existing.height === height
                ) {
                  return previous;
                }
                return { ...previous, [index]: { x, y, width, height } };
              });
            }}
          >
            {child}
          </View>
        ))}
      </PillGroupSlidingContext.Provider>
    </View>
  );
}

export function MobilePillSegment(props: Pick<
  MobilePillProps,
  'children' | 'onPress' | 'active' | 'accessibilityLabel' | 'style'
>) {
  return <MobilePill {...props} active={props.active ?? false} segment />;
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: webUserRadius.capsule,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  medium: {
    minHeight: 36,
    paddingHorizontal: 12,
    gap: 6,
  },
  small: {
    minHeight: 28,
    paddingHorizontal: 10,
    gap: 4,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: webUserRadius.capsule,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
  groupGlass: {
    borderRadius: webUserRadius.capsule,
  },
  segmentIndicator: {
    position: 'absolute',
    left: 0,
    borderRadius: webUserRadius.capsule,
    overflow: 'hidden',
  },
  segmentIndicatorGlass: {
    flex: 1,
    borderRadius: webUserRadius.capsule,
  },
  segment: {
    minHeight: 32,
    borderWidth: 0,
  },
  label: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  smallLabel: {
    fontSize: 11,
  },
});
