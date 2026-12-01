import {
  StyleProp,
  StyleSheet,
  TextStyle,
  TouchableOpacity,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { ArrowLeft, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/UserTypography';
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
  style,
}: {
  children: ViewProps['children'];
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  primary?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const isGlass = uiStyle === 'glass';
  const glassTheme = getGlassTheme(resolvedTheme === 'dark', uiStyle);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.iconButton,
        {
          backgroundColor: primary
            ? colors.primary
            : isGlass
            ? glassTheme.colors.glassBg
            : colors.surface,
          borderColor: selected
            ? colors.primary
            : isGlass
            ? glassTheme.colors.glassBorder
            : colors.hairline,
        },
        selected && styles.selectedButton,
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
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const isGlass = uiStyle === 'glass';
  const glassTheme = getGlassTheme(resolvedTheme === 'dark', uiStyle);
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
          <ArrowLeft size={18} color={colors.text} />
        </MobileUtilityIconButton>
      )}
      {onTitlePress ? (
        <TouchableOpacity
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={titleAccessibilityLabel || title}
          onPress={onTitlePress}
          style={[
            styles.titleCapsule,
            {
              backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
              borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
            },
          ]}
        >
          {titleContent}
        </TouchableOpacity>
      ) : (
        <View
          style={[
            styles.titleCapsule,
            {
              backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
              borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
            },
          ]}
        >
          {titleContent}
        </View>
      )}
      {children}
      {onClose && (
        <MobileUtilityIconButton
          accessibilityLabel={t.common.close}
          onPress={onClose}
        >
          <X size={18} color={colors.text} />
        </MobileUtilityIconButton>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  absolute: {
    position: 'absolute',
    left: 14,
    right: 14,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedButton: {
    borderWidth: 1,
  },
  titleCapsule: {
    flex: 1,
    minWidth: 0,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    fontWeight: '700',
  },
});
