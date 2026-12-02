import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { Text } from '../ui/UserTypography';
import { useThemeStore } from '../../stores/theme.store';

/**
 * MobileEmptyState — the single shared empty placeholder (mobile), mirroring
 * the web EmptyState. iOS 26/27 language: soft surface card with hairline
 * border, icon in a tinted circle, clear title/description hierarchy, one
 * action below (usually the shared Button or MobilePill).
 */
export function MobileEmptyState({
  icon,
  title,
  description,
  children,
  style,
}: {
  // ViewProps['children'] avoids the dual @types/react ReactNode clash that
  // also affects MobilePill/MobileUtilityHeader in this repo.
  icon: ViewProps['children'];
  title: string;
  description?: string;
  children?: ViewProps['children'];
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useThemeStore();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.hairline },
        style,
      ]}
    >
      <View style={[styles.iconCircle, { backgroundColor: colors.wash }]}>
        {icon}
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      {description ? (
        <Text style={[styles.description, { color: colors.subtle }]}>
          {description}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 300,
    marginBottom: 10,
  },
});
