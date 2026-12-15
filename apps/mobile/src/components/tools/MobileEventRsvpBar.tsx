import React from 'react';
import { View, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { Check, HelpCircle, X } from 'lucide-react-native';
import { EventRsvpStatus } from '@circle/types';
import { Text } from '../ui/UserTypography';
import { MOBILE_PALETTE } from '../../constants/theme';
import { useThemeStore } from '../../stores/theme.store';

export interface MobileEventRsvpBarProps {
  selectedStatus?: EventRsvpStatus | null;
  disabled?: boolean;
  onSelect: (status: EventRsvpStatus) => void;
  labels: {
    yes: string;
    maybe: string;
    no: string;
  };
  counts?: {
    yes?: number;
    maybe?: number;
    no?: number;
  };
  showTopDivider?: boolean;
  containerStyle?: ViewStyle;
}

/**
 * Shared 3-option RSVP voting bar used across Group Home, Group Calendar Schedule, and Chat Embed.
 * Uses soft tinted semantic pills for active states and neutral canvas pills for idle states.
 */
export const MobileEventRsvpBar: React.FC<MobileEventRsvpBarProps> = ({
  selectedStatus,
  disabled = false,
  onSelect,
  labels,
  counts,
  showTopDivider = false,
  containerStyle,
}) => {
  const colors = useThemeStore((s) => s.colors);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';
  const idleColor = isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted;

  const options = [
    {
      status: EventRsvpStatus.YES,
      label: counts?.yes !== undefined ? `${labels.yes} (${counts.yes})` : labels.yes,
      accessibilityLabel: labels.yes,
      Icon: Check,
      activeBg: isDark ? 'rgba(52, 211, 153, 0.18)' : MOBILE_PALETTE.token_ECFDF5,
      activeBorder: isDark ? 'rgba(52, 211, 153, 0.45)' : MOBILE_PALETTE.token_A7F3D0,
      activeColor: isDark ? MOBILE_PALETTE.token_34D399 : MOBILE_PALETTE.token_15803D,
    },
    {
      status: EventRsvpStatus.MAYBE,
      label: counts?.maybe !== undefined ? `${labels.maybe} (${counts.maybe})` : labels.maybe,
      accessibilityLabel: labels.maybe,
      Icon: HelpCircle,
      activeBg: isDark ? 'rgba(251, 191, 36, 0.18)' : MOBILE_PALETTE.token_FFFBEB,
      activeBorder: isDark ? 'rgba(251, 191, 36, 0.45)' : MOBILE_PALETTE.warningBorder,
      activeColor: isDark ? MOBILE_PALETTE.warningSoft : MOBILE_PALETTE.warning,
    },
    {
      status: EventRsvpStatus.NO,
      label: counts?.no !== undefined ? `${labels.no} (${counts.no})` : labels.no,
      accessibilityLabel: labels.no,
      Icon: X,
      activeBg: isDark ? 'rgba(248, 113, 113, 0.18)' : MOBILE_PALETTE.dangerWash,
      activeBorder: isDark ? 'rgba(248, 113, 113, 0.45)' : MOBILE_PALETTE.token_FECACA,
      activeColor: isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerDark,
    },
  ];

  return (
    <View
      style={[
        styles.row,
        showTopDivider && [styles.rowWithDivider, { borderTopColor: colors.hairline }],
        containerStyle,
      ]}
    >
      {options.map(({ status, label, accessibilityLabel, Icon, activeBg, activeBorder, activeColor }) => {
        const isSelected = selectedStatus === status;
        return (
          <TouchableOpacity
            key={status}
            activeOpacity={0.75}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ selected: isSelected, disabled }}
            onPress={() => onSelect(status)}
            style={[
              styles.btn,
              isSelected
                ? { backgroundColor: activeBg, borderColor: activeBorder }
                : { backgroundColor: colors.canvas, borderColor: colors.hairline },
            ]}
          >
            <Icon size={12} color={isSelected ? activeColor : idleColor} />
            <Text
              numberOfLines={1}
              style={[
                styles.btnText,
                {
                  color: isSelected ? activeColor : idleColor,
                  fontWeight: isSelected ? '700' : '500',
                },
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowWithDivider: {
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  btnText: {
    fontSize: 12,
  },
});
