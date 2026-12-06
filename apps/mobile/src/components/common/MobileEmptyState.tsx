import React from 'react';
import {
  StyleSheet,
  View,
  type ViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import { useThemeStore } from '../../stores/theme.store';

export function MobileEmptyState({
  icon,
  title,
  description,
  children,
  style,
}: {
  icon?: ViewProps['children'];
  title: string;
  description?: string;
  children?: ViewProps['children'];
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useThemeStore();

  return (
    <View style={[styles.container, style]}>
      {icon ? (
        <View>{icon}</View>
      ) : null}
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
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  description: {
    maxWidth: 300,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
});
