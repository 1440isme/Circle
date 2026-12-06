import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
  type ViewProps,
} from 'react-native';
import { useThemeStore } from '../../stores/theme.store';
import { mobileIconHitSlop, webUserRadius } from '../ui/control-styles';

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
  const palettes = {
    surface: [colors.glass, colors.hairline, colors.text],
    primary: [colors.primary, colors.primary, colors.onPrimary],
    muted: [colors.elevated, colors.hairline, colors.subtle],
    success: [colors.wash, colors.hairline, colors.success],
    warning: [colors.surface, colors.warning, colors.text],
    danger: [colors.glass, colors.danger, colors.danger],
  };
  const [backgroundColor, borderColor, color] = palettes[active ? 'primary' : variant];
  const pillStyle = [
    styles.pill,
    size === 'sm' ? styles.small : styles.medium,
    segment && styles.segment,
    {
      backgroundColor: segment && !active ? 'transparent' : backgroundColor,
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

export function MobilePillGroup({
  children,
  style,
}: {
  children: ViewProps['children'];
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useThemeStore((state) => state.colors);
  return (
    <View
      style={[
        styles.group,
        { backgroundColor: colors.glass, borderColor: colors.hairline },
        style,
      ]}
    >
      {children}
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
