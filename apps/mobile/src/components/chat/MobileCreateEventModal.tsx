import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Keyboard,
  Alert,
} from 'react-native';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X,
  Calendar,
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
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { getGlassTheme } from '../../constants/glass-theme';
import { createCalendarEventApi } from '../../services/circle-tools.service';
import { CalendarEventEntity } from '@circle/types';
import { MobileLocationSearchInput } from '../tools/MobileLocationSearchInput';
import { MOBILE_PALETTE } from '../../constants/theme';

import {
  createDefaultRecurrenceConfig,
  serializeRecurrence,
  RecurrenceConfig,
  RecurrenceFrequency,
  getDefaultWeeklyDays,
  getWeekdayNumber,
  getNthOrderFromDate,
  WEEKDAY_INFO,
} from '@circle/shared';

interface MobileCreateEventModalProps {
  visible: boolean;
  onClose: () => void;
  circleId: string;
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
  onEventCreated,
}) => {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const glassTheme = getGlassTheme(isDark, uiStyle);
  const insets = useSafeAreaInsets();
  const { t, locale } = useLanguageStore();

  // Form states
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
      const now = new Date();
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

  // Synchronize hours & minutes drumroll position
  useEffect(() => {
    if (activePickerTarget === 'start_time' || activePickerTarget === 'end_time') {
      const isStart = activePickerTarget === 'start_time';
      const activeH = isStart ? startHour : endHour;
      const activeM = isStart ? startMinute : endMinute;

      const timer = setTimeout(() => {
        pickerHoursScrollRef.current?.scrollTo({
          y: activeH * WHEEL_ITEM_HEIGHT,
          animated: false,
        });
        pickerMinutesScrollRef.current?.scrollTo({
          y: activeM * WHEEL_ITEM_HEIGHT,
          animated: false,
        });
      }, 70);
      return () => clearTimeout(timer);
    }
  }, [activePickerTarget, startHour, startMinute, endHour, endMinute]);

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
      { label: locale === 'en' ? 'Does not repeat' : 'Không lặp lại', value: 'none' },
      { label: locale === 'en' ? 'Daily' : 'Hằng ngày', value: 'daily' },
      { label: locale === 'en' ? 'Weekly' : 'Hằng tuần', value: 'weekly' },
      { label: locale === 'en' ? 'Monthly' : 'Hằng tháng', value: 'monthly' },
      { label: locale === 'en' ? 'Yearly' : 'Hằng năm', value: 'yearly' },
      { label: locale === 'en' ? 'Custom...' : 'Tùy chỉnh...', value: 'custom' },
    ],
    [locale]
  );

  const reminderOptions = useMemo(
    () => [
      { label: locale === 'en' ? 'No reminder' : 'Không nhắc', value: 'none' },
      { label: locale === 'en' ? 'At time of event' : 'Khi sự kiện diễn ra', value: '0' },
      { label: locale === 'en' ? '5 minutes before' : 'Trước 5 phút', value: '5' },
      { label: locale === 'en' ? '15 minutes before' : 'Trước 15 phút', value: '15' },
      { label: locale === 'en' ? '30 minutes before' : 'Trước 30 phút', value: '30' },
      { label: locale === 'en' ? '1 hour before' : 'Trước 1 giờ', value: '60' },
      { label: locale === 'en' ? '2 hours before' : 'Trước 2 giờ', value: '120' },
      { label: locale === 'en' ? '1 day before' : 'Trước 1 ngày', value: '1440' },
      { label: locale === 'en' ? '2 days before' : 'Trước 2 ngày', value: '2880' },
    ],
    [locale]
  );

  const currentRepeatLabel = useMemo(() => {
    if (recurrenceConfig.isCustom) return locale === 'en' ? 'Custom' : 'Tùy chỉnh';
    const opt = repeatOptions.find((o) => o.value === recurrenceConfig.frequency);
    return opt ? opt.label : (locale === 'en' ? 'Does not repeat' : 'Không lặp lại');
  }, [recurrenceConfig, repeatOptions, locale]);

  const currentReminderLabel = useMemo(() => {
    const opt = reminderOptions.find((o) => o.value === reminderMinutes);
    return opt ? opt.label : (locale === 'en' ? '15 minutes before' : 'Trước 15 phút');
  }, [reminderMinutes, reminderOptions, locale]);

  const validateForm = (): string | null => {
    if (!title.trim()) return locale === 'en' ? 'Please enter an event title' : 'Vui lòng nhập tên sự kiện';

    const start = new Date(startDate);
    start.setHours(startHour, startMinute, 0, 0);

    const end = new Date(endDate);
    end.setHours(endHour, endMinute, 0, 0);

    if (end.getTime() <= start.getTime()) {
      return locale === 'en'
        ? 'End time must be after start time'
        : 'Thời gian kết thúc phải sau thời gian bắt đầu';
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
      start.setHours(startHour, startMinute, 0, 0);

      const end = new Date(endDate);
      end.setHours(endHour, endMinute, 0, 0);

      const finalDescription = serializeRecurrence(recurrenceConfig, description);

      let reminderIso: string | undefined = undefined;
      if (reminderMinutes && reminderMinutes !== 'none') {
        const mins = parseInt(reminderMinutes, 10);
        reminderIso = new Date(start.getTime() - mins * 60 * 1000).toISOString();
      }

      const created = await createCalendarEventApi(circleId, {
        eventTitle: title.trim(),
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        location: location.trim() || undefined,
        description: finalDescription || undefined,
        reminderTime: reminderIso,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onEventCreated?.(created);
      onClose();
    } catch (err: any) {
      setFormError(err.message || (locale === 'en' ? 'Could not create event' : 'Không thể tạo sự kiện'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Render Date Picker inline
  const renderDatePicker = (target: 'start' | 'end') => {
    const isStart = target === 'start';
    const targetDate = isStart ? startDate : endDate;
    const setTargetDate = isStart ? setStartDate : setEndDate;

    const daysInMonth = new Date(pickerYear, pickerMonth, 0).getDate();
    const firstDay = new Date(pickerYear, pickerMonth - 1, 1).getDay();
    const leadingEmpty = firstDay === 0 ? 6 : firstDay - 1;
    const todayObj = new Date();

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
        <View style={styles.pickerMonthNav}>
          <TouchableOpacity
            onPress={() => {
              setIsPickerMonthYearOpen((prev) => !prev);
              Haptics.selectionAsync();
            }}
            style={styles.pickerMonthBtn}
            activeOpacity={0.7}
          >
            <Text style={[styles.pickerMonthText, { color: colors.text }]}>
              {locale === 'en'
                ? `${MONTH_NAMES_EN[pickerMonth - 1]} ${pickerYear}`
                : `Tháng ${pickerMonth} ${pickerYear}`}
            </Text>
            {isPickerMonthYearOpen ? (
              <ChevronDown size={15} color={colors.primary} />
            ) : (
              <ChevronRight size={15} color={colors.primary} />
            )}
          </TouchableOpacity>

          {!isPickerMonthYearOpen && (
            <View style={styles.pickerArrows}>
              <TouchableOpacity onPress={handlePickerPrev} style={styles.pickerArrowBtn}>
                <ChevronLeft size={18} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handlePickerNext} style={styles.pickerArrowBtn}>
                <ChevronRight size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.pickerBodyContainer}>
          {isPickerMonthYearOpen ? (
            <View style={styles.wheelStage}>
              <View
                style={[styles.wheelCenterPill, { backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.borderIos }]}
                pointerEvents="none"
              />
              <ScrollView
                ref={pickerMonthScrollRef}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_ITEM_HEIGHT}
                decelerationRate="fast"
                contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
                style={styles.wheelColumn}
                onMomentumScrollEnd={(e) => {
                  const y = e.nativeEvent.contentOffset.y;
                  const idx = Math.min(
                    MONTHS.length - 1,
                    Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT))
                  );
                  setPickerMonthDate(new Date(pickerYear, MONTHS[idx] - 1, 1));
                  Haptics.selectionAsync();
                }}
              >
                {MONTHS.map((m, idx) => {
                  const isSelected = m === pickerMonth;
                  return (
                    <TouchableOpacity
                      key={m}
                      style={styles.wheelItem}
                      activeOpacity={0.7}
                      onPress={() => {
                        pickerMonthScrollRef.current?.scrollTo({
                          y: idx * WHEEL_ITEM_HEIGHT,
                          animated: true,
                        });
                        setPickerMonthDate(new Date(pickerYear, m - 1, 1));
                        Haptics.selectionAsync();
                      }}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          { color: colors.subtle },
                          isSelected && [styles.wheelItemTextSelected, { color: colors.text }],
                        ]}
                      >
                        {locale === 'en' ? MONTH_NAMES_EN[m - 1] : `Tháng ${m}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <ScrollView
                ref={pickerYearScrollRef}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_ITEM_HEIGHT}
                decelerationRate="fast"
                contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
                style={styles.wheelColumn}
                onMomentumScrollEnd={(e) => {
                  const y = e.nativeEvent.contentOffset.y;
                  const idx = Math.min(
                    YEARS.length - 1,
                    Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT))
                  );
                  setPickerMonthDate(new Date(YEARS[idx], pickerMonth - 1, 1));
                  Haptics.selectionAsync();
                }}
              >
                {YEARS.map((y, idx) => {
                  const isSelected = y === pickerYear;
                  return (
                    <TouchableOpacity
                      key={y}
                      style={styles.wheelItem}
                      activeOpacity={0.7}
                      onPress={() => {
                        pickerYearScrollRef.current?.scrollTo({
                          y: idx * WHEEL_ITEM_HEIGHT,
                          animated: true,
                        });
                        setPickerMonthDate(new Date(y, pickerMonth - 1, 1));
                        Haptics.selectionAsync();
                      }}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          { color: colors.subtle },
                          isSelected && [styles.wheelItemTextSelected, { color: colors.text }],
                        ]}
                      >
                        {y}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : (
            <View style={styles.calendarGrid}>
              <View style={styles.weekdaysRow}>
                {(locale === 'en' ? WEEKDAY_SHORT_EN : WEEKDAY_SHORT_VI).map((wd, i) => (
                  <Text key={i} style={[styles.weekdayText, { color: colors.subtle }]}>
                    {wd}
                  </Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {Array.from({ length: leadingEmpty }).map((_, i) => (
                  <View key={`lead-${i}`} style={styles.dayCell} />
                ))}

                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const isSelected =
                    targetDate.getDate() === dayNum &&
                    targetDate.getMonth() + 1 === pickerMonth &&
                    targetDate.getFullYear() === pickerYear;
                  const isToday =
                    todayObj.getDate() === dayNum &&
                    todayObj.getMonth() + 1 === pickerMonth &&
                    todayObj.getFullYear() === pickerYear;

                  return (
                    <TouchableOpacity
                      key={`day-${dayNum}`}
                      style={[
                        styles.dayCell,
                        isSelected && [styles.daySelected, { backgroundColor: colors.primary }],
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        const newD = new Date(pickerYear, pickerMonth - 1, dayNum);
                        setTargetDate(newD);

                        if (isStart) {
                          if (endDate.getTime() < newD.getTime()) {
                            setEndDate(newD);
                          }
                        }
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          { color: colors.text },
                          isToday && !isSelected && { color: colors.primary, fontWeight: '700' },
                          isSelected && styles.dayTextSelected,
                        ]}
                      >
                        {dayNum}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </View>
    );
  };

  // Render Time Picker Drum-roll
  const renderTimePicker = (target: 'start' | 'end') => {
    const isStart = target === 'start';
    const activeHour = isStart ? startHour : endHour;
    const activeMinute = isStart ? startMinute : endMinute;
    const setHour = isStart ? setStartHour : setEndHour;
    const setMinute = isStart ? setStartMinute : setEndMinute;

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
        <View style={styles.wheelStage}>
          <View
            style={[styles.wheelCenterPill, { backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.borderIos }]}
            pointerEvents="none"
          />

          {/* Giờ (00-23) */}
          <ScrollView
            ref={pickerHoursScrollRef}
            showsVerticalScrollIndicator={false}
            snapToInterval={WHEEL_ITEM_HEIGHT}
            decelerationRate="fast"
            contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
            style={styles.wheelColumn}
            onMomentumScrollEnd={(e) => {
              const y = e.nativeEvent.contentOffset.y;
              const idx = Math.min(
                HOURS.length - 1,
                Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT))
              );
              setHour(HOURS[idx]);
              Haptics.selectionAsync();
            }}
          >
            {HOURS.map((h, idx) => {
              const isSelected = h === activeHour;
              return (
                <TouchableOpacity
                  key={h}
                  style={styles.wheelItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    pickerHoursScrollRef.current?.scrollTo({
                      y: idx * WHEEL_ITEM_HEIGHT,
                      animated: true,
                    });
                    setHour(h);
                    Haptics.selectionAsync();
                  }}
                >
                  <Text
                    style={[
                      styles.wheelItemText,
                      { color: colors.subtle },
                      isSelected && [styles.wheelItemTextSelected, { color: colors.text }],
                    ]}
                  >
                    {pad2(h)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.wheelDivider}>
            <Text style={[styles.wheelDividerText, { color: colors.text }]}>:</Text>
          </View>

          {/* Phút (00-59) */}
          <ScrollView
            ref={pickerMinutesScrollRef}
            showsVerticalScrollIndicator={false}
            snapToInterval={WHEEL_ITEM_HEIGHT}
            decelerationRate="fast"
            contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
            style={styles.wheelColumn}
            onMomentumScrollEnd={(e) => {
              const y = e.nativeEvent.contentOffset.y;
              const idx = Math.min(
                MINUTES.length - 1,
                Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT))
              );
              setMinute(MINUTES[idx]);
              Haptics.selectionAsync();
            }}
          >
            {MINUTES.map((m, idx) => {
              const isSelected = m === activeMinute;
              return (
                <TouchableOpacity
                  key={m}
                  style={styles.wheelItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    pickerMinutesScrollRef.current?.scrollTo({
                      y: idx * WHEEL_ITEM_HEIGHT,
                      animated: true,
                    });
                    setMinute(m);
                    Haptics.selectionAsync();
                  }}
                >
                  <Text
                    style={[
                      styles.wheelItemText,
                      { color: colors.subtle },
                      isSelected && [styles.wheelItemTextSelected, { color: colors.text }],
                    ]}
                  >
                    {pad2(m)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    );
  };

  // Render End Repeat Picker
  const renderEndRepeatDatePicker = () => {
    const daysInMonth = new Date(endRepeatPickerYear, endRepeatPickerMonth, 0).getDate();
    const firstDay = new Date(endRepeatPickerYear, endRepeatPickerMonth - 1, 1).getDay();
    const leadingEmpty = firstDay === 0 ? 6 : firstDay - 1;
    const selectedEndD = recurrenceConfig.endDate;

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
        <View style={styles.pickerMonthNav}>
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync();
              setEndRepeatPickerMonthDate(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
              );
            }}
            style={styles.pickerArrowBtn}
          >
            <ChevronLeft size={18} color={colors.primary} />
          </TouchableOpacity>

          <Text style={[styles.pickerMonthText, { color: colors.text }]}>
            {locale === 'en'
              ? `${MONTH_NAMES_EN[endRepeatPickerMonth - 1]} ${endRepeatPickerYear}`
              : `Tháng ${endRepeatPickerMonth} ${endRepeatPickerYear}`}
          </Text>

          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync();
              setEndRepeatPickerMonthDate(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
              );
            }}
            style={styles.pickerArrowBtn}
          >
            <ChevronRight size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.calendarGrid}>
          <View style={styles.weekdaysRow}>
            {(locale === 'en' ? WEEKDAY_SHORT_EN : WEEKDAY_SHORT_VI).map((wd, i) => (
              <Text key={i} style={[styles.weekdayText, { color: colors.subtle }]}>
                {wd}
              </Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {Array.from({ length: leadingEmpty }).map((_, i) => (
              <View key={`end-lead-${i}`} style={styles.dayCell} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const isSelected =
                Boolean(selectedEndD) &&
                selectedEndD?.getDate() === dayNum &&
                selectedEndD?.getMonth() + 1 === endRepeatPickerMonth &&
                selectedEndD?.getFullYear() === endRepeatPickerYear;

              return (
                <TouchableOpacity
                  key={`end-day-${dayNum}`}
                  style={[
                    styles.dayCell,
                    isSelected && [styles.daySelected, { backgroundColor: colors.primary }],
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    const targetD = new Date(endRepeatPickerYear, endRepeatPickerMonth - 1, dayNum);
                    setRecurrenceConfig((prev) => ({
                      ...prev,
                      endType: 'on_date',
                      endDate: targetD,
                    }));
                    setIsEndRepeatPickerOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: colors.text },
                      isSelected && styles.dayTextSelected,
                    ]}
                  >
                    {dayNum}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    );
  };

  const sheetBody = (
    <>
      {/* Header - Chuẩn MobileCreatePollModal */}
      <View style={[styles.headerRow, { borderBottomColor: colors.hairline }]}>
        <View style={styles.headerLeft}>
          <Calendar size={18} color={colors.sage} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t.collab.createEventTitle || (locale === 'en' ? 'Create new event' : 'Tạo sự kiện mới')}
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleClose}
          style={[styles.closeBtn, { backgroundColor: colors.wash }]}
          accessibilityLabel={t.common.close}
        >
          <X size={16} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Error Banner */}
      {formError && (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : MOBILE_PALETTE.dangerBorder,
              borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : MOBILE_PALETTE.token_FCA5A5,
            },
          ]}
        >
          <AlertCircle size={15} color={colors.danger} />
          <Text style={[styles.errorBannerText, { color: colors.danger }]}>{formError}</Text>
        </View>
      )}

      {/* Scrollable Form Content */}
      <ScrollView
        style={styles.formScroll}
        contentContainerStyle={styles.formScrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={dismissKeyboardAndPickers}
      >
        {/* 1. Tiêu đề sự kiện */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            {locale === 'en' ? 'Event title *' : 'Tên sự kiện *'}
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={locale === 'en' ? 'Enter event title...' : 'Nhập tên sự kiện / lịch hẹn...'}
            placeholderTextColor={colors.subtle}
            style={[
              styles.input,
              {
                backgroundColor: isDark ? colors.canvas : colors.wash,
                borderColor: colors.hairline,
                color: colors.text,
              },
            ]}
          />
        </View>

        {/* 2. Địa điểm / Online */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            {locale === 'en' ? 'Location' : 'Địa điểm'}
          </Text>
          <MobileLocationSearchInput
            value={location}
            onChange={setLocation}
            placeholder={locale === 'en' ? 'Add location...' : 'Thêm địa điểm...'}
          />
        </View>

        {/* 3. Thời gian Bắt đầu & Kết thúc */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            {locale === 'en' ? 'Date & time *' : 'Thời gian diễn ra *'}
          </Text>

          {/* Hàng Bắt đầu */}
          <View
            style={[
              styles.timeRowContainer,
              {
                backgroundColor: isDark ? colors.canvas : colors.wash,
                borderColor: colors.hairline,
              },
            ]}
          >
            <Text style={[styles.timeRowLabel, { color: colors.subtle }]}>
              {locale === 'en' ? 'Starts' : 'Bắt đầu'}
            </Text>
            <View style={styles.timePillsRow}>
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
            </View>
          </View>

          {activePickerTarget === 'start_date' && renderDatePicker('start')}
          {activePickerTarget === 'start_time' && renderTimePicker('start')}

          {/* Hàng Kết thúc */}
          <View
            style={[
              styles.timeRowContainer,
              {
                backgroundColor: isDark ? colors.canvas : colors.wash,
                borderColor: colors.hairline,
                marginTop: 8,
              },
            ]}
          >
            <Text style={[styles.timeRowLabel, { color: colors.subtle }]}>
              {locale === 'en' ? 'Ends' : 'Kết thúc'}
            </Text>
            <View style={styles.timePillsRow}>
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
            </View>
          </View>

          {activePickerTarget === 'end_date' && renderDatePicker('end')}
          {activePickerTarget === 'end_time' && renderTimePicker('end')}
        </View>

        {/* 4. Cấu hình Lặp lại (Repeat) */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            {locale === 'en' ? 'Repeat' : 'Lặp lại'}
          </Text>
          <TouchableOpacity
            style={[
              styles.selectorInput,
              {
                backgroundColor: isDark ? colors.canvas : colors.wash,
                borderColor: colors.hairline,
              },
            ]}
            onPress={() => {
              dismissKeyboardAndPickers();
              setIsRepeatModalOpen(true);
              Haptics.selectionAsync();
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.selectorInputText, { color: colors.text }]}>
              {currentRepeatLabel}
            </Text>
            <ChevronRight size={16} color={colors.subtle} />
          </TouchableOpacity>

          {/* Kết thúc lặp (nếu có lặp) */}
          {recurrenceConfig.frequency !== 'none' && (
            <View style={{ marginTop: 8 }}>
              <View
                style={[
                  styles.timeRowContainer,
                  {
                    backgroundColor: isDark ? colors.canvas : colors.wash,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                <Text style={[styles.timeRowLabel, { color: colors.subtle }]}>
                  {locale === 'en' ? 'End repeat' : 'Kết thúc lặp'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    style={[
                      styles.pillBtn,
                      { backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white, borderColor: colors.hairline },
                      isEndRepeatPickerOpen && [
                        styles.pillBtnActive,
                        { backgroundColor: colors.wash, borderColor: colors.primary },
                      ],
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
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
                        !recurrenceConfig.endDate && { color: colors.subtle },
                      ]}
                    >
                      {recurrenceConfig.endDate
                        ? formatDateOnly(recurrenceConfig.endDate)
                        : locale === 'en'
                        ? 'Never'
                        : 'Không giới hạn'}
                    </Text>
                  </TouchableOpacity>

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
                      <X size={15} color={colors.subtle} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {isEndRepeatPickerOpen && renderEndRepeatDatePicker()}
            </View>
          )}
        </View>

        {/* 5. Nhắc nhở */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            {locale === 'en' ? 'Reminder' : 'Nhắc trước'}
          </Text>
          <TouchableOpacity
            style={[
              styles.selectorInput,
              {
                backgroundColor: isDark ? colors.canvas : colors.wash,
                borderColor: colors.hairline,
              },
            ]}
            onPress={() => {
              dismissKeyboardAndPickers();
              setIsReminderModalOpen(true);
              Haptics.selectionAsync();
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.selectorInputText, { color: colors.text }]}>
              {currentReminderLabel}
            </Text>
            <ChevronRight size={16} color={colors.subtle} />
          </TouchableOpacity>
        </View>

        {/* 6. Ghi chú */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            {locale === 'en' ? 'Notes' : 'Ghi chú thêm'}
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={locale === 'en' ? 'Add notes, links, or preparation details...' : 'Thêm ghi chú, tài liệu hoặc nội dung cần chuẩn bị...'}
            placeholderTextColor={colors.subtle}
            multiline
            numberOfLines={3}
            onFocus={dismissKeyboardAndPickers}
            style={[
              styles.input,
              styles.textarea,
              {
                backgroundColor: isDark ? colors.canvas : colors.wash,
                borderColor: colors.hairline,
                color: colors.text,
              },
            ]}
          />
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Footer Submit - Chuẩn MobileCreatePollModal */}
      <View style={[styles.footerRow, { borderTopColor: colors.hairline }]}>
        <TouchableOpacity
          onPress={handleClose}
          disabled={isSubmitting}
          style={[styles.cancelBtn, { borderColor: colors.hairline, backgroundColor: colors.wash }]}
        >
          <Text style={[styles.cancelBtnText, { color: colors.text }]}>
            {t.common.cancel}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isSubmitting}
          style={[styles.submitBtn, { backgroundColor: colors.primary }]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text style={[styles.submitBtnText, { color: colors.onPrimary }]}>
              {locale === 'en' ? 'Create event' : 'Tạo sự kiện'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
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
          backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
          paddingBottom: Math.max(insets.bottom, 20),
        }}
      >
        {sheetBody}

        {/* In-Modal Overlay: Lặp lại */}
        {isRepeatModalOpen && (
          <View style={styles.inModalPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsRepeatModalOpen(false)}
            />
            <View
              style={[
                styles.popupCard,
                {
                  backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <View style={[styles.popupHeader, { borderBottomColor: colors.hairline }]}>
                <Text style={[styles.popupTitle, { color: colors.text }]}>
                  {locale === 'en' ? 'Repeat' : 'Lặp lại'}
                </Text>
                <TouchableOpacity
                  onPress={() => setIsRepeatModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={[styles.popupCloseText, { color: colors.primary }]}>
                    {locale === 'en' ? 'Close' : 'Đóng'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.popupList}>
                {repeatOptions.map((item, idx) => {
                  const isSelected =
                    item.value === 'custom'
                      ? Boolean(recurrenceConfig.isCustom)
                      : !recurrenceConfig.isCustom &&
                        recurrenceConfig.frequency === item.value;

                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.popupItem,
                        idx < repeatOptions.length - 1 && [
                          styles.popupItemBorder,
                          { borderBottomColor: colors.hairline },
                        ],
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setIsRepeatModalOpen(false);

                        if (item.value === 'custom') {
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
                          return;
                        }

                        const nextFreq = item.value as RecurrenceFrequency;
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
                      activeOpacity={0.6}
                    >
                      <Text
                        style={[
                          styles.popupItemText,
                          { color: colors.text },
                          isSelected && { color: colors.primary, fontWeight: '700' },
                        ]}
                      >
                        {item.label}
                      </Text>
                      {isSelected && <Check size={18} color={colors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        )}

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
                  {locale === 'en' ? 'Cancel' : 'Hủy'}
                </Text>
              </TouchableOpacity>

              <Text style={[styles.customRepeatTitle, { color: colors.text }]}>
                {locale === 'en' ? 'Custom' : 'Tùy chỉnh'}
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
                  {locale === 'en' ? 'Done' : 'Xong'}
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
                    {locale === 'en' ? 'Frequency' : 'Chu kỳ'}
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
                            ? locale === 'en'
                              ? 'Day'
                              : 'Ngày'
                            : f === 'weekly'
                            ? locale === 'en'
                              ? 'Week'
                              : 'Tuần'
                            : f === 'monthly'
                            ? locale === 'en'
                              ? 'Month'
                              : 'Tháng'
                            : locale === 'en'
                            ? 'Year'
                            : 'Năm'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={[styles.innerDivider, { backgroundColor: colors.hairline }]} />

                <View style={styles.blockRow}>
                  <Text style={[styles.blockRowLabel, { color: colors.text }]}>
                    {locale === 'en' ? 'Every' : 'Mỗi'} {customRecConfig.interval}{' '}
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
                      {locale === 'en' ? 'REPEAT ON' : 'LẶP LẠI VÀO'}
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

        {/* In-Modal Overlay: Nhắc trước */}
        {isReminderModalOpen && (
          <View style={styles.inModalPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsReminderModalOpen(false)}
            />
            <View
              style={[
                styles.popupCard,
                {
                  backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <View style={[styles.popupHeader, { borderBottomColor: colors.hairline }]}>
                <Text style={[styles.popupTitle, { color: colors.text }]}>
                  {locale === 'en' ? 'Reminder' : 'Nhắc trước'}
                </Text>
                <TouchableOpacity
                  onPress={() => setIsReminderModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={[styles.popupCloseText, { color: colors.primary }]}>
                    {locale === 'en' ? 'Close' : 'Đóng'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.popupList}>
                {reminderOptions.map((item, idx) => {
                  const isSelected = item.value === reminderMinutes;
                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.popupItem,
                        idx < reminderOptions.length - 1 && [
                          styles.popupItemBorder,
                          { borderBottomColor: colors.hairline },
                        ],
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setReminderMinutes(item.value);
                        setIsReminderModalOpen(false);
                      }}
                      activeOpacity={0.6}
                    >
                      <Text
                        style={[
                          styles.popupItemText,
                          { color: colors.text },
                          isSelected && { color: colors.primary, fontWeight: '700' },
                        ]}
                      >
                        {item.label}
                      </Text>
                      {isSelected && <Check size={18} color={colors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        )}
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
