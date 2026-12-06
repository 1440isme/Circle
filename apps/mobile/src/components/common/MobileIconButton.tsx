import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { useThemeStore } from '../../stores/theme.store';

interface MobileIconButtonProps {
  accessibilityLabel: string;
  icon: (color: string) => ViewProps['children'];
  onPress: () => void;
  disabled?: boolean;
  variant?: 'ghost' | 'secondary' | 'danger';
  style?: StyleProp<ViewStyle>;
}

export function MobileIconButton({
  accessibilityLabel,
  icon,
  onPress,
  disabled = false,
  variant = 'ghost',
  style,
}: MobileIconButtonProps) {
  const { colors } = useThemeStore();
  const isSecondary = variant === 'secondary';
  const iconColor = variant === 'danger' ? colors.danger : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: isSecondary ? colors.surface : 'transparent',
          borderColor: isSecondary ? colors.hairline : 'transparent',
          opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
          transform: [{ scale: pressed && !disabled ? 0.96 : 1 }],
        },
        style,
      ]}
    >
      {icon(iconColor)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
