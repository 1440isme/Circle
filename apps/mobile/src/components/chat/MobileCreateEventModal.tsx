import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Keyboard,
  Alert,
  Switch,
} from 'react-native';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import { MobileReminderPickerPopup } from '../tools/MobileReminderPickerPopup';
import { MobileRepeatPickerPopup } from '../tools/MobileRepeatPickerPopup';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X,
  Calendar,
  CalendarDays,
  Clock,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  AlertCircle,
  Repeat,
  Bell,
  AlignLeft,
  Sparkles,
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { getGlassTheme } from '../../constants/glass-theme';
import { createCalendarEventApi } from '../../services/circle-tools.service';
import { CalendarEventEntity, CalendarEventType } from '@circle/types';
import { MobileLocationSearchInput } from '../tools/MobileLocationSearchInput';
import { MOBILE_PALETTE, CircleColors } from '../../constants/theme';

import {
  createDefaultRecurrenceConfig,
  serializeRecurrence,
  RecurrenceConfig,
  RecurrenceFrequency,
  getDefaultWeeklyDays,
  getWeekdayNumber,
  getNthOrderFromDate,
  WEEKDAY_INFO, locales, getUiExt } from '@circle/shared';

interface MobileCreateEventModalProps {
  visible: boolean;
  onClose: () => void;
  circleId: string;
  initialDate?: Date;
  onEventCreated?: (event: CalendarEventEntity) => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

const formatDateOnly = (d: Date) => {
  const day = pad2(d.getDate());
  const month = pad2(d.getMonth() + 1);
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const formatTimeOnly = (h: number, m: number) => {
  return `${pad2(h)}:${pad2(m)}`;
};

const WHEEL_ITEM_HEIGHT = 38;
const WHEEL_VISIBLE_HEIGHT = 228;
const WHEEL_PADDING = (WHEEL_VISIBLE_HEIGHT - WHEEL_ITEM_HEIGHT) / 2;

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

const START_YEAR = 1950;
const END_YEAR = 2100;
const YEARS = Array.from({ length: END_YEAR - START_YEAR + 1 }, (_, i) => START_YEAR + i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_SHORT_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export const MobileCreateEventModal: React.FC<MobileCreateEventModalProps> = ({
  visible,
  onClose,
  circleId,
  initialDate,
  onEventCreated,
}) => {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const glassTheme = getGlassTheme(isDark, uiStyle);
  const insets = useSafeAreaInsets();
  const { t, locale } = useLanguageStore();

  // Form states
  const [calendarType, setCalendarType] = useState<CalendarEventType>(CalendarEventType.EVENT);
  const [isAllDay, setIsAllDay] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  // Start & End date and time (default 06:00 to 23:59)
  const [startDate, setStartDate] = useState(() => new Date());
  const [startHour, setStartHour] = useState(6);
  const [startMinute, setStartMinute] = useState(0);

  const [endDate, setEndDate] = useState(() => new Date());
  const [endHour, setEndHour] = useState(23);
  const [endMinute, setEndMinute] = useState(59);

  // Pickers state: 'start_date' | 'start_time' | 'end_date' | 'end_time' | null
  const [activePickerTarget, setActivePickerTarget] = useState<
    'start_date' | 'start_time' | 'end_date' | 'end_time' | null
  >(null);

  // Month navigation in date picker
  const [pickerMonthDate, setPickerMonthDate] = useState(() => new Date());
  const pickerYear = pickerMonthDate.getFullYear();
  const pickerMonth = pickerMonthDate.getMonth() + 1;

  // Month & Year Drum-roll picker state
  const [isPickerMonthYearOpen, setIsPickerMonthYearOpen] = useState(false);
  const pickerMonthScrollRef = useRef<any>(null);
  const pickerYearScrollRef = useRef<any>(null);

  // End repeat picker state
  const [isEndRepeatPickerOpen, setIsEndRepeatPickerOpen] = useState(false);
  const [endRepeatPickerMonthDate, setEndRepeatPickerMonthDate] = useState(() => new Date());
  const endRepeatPickerYear = endRepeatPickerMonthDate.getFullYear();
  const endRepeatPickerMonth = endRepeatPickerMonthDate.getMonth() + 1;

  // Recurrence states
  const [recurrenceConfig, setRecurrenceConfig] = useState<RecurrenceConfig>(() =>
    createDefaultRecurrenceConfig(new Date())
  );
  const [isRepeatModalOpen, setIsRepeatModalOpen] = useState(false);
  const [isCustomRepeatOpen, setIsCustomRepeatOpen] = useState(false);
  const [customRecConfig, setCustomRecConfig] = useState<RecurrenceConfig>(() =>
    createDefaultRecurrenceConfig(new Date())
  );

  // Reminder states
  const [reminderMinutes, setReminderMinutes] = useState('15');
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);

  // Submitting state & Error
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Wheel scroll refs
  const pickerHoursScrollRef = useRef<any>(null);
  const pickerMinutesScrollRef = useRef<any>(null);

  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      const now = initialDate && !Number.isNaN(initialDate.getTime()) ? new Date(initialDate) : new Date();
      setCalendarType(CalendarEventType.EVENT);
      setIsAllDay(false);
      setTitle('');
      setLocation('');
      setDescription('');
      setStartDate(now);
      setStartHour(6);
      setStartMinute(0);
      setEndDate(now);
      setEndHour(23);
      setEndMinute(59);
      setPickerMonthDate(now);
      setEndRepeatPickerMonthDate(now);
      setActivePickerTarget(null);
      setIsPickerMonthYearOpen(false);
      setIsEndRepeatPickerOpen(false);
      setIsRepeatModalOpen(false);
      setIsCustomRepeatOpen(false);
      setIsReminderModalOpen(false);
      setReminderMinutes('15');
      setRecurrenceConfig(createDefaultRecurrenceConfig(now));
      setFormError(null);
    }
  }, [visible]);

  const dismissKeyboardAndPickers = () => {
    Keyboard.dismiss();
    setActivePickerTarget(null);
    setIsPickerMonthYearOpen(false);
    setIsEndRepeatPickerOpen(false);
  };

  const handleClose = () => {
    dismissKeyboardAndPickers();
    setFormError(null);
    onClose();
  };

  const togglePickerTarget = (target: 'start_date' | 'start_time' | 'end_date' | 'end_time') => {
    Keyboard.dismiss();
    Haptics.selectionAsync();

    if (activePickerTarget === target) {
      setActivePickerTarget(null);
      setIsPickerMonthYearOpen(false);
    } else {
      setActivePickerTarget(target);
      setIsPickerMonthYearOpen(false);
      setIsEndRepeatPickerOpen(false);

      if (target === 'start_date') {
        setPickerMonthDate(new Date(startDate.getFullYear(), startDate.getMonth(), 1));
      } else if (target === 'end_date') {
        setPickerMonthDate(new Date(endDate.getFullYear(), endDate.getMonth(), 1));
      }
    }
  };

  const handlePickerPrev = () => {
    Haptics.selectionAsync();
    setPickerMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handlePickerNext = () => {
    Haptics.selectionAsync();
    setPickerMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const repeatOptions = useMemo(
    () => [
      { label: getUiExt(locale).doesNotRepeat, value: 'none' },
      { label: getUiExt(locale).daily, value: 'daily' },
      { label: getUiExt(locale).weekly, value: 'weekly' },
      { label: getUiExt(locale).monthly, value: 'monthly' },
      { label: getUiExt(locale).yearly, value: 'yearly' },
      { label: getUiExt(locale).custom, value: 'custom' },
    ],
    [locale]
  );

  const reminderOptions = useMemo(
    () => [
      { label: getUiExt(locale).noReminder, value: 'none' },
      { label: getUiExt(locale).atTimeOfEvent, value: '0' },
      { label: getUiExt(locale).n5MinutesBefore, value: '5' },
      { label: getUiExt(locale).n15MinutesBefore, value: '15' },
      { label: getUiExt(locale).n30MinutesBefore, value: '30' },
      { label: getUiExt(locale).n1HourBefore, value: '60' },
      { label: getUiExt(locale).n2HoursBefore, value: '120' },
      { label: getUiExt(locale).n1DayBefore, value: '1440' },
      { label: getUiExt(locale).n2DaysBefore, value: '2880' },
    ],
    [locale]
  );

  const currentRepeatLabel = useMemo(() => {
    if (recurrenceConfig.isCustom) return getUiExt(locale).custom2;
    const opt = repeatOptions.find((o) => o.value === recurrenceConfig.frequency);
    return opt ? opt.label : (getUiExt(locale).doesNotRepeat);
  }, [recurrenceConfig, repeatOptions, locale]);

  const currentReminderLabel = useMemo(() => {
    const opt = reminderOptions.find((o) => o.value === reminderMinutes);
    return opt ? opt.label : (getUiExt(locale).n15MinutesBefore);
  }, [reminderMinutes, reminderOptions, locale]);

  const validateForm = (): string | null => {
    if (!title.trim()) return getUiExt(locale).pleaseEnterAnEventTitle;

    const start = new Date(startDate);
    start.setHours(startHour, startMinute, 0, 0);

    if (calendarType === CalendarEventType.REMINDER) {
      if (start.getTime() <= Date.now()) {
        return t.collab.reminderMustBeFutureError;
      }
      return null;
    }

    const effectiveStart = new Date(startDate);
    if (isAllDay) {
      effectiveStart.setHours(0, 0, 0, 0);
    } else {
      effectiveStart.setHours(startHour, startMinute, 0, 0);
    }

    if (calendarType === CalendarEventType.EVENT && effectiveStart.getTime() <= Date.now()) {
      return t.collab.eventMustBeFutureError;
    }

    const end = new Date(endDate);
    if (isAllDay) {
      end.setHours(23, 59, 0, 0);
    } else {
      end.setHours(endHour, endMinute, 0, 0);
    }

    if (end.getTime() <= effectiveStart.getTime()) {
      return getUiExt(locale).endTimeMustBeAfter;
    }
    return null;
  };

  const handleSubmit = async () => {
    dismissKeyboardAndPickers();
    setFormError(null);

    const error = validateForm();
    if (error) {
      setFormError(error);
      return;
    }

    try {
      setIsSubmitting(true);
      const start = new Date(startDate);
      if (isAllDay && calendarType !== CalendarEventType.REMINDER) {
        start.setHours(0, 0, 0, 0);
      } else {
        start.setHours(startHour, startMinute, 0, 0);
      }

      const end = new Date(endDate);
      if (isAllDay && calendarType !== CalendarEventType.REMINDER) {
        end.setHours(23, 59, 0, 0);
      } else {
        end.setHours(endHour, endMinute, 0, 0);
      }

      const finalDescription = serializeRecurrence(recurrenceConfig, description);

      let reminderIso: string | undefined = undefined;
      if (reminderMinutes && reminderMinutes !== 'none') {
        const mins = parseInt(reminderMinutes, 10);
        reminderIso = new Date(start.getTime() - mins * 60 * 1000).toISOString();
      }

      const created = await createCalendarEventApi(circleId, {
        eventType: calendarType,
        eventTitle: title.trim(),
        startTime: start.toISOString(),
        endTime: calendarType === CalendarEventType.REMINDER ? undefined : end.toISOString(),
        location: location.trim() || undefined,
        description: finalDescription || undefined,
        reminderTime: reminderIso,
        isAllDay,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onEventCreated?.(created);
      onClose();
    } catch (err: any) {
      setFormError(err.message || (getUiExt(locale).couldNotCreateEvent));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Render Date Picker using @react-native-community/datetimepicker
  const renderDatePicker = (target: 'start' | 'end') => {
    const isStart = target === 'start';
    const targetDate = isStart ? startDate : endDate;
    const minDate = isStart
      ? calendarType !== CalendarEventType.ANNIVERSARY
        ? new Date()
        : undefined
      : startDate;

    const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
      if (Platform.OS === 'android') {
        setActivePickerTarget(null);
      }
      if (event.type === 'set' && selected) {
        Haptics.selectionAsync();
        if (isStart) {
          setStartDate(selected);
          if (endDate.getTime() < selected.getTime()) {
            setEndDate(selected);
          }
        } else {
          setEndDate(selected);
        }
      }
    };

    if (Platform.OS === 'android') {
      return (
        <DateTimePicker
          value={targetDate}
          mode="date"
          display="default"
          minimumDate={minDate}
          onChange={handleChange}
        />
      );
    }

    return (
      <View
        style={[
          styles.inlinePickerContainer,
          {
            backgroundColor: isDark ? colors.canvas : colors.wash,
            borderColor: colors.hairline,
          },
        ]}
      >
        <DateTimePicker
          value={targetDate}
          mode="date"
          display="spinner"
          minimumDate={minDate}
          themeVariant={isDark ? 'dark' : 'light'}
          locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
          onChange={handleChange}
        />
      </View>
    );
  };

  // Render Time Picker using @react-native-community/datetimepicker
  const renderTimePicker = (target: 'start' | 'end') => {
    const isStart = target === 'start';
    const timeValue = new Date();
    timeValue.setHours(isStart ? startHour : endHour, isStart ? startMinute : endMinute, 0, 0);

    const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
      if (Platform.OS === 'android') {
        setActivePickerTarget(null);
      }
      if (event.type === 'set' && selected) {
        Haptics.selectionAsync();
        if (isStart) {
          setStartHour(selected.getHours());
          setStartMinute(selected.getMinutes());
        } else {
          setEndHour(selected.getHours());
          setEndMinute(selected.getMinutes());
        }
      }
    };

    if (Platform.OS === 'android') {
      return (
        <DateTimePicker
          value={timeValue}
          mode="time"
          is24Hour
          display="default"
          onChange={handleChange}
        />
      );
    }

    return (
      <View
        style={[
          styles.inlinePickerContainer,
          {
            backgroundColor: isDark ? colors.canvas : colors.wash,
            borderColor: colors.hairline,
          },
        ]}
      >
        <DateTimePicker
          value={timeValue}
          mode="time"
          display="spinner"
          themeVariant={isDark ? 'dark' : 'light'}
          locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
          onChange={handleChange}
        />
      </View>
    );
  };

  // Render End Repeat Picker using @react-native-community/datetimepicker
  const renderEndRepeatDatePicker = () => {
    const value = recurrenceConfig.endDate ?? startDate;
    const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
      if (Platform.OS === 'android') {
        setIsEndRepeatPickerOpen(false);
      }
      if (event.type === 'set' && selected) {
        Haptics.selectionAsync();
        setRecurrenceConfig((prev) => ({
          ...prev,
          endType: 'on_date',
          endDate: selected,
        }));
      }
    };

    if (Platform.OS === 'android') {
      return (
        <DateTimePicker
          value={value}
          mode="date"
          display="default"
          minimumDate={startDate}
          onChange={handleChange}
        />
      );
    }

    return (
      <View
        style={[
          styles.inlinePickerContainer,
          {
            backgroundColor: isDark ? colors.canvas : colors.wash,
            borderColor: colors.hairline,
            marginTop: 8,
          },
        ]}
      >
        <DateTimePicker
          value={value}
          mode="date"
          display="spinner"
          minimumDate={startDate}
          accentColor={colors.primary}
          themeVariant={isDark ? 'dark' : 'light'}
          locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
          onChange={handleChange}
        />
      </View>
    );
  };

  const sheetBody = (
    <>
      {/* Apple Navigation Bar - 100% matching MobileCalendarView */}
      <View style={[styles.appleNavBar, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
        <TouchableOpacity
          onPress={handleClose}
          disabled={isSubmitting}
          style={styles.appleNavBtn}
        >
          <Text style={[styles.appleCancelText, { color: colors.primary }]}>{t.common.cancel}</Text>
        </TouchableOpacity>
        <Text style={[styles.appleNavTitle, isDark && { color: colors.text }]} numberOfLines={1}>
          {calendarType === CalendarEventType.REMINDER
            ? t.collab.createReminderTitle
            : calendarType === CalendarEventType.ANNIVERSARY
              ? t.collab.createAnniversaryTitle
              : t.collab.createEventTitle || getUiExt(locale).createNewEvent}
        </Text>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isSubmitting}
          style={styles.appleNavBtn}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={[styles.appleAddText, { color: colors.primary }]}>
              {t.common.create}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Error Banner */}
      {formError && (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: isDark ? 'rgba(185, 28, 28, 0.15)' : MOBILE_PALETTE.dangerBorder,
              borderColor: isDark ? 'rgba(185, 28, 28, 0.3)' : MOBILE_PALETTE.token_FCA5A5,
            },
          ]}
        >
          <AlertCircle size={15} color={colors.danger} />
          <Text style={[styles.errorBannerText, { color: colors.danger }]}>{formError}</Text>
        </View>
      )}

      {/* Scrollable Form Content */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={dismissKeyboardAndPickers}
        contentContainerStyle={styles.appleScrollView}
      >
        {/* Type Selector Bar (Event / Reminder / Anniversary) */}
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
          {[
            { type: CalendarEventType.EVENT, label: t.collab.calendarTypeEvent },
            { type: CalendarEventType.REMINDER, label: t.collab.calendarTypeReminder },
            { type: CalendarEventType.ANNIVERSARY, label: t.collab.calendarTypeAnniversary },
          ].map((opt) => {
            const active = calendarType === opt.type;
            return (
              <TouchableOpacity
                key={opt.type}
                onPress={() => {
                  Haptics.selectionAsync();
                  setCalendarType(opt.type);
                  setFormError(null);
                  if (opt.type === CalendarEventType.ANNIVERSARY) {
                    setIsAllDay(true);
                    setReminderMinutes('1440');
                    setRecurrenceConfig((prev) => ({
                      ...prev,
                      frequency: 'yearly',
                      yearlyType: 'specific_date',
                      yearlyDay: startDate.getDate(),
                      yearlyMonth: startDate.getMonth() + 1,
                    }));
                  } else if (opt.type === CalendarEventType.REMINDER) {
                    setIsAllDay(false);
                    setReminderMinutes('15');
                  } else {
                    setIsAllDay(false);
                    setReminderMinutes('1440');
                  }
                }}
                style={{
                  flex: 1,
                  paddingVertical: 7,
                  borderRadius: 9,
                  alignItems: 'center',
                  backgroundColor: active ? (isDark ? colors.elevated : MOBILE_PALETTE.white) : 'transparent',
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

        {/* Group 1: Tiêu đề & Vị trí (Apple Settings style matching MobileCalendarView) */}
        <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={
              calendarType === CalendarEventType.REMINDER
                ? t.collab.reminderTitlePlaceholder
                : calendarType === CalendarEventType.ANNIVERSARY
                ? t.collab.anniversaryTitlePlaceholder
                : getUiExt(locale).title
            }
            placeholderTextColor={MOBILE_PALETTE.textIosMuted}
            style={[styles.appleTitleInput, isDark && { color: colors.text }]}
          />
          <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
          <MobileLocationSearchInput
            variant="inline"
            value={location}
            onChange={setLocation}
            placeholder={t.collab.eventLocationPlaceholder || getUiExt(locale).locationOrMeetingLink}
          />
        </View>

        {/* Group 2: Thời gian (Cả ngày, Bắt đầu, Kết thúc) */}
        <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
          {(calendarType === CalendarEventType.EVENT || calendarType === CalendarEventType.ANNIVERSARY) && (
            <>
              <View style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}>
                <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>{t.collab.allDay}</Text>
                <Switch
                  value={isAllDay}
                  onValueChange={(val) => {
                    setIsAllDay(val);
                    dismissKeyboardAndPickers();
                  }}
                  trackColor={{ false: colors.hairline, true: colors.primary }}
                />
              </View>
              <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
            </>
          )}

          {/* Hàng Bắt đầu */}
          <View style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}>
            <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
              {calendarType === CalendarEventType.REMINDER ? getUiExt(locale).day : getUiExt(locale).starts}
            </Text>
            <View style={styles.timePillsRow}>
              {Platform.OS === 'ios' ? (
                <>
                  <DateTimePicker
                    value={startDate}
                    mode="date"
                    display="compact"
                    accentColor={colors.primary}
                    minimumDate={calendarType !== CalendarEventType.ANNIVERSARY ? new Date() : undefined}
                    themeVariant={isDark ? 'dark' : 'light'}
                    locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
                    onChange={(event, selected) => {
                      if (event.type === 'set' && selected) {
                        Haptics.selectionAsync();
                        setStartDate(selected);
                        if (endDate.getTime() < selected.getTime()) {
                          setEndDate(selected);
                        }
                      }
                    }}
                  />
                  {!(calendarType !== CalendarEventType.REMINDER && isAllDay) && (
                    <DateTimePicker
                      value={(() => {
                        const d = new Date();
                        d.setHours(startHour, startMinute, 0, 0);
                        return d;
                      })()}
                      mode="time"
                      display="compact"
                      accentColor={colors.primary}
                      themeVariant={isDark ? 'dark' : 'light'}
                      locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
                      onChange={(event, selected) => {
                        if (event.type === 'set' && selected) {
                          Haptics.selectionAsync();
                          setStartHour(selected.getHours());
                          setStartMinute(selected.getMinutes());
                        }
                      }}
                    />
                  )}
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={[
                      styles.pillBtn,
                      { backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white, borderColor: colors.hairline },
                      activePickerTarget === 'start_date' && [
                        styles.pillBtnActive,
                        { backgroundColor: colors.wash, borderColor: colors.primary },
                      ],
                    ]}
                    onPress={() => togglePickerTarget('start_date')}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.pillBtnText,
                        { color: colors.text },
                        activePickerTarget === 'start_date' && { color: colors.primary, fontWeight: '700' },
                      ]}
                    >
                      {formatDateOnly(startDate)}
                    </Text>
                  </TouchableOpacity>

                  {!(calendarType !== CalendarEventType.REMINDER && isAllDay) && (
                  <TouchableOpacity
                    style={[
                      styles.pillBtn,
                      { backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white, borderColor: colors.hairline },
                      activePickerTarget === 'start_time' && [
                        styles.pillBtnActive,
                        { backgroundColor: colors.wash, borderColor: colors.primary },
                      ],
                    ]}
                    onPress={() => togglePickerTarget('start_time')}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.pillBtnText,
                        { color: colors.text },
                        activePickerTarget === 'start_time' && { color: colors.primary, fontWeight: '700' },
                      ]}
                    >
                      {formatTimeOnly(startHour, startMinute)}
                    </Text>
                  </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          </View>

          {Platform.OS === 'android' && activePickerTarget === 'start_date' && renderDatePicker('start')}
          {Platform.OS === 'android' && activePickerTarget === 'start_time' && renderTimePicker('start')}

          {/* Hàng Kết thúc (Sự kiện & Kỷ niệm) */}
          {(calendarType === CalendarEventType.EVENT || calendarType === CalendarEventType.ANNIVERSARY) && (
            <>
          <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
          <View style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}>
            <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
              {getUiExt(locale).ends}
            </Text>
            <View style={styles.timePillsRow}>
              {Platform.OS === 'ios' ? (
                <>
                  <DateTimePicker
                    value={endDate}
                    mode="date"
                    display="compact"
                    accentColor={colors.primary}
                    minimumDate={startDate}
                    themeVariant={isDark ? 'dark' : 'light'}
                    locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
                    onChange={(event, selected) => {
                      if (event.type === 'set' && selected) {
                        Haptics.selectionAsync();
                        setEndDate(selected);
                      }
                    }}
                  />
                  {!isAllDay && (
                    <DateTimePicker
                      value={(() => {
                        const d = new Date();
                        d.setHours(endHour, endMinute, 0, 0);
                        return d;
                      })()}
                      mode="time"
                      display="compact"
                      accentColor={colors.primary}
                      themeVariant={isDark ? 'dark' : 'light'}
                      locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
                      onChange={(event, selected) => {
                        if (event.type === 'set' && selected) {
                          Haptics.selectionAsync();
                          setEndHour(selected.getHours());
                          setEndMinute(selected.getMinutes());
                        }
                      }}
                    />
                  )}
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={[
                      styles.pillBtn,
                      { backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white, borderColor: colors.hairline },
                      activePickerTarget === 'end_date' && [
                        styles.pillBtnActive,
                        { backgroundColor: colors.wash, borderColor: colors.primary },
                      ],
                    ]}
                    onPress={() => togglePickerTarget('end_date')}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.pillBtnText,
                        { color: colors.text },
                        activePickerTarget === 'end_date' && { color: colors.primary, fontWeight: '700' },
                      ]}
                    >
                      {formatDateOnly(endDate)}
                    </Text>
                  </TouchableOpacity>

                  {!isAllDay && (
                  <TouchableOpacity
                    style={[
                      styles.pillBtn,
                      { backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white, borderColor: colors.hairline },
                      activePickerTarget === 'end_time' && [
                        styles.pillBtnActive,
                        { backgroundColor: colors.wash, borderColor: colors.primary },
                      ],
                    ]}
                    onPress={() => togglePickerTarget('end_time')}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.pillBtnText,
                        { color: colors.text },
                        activePickerTarget === 'end_time' && { color: colors.primary, fontWeight: '700' },
                      ]}
                    >
                      {formatTimeOnly(endHour, endMinute)}
                    </Text>
                  </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          </View>

          {Platform.OS === 'android' && activePickerTarget === 'end_date' && renderDatePicker('end')}
          {Platform.OS === 'android' && activePickerTarget === 'end_time' && renderTimePicker('end')}
            </>
          )}
        </View>

        {/* Group 3: Cấu hình Lặp lại (Repeat) */}
        <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
          <TouchableOpacity
            style={[
              styles.appleRow,
              isDark && { backgroundColor: colors.surface },
              { minHeight: 44, paddingVertical: 11, alignItems: 'center' },
            ]}
            onPress={() => {
              dismissKeyboardAndPickers();
              setIsRepeatModalOpen(true);
              Haptics.selectionAsync();
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.appleRowLabel, isDark && { color: colors.text }, { minWidth: 70 }]}>
              {getUiExt(locale).repeat}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                flex: 1,
                justifyContent: 'flex-end',
                marginLeft: 36,
              }}
            >
              <Text
                style={[
                  styles.appleRowValue,
                  isDark && { color: colors.subtle },
                  { textAlign: 'right', flexShrink: 1, lineHeight: 20 },
                ]}
                numberOfLines={2}
              >
                {currentRepeatLabel}
              </Text>
              <ChevronRight size={14} color={isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.token_C7C7CC} style={{ flexShrink: 0 }} />
            </View>
          </TouchableOpacity>

          {/* Kết thúc lặp (nếu có lặp) */}
          {recurrenceConfig.frequency !== 'none' && (
            <>
              <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
              <View style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}>
                <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
                  {getUiExt(locale).endRepeat}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {Platform.OS === 'ios' && recurrenceConfig.endDate ? (
                    <DateTimePicker
                      value={recurrenceConfig.endDate}
                      mode="date"
                      display="compact"
                      minimumDate={startDate}
                      accentColor={colors.primary}
                      themeVariant={isDark ? 'dark' : 'light'}
                      locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
                      onChange={(event, selected) => {
                        if (event.type === 'set' && selected) {
                          Haptics.selectionAsync();
                          setRecurrenceConfig((prev) => ({
                            ...prev,
                            endType: 'on_date',
                            endDate: selected,
                          }));
                        }
                      }}
                    />
                  ) : (
                    <TouchableOpacity
                      style={[
                        styles.pillBtn,
                        { backgroundColor: isDark ? colors.elevated : colors.wash, borderColor: colors.hairline },
                        isEndRepeatPickerOpen && [
                          styles.pillBtnActive,
                          { backgroundColor: colors.wash, borderColor: colors.primary },
                        ],
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        if (Platform.OS === 'ios') {
                          setRecurrenceConfig((prev) => ({
                            ...prev,
                            endType: 'on_date',
                            endDate: prev.endDate ?? startDate,
                          }));
                          return;
                        }
                        const baseD = recurrenceConfig.endDate || startDate;
                        setEndRepeatPickerMonthDate(
                          new Date(baseD.getFullYear(), baseD.getMonth(), 1)
                        );
                        setIsEndRepeatPickerOpen((prev) => !prev);
                      }}
                    >
                      <Text
                        style={[
                          styles.pillBtnText,
                          { color: colors.text },
                          isEndRepeatPickerOpen && { color: colors.primary, fontWeight: '700' },
                          !recurrenceConfig.endDate && { color: MOBILE_PALETTE.textIosMuted, fontWeight: '400' },
                        ]}
                      >
                        {recurrenceConfig.endDate
                          ? formatDateOnly(recurrenceConfig.endDate)
                          : getUiExt(locale).never}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {Boolean(recurrenceConfig.endDate) && (
                    <TouchableOpacity
                      style={{ padding: 4 }}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setRecurrenceConfig((prev) => ({
                          ...prev,
                          endType: 'never',
                          endDate: null,
                        }));
                        setIsEndRepeatPickerOpen(false);
                      }}
                    >
                      <X size={15} color={MOBILE_PALETTE.textSubtle} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {Platform.OS === 'android' && isEndRepeatPickerOpen && renderEndRepeatDatePicker()}
            </>
          )}
        </View>

        {/* Group 4: Nhắc trước & Ghi chú (1 card chung giống MobileCalendarView) */}
        <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
          <TouchableOpacity
            style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}
            onPress={() => {
              dismissKeyboardAndPickers();
              setIsReminderModalOpen(true);
              Haptics.selectionAsync();
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
              {getUiExt(locale).reminder}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.appleRowValue, isDark && { color: colors.subtle }]}>
                {currentReminderLabel}
              </Text>
              <ChevronRight size={16} color={MOBILE_PALETTE.textSubtle} />
            </View>
          </TouchableOpacity>

          <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />

          <View style={styles.appleNotesRow}>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder={getUiExt(locale).notes2}
              placeholderTextColor={MOBILE_PALETTE.textIosMuted}
              multiline
              numberOfLines={3}
              onFocus={dismissKeyboardAndPickers}
              style={[styles.appleNotesInput, isDark && { color: colors.text }]}
            />
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </>
  );

  return (
      <MobileUtilitySheetModal
        visible={visible}
        onClose={handleClose}
        heightPreset="full"
        hideNavBar
        scrollable={false}
      >
      <View
        style={{
          flex: 1,
          backgroundColor: isDark ? colors.canvas : MOBILE_PALETTE.groupedCanvas,
          paddingBottom: Math.max(insets.bottom, 20),
        }}
      >
        {sheetBody}

        {/* In-Modal Overlay: Lặp lại (dùng chung MobileRepeatPickerPopup) */}
        <MobileRepeatPickerPopup
          visible={isRepeatModalOpen}
          inModal
          onClose={() => setIsRepeatModalOpen(false)}
          title={getUiExt(locale).repeat}
          closeLabel={getUiExt(locale).close}
          options={repeatOptions}
          isCustom={Boolean(recurrenceConfig.isCustom)}
          frequency={recurrenceConfig.frequency}
          onSelectCustom={() => {
            const baseWk = getDefaultWeeklyDays(startDate, endDate);
            setCustomRecConfig({
              ...recurrenceConfig,
              frequency:
                recurrenceConfig.frequency === 'none'
                  ? 'weekly'
                  : recurrenceConfig.frequency,
              interval: Math.max(1, recurrenceConfig.interval || 1),
              weeklyDays:
                recurrenceConfig.weeklyDays.length > 0
                  ? recurrenceConfig.weeklyDays
                  : baseWk,
              isCustom: true,
            });
            setIsCustomRepeatOpen(true);
          }}
          onSelectFrequency={(nextFreq) => {
            if (nextFreq === 'none') {
              setRecurrenceConfig((prev) => ({
                ...prev,
                frequency: 'none',
                isCustom: false,
              }));
            } else {
              const baseWk = getDefaultWeeklyDays(startDate, endDate);
              const baseDay = startDate.getDate();
              const baseMonth = startDate.getMonth() + 1;
              const baseOrder = getNthOrderFromDate(startDate);
              setRecurrenceConfig((prev) => ({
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
              }));
            }
          }}
        />

        {/* In-Modal Overlay: Tùy chỉnh lặp lại */}
        {isCustomRepeatOpen && (
          <View
            style={[
              styles.customRepeatModalContainer,
              { backgroundColor: isDark ? colors.canvas : MOBILE_PALETTE.groupedCanvas },
            ]}
          >
            <View
              style={[
                styles.customRepeatHeader,
                { backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white, borderBottomColor: colors.hairline },
              ]}
            >
              <TouchableOpacity
                onPress={() => setIsCustomRepeatOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.customRepeatCancelText, { color: colors.primary }]}>
                  {getUiExt(locale).cancel}
                </Text>
              </TouchableOpacity>

              <Text style={[styles.customRepeatTitle, { color: colors.text }]}>
                {getUiExt(locale).custom2}
              </Text>

              <TouchableOpacity
                onPress={() => {
                  Haptics.selectionAsync();
                  setRecurrenceConfig({
                    ...customRecConfig,
                    isCustom: true,
                  });
                  setIsCustomRepeatOpen(false);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.customRepeatDoneText, { color: colors.primary }]}>
                  {getUiExt(locale).done}
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.customRepeatScrollContent}>
              <View
                style={[
                  styles.cardBlock,
                  { backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white, borderColor: colors.hairline },
                ]}
              >
                <View style={styles.blockRow}>
                  <Text style={[styles.blockRowLabel, { color: colors.text }]}>
                    {getUiExt(locale).frequency}
                  </Text>
                  <View style={styles.pillsRow}>
                    {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((f) => (
                      <TouchableOpacity
                        key={f}
                        style={[
                          styles.pillBtn,
                          { backgroundColor: isDark ? colors.canvas : MOBILE_PALETTE.borderIos, borderColor: colors.hairline },
                          customRecConfig.frequency === f && [
                            styles.pillBtnActive,
                            { backgroundColor: colors.wash, borderColor: colors.primary },
                          ],
                        ]}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setCustomRecConfig((prev) => ({ ...prev, frequency: f }));
                        }}
                      >
                        <Text
                          style={[
                            styles.pillBtnText,
                            { color: colors.text },
                            customRecConfig.frequency === f && { color: colors.primary, fontWeight: '700' },
                          ]}
                        >
                          {f === 'daily'
                            ? getUiExt(locale).day
                            : f === 'weekly'
                            ? getUiExt(locale).week
                            : f === 'monthly'
                            ? getUiExt(locale).month
                            : getUiExt(locale).year}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={[styles.innerDivider, { backgroundColor: colors.hairline }]} />

                <View style={styles.blockRow}>
                  <Text style={[styles.blockRowLabel, { color: colors.text }]}>
                    {getUiExt(locale).every} {customRecConfig.interval}{' '}
                    {customRecConfig.frequency === 'daily'
                      ? locale === 'en'
                        ? (customRecConfig.interval || 1) > 1
                          ? 'days'
                          : 'day'
                        : 'ngày'
                      : customRecConfig.frequency === 'weekly'
                      ? locale === 'en'
                        ? (customRecConfig.interval || 1) > 1
                          ? 'weeks'
                          : 'week'
                        : 'tuần'
                      : customRecConfig.frequency === 'monthly'
                      ? locale === 'en'
                        ? (customRecConfig.interval || 1) > 1
                          ? 'months'
                          : 'month'
                        : 'tháng'
                      : locale === 'en'
                      ? (customRecConfig.interval || 1) > 1
                        ? 'years'
                        : 'year'
                      : 'năm'}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <TouchableOpacity
                      style={[
                        styles.counterBtn,
                        { backgroundColor: isDark ? colors.canvas : MOBILE_PALETTE.borderIos, borderColor: colors.hairline },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setCustomRecConfig((prev) => ({
                          ...prev,
                          interval: Math.max(1, (prev.interval || 1) - 1),
                        }));
                      }}
                    >
                      <Text style={[styles.counterBtnText, { color: colors.text }]}>-</Text>
                    </TouchableOpacity>
                    <Text style={[styles.counterValue, { color: colors.text }]}>
                      {customRecConfig.interval || 1}
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.counterBtn,
                        { backgroundColor: isDark ? colors.canvas : MOBILE_PALETTE.borderIos, borderColor: colors.hairline },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setCustomRecConfig((prev) => ({
                          ...prev,
                          interval: (prev.interval || 1) + 1,
                        }));
                      }}
                    >
                      <Text style={[styles.counterBtnText, { color: colors.text }]}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {customRecConfig.frequency === 'weekly' && (
                <View
                  style={[
                    styles.cardBlock,
                    { backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white, borderColor: colors.hairline },
                  ]}
                >
                  <View style={{ padding: 12 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: colors.subtle,
                        marginBottom: 10,
                      }}
                    >
                      {getUiExt(locale).repeatOn}
                    </Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      {[1, 2, 3, 4, 5, 6, 7].map((num) => {
                        const isPicked = (customRecConfig.weeklyDays || []).includes(num);
                        const label =
                          locale === 'en'
                            ? WEEKDAY_SHORT_EN[num - 1] || `D${num}`
                            : WEEKDAY_INFO[num]?.short || `T${num}`;
                        return (
                          <TouchableOpacity
                            key={num}
                            style={[
                              styles.weekdayChip,
                              { backgroundColor: isDark ? colors.canvas : MOBILE_PALETTE.borderIos, borderColor: colors.hairline },
                              isPicked && { backgroundColor: colors.primary, borderColor: colors.primary },
                            ]}
                            onPress={() => {
                              Haptics.selectionAsync();
                              const current = customRecConfig.weeklyDays || [];
                              const next = current.includes(num)
                                ? current.filter((x) => x !== num)
                                : [...current, num];
                              setCustomRecConfig((prev) => ({
                                ...prev,
                                weeklyDays: next.length > 0 ? next : [num],
                              }));
                            }}
                          >
                            <Text
                              style={[
                                styles.weekdayChipText,
                                { color: colors.text },
                                isPicked && { color: MOBILE_PALETTE.white, fontWeight: '700' },
                              ]}
                            >
                              {label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        )}

        {/* In-Modal Overlay: Nhắc trước (dùng chung MobileReminderPickerPopup) */}
        <MobileReminderPickerPopup
          visible={isReminderModalOpen}
          inModal
          onClose={() => setIsReminderModalOpen(false)}
          title={getUiExt(locale).reminder}
          closeLabel={getUiExt(locale).close}
          options={reminderOptions}
          selectedValue={reminderMinutes}
          onSelect={(val) => {
            setReminderMinutes(val);
            setIsReminderModalOpen(false);
          }}
        />
      </View>
    </MobileUtilitySheetModal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  backdropTouch: {
    flex: 1,
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  appleNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: MOBILE_PALETTE.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.token_C6C6C8,
  },
  appleNavBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
    minWidth: 44,
  },
  appleNavTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: MOBILE_PALETTE.black,
    textAlign: 'center',
  },
  appleCancelText: {
    fontSize: 16,
    color: CircleColors.light.primary,
    fontWeight: '400',
  },
  appleAddText: {
    fontSize: 16,
    fontWeight: '600',
    color: CircleColors.light.primary,
    textAlign: 'right',
  },
  appleScrollView: {
    padding: 16,
    paddingBottom: 36,
  },
  appleGroupCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  appleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
  },
  appleRowLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: MOBILE_PALETTE.black,
  },
  appleRowValue: {
    fontSize: 15,
    color: MOBILE_PALETTE.textIosMuted,
    fontWeight: '400',
  },
  hairlineDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: MOBILE_PALETTE.borderIos,
    marginLeft: 16,
  },
  appleTitleInput: {
    fontSize: 16,
    color: MOBILE_PALETTE.black,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontWeight: '500',
  },
  appleNotesRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  appleNotesInput: {
    fontSize: 15,
    color: MOBILE_PALETTE.black,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  typePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  formScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  formScrollContent: {
    paddingBottom: 16,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textarea: {
    height: 80,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  timeRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  timeRowLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  timePillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  pillBtnActive: {
    borderWidth: 1,
  },
  pillBtnText: {
    fontSize: 13,
    fontWeight: '500',
  },
  selectorInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  selectorInputText: {
    fontSize: 13,
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  submitBtn: {
    flex: 1.5,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },

  // Inline Picker
  inlinePickerContainer: {
    borderRadius: 12,
    borderWidth: 1,
    paddingBottom: 10,
    marginTop: 6,
    overflow: 'hidden',
  },
  pickerMonthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pickerMonthBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pickerMonthText: {
    fontSize: 15,
    fontWeight: '600',
  },
  pickerArrows: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  pickerArrowBtn: {
    padding: 4,
  },
  pickerBodyContainer: {
    height: 230,
  },
  calendarGrid: {
    paddingHorizontal: 8,
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 4,
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: '600',
    width: 36,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  daySelected: {},
  dayText: {
    fontSize: 14,
  },
  dayTextSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },

  // Wheel Drum-roll
  wheelStage: {
    flexDirection: 'row',
    alignItems: 'center',
    height: WHEEL_VISIBLE_HEIGHT,
    position: 'relative',
    marginHorizontal: 12,
  },
  wheelCenterPill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: WHEEL_PADDING,
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: 10,
    zIndex: 1,
  },
  wheelColumn: {
    flex: 1,
    height: '100%',
    zIndex: 2,
  },
  wheelItem: {
    height: WHEEL_ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelItemText: {
    fontSize: 15,
    fontWeight: '500',
    opacity: 0.65,
  },
  wheelItemTextSelected: {
    fontSize: 16,
    fontWeight: '700',
    opacity: 1,
  },
  wheelDivider: {
    zIndex: 2,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelDividerText: {
    fontSize: 16,
    fontWeight: '700',
  },

  // In-modal Popups
  inModalPopupBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  popupCard: {
    width: '85%',
    maxHeight: '60%',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  popupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  popupTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  popupCloseText: {
    fontSize: 14,
    fontWeight: '600',
  },
  popupList: {
    paddingVertical: 4,
  },
  popupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  popupItemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  popupItemText: {
    fontSize: 14,
  },

  // Custom Repeat Modal
  customRepeatModalContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 30,
  },
  customRepeatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  customRepeatCancelText: {
    fontSize: 15,
  },
  customRepeatTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  customRepeatDoneText: {
    fontSize: 15,
    fontWeight: '700',
  },
  customRepeatScrollContent: {
    padding: 16,
  },
  cardBlock: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
    overflow: 'hidden',
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
  },
  blockRowLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  innerDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 14,
  },
  counterBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterBtnText: {
    fontSize: 16,
    fontWeight: '600',
  },
  counterValue: {
    fontSize: 15,
    fontWeight: '700',
    minWidth: 20,
    textAlign: 'center',
  },
  weekdayChip: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
