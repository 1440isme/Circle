import React from 'react';
import { Platform, View, StyleProp, ViewStyle } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import {
  RecurrenceConfig,
  RecurrenceFrequency,
  getDefaultWeeklyDays,
  getNthOrderFromDate,
  getWeekdayNumber,
} from '@circle/shared';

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
