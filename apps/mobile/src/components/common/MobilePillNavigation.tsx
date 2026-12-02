import React from 'react';
import {
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useThemeStore } from '../../stores/theme.store';
import { getGlassTheme } from '../../constants/glass-theme';

type PillNavigationItem = {
  key: string;
  accessibilityLabel: string;
  Icon: React.ComponentType<{
    size?: number;
    color?: string;
    strokeWidth?: number;
  }>;
  onPress: () => void;
  active?: boolean;
  primary?: boolean;
};

interface MobilePillNavigationProps {
  items: PillNavigationItem[];
  bottomInset: number;
  bottomOffset?: number;
}

/**
 * MobilePillNavigation — the floating pill dock shared by the app home tab
 * bar and the Moments controls.
 *
 * iOS 26 redesign: when the device supports Liquid Glass (iOS 26+) and the
 * app is in glass UI style, the dock renders through the native
 * `expo-glass-effect` GlassView (real UIVisualEffectView glass, system
 * specular highlights) instead of the old expo-blur imitation. The selected
 * item gets the iOS 26 "lens" capsule — a lighter glass pill behind the
 * icon — and the primary action keeps its brand fill. Older iOS / Android
 * fall back to the blur or solid surface forms with the same geometry, so
 * the design stays consistent everywhere.
 */
export function MobilePillNavigation({
  items,
  bottomInset,
  bottomOffset = 0,
}: MobilePillNavigationProps) {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const glassTheme = getGlassTheme(resolvedTheme === 'dark', uiStyle);
  const isGlass = uiStyle === 'glass';
  const isDark = resolvedTheme === 'dark';
  const useNativeGlass =
    isGlass && Platform.OS === 'ios' && isLiquidGlassAvailable();

  const lensColor = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.055)';
  const lensBorder = isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(0, 0, 0, 0.05)';

  const itemsRow = (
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
              active && {
                backgroundColor: lensColor,
                borderColor: lensBorder,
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
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.position,
        { bottom: Math.max(bottomInset + bottomOffset, Platform.OS === 'ios' ? 20 : 12) },
      ]}
    >
      <View
        style={[
          styles.shadowWrap,
          {
            shadowColor: isDark ? '#000' : colors.text,
          },
        ]}
      >
        {useNativeGlass ? (
          <GlassView
            glassEffectStyle="regular"
            colorScheme={isDark ? 'dark' : 'light'}
            style={styles.pill}
          >
            {itemsRow}
          </GlassView>
        ) : (
          <View
            style={[
              styles.pill,
              {
                backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
                borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
              },
            ]}
          >
            {isGlass && (
              <BlurView
                intensity={glassTheme.blur.intensity}
                tint={glassTheme.blur.tint}
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
              />
            )}
            {itemsRow}
          </View>
        )}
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
  shadowWrap: {
    borderRadius: 32,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
  pill: {
    width: 228,
    height: 64,
    borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    overflow: 'hidden',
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
    width: 52,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
  },
});
