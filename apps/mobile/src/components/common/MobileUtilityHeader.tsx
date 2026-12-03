import {
  StyleProp,
  StyleSheet,
  TextStyle,
  TouchableOpacity,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { ArrowLeft, Plus, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/UserTypography';
import { mobileIconHitSlop, webUserRadius } from '../ui/control-styles';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { getGlassTheme } from '../../constants/glass-theme';

interface MobileUtilityHeaderProps {
  title: string;
  onBack?: () => void;
  onClose?: () => void;
  onTitlePress?: () => void;
  titleAccessibilityLabel?: string;
  titleAccessory?: ViewProps['children'];
  children?: ViewProps['children'];
  top?: number;
  position?: 'absolute' | 'relative';
  containerStyle?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
}

export function MobileUtilityIconButton({
  children,
  accessibilityLabel,
  onPress,
  disabled,
  selected = false,
  primary = false,
  danger = false,
  pill = false,
  style,
}: {
  children: ViewProps['children'];
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  primary?: boolean;
  danger?: boolean;
  pill?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const isGlass = uiStyle === 'glass';
  const glassTheme = getGlassTheme(resolvedTheme === 'dark', uiStyle);
  const isActive = primary || selected;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      hitSlop={mobileIconHitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.iconButton,
        pill && styles.pillButton,
        danger
          ? {
              backgroundColor: colors.danger,
              borderColor: colors.danger,
              shadowColor: colors.danger,
              shadowOpacity: 0.2,
              elevation: 2,
            }
          : isActive
          ? {
              backgroundColor: colors.primary,
              borderColor: colors.primary,
              shadowColor: colors.primary,
              shadowOpacity: 0.25,
              elevation: 3,
            }
          : {
              backgroundColor: isGlass
                ? glassTheme.colors.glassBg
                : colors.surface,
              borderColor: isGlass
                ? glassTheme.colors.glassBorder
                : colors.hairline,
            },
        style,
      ]}
    >
      {children}
    </TouchableOpacity>
  );
}

export function MobileUtilityHeader({
  title,
  onBack,
  onClose,
  onTitlePress,
  titleAccessibilityLabel,
  titleAccessory,
  children,
  top,
  position = 'absolute',
  containerStyle,
  titleStyle,
}: MobileUtilityHeaderProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const t = useLanguageStore((state) => state.t);
  const headerTop = top ?? Math.max(insets.top + 8, 16);
  const titleContent = (
    <>
      <Text style={[styles.title, { color: colors.text }, titleStyle]} numberOfLines={1}>
        {title}
      </Text>
      {titleAccessory}
    </>
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.header,
        position === 'absolute' && [styles.absolute, { top: headerTop }],
        containerStyle,
      ]}
    >
      {onBack && (
        <MobileUtilityIconButton
          accessibilityLabel={t.common.back}
          onPress={onBack}
        >
          <ArrowLeft size={16} color={colors.text} />
        </MobileUtilityIconButton>
      )}
      {onTitlePress ? (
        <TouchableOpacity
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={titleAccessibilityLabel || title}
          onPress={onTitlePress}
          style={styles.titleContainer}
        >
          {titleContent}
        </TouchableOpacity>
      ) : (
        <View style={styles.titleContainer}>
          {titleContent}
        </View>
      )}
      {children}
      {onClose && (
        <MobileUtilityIconButton
          accessibilityLabel={t.common.close}
          onPress={onClose}
        >
          <X size={16} color={colors.text} />
        </MobileUtilityIconButton>
      )}
    </View>
  );
}

interface MobileUtilityFabProps {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  bottom?: number;
  right?: number;
  disabled?: boolean;
}

export function MobileUtilityFab({
  label,
  onPress,
  accessibilityLabel,
  bottom,
  right = 18,
  disabled,
}: MobileUtilityFabProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled }}
      style={[
        styles.fab,
        {
          backgroundColor: colors.primary,
          shadowColor: colors.primary,
          bottom: bottom ?? Math.max(insets.bottom + 16, 24),
          right,
        },
      ]}
    >
      <Plus size={18} color={colors.onPrimary} />
      <Text style={[styles.fabText, { color: colors.onPrimary }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: {
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  absolute: {
    position: 'absolute',
    left: 14,
    right: 14,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: webUserRadius.capsule,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  pillButton: {
    width: 'auto',
    minWidth: 36,
    paddingHorizontal: 12,
    flexDirection: 'row',
    gap: 5,
  },
  titleContainer: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  title: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: 16,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: webUserRadius.capsule,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    zIndex: 20,
  },
  fabText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
