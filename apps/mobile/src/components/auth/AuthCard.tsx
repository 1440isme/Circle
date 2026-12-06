import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeStore } from '../../stores/theme.store';
import { webUserRadius } from '../ui/control-styles';

export function AuthCard({ children }: { children: ReactNode }) {
  const colors = useThemeStore((state) => state.colors);

  return (
    <View style={[styles.card, { backgroundColor: colors.sheetBg, borderColor: colors.hairline }]}>
      <>{children}</>
    </View>
  );
}

export const authCardContentStyle = {
  flexGrow: 1,
  justifyContent: 'center',
  padding: 16,
} as const;

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 448,
    alignSelf: 'center',
    padding: 32,
    borderWidth: 1,
    borderRadius: webUserRadius.dialog,
  },
});
