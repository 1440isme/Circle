import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useThemeStore } from '../../stores/theme.store';

export function MobileLoadingIndicator({
  label,
  size = 'small',
  style,
}: {
  label: string;
  size?: 'small' | 'large';
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useThemeStore();

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={[styles.container, style]}
    >
      <ActivityIndicator size={size} color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
});
