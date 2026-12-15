import React, { useState } from 'react';
import { Platform, View, StyleSheet, TouchableOpacity } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Text } from '../ui/UserTypography';
import { CalendarDays } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { ColorTheme } from '../../constants/theme';
import { useThemeStore } from '../../stores/theme.store';

interface MobileDateTimePickerFieldProps {
  value: Date | null;
  onChange: (date: Date) => void;
  colors: ColorTheme;
  locale: string;
  placeholder: string;
  disabled?: boolean;
}

/**
 * Native date + time picker field backed by @react-native-community/datetimepicker.
 * On iOS uses display="compact" (compact pill opening native calendar/time popover);
 * on Android chains native date then time dialogs.
 */
export const MobileDateTimePickerField: React.FC<MobileDateTimePickerFieldProps> = ({
  value,
  onChange,
  colors,
  locale,
  placeholder,
  disabled = false,
}) => {
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';
  const [androidStep, setAndroidStep] = useState<'date' | 'time' | null>(null);
  const [androidPendingDate, setAndroidPendingDate] = useState<Date | null>(null);

  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const displayText = value
    ? value.toLocaleString(dateLocale, { dateStyle: 'medium', timeStyle: 'short' })
    : placeholder;

  const handlePress = () => {
    void Haptics.selectionAsync();
    if (Platform.OS === 'android') {
      setAndroidPendingDate(value ? new Date(value) : new Date());
      setAndroidStep('date');
    } else if (!value) {
      const next = new Date();
      next.setDate(next.getDate() + 1);
      next.setHours(23, 59, 0, 0);
      onChange(next);
    }
  };

  const handleAndroidDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (event.type !== 'set' || !selected) {
      setAndroidStep(null);
      setAndroidPendingDate(null);
      return;
    }
    const base = androidPendingDate ? new Date(androidPendingDate) : new Date();
    base.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    if (!value) base.setHours(23, 59, 0, 0);
    setAndroidPendingDate(base);
    setAndroidStep('time');
  };

  const handleAndroidTimeChange = (event: DateTimePickerEvent, selected?: Date) => {
    setAndroidStep(null);
    if (event.type !== 'set' || !selected) {
      setAndroidPendingDate(null);
      return;
    }
    const base = androidPendingDate ? new Date(androidPendingDate) : new Date();
    base.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    setAndroidPendingDate(null);
    void Haptics.selectionAsync();
    onChange(base);
  };

  const handleIosChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (event.type === 'set' && selected) {
      void Haptics.selectionAsync();
      onChange(selected);
    }
  };

  if (Platform.OS === 'ios' && value) {
    return (
      <View style={styles.iosCompactWrap}>
        <DateTimePicker
          value={value}
          mode="datetime"
          display="compact"
          minimumDate={new Date()}
          accentColor={colors.primary}
          themeVariant={isDark ? 'dark' : 'light'}
          locale={dateLocale}
          onChange={handleIosChange}
          disabled={disabled}
        />
      </View>
    );
  }

  return (
    <View>
      <TouchableOpacity
        activeOpacity={0.7}
        disabled={disabled}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={placeholder}
        style={[
          styles.trigger,
          {
            backgroundColor: colors.wash,
            borderColor: androidStep ? colors.primary : colors.hairline,
          },
        ]}
      >
        <CalendarDays size={15} color={colors.primary} />
        <Text
          style={[
            styles.triggerText,
            { color: value ? colors.text : colors.subtle },
          ]}
          numberOfLines={1}
        >
          {displayText}
        </Text>
      </TouchableOpacity>

      {Platform.OS === 'android' && androidStep === 'date' && (
        <DateTimePicker
          value={androidPendingDate ?? value ?? new Date()}
          mode="date"
          display="default"
          minimumDate={new Date()}
          onChange={handleAndroidDateChange}
        />
      )}

      {Platform.OS === 'android' && androidStep === 'time' && (
        <DateTimePicker
          value={androidPendingDate ?? value ?? new Date()}
          mode="time"
          is24Hour
          display="default"
          onChange={handleAndroidTimeChange}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  iosCompactWrap: {
    alignItems: 'flex-start',
    paddingVertical: 2,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  triggerText: {
    flex: 1,
    fontSize: 13,
  },
});
