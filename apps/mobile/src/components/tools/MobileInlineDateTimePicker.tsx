import React from 'react';
import { Platform, View, StyleProp, ViewStyle, TouchableOpacity, Text, StyleSheet } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { CalendarEventType } from '@circle/types';
import { MOBILE_PALETTE } from '../../constants/theme';
import {
  RecurrenceConfig,
  RecurrenceFrequency,
  getDefaultWeeklyDays,
  getNthOrderFromDate,
  getWeekdayNumber,
} from '@circle/shared';

interface MobileCalendarTypeBarProps {
  calendarType: CalendarEventType;
  isDark: boolean;
  colors: {
    surface: string;
    wash: string;
    hairline: string;
    elevated: string;
    primary: string;
    subtle: string;
  };
  labels: {
    event: string;
    reminder: string;
    anniversary: string;
  };
  onSelectType: (type: CalendarEventType) => void;
}

export function MobileCalendarTypeBar({
  calendarType,
  isDark,
  colors,
  labels,
  onSelectType,
}: MobileCalendarTypeBarProps) {
  const options = [
    { type: CalendarEventType.EVENT, label: labels.event },
    { type: CalendarEventType.REMINDER, label: labels.reminder },
    { type: CalendarEventType.ANNIVERSARY, label: labels.anniversary },
  ];

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 6,
        padding: 4,
        borderRadius: 12,
        backgroundColor: isDark ? colors.surface : colors.wash,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.hairline,
        marginBottom: 14,
      }}
    >
      {options.map((opt) => {
        const active = calendarType === opt.type;
        return (
          <TouchableOpacity
            key={opt.type}
            onPress={() => {
              void Haptics.selectionAsync();
              onSelectType(opt.type);
            }}
            style={{
              flex: 1,
              paddingVertical: 7,
              borderRadius: 9,
              alignItems: 'center',
              backgroundColor: active
                ? isDark
                  ? colors.elevated
                  : MOBILE_PALETTE.white
                : 'transparent',
            }}
            activeOpacity={0.7}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: active ? '700' : '500',
                color: active ? colors.primary : colors.subtle,
              }}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function buildPresetRecurrenceConfig(
  prev: RecurrenceConfig,
  nextFreq: RecurrenceFrequency,
  startDate: Date,
  endDate: Date,
): RecurrenceConfig {
  if (nextFreq === 'none') {
    return {
      ...prev,
      frequency: 'none',
      isCustom: false,
    };
  }
  const baseWk = getDefaultWeeklyDays(startDate, endDate);
  const baseDay = startDate.getDate();
  const baseMonth = startDate.getMonth() + 1;
  const baseOrder = getNthOrderFromDate(startDate);
  return {
    ...prev,
    frequency: nextFreq,
    interval: 1,
    weeklyDays: baseWk,
    monthlyType: 'day_of_month',
    monthlyDay: baseDay,
    monthlyNthWeekday: getWeekdayNumber(startDate),
    monthlyNthOrder: baseOrder,
    yearlyType: 'specific_date',
    yearlyDay: baseDay,
    yearlyMonth: baseMonth,
    yearlyNthWeekday: getWeekdayNumber(startDate),
    yearlyNthOrder: baseOrder,
    yearlyNthMonth: baseMonth,
    isCustom: false,
  };
}

interface MobileInlineDateTimePickerProps {
  value: Date;
  mode: 'date' | 'time';
  minimumDate?: Date;
  isDark: boolean;
  locale: string;
  containerStyle?: StyleProp<ViewStyle>;
  onCloseAndroid: () => void;
  onSelectDate: (selected: Date) => void;
}

export function MobileInlineDateTimePicker({
  value,
  mode,
  minimumDate,
  isDark,
  locale,
  containerStyle,
  onCloseAndroid,
  onSelectDate,
}: MobileInlineDateTimePickerProps) {
  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      onCloseAndroid();
    }
    if (event.type === 'set' && selected) {
      void Haptics.selectionAsync();
      onSelectDate(selected);
    }
  };

  if (Platform.OS === 'android') {
    return (
      <DateTimePicker
        value={value}
        mode={mode}
        is24Hour={mode === 'time' ? true : undefined}
        display="default"
        minimumDate={mode === 'date' ? minimumDate : undefined}
        onChange={handleChange}
      />
    );
  }

  return (
    <View style={containerStyle}>
      <DateTimePicker
        value={value}
        mode={mode}
        display="spinner"
        minimumDate={mode === 'date' ? minimumDate : undefined}
        themeVariant={isDark ? 'dark' : 'light'}
        locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
        onChange={handleChange}
      />
    </View>
  );
}
