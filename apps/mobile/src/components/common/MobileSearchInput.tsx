import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { Input } from './Input';
import { MobileIconButton } from './MobileIconButton';

export function MobileSearchInput({
  value,
  onChangeText,
  label,
  clearLabel,
  placeholder,
  autoFocus,
  style,
}: {
  value: string;
  onChangeText: (value: string) => void;
  label: string;
  clearLabel: string;
  placeholder?: string;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useThemeStore();

  return (
    <View style={[styles.row, style]}>
      <Input
        accessibilityLabel={label}
        autoFocus={autoFocus}
        containerStyle={styles.input}
        icon={<Search size={16} color={colors.subtle} />}
        onChangeText={onChangeText}
        placeholder={placeholder}
        value={value}
      />
      {value ? (
        <MobileIconButton
          accessibilityLabel={clearLabel}
          icon={(color) => <X size={16} color={color} />}
          onPress={() => onChangeText('')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    marginBottom: 0,
    width: undefined,
  },
});
