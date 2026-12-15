import { useEffect, useState, type ComponentType } from 'react';
import {
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { BlurView } from 'expo-blur';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';
import {
  NativePillBarView,
  type NativePillBarItem,
} from '../../../modules/expo-native-pill-bar/src';
import { useThemeStore } from '../../stores/theme.store';
import { getGlassTheme } from '../../constants/glass-theme';

const PILL_NAVIGATION_HEIGHT = 64;
const NATIVE_PILL_HEIGHT = 66;
const PILL_WIDTH = 228;
const ROW_PADDING_HORIZONTAL = 8;
const INDICATOR_HEIGHT = 44;
const INDICATOR_INSET = 3;

// Props accepted by expo-glass-effect's GlassView (SDK 58). Declaring the
// component type explicitly keeps JSX usage type-checking even when the
// optional native module's own typings are unavailable.
export interface NativeGlassViewProps {
  colorScheme?: 'auto' | 'light' | 'dark';
  glassEffectStyle?: 'none' | 'clear' | 'regular';
  isInteractive?: boolean;
  pointerEvents?: 'none' | 'auto' | 'box-none' | 'box-only';
  style?: StyleProp<ViewStyle>;
}

export type NativeGlassComponent = ComponentType<NativeGlassViewProps>;

// Pure native Liquid Glass (iOS 26+) when the Expo glass module is present.
// Null everywhere else: Android and older iOS render the same layout with
// flat surfaces and no glass/blur effect.
export const NativeGlassView = (() => {
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoGlassEffect')) return null;

  const glass = require('expo-glass-effect') as typeof import('expo-glass-effect');
  return glass.isLiquidGlassAvailable() && glass.isGlassEffectAPIAvailable()
    ? glass.GlassView
    : null;
})() as NativeGlassComponent | null;

export const isNativeGlassAvailable = NativeGlassView !== null;

function getPillNavigationBottom(bottomInset: number, bottomOffset: number) {
  return Math.max(bottomInset + bottomOffset, Platform.OS === 'ios' ? 20 : 12);
}

export function getMobilePillNavigationClearance(bottomInset: number, bottomOffset: number) {
  return getPillNavigationBottom(bottomInset, bottomOffset) + PILL_NAVIGATION_HEIGHT;
}

type PillNavigationItem = {
  key: string;
  label?: string;
  accessibilityLabel: string;
  Icon: LucideIcon;
  sfSymbol?: string;
  sfSelectedSymbol?: string;
  onPress: () => void;
  active?: boolean;
  primary?: boolean;
};

interface MobilePillNavigationProps {
  items: PillNavigationItem[];
  bottomInset: number;
  bottomOffset?: number;
}

export function MobilePillNavigation({
  items,
  bottomInset,
  bottomOffset = 0,
}: MobilePillNavigationProps) {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const glassTheme = getGlassTheme(resolvedTheme === 'dark', uiStyle);
  const isGlass = uiStyle === 'glass';
  // Local binding so TypeScript narrows the null check at JSX usage sites.
  const GlassView = NativeGlassView;
  const useNativeGlass = GlassView !== null;

  const [rowWidth, setRowWidth] = useState(PILL_WIDTH - ROW_PADDING_HORIZONTAL * 2);
  const slotWidth = items.length > 0 ? rowWidth / items.length : rowWidth;
  const indicatorWidth = Math.max(slotWidth - INDICATOR_INSET * 2, 0);

  // The sliding selection pill follows the active tab (primary action items
  // keep their own solid button and never take the indicator).
  const activeIndex = items.findIndex((item) => item.active && !item.primary);
  const progress = useSharedValue(activeIndex >= 0 ? activeIndex : 0);
  const indicatorOpacity = useSharedValue(activeIndex >= 0 ? 1 : 0);

  useEffect(() => {
    if (activeIndex >= 0) {
      progress.value = withSpring(activeIndex, {
        damping: 28,
        stiffness: 360,
        mass: 0.8,
      });
      indicatorOpacity.value = withTiming(1, { duration: 160 });
    } else {
      indicatorOpacity.value = withTiming(0, { duration: 160 });
    }
  }, [activeIndex, indicatorOpacity, progress]);

  const indicatorAnimatedStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    transform: [
      {
        translateX:
          ROW_PADDING_HORIZONTAL + INDICATOR_INSET + progress.value * slotWidth,
      },
    ],
  }));

  // iOS 26+ native Liquid Glass interactive pill bar (supports finger-drag scrubbing across items).
  const NativePill = NativePillBarView;
  const canUseNativePill =
    NativePill !== null &&
    items.length > 0 &&
    items.every((item) => Boolean(item.sfSymbol) && !item.primary);

  if (canUseNativePill && NativePill) {
    const nativeItems: NativePillBarItem[] = items.map((item) => ({
      key: item.key,
      ...(item.label ? { title: item.label } : {}),
      symbol: item.sfSymbol!,
      selectedSymbol: item.sfSelectedSymbol,
      accessibilityLabel: item.accessibilityLabel,
    }));

    return (
      <View
        pointerEvents="box-none"
        style={[
          styles.position,
          { bottom: 0 },
        ]}
      >
        <NativePill
          items={nativeItems}
          selectedIndex={activeIndex}
          colorScheme={resolvedTheme}
          tintColor={colors.primary}
          onSelect={(event) => {
            const index = event?.nativeEvent?.index;
            if (typeof index === 'number') {
              items[index]?.onPress();
            }
          }}
          style={[styles.nativePill, { height: 49 + bottomInset }]}
        />
      </View>
    );
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.position,
        { bottom: getPillNavigationBottom(bottomInset, bottomOffset) },
      ]}
    >
      <View
        style={[
          styles.pill,
          !useNativeGlass && {
            borderWidth: StyleSheet.hairlineWidth,
            backgroundColor:
              Platform.OS === 'ios' && isGlass
                ? glassTheme.colors.glassBg
                : colors.surface,
            borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
          },
          { shadowColor: colors.text },
        ]}
      >
        {GlassView ? (
          <GlassView
            colorScheme={resolvedTheme}
            glassEffectStyle="regular"
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.glassSurface]}
          />
        ) : Platform.OS === 'ios' && isGlass ? (
          <BlurView
            intensity={glassTheme.blur.intensity}
            tint={glassTheme.blur.tint}
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {/* Sliding selection indicator: a native Liquid Glass capsule on
            iOS 26+, a flat tint capsule with the same motion elsewhere. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            { width: indicatorWidth },
            !useNativeGlass && {
              backgroundColor: colors.wash,
              borderColor: colors.hairline,
              borderWidth: StyleSheet.hairlineWidth,
            },
            indicatorAnimatedStyle,
          ]}
        >
          {GlassView ? (
            <GlassView
              colorScheme={resolvedTheme}
              glassEffectStyle="regular"
              isInteractive
              style={styles.indicatorGlass}
            />
          ) : null}
        </Animated.View>

        <View
          style={styles.itemsRow}
          onLayout={(event) => {
            const width = event.nativeEvent.layout.width;
            if (width > 0) setRowWidth(width);
          }}
        >
          {items.map(({ key, accessibilityLabel, Icon, onPress, active, primary }) => (
            <TouchableOpacity
              key={key}
              onPress={onPress}
              activeOpacity={0.72}
              accessibilityRole={primary ? 'button' : 'tab'}
              accessibilityLabel={accessibilityLabel}
              accessibilityState={primary ? undefined : { selected: Boolean(active) }}
              style={styles.item}
            >
              <View
                style={[
                  styles.iconSurface,
                  primary && { backgroundColor: colors.primary },
                ]}
              >
                <Icon
                  size={21}
                  color={primary ? colors.onPrimary : active ? colors.primary : colors.subtle}
                  strokeWidth={active || primary ? 2.2 : 1.8}
                />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  position: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    width: PILL_WIDTH,
    height: PILL_NAVIGATION_HEIGHT,
    borderRadius: 32,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  nativePill: {
    width: '100%',
    height: NATIVE_PILL_HEIGHT,
  },
  glassSurface: {
    borderRadius: 32,
  },
  indicator: {
    position: 'absolute',
    top: (PILL_NAVIGATION_HEIGHT - INDICATOR_HEIGHT) / 2,
    left: 0,
    height: INDICATOR_HEIGHT,
    borderRadius: INDICATOR_HEIGHT / 2,
    overflow: 'hidden',
  },
  indicatorGlass: {
    flex: 1,
    borderRadius: INDICATOR_HEIGHT / 2,
  },
  itemsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ROW_PADDING_HORIZONTAL,
  },
  item: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSurface: {
    width: 48,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
  },
});
