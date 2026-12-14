import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { MOBILE_PALETTE } from '../../constants/theme';

export interface MobileInlineComposerBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  multiline?: boolean;
  scrollEnabled?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  textAlignVertical?: TextInputProps['textAlignVertical'];
  selection?: TextInputProps['selection'];
  onSelectionChange?: TextInputProps['onSelectionChange'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
  editable?: boolean;
  leftAccessory?: any;
  rightInsideAccessory?: any;
  onActionPress: () => void;
  actionIcon: any;
  actionButtonStyle?: StyleProp<ViewStyle>;
  actionDisabled?: boolean;
  isSubmitting?: boolean;
  spinnerColor?: string;
  actionAccessibilityLabel?: string;
  isGlass?: boolean;
  isDark?: boolean;
  colors: {
    surface: string;
    hairline: string;
    text: string;
    subtle: string;
  };
  errorText?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Shared Apple-style floating capsule input bar + standalone circular action button.
 * Used by both Mobile Chat composer and Mobile Planning inline cell editor.
 */
export const MobileInlineComposerBar: React.FC<MobileInlineComposerBarProps> = ({
  value,
  onChangeText,
  placeholder,
  autoFocus = false,
  multiline = true,
  scrollEnabled = true,
  keyboardType = 'default',
  textAlignVertical,
  selection,
  onSelectionChange,
  onSubmitEditing,
  editable = true,
  leftAccessory,
  rightInsideAccessory,
  onActionPress,
  actionIcon,
  actionButtonStyle,
  actionDisabled = false,
  isSubmitting = false,
  spinnerColor = MOBILE_PALETTE.white,
  actionAccessibilityLabel,
  isGlass = true,
  isDark = false,
  colors,
  errorText,
  containerStyle,
}) => {
  const capsuleBg = isGlass
    ? isDark
      ? 'rgba(24,24,28,0.92)'
      : 'rgba(255,255,255,0.94)'
    : colors.surface;
  const capsuleBorder = isGlass
    ? isDark
      ? 'rgba(255,255,255,0.18)'
      : 'rgba(0,0,0,0.10)'
    : colors.hairline;

  return (
    <View style={containerStyle}>
      {errorText ? (
        <View
          style={[
            styles.errorPill,
            {
              backgroundColor: isDark ? 'rgba(185, 28, 28, 0.2)' : MOBILE_PALETTE.dangerBorder,
              borderColor: isDark ? 'rgba(248, 113, 113, 0.35)' : MOBILE_PALETTE.dangerSoft,
            },
          ]}
        >
          <Text style={[styles.errorText, { color: MOBILE_PALETTE.dangerDark }]}>
            {errorText}
          </Text>
        </View>
      ) : null}

      <View style={styles.composerRow}>
        <View
          style={[
            styles.composerInputCapsule,
            {
              backgroundColor: capsuleBg,
              borderColor: capsuleBorder,
              paddingLeft: leftAccessory ? 8 : 16,
              paddingRight: rightInsideAccessory ? 10 : 16,
            },
          ]}
        >
          {leftAccessory}
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.subtle}
            autoFocus={autoFocus}
            multiline={multiline}
            scrollEnabled={scrollEnabled}
            keyboardType={keyboardType}
            textAlignVertical={textAlignVertical}
            selection={selection}
            onSelectionChange={onSelectionChange}
            onSubmitEditing={onSubmitEditing}
            editable={editable}
            style={[styles.composerInput, { color: colors.text }]}
          />
          {rightInsideAccessory}
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onActionPress}
          disabled={actionDisabled || isSubmitting}
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel}
          style={[
            styles.standaloneActionBtn,
            {
              backgroundColor: capsuleBg,
              borderColor: capsuleBorder,
              borderWidth: 1.2,
            },
            actionButtonStyle,
            (actionDisabled || isSubmitting) && { opacity: 0.6 },
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={spinnerColor} />
          ) : (
            actionIcon
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  composerInputCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 26,
    borderWidth: 1.2,
    paddingVertical: 3,
    minHeight: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
    gap: 6,
  },
  composerInput: {
    flex: 1,
    maxHeight: 96,
    paddingVertical: 6,
    paddingRight: 4,
    fontSize: 14,
  },
  standaloneActionBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  errorPill: {
    alignSelf: 'flex-start',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
