import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  TextInputProps,
  type ViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { Eye, EyeOff } from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { webUserRadius } from '../ui/control-styles';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: ViewProps['children'];
  isPassword?: boolean;
  labelAction?: ViewProps['children'];
  containerStyle?: StyleProp<ViewStyle>;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  icon,
  isPassword = false,
  labelAction,
  containerStyle,
  style,
  placeholder,
  value,
  onFocus,
  onBlur,
  ...props
}) => {
  const { colors } = useThemeStore();
  const t = useLanguageStore((state) => state.t);
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(!isPassword);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: colors.subtle }]}>{label}</Text>
          <>{labelAction}</>
        </View>
      ) : null}

      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: isFocused ? colors.elevated : colors.canvas,
            borderColor: error
              ? colors.coral
              : isFocused
              ? colors.primary
              : colors.hairline,
            borderWidth: 1,
          },
        ]}
      >
        {icon ? <View style={styles.iconContainer}>{icon}</View> : null}

        <View style={styles.inputInner}>
          {isPassword && !value && placeholder ? (
            <Text
              pointerEvents="none"
              style={[styles.placeholderOverlay, { color: colors.subtle }]}
            >
              {placeholder}
            </Text>
          ) : null}

          <TextInput
            placeholder={isPassword ? undefined : placeholder}
            placeholderTextColor={colors.subtle}
            secureTextEntry={isPassword && !showPassword}
            accessibilityLabel={label}
            accessibilityHint={error || props.accessibilityHint}
            onFocus={(event) => {
              setIsFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
            value={value}
            style={[
              styles.input,
              { color: colors.text },
              style,
            ]}
            {...props}
          />
        </View>

        {isPassword && (
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowPassword(!showPassword)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? t.auth.hidePassword : t.auth.showPassword}
          >
            {showPassword ? (
              <EyeOff size={18} color={colors.subtle} />
            ) : (
              <Eye size={18} color={colors.subtle} />
            )}
          </TouchableOpacity>
        )}
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: colors.coral }]}>{error}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  inputWrapper: {
    height: 48,
    borderRadius: webUserRadius.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  iconContainer: {
    marginRight: 10,
  },
  inputInner: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    position: 'relative',
  },
  placeholderOverlay: {
    position: 'absolute',
    left: 0,
    fontSize: 14,
    letterSpacing: 0,
  },
  input: {
    flex: 1,
    fontSize: 14,
    height: '100%',
    letterSpacing: 0,
    padding: 0,
  },
  eyeButton: {
    padding: 6,
  },
  errorText: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
    marginLeft: 4,
  },
});
