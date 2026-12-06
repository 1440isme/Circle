import {
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { BlurView } from 'expo-blur';
import type { LucideIcon } from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { getGlassTheme } from '../../constants/glass-theme';

const PILL_NAVIGATION_HEIGHT = 64;

const NativeGlassView = (() => {
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoGlassEffect')) return null;

  const glass = require('expo-glass-effect') as typeof import('expo-glass-effect');
  return glass.isLiquidGlassAvailable() && glass.isGlassEffectAPIAvailable()
    ? glass.GlassView
    : null;
})();

function getPillNavigationBottom(bottomInset: number, bottomOffset: number) {
  return Math.max(bottomInset + bottomOffset, Platform.OS === 'ios' ? 20 : 12);
}

export function getMobilePillNavigationClearance(bottomInset: number, bottomOffset: number) {
  return getPillNavigationBottom(bottomInset, bottomOffset) + PILL_NAVIGATION_HEIGHT;
}

type PillNavigationItem = {
  key: string;
  accessibilityLabel: string;
  Icon: LucideIcon;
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
          !NativeGlassView && {
            borderWidth: StyleSheet.hairlineWidth,
            backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
            borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
          },
          { shadowColor: colors.text },
        ]}
      >
        {NativeGlassView ? (
          <NativeGlassView
            colorScheme={resolvedTheme}
            glassEffectStyle="regular"
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.glassSurface]}
          />
        ) : isGlass ? (
          <BlurView
            intensity={glassTheme.blur.intensity}
            tint={glassTheme.blur.tint}
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View style={styles.itemsRow}>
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
                  active && !primary && {
                    backgroundColor: colors.wash,
                    borderColor: colors.hairline,
                    borderWidth: StyleSheet.hairlineWidth,
                  },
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    width: 228,
    height: PILL_NAVIGATION_HEIGHT,
    borderRadius: 32,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  glassSurface: {
    borderRadius: 32,
  },
  itemsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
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
