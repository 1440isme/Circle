import { MobileLoadingIndicator } from '../common/MobileLoadingIndicator';
import { MobilePill, MobilePillGroup, MobilePillSegment } from '../common/MobilePill';
import { useAuthStore } from '../../stores/auth.store';
import { useCircleStore } from '../../stores/circle.store';
import { useThemeStore } from '../../stores/theme.store';
import { CircleColors } from '../../constants/theme';
import { useLanguageStore } from '../../stores/language.store';
import { MobileActionChoiceModal } from '../ui/MobileActionChoiceModal';
import { MobileUtilityHeader, MobileUtilityIconButton } from '../common/MobileUtilityHeader';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import { MobileLocationSearchInput } from './MobileLocationSearchInput';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { webUserRadius } from '../ui/control-styles';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
  ActivityIndicator,
  Modal,
  Alert,
  Linking,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Animated,
  Switch,
} from 'react-native';
import { Avatar } from '../ui/Avatar';
import { Text, TextInput } from '../ui/UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Calendar as CalendarIcon,
  ArrowLeft,
  Plus,
  Minus,
  Clock,
  MapPin,
  Trash2,
  Pencil,
  MoreVertical,
  MoreHorizontal,
  Ban,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Bell,
  CalendarDays,
  AlertCircle,
  Check,
  Search,
  Info,
  HelpCircle,
  Users,
  Repeat,
  MessageSquareShare,
  Sparkles,
} from 'lucide-react-native';
import {
  getCalendarEventsApi,
  createCalendarEventApi,
  updateCalendarEventApi,
  cancelCalendarEventApi,
  deleteCalendarEventApi,
  respondCalendarEventRsvpApi,
  shareCalendarEventToChatApi,
} from '../../services/circle-tools.service';
import { getSocket } from '../../services/socket';
import { CalendarEventEntity, CalendarEventRsvpEntity, CalendarEventType, EventRsvpStatus } from '@circle/types';
import { MOBILE_PALETTE } from '../../constants/theme';

import {
  RecurrenceFrequency,
  NthWeekdayOrder,
  MonthlyType,
  YearlyType,
  RecurrenceEndType,
  OccurrenceException,
  RecurrenceStage,
  RecurrenceConfig,
  WEEKDAY_INFO,
  NTH_ORDER_INFO,
  getWeekdayNumber,
  getDefaultWeeklyDays,
  getNthOrderFromDate,
  formatRecurrenceSummary,
  createDefaultRecurrenceConfig,
  formatDateKey,
  parseDateKey,
  serializeRecurrence,
  parseEventRecurrence,
  isEventOccurringOnDate,
  isEventCancelledOnDate,
  formatEventTimeForDate,
  getNextOrPrevOccurrence,
  resolveEventOccurrence,
  resolveEventOccurrencesForDate,
  buildThisAndFollowingEventStages,
  getMatchingStagesForDate,
  getActiveStageForDate,
  isRecurrenceRuleChanged,
  buildMonthEventsMap,
  type CalendarEventOccurrence, locales, getUiExt } from '@circle/shared';

export type {
  RecurrenceFrequency,
  NthWeekdayOrder,
  MonthlyType,
  YearlyType,
  RecurrenceEndType,
  OccurrenceException,
  RecurrenceStage,
  RecurrenceConfig,
};
export {
  WEEKDAY_INFO,
  NTH_ORDER_INFO,
  formatRecurrenceSummary,
  createDefaultRecurrenceConfig,
  formatDateKey,
  serializeRecurrence,
  parseEventRecurrence,
  isEventOccurringOnDate,
  isEventCancelledOnDate,
  formatEventTimeForDate,
  getNextOrPrevOccurrence,
  resolveEventOccurrence,
  resolveEventOccurrencesForDate,
  buildThisAndFollowingEventStages,
};

const isLocationUrl = (loc?: string | null): boolean => {
  if (!loc) return false;
  return /(https?:\/\/[^\s]+|(?:meet\.google\.com|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps)\/[^\s]+)/i.test(loc);
};

const extractLocationUrl = (loc?: string | null): string | null => {
  if (!loc) return null;
  const match = loc.match(/(https?:\/\/[^\s]+|(?:meet\.google\.com|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps)\/[^\s]+)/i);
  if (!match) return null;
  return match[0].startsWith('http') ? match[0] : `https://${match[0]}`;
};

const cleanLocationText = (loc?: string | null, locale: 'vi' | 'en' = 'vi'): string => {
  if (!loc) return '';
  const cleaned = loc.replace(/https?:\/\/[^\s]+/g, '').trim().replace(/\s*[-–—:]+\s*$/g, '').trim();
  if (!cleaned) {
    if (/meet\.google\.com/i.test(loc)) return 'Google Meet';
    if (/zoom\.us/i.test(loc)) return 'Zoom Meeting';
    if (/maps/i.test(loc)) return getUiExt(locale).mapLocation;
    return getUiExt(locale).viewLink;
  }
  return cleaned;
};

const pad2 = (n: number) => String(n).padStart(2, '0');

const formatDateOnly = (d: Date) => {
  const day = pad2(d.getDate());
  const month = pad2(d.getMonth() + 1);
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const formatAppleDate = (d: Date, locale: 'vi' | 'en' = 'vi') => {
  if (locale === 'en') {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return `${d.getDate()} thg ${d.getMonth() + 1}, ${d.getFullYear()}`;
};

const formatTimeOnly = (h: number, m: number) => {
  return `${pad2(h)}:${pad2(m)}`;
};

const formatDateTimeDisplay = (d: Date, h: number, m: number) => {
  const day = pad2(d.getDate());
  const month = pad2(d.getMonth() + 1);
  const year = d.getFullYear();
  const hour = pad2(h);
  const min = pad2(m);
  return `${day}/${month}/${year} ${hour}:${min}`;
};

const createDateFromParts = (d: Date, h: number, m: number): Date => {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0);
};

const START_YEAR = 1950;
const END_YEAR = 2100;
const YEAR_SECTION_HEIGHT = 614;
const MAX_YEAR_SCROLL_RETRIES = 3;
const MONTH_INDICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINI_WEEKDAY_CHARS_VI = ['C', '2', '3', '4', '5', '6', '7'];
const MINI_WEEKDAY_CHARS_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const EN_MONTH_NAMES = [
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
const EN_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const getWeekdayHeaders = (locale: 'vi' | 'en' = 'vi') =>
  locale === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const getMonthNames = (locale: 'vi' | 'en' = 'vi') =>
  locale === 'en'
    ? EN_MONTH_NAMES
    : Array.from({ length: 12 }, (_, i) => `Tháng ${String(i + 1).padStart(2, '0')}`);

const EN_WEEKDAY_SHORT: Record<number, string> = {
  1: 'Sun',
  2: 'Mon',
  3: 'Tue',
  4: 'Wed',
  5: 'Thu',
  6: 'Fri',
  7: 'Sat',
};
const EN_WEEKDAY_FULL: Record<number, string> = {
  1: 'Sunday',
  2: 'Monday',
  3: 'Tuesday',
  4: 'Wednesday',
  5: 'Thursday',
  6: 'Friday',
  7: 'Saturday',
};
const EN_NTH_ORDER: Record<NthWeekdayOrder, string> = {
  first: 'first',
  second: 'second',
  third: 'third',
  fourth: 'fourth',
  last: 'last',
};

const formatLocalizedRecurrenceSummary = (config: RecurrenceConfig, locale: 'vi' | 'en' = 'vi'): string => {
  if (locale !== 'en') return formatRecurrenceSummary(config);
  if (config.frequency === 'none') return 'Does not repeat';
  const interval = Math.max(1, config.interval || 1);
  if (config.frequency === 'daily') {
    return interval === 1 ? 'Daily' : `Every ${interval} days`;
  }
  if (config.frequency === 'weekly') {
    const days = Array.isArray(config.weeklyDays) ? [...config.weeklyDays] : [];
    const daysStr = days
      .sort((a, b) => a - b)
      .map((d) => EN_WEEKDAY_SHORT[d] || `D${d}`)
      .join(', ');
    const base = interval === 1 ? 'Weekly' : `Every ${interval} weeks`;
    return daysStr ? `${base} on ${daysStr}` : base;
  }
  if (config.frequency === 'monthly') {
    const base = interval === 1 ? 'Monthly' : `Every ${interval} months`;
    if (config.monthlyType === 'nth_weekday') {
      const ord = EN_NTH_ORDER[config.monthlyNthOrder || 'first'];
      const wd = EN_WEEKDAY_FULL[config.monthlyNthWeekday || 2];
      return `${base} on the ${ord} ${wd}`;
    }
    return `${base} on day ${config.monthlyDay || 1}`;
  }
  if (config.frequency === 'yearly') {
    const base = interval === 1 ? 'Yearly' : `Every ${interval} years`;
    if (config.yearlyType === 'nth_weekday') {
      const ord = EN_NTH_ORDER[config.yearlyNthOrder || 'first'];
      const wd = EN_WEEKDAY_FULL[config.yearlyNthWeekday || 2];
      const mName = EN_MONTH_NAMES[(config.yearlyNthMonth || 1) - 1] || 'January';
      return `${base} on the ${ord} ${wd} of ${mName}`;
    }
    const mName = EN_MONTH_NAMES[(config.yearlyMonth || 1) - 1] || 'January';
    return `${base} on ${mName} ${config.yearlyDay || 1}`;
  }
  return 'Does not repeat';
};
const EMPTY_SLOTS_POOL = Array.from({ length: 7 }, (_, i) => i);
const DAY_NUMBERS_POOL = Array.from({ length: 31 }, (_, i) => i + 1);
const yearKeyExtractor = (item: number) => String(item);
const getYearItemLayout = (_: ArrayLike<number> | null | undefined, index: number) => ({
  length: YEAR_SECTION_HEIGHT,
  offset: YEAR_SECTION_HEIGHT * index,
  index,
});

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i); // 00 - 59
const YEARS = Array.from({ length: END_YEAR - START_YEAR + 1 }, (_, i) => START_YEAR + i); // 1950 - 2100

const WHEEL_ITEM_HEIGHT = 38;
const WHEEL_VISIBLE_HEIGHT = 228;
const WHEEL_PADDING = (WHEEL_VISIBLE_HEIGHT - WHEEL_ITEM_HEIGHT) / 2; // 95px

const getRepeatOptions = (locale: 'vi' | 'en' = 'vi') => [
  { label: getUiExt(locale).doesNotRepeat, value: 'none' },
  { label: getUiExt(locale).daily, value: 'daily' },
  { label: getUiExt(locale).weekly, value: 'weekly' },
  { label: getUiExt(locale).monthly, value: 'monthly' },
  { label: getUiExt(locale).yearly, value: 'yearly' },
  { label: getUiExt(locale).custom, value: 'custom' },
];

const getReminderOptions = (locale: 'vi' | 'en' = 'vi') => [
  { label: getUiExt(locale).noReminder, value: 'none' },
  { label: getUiExt(locale).atTimeOfEvent, value: '0' },
  { label: getUiExt(locale).n5MinutesBefore, value: '5' },
  { label: getUiExt(locale).n15MinutesBefore, value: '15' },
  { label: getUiExt(locale).n30MinutesBefore, value: '30' },
  { label: getUiExt(locale).n1HourBefore, value: '60' },
  { label: getUiExt(locale).n2HoursBefore, value: '120' },
  { label: getUiExt(locale).n1DayBefore, value: '1440' },
  { label: getUiExt(locale).n2DaysBefore, value: '2880' },
];

// =============================================================================
// SUB-COMPONENTS TỐI ƯU HIỆU NĂNG CHO LƯỚI THÁNG (HIGH-PERFORMANCE MEMOIZED CELLS)
// =============================================================================

interface DayCellProps {
  dayNum: number;
  isSelected: boolean;
  isToday: boolean;
  dotsCount: number;
  isDark?: boolean;
  onPress: () => void;
}

const DayCell = React.memo<DayCellProps>(
  ({ dayNum, isSelected, isToday, dotsCount, isDark, onPress }) => {
    return (
      <TouchableOpacity
        style={styles.appleMonthDayCell}
        activeOpacity={0.7}
        onPress={onPress}
      >
        <View
          style={[
            styles.appleMonthDayCircle,
            isSelected &&
              (isToday
                ? styles.appleMonthDayCircleTodaySelected
                : (isDark ? styles.appleMonthDayCircleSelectedDark : styles.appleMonthDayCircleSelected)),
          ]}
        >
          <Text
            style={[
              styles.appleMonthDayText,
              isDark && !isSelected && styles.appleMonthDayTextDark,
              isToday && !isSelected && styles.appleMonthDayTextToday,
              isSelected && (isDark && !isToday ? styles.appleMonthDayTextSelectedDark : styles.appleMonthDayTextSelected),
            ]}
          >
            {dayNum}
          </Text>
        </View>

        {/* Chấm sự kiện (1 sự kiện = 1 chấm, tối đa 5 chấm) */}
        <View style={styles.appleMonthEventDotsContainer}>
          {Array.from({ length: dotsCount }).map((_, dotIdx) => (
            <View
              key={`dot-${dotIdx}`}
              style={[
                styles.appleMonthEventDot,
                isDark && styles.appleMonthEventDotDark,
                isSelected && !isToday && (isDark ? styles.appleMonthEventDotSelectedDark : styles.appleMonthEventDotSelected),
              ]}
            />
          ))}
        </View>
      </TouchableOpacity>
    );
  },
  (prev, next) => {
    return (
      prev.dayNum === next.dayNum &&
      prev.isSelected === next.isSelected &&
      prev.isToday === next.isToday &&
      prev.dotsCount === next.dotsCount &&
      prev.isDark === next.isDark
    );
  },
);

interface MonthPageBlockProps {
  item: { year: number; month: number; key: string };
  selectedDate: Date;
  activeMonthEventsCountMap: Record<number, number>;
  activeViewMonth: number;
  activeViewYear: number;
  isDark?: boolean;
  onSelectDay: (year: number, month: number, dayNum: number) => void;
}

const MonthPageBlock = React.memo<MonthPageBlockProps>(
  ({
    item,
    selectedDate,
    activeMonthEventsCountMap,
    activeViewMonth,
    activeViewYear,
    isDark,
    onSelectDay,
  }) => {
    const itemYear = item.year;
    const itemMonth = item.month;
    const itemDaysInMonth = new Date(itemYear, itemMonth, 0).getDate();
    const itemFirstDay = new Date(itemYear, itemMonth - 1, 1).getDay();
    const totalSlots = 42;
    const trailingEmpty = totalSlots - (itemFirstDay + itemDaysInMonth);
    const now = new Date();
    const isCurrentViewMonth = itemMonth === activeViewMonth && itemYear === activeViewYear;

    return (
      <View style={styles.monthPageBlock}>
        {/* Lưới ngày 7 cột x 6 hàng cố định không hiển thị chữ tháng năm ở góc */}
        <View style={[styles.appleMainMonthGrid, isDark && styles.appleMainMonthGridDark]}>
          {Array.from({ length: itemFirstDay }).map((_, i) => (
            <View key={`empty-lead-${item.key}-${i}`} style={styles.appleMonthEmptyDayCell} />
          ))}

          {Array.from({ length: itemDaysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const isSelected =
              selectedDate.getDate() === dayNum &&
              selectedDate.getMonth() + 1 === itemMonth &&
              selectedDate.getFullYear() === itemYear;

            const isToday =
              now.getDate() === dayNum &&
              now.getMonth() + 1 === itemMonth &&
              now.getFullYear() === itemYear;

            const dayEventsCount = isCurrentViewMonth
              ? activeMonthEventsCountMap[dayNum] || 0
              : 0;
            const dotsCount = Math.min(dayEventsCount, 5);

            return (
              <DayCell
                key={`day-${item.key}-${dayNum}`}
                dayNum={dayNum}
                isSelected={isSelected}
                isToday={isToday}
                dotsCount={dotsCount}
                isDark={isDark}
                onPress={() => onSelectDay(itemYear, itemMonth, dayNum)}
              />
            );
          })}

          {/* Bù các ô trống cuối tháng để mọi tháng đều đúng 6 hàng */}
          {Array.from({ length: Math.max(0, trailingEmpty) }).map((_, i) => (
            <View key={`empty-trail-${item.key}-${i}`} style={styles.appleMonthEmptyDayCell} />
          ))}
        </View>
      </View>
    );
  },
  (prev, next) => {
    if (prev.isDark !== next.isDark) {
      return false;
    }
    const prevYear = prev.selectedDate.getFullYear();
    const prevMonth = prev.selectedDate.getMonth() + 1;
    const nextYear = next.selectedDate.getFullYear();
    const nextMonth = next.selectedDate.getMonth() + 1;

    const affectsPrev = prevYear === prev.item.year && prevMonth === prev.item.month;
    const affectsNext = nextYear === next.item.year && nextMonth === next.item.month;

    if (affectsPrev || affectsNext) {
      return false;
    }

    if (prev.activeViewMonth !== next.activeViewMonth || prev.activeViewYear !== next.activeViewYear) {
      if (prev.item.month === next.activeViewMonth && prev.item.year === next.activeViewYear) {
        return false;
      }
      if (prev.item.month === prev.activeViewMonth && prev.item.year === prev.activeViewYear) {
        return false;
      }
    }

    if (prev.activeMonthEventsCountMap !== next.activeMonthEventsCountMap) {
      if (prev.item.month === next.activeViewMonth && prev.item.year === next.activeViewYear) {
        return false;
      }
    }

    return true;
  },
);

interface YearSectionBlockProps {
  itemYear: number;
  todayYear: number;
  todayMonth: number;
  todayDay: number;
  isDark?: boolean;
  locale?: 'vi' | 'en';
  onSelectMonth: (year: number, month: number) => void;
}

const YearSectionBlock = React.memo<YearSectionBlockProps>(
  ({ itemYear, todayYear, todayMonth, todayDay, isDark, locale = 'vi', onSelectMonth }) => {
    const isThisYear = todayYear === itemYear;
    const miniWeekdayChars = locale === 'en' ? MINI_WEEKDAY_CHARS_EN : MINI_WEEKDAY_CHARS_VI;

    return (
      <View style={styles.yearSectionContainer}>
        {/* Tiêu đề Năm to đậm */}
        <Text
          allowFontScaling={false}
          style={[styles.yearSectionTitle, isDark && styles.yearSectionTitleDark]}
        >
          {itemYear}
        </Text>

        {/* Lưới 12 tháng thu nhỏ (3 cột x 4 hàng) */}
        <View style={styles.yearGridContainer}>
          {MONTH_INDICES.map((m) => {
            const daysInM = new Date(itemYear, m, 0).getDate();
            const firstDayM = new Date(itemYear, m - 1, 1).getDay();
            const isCurrentMonthOfToday = isThisYear && todayMonth === m;

            return (
              <TouchableOpacity
                key={`year-${itemYear}-m-${m}`}
                style={[
                  styles.miniMonthBox,
                  isDark && styles.miniMonthBoxDark,
                  isCurrentMonthOfToday &&
                    (isDark ? styles.miniMonthBoxActiveDark : styles.miniMonthBoxActive),
                ]}
                activeOpacity={0.7}
                onPress={() => onSelectMonth(itemYear, m)}
              >
                <Text
                  allowFontScaling={false}
                  style={[
                    styles.miniMonthName,
                    isDark && styles.miniMonthNameDark,
                    isCurrentMonthOfToday && styles.miniMonthNameActive,
                  ]}
                >
                  {locale === 'en' ? EN_MONTH_SHORT[m - 1] : `Tháng ${m}`}
                </Text>

                {/* Mini Weekday */}
                <View style={styles.miniWeekdaysHeader}>
                  {miniWeekdayChars.map((d, di) => (
                    <Text
                      key={di}
                      allowFontScaling={false}
                      style={[
                        styles.miniWeekdayChar,
                        isDark && styles.miniWeekdayCharDark,
                        di === 0 && { color: MOBILE_PALETTE.danger },
                      ]}
                    >
                      {d}
                    </Text>
                  ))}
                </View>

                {/* Mini Days Grid */}
                <View style={styles.miniDaysGrid}>
                  {EMPTY_SLOTS_POOL.slice(0, firstDayM).map((ei) => (
                    <View key={`empty-${itemYear}-${m}-${ei}`} style={styles.miniDayCell} />
                  ))}
                  {DAY_NUMBERS_POOL.slice(0, daysInM).map((dNum) => {
                    const isDToday = isCurrentMonthOfToday && todayDay === dNum;

                    return (
                      <View key={`d-${itemYear}-${m}-${dNum}`} style={styles.miniDayCell}>
                        <Text
                          allowFontScaling={false}
                          style={[
                            styles.miniDayNumText,
                            isDark && styles.miniDayNumTextDark,
                            isDToday && styles.miniDayNumToday,
                          ]}
                        >
                          {dNum}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  },
);

interface MobileCalendarViewProps {
  notificationEventId?: string;
  notificationEventStart?: string;
  circleId: string;
  onBack?: () => void;
  onRegisterBack?: (handler: (() => boolean) | null) => void;
}

export const MobileCalendarView: React.FC<MobileCalendarViewProps> = ({ circleId, onBack, onRegisterBack, notificationEventId, notificationEventStart }) => {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const { t, locale } = useLanguageStore();
  const [currentDate, setCurrentDate] = useState(() => {
    const date = notificationEventStart ? new Date(notificationEventStart) : new Date();
    return Number.isNaN(date.getTime()) ? new Date() : date;
  });
  const [selectedDate, setSelectedDate] = useState<Date>(currentDate);
  const [events, setEvents] = useState<CalendarEventEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Add event modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [showTypePickerModal, setShowTypePickerModal] = useState(false);
  const [calendarType, setCalendarType] = useState<CalendarEventType>(CalendarEventType.EVENT);
  const [isAllDay, setIsAllDay] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventEntity | null>(null);
  const [detailEvent, setDetailEvent] = useState<CalendarEventEntity | null>(null);
  const [detailOccurrenceDate, setDetailOccurrenceDate] = useState<Date | null>(null);
  const lastNotificationKey = useRef<string | null>(null);

  useEffect(() => {
    if (!notificationEventStart) return;
    const parsed = new Date(notificationEventStart);
    if (Number.isNaN(parsed.getTime())) return;
    setCurrentDate((prev) =>
      prev.getFullYear() === parsed.getFullYear() && prev.getMonth() === parsed.getMonth()
        ? prev
        : parsed,
    );
    setSelectedDate(parsed);
  }, [notificationEventStart]);

  useEffect(() => {
    const key = notificationEventId ? `${notificationEventId}:${notificationEventStart || ''}` : null;
    if (!notificationEventId || !key || lastNotificationKey.current === key) return;
    const target = events.find((event) => event.id === notificationEventId);
    if (target) {
      lastNotificationKey.current = key;
      const parsedStart = notificationEventStart ? new Date(notificationEventStart) : null;
      const occDate = parsedStart && !Number.isNaN(parsedStart.getTime()) ? parsedStart : null;
      if (occDate) {
        setDetailOccurrenceDate(occDate);
        setDetailEvent(resolveEventOccurrence(target, occDate));
      } else {
        setDetailOccurrenceDate(null);
        setDetailEvent(target);
      }
    }
  }, [events, notificationEventId, notificationEventStart]);
  const [editingOccurrenceDate, setEditingOccurrenceDate] = useState<Date | null>(null);

  useEffect(() => {
    if (onRegisterBack) {
      if (detailEvent) {
        onRegisterBack(() => {
          setDetailEvent(null);
          setDetailOccurrenceDate(null);
          return true;
        });
      } else if (isAddModalOpen) {
        onRegisterBack(() => {
          setIsAddModalOpen(false);
          setEditingEvent(null);
          setEditingOccurrenceDate(null);
          return true;
        });
      } else {
        onRegisterBack(null);
      }
    }
    return () => onRegisterBack?.(null);
  }, [detailEvent, isAddModalOpen, onRegisterBack]);
  const [isYearView, setIsYearView] = useState(false);
  const [calendarTab, setCalendarTab] = useState<'month' | 'upcoming'>('month');
  const [isViewModeModalOpen, setIsViewModeModalOpen] = useState(false);
  const [isSharingToChat, setIsSharingToChat] = useState<string | null>(null);

  // Search State & All Events for Search
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [allSearchEvents, setAllSearchEvents] = useState<CalendarEventEntity[]>([]);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const searchSlideAnim = useRef(new Animated.Value(-20)).current;

  // Phân trang lịch trình theo số lượng sự kiện: ban đầu 5 sự kiện cũ + 15 sự kiện mới, mỗi lần tải thêm +10 sự kiện
  const [schedulePastLimit, setSchedulePastLimit] = useState(5);
  const [scheduleFutureLimit, setScheduleFutureLimit] = useState(15);
  const [isLoadingMorePast, setIsLoadingMorePast] = useState(false);
  const [isLoadingMoreFuture, setIsLoadingMoreFuture] = useState(false);
  const scheduleScrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const groupLayoutsRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 250);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Scope confirmation modals (đồng bộ 100% UX với Web cho Lưu/Sửa, Xóa, Hủy)
  const [showScopeModal, setShowScopeModal] = useState(false);
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    event: CalendarEventEntity | null;
    occDate: Date | null;
  }>({ isOpen: false, event: null, occDate: null });
  const [cancelModalState, setCancelModalState] = useState<{
    isOpen: boolean;
    event: CalendarEventEntity | null;
    occDate: Date | null;
  }>({ isOpen: false, event: null, occDate: null });
  const [restoreModalState, setRestoreModalState] = useState<{
    isOpen: boolean;
    event: CalendarEventEntity | null;
    occDate: Date | null;
  }>({ isOpen: false, event: null, occDate: null });

  const handleShareToChat = useCallback(
    async (eventId: string) => {
      try {
        setIsSharingToChat(eventId);
        Haptics.selectionAsync();
        await shareCalendarEventToChatApi(circleId, eventId);
        Alert.alert(t.collab.shareToChatSuccess);
      } catch (err: any) {
        Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotShareEventTo));
      } finally {
        setIsSharingToChat(null);
      }
    },
    [circleId],
  );

  const MONTH_PAGE_HEIGHT = 276;

  // Dải tháng hiển thị cuộn lướt theo từng tháng (1950 - 2100, ảo hóa bằng FlatList)
  const MONTHS_RANGE = useMemo(() => {
    const list: { year: number; month: number; key: string }[] = [];
    for (let y = START_YEAR; y <= END_YEAR; y++) {
      for (let m = 1; m <= 12; m++) {
        list.push({ year: y, month: m, key: `${y}-${m}` });
      }
    }
    return list;
  }, []);

  // Dải năm hiển thị trong Year View (1950 - 2100, ảo hóa bằng FlatList)
  const YEARS_RANGE = YEARS;

  const monthScrollRef = useRef<FlatList<any>>(null);
  const yearScrollRef = useRef<FlatList<number>>(null);
  const yearScrollRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const yearScrollFailCountRef = useRef(0);
  const isInitialScrollDoneRef = useRef(false);

  const initialMonthIndex = useMemo(() => {
    const now = new Date();
    const idx = MONTHS_RANGE.findIndex(
      (it) => it.year === now.getFullYear() && it.month === now.getMonth() + 1,
    );
    return idx !== -1 ? idx : 0;
  }, [MONTHS_RANGE]);

  const scrollToMonth = useCallback(
    (targetYear: number, targetMonth: number, animated = true) => {
      const idx = MONTHS_RANGE.findIndex(
        (it) => it.year === targetYear && it.month === targetMonth,
      );
      if (idx !== -1 && monthScrollRef.current) {
        if (animated) {
          isInitialScrollDoneRef.current = false;
        }
        monthScrollRef.current.scrollToOffset({ offset: idx * MONTH_PAGE_HEIGHT, animated });
        if (animated) {
          setTimeout(() => {
            isInitialScrollDoneRef.current = true;
          }, 350);
        }
      }
    },
    [MONTHS_RANGE],
  );

  const scrollToYear = useCallback(
    (targetYear: number, animated = true, attempt = 0) => {
      const idx = targetYear - START_YEAR;
      if (idx < 0 || idx >= YEARS_RANGE.length) return;

      if (!yearScrollRef.current) {
        if (attempt < MAX_YEAR_SCROLL_RETRIES) {
          if (yearScrollRetryTimerRef.current) {
            clearTimeout(yearScrollRetryTimerRef.current);
          }
          yearScrollRetryTimerRef.current = setTimeout(() => {
            scrollToYear(targetYear, animated, attempt + 1);
          }, 60);
        }
        return;
      }

      yearScrollFailCountRef.current = 0;
      yearScrollRef.current.scrollToIndex({
        index: idx,
        animated,
        viewPosition: 0,
      });
    },
    [YEARS_RANGE.length],
  );

  const handleYearScrollToIndexFailed = useCallback(
    (info: { index: number; highestMeasuredFrameIndex: number; averageItemLength: number }) => {
      if (yearScrollFailCountRef.current >= MAX_YEAR_SCROLL_RETRIES) {
        return;
      }
      yearScrollFailCountRef.current += 1;
      if (yearScrollRetryTimerRef.current) {
        clearTimeout(yearScrollRetryTimerRef.current);
      }
      yearScrollRetryTimerRef.current = setTimeout(() => {
        yearScrollRef.current?.scrollToOffset({
          offset: info.index * YEAR_SECTION_HEIGHT,
          animated: false,
        });
      }, 50);
    },
    [],
  );

  const handleMonthScrollEnd = useCallback(
    (e: any) => {
      if (!isInitialScrollDoneRef.current) return;
      const scrollY = e.nativeEvent.contentOffset.y;
      const pageIndex = Math.min(
        MONTHS_RANGE.length - 1,
        Math.max(0, Math.round(scrollY / MONTH_PAGE_HEIGHT)),
      );
      const item = MONTHS_RANGE[pageIndex];
      if (
        item &&
        (item.year !== currentDate.getFullYear() ||
          item.month !== currentDate.getMonth() + 1)
      ) {
        setCurrentDate(new Date(item.year, item.month - 1, 1));
        Haptics.selectionAsync();
      }
    },
    [MONTHS_RANGE, currentDate],
  );

  const handleSelectDay = useCallback(
    (itemYear: number, itemMonth: number, dayNum: number) => {
      const newSel = new Date(itemYear, itemMonth - 1, dayNum);
      setSelectedDate(newSel);
      if (itemMonth !== (currentDate.getMonth() + 1) || itemYear !== currentDate.getFullYear()) {
        setCurrentDate(new Date(itemYear, itemMonth - 1, 1));
      }
      Haptics.selectionAsync();
    },
    [currentDate],
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState('15');
  const [recurrenceConfig, setRecurrenceConfig] = useState<RecurrenceConfig>(() =>
    createDefaultRecurrenceConfig(new Date()),
  );
  const [isRecurrenceModified, setIsRecurrenceModified] = useState(false);

  const hasRecurrenceRuleChanged = useMemo(() => {
    if (!editingEvent) return isRecurrenceModified;
    const initialRec = parseEventRecurrence(editingEvent.description).recurrenceConfig;
    return isRecurrenceModified || isRecurrenceRuleChanged(initialRec, recurrenceConfig);
  }, [editingEvent, isRecurrenceModified, recurrenceConfig]);
  const [isRepeatModalOpen, setIsRepeatModalOpen] = useState(false);
  const [isCustomRepeatOpen, setIsCustomRepeatOpen] = useState(false);
  const [customRecConfig, setCustomRecConfig] = useState<RecurrenceConfig>(() =>
    createDefaultRecurrenceConfig(new Date()),
  );
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [isQuickReminderModalOpen, setIsQuickReminderModalOpen] = useState(false);
  // Detail screen enhancements
  const [isDetailPollModalOpen, setIsDetailPollModalOpen] = useState(false);
  const [isAttendeesModalOpen, setIsAttendeesModalOpen] = useState(false);
  const [isRecurrenceNavModalOpen, setIsRecurrenceNavModalOpen] = useState(false);
  const [isDetailMenuOpen, setIsDetailMenuOpen] = useState(false);
  const [selectedAttendeeTab, setSelectedAttendeeTab] = useState<'yes' | 'maybe' | 'no'>('yes');

  const [isUpdatingReminder, setIsUpdatingReminder] = useState(false);

  // Poll & Reminder Scope / Confirmation Modals (đồng bộ 100% với Web)
  const [showPollScopeModal, setShowPollScopeModal] = useState(false);
  const [pendingPollStatus, setPendingPollStatus] = useState<EventRsvpStatus | null>(null);
  const [pendingPollTarget, setPendingPollTarget] = useState<{
    event: CalendarEventEntity;
    occDate: Date;
  } | null>(null);
  const [showReminderScopeModal, setShowReminderScopeModal] = useState(false);
  const [showReminderConfirmModal, setShowReminderConfirmModal] = useState(false);
  const [pendingReminderValue, setPendingReminderValue] = useState<string | null>(null);

  // End repeat date picker states (độc lập với ngày kết thúc sự kiện)
  const [isEndRepeatPickerOpen, setIsEndRepeatPickerOpen] = useState(false);
  const [isEndRepeatMonthYearOpen, setIsEndRepeatMonthYearOpen] = useState(false);
  const [endRepeatPickerMonthDate, setEndRepeatPickerMonthDate] = useState<Date>(new Date());
  const endRepeatPickerMonthScrollRef = useRef<any>(null);
  const endRepeatPickerYearScrollRef = useRef<any>(null);

  // Start Date & Time
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [startHour, setStartHour] = useState(6);
  const [startMinute, setStartMinute] = useState(0);

  // End Date & Time (Mặc định là ngày đó và lúc 23:59)
  const [hasEndTime, setHasEndTime] = useState(true);
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [endHour, setEndHour] = useState(23);
  const [endMinute, setEndMinute] = useState(59);

  // Location suggestions
  const [locationSuggestions, setLocationSuggestions] = useState<any[]>([]);
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [showLocationSuggestions, setShowLocationSuggestions] = useState(false);

  // Date & Time Picker (Hiển thị ngay dưới, tách riêng ngày và giờ)
  const [activePickerTarget, setActivePickerTarget] = useState<
    'start_date' | 'start_time' | 'end_date' | 'end_time' | null
  >(null);
  const [isPickerMonthYearOpen, setIsPickerMonthYearOpen] = useState(false);
  const [pickerMonthDate, setPickerMonthDate] = useState<Date>(new Date());

  // Picker Month calculations
  const pickerYear = pickerMonthDate.getFullYear();
  const pickerMonth = pickerMonthDate.getMonth() + 1;
  const pickerDaysInMonth = new Date(pickerYear, pickerMonth, 0).getDate();
  const pickerFirstDayOfWeek = new Date(pickerYear, pickerMonth - 1, 1).getDay();

  const pickerMonthScrollRef = useRef<any>(null);
  const pickerYearScrollRef = useRef<any>(null);
  const pickerHoursScrollRef = useRef<any>(null);
  const pickerMinutesScrollRef = useRef<any>(null);

  const month = currentDate.getMonth() + 1;
  const year = currentDate.getFullYear();

  const loadEvents = async () => {
    try {
      setIsLoading(true);
      const data = await getCalendarEventsApi(circleId, month, year);
      setEvents(Array.isArray(data) ? data : []);
    } catch (err: any) {
      Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotLoadCalendarEvents));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [circleId, month, year]);

  const loadAllSearchEvents = useCallback(async () => {
    try {
      setIsSearchLoading(true);
      const data = await getCalendarEventsApi(circleId);
      setAllSearchEvents(Array.isArray(data) ? data : []);
    } catch {
      if (events && events.length > 0) {
        setAllSearchEvents(events);
      }
    } finally {
      setIsSearchLoading(false);
    }
  }, [circleId, events]);

  const topHeaderTop = Math.max(insets.top + 8, 16);

  const handleOpenSearch = useCallback(() => {
    setIsYearView(false);
    setCalendarTab('upcoming');
    setIsSearchActive(true);
    loadAllSearchEvents();
    Haptics.selectionAsync();
    searchSlideAnim.setValue(-20);
    Animated.spring(searchSlideAnim, {
      toValue: 0,
      tension: 50,
      friction: 8,
      useNativeDriver: true,
    }).start();
  }, [loadAllSearchEvents, searchSlideAnim]);

  const handleCloseSearch = useCallback(() => {
    Keyboard.dismiss();
    Haptics.selectionAsync();
    Animated.timing(searchSlideAnim, {
      toValue: -20,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setIsSearchActive(false);
      setSearchQuery('');
    });
  }, [searchSlideAnim]);

  const handleLoadMorePast = useCallback(() => {
    if (isLoadingMorePast) return;
    setIsLoadingMorePast(true);
    setTimeout(() => {
      setSchedulePastLimit((prev) => prev + 10);
      setIsLoadingMorePast(false);
    }, 150);
  }, [isLoadingMorePast]);

  const handleLoadMoreFuture = useCallback(() => {
    if (isLoadingMoreFuture) return;
    setIsLoadingMoreFuture(true);
    setTimeout(() => {
      setScheduleFutureLimit((prev) => prev + 10);
      setIsLoadingMoreFuture(false);
    }, 150);
  }, [isLoadingMoreFuture]);

  useEffect(() => {
    if (calendarTab === 'upcoming' || isSearchActive) {
      loadAllSearchEvents();
    }
  }, [calendarTab, isSearchActive, loadAllSearchEvents]);

  useEffect(() => {
    if (circleId) {
      loadAllSearchEvents();
    }
  }, [circleId, loadAllSearchEvents]);

  // Realtime Socket listener cho toàn bộ sự kiện trong Calendar
  useEffect(() => {
    let activeSocket: any = null;
    getSocket().then((s) => {
      if (!s) return;
      activeSocket = s;
      s.on('circle:calendar-event-rsvp-updated', (payload: any) => {
        if (payload.circleId === circleId) {
          const updateList = (prev: CalendarEventEntity[]) =>
            prev.map((ev) => {
              if (ev.id !== payload.eventId) return ev;
              const curRsvps = ev.rsvps || [];
              const idx = curRsvps.findIndex((r) => r.userId === payload.userId);
              let nextRsvps = [...curRsvps];
              if (idx >= 0) {
                nextRsvps[idx] = {
                  ...nextRsvps[idx],
                  status: payload.status,
                  user: payload.user || nextRsvps[idx]?.user,
                };
              } else {
                nextRsvps.push({
                  id: payload.rsvpId || `rsvp-${Date.now()}`,
                  eventId: payload.eventId,
                  userId: payload.userId,
                  status: payload.status,
                  user: payload.user,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                });
              }
              return { ...ev, rsvps: nextRsvps };
            });

          setEvents(updateList);
          setAllSearchEvents(updateList);
          setDetailEvent((prev) => {
            if (!prev || prev.id !== payload.eventId) return prev;
            const curRsvps = prev.rsvps || [];
            const idx = curRsvps.findIndex((r) => r.userId === payload.userId);
            let nextRsvps = [...curRsvps];
            if (idx >= 0) {
              nextRsvps[idx] = {
                ...nextRsvps[idx],
                status: payload.status,
                user: payload.user || nextRsvps[idx]?.user,
              };
            } else {
              nextRsvps.push({
                id: payload.rsvpId || `rsvp-${Date.now()}`,
                eventId: payload.eventId,
                userId: payload.userId,
                status: payload.status,
                user: payload.user,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
            }
            return { ...prev, rsvps: nextRsvps };
          });
        }
      });
    });

    return () => {
      if (activeSocket) {
        activeSocket.off('circle:calendar-event-rsvp-updated');
      }
    };
  }, [circleId]);

  // Tự động cuộn đến tháng hiện tại sau khi layout khởi tạo
  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToMonth(year, month, false);
      setTimeout(() => {
        isInitialScrollDoneRef.current = true;
      }, 250);
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  // Tự động cuộn đến năm hiện tại khi mở Year View
  useEffect(() => {
    if (isYearView) {
      const timer = setTimeout(() => {
        scrollToYear(year, false);
      }, 100);
      return () => {
        clearTimeout(timer);
        if (yearScrollRetryTimerRef.current) {
          clearTimeout(yearScrollRetryTimerRef.current);
          yearScrollRetryTimerRef.current = null;
        }
      };
    }
    return undefined;
  }, [isYearView, year, scrollToYear]);

  const daysInMonth = useMemo(() => new Date(year, month, 0).getDate(), [year, month]);
  const firstDayOfWeek = useMemo(
    () => new Date(year, month - 1, 1).getDay(),
    [year, month],
  );

  const repeatOptions = useMemo(() => getRepeatOptions(locale), [locale]);
  const reminderOptions = useMemo(() => getReminderOptions(locale), [locale]);
  const monthNames = useMemo(() => getMonthNames(locale), [locale]);
  const weekdayHeaders = useMemo(() => getWeekdayHeaders(locale), [locale]);

  const currentRepeatLabel = useMemo(() => {
    if (recurrenceConfig.frequency === 'none') {
      return getUiExt(locale).doesNotRepeat;
    }
    if (recurrenceConfig.isCustom) {
      return formatLocalizedRecurrenceSummary(recurrenceConfig, locale);
    }
    switch (recurrenceConfig.frequency) {
      case 'daily':
        return getUiExt(locale).daily;
      case 'weekly':
        return getUiExt(locale).weekly;
      case 'monthly':
        return getUiExt(locale).monthly;
      case 'yearly':
        return getUiExt(locale).yearly;
      default:
        return getUiExt(locale).doesNotRepeat;
    }
  }, [recurrenceConfig, locale]);

  const currentReminderLabel = useMemo(() => {
    return (
      reminderOptions.find((r) => r.value === reminderMinutes)?.label ||
      (getUiExt(locale).n15MinutesBefore)
    );
  }, [reminderMinutes, reminderOptions, locale]);

  // Đóng các bộ chọn ngày/giờ mà không tắt bàn phím (dùng khi người dùng focus ô nhập text)
  const closeAllPickers = useCallback(() => {
    setActivePickerTarget(null);
    setIsPickerMonthYearOpen(false);
    setIsEndRepeatPickerOpen(false);
    setIsEndRepeatMonthYearOpen(false);
  }, []);

  // Tắt cả bàn phím lẫn đóng bộ chọn ngày/giờ (dùng khi cuộn hoặc chạm nền ngoài)
  const dismissKeyboardAndPickers = useCallback(() => {
    Keyboard.dismiss();
    setActivePickerTarget(null);
    setIsPickerMonthYearOpen(false);
    setIsEndRepeatPickerOpen(false);
    setIsEndRepeatMonthYearOpen(false);
  }, []);

  // Open Create Modal with smart defaults matching Web
  const renderCalendarTypeIcon = (type: CalendarEventType, size = 14) => {
    if (type === CalendarEventType.REMINDER) return <Bell size={size} color={colors.primary} />;
    if (type === CalendarEventType.ANNIVERSARY) return <Sparkles size={size} color={colors.primary} />;
    return <CalendarDays size={size} color={colors.primary} />;
  };

  const getCalendarFormTitle = (type: CalendarEventType, isEditing: boolean) => {
    if (isEditing) {
      if (type === CalendarEventType.REMINDER) return t.collab.editReminderTitle;
      if (type === CalendarEventType.ANNIVERSARY) return t.collab.editAnniversaryTitle;
      return t.collab.editEventTitle;
    }
    if (type === CalendarEventType.REMINDER) return t.collab.createReminderTitle;
    if (type === CalendarEventType.ANNIVERSARY) return t.collab.createAnniversaryTitle;
    return t.collab.createEventTitle;
  };

  const openCreateFormWithType = (type: CalendarEventType) => {
    setShowTypePickerModal(false);
    setCalendarType(type);
    setEditingEvent(null);
    setTitle('');
    setLocation('');
    setDescription('');

    const nowDate = new Date();
    const targetDate = selectedDate;
    const isToday = formatDateKey(targetDate) === formatDateKey(nowDate);
    const defaultHour = isToday ? Math.min(23, nowDate.getHours() + 1) : 9;

    const defaultConfig = createDefaultRecurrenceConfig(targetDate, targetDate);
    if (type === CalendarEventType.ANNIVERSARY) {
      setIsAllDay(true);
      setReminderMinutes('1440');
      setStartHour(0);
      setStartMinute(0);
      setEndHour(23);
      setEndMinute(59);
      setRecurrenceConfig({
        ...defaultConfig,
        frequency: 'yearly',
        yearlyType: 'specific_date',
        yearlyDay: targetDate.getDate(),
        yearlyMonth: targetDate.getMonth() + 1,
      });
    } else if (type === CalendarEventType.REMINDER) {
      setIsAllDay(false);
      setReminderMinutes('15');
      setStartHour(defaultHour);
      setStartMinute(0);
      setEndHour(defaultHour);
      setEndMinute(0);
      setRecurrenceConfig(defaultConfig);
    } else {
      setIsAllDay(false);
      setReminderMinutes('1440');
      setStartHour(defaultHour);
      setStartMinute(0);
      setEndHour(Math.min(23, defaultHour + 1));
      setEndMinute(59);
      setRecurrenceConfig(defaultConfig);
    }

    setIsRecurrenceModified(false);
    setIsRepeatModalOpen(false);
    setIsCustomRepeatOpen(false);
    setIsReminderModalOpen(false);
    setIsEndRepeatPickerOpen(false);
    setIsEndRepeatMonthYearOpen(false);
    setLocationSuggestions([]);
    setShowLocationSuggestions(false);
    setStartDate(targetDate);
    setHasEndTime(true);
    setEndDate(targetDate);
    setActivePickerTarget(null);
    setIsPickerMonthYearOpen(false);

    setIsAddModalOpen(true);
  };

  const handleOpenCreateModal = () => {
    setShowTypePickerModal(true);
  };

  // Location search autocomplete with Photon API
  useEffect(() => {
    const trimmed = location.trim();
    if (
      !trimmed ||
      trimmed.length < 2 ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.includes('meet.google.com') ||
      trimmed.includes('google.com/maps')
    ) {
      setLocationSuggestions([]);
      setShowLocationSuggestions(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingLocation(true);
      try {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
          trimmed,
        )}&lat=10.7769&lon=106.7009&limit=5`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          const mapped = (data.features || []).map((f: any) => {
            const p = f.properties || {};
            const name = p.name || p.street || trimmed;
            const parts = [
              p.name,
              p.housenumber ? (locale === 'en' ? `No. ${p.housenumber}` : `Số ${p.housenumber}`) : '',
              p.street,
              p.locality || p.district,
              p.city,
              p.country,
            ].filter(Boolean);
            const address = Array.from(new Set(parts)).join(', ');
            return {
              name,
              address: address || name,
              lat: f.geometry?.coordinates?.[1],
              lon: f.geometry?.coordinates?.[0],
            };
          });
          setLocationSuggestions(mapped);
          setShowLocationSuggestions(mapped.length > 0);
        }
      } catch (err) {
        console.warn('Mobile location search error:', err);
      } finally {
        setIsSearchingLocation(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [location]);

  const handleSelectLocation = (item: any) => {
    // Để tên địa điểm (ví dụ: Gigamall thay vì Gigamall, số 240-242...)
    const displayName = item.name || item.address;
    setLocation(displayName);
    setShowLocationSuggestions(false);
    Keyboard.dismiss();
    Haptics.selectionAsync();
  };

  // Hàm kiểm tra tính hợp lệ khi người dùng nhấn "Thêm"
  const validateForm = (): string | null => {
    if (!title.trim()) {
      return getUiExt(locale).pleaseEnterAnEventTitle;
    }

    const start = createDateFromParts(startDate, startHour, startMinute);
    if (calendarType === CalendarEventType.REMINDER) {
      if (start.getTime() <= Date.now()) {
        return t.collab.reminderMustBeFutureError;
      }
      return null;
    }

    const effectiveStart = isAllDay ? createDateFromParts(startDate, 0, 0) : start;
    const effectiveEnd = isAllDay ? createDateFromParts(endDate, 23, 59) : createDateFromParts(endDate, endHour, endMinute);

    if (calendarType === CalendarEventType.EVENT && !editingEvent && effectiveStart.getTime() <= Date.now()) {
      return t.collab.eventMustBeFutureError;
    }

    if (effectiveEnd.getTime() <= effectiveStart.getTime()) {
      return getUiExt(locale).endTimeMustBeAfter2;
    }

    if (recurrenceConfig.frequency !== 'none' && recurrenceConfig.endType === 'on_date' && recurrenceConfig.endDate) {
      const startDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
      const endRepeatDay = new Date(
        recurrenceConfig.endDate.getFullYear(),
        recurrenceConfig.endDate.getMonth(),
        recurrenceConfig.endDate.getDate(),
      );
      if (endRepeatDay.getTime() < startDay.getTime()) {
        return getUiExt(locale).recurrenceEndDateMustBe;
      }
    }

    return null;
  };

const handleOpenEditModal = (ev: CalendarEventEntity, occDate?: Date) => {
    const rawMaster =
      events.find((x) => x.id === ev.id) ||
      allSearchEvents.find((x) => x.id === ev.id) ||
      ev;
    const masterStartTime = (ev as any).masterStartTime || rawMaster.startTime;
    const masterEndTime = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : rawMaster.endTime;

    const eventWithMaster = {
      ...rawMaster,
      ...ev,
      description: rawMaster.description,
      masterStartTime,
      masterEndTime,
    };
    setEditingEvent(eventWithMaster);
    setCalendarType((rawMaster.eventType as CalendarEventType) || CalendarEventType.EVENT);
    setIsAllDay(Boolean(rawMaster.isAllDay));
    setTitle(ev.eventTitle);
    setLocation(ev.location || '');

    const { cleanDesc, recurrenceConfig: savedConfig } = parseEventRecurrence(rawMaster.description);
    const validDesc = cleanDesc.trim().toLowerCase() === 'body' ? '' : cleanDesc;
    setDescription(validDesc);

    const occD = occDate || detailOccurrenceDate || selectedDate || new Date(ev.startTime);
    setEditingOccurrenceDate(occD);

    const evStart = new Date(ev.startTime);
    const occStart = new Date(
      occD.getFullYear(),
      occD.getMonth(),
      occD.getDate(),
      evStart.getHours(),
      evStart.getMinutes(),
      0,
    );
    setStartDate(occStart);
    setStartHour(evStart.getHours());
    setStartMinute(evStart.getMinutes());

    if (ev.endTime) {
      const evEnd = new Date(ev.endTime);
      const durationMs = Math.max(0, evEnd.getTime() - evStart.getTime());
      const occEnd = new Date(occStart.getTime() + durationMs);
      setHasEndTime(true);
      setEndDate(occEnd);
      setEndHour(occEnd.getHours());
      setEndMinute(occEnd.getMinutes());
    } else {
      setHasEndTime(false);
      setEndDate(occStart);
      setEndHour(23);
      setEndMinute(59);
    }

    if (ev.reminderTime) {
      const remDate = new Date(ev.reminderTime);
      const diffMins = Math.round((evStart.getTime() - remDate.getTime()) / (60 * 1000));
      setReminderMinutes(diffMins > 0 ? String(diffMins) : '15');
    } else {
      setReminderMinutes('none');
    }

    let initialRecurrence: RecurrenceConfig;
    if (savedConfig) {
      if (savedConfig.stages && savedConfig.stages.length > 0 && occD) {
        const occDKey = formatDateKey(occD);
        const activeStage = getActiveStageForDate(savedConfig.stages, occDKey, occD);
        if (activeStage) {
          initialRecurrence = {
            ...savedConfig,
            frequency: activeStage.frequency,
            interval: activeStage.interval || 1,
            weeklyDays: activeStage.weeklyDays ? [...activeStage.weeklyDays] : [getWeekdayNumber(occD)],
            monthlyType: activeStage.monthlyType || 'day_of_month',
            monthlyDay: activeStage.monthlyDay || occD.getDate(),
            monthlyNthOrder: activeStage.monthlyNthOrder || getNthOrderFromDate(occD),
            monthlyNthWeekday: activeStage.monthlyNthWeekday || getWeekdayNumber(occD),
            yearlyType: activeStage.yearlyType || 'specific_date',
            yearlyDay: activeStage.yearlyDay || occD.getDate(),
            yearlyMonth: activeStage.yearlyMonth || occD.getMonth() + 1,
            yearlyNthOrder: activeStage.yearlyNthOrder || getNthOrderFromDate(occD),
            yearlyNthWeekday: activeStage.yearlyNthWeekday || getWeekdayNumber(occD),
            yearlyNthMonth: activeStage.yearlyNthMonth || occD.getMonth() + 1,
            endType: savedConfig.endType || 'never',
            endDate: savedConfig.endDate || null,
            isCustom: Boolean(activeStage.isCustom),
          };
        } else {
          initialRecurrence = savedConfig;
        }
      } else {
        initialRecurrence = savedConfig;
      }
    } else {
      initialRecurrence = createDefaultRecurrenceConfig(
        evStart,
        ev.endTime ? new Date(ev.endTime) : evStart,
      );
    }
    setRecurrenceConfig(initialRecurrence);
    setIsRecurrenceModified(false);

    setIsRepeatModalOpen(false);
    setIsCustomRepeatOpen(false);
    setIsReminderModalOpen(false);
    setIsEndRepeatPickerOpen(false);
    setIsEndRepeatMonthYearOpen(false);
    setLocationSuggestions([]);
    setShowLocationSuggestions(false);
    setActivePickerTarget(null);
    setIsPickerMonthYearOpen(false);

    setIsAddModalOpen(true);
  };

  const handleCreateOrUpdateEvent = async (scope: 'this' | 'future' | 'all' = 'all') => {
    const validationError = validateForm();
    if (validationError) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(getUiExt(locale).invalidInput, validationError);
      return;
    }

    try {
      setIsSubmitting(true);
      let evStart = createDateFromParts(startDate, startHour, startMinute);
      let evEnd: Date | undefined = endDate ? createDateFromParts(endDate, endHour, endMinute) : undefined;
      if (calendarType === CalendarEventType.REMINDER) {
        evEnd = undefined;
      } else if (isAllDay) {
        evStart = createDateFromParts(startDate, 0, 0);
        evEnd = createDateFromParts(endDate || startDate, 23, 59);
      }

      let reminderTime: string | undefined = undefined;
      if (reminderMinutes !== 'none') {
        const mins = parseInt(reminderMinutes, 10);
        reminderTime = new Date(evStart.getTime() - mins * 60 * 1000).toISOString();
      }

      let fullDesc = description.trim() || (editingEvent ? '' : undefined);
      if (recurrenceConfig.frequency !== 'none') {
        fullDesc = serializeRecurrence(recurrenceConfig, description.trim());
      }

      if (editingEvent) {
        const { recurrenceConfig: oldRecConfig, cleanDesc: oldCleanDesc } = parseEventRecurrence(editingEvent.description);
        const isOldRecurring = Boolean(
          (oldRecConfig && oldRecConfig.frequency !== 'none') ||
          (oldRecConfig?.stages && oldRecConfig.stages.length > 0)
        );

        if (isOldRecurring && scope === 'this') {
          const occD = (editingEvent as any).originalOccurrenceDate || editingOccurrenceDate || detailOccurrenceDate || selectedDate || new Date(editingEvent.startTime);
          const origOccKey = formatDateKey(occD);
          const newDateKey = formatDateKey(evStart);

          const { recurrenceConfig: parentConfig, cleanDesc: parentCleanDesc } = parseEventRecurrence(editingEvent.description);
          const currentExceptions = { ...(parentConfig?.exceptions || {}) };
          const prevEx = currentExceptions[origOccKey] || { originalDate: origOccKey };

          const baseTitle = (editingEvent.eventTitle || '').trim();
          const hasTitleChange = title.trim() !== baseTitle;

          currentExceptions[origOccKey] = {
            ...prevEx,
            originalDate: origOccKey,
            date: newDateKey !== origOccKey ? newDateKey : undefined,
            startTime: evStart.toISOString(),
            endTime: evEnd ? evEnd.toISOString() : null,
            eventTitle: hasTitleChange ? title.trim() : undefined,
            location: location.trim() || undefined,
            description: description.trim() || undefined,
            isCancelled: false,
          };

          const updatedParentRecurrence: RecurrenceConfig = {
            ...(parentConfig || recurrenceConfig),
            exceptions: currentExceptions,
          };
          const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, parentCleanDesc);

          const updatedEv = await updateCalendarEventApi(circleId, editingEvent.id, {
            description: updatedParentDesc,
          });

          const resolved = resolveEventOccurrence(updatedEv, evStart);
          setDetailEvent(resolved);
          setDetailOccurrenceDate(new Date(evStart));
        } else if (isOldRecurring && scope === 'future') {
          const splitDate = evStart;
          const rawMasterStartTime = (editingEvent as any).masterStartTime || editingEvent.startTime;
          const rawMasterEndTime = (editingEvent as any).masterEndTime !== undefined ? (editingEvent as any).masterEndTime : editingEvent.endTime;
          const evOriginalStart = new Date(rawMasterStartTime);
          const evOriginalStartKey = formatDateKey(evOriginalStart);
          const splitDateKey = formatDateKey(splitDate);

          const { recurrenceConfig: parentConfig, cleanDesc: parentCleanDesc } =
            parseEventRecurrence(editingEvent.description);
          const ruleChanged = hasRecurrenceRuleChanged;

          const { nextStages, nextExceptions } = buildThisAndFollowingEventStages({
            splitDate,
            rawMasterStartTime,
            rawMasterEndTime,
            parentRecurrenceConfig: parentConfig,
            parentCleanDesc,
            currentEventTitle: editingEvent.eventTitle,
            currentLocation: editingEvent.location || undefined,
            newRecurrenceConfig: recurrenceConfig,
            newTitle: title,
            newStartTime: evStart,
            newEndTime: evEnd ? evEnd : null,
            newLocation: location,
            newDescription: description,
            isRuleChanged: ruleChanged,
          });

          const activeNewStage = nextStages.length > 0 ? nextStages[nextStages.length - 1]! : null;
          const updatedParentRecurrence: RecurrenceConfig = {
            ...(parentConfig || recurrenceConfig),
            frequency: activeNewStage ? activeNewStage.frequency : (parentConfig?.frequency || recurrenceConfig.frequency),
            interval: activeNewStage ? activeNewStage.interval : (parentConfig?.interval || recurrenceConfig.interval),
            weeklyDays: activeNewStage ? (activeNewStage.weeklyDays || []) : (parentConfig?.weeklyDays || recurrenceConfig.weeklyDays),
            monthlyType: activeNewStage ? (activeNewStage.monthlyType || 'day_of_month') : (parentConfig?.monthlyType || recurrenceConfig.monthlyType),
            monthlyDay: activeNewStage ? (activeNewStage.monthlyDay || 1) : (parentConfig?.monthlyDay || recurrenceConfig.monthlyDay),
            monthlyNthOrder: activeNewStage ? (activeNewStage.monthlyNthOrder || 'first') : (parentConfig?.monthlyNthOrder || recurrenceConfig.monthlyNthOrder),
            monthlyNthWeekday: activeNewStage ? (activeNewStage.monthlyNthWeekday || 1) : (parentConfig?.monthlyNthWeekday || recurrenceConfig.monthlyNthWeekday),
            yearlyType: activeNewStage ? (activeNewStage.yearlyType || 'specific_date') : (parentConfig?.yearlyType || recurrenceConfig.yearlyType),
            yearlyDay: activeNewStage ? (activeNewStage.yearlyDay || 1) : (parentConfig?.yearlyDay || recurrenceConfig.yearlyDay),
            yearlyMonth: activeNewStage ? (activeNewStage.yearlyMonth || 1) : (parentConfig?.yearlyMonth || recurrenceConfig.yearlyMonth),
            yearlyNthOrder: activeNewStage ? (activeNewStage.yearlyNthOrder || 'first') : (parentConfig?.yearlyNthOrder || recurrenceConfig.yearlyNthOrder),
            yearlyNthWeekday: activeNewStage ? (activeNewStage.yearlyNthWeekday || 1) : (parentConfig?.yearlyNthWeekday || recurrenceConfig.yearlyNthWeekday),
            yearlyNthMonth: activeNewStage ? (activeNewStage.yearlyNthMonth || 1) : (parentConfig?.yearlyNthMonth || recurrenceConfig.yearlyNthMonth),
            isCustom: activeNewStage ? activeNewStage.isCustom : (parentConfig?.isCustom ?? recurrenceConfig.isCustom),
            stages: nextStages,
            exceptions: nextExceptions,
          };
          const updatedParentDesc = serializeRecurrence(
            updatedParentRecurrence,
            parentCleanDesc,
          );

          const patchInput: any = {
            description: updatedParentDesc,
          };
          if (splitDateKey <= evOriginalStartKey || !ruleChanged) {
            patchInput.eventTitle = title.trim();
            patchInput.location = location.trim() || undefined;
          }

          const updatedEv = await updateCalendarEventApi(circleId, editingEvent.id, patchInput);

          const resolved = resolveEventOccurrence(updatedEv, evStart);
          setDetailEvent(resolved);
          setDetailOccurrenceDate(new Date(evStart));
        } else {
          const { recurrenceConfig: parentConfig } = parseEventRecurrence(editingEvent.description);
          const preservedExceptions = { ...(parentConfig?.exceptions || {}) };
          for (const [k, ex] of Object.entries(preservedExceptions)) {
            preservedExceptions[k] = {
              ...ex,
              eventTitle: title.trim(),
            };
          }

          const ruleChanged = hasRecurrenceRuleChanged;

          let updatedStages: RecurrenceStage[] = [];
          let updatedParentRecurrence: RecurrenceConfig;

          if (!ruleChanged && parentConfig?.stages && parentConfig.stages.length > 0) {
            // Recurrence rule did NOT change (e.g. title/description/location edit for 'all')
            // Preserve ALL stages and update their metadata!
            updatedStages = parentConfig.stages.map((st) => ({
              ...st,
              eventTitle: title.trim(),
              location: location.trim() || undefined,
              description: description.trim() || undefined,
            }));
            updatedParentRecurrence = {
              ...parentConfig,
              stages: updatedStages,
              exceptions: preservedExceptions,
            };
          } else {
            // Rule actually changed for entire series
            updatedParentRecurrence = {
              ...recurrenceConfig,
              stages: [],
              exceptions: preservedExceptions,
            };
          }

          const updatedDesc = serializeRecurrence(updatedParentRecurrence, description);

          const updatedEv = await updateCalendarEventApi(circleId, editingEvent.id, {
            eventTitle: title.trim(),
            description: updatedDesc,
            location: location.trim() || undefined,
            startTime: evStart.toISOString(),
            endTime: evEnd ? evEnd.toISOString() : undefined,
            reminderTime,
            isAllDay,
          });
          setDetailEvent((prev) => (prev && prev.id === editingEvent.id ? updatedEv : prev));
        }
      } else {
        await createCalendarEventApi(circleId, {
          eventType: calendarType,
          eventTitle: title.trim(),
          description: fullDesc,
          location: location.trim() || undefined,
          startTime: evStart.toISOString(),
          endTime: evEnd ? evEnd.toISOString() : undefined,
          reminderTime,
          isAllDay,
        });
      }

      setIsAddModalOpen(false);
      setEditingEvent(null);
      setEditingOccurrenceDate(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      loadEvents();
      loadAllSearchEvents();
    } catch (err: any) {
      Alert.alert(
        t.common.error,
        err.message ||
          (editingEvent
            ? getUiExt(locale).couldNotUpdateEvent
            : getUiExt(locale).couldNotCreateEvent),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Xử lý Xóa sự kiện với phạm vi (đồng bộ 100% với Web)
  const executeDelete = async (scope: 'this' | 'future' | 'all') => {
    const ev = deleteModalState.event;
    const occD = deleteModalState.occDate || selectedDate || (ev ? new Date(ev.startTime) : new Date());
    if (!ev) return;

    try {
      const { recurrenceConfig: parentConfig, cleanDesc: parentCleanDesc } = parseEventRecurrence(ev.description);
      const isRecurring = Boolean(parentConfig && parentConfig.frequency !== 'none');

      if (isRecurring && parentConfig) {
        const occKey = formatDateKey(occD);

        if (scope === 'this') {
          const currentExcluded = parentConfig.excludedDates || [];
          const nextExcluded = Array.from(new Set([...currentExcluded, occKey]));
          const updatedParentRecurrence: RecurrenceConfig = {
            ...parentConfig,
            excludedDates: nextExcluded,
          };
          const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, parentCleanDesc);
          await updateCalendarEventApi(circleId, ev.id, {
            description: updatedParentDesc,
          });
        } else if (scope === 'future') {
          const startOfOld = new Date(ev.startTime);
          if (formatDateKey(occD) <= formatDateKey(startOfOld)) {
            await deleteCalendarEventApi(circleId, ev.id);
          } else {
            const dayBefore = new Date(occD);
            dayBefore.setDate(dayBefore.getDate() - 1);
            const updatedConfig: RecurrenceConfig = {
              ...parentConfig,
              endType: 'on_date',
              endDate: dayBefore,
            };
            const newDesc = serializeRecurrence(updatedConfig, parentCleanDesc);
            await updateCalendarEventApi(circleId, ev.id, {
              description: newDesc,
            });
          }
        } else {
          await deleteCalendarEventApi(circleId, ev.id);
        }
      } else {
        await deleteCalendarEventApi(circleId, ev.id);
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDeleteModalState({ isOpen: false, event: null, occDate: null });
      if (detailEvent?.id === ev.id) {
        setDetailEvent(null);
        setDetailOccurrenceDate(null);
      }
      setIsDetailMenuOpen(false);
      loadEvents();
      loadAllSearchEvents();
    } catch (err: any) {
      Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotDeleteEvent));
    }
  };

  // Xử lý Hủy lịch hẹn với phạm vi (đồng bộ 100% với Web)
  const executeCancel = async (scope: 'this' | 'future' | 'all') => {
    const ev = cancelModalState.event;
    const occD = cancelModalState.occDate || selectedDate || (ev ? new Date(ev.startTime) : new Date());
    if (!ev) return;

    try {
      const { recurrenceConfig: parentConfig, cleanDesc: parentCleanDesc } = parseEventRecurrence(ev.description);
      const isRecurring = Boolean(parentConfig && parentConfig.frequency !== 'none');

      if (isRecurring && parentConfig) {
        const occKey = formatDateKey(occD);

        if (scope === 'this') {
          const currentCancelled = parentConfig.cancelledDates || [];
          const nextCancelled = Array.from(new Set([...currentCancelled, occKey]));
          const updatedParentRecurrence: RecurrenceConfig = {
            ...parentConfig,
            cancelledDates: nextCancelled,
          };
          const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, parentCleanDesc);
          const updatedEv = await updateCalendarEventApi(circleId, ev.id, {
            description: updatedParentDesc,
          });
          if (detailEvent?.id === ev.id) {
            setDetailEvent(updatedEv);
          }
        } else if (scope === 'future') {
          const dayBefore = new Date(occD);
          dayBefore.setDate(dayBefore.getDate() - 1);
          const updatedConfig: RecurrenceConfig = {
            ...parentConfig,
            endType: 'on_date',
            endDate: dayBefore,
          };
          const newDesc = serializeRecurrence(updatedConfig, parentCleanDesc);
          const updatedEv = await updateCalendarEventApi(circleId, ev.id, {
            description: newDesc,
          });
          if (detailEvent?.id === ev.id) {
            setDetailEvent(updatedEv);
          }
        } else {
          await cancelCalendarEventApi(circleId, ev.id);
          if (detailEvent?.id === ev.id) {
            setDetailEvent((prev) => (prev && prev.id === ev.id ? { ...prev, isCancelled: true } : prev));
          }
        }
      } else {
        await cancelCalendarEventApi(circleId, ev.id);
        if (detailEvent?.id === ev.id) {
          setDetailEvent((prev) => (prev && prev.id === ev.id ? { ...prev, isCancelled: true } : prev));
        }
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCancelModalState({ isOpen: false, event: null, occDate: null });
      setIsDetailMenuOpen(false);
      loadEvents();
      loadAllSearchEvents();
    } catch (err: any) {
      Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotCancelEvent));
    }
  };

  // Xử lý Khôi phục lịch hẹn với phạm vi (đồng bộ 100% với Web)
  const executeRestore = async (scope: 'this' | 'all') => {
    const ev = restoreModalState.event || detailEvent;
    const occD = restoreModalState.occDate || detailOccurrenceDate || selectedDate || (ev ? new Date(ev.startTime) : new Date());
    if (!ev) return;

    try {
      const { recurrenceConfig: parentConfig, cleanDesc: parentCleanDesc } = parseEventRecurrence(ev.description);
      const isRecurring = Boolean(parentConfig && parentConfig.frequency !== 'none');

      if (isRecurring && parentConfig) {
        const occKey = formatDateKey(occD);

        if (scope === 'this') {
          const currentCancelled = parentConfig.cancelledDates || [];
          const nextCancelled = currentCancelled.filter((d) => d !== occKey);
          const updatedParentRecurrence: RecurrenceConfig = {
            ...parentConfig,
            cancelledDates: nextCancelled,
          };
          const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, parentCleanDesc);
          const updatedEv = await updateCalendarEventApi(circleId, ev.id, {
            description: updatedParentDesc,
            isCancelled: false,
          });
          if (detailEvent?.id === ev.id) {
            setDetailEvent(updatedEv);
          }
        } else {
          // scope === 'all'
          const updatedParentRecurrence: RecurrenceConfig = {
            ...parentConfig,
            cancelledDates: [],
          };
          const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, parentCleanDesc);
          const updatedEv = await updateCalendarEventApi(circleId, ev.id, {
            description: updatedParentDesc,
            isCancelled: false,
          });
          if (detailEvent?.id === ev.id) {
            setDetailEvent(updatedEv);
          }
        }
      } else {
        const updatedEv = await updateCalendarEventApi(circleId, ev.id, {
          isCancelled: false,
        } as any);
        if (detailEvent?.id === ev.id) {
          setDetailEvent(updatedEv);
        }
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRestoreModalState({ isOpen: false, event: null, occDate: null });
      setIsDetailMenuOpen(false);
      loadEvents();
      loadAllSearchEvents();
    } catch (err: any) {
      Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotRestoreEvent));
    }
  };

  const handleRestoreEventInDetail = (eventId: string) => {
    if (!detailEvent) return;
    setIsDetailMenuOpen(false);
    setRestoreModalState({
      isOpen: true,
      event: detailEvent,
      occDate: detailOccurrenceDate || selectedDate || new Date(detailEvent.startTime),
    });
  };

  {/* SCOPE CONFIRMATION MODAL CHO LƯU / SỬA (3 OPTIONS) */}
  const renderScopeSaveModal = () => {
    if (!showScopeModal) return null;

    return (
      <View style={styles.inModalPopupBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setShowScopeModal(false)}
        />
        <View style={styles.scopeModalCard}>
          <Text style={styles.scopeModalTitle}>
            {getUiExt(locale).howWouldYouLikeTo2}
          </Text>

          <View style={styles.scopeOptionsContainer}>
            {!hasRecurrenceRuleChanged && (
              <TouchableOpacity
                style={styles.scopeOptionBtn}
                activeOpacity={0.7}
                onPress={() => {
                  setShowScopeModal(false);
                  handleCreateOrUpdateEvent('this');
                }}
              >
                <Text style={styles.scopeOptionTitle}>
                  {getUiExt(locale).thisEventOnly}
                </Text>
                <Text style={styles.scopeOptionSubtext}>
                  {locale === 'en'
                    ? `Only change ${editingOccurrenceDate ? formatDateOnly(editingOccurrenceDate) : ''}; other occurrences stay the same.`
                    : `Chỉ thay đổi riêng ngày ${editingOccurrenceDate ? formatDateOnly(editingOccurrenceDate) : ''}, các lần khác giữ nguyên.`}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.scopeOptionBtn}
              activeOpacity={0.7}
              onPress={() => {
                setShowScopeModal(false);
                handleCreateOrUpdateEvent('future');
              }}
            >
              <Text style={styles.scopeOptionTitle}>
                {getUiExt(locale).thisAndFollowingEvents}
              </Text>
              <Text style={styles.scopeOptionSubtext}>
                {hasRecurrenceRuleChanged
                  ? locale === 'en'
                    ? `Apply the new recurrence schedule starting from ${startDate ? formatDateOnly(startDate) : ''} (earlier occurrences keep the previous schedule).`
                    : `Áp dụng chu kỳ lặp mới từ ngày ${startDate ? formatDateOnly(startDate) : ''} trở đi (các lần trước đó giữ nguyên lịch cũ).`
                  : locale === 'en'
                    ? `Update details (title, location, notes) from ${startDate ? formatDateOnly(startDate) : ''} onward while keeping the recurrence schedule unchanged.`
                    : `Cập nhật thông tin (tên, địa điểm, ghi chú) từ ngày ${startDate ? formatDateOnly(startDate) : ''} trở đi, chu kỳ lặp được giữ nguyên 100%.`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.scopeOptionBtn}
              activeOpacity={0.7}
              onPress={() => {
                setShowScopeModal(false);
                handleCreateOrUpdateEvent('all');
              }}
            >
              <Text style={styles.scopeOptionTitle}>
                {getUiExt(locale).allEvents}
              </Text>
              <Text style={styles.scopeOptionSubtext}>
                {getUiExt(locale).updateAllOccurrencesInThis}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.scopeModalFooter}>
            <TouchableOpacity
              style={styles.scopeModalCloseBtn}
              activeOpacity={0.7}
              onPress={() => setShowScopeModal(false)}
            >
              <Text style={styles.scopeModalCloseText}>{getUiExt(locale).close}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  {/* SCOPE CONFIRMATION MODAL CHO XÓA (3 OPTIONS HOẶC CONFIRM ĐƠN) */}
  const renderScopeDeleteModal = () => {
    if (!deleteModalState.isOpen || !deleteModalState.event) return null;
    const ev = deleteModalState.event;
    const occD = deleteModalState.occDate || selectedDate || new Date(ev.startTime);
    const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
    const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');

    return (
      <View style={styles.inModalPopupBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setDeleteModalState({ isOpen: false, event: null, occDate: null })}
        />
        <View style={[styles.scopeModalCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
          <Text style={[styles.scopeModalTitle, isDark && { color: colors.text }]}>
            {isRecurring
              ? getUiExt(locale).deleteRecurringEvent
              : getUiExt(locale).deleteEventPermanently}
          </Text>
          <Text style={[styles.scopeModalSubtitle, isDark && { color: colors.subtle }]}>
            {isRecurring
              ? getUiExt(locale).doYouWantToDelete
              : getUiExt(locale).areYouSureYouWant}
          </Text>

          {isRecurring ? (
            <View style={styles.scopeOptionsContainer}>
              <TouchableOpacity
                style={[styles.scopeOptionBtn, styles.scopeOptionBtnDelete, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
                activeOpacity={0.7}
                onPress={() => executeDelete('this')}
              >
                <Text style={[styles.scopeOptionTitle, { color: MOBILE_PALETTE.dangerRose }]}>
                  {getUiExt(locale).deleteThisEventOnly}
                </Text>
                <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                  {locale === 'en'
                    ? `Hide the event on ${formatDateOnly(occD)}. Other occurrences remain visible.`
                    : `Ẩn sự kiện vào ngày ${formatDateOnly(occD)}. Các lần khác vẫn hiển thị bình thường.`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.scopeOptionBtn, styles.scopeOptionBtnDelete, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
                activeOpacity={0.7}
                onPress={() => executeDelete('future')}
              >
                <Text style={[styles.scopeOptionTitle, { color: MOBILE_PALETTE.dangerRose }]}>
                  {getUiExt(locale).deleteThisAndFollowingEvents}
                </Text>
                <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                  {locale === 'en'
                    ? `Stop the recurring series starting from ${formatDateOnly(occD)}.`
                    : `Ngừng chuỗi lặp lại từ ngày ${formatDateOnly(occD)} trở đi.`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.scopeOptionBtn, styles.scopeOptionBtnDelete, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
                activeOpacity={0.7}
                onPress={() => executeDelete('all')}
              >
                <Text style={[styles.scopeOptionTitle, { color: MOBILE_PALETTE.dangerRose }]}>
                  {getUiExt(locale).deleteAllEvents}
                </Text>
                <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                  {getUiExt(locale).permanentlyDeleteTheEntireRecurring}
                </Text>
              </TouchableOpacity>

              <View style={styles.scopeModalFooter}>
                <TouchableOpacity
                  style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
                  activeOpacity={0.7}
                  onPress={() => setDeleteModalState({ isOpen: false, event: null, occDate: null })}
                >
                  <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                    {getUiExt(locale).close}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.scopeModalFooter, { justifyContent: 'flex-end', gap: 10, marginTop: 16 }]}>
              <TouchableOpacity
                style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
                activeOpacity={0.7}
                onPress={() => setDeleteModalState({ isOpen: false, event: null, occDate: null })}
              >
                <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                  {getUiExt(locale).close}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.scopeConfirmDeleteBtn}
                activeOpacity={0.7}
                onPress={() => executeDelete('all')}
              >
                <Text style={styles.scopeConfirmBtnText}>
                  {getUiExt(locale).confirmDelete}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  {/* SCOPE CONFIRMATION MODAL CHO HỦY (3 OPTIONS HOẶC CONFIRM ĐƠN) */}
  const renderScopeCancelModal = () => {
    if (!cancelModalState.isOpen || !cancelModalState.event) return null;
    const ev = cancelModalState.event;
    const occD = cancelModalState.occDate || selectedDate || new Date(ev.startTime);
    const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
    const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');

    return (
      <View style={styles.inModalPopupBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setCancelModalState({ isOpen: false, event: null, occDate: null })}
        />
        <View style={[styles.scopeModalCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
          <Text style={[styles.scopeModalTitle, isDark && { color: colors.text }]}>
            {isRecurring
              ? getUiExt(locale).cancelRecurringEvent
              : getUiExt(locale).cancelEvent}
          </Text>
          <Text style={[styles.scopeModalSubtitle, isDark && { color: colors.subtle }]}>
            {isRecurring
              ? getUiExt(locale).doYouWantToCancel
              : getUiExt(locale).areYouSureYouWant2}
          </Text>

          {isRecurring ? (
            <View style={styles.scopeOptionsContainer}>
              <TouchableOpacity
                style={[styles.scopeOptionBtn, styles.scopeOptionBtnCancel, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
                activeOpacity={0.7}
                onPress={() => executeCancel('this')}
              >
                <Text style={[styles.scopeOptionTitle, { color: MOBILE_PALETTE.warningDark }]}>
                  {getUiExt(locale).cancelThisEventOnly}
                </Text>
                <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                  {locale === 'en'
                    ? `Mark ${formatDateOnly(occD)} as cancelled. The event stays on the calendar for reference.`
                    : `Đánh dấu đã hủy cho ngày ${formatDateOnly(occD)}. Lịch hẹn vẫn lưu lại để nhóm theo dõi.`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.scopeOptionBtn, styles.scopeOptionBtnCancel, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
                activeOpacity={0.7}
                onPress={() => executeCancel('future')}
              >
                <Text style={[styles.scopeOptionTitle, { color: MOBILE_PALETTE.warningDark }]}>
                  {getUiExt(locale).cancelThisAndFollowingEvents}
                </Text>
                <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                  {locale === 'en'
                    ? `Mark occurrences from ${formatDateOnly(occD)} onward as cancelled.`
                    : `Đánh dấu đã hủy từ ngày ${formatDateOnly(occD)} trở đi.`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.scopeOptionBtn, styles.scopeOptionBtnCancel, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
                activeOpacity={0.7}
                onPress={() => executeCancel('all')}
              >
                <Text style={[styles.scopeOptionTitle, { color: MOBILE_PALETTE.warningDark }]}>
                  {getUiExt(locale).cancelAllEvents}
                </Text>
                <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                  {getUiExt(locale).markTheEntireRecurringSeries}
                </Text>
              </TouchableOpacity>

              <View style={styles.scopeModalFooter}>
                <TouchableOpacity
                  style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
                  activeOpacity={0.7}
                  onPress={() => setCancelModalState({ isOpen: false, event: null, occDate: null })}
                >
                  <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                    {getUiExt(locale).back}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.scopeModalFooter, { justifyContent: 'flex-end', gap: 10, marginTop: 16 }]}>
              <TouchableOpacity
                style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
                activeOpacity={0.7}
                onPress={() => setCancelModalState({ isOpen: false, event: null, occDate: null })}
              >
                <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                  {getUiExt(locale).back}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.scopeConfirmCancelBtn}
                activeOpacity={0.7}
                onPress={() => executeCancel('all')}
              >
                <Text style={styles.scopeConfirmBtnText}>
                  {getUiExt(locale).confirmCancel}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  {/* SCOPE CONFIRMATION MODAL CHO KHÔI PHỤC (2 OPTIONS HOẶC CONFIRM ĐƠN) */}
  const renderScopeRestoreModal = () => {
    if (!restoreModalState.isOpen || !restoreModalState.event) return null;
    const ev = restoreModalState.event;
    const occD = restoreModalState.occDate || selectedDate || new Date(ev.startTime);
    const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
    const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');

    return (
      <View style={styles.inModalPopupBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setRestoreModalState({ isOpen: false, event: null, occDate: null })}
        />
        <View style={[styles.scopeModalCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
          <Text style={[styles.scopeModalTitle, isDark && { color: colors.text }]}>
            {isRecurring
              ? getUiExt(locale).restoreRecurringEvent
              : getUiExt(locale).restoreEvent}
          </Text>
          <Text style={[styles.scopeModalSubtitle, isDark && { color: colors.subtle }]}>
            {isRecurring
              ? getUiExt(locale).doYouWantToRestore
              : getUiExt(locale).areYouSureYouWant3}
          </Text>

          {isRecurring ? (
            <View style={styles.scopeOptionsContainer}>
              <TouchableOpacity
                style={[styles.scopeOptionBtn, { borderColor: isDark ? MOBILE_PALETTE.primaryDark : MOBILE_PALETTE.token_A7F3D0, backgroundColor: isDark ? 'rgba(5, 150, 105, 0.15)' : MOBILE_PALETTE.token_F0FDF4 }]}
                activeOpacity={0.7}
                onPress={() => executeRestore('this')}
              >
                <Text style={[styles.scopeOptionTitle, { color: MOBILE_PALETTE.primaryDark }]}>
                  {getUiExt(locale).restoreThisEventOnly}
                </Text>
                <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                  {locale === 'en'
                    ? `Restore the event on ${formatDateOnly(occD)}. It will become active again.`
                    : `Khôi phục lịch hẹn cho ngày ${formatDateOnly(occD)}. Lịch hẹn sẽ hoạt động bình thường trở lại.`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.scopeOptionBtn, { borderColor: isDark ? MOBILE_PALETTE.primaryDark : MOBILE_PALETTE.token_A7F3D0, backgroundColor: isDark ? 'rgba(5, 150, 105, 0.15)' : MOBILE_PALETTE.token_F0FDF4 }]}
                activeOpacity={0.7}
                onPress={() => executeRestore('all')}
              >
                <Text style={[styles.scopeOptionTitle, { color: MOBILE_PALETTE.primaryDark }]}>
                  {getUiExt(locale).restoreAllEvents}
                </Text>
                <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                  {getUiExt(locale).restoreActiveStatusForThe}
                </Text>
              </TouchableOpacity>

              <View style={styles.scopeModalFooter}>
                <TouchableOpacity
                  style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
                  activeOpacity={0.7}
                  onPress={() => setRestoreModalState({ isOpen: false, event: null, occDate: null })}
                >
                  <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                    {getUiExt(locale).back}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.scopeModalFooter, { justifyContent: 'flex-end', gap: 10, marginTop: 16 }]}>
              <TouchableOpacity
                style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
                activeOpacity={0.7}
                onPress={() => setRestoreModalState({ isOpen: false, event: null, occDate: null })}
              >
                <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                  {getUiExt(locale).back}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.scopeConfirmCancelBtn, { backgroundColor: MOBILE_PALETTE.primaryDark }]}
                activeOpacity={0.7}
                onPress={() => executeRestore('all')}
              >
                <Text style={styles.scopeConfirmBtnText}>
                  {getUiExt(locale).confirmRestore}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  const togglePickerTarget = (
    target: 'start_date' | 'start_time' | 'end_date' | 'end_time',
  ) => {
    Keyboard.dismiss();
    Haptics.selectionAsync();
    if (activePickerTarget === target) {
      setActivePickerTarget(null);
      setIsPickerMonthYearOpen(false);
      return;
    }
    setActivePickerTarget(target);
    setIsPickerMonthYearOpen(false);
    if (target === 'start_date') {
      setPickerMonthDate(new Date(startDate.getFullYear(), startDate.getMonth(), 1));
    } else if (target === 'end_date') {
      setPickerMonthDate(new Date(endDate.getFullYear(), endDate.getMonth(), 1));
    }
  };

  const handlePickerPrev = () => {
    Haptics.selectionAsync();
    setPickerMonthDate(new Date(pickerYear, pickerMonth - 2, 1));
  };

  const handlePickerNext = () => {
    Haptics.selectionAsync();
    setPickerMonthDate(new Date(pickerYear, pickerMonth, 1));
  };

  // Cuộn bánh xe giờ & phút vào vị trí trung tâm khi hiển thị bộ chọn giờ
  useEffect(() => {
    if (activePickerTarget === 'start_time' || activePickerTarget === 'end_time') {
      const activeH = activePickerTarget === 'start_time' ? startHour : endHour;
      const activeM = activePickerTarget === 'start_time' ? startMinute : endMinute;
      const timer = setTimeout(() => {
        pickerHoursScrollRef.current?.scrollTo({ y: activeH * WHEEL_ITEM_HEIGHT, animated: false });
        pickerMinutesScrollRef.current?.scrollTo({ y: activeM * WHEEL_ITEM_HEIGHT, animated: false });
      }, 70);
      return () => clearTimeout(timer);
    }
  }, [activePickerTarget, startHour, startMinute, endHour, endMinute]);

  // Cuộn bánh xe tháng & năm vào vị trí trung tâm khi sổ xuống
  useEffect(() => {
    if (
      isPickerMonthYearOpen &&
      (activePickerTarget === 'start_date' || activePickerTarget === 'end_date')
    ) {
      const timer = setTimeout(() => {
        pickerMonthScrollRef.current?.scrollTo({ y: (pickerMonth - 1) * WHEEL_ITEM_HEIGHT, animated: false });
        const yIdx = YEARS.indexOf(pickerYear);
        if (yIdx !== -1) {
          pickerYearScrollRef.current?.scrollTo({ y: yIdx * WHEEL_ITEM_HEIGHT, animated: false });
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isPickerMonthYearOpen, pickerMonth, pickerYear, activePickerTarget]);

  const parsedEvents = useMemo(() => {
    return (events || []).map((ev) => ({
      event: ev,
      recurrenceConfig: parseEventRecurrence(ev.description).recurrenceConfig,
    }));
  }, [events]);

  const eventsByDay = useMemo(() => {
    return buildMonthEventsMap(parsedEvents, year, month);
  }, [parsedEvents, year, month]);

  const activeMonthEventsCountMap = useMemo(() => {
    const map: Record<number, number> = {};
    const daysInCurrentMonth = new Date(year, month, 0).getDate();
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      map[d] = eventsByDay.get(d)?.length || 0;
    }
    return map;
  }, [eventsByDay, year, month]);

  const selectedDayEvents = useMemo(() => {
    if (selectedDate.getMonth() + 1 !== month || selectedDate.getFullYear() !== year) {
      return [];
    }
    return eventsByDay.get(selectedDate.getDate()) || [];
  }, [eventsByDay, selectedDate, month, year]);

  const renderDatePicker = (target: 'start' | 'end') => {
    const isStart = target === 'start';
    const targetDate = isStart ? startDate : endDate;
    const setTargetDate = isStart ? setStartDate : setEndDate;

    const todayObj = new Date();
    const isTodayYearMonth =
      todayObj.getFullYear() === pickerYear && todayObj.getMonth() + 1 === pickerMonth;

    return (
      <View style={[styles.appleInlinePickerContainer, isDark && { backgroundColor: colors.surface, borderTopColor: colors.hairline }]}>
        {/* Month Navigation Row: Left has "Tháng MM YYYY", Right has < and > arrows */}
        <View style={styles.applePickerMonthNav}>
          <TouchableOpacity
            onPress={() => {
              setIsPickerMonthYearOpen((prev) => !prev);
              Haptics.selectionAsync();
            }}
            style={styles.applePickerMonthBtn}
            activeOpacity={0.7}
          >
            <Text style={[styles.applePickerMonthText, isDark && { color: colors.text }]}>
              {locale === 'en' ? `${EN_MONTH_NAMES[pickerMonth - 1]} ${pickerYear}` : `Tháng ${pickerMonth} ${pickerYear}`}
            </Text>
            {isPickerMonthYearOpen ? (
              <ChevronDown size={16} color={colors.primary} />
            ) : (
              <ChevronRight size={16} color={colors.primary} />
            )}
          </TouchableOpacity>

          {!isPickerMonthYearOpen && (
            <View style={styles.applePickerArrows}>
              <TouchableOpacity
                onPress={handlePickerPrev}
                style={styles.applePickerArrowBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <ChevronLeft size={20} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handlePickerNext}
                style={styles.applePickerArrowBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <ChevronRight size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Cố định chiều cao vùng nội dung lịch / bánh xe tháng năm để không bị co dãn */}
        <View style={styles.applePickerBodyFixedContainer}>
          {isPickerMonthYearOpen ? (
            /* Bánh xe cuộn Tháng & Năm có cục xám cố định */
            <View style={styles.wheelStage}>
              <View style={[styles.wheelCenterPill, isDark && { backgroundColor: colors.surface }]} pointerEvents="none" />

              {/* Cột Tháng */}
              <ScrollView
                ref={pickerMonthScrollRef}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_ITEM_HEIGHT}
                decelerationRate="fast"
                contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
                style={styles.wheelColumn}
                onMomentumScrollEnd={(e) => {
                  const y = e.nativeEvent.contentOffset.y;
                  const idx = Math.min(11, Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT)));
                  setPickerMonthDate(new Date(pickerYear, idx, 1));
                  Haptics.selectionAsync();
                }}
              >
                {monthNames.map((mName, idx) => {
                  const isSelected = idx === pickerMonth - 1;
                  return (
                    <TouchableOpacity
                      key={mName}
                      style={styles.wheelItem}
                      onPress={() => {
                        pickerMonthScrollRef.current?.scrollTo({ y: idx * WHEEL_ITEM_HEIGHT, animated: true });
                        setPickerMonthDate(new Date(pickerYear, idx, 1));
                        Haptics.selectionAsync();
                      }}
                    >
                      <Text style={[styles.wheelItemText, isDark && { color: colors.subtle }, isSelected && [styles.wheelItemTextSelected, isDark && { color: colors.text }]]}>
                        {mName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.wheelDivider} pointerEvents="none">
                <Text style={[styles.wheelDividerText, isDark && { color: colors.subtle }]}>/</Text>
              </View>

              {/* Cột Năm */}
              <ScrollView
                ref={pickerYearScrollRef}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_ITEM_HEIGHT}
                decelerationRate="fast"
                contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
                style={styles.wheelColumn}
                onMomentumScrollEnd={(e) => {
                  const y = e.nativeEvent.contentOffset.y;
                  const idx = Math.min(YEARS.length - 1, Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT)));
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
                      onPress={() => {
                        pickerYearScrollRef.current?.scrollTo({ y: idx * WHEEL_ITEM_HEIGHT, animated: true });
                        setPickerMonthDate(new Date(y, pickerMonth - 1, 1));
                        Haptics.selectionAsync();
                      }}
                    >
                      <Text style={[styles.wheelItemText, isDark && { color: colors.subtle }, isSelected && [styles.wheelItemTextSelected, isDark && { color: colors.text }]]}>
                        {y}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : (
            /* Chế độ xem Lưới ngày chuẩn Apple: số tròn, hôm nay màu nhấn */
            <View>
              <View style={styles.appleWeekdaysRow}>
                {weekdayHeaders.map((d) => (
                  <Text key={d} style={styles.appleWeekdayText}>
                    {d}
                  </Text>
                ))}
              </View>

              <View style={styles.appleDaysGrid}>
                {Array.from({ length: pickerFirstDayOfWeek }).map((_, i) => (
                  <View key={`empty-p-${i}`} style={styles.appleDayCell} />
                ))}

                {Array.from({ length: pickerDaysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const cellMidnight = new Date(pickerYear, pickerMonth - 1, dayNum).getTime();
                  const todayMidnight = new Date(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate()).getTime();
                  const isPastDay = calendarType !== CalendarEventType.ANNIVERSARY && cellMidnight < todayMidnight;
                  const isSelected =
                    targetDate.getDate() === dayNum &&
                    targetDate.getMonth() + 1 === pickerMonth &&
                    targetDate.getFullYear() === pickerYear;
                  const isToday = isTodayYearMonth && todayObj.getDate() === dayNum;

                  return (
                    <TouchableOpacity
                      key={`p-day-${dayNum}`}
                      style={[styles.appleDayCell, isPastDay && { opacity: 0.3 }]}
                      disabled={isPastDay}
                      onPress={() => {
                        const newD = new Date(pickerYear, pickerMonth - 1, dayNum);
                        setTargetDate(newD);
                        Haptics.selectionAsync();
                      }}
                      activeOpacity={0.6}
                    >
                      <View
                        style={[
                          styles.appleDayCircle,
                          isSelected && styles.appleDayCircleSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.appleDayNumber,
                            isDark && !isSelected && { color: colors.text },
                            isToday && !isSelected && styles.appleDayNumberToday,
                            isSelected && styles.appleDayNumberSelected,
                          ]}
                        >
                          {dayNum}
                        </Text>
                      </View>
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

  const renderTimePicker = (target: 'start' | 'end') => {
    const isStart = target === 'start';
    const activeHour = isStart ? startHour : endHour;
    const activeMinute = isStart ? startMinute : endMinute;
    const setHour = isStart ? setStartHour : setEndHour;
    const setMinute = isStart ? setStartMinute : setEndMinute;

    return (
      <View style={[styles.appleInlinePickerContainer, isDark && { backgroundColor: colors.surface, borderTopColor: colors.hairline }]}>
        {/* Bánh xe cuộn Giờ 24h & Phút thuần túy chuẩn Apple Drum-roll có cục xám cố định */}
        <View style={styles.wheelStage}>
          {/* Cục xám cố định ở chính giữa */}
          <View style={[styles.wheelCenterPill, isDark && { backgroundColor: colors.surface }]} pointerEvents="none" />

          {/* Cột Giờ 24h (00 - 23) */}
          <ScrollView
            ref={pickerHoursScrollRef}
            showsVerticalScrollIndicator={false}
            snapToInterval={WHEEL_ITEM_HEIGHT}
            decelerationRate="fast"
            contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
            style={styles.wheelColumn}
            onMomentumScrollEnd={(e) => {
              const y = e.nativeEvent.contentOffset.y;
              const idx = Math.min(23, Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT)));
              setHour(idx);
              Haptics.selectionAsync();
            }}
          >
            {HOURS.map((h) => {
              const isSelected = activeHour === h;
              return (
                <TouchableOpacity
                  key={`wh-${h}`}
                  style={styles.wheelItem}
                  onPress={() => {
                    pickerHoursScrollRef.current?.scrollTo({ y: h * WHEEL_ITEM_HEIGHT, animated: true });
                    setHour(h);
                    Haptics.selectionAsync();
                  }}
                >
                  <Text style={[styles.wheelItemText, isDark && { color: colors.subtle }, isSelected && [styles.wheelItemTextSelected, isDark && { color: colors.text }]]}>
                    {pad2(h)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Dấu hai chấm cố định */}
          <View style={styles.wheelDivider} pointerEvents="none">
            <Text style={[styles.wheelDividerText, isDark && { color: colors.subtle }]}>:</Text>
          </View>

          {/* Cột Phút (00 - 59) */}
          <ScrollView
            ref={pickerMinutesScrollRef}
            showsVerticalScrollIndicator={false}
            snapToInterval={WHEEL_ITEM_HEIGHT}
            decelerationRate="fast"
            contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
            style={styles.wheelColumn}
            onMomentumScrollEnd={(e) => {
              const y = e.nativeEvent.contentOffset.y;
              const idx = Math.min(59, Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT)));
              setMinute(idx);
              Haptics.selectionAsync();
            }}
          >
            {MINUTES.map((m) => {
              const isSelected = activeMinute === m;
              return (
                <TouchableOpacity
                  key={`wm-${m}`}
                  style={styles.wheelItem}
                  onPress={() => {
                    pickerMinutesScrollRef.current?.scrollTo({ y: m * WHEEL_ITEM_HEIGHT, animated: true });
                    setMinute(m);
                    Haptics.selectionAsync();
                  }}
                >
                  <Text style={[styles.wheelItemText, isDark && { color: colors.subtle }, isSelected && [styles.wheelItemTextSelected, isDark && { color: colors.text }]]}>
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

  // Picker Month calculations cho Ngày kết thúc lặp lại
  const endRepeatPickerYear = endRepeatPickerMonthDate.getFullYear();
  const endRepeatPickerMonth = endRepeatPickerMonthDate.getMonth() + 1;
  const endRepeatPickerDaysInMonth = new Date(
    endRepeatPickerYear,
    endRepeatPickerMonth,
    0,
  ).getDate();
  const endRepeatPickerFirstDayOfWeek = new Date(
    endRepeatPickerYear,
    endRepeatPickerMonth - 1,
    1,
  ).getDay();

  const handleEndRepeatPickerPrev = () => {
    Haptics.selectionAsync();
    setEndRepeatPickerMonthDate(
      new Date(endRepeatPickerYear, endRepeatPickerMonth - 2, 1),
    );
  };

  const handleEndRepeatPickerNext = () => {
    Haptics.selectionAsync();
    setEndRepeatPickerMonthDate(
      new Date(endRepeatPickerYear, endRepeatPickerMonth, 1),
    );
  };

  useEffect(() => {
    if (isEndRepeatMonthYearOpen) {
      const timer = setTimeout(() => {
        endRepeatPickerMonthScrollRef.current?.scrollTo({
          y: (endRepeatPickerMonth - 1) * WHEEL_ITEM_HEIGHT,
          animated: false,
        });
        const yIdx = YEARS.indexOf(endRepeatPickerYear);
        if (yIdx !== -1) {
          endRepeatPickerYearScrollRef.current?.scrollTo({
            y: yIdx * WHEEL_ITEM_HEIGHT,
            animated: false,
          });
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isEndRepeatMonthYearOpen, endRepeatPickerMonth, endRepeatPickerYear]);

  const renderEndRepeatDatePicker = () => {
    const todayObj = new Date();
    const isTodayYearMonth =
      todayObj.getFullYear() === endRepeatPickerYear &&
      todayObj.getMonth() + 1 === endRepeatPickerMonth;

    return (
      <View style={[styles.appleInlinePickerContainer, isDark && { backgroundColor: colors.surface, borderTopColor: colors.hairline }]}>
        <View style={styles.applePickerMonthNav}>
          <TouchableOpacity
            onPress={() => {
              setIsEndRepeatMonthYearOpen((prev) => !prev);
              Haptics.selectionAsync();
            }}
            style={styles.applePickerMonthBtn}
            activeOpacity={0.7}
          >
            <Text style={[styles.applePickerMonthText, isDark && { color: colors.text }]}>
              {locale === 'en'
                ? `${EN_MONTH_NAMES[endRepeatPickerMonth - 1]} ${endRepeatPickerYear}`
                : `Tháng ${endRepeatPickerMonth} ${endRepeatPickerYear}`}
            </Text>
            {isEndRepeatMonthYearOpen ? (
              <ChevronDown size={16} color={colors.primary} />
            ) : (
              <ChevronRight size={16} color={colors.primary} />
            )}
          </TouchableOpacity>

          {!isEndRepeatMonthYearOpen && (
            <View style={styles.applePickerArrows}>
              <TouchableOpacity
                onPress={handleEndRepeatPickerPrev}
                style={styles.applePickerArrowBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <ChevronLeft size={20} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleEndRepeatPickerNext}
                style={styles.applePickerArrowBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <ChevronRight size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.applePickerBodyFixedContainer}>
          {isEndRepeatMonthYearOpen ? (
            <View style={styles.wheelStage}>
              <View style={[styles.wheelCenterPill, isDark && { backgroundColor: colors.surface }]} pointerEvents="none" />
              <ScrollView
                ref={endRepeatPickerMonthScrollRef}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_ITEM_HEIGHT}
                decelerationRate="fast"
                contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
                style={styles.wheelColumn}
                onMomentumScrollEnd={(e) => {
                  const y = e.nativeEvent.contentOffset.y;
                  const idx = Math.min(11, Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT)));
                  setEndRepeatPickerMonthDate(new Date(endRepeatPickerYear, idx, 1));
                  Haptics.selectionAsync();
                }}
              >
                {monthNames.map((mName, idx) => {
                  const isSelected = idx === endRepeatPickerMonth - 1;
                  return (
                    <TouchableOpacity
                      key={mName}
                      style={styles.wheelItem}
                      onPress={() => {
                        endRepeatPickerMonthScrollRef.current?.scrollTo({
                          y: idx * WHEEL_ITEM_HEIGHT,
                          animated: true,
                        });
                        setEndRepeatPickerMonthDate(new Date(endRepeatPickerYear, idx, 1));
                        Haptics.selectionAsync();
                      }}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          isDark && { color: colors.subtle },
                          isSelected && [styles.wheelItemTextSelected, isDark && { color: colors.text }],
                        ]}
                      >
                        {mName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.wheelDivider} pointerEvents="none">
                <Text style={[styles.wheelDividerText, isDark && { color: colors.subtle }]}>/</Text>
              </View>

              <ScrollView
                ref={endRepeatPickerYearScrollRef}
                showsVerticalScrollIndicator={false}
                snapToInterval={WHEEL_ITEM_HEIGHT}
                decelerationRate="fast"
                contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
                style={styles.wheelColumn}
                onMomentumScrollEnd={(e) => {
                  const y = e.nativeEvent.contentOffset.y;
                  const idx = Math.min(
                    YEARS.length - 1,
                    Math.max(0, Math.round(y / WHEEL_ITEM_HEIGHT)),
                  );
                  setEndRepeatPickerMonthDate(
                    new Date(YEARS[idx], endRepeatPickerMonth - 1, 1),
                  );
                  Haptics.selectionAsync();
                }}
              >
                {YEARS.map((y, idx) => {
                  const isSelected = y === endRepeatPickerYear;
                  return (
                    <TouchableOpacity
                      key={y}
                      style={styles.wheelItem}
                      onPress={() => {
                        endRepeatPickerYearScrollRef.current?.scrollTo({
                          y: idx * WHEEL_ITEM_HEIGHT,
                          animated: true,
                        });
                        setEndRepeatPickerMonthDate(
                          new Date(y, endRepeatPickerMonth - 1, 1),
                        );
                        Haptics.selectionAsync();
                      }}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          isDark && { color: colors.subtle },
                          isSelected && [styles.wheelItemTextSelected, isDark && { color: colors.text }],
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
            <View>
              <View style={styles.appleWeekdaysRow}>
                {weekdayHeaders.map((d) => (
                  <Text key={d} style={styles.appleWeekdayText}>
                    {d}
                  </Text>
                ))}
              </View>

              <View style={styles.appleDaysGrid}>
                {Array.from({ length: endRepeatPickerFirstDayOfWeek }).map((_, i) => (
                  <View key={`empty-end-rep-${i}`} style={styles.appleDayCell} />
                ))}

                {Array.from({ length: endRepeatPickerDaysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const isSelected = Boolean(
                    recurrenceConfig.endDate &&
                    recurrenceConfig.endDate.getDate() === dayNum &&
                    recurrenceConfig.endDate.getMonth() + 1 === endRepeatPickerMonth &&
                    recurrenceConfig.endDate.getFullYear() === endRepeatPickerYear
                  );
                  const isToday = isTodayYearMonth && todayObj.getDate() === dayNum;

                  return (
                    <TouchableOpacity
                      key={`end-rep-day-${dayNum}`}
                      style={styles.appleDayCell}
                      onPress={() => {
                        const newD = new Date(
                          endRepeatPickerYear,
                          endRepeatPickerMonth - 1,
                          dayNum,
                        );
                        setRecurrenceConfig((prev) => ({
                          ...prev,
                          endType: 'on_date',
                          endDate: newD,
                        }));
                        setIsRecurrenceModified(true);
                        Haptics.selectionAsync();
                      }}
                      activeOpacity={0.6}
                    >
                      <View
                        style={[
                          styles.appleDayCircle,
                          isSelected && styles.appleDayCircleSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.appleDayNumber,
                            isDark && !isSelected && { color: colors.text },
                            isToday && !isSelected && styles.appleDayNumberToday,
                            isSelected && styles.appleDayNumberSelected,
                          ]}
                        >
                          {dayNum}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        {/* Nút Hủy ở trong lịch để đưa về dạng dd/mm/yyyy khi không muốn kết thúc lặp */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: MOBILE_PALETTE.borderIos,
          }}
        >
          <Text style={{ fontSize: 13, color: MOBILE_PALETTE.textIosMuted }}>
            {recurrenceConfig.endDate
              ? getUiExt(locale).endDateSelected
              : getUiExt(locale).noEndDateSet}
          </Text>
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync();
              setIsRecurrenceModified(true);
              setRecurrenceConfig((prev) => ({
                ...prev,
                endType: 'never',
                endDate: null,
              }));
              setIsEndRepeatPickerOpen(false);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 14, fontWeight: '500', color: MOBILE_PALETTE.danger }}>
              {getUiExt(locale).clear}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderCustomRepeatModal = () => {
    if (!isCustomRepeatOpen) return null;

    return (
      <View style={[styles.customRepeatModalContainer, isDark && { backgroundColor: colors.canvas }]}>
        {/* Navigation Header */}
        <View style={[styles.customRepeatHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
          <TouchableOpacity
            onPress={() => setIsCustomRepeatOpen(false)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.customRepeatCancelText, isDark && { color: colors.text }]}>
              {getUiExt(locale).cancel}
            </Text>
          </TouchableOpacity>

          <Text style={[styles.customRepeatTitle, isDark && { color: colors.text }]}>
            {getUiExt(locale).custom2}
          </Text>

          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync();
              setIsRecurrenceModified(true);
              setRecurrenceConfig({
                ...customRecConfig,
                isCustom: true,
              });
              setIsCustomRepeatOpen(false);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.customRepeatDoneText}>{getUiExt(locale).done}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.customRepeatScrollContent}>
          {/* Card 1: Chu kỳ & Khoảng cách lặp */}
          <View style={styles.appleGroupCard}>
            {/* Hàng Chu kỳ */}
            <View style={styles.appleRow}>
              <Text style={styles.appleRowLabel}>{getUiExt(locale).frequency}</Text>
              <View style={styles.appleSegmentWrapper}>
                {[
                  { key: 'daily', label: getUiExt(locale).day },
                  { key: 'weekly', label: getUiExt(locale).week },
                  { key: 'monthly', label: getUiExt(locale).month },
                  { key: 'yearly', label: getUiExt(locale).year },
                ].map((seg) => {
                  const isSel = customRecConfig.frequency === seg.key;
                  return (
                    <TouchableOpacity
                      key={seg.key}
                      style={[
                        styles.appleSegmentBtn,
                        isSel && styles.appleSegmentBtnActive,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setCustomRecConfig((prev) => ({
                          ...prev,
                          frequency: seg.key as RecurrenceFrequency,
                        }));
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.appleSegmentBtnText,
                          isSel && styles.appleSegmentBtnTextActive,
                        ]}
                      >
                        {seg.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.hairlineDivider} />

            {/* Hàng Khoảng cách lặp (Tần suất) */}
            <View style={styles.appleRow}>
              <Text style={styles.appleRowLabel}>{getUiExt(locale).every2}</Text>
              <View style={styles.appleStepperGroup}>
                <TouchableOpacity
                  style={styles.appleStepperMinusBtn}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setCustomRecConfig((prev) => ({
                      ...prev,
                      interval: Math.max(1, prev.interval - 1),
                    }));
                  }}
                  activeOpacity={0.6}
                >
                  <Minus size={14} color={colors.primary} strokeWidth={2.5} />
                </TouchableOpacity>

                <TextInput
                  style={styles.appleStepperInput}
                  keyboardType="number-pad"
                  value={String(customRecConfig.interval || 1)}
                  onChangeText={(val) => {
                    const num = parseInt(val.replace(/[^0-9]/g, ''), 10);
                    setCustomRecConfig((prev) => ({
                      ...prev,
                      interval: isNaN(num) ? 1 : Math.min(99, Math.max(1, num)),
                    }));
                  }}
                  selectTextOnFocus
                  maxLength={2}
                />

                <TouchableOpacity
                  style={styles.appleStepperPlusBtn}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setCustomRecConfig((prev) => ({
                      ...prev,
                      interval: Math.min(99, prev.interval + 1),
                    }));
                  }}
                  activeOpacity={0.6}
                >
                  <Plus size={14} color={colors.primary} strokeWidth={2.5} />
                </TouchableOpacity>

                <Text style={styles.appleStepperUnit}>
                  {customRecConfig.frequency === 'daily' && (getUiExt(locale).dayS)}
                  {customRecConfig.frequency === 'weekly' && (getUiExt(locale).weekS)}
                  {customRecConfig.frequency === 'monthly' && (getUiExt(locale).monthS)}
                  {customRecConfig.frequency === 'yearly' && (getUiExt(locale).yearS)}
                </Text>
              </View>
            </View>
          </View>

          {/* Card 2: Cấu hình chi tiết theo chu kỳ */}
          {/* Hằng tuần: Dải 7 nút tròn T2..CN */}
          {customRecConfig.frequency === 'weekly' && (
            <View style={styles.appleGroupCard}>
              <View style={styles.appleSubRow}>
                <Text style={styles.appleSubRowLabel}>
                  {getUiExt(locale).onDaysOfTheWeek}
                </Text>
              </View>
              <View style={styles.appleWeekdaysRowWrapper}>
                {[
                  { w: 2, label: getUiExt(locale).mon },
                  { w: 3, label: getUiExt(locale).tue },
                  { w: 4, label: getUiExt(locale).wed },
                  { w: 5, label: getUiExt(locale).thu },
                  { w: 6, label: getUiExt(locale).fri },
                  { w: 7, label: getUiExt(locale).sat },
                  { w: 1, label: getUiExt(locale).sun },
                ].map(({ w, label }) => {
                  const isSelected = customRecConfig.weeklyDays.includes(w);
                  return (
                    <TouchableOpacity
                      key={`apple-wk-${w}`}
                      style={[
                        styles.appleWeekdayPill,
                        isSelected && styles.appleWeekdayPillActive,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setCustomRecConfig((prev) => {
                          const exists = prev.weeklyDays.includes(w);
                          if (exists && prev.weeklyDays.length === 1) return prev;
                          const next = exists
                            ? prev.weeklyDays.filter((d) => d !== w)
                            : [...prev.weeklyDays, w];
                          return { ...prev, weeklyDays: next };
                        });
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.appleWeekdayPillText,
                          isSelected && styles.appleWeekdayPillTextActive,
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Hằng tháng: Segmented Control Theo ngày / Theo thứ */}
          {customRecConfig.frequency === 'monthly' && (
            <View style={styles.appleGroupCard}>
              <View style={styles.appleRow}>
                <Text style={styles.appleRowLabel}>{getUiExt(locale).repeatBy}</Text>
                <View style={styles.appleSegmentWrapper}>
                  <TouchableOpacity
                    style={[
                      styles.appleSegmentBtn,
                      customRecConfig.monthlyType === 'day_of_month' &&
                        styles.appleSegmentBtnActive,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setCustomRecConfig((prev) => ({
                        ...prev,
                        monthlyType: 'day_of_month',
                      }));
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.appleSegmentBtnText,
                        customRecConfig.monthlyType === 'day_of_month' &&
                          styles.appleSegmentBtnTextActive,
                      ]}
                    >
                      {getUiExt(locale).byDate}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.appleSegmentBtn,
                      customRecConfig.monthlyType === 'nth_weekday' &&
                        styles.appleSegmentBtnActive,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setCustomRecConfig((prev) => ({
                        ...prev,
                        monthlyType: 'nth_weekday',
                      }));
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.appleSegmentBtnText,
                        customRecConfig.monthlyType === 'nth_weekday' &&
                          styles.appleSegmentBtnTextActive,
                      ]}
                    >
                      {getUiExt(locale).byWeekday}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {customRecConfig.monthlyType === 'day_of_month' ? (
                <View style={styles.appleMainMonthGrid}>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                    const isSelected = customRecConfig.monthlyDay === d;
                    return (
                      <TouchableOpacity
                        key={`c-m-day-${d}`}
                        style={styles.appleDayCellContainer}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setCustomRecConfig((prev) => ({
                            ...prev,
                            monthlyDay: d,
                          }));
                        }}
                        activeOpacity={0.6}
                      >
                        <View
                          style={[
                            styles.appleDayNumberCircle,
                            isSelected && styles.appleDayNumberCircleActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.appleDayNumberText,
                              isSelected && styles.appleDayNumberTextActive,
                            ]}
                          >
                            {d}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View>
                  <View style={styles.hairlineDivider} />
                  <View style={styles.appleSubRow}>
                    <Text style={styles.appleSubRowLabel}>
                      {getUiExt(locale).occurrence}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.applePillsScroll}
                    >
                      {(
                        [
                          { key: 'first', label: getUiExt(locale).first },
                          { key: 'second', label: getUiExt(locale).second },
                          { key: 'third', label: getUiExt(locale).third },
                          { key: 'fourth', label: getUiExt(locale).fourth },
                          { key: 'last', label: getUiExt(locale).last },
                        ] as const
                      ).map((item) => {
                        const isSel = customRecConfig.monthlyNthOrder === item.key;
                        return (
                          <TouchableOpacity
                            key={item.key}
                            style={[
                              styles.applePill,
                              isSel && styles.applePillActive,
                            ]}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setCustomRecConfig((prev) => ({
                                ...prev,
                                monthlyNthOrder: item.key,
                              }));
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.applePillText,
                                isSel && styles.applePillTextActive,
                              ]}
                            >
                              {item.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <View style={styles.hairlineDivider} />
                  <View style={styles.appleSubRow}>
                    <Text style={styles.appleSubRowLabel}>
                      {getUiExt(locale).dayOfWeek}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.applePillsScroll}
                    >
                      {[
                        { w: 2, label: getUiExt(locale).monday },
                        { w: 3, label: getUiExt(locale).tuesday },
                        { w: 4, label: getUiExt(locale).wednesday },
                        { w: 5, label: getUiExt(locale).thursday },
                        { w: 6, label: getUiExt(locale).friday },
                        { w: 7, label: getUiExt(locale).saturday },
                        { w: 1, label: getUiExt(locale).sunday },
                      ].map(({ w, label }) => {
                        const isSel = customRecConfig.monthlyNthWeekday === w;
                        return (
                          <TouchableOpacity
                            key={`c-mnth-w-${w}`}
                            style={[
                              styles.applePill,
                              isSel && styles.applePillActive,
                            ]}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setCustomRecConfig((prev) => ({
                                ...prev,
                                monthlyNthWeekday: w,
                              }));
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.applePillText,
                                isSel && styles.applePillTextActive,
                              ]}
                            >
                              {label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Hằng năm: Segmented Control Theo ngày / Theo thứ */}
          {customRecConfig.frequency === 'yearly' && (
            <View style={styles.appleGroupCard}>
              <View style={styles.appleRow}>
                <Text style={styles.appleRowLabel}>{getUiExt(locale).repeatBy}</Text>
                <View style={styles.appleSegmentWrapper}>
                  <TouchableOpacity
                    style={[
                      styles.appleSegmentBtn,
                      customRecConfig.yearlyType === 'specific_date' &&
                        styles.appleSegmentBtnActive,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setCustomRecConfig((prev) => ({
                        ...prev,
                        yearlyType: 'specific_date',
                      }));
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.appleSegmentBtnText,
                        customRecConfig.yearlyType === 'specific_date' &&
                          styles.appleSegmentBtnTextActive,
                      ]}
                    >
                      {getUiExt(locale).byDate}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.appleSegmentBtn,
                      customRecConfig.yearlyType === 'nth_weekday' &&
                        styles.appleSegmentBtnActive,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setCustomRecConfig((prev) => ({
                        ...prev,
                        yearlyType: 'nth_weekday',
                      }));
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.appleSegmentBtnText,
                        customRecConfig.yearlyType === 'nth_weekday' &&
                          styles.appleSegmentBtnTextActive,
                      ]}
                    >
                      {getUiExt(locale).byWeekday}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {customRecConfig.yearlyType === 'specific_date' ? (
                <View>
                  <View style={styles.hairlineDivider} />
                  <View style={styles.appleSubRow}>
                    <Text style={styles.appleSubRowLabel}>
                      {getUiExt(locale).selectMonth}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.applePillsScroll}
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                        const isSel = customRecConfig.yearlyMonth === m;
                        return (
                          <TouchableOpacity
                            key={`c-yr-m-${m}`}
                            style={[
                              styles.applePill,
                              isSel && styles.applePillActive,
                            ]}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setCustomRecConfig((prev) => ({
                                ...prev,
                                yearlyMonth: m,
                              }));
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.applePillText,
                                isSel && styles.applePillTextActive,
                              ]}
                            >
                              {locale === 'en' ? EN_MONTH_SHORT[m - 1] : `Tháng ${m}`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <View style={styles.appleMonthDaysGrid}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                      const isSelected = customRecConfig.yearlyDay === d;
                      return (
                        <TouchableOpacity
                          key={`c-yr-day-${d}`}
                          style={styles.appleDayCellContainer}
                          onPress={() => {
                            Haptics.selectionAsync();
                            setCustomRecConfig((prev) => ({
                              ...prev,
                              yearlyDay: d,
                            }));
                          }}
                          activeOpacity={0.6}
                        >
                          <View
                            style={[
                              styles.appleDayNumberCircle,
                              isSelected && styles.appleDayNumberCircleActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.appleDayNumberText,
                                isSelected && styles.appleDayNumberTextActive,
                              ]}
                            >
                              {d}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : (
                <View>
                  <View style={styles.hairlineDivider} />
                  <View style={styles.appleSubRow}>
                    <Text style={styles.appleSubRowLabel}>
                      {getUiExt(locale).occurrence}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.applePillsScroll}
                    >
                      {(
                        [
                          { key: 'first', label: getUiExt(locale).first },
                          { key: 'second', label: getUiExt(locale).second },
                          { key: 'third', label: getUiExt(locale).third },
                          { key: 'fourth', label: getUiExt(locale).fourth },
                          { key: 'last', label: getUiExt(locale).last },
                        ] as const
                      ).map((item) => {
                        const isSel = customRecConfig.yearlyNthOrder === item.key;
                        return (
                          <TouchableOpacity
                            key={`c-yr-nth-${item.key}`}
                            style={[
                              styles.applePill,
                              isSel && styles.applePillActive,
                            ]}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setCustomRecConfig((prev) => ({
                                ...prev,
                                yearlyNthOrder: item.key,
                              }));
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.applePillText,
                                isSel && styles.applePillTextActive,
                              ]}
                            >
                              {item.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <View style={styles.hairlineDivider} />
                  <View style={styles.appleSubRow}>
                    <Text style={styles.appleSubRowLabel}>
                      {getUiExt(locale).dayOfWeek}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.applePillsScroll}
                    >
                      {[
                        { w: 2, label: getUiExt(locale).monday },
                        { w: 3, label: getUiExt(locale).tuesday },
                        { w: 4, label: getUiExt(locale).wednesday },
                        { w: 5, label: getUiExt(locale).thursday },
                        { w: 6, label: getUiExt(locale).friday },
                        { w: 7, label: getUiExt(locale).saturday },
                        { w: 1, label: getUiExt(locale).sunday },
                      ].map(({ w, label }) => {
                        const isSel = customRecConfig.yearlyNthWeekday === w;
                        return (
                          <TouchableOpacity
                            key={`c-yr-wk-${w}`}
                            style={[
                              styles.applePill,
                              isSel && styles.applePillActive,
                            ]}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setCustomRecConfig((prev) => ({
                                ...prev,
                                yearlyNthWeekday: w,
                              }));
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.applePillText,
                                isSel && styles.applePillTextActive,
                              ]}
                            >
                              {label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <View style={styles.hairlineDivider} />
                  <View style={styles.appleSubRow}>
                    <Text style={styles.appleSubRowLabel}>
                      {getUiExt(locale).inMonth}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.applePillsScroll}
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                        const isSel = customRecConfig.yearlyNthMonth === m;
                        return (
                          <TouchableOpacity
                            key={`c-yr-nth-m-${m}`}
                            style={[
                              styles.applePill,
                              isSel && styles.applePillActive,
                            ]}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setCustomRecConfig((prev) => ({
                                ...prev,
                                yearlyNthMonth: m,
                              }));
                            }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.applePillText,
                                isSel && styles.applePillTextActive,
                              ]}
                            >
                              {locale === 'en' ? EN_MONTH_SHORT[m - 1] : `Tháng ${m}`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Card 3: Tóm tắt */}
          <View style={[styles.appleGroupCard, { padding: 0 }]}>
            <View style={styles.appleSectionFooter}>
              <Info size={14} color={colors.primary} style={{ marginTop: 2 }} />
              <Text style={styles.appleSectionFooterText}>
                {formatLocalizedRecurrenceSummary(customRecConfig, locale)}
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  // Xử lý Bình chọn (RSVP) - Nếu là sự kiện lặp lại thì hỏi phạm vi áp dụng
  const handleVoteOptionClick = (status: EventRsvpStatus) => {
    if (!detailEvent || detailEvent.isCancelled) return;
    setIsDetailPollModalOpen(false);

    const { recurrenceConfig: rec } = parseEventRecurrence(detailEvent.description);
    const isRecurring = Boolean(rec && rec.frequency !== 'none');

    if (isRecurring) {
      setPendingPollStatus(status);
      setShowPollScopeModal(true);
    } else {
      executeVote(status, 'all');
    }
  };

  const executeVote = async (status: EventRsvpStatus, scope: 'this' | 'future' | 'all') => {
    const targetEvent = detailEvent || pendingPollTarget?.event;
    if (!targetEvent) return;
    const currentOccDate = detailEvent
      ? detailOccurrenceDate || selectedDate || new Date(detailEvent.startTime)
      : pendingPollTarget?.occDate || new Date(targetEvent.startTime);
    const { recurrenceConfig, cleanDesc } = parseEventRecurrence(targetEvent.description);
    const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');

    try {
      Haptics.selectionAsync();

      const occKey = formatDateKey(currentOccDate);
      if (isRecurring && scope === 'this') {
        const exceptions = { ...(recurrenceConfig?.exceptions || {}) };
        exceptions[occKey] = {
          ...(exceptions[occKey] || { originalDate: occKey }),
        };
        const updatedParentRecurrence: RecurrenceConfig = {
          ...(recurrenceConfig!),
          exceptions,
        };
        const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, cleanDesc);

        await updateCalendarEventApi(circleId, targetEvent.id, {
          description: updatedParentDesc,
        });

        await respondCalendarEventRsvpApi(circleId, targetEvent.id, { status, occurrenceDate: occKey });
      } else {
        await respondCalendarEventRsvpApi(circleId, targetEvent.id, { status, occurrenceDate: occKey });
      }

      const buildNextRsvps = (existing: CalendarEventRsvpEntity[] = []) => {
        const filtered = existing.filter((r) => r.userId !== user?.id);
        const newRsvp: CalendarEventRsvpEntity = {
          id: `rsvp-${Date.now()}`,
          eventId: targetEvent.id,
          userId: user?.id || '',
          status,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          user: user
            ? {
                id: user.id,
                email: user.email,
                profile: user.profile
                  ? {
                      displayName: user.profile.displayName || (getUiExt(locale).me),
                      avatarUrl: user.profile.avatarUrl,
                    }
                  : null,
              }
            : undefined,
        };
        return [...filtered, newRsvp];
      };

      setDetailEvent((prev) => {
        if (!prev || prev.id !== targetEvent.id) return prev;
        return {
          ...prev,
          rsvps: buildNextRsvps(prev.rsvps || []),
        };
      });
      setAllSearchEvents((list) =>
        list.map((item) =>
          item.id === targetEvent.id ? { ...item, rsvps: buildNextRsvps(item.rsvps || []) } : item,
        ),
      );
      setEvents((list) =>
        list.map((item) =>
          item.id === targetEvent.id ? { ...item, rsvps: buildNextRsvps(item.rsvps || []) } : item,
        ),
      );

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      loadEvents();
      loadAllSearchEvents();
    } catch (err: any) {
      Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotSubmitRsvp));
    } finally {
      setShowPollScopeModal(false);
      setPendingPollStatus(null);
      setPendingPollTarget(null);
    }
  };

  // Chọn thời gian nhắc nhở: Hỏi xác nhận hoặc phạm vi áp dụng
  const handleReminderOptionSelect = (optionValue: string) => {
    if (!detailEvent || isUpdatingReminder) return;
    setIsQuickReminderModalOpen(false);

    const { recurrenceConfig: rec } = parseEventRecurrence(detailEvent.description);
    const isRecurring = Boolean(rec && rec.frequency !== 'none');

    setPendingReminderValue(optionValue);
    if (isRecurring) {
      setShowReminderScopeModal(true);
    } else {
      setShowReminderConfirmModal(true);
    }
  };

  const executeReminder = async (scope: 'this' | 'future' | 'all') => {
    if (!detailEvent || !pendingReminderValue) return;
    const newVal = pendingReminderValue;
    const currentOccDate = detailOccurrenceDate || selectedDate || new Date(detailEvent.startTime);
    const { recurrenceConfig, cleanDesc } = parseEventRecurrence(detailEvent.description);
    const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');

    setIsUpdatingReminder(true);
    setShowReminderScopeModal(false);
    setShowReminderConfirmModal(false);

    try {
      const diffMins = newVal !== 'none' ? parseInt(newVal, 10) : null;
      const evStart = new Date(detailEvent.startTime);
      const occStartDate = new Date(
        currentOccDate.getFullYear(),
        currentOccDate.getMonth(),
        currentOccDate.getDate(),
        evStart.getHours(),
        evStart.getMinutes(),
        0,
      );

      if (isRecurring && scope === 'this') {
        const occKey = formatDateKey(currentOccDate);
        let standaloneReminderIso: string | null = null;
        if (diffMins !== null) {
          const s = new Date(occStartDate);
          s.setMinutes(s.getMinutes() - diffMins);
          standaloneReminderIso = s.toISOString();
        }

        const exceptions = { ...(recurrenceConfig?.exceptions || {}) };
        exceptions[occKey] = {
          ...(exceptions[occKey] || { originalDate: occKey }),
          reminderTime: standaloneReminderIso,
        };
        const updatedParentRecurrence: RecurrenceConfig = {
          ...(recurrenceConfig!),
          exceptions,
        };
        const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, cleanDesc);

        const updatedEv = await updateCalendarEventApi(circleId, detailEvent.id, {
          description: updatedParentDesc,
        });

        const resolved = resolveEventOccurrence(updatedEv, currentOccDate);
        setDetailEvent(resolved);
      } else {
        // Cập nhật tất cả các lần (hoặc sự kiện đơn)
        let newReminderTime: string | null = null;
        if (newVal !== 'none') {
          const minutes = parseInt(newVal, 10);
          const startMs = new Date(detailEvent.startTime).getTime();
          newReminderTime = new Date(startMs - minutes * 60 * 1000).toISOString();
        }

        await updateCalendarEventApi(circleId, detailEvent.id, {
          reminderTime: newReminderTime as any,
        });

        setDetailEvent((prev) =>
          prev && prev.id === detailEvent.id
            ? { ...prev, reminderTime: newReminderTime as any }
            : prev,
        );
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      loadEvents();
      loadAllSearchEvents();
    } catch (err: any) {
      Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotUpdateReminder));
    } finally {
      setIsUpdatingReminder(false);
      setPendingReminderValue(null);
    }
  };

  {/* SCOPE MODAL KHI BÌNH CHỌN CHO SỰ KIỆN LẶP LẠI (3 OPTIONS) */}
  const renderPollScopeModal = () => {
    const activeEvent = detailEvent || pendingPollTarget?.event;
    if (!showPollScopeModal || !activeEvent) return null;
    const currentOccDate = detailEvent
      ? detailOccurrenceDate || selectedDate || new Date(detailEvent.startTime)
      : pendingPollTarget?.occDate || new Date(activeEvent.startTime);

    return (
      <View style={styles.inModalPopupBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => {
            setShowPollScopeModal(false);
            setPendingPollStatus(null);
            setPendingPollTarget(null);
          }}
        />
        <View style={[styles.scopeModalCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
          <Text style={[styles.scopeModalTitle, isDark && { color: colors.text }]}>
            {getUiExt(locale).howWouldYouLikeTo2}
          </Text>

          <View style={styles.scopeOptionsContainer}>
            <TouchableOpacity
              style={[styles.scopeOptionBtn, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
              activeOpacity={0.7}
              onPress={() => executeVote(pendingPollStatus!, 'this')}
            >
              <Text style={[styles.scopeOptionTitle, isDark && { color: colors.text }]}>
                {getUiExt(locale).thisEventOnly}
              </Text>
              <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                {locale === 'en'
                  ? `Apply response only to ${formatDateOnly(currentOccDate)}; other occurrences stay the same.`
                  : `Chỉ áp dụng phản hồi cho riêng ngày ${formatDateOnly(currentOccDate)}, các lần khác giữ nguyên.`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.scopeOptionBtn, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
              activeOpacity={0.7}
              onPress={() => executeVote(pendingPollStatus!, 'future')}
            >
              <Text style={[styles.scopeOptionTitle, isDark && { color: colors.text }]}>
                {getUiExt(locale).thisAndFollowingEvents}
              </Text>
              <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                {locale === 'en'
                  ? `Apply response from ${formatDateOnly(currentOccDate)} onward.`
                  : `Áp dụng phản hồi từ ngày ${formatDateOnly(currentOccDate)} trở đi.`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.scopeOptionBtn, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
              activeOpacity={0.7}
              onPress={() => executeVote(pendingPollStatus!, 'all')}
            >
              <Text style={[styles.scopeOptionTitle, isDark && { color: colors.text }]}>
                {getUiExt(locale).allEvents}
              </Text>
              <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                {getUiExt(locale).updateResponseForAllOccurrences}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.scopeModalFooter}>
            <TouchableOpacity
              style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
              activeOpacity={0.7}
              onPress={() => {
                setShowPollScopeModal(false);
                setPendingPollStatus(null);
              }}
            >
              <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                {getUiExt(locale).close}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  {/* SCOPE MODAL KHI CẬP NHẬT NHẮC HẸN CHO SỰ KIỆN LẶP LẠI (3 OPTIONS) */}
  const renderReminderScopeModal = () => {
    if (!showReminderScopeModal || !detailEvent) return null;
    const currentOccDate = detailOccurrenceDate || selectedDate || new Date(detailEvent.startTime);

    return (
      <View style={styles.inModalPopupBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => {
            setShowReminderScopeModal(false);
            setPendingReminderValue(null);
          }}
        />
        <View style={[styles.scopeModalCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
          <Text style={[styles.scopeModalTitle, isDark && { color: colors.text }]}>
            {getUiExt(locale).howWouldYouLikeTo2}
          </Text>

          <View style={styles.scopeOptionsContainer}>
            <TouchableOpacity
              style={[styles.scopeOptionBtn, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
              activeOpacity={0.7}
              onPress={() => executeReminder('this')}
            >
              <Text style={[styles.scopeOptionTitle, isDark && { color: colors.text }]}>
                {getUiExt(locale).thisEventOnly}
              </Text>
              <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                {locale === 'en'
                  ? `Only change ${formatDateOnly(currentOccDate)}; other occurrences stay the same.`
                  : `Chỉ thay đổi riêng ngày ${formatDateOnly(currentOccDate)}, các lần khác giữ nguyên.`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.scopeOptionBtn, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
              activeOpacity={0.7}
              onPress={() => executeReminder('future')}
            >
              <Text style={[styles.scopeOptionTitle, isDark && { color: colors.text }]}>
                {getUiExt(locale).thisAndFollowingEvents}
              </Text>
              <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                {locale === 'en'
                  ? `Apply changes from ${formatDateOnly(currentOccDate)} onward.`
                  : `Áp dụng thay đổi từ ngày ${formatDateOnly(currentOccDate)} trở đi.`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.scopeOptionBtn, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
              activeOpacity={0.7}
              onPress={() => executeReminder('all')}
            >
              <Text style={[styles.scopeOptionTitle, isDark && { color: colors.text }]}>
                {getUiExt(locale).allEvents}
              </Text>
              <Text style={[styles.scopeOptionSubtext, isDark && { color: colors.subtle }]}>
                {getUiExt(locale).updateTheReminderTimeFor}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.scopeModalFooter}>
            <TouchableOpacity
              style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
              activeOpacity={0.7}
              onPress={() => {
                setShowReminderScopeModal(false);
                setPendingReminderValue(null);
              }}
            >
              <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                {getUiExt(locale).close}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  {/* CONFIRMATION MODAL KHI CẬP NHẬT NHẮC HẸN CHO SỰ KIỆN ĐƠN */}
  const renderReminderConfirmModal = () => {
    if (!showReminderConfirmModal || !detailEvent) return null;

    return (
      <View style={styles.inModalPopupBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => {
            setShowReminderConfirmModal(false);
            setPendingReminderValue(null);
          }}
        />
        <View style={[styles.scopeModalCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
          <Text style={[styles.scopeModalTitle, isDark && { color: colors.text }]}>
            {getUiExt(locale).updateReminderTime}
          </Text>
          <Text style={[styles.scopeModalSubtitle, isDark && { color: colors.subtle }]}>
            {getUiExt(locale).areYouSureYouWant4}
          </Text>

          <View style={[styles.scopeModalFooter, { justifyContent: 'flex-end', gap: 10, marginTop: 16 }]}>
            <TouchableOpacity
              style={[styles.scopeModalCloseBtn, isDark && { backgroundColor: colors.surface }]}
              activeOpacity={0.7}
              onPress={() => {
                setShowReminderConfirmModal(false);
                setPendingReminderValue(null);
              }}
            >
              <Text style={[styles.scopeModalCloseText, isDark && { color: MOBILE_PALETTE.borderLight }]}>
                {getUiExt(locale).close}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.scopeConfirmPrimaryBtn}
              activeOpacity={0.7}
              onPress={() => executeReminder('all')}
            >
              <Text style={styles.scopeConfirmBtnText}>
                {getUiExt(locale).update}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  {/* Màn hình Chi tiết lịch hẹn (Full-Screen View, không phải popup) */}
  const renderDetailScreen = () => {
    if (!detailEvent) return null;
    const { cleanDesc, recurrenceConfig } = parseEventRecurrence(detailEvent.description);
    const isBodyPlaceholder = cleanDesc.trim().toLowerCase() === 'body';
    const hasValidDesc = Boolean(cleanDesc && !isBodyPlaceholder);
    const cleanDescriptionText = hasValidDesc ? cleanDesc.trim() : '';

    

    const currentOccDate = detailOccurrenceDate || selectedDate || new Date(detailEvent.startTime);
    const currentOccKey = formatDateKey(currentOccDate);

    const rawMasterStart = (detailEvent as any).masterStartTime || detailEvent.startTime;
    const rawMasterEnd = (detailEvent as any).masterEndTime !== undefined ? (detailEvent as any).masterEndTime : detailEvent.endTime;
    const startDateObj = new Date(rawMasterStart);
    const endDateObj = rawMasterEnd ? new Date(rawMasterEnd) : null;

    // Tính ngày kết thúc của lần diễn ra này (occurrence end date)
    const occEndDate = (() => {
      if (!endDateObj) return currentOccDate;
      const startBaseDay = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate()).getTime();
      const endBaseDay = new Date(endDateObj.getFullYear(), endDateObj.getMonth(), endDateObj.getDate()).getTime();
      const dayOffset = Math.round((endBaseDay - startBaseDay) / (24 * 60 * 60 * 1000));
      const res = new Date(currentOccDate);
      res.setDate(res.getDate() + dayOffset);
      return res;
    })();

    // Active stage / rule at currentOccDate
    const activeStage = (recurrenceConfig?.stages && recurrenceConfig.stages.length > 0)
      ? getActiveStageForDate(recurrenceConfig.stages, currentOccKey, currentOccDate)
      : null;
    const activeRule = activeStage || recurrenceConfig;

    // Recurrence summary (Luôn có chữ 'Lặp lại', phản ánh đúng chu kỳ tại currentOccDate)
    let repeatSummary = getUiExt(locale).doesNotRepeat;
    const hasRecurrence = Boolean(
      (activeRule && activeRule.frequency !== 'none') ||
      (recurrenceConfig && recurrenceConfig.frequency !== 'none') ||
      (detailEvent.description && (detailEvent.description.includes('[Lặp lại:') || detailEvent.description.includes('[RECURRENCE:')))
    );
    if (activeRule && activeRule.frequency !== 'none') {
      let cfg: RecurrenceConfig = {
        ...recurrenceConfig!,
        frequency: activeRule.frequency,
        interval: activeRule.interval || 1,
        weeklyDays: activeRule.weeklyDays && activeRule.weeklyDays.length > 0
          ? activeRule.weeklyDays
          : (activeRule.frequency === 'weekly' ? [getWeekdayNumber(currentOccDate)] : []),
        monthlyType: activeRule.monthlyType || 'day_of_month',
        monthlyDay: activeRule.monthlyDay || currentOccDate.getDate(),
        monthlyNthOrder: activeRule.monthlyNthOrder || getNthOrderFromDate(currentOccDate),
        monthlyNthWeekday: activeRule.monthlyNthWeekday || getWeekdayNumber(currentOccDate),
        yearlyType: activeRule.yearlyType || 'specific_date',
        yearlyDay: activeRule.yearlyDay || currentOccDate.getDate(),
        yearlyMonth: activeRule.yearlyMonth || currentOccDate.getMonth() + 1,
        yearlyNthOrder: activeRule.yearlyNthOrder || getNthOrderFromDate(currentOccDate),
        yearlyNthWeekday: activeRule.yearlyNthWeekday || getWeekdayNumber(currentOccDate),
        yearlyNthMonth: activeRule.yearlyNthMonth || currentOccDate.getMonth() + 1,
      };
      const summary = formatLocalizedRecurrenceSummary(cfg, locale);
      if (locale === 'en') {
        repeatSummary = summary.toLowerCase().startsWith('repeats')
          ? summary
          : `Repeats ${summary.charAt(0).toLowerCase() + summary.slice(1)}`;
      } else {
        repeatSummary = summary.toLowerCase().startsWith('lặp lại')
          ? summary
          : `Lặp lại ${summary.charAt(0).toLowerCase() + summary.slice(1)}`;
      }
    } else if (detailEvent.description) {
      const match = detailEvent.description.match(/\[Lặp lại:\s*([^\]]+)\]/);
      if (match) {
        const rawTxt = match[1].trim();
        if (locale === 'en') {
          repeatSummary = `Repeats (${rawTxt})`;
        } else {
          repeatSummary = rawTxt.toLowerCase().startsWith('lặp lại')
            ? rawTxt
            : `Lặp lại ${rawTxt.charAt(0).toLowerCase() + rawTxt.slice(1)}`;
        }
      }
    }

    const currentTitle = (() => {
      const ex = recurrenceConfig?.exceptions?.[currentOccKey];
      if (ex?.eventTitle) return ex.eventTitle;
      if (activeStage?.eventTitle) return activeStage.eventTitle;
      return (detailEvent as any).masterTitle || detailEvent.eventTitle;
    })();

    const currentLocation = (() => {
      const ex = recurrenceConfig?.exceptions?.[currentOccKey];
      if (ex?.location !== undefined) return ex.location;
      if (activeStage?.location !== undefined) return activeStage.location;
      return detailEvent.location;
    })();

    const dateLocaleTag = getUiExt(locale).enUs;
    let reminderLabel = getUiExt(locale).noReminder;
    if (detailEvent.reminderTime) {
      const remDate = new Date(detailEvent.reminderTime);
      const remTimeStr = remDate.toLocaleTimeString(dateLocaleTag, { hour: '2-digit', minute: '2-digit' });
      const diffMinutes = Math.round((startDateObj.getTime() - remDate.getTime()) / (60 * 1000));
      if (diffMinutes <= 0) {
        reminderLabel = getUiExt(locale).atTimeOfEvent;
      } else if (diffMinutes >= 1440) {
        const days = Math.round(diffMinutes / 1440);
        reminderLabel =
          locale === 'en'
            ? `${days} ${days === 1 ? 'day' : 'days'} before (${remTimeStr})`
            : `Trước ${days} ngày (${remTimeStr})`;
      } else if (diffMinutes >= 60) {
        const hours = Math.round(diffMinutes / 60);
        reminderLabel =
          locale === 'en'
            ? `${hours} ${hours === 1 ? 'hour' : 'hours'} before (${remTimeStr})`
            : `Trước ${hours} giờ (${remTimeStr})`;
      } else {
        reminderLabel =
          locale === 'en'
            ? `${diffMinutes} ${diffMinutes === 1 ? 'minute' : 'minutes'} before (${remTimeStr})`
            : `Trước ${diffMinutes} phút (${remTimeStr})`;
      }
    }

    const yesRsvps = detailEvent.rsvps?.filter((r) => r.status === EventRsvpStatus.YES) || [];
    const maybeRsvps = detailEvent.rsvps?.filter((r) => r.status === EventRsvpStatus.MAYBE) || [];
    const noRsvps = detailEvent.rsvps?.filter((r) => r.status === EventRsvpStatus.NO) || [];
    const totalRsvps = yesRsvps.length + maybeRsvps.length + noRsvps.length;
    const myRsvp = detailEvent.rsvps?.find((r) => r.userId === user?.id)?.status;
    const now = new Date();
    const occStartDateTime = new Date(
      currentOccDate.getFullYear(),
      currentOccDate.getMonth(),
      currentOccDate.getDate(),
      startDateObj.getHours(),
      startDateObj.getMinutes(),
      0,
    );
    let occEndDateTime: Date;
    if (endDateObj) {
      const durationMs = Math.max(0, endDateObj.getTime() - startDateObj.getTime());
      occEndDateTime = new Date(occStartDateTime.getTime() + durationMs);
    } else {
      occEndDateTime = new Date(
        currentOccDate.getFullYear(),
        currentOccDate.getMonth(),
        currentOccDate.getDate(),
        23,
        59,
        59,
      );
    }
    const detailType = ((detailEvent as any).eventType || CalendarEventType.EVENT) as CalendarEventType;
    const isThisOccurrenceCancelled = isEventCancelledOnDate(detailEvent, currentOccDate);
    const isOccStarted = now.getTime() >= occStartDateTime.getTime();
    const isEnded = now.getTime() > occEndDateTime.getTime();
    const isPollClosed = isThisOccurrenceCancelled || isEnded;
    const isHappeningNow = !isThisOccurrenceCancelled && !isEnded && isOccStarted;
    const canManageDetailEvent = Boolean(
      detailEvent.creator?.userId === user?.id ||
        detailEvent.createdById === user?.id ||
        activeCircle?.role === 'OWNER',
    );

    const activeReminderOptionValue = (() => {
      if (!detailEvent?.reminderTime) return 'none';
      const remMs = new Date(detailEvent.reminderTime).getTime();
      const startMs = new Date(detailEvent.startTime).getTime();
      const diffMinutes = Math.round((startMs - remMs) / (60 * 1000));
      if (diffMinutes <= 0) return '0';
      const found = reminderOptions.find((o) => o.value === String(diffMinutes));
      return found ? found.value : String(diffMinutes);
    })();

    const evStartDay = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate());
    const currentOccDay = new Date(currentOccDate.getFullYear(), currentOccDate.getMonth(), currentOccDate.getDate());
    const isPrevDisabled = currentOccDay.getTime() <= evStartDay.getTime();
    const isNextDisabled = Boolean(
      recurrenceConfig?.endType === 'on_date' &&
        recurrenceConfig?.endDate &&
        currentOccDay.getTime() >=
          new Date(
            new Date(recurrenceConfig.endDate).getFullYear(),
            new Date(recurrenceConfig.endDate).getMonth(),
            new Date(recurrenceConfig.endDate).getDate(),
          ).getTime()
    );

    const handleJumpOccurrence = (direction: 'next' | 'prev') => {
      if (direction === 'prev' && isPrevDisabled) return;
      if (direction === 'next' && isNextDisabled) return;

      const baseDate = currentOccDate;
      const targetD = getNextOrPrevOccurrence(baseDate, recurrenceConfig, direction, rawMasterStart);
      setIsRecurrenceNavModalOpen(false);
      setDetailOccurrenceDate(targetD);
      setSelectedDate(targetD);
      setCurrentDate(new Date(targetD.getFullYear(), targetD.getMonth(), 1));
      setTimeout(() => {
        scrollToMonth(targetD.getFullYear(), targetD.getMonth() + 1, true);
      }, 60);
      Haptics.selectionAsync();
    };

    return (
      <View style={[styles.detailFullScreenContainer, isDark && { backgroundColor: colors.canvas }]}>
        {/* Scrollable Content (Toàn màn hình, khi cuộn nội dung sẽ lướt qua bên dưới 3 nút Floating Pill) */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.detailFullScreenContent,
            { paddingTop: Math.max(insets.top + 8, 16) + 38 + 14 },
          ]}
        >
          {/* =========================================================================
              THẺ 1: TÊN, ĐỊA ĐIỂM (LINK), THỜI GIAN, LẶP LẠI (NAV), NGƯỜI THAM GIA
              (Bỏ chữ nhãn 'Địa điểm', 'Thời gian diễn ra', 'Lặp lại',... - chỉ giữ icon)
             ========================================================================= */}
          <View style={[styles.detailCleanCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            {/* 1. Tên sự kiện & Huy hiệu hủy (nếu có) */}
            <View style={styles.detailCleanHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {renderCalendarTypeIcon(detailType, 20)}
                <Text
                  style={[
                    styles.detailEventTitleLarge,
                    { flex: 1 },
                    isDark && { color: colors.text },
                    isThisOccurrenceCancelled && styles.eventCardTitleCancelled,
                  ]}
                >
                  {currentTitle}
                </Text>
              </View>

              {isThisOccurrenceCancelled && (
                <View style={[styles.detailStatusCancelledBadge, { justifyContent: 'space-between', width: '100%' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ban size={13} color={MOBILE_PALETTE.danger} />
                    <Text style={styles.detailStatusCancelledText}>
                      {getUiExt(locale).eventCancelled2}
                    </Text>
                  </View>
                  {canManageDetailEvent && (
                    <TouchableOpacity
                      onPress={() => {
                        setRestoreModalState({
                          isOpen: true,
                          event: detailEvent,
                          occDate: currentOccDate,
                        });
                      }}
                      style={{ backgroundColor: MOBILE_PALETTE.primaryDark, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}
                    >
                      <Text style={{ color: MOBILE_PALETTE.white, fontSize: 11, fontWeight: '700' }}>
                        {getUiExt(locale).restore}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {detailEvent.creator?.user && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
                  <Avatar
                    src={detailEvent.creator.user.profile?.avatarUrl}
                    name={detailEvent.creator.user.profile?.displayName || getUiExt(locale).member}
                    size={20}
                  />
                  <Text style={{ fontSize: 12.5, color: colors.subtle, fontWeight: '500' }}>
                    {t.collab.calendarCreatorLabel.replace(
                      '{name}',
                      detailEvent.creator.user.profile?.displayName || getUiExt(locale).member,
                    )}
                  </Text>
                </View>
              )}
            </View>

            {/* 2. Địa điểm (chỉ icon MapPin cố định, text dạng link) */}
            {detailEvent.location ? (
              <>
                <View style={[styles.detailCleanDivider, isDark && { backgroundColor: colors.surface }]} />
                <View style={styles.detailRowClean}>
                  <View style={styles.detailIconSlot}>
                    <MapPin size={18} color={MOBILE_PALETTE.warningDark} />
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles.detailLinkCleanBtn}
                    onPress={() => {
                      const locUrl = extractLocationUrl(detailEvent.location);
                      if (locUrl) {
                        Linking.openURL(locUrl).catch(() => {});
                      } else {
                        const mapQuery = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          detailEvent.location!,
                        )}`;
                        Linking.openURL(mapQuery).catch(() => {});
                      }
                    }}
                  >
                    <Text style={styles.detailLinkCleanText} numberOfLines={2}>
                      {cleanLocationText(detailEvent.location, locale)}
                    </Text>
                    <ChevronRight size={16} color={MOBILE_PALETTE.textSubtle} />
                  </TouchableOpacity>
                </View>
              </>
            ) : null}

            {/* 3. Thời gian diễn ra (chỉ icon Clock, hàng thời gian gọn gàng không bo nền xám) */}
            <View style={[styles.detailCleanDivider, isDark && { backgroundColor: colors.surface }]} />
            <View style={styles.detailRowClean}>
              <View style={styles.detailIconSlot}>
                <Clock size={18} color={colors.primary} />
              </View>

              <View style={styles.detailCleanTimeWrap}>
                <View style={styles.detailCleanTimeCol}>
                  <Text style={[styles.detailCleanTimeHour, isDark && { color: colors.text }]}>
                    {startDateObj.toLocaleTimeString(dateLocaleTag, { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                  <Text style={[styles.detailCleanTimeDate, isDark && { color: colors.subtle }]}>
                    {currentOccDate.toLocaleDateString(dateLocaleTag, {
                      weekday: 'short',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                  </Text>
                </View>

                <View style={[styles.detailCleanTimeDivider, isDark && { backgroundColor: colors.surface }]} />

                <View style={styles.detailCleanTimeCol}>
                  {endDateObj ? (
                    <>
                      <Text style={[styles.detailCleanTimeHour, isDark && { color: colors.text }]}>
                        {endDateObj.toLocaleTimeString(dateLocaleTag, { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                      <Text style={[styles.detailCleanTimeDate, isDark && { color: colors.subtle }]}>
                        {occEndDate.toLocaleDateString(dateLocaleTag, {
                          weekday: 'short',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </Text>
                    </>
                  ) : (
                    <Text style={[styles.detailCleanTimeHour, { color: colors.subtle }]}>-- : --</Text>
                  )}
                </View>
              </View>
            </View>

            {/* 4. Lặp lại (chỉ icon Repeat, text luôn có chữ Lặp lại, chỉ có kí hiệu mũi tên không còn chữ) */}
            <View style={[styles.detailCleanDivider, isDark && { backgroundColor: colors.surface }]} />
            <View style={styles.detailRowClean}>
              <View style={styles.detailIconSlot}>
                <Repeat size={18} color={colors.primary} />
              </View>

              <View style={[styles.detailCleanRecurrenceBtn, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
                <TouchableOpacity
                  activeOpacity={hasRecurrence ? 0.7 : 1}
                  disabled={!hasRecurrence}
                  onPress={() => {
                    if (hasRecurrence) {
                      Haptics.selectionAsync();
                      setIsRecurrenceNavModalOpen(true);
                    }
                  }}
                  style={{ flex: 1, paddingVertical: 4 }}
                >
                  <Text style={[styles.detailCleanBodyText, isDark && { color: MOBILE_PALETTE.surfaceSubtle }]}>{repeatSummary}</Text>
                </TouchableOpacity>

                {hasRecurrence && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <TouchableOpacity
                      onPress={() => handleJumpOccurrence('prev')}
                      disabled={isPrevDisabled}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={{
                        padding: 4,
                        borderRadius: 12,
                        backgroundColor: colors.surface,
                        opacity: isPrevDisabled ? 0.25 : 1,
                      }}
                    >
                      <ChevronLeft size={16} color={isPrevDisabled ? colors.subtle : colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleJumpOccurrence('next')}
                      disabled={isNextDisabled}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={{
                        padding: 4,
                        borderRadius: 12,
                        backgroundColor: colors.surface,
                        opacity: isNextDisabled ? 0.25 : 1,
                      }}
                    >
                      <ChevronRight size={16} color={isNextDisabled ? colors.subtle : colors.primary} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>

            {/* 5. Người tham gia (Chỉ dành cho Sự kiện) */}
            {detailType === CalendarEventType.EVENT && (
            <>
            <View style={[styles.detailCleanDivider, isDark && { backgroundColor: colors.surface }]} />
            <View style={styles.detailRowClean}>
              <View style={styles.detailIconSlot}>
                <Users size={18} color={colors.primary} />
              </View>

              <TouchableOpacity
                style={styles.detailCleanAttendeesBtn}
                activeOpacity={0.7}
                onPress={() => {
                  Haptics.selectionAsync();
                  setIsAttendeesModalOpen(true);
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.detailCleanAttendeesStats, isDark && { color: colors.text }]}>
                    {locale === 'en'
                      ? `${totalRsvps} ${totalRsvps === 1 ? 'response' : 'responses'} (${yesRsvps.length} going)`
                      : `${totalRsvps} phản hồi (${yesRsvps.length} tham gia)`}
                  </Text>
                  {totalRsvps > 0 ? (
                    <View style={styles.detailRsvpAvatarsRowClean}>
                      {(detailEvent.rsvps || []).slice(0, 7).map((r, rIdx) => {
                        const isMe = r.userId === user?.id;
                        const avName = r.user?.profile?.displayName || (isMe ? user?.profile?.displayName : undefined);
                        const avUrl = r.user?.profile?.avatarUrl ?? (isMe ? user?.profile?.avatarUrl : undefined);

                        return (
                          <Avatar
                            key={r.id || r.userId || rIdx}
                            name={avName}
                            src={avUrl}
                            size={22}
                            style={[styles.detailRsvpAvatarWrap, { marginLeft: rIdx === 0 ? 0 : -6 }]}
                          />
                        );
                      })}
                      {(detailEvent.rsvps || []).length > 7 && (
                        <View style={[styles.detailRsvpAvatarWrap, styles.detailRsvpAvatarMoreWrap]}>
                          <Text style={styles.detailRsvpAvatarMoreText}>
                            +{(detailEvent.rsvps || []).length - 7}
                          </Text>
                        </View>
                      )}
                    </View>
                  ) : (
                    <Text style={[styles.detailCleanBodyText, { color: colors.subtle, fontSize: 13, marginTop: 2 }]}>
                      {getUiExt(locale).noResponsesYet}
                    </Text>
                  )}
                </View>

                <ChevronRight size={16} color={MOBILE_PALETTE.textSubtle} />
              </TouchableOpacity>
            </View>
            </>
            )}
          </View>

          {/* =========================================================================
              THẺ 2: CẢNH BÁO (NHẮC NHỞ XÂY NHƯ TRONG CHỈNH SỬA) VÀ GHI CHÚ
              (Đã bỏ phản hồi ở Thẻ 2)
             ========================================================================= */}
          <View style={[styles.detailCleanCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            {/* 1. Thông báo nhắc nhở (xây dạng hàng Apple Row như trong form chỉnh sửa) */}
            <TouchableOpacity
              style={styles.detailAppleReminderRow}
              activeOpacity={0.7}
              disabled={isThisOccurrenceCancelled || isUpdatingReminder}
              onPress={() => {
                Haptics.selectionAsync();
                setIsQuickReminderModalOpen(true);
              }}
            >
              <View style={styles.detailRowCleanLeft}>
                <View style={styles.detailIconSlot}>
                  <Bell size={18} color={MOBILE_PALETTE.warningDark} />
                </View>
                <Text style={[styles.detailAppleReminderLabel, isDark && { color: MOBILE_PALETTE.surfaceSubtle }]}>
                  {getUiExt(locale).reminder}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.detailAppleReminderValue}>{reminderLabel}</Text>
                {!isThisOccurrenceCancelled && (
                  <ChevronRight size={16} color={MOBILE_PALETTE.textSubtle} />
                )}
              </View>
            </TouchableOpacity>

            {/* Phân cách */}
            <View style={[styles.detailCleanDivider, isDark && { backgroundColor: colors.surface }]} />

            {/* 2. Ghi chú (Có Icon và Chữ 'Ghi chú', nội dung sạch không dính lỗi tag lặp lại) */}
            <View style={styles.detailNotesContainer}>
              <View style={styles.detailRowCleanLeft}>
                <View style={styles.detailIconSlot}>
                  <Info size={18} color={colors.primary} />
                </View>
                <Text style={[styles.detailAppleReminderLabel, isDark && { color: MOBILE_PALETTE.surfaceSubtle }]}>
                  {getUiExt(locale).notes2}
                </Text>
              </View>

              <View style={styles.detailNotesContentWrap}>
                {hasValidDesc ? (
                  <Text style={[styles.detailNotesCleanText, isDark && { color: MOBILE_PALETTE.token_CBD5E1 }]}>{cleanDescriptionText}</Text>
                ) : (
                  <Text style={[styles.detailCleanBodyText, { color: colors.subtle, fontStyle: 'italic' }]}>
                    {getUiExt(locale).noNotes}
                  </Text>
                )}
              </View>
            </View>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* =========================================================================
            3 NÚT FLOATING PILL BUTTONS (Nổi lơ lửng ở đỉnh, nội dung lướt qua bên dưới)
           ========================================================================= */}
        <View
          style={[
            styles.detailFloatingPillHeader,
            { top: Math.max(insets.top + 8, 16) },
          ]}
          pointerEvents="box-none"
        >
          {/* Nút 1: Quay lại dạng ngày tháng năm dd/mm/yyyy - Dạng Floating Pill Button */}
          <TouchableOpacity
            style={[styles.detailFloatingPillBtn, styles.detailFloatingBackPill, isDark && { backgroundColor: 'rgba(30, 41, 59, 0.95)', borderColor: colors.hairline }]}
            activeOpacity={0.7}
            onPress={() => {
              if (currentOccDate) {
                setSelectedDate(currentOccDate);
                setCurrentDate(new Date(currentOccDate.getFullYear(), currentOccDate.getMonth(), 1));
                scrollToMonth(currentOccDate.getFullYear(), currentOccDate.getMonth() + 1, false);
              }
              setDetailEvent(null);
              setDetailOccurrenceDate(null);
              Haptics.selectionAsync();
            }}
          >
            <ChevronLeft size={19} color={colors.primary} />
            <Text style={styles.detailFloatingPillText}>
              {formatDateOnly(currentOccDate)}
            </Text>
          </TouchableOpacity>

          {/* Góc phải: Nút 2 (Sửa - bỏ chữ sửa) & Nút 3 (Ba chấm ngang) - Dạng Floating Pill Button */}
          <View style={styles.detailFloatingRightPills}>
            {canManageDetailEvent && !isThisOccurrenceCancelled && (
              <TouchableOpacity
                style={[styles.detailFloatingPillBtn, styles.detailFloatingCirclePill, isDark && { backgroundColor: 'rgba(30, 41, 59, 0.95)', borderColor: colors.hairline }]}
                activeOpacity={0.7}
                onPress={() => {
                  const evToEdit = detailEvent;
                  handleOpenEditModal(evToEdit, currentOccDate);
                }}
              >
                <Pencil size={17} color={colors.primary} />
              </TouchableOpacity>
            )}

            {canManageDetailEvent && (
              <TouchableOpacity
                style={[styles.detailFloatingPillBtn, styles.detailFloatingCirclePill, isDark && { backgroundColor: 'rgba(30, 41, 59, 0.95)', borderColor: colors.hairline }]}
                activeOpacity={0.7}
                onPress={() => {
                  Haptics.selectionAsync();
                  setIsDetailMenuOpen(true);
                }}
              >
                <MoreHorizontal size={19} color={MOBILE_PALETTE.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* =========================================================================
            NÚT TREO ĐÁY: THAM GIA BÌNH CHỌN (CHỈ DÀNH CHO SỰ KIỆN)
           ========================================================================= */}
        {detailType === CalendarEventType.EVENT && (
        <View
          style={[
            styles.detailFloatingBottomContainer,
            { bottom: Math.max(insets.bottom + 16, 24) },
          ]}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            style={[styles.detailFloatingPollPillBtn, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline }]}
            activeOpacity={0.85}
            onPress={() => {
              Haptics.selectionAsync();
              setIsDetailPollModalOpen(true);
            }}
          >
            <Users size={17} color={isPollClosed ? MOBILE_PALETTE.danger : colors.primary} />
            <Text style={[styles.detailFloatingPollPillText, isPollClosed && { color: MOBILE_PALETTE.danger }]}>
              {getUiExt(locale).rsvp}
            </Text>
            <View
              style={[
                styles.detailStickyMyRsvpDot,
                { backgroundColor: isPollClosed ? MOBILE_PALETTE.danger : MOBILE_PALETTE.primary },
              ]}
            />
          </TouchableOpacity>
        </View>
        )}

        {/* =========================================================================
            POPUP / MODAL 1: MODAL BÌNH CHỌN POLL CHO NGƯỜI DÙNG CHỌN
           ========================================================================= */}
        {isDetailPollModalOpen && (
          <View style={styles.inModalPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsDetailPollModalOpen(false)}
            />
            <View style={[styles.popupCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
              <View style={[styles.popupHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Users size={18} color={colors.primary} />
                  <Text style={[styles.popupTitle, isDark && { color: colors.text }]}>
                    {getUiExt(locale).attendanceRsvp}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsDetailPollModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.popupCloseText}>{getUiExt(locale).close}</Text>
                </TouchableOpacity>
              </View>

              <View style={{ padding: 16 }}>
                <View style={styles.detailRsvpOptionsCol}>
                  {[
                    {
                      status: EventRsvpStatus.YES,
                      label: getUiExt(locale).going,
                      rsvps: yesRsvps,
                      percent: totalRsvps > 0 ? Math.round((yesRsvps.length / totalRsvps) * 100) : 0,
                      bgColor: MOBILE_PALETTE.token_ECFDF5,
                      activeBgColor: MOBILE_PALETTE.token_D1FAE5,
                      borderColor: MOBILE_PALETTE.primary,
                      textColor: MOBILE_PALETTE.token_047857,
                    },
                    {
                      status: EventRsvpStatus.MAYBE,
                      label: getUiExt(locale).maybe3,
                      rsvps: maybeRsvps,
                      percent: totalRsvps > 0 ? Math.round((maybeRsvps.length / totalRsvps) * 100) : 0,
                      bgColor: MOBILE_PALETTE.token_FFFBEB,
                      activeBgColor: MOBILE_PALETTE.token_FEF3C7,
                      borderColor: MOBILE_PALETTE.warning,
                      textColor: MOBILE_PALETTE.token_B45309,
                    },
                    {
                      status: EventRsvpStatus.NO,
                      label: getUiExt(locale).busy,
                      rsvps: noRsvps,
                      percent: totalRsvps > 0 ? Math.round((noRsvps.length / totalRsvps) * 100) : 0,
                      bgColor: MOBILE_PALETTE.dangerWash,
                      activeBgColor: MOBILE_PALETTE.dangerBorder,
                      borderColor: MOBILE_PALETTE.danger,
                      textColor: MOBILE_PALETTE.token_B91C1C,
                    },
                  ].map((opt) => {
                    const isSelected = myRsvp === opt.status;
                    return (
                      <TouchableOpacity
                        key={opt.status}
                        style={[
                          styles.detailRsvpBtn,
                          { backgroundColor: isSelected ? opt.activeBgColor : (isDark ? colors.canvas : colors.surface) },
                          isSelected && { borderColor: opt.borderColor, borderWidth: 1.5 },
                          !isSelected && isDark && { borderColor: colors.hairline },
                        ]}
                        activeOpacity={0.7}
                        disabled={isPollClosed}
                        onPress={() => {
                          handleVoteOptionClick(opt.status);
                        }}
                      >
                        {/* Progress bar background fill */}
                        <View
                          style={[
                            styles.detailRsvpProgressFill,
                            {
                              width: `${opt.percent}%`,
                              backgroundColor: isSelected ? opt.activeBgColor : opt.bgColor,
                            },
                          ]}
                        />

                        <View style={styles.detailRsvpBtnContent}>
                          <View style={styles.detailRsvpLabelLeft}>
                            <View
                              style={[
                                styles.detailRsvpCheckCircle,
                                isDark && { backgroundColor: colors.surface, borderColor: MOBILE_PALETTE.textSecondary },
                                isSelected && { backgroundColor: opt.borderColor, borderColor: opt.borderColor },
                              ]}
                            >
                              {isSelected && <Check size={10} color={MOBILE_PALETTE.white} />}
                            </View>
                            <Text
                              style={[
                                styles.detailRsvpOptionLabel,
                                isDark && !isSelected && { color: MOBILE_PALETTE.surfaceSubtle },
                                isSelected && { color: opt.textColor, fontWeight: '700' },
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </View>

                          <View style={styles.detailRsvpStatsRight}>
                            <Text style={[styles.detailRsvpCountText, isDark && { color: colors.subtle }]}>
                              {opt.rsvps.length} ({opt.percent}%)
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Chú thích trạng thái cuộc bình chọn */}
                <View
                  style={[
                    styles.detailPollStatusFooter,
                    { backgroundColor: isPollClosed ? (isDark ? 'rgba(239, 68, 68, 0.15)' : MOBILE_PALETTE.dangerWash) : (isDark ? 'rgba(13, 148, 136, 0.15)' : MOBILE_PALETTE.accentWash) },
                  ]}
                >
                  <View
                    style={[
                      styles.detailPollStatusIndicatorDot,
                      { backgroundColor: isPollClosed ? MOBILE_PALETTE.danger : MOBILE_PALETTE.primary },
                    ]}
                  />
                  <Text
                    style={[
                      styles.detailPollStatusFooterText,
                      { color: isPollClosed ? MOBILE_PALETTE.danger : colors.primary },
                    ]}
                  >
                    {isThisOccurrenceCancelled
                      ? getUiExt(locale).closedEventCancelled
                      : isEnded
                      ? getUiExt(locale).closedEventEnded
                      : isHappeningNow
                      ? getUiExt(locale).open
                      : getUiExt(locale).open}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* =========================================================================
            POPUP / MODAL 2: HIỂN THỊ DANH SÁCH NGƯỜI THAM GIA (THAM GIA, CHƯA CHẮC, BẬN)
           ========================================================================= */}
        {isAttendeesModalOpen && (
          <View style={styles.inModalPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsAttendeesModalOpen(false)}
            />
            <View style={[styles.popupCardLarge, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
              <View style={[styles.popupHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Users size={18} color={colors.primary} />
                  <Text style={[styles.popupTitle, isDark && { color: colors.text }]}>
                    {getUiExt(locale).responses}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsAttendeesModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.popupCloseText}>{getUiExt(locale).close}</Text>
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.attendeeTabs}>
                <MobilePillGroup>
                  {([
                    ['yes', t.collab.rsvpGoingCount, yesRsvps.length],
                    ['maybe', t.collab.rsvpMaybeCount, maybeRsvps.length],
                    ['no', t.collab.rsvpDeclinedCount, noRsvps.length],
                  ] as const).map(([status, label, count]) => (
                    <MobilePillSegment
                      key={status}
                      active={selectedAttendeeTab === status}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSelectedAttendeeTab(status);
                      }}
                    >
                      {label.replace('{count}', String(count))}
                    </MobilePillSegment>
                  ))}
                </MobilePillGroup>
              </ScrollView>

              {/* Danh sách người dùng của Tab đang chọn */}
              <ScrollView style={styles.detailAttendeesListScroll}>
                {(() => {
                  const list =
                    selectedAttendeeTab === 'yes'
                      ? yesRsvps
                      : selectedAttendeeTab === 'maybe'
                      ? maybeRsvps
                      : noRsvps;

                  if (list.length === 0) {
                    return (
                      <View style={styles.detailAttendeesEmptyWrap}>
                        <Text style={[styles.detailAttendeesEmptyText, isDark && { color: colors.subtle }]}>
                          {getUiExt(locale).noMembersSelectedThisOption}
                        </Text>
                      </View>
                    );
                  }

                  return list.map((r, idx) => {
                    const isMe = r.userId === user?.id;
                    const dName = isMe
                      ? getUiExt(locale).you
                      : r.user?.profile?.displayName || (getUiExt(locale).member);
                    const realNameOrHandle =
                      (r.user?.profile as any)?.fullName ||
                      ((r.user?.profile as any)?.handle
                        ? `@${(r.user?.profile as any).handle}`
                        : isMe
                          ? getUiExt(locale).me2
                          : getUiExt(locale).member2);
                    const avUrl = r.user?.profile?.avatarUrl ?? (isMe ? user?.profile?.avatarUrl : undefined);
                    const avName = r.user?.profile?.displayName || (isMe ? user?.profile?.displayName : undefined);

                    return (
                      <View key={r.id || r.userId || idx} style={[styles.detailAttendeeRow, isDark && { borderBottomColor: colors.hairline }]}>
                        <Avatar name={avName} src={avUrl} size={34} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.detailAttendeeName, isDark && { color: colors.text }]}>
                            {dName} {isMe && (getUiExt(locale).me3)}
                          </Text>
                          <Text style={[styles.detailAttendeeSubText, isDark && { color: colors.subtle }]}>{realNameOrHandle}</Text>
                        </View>
                      </View>
                    );
                  });
                })()}
              </ScrollView>
            </View>
          </View>
        )}

        {/* =========================================================================
            POPUP / MODAL 3: ĐI ĐẾN LẦN DIỄN RA TIẾP THEO HOẶC LẦN TRƯỚC ĐÓ
           ========================================================================= */}
        {isRecurrenceNavModalOpen && (
          <View style={styles.inModalPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsRecurrenceNavModalOpen(false)}
            />
            <View style={[styles.popupCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
              <View style={[styles.popupHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Repeat size={18} color={colors.primary} />
                  <Text style={[styles.popupTitle, isDark && { color: colors.text }]}>
                    {getUiExt(locale).recurrence}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsRecurrenceNavModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.popupCloseText}>{getUiExt(locale).close}</Text>
                </TouchableOpacity>
              </View>

              <View style={{ padding: 16, gap: 10 }}>
                {/* 1. Diễn ra tiếp theo (NẰM TRÊN, GHI SÁT VỀ BÊN PHẢI) */}
                <TouchableOpacity
                  style={[
                    styles.detailRecurrenceNavBtn,
                    styles.detailRecurrenceNavBtnNext,
                    isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline },
                    isNextDisabled && { opacity: 0.3 },
                  ]}
                  activeOpacity={0.7}
                  disabled={isNextDisabled}
                  onPress={() => handleJumpOccurrence('next')}
                >
                  <Text style={[styles.detailRecurrenceNavBtnText, { color: isNextDisabled ? colors.subtle : colors.primary }]}>
                    {getUiExt(locale).goToNextOccurrence}
                  </Text>
                  <ChevronRight size={16} color={isNextDisabled ? colors.subtle : colors.primary} />
                </TouchableOpacity>

                {/* 2. Diễn ra trước đó (NẰM DƯỚI, GHI BÊN TRÁI) */}
                <TouchableOpacity
                  style={[
                    styles.detailRecurrenceNavBtn,
                    styles.detailRecurrenceNavBtnPrev,
                    isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline },
                    isPrevDisabled && { opacity: 0.3 },
                  ]}
                  activeOpacity={0.7}
                  disabled={isPrevDisabled}
                  onPress={() => handleJumpOccurrence('prev')}
                >
                  <ChevronLeft size={16} color={isPrevDisabled ? MOBILE_PALETTE.token_CBD5E1 : (isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted)} />
                  <Text style={[styles.detailRecurrenceNavBtnText, isDark && { color: MOBILE_PALETTE.borderLight }, isPrevDisabled && { color: colors.subtle }]}>
                    {getUiExt(locale).goToPreviousOccurrence}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* =========================================================================
            POPUP / MODAL 4: MENU BA CHẤM (HỦY VÀ XÓA SỰ KIỆN)
           ========================================================================= */}
        {isDetailMenuOpen && (
          <View style={styles.inModalPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsDetailMenuOpen(false)}
            />
            <View style={[styles.popupCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
              <View style={[styles.popupHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
                <Text style={[styles.popupTitle, isDark && { color: colors.text }]}>
                  {getUiExt(locale).eventOptions}
                </Text>
                <TouchableOpacity
                  onPress={() => setIsDetailMenuOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.popupCloseText}>{getUiExt(locale).close}</Text>
                </TouchableOpacity>
              </View>

              <View style={{ padding: 16, gap: 10 }}>
                {detailType === CalendarEventType.EVENT && !isEnded && (!isThisOccurrenceCancelled ? (
                  <TouchableOpacity
                    style={[styles.detailMenuActionBtn, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
                    activeOpacity={0.7}
                    onPress={() => {
                      setIsDetailMenuOpen(false);
                      setCancelModalState({
                        isOpen: true,
                        event: detailEvent,
                        occDate: detailOccurrenceDate || selectedDate || (detailEvent ? new Date(detailEvent.startTime) : new Date()),
                      });
                    }}
                  >
                    <Ban size={18} color={MOBILE_PALETTE.warningDark} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.detailMenuActionBtnText, { color: MOBILE_PALETTE.warningDark }]}>
                        {getUiExt(locale).cancelEvent}
                      </Text>
                      <Text style={[styles.detailMenuActionSubText, isDark && { color: colors.subtle }]}>
                        {getUiExt(locale).markAsCancelledWhileKeeping}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.detailMenuActionBtn, { backgroundColor: isDark ? 'rgba(5, 150, 105, 0.15)' : MOBILE_PALETTE.token_ECFDF5, borderColor: isDark ? MOBILE_PALETTE.primaryDark : MOBILE_PALETTE.token_A7F3D0 }]}
                    activeOpacity={0.7}
                    onPress={() => {
                      setIsDetailMenuOpen(false);
                      setRestoreModalState({
                        isOpen: true,
                        event: detailEvent,
                        occDate: currentOccDate,
                      });
                    }}
                  >
                    <Check size={18} color={MOBILE_PALETTE.primaryDark} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.detailMenuActionBtnText, { color: MOBILE_PALETTE.primaryDark }]}>
                        {getUiExt(locale).restoreEvent}
                      </Text>
                      <Text style={[styles.detailMenuActionSubText, isDark && { color: colors.subtle }]}>
                        {getUiExt(locale).restoreAPreviouslyCancelledEvent}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}

                <TouchableOpacity
                  style={[styles.detailMenuActionBtn, { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : MOBILE_PALETTE.dangerWash, borderColor: isDark ? MOBILE_PALETTE.danger : MOBILE_PALETTE.token_FECACA }]}
                  activeOpacity={0.7}
                  onPress={() => {
                    setIsDetailMenuOpen(false);
                    setDeleteModalState({
                      isOpen: true,
                      event: detailEvent,
                      occDate: detailOccurrenceDate || selectedDate || (detailEvent ? new Date(detailEvent.startTime) : new Date()),
                    });
                  }}
                >
                  <Trash2 size={18} color={MOBILE_PALETTE.danger} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.detailMenuActionBtnText, { color: MOBILE_PALETTE.danger }]}>
                      {getUiExt(locale).deletePermanently}
                    </Text>
                    <Text style={[styles.detailMenuActionSubText, isDark && { color: colors.subtle }]}>
                      {getUiExt(locale).permanentlyRemoveThisEventFrom}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Popup Overlay Chọn Nhanh Thông Báo Nhắc Nhở */}
        {isQuickReminderModalOpen && (
          <View style={styles.inModalPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsQuickReminderModalOpen(false)}
            />
            <View style={[styles.popupCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
              <View style={[styles.popupHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Bell size={18} color={MOBILE_PALETTE.warningDark} />
                  <Text style={[styles.popupTitle, isDark && { color: colors.text }]}>
                    {getUiExt(locale).chooseReminder}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsQuickReminderModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.popupCloseText}>{getUiExt(locale).close}</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.popupList}>
                {reminderOptions.map((item, idx) => {
                  const isSelected = activeReminderOptionValue === item.value;
                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.popupItem,
                        idx < reminderOptions.length - 1 && [styles.popupItemBorder, isDark && { borderBottomColor: colors.hairline }],
                      ]}
                      onPress={() => handleReminderOptionSelect(item.value)}
                      activeOpacity={0.6}
                    >
                      <Text
                        style={[
                          styles.popupItemText,
                          isDark && { color: MOBILE_PALETTE.surfaceSubtle },
                          isSelected && styles.popupItemTextSelected,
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

        {/* SCOPE CONFIRMATION MODAL CHO XÓA (3 OPTIONS HOẶC CONFIRM ĐƠN) */}
        {renderScopeDeleteModal()}

        {/* SCOPE CONFIRMATION MODAL CHO HỦY (3 OPTIONS HOẶC CONFIRM ĐƠN) */}
        {renderScopeCancelModal()}

        {/* SCOPE CONFIRMATION MODAL CHO KHÔI PHỤC (2 OPTIONS HOẶC CONFIRM ĐƠN) */}
        {renderScopeRestoreModal()}

        {/* SCOPE MODAL KHI BÌNH CHỌN CHO SỰ KIỆN LẶP LẠI (3 OPTIONS) */}
        {renderPollScopeModal()}

        {/* SCOPE MODAL KHI CẬP NHẬT NHẮC HẸN CHO SỰ KIỆN LẶP LẠI (3 OPTIONS) */}
        {renderReminderScopeModal()}

        {/* CONFIRMATION MODAL KHI CẬP NHẬT NHẮC HẸN CHO SỰ KIỆN ĐƠN */}
        {renderReminderConfirmModal()}
      </View>
    );
  };

  // Group schedule events chronologically by date: 5 sự kiện cũ + 15 sự kiện mới (+10 mỗi lần tải thêm)
  const {
    groupedScheduleByDate,
    hasMorePast,
    hasMoreFuture,
  } = useMemo(() => {
    if (calendarTab !== 'upcoming' && !isSearchActive) {
      return { groupedScheduleByDate: [], hasMorePast: false, hasMoreFuture: false };
    }

    const now = new Date();
    const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();



    const query = debouncedSearchQuery.trim().toLowerCase();

    interface OccItem {
      dateObj: Date;
      dateKey: string;
      dateLabel: string;
      isPast: boolean;
      isToday: boolean;
      isFuture: boolean;
      event: CalendarEventEntity;
      instanceId: string;
    }

    const pastOccurrences: OccItem[] = [];
    const upcomingOccurrences: OccItem[] = [];

    const formatHeaderDate = (d: Date) => {
      if (locale === 'en') {
        return d.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        });
      }
      const rawWeekday = d.toLocaleDateString('vi-VN', { weekday: 'long' });
      const weekday = rawWeekday
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      const day = d.getDate();
      const monthNum = d.getMonth() + 1;
      const yearNum = d.getFullYear();
      return `${weekday}, ngày ${day} tháng ${monthNum} năm ${yearNum}`;
    };

    const addRawOccurrence = (d: Date, ev: CalendarEventEntity) => {
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const gDateOnly = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const isToday = gDateOnly === todayDateOnly;
      const isPast = gDateOnly < todayDateOnly;
      const isFuture = gDateOnly > todayDateOnly;
      const instanceId = (ev as any).occurrenceInstanceId || `${ev.id}-${dateKey}`;

      const entry: OccItem = {
        dateObj: d,
        dateKey,
        dateLabel: formatHeaderDate(d),
        isPast,
        isToday,
        isFuture,
        event: ev,
        instanceId,
      };

      if (isPast) {
        pastOccurrences.push(entry);
      } else {
        upcomingOccurrences.push(entry);
      }
    };

    const baseList = allSearchEvents.length > 0 ? allSearchEvents : events;
    const filtered = query
      ? baseList.filter(
          (ev) =>
            ev.eventTitle?.toLowerCase().includes(query) ||
            (ev.location && ev.location.toLowerCase().includes(query)),
        )
      : baseList;

    for (const ev of filtered) {
      const { recurrenceConfig } = parseEventRecurrence(ev.description);
      const hasStages = Boolean(recurrenceConfig?.stages && recurrenceConfig.stages.length > 0);
      const isRecurring = Boolean(recurrenceConfig && (recurrenceConfig.frequency !== 'none' || hasStages));

      const masterStartTime = (ev as any).masterStartTime || ev.startTime;
      const masterEndTime = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;
      const evStart = new Date(masterStartTime);
      const evEnd = masterEndTime ? new Date(masterEndTime) : evStart;

      if (!isRecurring) {
        const cur = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate());
        const endLimit = evEnd.getTime() >= evStart.getTime()
          ? new Date(evEnd.getFullYear(), evEnd.getMonth(), evEnd.getDate())
          : cur;
        while (cur.getTime() <= endLimit.getTime()) {
          const occ: CalendarEventEntity = {
            ...ev,
            masterStartTime,
            masterEndTime,
            originalOccurrenceDate: evStart,
            isException: false,
            isShifted: false,
          } as any;
          addRawOccurrence(new Date(cur), occ);
          cur.setDate(cur.getDate() + 1);
        }
      } else {
        const recStart = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate(), 0, 0, 0, 0);
        const minPast = new Date(now.getFullYear() - 10, 0, 1, 0, 0, 0, 0);
        const scanStart = new Date(Math.max(recStart.getTime(), minPast.getTime()));
        const maxFuture = new Date(now.getFullYear() + 5, 11, 31, 23, 59, 59, 999);
        const scanEnd = (recurrenceConfig?.endType === 'on_date' && recurrenceConfig.endDate)
          ? new Date(Math.min(new Date(recurrenceConfig.endDate).getTime(), maxFuture.getTime()))
          : maxFuture;

        const cur = new Date(scanStart);
        while (cur.getTime() <= scanEnd.getTime()) {
          const occEvents = resolveEventOccurrencesForDate(ev, cur, recurrenceConfig);
          for (const occEvent of occEvents) {
            addRawOccurrence(new Date(cur), occEvent);
          }
          cur.setDate(cur.getDate() + 1);
        }
      }
    }

    // Sort past occurrences ascending by time
    pastOccurrences.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
    // Sort upcoming occurrences ascending by time
    upcomingOccurrences.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());

    // Deduplicate
    const uniquePast: OccItem[] = [];
    const seenPast = new Set<string>();
    for (const p of pastOccurrences) {
      const key = `${p.dateKey}-${p.instanceId}`;
      if (!seenPast.has(key)) {
        seenPast.add(key);
        uniquePast.push(p);
      }
    }

    const uniqueUpcoming: OccItem[] = [];
    const seenUpcoming = new Set<string>();
    for (const u of upcomingOccurrences) {
      const key = `${u.dateKey}-${u.instanceId}`;
      if (!seenUpcoming.has(key)) {
        seenUpcoming.add(key);
        uniqueUpcoming.push(u);
      }
    }

    // Slice 5 past + 15 upcoming (or all if active search query)
    const isSearching = Boolean(query);
    const visiblePast = isSearching ? uniquePast : uniquePast.slice(-schedulePastLimit);
    const visibleUpcoming = isSearching ? uniqueUpcoming : uniqueUpcoming.slice(0, scheduleFutureLimit);
    const hasMorePast = isSearching ? false : uniquePast.length > schedulePastLimit;
    const hasMoreFuture = isSearching ? false : uniqueUpcoming.length > scheduleFutureLimit;
    const allVisible = [...visiblePast, ...visibleUpcoming];

    // Group items into date sections
    const map = new Map<
      string,
      {
        dateObj: Date;
        dateKey: string;
        dateLabel: string;
        isPast: boolean;
        isToday: boolean;
        isFuture: boolean;
        list: CalendarEventEntity[];
      }
    >();

    for (const item of allVisible) {
      if (!map.has(item.dateKey)) {
        map.set(item.dateKey, {
          dateObj: item.dateObj,
          dateKey: item.dateKey,
          dateLabel: item.dateLabel,
          isPast: item.isPast,
          isToday: item.isToday,
          isFuture: item.isFuture,
          list: [],
        });
      }
      map.get(item.dateKey)!.list.push(item.event);
    }

    const grouped = Array.from(map.values()).sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());

    return {
      groupedScheduleByDate: grouped,
      hasMorePast,
      hasMoreFuture,
    };
  }, [calendarTab, isSearchActive, allSearchEvents, events, debouncedSearchQuery, schedulePastLimit, scheduleFutureLimit, locale]);

  const currentTargetDateKey = useMemo(() => {
    if (calendarTab !== 'upcoming' && !isSearchActive) return null;
    const now = new Date();
    const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    // 1. Tìm ngày hôm nay
    const todayGroup = groupedScheduleByDate.find((g) => {
      const gTime = new Date(g.dateObj.getFullYear(), g.dateObj.getMonth(), g.dateObj.getDate()).getTime();
      return gTime === todayDateOnly;
    });
    if (todayGroup) return todayGroup.dateKey;

    // 2. Tìm ngày sắp tới gần nhất
    const nextGroup = groupedScheduleByDate.find((g) => {
      const gTime = new Date(g.dateObj.getFullYear(), g.dateObj.getMonth(), g.dateObj.getDate()).getTime();
      return gTime > todayDateOnly;
    });
    if (nextGroup) return nextGroup.dateKey;

    // 3. Fallback về ngày quá khứ cuối cùng
    if (groupedScheduleByDate.length > 0) {
      return groupedScheduleByDate[groupedScheduleByDate.length - 1].dateKey;
    }
    return null;
  }, [calendarTab, isSearchActive, groupedScheduleByDate]);

  useEffect(() => {
    if (calendarTab === 'upcoming') {
      const timer = setTimeout(() => {
        if (currentTargetDateKey && groupLayoutsRef.current[currentTargetDateKey] !== undefined) {
          scheduleScrollRef.current?.scrollTo({
            y: Math.max(0, groupLayoutsRef.current[currentTargetDateKey] - 20),
            animated: true,
          });
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [calendarTab, currentTargetDateKey, debouncedSearchQuery]);

  const handleScheduleCardRsvp = useCallback(
    async (ev: CalendarEventEntity, status: EventRsvpStatus, occDate?: Date) => {
      Haptics.selectionAsync();
      const { recurrenceConfig: rec } = parseEventRecurrence(ev.description);
      const isRecurring = Boolean(rec && rec.frequency !== 'none');
      if (isRecurring) {
        setPendingPollTarget({ event: ev, occDate: occDate || new Date(ev.startTime) });
        setPendingPollStatus(status);
        setShowPollScopeModal(true);
        return;
      }

      const optimisticUpdate = (list: CalendarEventEntity[]) =>
        list.map((item) => {
          if (item.id !== ev.id) return item;
          const curRsvps = item.rsvps || [];
          const filtered = curRsvps.filter((r) => r.userId !== user?.id);
          filtered.push({
            id: `rsvp-${Date.now()}`,
            eventId: item.id,
            userId: user?.id || '',
            status,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            user: user
              ? {
                  id: user.id,
                  email: user.email,
                  profile: user.profile
                    ? {
                        displayName: user.profile.displayName || (getUiExt(locale).me),
                        avatarUrl: user.profile.avatarUrl,
                      }
                    : null,
                }
              : undefined,
          });
          return { ...item, rsvps: filtered };
        });

      setAllSearchEvents(optimisticUpdate);
      setEvents(optimisticUpdate);

      try {
        await respondCalendarEventRsvpApi(circleId, ev.id, { status });
      } catch (err: any) {
        Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotUpdateVote));
        loadAllSearchEvents();
      }
    },
    [circleId, user, loadAllSearchEvents],
  );

  const renderTopFloatingBar = () => {
    return (
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: topHeaderTop,
          left: 14,
          right: 14,
          zIndex: 40,
          gap: 8,
        }}
      >
        <MobileUtilityHeader
          title={t.nav.calendarEvents}
          position="relative"
          onBack={() => {
            if (isYearView) {
              setIsYearView(false);
              Haptics.selectionAsync();
            } else {
              onBack?.();
            }
          }}
        >
          {/* KHI ẤN VÀO NĂM: NÚT DẠNG XEM MẤT ĐI, THAY BẰNG NÚT HÔM NAY ĐẨY LÊN TRÊN ĐÓ */}
          {isYearView ? (
            <MobilePill
              onPress={() => {
                const now = new Date();
                setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDate(now);
                scrollToYear(now.getFullYear(), true);
                Haptics.selectionAsync();
              }}
              accessibilityLabel={t.collab.today}
            >
              <Text style={[styles.headerTodayPillText, { color: colors.text }]}>
                {t.collab.today}
              </Text>
            </MobilePill>
          ) : (
            /* NÚT DẠNG XEM: ĐỂ MỖI ICON THÔI (THEO THÁNG / THEO LỊCH TRÌNH) */
            <MobileUtilityIconButton
              onPress={() => {
                setIsViewModeModalOpen(true);
                Haptics.selectionAsync();
              }}
              accessibilityLabel={calendarTab === 'month' ? t.collab.monthView : t.collab.upcomingView}
            >
              {calendarTab === 'month' ? (
                <CalendarDays size={16} color={colors.primary} />
              ) : (
                <Clock size={16} color={colors.primary} />
              )}
            </MobileUtilityIconButton>
          )}

          {/* NÚT TÌM KIẾM */}
          <MobileUtilityIconButton
            onPress={() => {
              if (isSearchActive) {
                handleCloseSearch();
              } else {
                handleOpenSearch();
              }
            }}
            selected={isSearchActive}
            accessibilityLabel={t.collab.calendarSearchTitle}
          >
            <Search size={16} color={isSearchActive ? colors.onPrimary : colors.text} />
          </MobileUtilityIconButton>

          {/* NÚT HÔM NAY KHI Ở TAB LỊCH TRÌNH */}
          {calendarTab === 'upcoming' && !isYearView && (
            <MobilePill
              onPress={() => {
                if (currentTargetDateKey && groupLayoutsRef.current[currentTargetDateKey] !== undefined) {
                  scheduleScrollRef.current?.scrollTo({
                    y: Math.max(0, groupLayoutsRef.current[currentTargetDateKey] - 20),
                    animated: true,
                  });
                }
                Haptics.selectionAsync();
              }}
              accessibilityLabel={t.collab.today}
            >
              <Text style={[styles.headerTodayPillText, { color: colors.primary }]}>{t.collab.today}</Text>
            </MobilePill>
          )}

          {/* NÚT TẠO LỊCH */}
          <MobileUtilityIconButton
            primary
            onPress={() => {
              if (isYearView) {
                setIsYearView(false);
              }
              handleOpenCreateModal();
              Haptics.selectionAsync();
            }}
            accessibilityLabel={t.collab.createEvent}
          >
            <Plus size={16} color={colors.onPrimary} />
          </MobileUtilityIconButton>
        </MobileUtilityHeader>

        {/* HÀNG TÌM KIẾM DƯỚI FLOATING BAR KHI SEARCH ACTIVE */}
        {isSearchActive && (
          <Animated.View
            style={[
              styles.searchInputRowFloating,
              {
                backgroundColor: isDark ? 'rgba(30, 41, 59, 0.96)' : 'rgba(255, 255, 255, 0.96)',
                borderColor: colors.hairline,
                transform: [{ translateY: searchSlideAnim }],
              },
            ]}
          >
            <Search size={16} color={isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted} style={{ marginRight: 8 }} />
            <TextInput
              style={[
                styles.searchInputFloating,
                { color: colors.text },
              ]}
              placeholder={getUiExt(locale).searchEventsByTitleOr}
              placeholderTextColor={isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.textSubtle}
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
                if (calendarTab !== 'upcoming') {
                  setCalendarTab('upcoming');
                }
              }}
              autoFocus
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                style={{ padding: 4, marginRight: 2 }}
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <View style={styles.searchClearIconWrap}>
                  <X size={10} color={MOBILE_PALETTE.white} />
                </View>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={{ padding: 4 }}
              onPress={handleCloseSearch}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={16} color={isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted} />
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    );
  };

  const renderViewModeModal = () => {
    if (!isViewModeModalOpen) return null;

    return (
      <MobileActionChoiceModal
        visible={isViewModeModalOpen}
        onClose={() => setIsViewModeModalOpen(false)}
        title={getUiExt(locale).calendarView}
        confirmVariant="default"
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        defaultSelectedId={calendarTab}
        colors={colors}
        isDark={isDark}
        t={t}
        options={[
          {
            id: 'month',
            title: getUiExt(locale).monthlyView,
            description:
              getUiExt(locale).browseTheMonthlyGridAnd,
            icon: CalendarDays,
          },
          {
            id: 'upcoming',
            title: getUiExt(locale).scheduleView,
            description:
              getUiExt(locale).viewEventsGroupedChronologicallyBy,
            icon: Clock,
          },
        ]}
        onConfirm={(selectedId) => {
          setCalendarTab(selectedId as 'month' | 'upcoming');
          setIsViewModeModalOpen(false);
          Haptics.selectionAsync();
        }}
      />
    );
  };

  const renderScheduleScreen = () => {
    return (
      <View style={[styles.container, { backgroundColor: colors.canvas }]}>
        {/* Danh sách sự kiện dạng lịch trình */}
        {isSearchLoading ? (
          <View style={[styles.searchLoadingContainer, { paddingTop: topHeaderTop + (isSearchActive ? 110 : 70) }]}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.searchLoadingText, { color: isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted }]}>
              {getUiExt(locale).loadingEvents}
            </Text>
          </View>
        ) : groupedScheduleByDate.length === 0 ? (
          <View style={[styles.searchEmptyContainer, { paddingTop: topHeaderTop + (isSearchActive ? 110 : 70) }]}>
            <View style={[styles.searchEmptyIconWrap, { backgroundColor: colors.surface }]}>
              {debouncedSearchQuery.trim() ? (
                <Search size={32} color={isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.textSubtle} />
              ) : (
                <Clock size={32} color={isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.textSubtle} />
              )}
            </View>
            <Text style={[styles.searchEmptyTitle, { color: colors.text }]}>
              {debouncedSearchQuery.trim()
                ? getUiExt(locale).noMatchingEventsFound
                : getUiExt(locale).noEventsInCalendarYet}
            </Text>
            <Text style={[styles.searchEmptySubtitle, { color: isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted }]}>
              {debouncedSearchQuery.trim()
                ? locale === 'en'
                  ? `No events match "${debouncedSearchQuery.trim()}"`
                  : `Không có sự kiện nào chứa từ khóa "${debouncedSearchQuery.trim()}"`
                : getUiExt(locale).createANewEventTo}
            </Text>
            {!debouncedSearchQuery.trim() && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleOpenCreateModal}
                style={[styles.scheduleEmptyCreateBtn, { marginTop: 16 }]}
              >
                <Plus size={16} color={MOBILE_PALETTE.white} style={{ marginRight: 6 }} />
                <Text style={styles.scheduleEmptyCreateBtnText}>
                  {getUiExt(locale).createFirstEvent}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <ScrollView
            ref={scheduleScrollRef}
            style={styles.searchScrollView}
            contentContainerStyle={[
              styles.searchScrollContent,
              { paddingTop: topHeaderTop + (isSearchActive ? 94 : 54) },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {/* Nút tải sự kiện cũ hơn ở trên đỉnh (+10 sự kiện) */}
            {hasMorePast && (
              <View style={styles.scheduleLoadMoreWrap}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  disabled={isLoadingMorePast}
                  onPress={handleLoadMorePast}
                  style={[
                    styles.scheduleLoadMoreBtn,
                    {
                      backgroundColor: isDark ? 'rgba(30, 41, 59, 0.8)' : 'rgba(241, 245, 249, 0.9)',
                      borderColor: colors.hairline,
                    },
                  ]}
                >
                  {isLoadingMorePast ? (
                    <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 6 }} />
                  ) : null}
                  <Text
                    style={[
                      styles.scheduleLoadMoreText,
                      { color: isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted },
                    ]}
                  >
                    {isLoadingMorePast
                      ? getUiExt(locale).loadingEarlierEvents
                      : getUiExt(locale).loadEarlierEvents10}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {groupedScheduleByDate.map((group) => {
              const isCurrentTarget = group.dateKey === currentTargetDateKey;
              return (
                <View
                  key={group.dateKey}
                  onLayout={(e) => {
                    groupLayoutsRef.current[group.dateKey] = e.nativeEvent.layout.y;
                  }}
                  style={styles.scheduleGroupSection}
                >
                  {/* Header ngày: Ngày ghi ở trên luôn */}
                  <View style={styles.scheduleDateHeaderRow}>
                    <Text
                      style={[
                        styles.scheduleDateLabel,
                        { color: colors.text },
                        isCurrentTarget && styles.scheduleDateLabelToday,
                        group.isPast && { color: isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.textSubtle, fontWeight: '500' },
                      ]}
                    >
                      {group.dateLabel}
                    </Text>
                    {group.isToday ? (
                      <View style={[styles.scheduleTodayBadge, isDark && styles.scheduleTodayBadgeDark]}>
                        <Text style={styles.scheduleTodayBadgeText}>
                          {getUiExt(locale).today}
                        </Text>
                      </View>
                    ) : isCurrentTarget ? (
                      <View style={[styles.scheduleTodayBadge, isDark && styles.scheduleTodayBadgeDark]}>
                        <Text style={styles.scheduleTodayBadgeText}>
                          {getUiExt(locale).upcoming}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Danh sách thẻ sự kiện trong ngày */}
                  <View style={styles.scheduleCardsList}>
                    {group.list.map((ev, evIdx) => {
                      const isCancelled = ev.isCancelled;
                      const myRsvp = ev.rsvps?.find((r) => r.userId === user?.id)?.status;
                      const formattedTime = formatEventTimeForDate(ev, group.dateObj);

                      return (
                        <View
                          key={`${(ev as any).occurrenceInstanceId || ev.id}-${group.dateKey}-${evIdx}`}
                          style={[
                            styles.scheduleCard,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.hairline,
                            },
                            isCancelled && (isDark ? styles.scheduleCardCancelledDark : styles.scheduleCardCancelled),
                            group.isPast && { opacity: 0.85 },
                          ]}
                        >
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => {
                              setDetailOccurrenceDate(group.dateObj);
                              setDetailEvent(ev);
                            }}
                          >
                            {/* Hàng 1: Tiêu đề & Tag Đã Hủy */}
                            <View style={styles.scheduleCardTopRow}>
                              <View style={[styles.scheduleCardTitleWrap, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                                {renderCalendarTypeIcon(((ev as any).eventType || CalendarEventType.EVENT) as CalendarEventType, 14)}
                                <Text
                                  numberOfLines={1}
                                  style={[
                                    styles.scheduleCardTitle,
                                    { color: colors.text, flex: 1 },
                                    isCancelled && styles.scheduleCardTitleCancelled,
                                  ]}
                                >
                                  {ev.eventTitle}
                                </Text>
                                {isCancelled && (
                                  <View style={[styles.scheduleCancelledBadge, isDark && styles.scheduleCancelledBadgeDark]}>
                                    <Text style={styles.scheduleCancelledBadgeText}>
                                      {getUiExt(locale).cancelled}
                                    </Text>
                                  </View>
                                )}
                              </View>
                            </View>

                            {/* Hàng 2: Thời gian diễn ra */}
                            <View style={styles.scheduleMetaRow}>
                              <Clock size={14} color={colors.primary} style={{ marginRight: 6 }} />
                              <Text style={[styles.scheduleTimeText, { color: colors.primary }]}>
                                {formattedTime}
                              </Text>
                            </View>

                            {/* Hàng 3: Địa điểm (nếu có) */}
                            {Boolean(ev.location) && (
                              <View style={styles.scheduleMetaRow}>
                                <MapPin size={14} color={isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted} style={{ marginRight: 6 }} />
                                <Text
                                  numberOfLines={1}
                                  style={[styles.scheduleLocationText, { color: isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted }]}
                                >
                                  {ev.location}
                                </Text>
                              </View>
                            )}
                          </TouchableOpacity>

                          {/* Hàng 4: 3 Nút RSVP nhanh */}
                          <View
                            style={[
                              styles.scheduleRsvpRow,
                              { borderTopColor: colors.hairline },
                            ]}
                          >
                            {[
                              {
                                status: EventRsvpStatus.YES,
                                label: getUiExt(locale).going,
                                icon: Check,
                                activeBg: isDark ? 'rgba(5, 150, 105, 0.25)' : MOBILE_PALETTE.token_ECFDF5,
                                activeBorder: isDark ? MOBILE_PALETTE.primaryDark : MOBILE_PALETTE.token_A7F3D0,
                                activeColor: isDark ? MOBILE_PALETTE.token_34D399 : MOBILE_PALETTE.primaryDark,
                              },
                              {
                                status: EventRsvpStatus.MAYBE,
                                label: getUiExt(locale).maybe3,
                                icon: HelpCircle,
                                activeBg: isDark ? 'rgba(217, 119, 6, 0.25)' : MOBILE_PALETTE.token_FFFBEB,
                                activeBorder: isDark ? MOBILE_PALETTE.warningDark : MOBILE_PALETTE.warningBorder,
                                activeColor: isDark ? MOBILE_PALETTE.warningSoft : MOBILE_PALETTE.warningDark,
                              },
                              {
                                status: EventRsvpStatus.NO,
                                label: getUiExt(locale).busy,
                                icon: X,
                                activeBg: isDark ? 'rgba(220, 38, 38, 0.25)' : MOBILE_PALETTE.dangerWash,
                                activeBorder: isDark ? MOBILE_PALETTE.dangerDark : MOBILE_PALETTE.token_FECACA,
                                activeColor: isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerDark,
                              },
                            ].map((btn) => {
                              const isSelected = myRsvp === btn.status;
                              const Icon = btn.icon;
                              return (
                                <TouchableOpacity
                                  key={btn.status}
                                  disabled={ev.isCancelled}
                                  activeOpacity={0.7}
                                  onPress={() => handleScheduleCardRsvp(ev, btn.status, group.dateObj)}
                                  style={[
                                    styles.scheduleRsvpBtn,
                                    isSelected
                                      ? {
                                          backgroundColor: btn.activeBg,
                                          borderColor: btn.activeBorder,
                                        }
                                      : [
                                          styles.scheduleRsvpBtnInactive,
                                          {
                                            backgroundColor: colors.canvas,
                                            borderColor: colors.hairline,
                                          },
                                        ],
                                  ]}
                                >
                                  <Icon
                                    size={12}
                                    color={isSelected ? btn.activeColor : (isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted)}
                                    style={{ marginRight: 4 }}
                                  />
                                  <Text
                                    style={[
                                      styles.scheduleRsvpBtnText,
                                      isSelected
                                        ? { color: btn.activeColor, fontWeight: '700' }
                                        : { color: isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted, fontWeight: '500' },
                                    ]}
                                  >
                                    {btn.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}

            {/* Nút tải thêm sự kiện tiếp theo ở dưới cùng (+10 sự kiện) */}
            {hasMoreFuture && (
              <View style={styles.scheduleLoadMoreWrapBottom}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  disabled={isLoadingMoreFuture}
                  onPress={handleLoadMoreFuture}
                  style={[
                    styles.scheduleLoadMoreBtn,
                    {
                      backgroundColor: isDark ? 'rgba(30, 41, 59, 0.8)' : 'rgba(241, 245, 249, 0.9)',
                      borderColor: colors.hairline,
                    },
                  ]}
                >
                  {isLoadingMoreFuture ? (
                    <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 6 }} />
                  ) : null}
                  <Text
                    style={[
                      styles.scheduleLoadMoreText,
                      { color: isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted },
                    ]}
                  >
                    {isLoadingMoreFuture
                      ? getUiExt(locale).loadingMoreEvents
                      : getUiExt(locale).loadMoreEvents10}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        )}
      </View>
    );
  };

  const handleSelectYearMonth = useCallback(
    (selectedYear: number, selectedMonth: number) => {
      setCurrentDate(new Date(selectedYear, selectedMonth - 1, 1));
      setIsYearView(false);
      setTimeout(() => scrollToMonth(selectedYear, selectedMonth, false), 80);
      Haptics.selectionAsync();
    },
    [scrollToMonth],
  );

  const todayParts = useMemo(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
    };
  }, []);

  const renderYearItem = useCallback(
    ({ item: y }: { item: number }) => (
      <YearSectionBlock
        itemYear={y}
        todayYear={todayParts.year}
        todayMonth={todayParts.month}
        todayDay={todayParts.day}
        isDark={isDark}
        locale={locale}
        onSelectMonth={handleSelectYearMonth}
      />
    ),
    [todayParts.year, todayParts.month, todayParts.day, isDark, locale, handleSelectYearMonth],
  );

  const renderYearView = () => {
    const initialYearIndex = Math.max(
      0,
      Math.min(YEARS_RANGE.length - 1, year - START_YEAR),
    );

    return (
      <View style={[styles.container, isDark && { backgroundColor: colors.canvas }]}>
        {renderTopFloatingBar()}

        {/* Danh sách các năm ảo hóa bằng FlatList (chỉ render các năm trong viewport, mượt 1950 - 2100) */}
        <FlatList
          ref={yearScrollRef}
          data={YEARS_RANGE}
          keyExtractor={yearKeyExtractor}
          getItemLayout={getYearItemLayout}
          initialScrollIndex={initialYearIndex}
          onScrollToIndexFailed={handleYearScrollToIndexFailed}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.yearScrollContent,
            { paddingTop: Math.max(insets.top + 54, Platform.OS === 'ios' ? 88 : 76) },
          ]}
          renderItem={renderYearItem}
        />
      </View>
    );
  };

  if (isYearView) {
    return renderYearView();
  }

  return (
    <View style={[styles.container, isDark && { backgroundColor: colors.canvas }]}>
      {renderTopFloatingBar()}

      {calendarTab === 'upcoming' ? (
        renderScheduleScreen()
      ) : (
        <>
          {/* Month Calendar Header */}
          <View
            style={[
              styles.appleMonthCalendarHeader,
              { paddingTop: Math.max(insets.top + 54, Platform.OS === 'ios' ? 88 : 76) },
            ]}
          >
            <View style={styles.appleMonthTitleContainer}>
              {/* Năm nằm trước Tháng - Chạm vào Năm để mở danh sách Năm cuộn dọc */}
              <TouchableOpacity
                style={styles.appleYearBtn}
                activeOpacity={0.7}
                onPress={() => {
                  setIsYearView(true);
                  Haptics.selectionAsync();
                }}
              >
                <Text style={styles.appleYearBtnText}>{year}</Text>
              </TouchableOpacity>
              <Text style={[styles.appleMonthTitleText, isDark && styles.appleMonthTitleTextDark]}>
                {locale === 'en' ? EN_MONTH_NAMES[month - 1] : `Tháng ${month}`}
              </Text>
            </View>

            <View style={styles.appleHeaderActions}>
              {/* Nút Hôm nay */}
              <TouchableOpacity
                style={[styles.appleMonthTodayBtn, isDark && styles.appleMonthTodayBtnDark]}
                onPress={() => {
                  const now = new Date();
                  setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(now);
                  scrollToMonth(now.getFullYear(), now.getMonth() + 1, true);
                  Haptics.selectionAsync();
                }}
              >
                <Text style={[styles.appleMonthTodayBtnText, isDark && styles.appleMonthTodayBtnTextDark]}>
                  {getUiExt(locale).today}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* PHẦN 1: LỊCH Ở TRÊN (Lướt theo từng tháng, snap chuẩn xác từng tháng) */}
          <View style={[styles.calendarTopContainer, isDark && styles.calendarTopContainerDark]}>
            {/* Days of Week - Cố định trên đầu */}
            <View style={[styles.appleMonthWeekdaysRowFixed, isDark && styles.appleMonthWeekdaysRowFixedDark]}>
              {weekdayHeaders.map((d, i) => (
                <Text
                  key={i}
                  style={[
                    styles.appleMonthWeekdayText,
                    isDark && styles.appleMonthWeekdayTextDark,
                    i === 0 && { color: MOBILE_PALETTE.danger },
                  ]}
                >
                  {d}
                </Text>
              ))}
            </View>

            {/* Lướt theo từng tháng (FlatList ảo hóa, chỉ giữ 1–3 tháng trong RAM, siêu mượt 60-120 FPS) */}
            <FlatList
              ref={monthScrollRef}
              data={MONTHS_RANGE}
              keyExtractor={(item) => item.key}
              getItemLayout={(_, index) => ({
                length: MONTH_PAGE_HEIGHT,
                offset: MONTH_PAGE_HEIGHT * index,
                index,
              })}
              initialScrollIndex={initialMonthIndex}
              onScrollToIndexFailed={(info) => {
                setTimeout(() => {
                  monthScrollRef.current?.scrollToOffset({
                    offset: info.index * MONTH_PAGE_HEIGHT,
                    animated: false,
                  });
                }, 50);
              }}
              initialNumToRender={1}
              maxToRenderPerBatch={2}
              windowSize={3}
              removeClippedSubviews={Platform.OS === 'android'}
              showsVerticalScrollIndicator={false}
              snapToInterval={MONTH_PAGE_HEIGHT}
              decelerationRate="fast"
              snapToAlignment="start"
              style={styles.monthScrollViewport}
              contentContainerStyle={styles.monthScrollContent}
              onMomentumScrollEnd={handleMonthScrollEnd}
              renderItem={({ item }) => (
                <MonthPageBlock
                  item={item}
                  selectedDate={selectedDate}
                  activeMonthEventsCountMap={activeMonthEventsCountMap}
                  activeViewMonth={month}
                  activeViewYear={year}
                  isDark={isDark}
                  onSelectDay={handleSelectDay}
                />
              )}
            />
          </View>

          {/* PHẦN 2: SỰ KIỆN Ở DƯỚI (Lướt cuộn độc lập, đã bỏ thứ ngày tháng) */}
          <ScrollView
            style={[styles.eventsScrollView, isDark && styles.eventsScrollViewDark]}
            contentContainerStyle={styles.eventsScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {isLoading ? (
              <MobileLoadingIndicator label={t.common.loading} style={{ marginTop: 20 }} />
            ) : selectedDayEvents.length > 0 ? (
              <View style={{ gap: 10, marginTop: 4 }}>
                {selectedDayEvents.map((ev, idx) => {
                  const timeDisplayStr = formatEventTimeForDate(ev, selectedDate);
                  const locClean = cleanLocationText(ev.location, locale);
                  const isOccCancelled = isEventCancelledOnDate(ev, selectedDate);

                  return (
                    <TouchableOpacity
                      key={`${(ev as any).occurrenceInstanceId || ev.id}-${idx}`}
                      style={[
                        styles.eventCard,
                        isDark && styles.eventCardDark,
                        isOccCancelled && (isDark ? styles.eventCardCancelledDark : styles.eventCardCancelled),
                      ]}
                      activeOpacity={0.7}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setDetailOccurrenceDate(new Date(selectedDate));
                        setDetailEvent(ev);
                      }}
                    >
                      <View style={styles.eventCardHeader}>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          {renderCalendarTypeIcon(((ev as any).eventType || CalendarEventType.EVENT) as CalendarEventType, 14)}
                          <Text
                            style={[
                              styles.eventCardTitle,
                              isDark && styles.eventCardTitleDark,
                              isOccCancelled && styles.eventCardTitleCancelled,
                            ]}
                          >
                            {ev.eventTitle}
                          </Text>
                          {isOccCancelled && (
                            <View style={[styles.cancelledBadge, isDark && styles.scheduleCancelledBadgeDark]}>
                              <Text style={styles.cancelledBadgeText}>
                                {getUiExt(locale).cancelled2}
                              </Text>
                            </View>
                          )}
                        </View>
                        <ChevronRight size={16} color={isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.textSubtle} />
                      </View>

                      {/* 1. Thời gian */}
                      <View style={styles.eventInfoRow}>
                        <Clock size={12} color={colors.primary} />
                        <Text style={[styles.eventInfoText, isDark && styles.eventInfoTextDark]}>
                          {timeDisplayStr}
                        </Text>
                      </View>

                      {/* 2. Địa chỉ thực tế */}
                      {ev.location ? (
                        <View style={styles.eventInfoRow}>
                          <MapPin size={12} color={isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted} />
                          <Text
                            style={[styles.eventInfoText, isDark && styles.eventInfoTextDark]}
                            numberOfLines={1}
                          >
                            {locClean || ev.location}
                          </Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={[styles.noEventsCard, isDark && styles.noEventsCardDark]}>
                <CalendarDays size={32} color={isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.textSubtle} />
                <Text style={[styles.noEventsText, isDark && styles.noEventsTextDark]}>
                  {getUiExt(locale).noEventsOnThisDay}
                </Text>
              </View>
            )}
          </ScrollView>
        </>
      )}

      {/* Add Event Modal - Mở to sẵn lên trên, chuẩn Apple HIG (Fade backdrop + Slide sheet) */}
      <MobileUtilitySheetModal
        visible={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        heightPreset="full"
        hideNavBar
        scrollable={false}
      >
        <View style={[styles.appleModalContent, { flex: 1, height: '100%' }, isDark && { backgroundColor: colors.canvas }]}>
            {/* Apple Navigation Bar */}
            <View style={[styles.appleNavBar, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  setIsAddModalOpen(false);
                }}
                disabled={isSubmitting}
                style={styles.appleNavBtn}
              >
                <Text style={styles.appleCancelText}>{getUiExt(locale).cancel}</Text>
              </TouchableOpacity>

              <Text style={[styles.appleNavTitle, isDark && { color: colors.text }]}>
                {getCalendarFormTitle(calendarType, Boolean(editingEvent))}
              </Text>

              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  if (editingEvent) {
                    const isRecurring = Boolean(
                      recurrenceConfig.frequency !== 'none' ||
                      (editingEvent.description && (editingEvent.description.includes('[RECURRENCE:') || editingEvent.description.includes('[Lặp lại:')))
                    );
                    if (isRecurring) {
                      setShowScopeModal(true);
                      return;
                    }
                  }
                  handleCreateOrUpdateEvent('all');
                }}
                disabled={isSubmitting}
                style={styles.appleNavBtn}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={styles.appleAddText}>
                    {editingEvent
                      ? getUiExt(locale).save
                      : getUiExt(locale).add}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              onScrollBeginDrag={dismissKeyboardAndPickers}
              contentContainerStyle={styles.appleScrollView}
            >
              {/* Group 1: Tiêu đề & Vị trí */}
              <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
                <TextInput
                  style={[styles.appleTitleInput, isDark && { color: colors.text }]}
                  placeholder={
                    calendarType === CalendarEventType.REMINDER
                      ? t.collab.reminderTitlePlaceholder
                      : calendarType === CalendarEventType.ANNIVERSARY
                      ? t.collab.anniversaryTitlePlaceholder
                      : getUiExt(locale).title
                  }
                  placeholderTextColor={MOBILE_PALETTE.textIosMuted}
                  value={title}
                  onChangeText={setTitle}
                  onFocus={closeAllPickers}
                />
                <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.surface }]} />
                <MobileLocationSearchInput
                  variant="inline"
                  value={location}
                  onChange={setLocation}
                  placeholder={
                    t.collab.eventLocationPlaceholder ||
                    (getUiExt(locale).locationOrMeetingLink)
                  }
                />
              </View>

              {/* Group 2: Thời gian theo loại lịch */}
              <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
                {(calendarType === CalendarEventType.EVENT || calendarType === CalendarEventType.ANNIVERSARY) && (
                  <>
                    <View style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}>
                      <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
                        {t.collab.allDay}
                      </Text>
                      <Switch
                        value={isAllDay}
                        onValueChange={(val) => {
                          setIsAllDay(val);
                          closeAllPickers();
                        }}
                        trackColor={{ false: colors.hairline, true: colors.primary }}
                      />
                    </View>
                    <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.surface }]} />
                  </>
                )}

                {/* Hàng Bắt đầu */}
                <View style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}>
                  <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
                    {calendarType === CalendarEventType.REMINDER ? getUiExt(locale).day : getUiExt(locale).starts}
                  </Text>
                  <View style={styles.applePillsContainer}>
                    <TouchableOpacity
                      style={[
                        styles.applePill,
                        isDark && { backgroundColor: colors.surface },
                        activePickerTarget === 'start_date' && styles.applePillActive,
                      ]}
                      onPress={() => togglePickerTarget('start_date')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.applePillText,
                          isDark && { color: colors.text },
                          activePickerTarget === 'start_date' && styles.applePillTextActive,
                        ]}
                      >
                        {formatDateOnly(startDate)}
                      </Text>
                    </TouchableOpacity>

                    {!(calendarType !== CalendarEventType.REMINDER && isAllDay) && (
                    <TouchableOpacity
                      style={[
                        styles.applePill,
                        isDark && { backgroundColor: colors.surface },
                        activePickerTarget === 'start_time' && styles.applePillActive,
                      ]}
                      onPress={() => togglePickerTarget('start_time')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.applePillText,
                          isDark && { color: colors.text },
                          activePickerTarget === 'start_time' && styles.applePillTextActive,
                        ]}
                      >
                        {formatTimeOnly(startHour, startMinute)}
                      </Text>
                    </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Bộ chọn Ngày bắt đầu trượt xuống ngay dưới hàng Bắt đầu */}
                {activePickerTarget === 'start_date' && renderDatePicker('start')}

                {/* Bộ chọn Giờ bắt đầu trượt xuống ngay dưới hàng Bắt đầu */}
                {activePickerTarget === 'start_time' && renderTimePicker('start')}

                {(calendarType === CalendarEventType.EVENT || calendarType === CalendarEventType.ANNIVERSARY) && (
                  <>
                <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.surface }]} />

                {/* Hàng Kết thúc */}
                <View style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}>
                  <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
                    {getUiExt(locale).ends}
                  </Text>
                  <View style={styles.applePillsContainer}>
                    <TouchableOpacity
                      style={[
                        styles.applePill,
                        isDark && { backgroundColor: colors.surface },
                        activePickerTarget === 'end_date' && styles.applePillActive,
                      ]}
                      onPress={() => togglePickerTarget('end_date')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.applePillText,
                          isDark && { color: colors.text },
                          activePickerTarget === 'end_date' && styles.applePillTextActive,
                        ]}
                      >
                        {formatDateOnly(endDate)}
                      </Text>
                    </TouchableOpacity>

                    {!isAllDay && (
                    <TouchableOpacity
                      style={[
                        styles.applePill,
                        isDark && { backgroundColor: colors.surface },
                        activePickerTarget === 'end_time' && styles.applePillActive,
                      ]}
                      onPress={() => togglePickerTarget('end_time')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.applePillText,
                          isDark && { color: colors.text },
                          activePickerTarget === 'end_time' && styles.applePillTextActive,
                        ]}
                      >
                        {formatTimeOnly(endHour, endMinute)}
                      </Text>
                    </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Bộ chọn Ngày kết thúc trượt xuống ngay dưới hàng Kết thúc */}
                {activePickerTarget === 'end_date' && renderDatePicker('end')}

                {/* Bộ chọn Giờ kết thúc trượt xuống ngay dưới hàng Kết thúc */}
                {activePickerTarget === 'end_time' && renderTimePicker('end')}
                  </>
                )}
              </View>

              {/* Group 3: Cấu hình Lặp lại (Tách riêng độc lập khỏi Thời gian bắt đầu và kết thúc) */}
              <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
                {/* Hàng Lặp lại (Hiển thị như Nhắc trước, nếu text dài thì tự động bẻ thành 2 dòng căn phải) */}
                <TouchableOpacity
                  style={[
                    styles.appleRow,
                    isDark && { backgroundColor: colors.surface },
                    { minHeight: 44, paddingVertical: 11, alignItems: 'center' },
                  ]}
                  onPress={() => {
                    closeAllPickers();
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
                        {
                          textAlign: 'right',
                          flexShrink: 1,
                          lineHeight: 20,
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {currentRepeatLabel}
                    </Text>
                    <ChevronRight size={14} color={isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.token_C7C7CC} style={{ flexShrink: 0 }} />
                  </View>
                </TouchableOpacity>

                {/* Hàng Kết thúc lặp lại tách riêng ra (chỉ hiện khi có lặp lại) */}
                {recurrenceConfig.frequency !== 'none' && (
                  <>
                    <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.surface }]} />
                    <View style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}>
                      <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
                        {getUiExt(locale).endRepeat}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <TouchableOpacity
                          style={[
                            styles.applePill,
                            isDark && { backgroundColor: colors.surface },
                            isEndRepeatPickerOpen && styles.applePillActive,
                          ]}
                          onPress={() => {
                            Haptics.selectionAsync();
                            const baseD = recurrenceConfig.endDate || startDate;
                            setEndRepeatPickerMonthDate(
                              new Date(
                                baseD.getFullYear(),
                                baseD.getMonth(),
                                1,
                              ),
                            );
                            setIsEndRepeatPickerOpen((prev) => !prev);
                          }}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.applePillText,
                              isDark && { color: colors.text },
                              isEndRepeatPickerOpen && styles.applePillTextActive,
                              !recurrenceConfig.endDate && { color: MOBILE_PALETTE.textIosMuted, fontWeight: '400' },
                            ]}
                          >
                            {recurrenceConfig.endDate
                              ? formatDateOnly(recurrenceConfig.endDate)
                              : getUiExt(locale).never}
                          </Text>
                        </TouchableOpacity>
                        {Boolean(recurrenceConfig.endDate) && (
                          <TouchableOpacity
                            style={{ padding: 4 }}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setIsRecurrenceModified(true);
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

                    {/* Bộ chọn ngày kết thúc chuỗi lặp hiển thị trượt ngay dưới */}
                    {isEndRepeatPickerOpen && renderEndRepeatDatePicker()}
                  </>
                )}
              </View>

              {/* Group 3: Nhắc trước & Ghi chú */}
              <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
                {/* Hàng Nhắc trước */}
                <TouchableOpacity
                  style={[styles.appleRow, isDark && { backgroundColor: colors.surface }]}
                  onPress={() => {
                    closeAllPickers();
                    setIsReminderModalOpen(true);
                    Haptics.selectionAsync();
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
                    {getUiExt(locale).reminder}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.appleRowValue, isDark && { color: colors.subtle }]}>{currentReminderLabel}</Text>
                    <ChevronRight size={16} color={MOBILE_PALETTE.textSubtle} />
                  </View>
                </TouchableOpacity>

                <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.surface }]} />

                <View style={styles.appleNotesRow}>
                  <TextInput
                    style={[styles.appleNotesInput, isDark && { color: colors.text }]}
                    placeholder={getUiExt(locale).notes2}
                    placeholderTextColor={MOBILE_PALETTE.textIosMuted}
                    multiline
                    numberOfLines={3}
                    value={description}
                    onChangeText={setDescription}
                    onFocus={closeAllPickers}
                  />
                </View>
              </View>

              {/* Vùng đệm cuối trang: chạm vào đóng bàn phím và pickers */}
              <TouchableOpacity
                style={{ height: 100 }}
                activeOpacity={1}
                onPress={dismissKeyboardAndPickers}
              />
            </ScrollView>

            {/* Popup Overlay Chọn Lặp lại (In-Modal Overlay như Nhắc trước) */}
            {isRepeatModalOpen && (
              <View style={styles.inModalPopupBackdrop}>
                <TouchableOpacity
                  style={StyleSheet.absoluteFill}
                  activeOpacity={1}
                  onPress={() => setIsRepeatModalOpen(false)}
                />
                <View style={[styles.popupCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
                  <View style={[styles.popupHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
                    <Text style={[styles.popupTitle, isDark && { color: colors.text }]}>
                      {getUiExt(locale).repeat}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setIsRepeatModalOpen(false)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={styles.popupCloseText}>{getUiExt(locale).close}</Text>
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
                            idx < repeatOptions.length - 1 && [styles.popupItemBorder, isDark && { borderBottomColor: colors.hairline }],
                          ]}
                          onPress={() => {
                            Haptics.selectionAsync();
                            setIsRepeatModalOpen(false);

                            if (item.value === 'custom') {
                              const baseWk = getDefaultWeeklyDays(startDate, endDate);
                              const baseDay = startDate.getDate();
                              const baseMonth = startDate.getMonth() + 1;
                              const baseOrder = getNthOrderFromDate(startDate);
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
                                monthlyDay: recurrenceConfig.monthlyDay || baseDay,
                                monthlyNthWeekday:
                                  recurrenceConfig.monthlyNthWeekday || getWeekdayNumber(startDate),
                                monthlyNthOrder: recurrenceConfig.monthlyNthOrder || baseOrder,
                                yearlyDay: recurrenceConfig.yearlyDay || baseDay,
                                yearlyMonth: recurrenceConfig.yearlyMonth || baseMonth,
                                yearlyNthWeekday:
                                  recurrenceConfig.yearlyNthWeekday || getWeekdayNumber(startDate),
                                yearlyNthOrder: recurrenceConfig.yearlyNthOrder || baseOrder,
                                yearlyNthMonth: recurrenceConfig.yearlyNthMonth || baseMonth,
                                isCustom: true,
                              });
                              setIsCustomRepeatOpen(true);
                              return;
                            }

                            setIsRecurrenceModified(true);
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
                                interval: 1, // Lặp cơ bản thì khoảng cách = 1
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
                              isDark && { color: MOBILE_PALETTE.surfaceSubtle },
                              isSelected && styles.popupItemTextSelected,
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

            {/* Popup Overlay Chọn Nhắc trước (In-Modal Overlay) */}
            {isReminderModalOpen && (
              <View style={styles.inModalPopupBackdrop}>
                <TouchableOpacity
                  style={StyleSheet.absoluteFill}
                  activeOpacity={1}
                  onPress={() => setIsReminderModalOpen(false)}
                />
                <View style={[styles.popupCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
                  <View style={[styles.popupHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
                    <Text style={[styles.popupTitle, isDark && { color: colors.text }]}>
                      {getUiExt(locale).reminder}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setIsReminderModalOpen(false)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={styles.popupCloseText}>{getUiExt(locale).close}</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView style={styles.popupList}>
                    {reminderOptions.map((item, idx) => {
                      const isSelected = reminderMinutes === item.value;
                      return (
                        <TouchableOpacity
                          key={item.value}
                          style={[
                            styles.popupItem,
                            idx < reminderOptions.length - 1 && [styles.popupItemBorder, isDark && { borderBottomColor: colors.hairline }],
                          ]}
                          onPress={() => {
                            setReminderMinutes(item.value);
                            Haptics.selectionAsync();
                            setIsReminderModalOpen(false);
                          }}
                          activeOpacity={0.6}
                        >
                          <Text
                            style={[
                              styles.popupItemText,
                              isDark && { color: MOBILE_PALETTE.surfaceSubtle },
                              isSelected && styles.popupItemTextSelected,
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

            {/* Modal / Sheet Tùy chỉnh Lặp lại (Custom Recurrence View) */}
            {renderCustomRepeatModal()}

            {/* Scope Confirmation Modal cho Lưu / Sửa */}
            {renderScopeSaveModal()}
          </View>
      </MobileUtilitySheetModal>
    
      {/* Màn hình Chi tiết lịch hẹn (Full-Screen View, không phải popup) */}
      {detailEvent && renderDetailScreen()}

      {renderScopeDeleteModal()}
      {renderScopeCancelModal()}
      {renderScopeRestoreModal()}
      {renderPollScopeModal()}
      {renderReminderScopeModal()}
      {renderReminderConfirmModal()}
      {renderScopeSaveModal()}

      {/* Modal Chọn Dạng xem (Theo tháng / Theo lịch trình) */}
      {renderViewModeModal()}

      {/* Modal Chọn Loại Lịch (Event / Reminder / Anniversary) */}
      <Modal
        visible={showTypePickerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTypePickerModal(false)}
      >
        <View style={styles.inModalPopupBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setShowTypePickerModal(false)}
          />
          <View style={[styles.popupCard, isDark && { backgroundColor: colors.surface, borderColor: colors.hairline, borderWidth: 1 }]}>
            <View style={[styles.popupHeader, isDark && { backgroundColor: colors.surface, borderBottomColor: colors.hairline }]}>
              <Text style={[styles.popupTitle, isDark && { color: colors.text }]}>
                {t.collab.calendarTypePickerTitle}
              </Text>
              <TouchableOpacity
                onPress={() => setShowTypePickerModal(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.popupCloseText}>{getUiExt(locale).close}</Text>
              </TouchableOpacity>
            </View>
            <View style={{ padding: 16, gap: 10 }}>
              {[
                {
                  type: CalendarEventType.EVENT,
                  title: t.collab.calendarTypeEvent,
                  desc: t.collab.calendarTypeEventDesc,
                  icon: CalendarDays,
                },
                {
                  type: CalendarEventType.REMINDER,
                  title: t.collab.calendarTypeReminder,
                  desc: t.collab.calendarTypeReminderDesc,
                  icon: Bell,
                },
                {
                  type: CalendarEventType.ANNIVERSARY,
                  title: t.collab.calendarTypeAnniversary,
                  desc: t.collab.calendarTypeAnniversaryDesc,
                  icon: Sparkles,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <TouchableOpacity
                    key={item.type}
                    style={[styles.detailMenuActionBtn, isDark && { backgroundColor: colors.canvas, borderColor: colors.hairline }]}
                    activeOpacity={0.7}
                    onPress={() => openCreateFormWithType(item.type)}
                  >
                    <Icon size={18} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.detailMenuActionBtnText, isDark && { color: colors.text }]}>
                        {item.title}
                      </Text>
                      <Text style={[styles.detailMenuActionSubText, isDark && { color: colors.subtle }]}>
                        {item.desc}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_PALETTE.borderLight,
    backgroundColor: MOBILE_PALETTE.white,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navArrow: {
    padding: 4,
  },
  monthTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: CircleColors.light.canvas,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnText: {
    color: MOBILE_PALETTE.white,
    fontSize: 11,
    fontWeight: '600',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 6,
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: '700',
    color: CircleColors.light.subtle,
    width: 36,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  emptyDayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    marginVertical: 2,
    position: 'relative',
  },
  dayCellSelected: {
    backgroundColor: CircleColors.light.canvas,
  },
  dayText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.subtle,
  },
  dayTextSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },
  eventDotsContainer: {
    position: 'absolute',
    bottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2.5,
  },
  eventDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: CircleColors.light.primary,
  },
  eventDotSelected: {
    backgroundColor: MOBILE_PALETTE.white,
  },
  eventsSection: {
    marginTop: 18,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: CircleColors.light.text,
    marginBottom: 4,
  },
  eventCardCancelled: {
    opacity: 0.75,
    borderColor: MOBILE_PALETTE.borderLight,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  eventCardTitleCancelled: {
    textDecorationLine: 'line-through',
    color: CircleColors.light.subtle,
  },
  cancelledBadge: {
    backgroundColor: MOBILE_PALETTE.dangerBorder,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cancelledBadgeText: {
    color: MOBILE_PALETTE.danger,
    fontSize: 11,
    fontWeight: '600',
  },
  eventActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  eventActionBtn: {
    padding: 2,
  },
  // Full-Screen Event Detail View Styles
  detailNavRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailNavIconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  detailLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: MOBILE_PALETTE.accentWash,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.accentBorder,
    gap: 8,
  },
  detailLinkText: {
    fontSize: 14,
    color: CircleColors.light.primary,
    fontWeight: '600',
    flex: 1,
    textDecorationLine: 'underline',
  },
  detailRecurrenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    gap: 8,
  },
  detailJumpTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: MOBILE_PALETTE.accentWash,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.accentBorder,
  },
  detailJumpTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.primary,
  },
  detailAttendeesHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailAttendeesPreviewRow: {
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    marginTop: 2,
  },
  detailQuickRsvpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  detailQuickRsvpBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    borderRadius: 10,
    paddingVertical: 9,
  },
  detailQuickRsvpBtnText: {
    fontSize: 13,
    color: MOBILE_PALETTE.textSecondary,
    fontWeight: '600',
  },
  detailMyRsvpBadgeText: {
    fontSize: 12,
    color: CircleColors.light.primary,
    fontWeight: '600',
  },
  detailFloatingBottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: MOBILE_PALETTE.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MOBILE_PALETTE.borderLight,
    shadowColor: MOBILE_PALETTE.black,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 8,
  },
  detailFloatingPollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: CircleColors.light.primary,
    borderRadius: 14,
    paddingVertical: 14,
    shadowColor: CircleColors.light.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  detailFloatingPollBtnText: {
    color: MOBILE_PALETTE.white,
    fontSize: 15,
    fontWeight: '700',
  },
  detailFloatingMyRsvpDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: MOBILE_PALETTE.token_34D399,
    marginLeft: 2,
  },
  popupCardLarge: {
    width: '90%',
    maxHeight: '80%',
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  attendeeTabs: { flexGrow: 0, marginBottom: 10 },
  detailAttendeesListScroll: {
    maxHeight: 350,
    padding: 14,
  },
  detailAttendeesEmptyWrap: {
    paddingVertical: 30,
    alignItems: 'center',
  },
  detailAttendeesEmptyText: {
    fontSize: 13,
    color: CircleColors.light.subtle,
    fontStyle: 'italic',
  },
  detailAttendeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.surfaceSubtle,
  },
  detailAttendeeName: {
    fontSize: 14,
    fontWeight: '600',
    color: CircleColors.light.text,
  },
  detailAttendeeEmail: {
    fontSize: 12,
    color: CircleColors.light.subtle,
  },
  detailAttendeeSubText: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    marginTop: 2,
  },
  detailPollStatusFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  detailPollStatusIndicatorDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  detailPollStatusFooterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  detailRecurrenceNavDesc: {
    fontSize: 14,
    color: CircleColors.light.subtle,
    lineHeight: 20,
  },
  detailRecurrenceNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  detailRecurrenceNavBtnNext: {
    justifyContent: 'flex-end',
    gap: 8,
    backgroundColor: MOBILE_PALETTE.accentWash,
    borderColor: MOBILE_PALETTE.accentBorder,
  },
  detailRecurrenceNavBtnPrev: {
    justifyContent: 'flex-start',
    gap: 8,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  detailRecurrenceNavBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: CircleColors.light.subtle,
  },
  detailMenuActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: MOBILE_PALETTE.token_FFFBEB,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.warningBorder,
  },
  detailMenuActionBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  detailMenuActionSubText: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    marginTop: 2,
  },
  detailStickyTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  detailStickyTextBtnLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: CircleColors.light.primary,
  },
  detailCleanCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  detailCleanHeader: {
    gap: 8,
    paddingBottom: 2,
  },
  detailCleanDivider: {
    height: 1,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    marginVertical: 12,
  },
  detailRowClean: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailRowCleanLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailIconSlot: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLinkCleanBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailLinkCleanText: {
    fontSize: 15,
    color: CircleColors.light.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
    flex: 1,
  },
  detailCleanTimeWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailCleanTimeCol: {
    flex: 1,
  },
  detailCleanTimeHour: {
    fontSize: 16,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  detailCleanTimeDate: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    marginTop: 2,
  },
  detailCleanTimeDivider: {
    width: 1,
    height: 32,
    backgroundColor: MOBILE_PALETTE.borderLight,
    marginHorizontal: 16,
  },
  detailCleanRecurrenceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailCleanBodyText: {
    fontSize: 15,
    color: CircleColors.light.text,
    fontWeight: '500',
    flex: 1,
  },
  detailJumpTagClean: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  detailJumpTagCleanText: {
    fontSize: 13,
    color: CircleColors.light.primary,
    fontWeight: '600',
  },
  detailCleanAttendeesBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailCleanAttendeesStats: {
    fontSize: 14,
    fontWeight: '600',
    color: CircleColors.light.text,
  },
  detailRsvpAvatarsRowClean: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  detailAppleReminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailAppleReminderLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: CircleColors.light.text,
  },
  detailAppleReminderValue: {
    fontSize: 14,
    color: MOBILE_PALETTE.textIosMuted,
  },
  detailNotesContainer: {
    gap: 8,
  },
  detailNotesContentWrap: {
    paddingLeft: 40,
    paddingRight: 4,
  },
  detailNotesCleanText: {
    fontSize: 14,
    color: CircleColors.light.subtle,
    lineHeight: 20,
  },
  detailStickyBottomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  detailStickyBottomBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: CircleColors.light.primary,
  },
  detailFloatingBottomContainer: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 40,
  },
  detailFloatingPollPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: MOBILE_PALETTE.white,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    shadowColor: MOBILE_PALETTE.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
  detailFloatingPollPillText: {
    fontSize: 15,
    fontWeight: '700',
    color: CircleColors.light.primary,
  },
  detailStickyMyRsvpDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: MOBILE_PALETTE.primary,
  },
  detailFullScreenContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    zIndex: 999,
  },
  detailNavHeader: {
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  detailBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    gap: 2,
  },
  detailBackBtnText: {
    fontSize: 16,
    color: CircleColors.light.primary,
    fontWeight: '600',
  },
  detailNavTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  detailNavEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.accentWash,
  },
  detailNavEditText: {
    fontSize: 14,
    color: CircleColors.light.primary,
    fontWeight: '600',
  },
  detailFullScreenContent: {
    paddingHorizontal: 16,
    paddingTop: 58,
    paddingBottom: 40,
  },
  detailFloatingPillHeader: {
    position: 'absolute',
    top: 10,
    left: 0,
    right: 0,
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  detailFloatingRightPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailFloatingPillBtn: {
    height: 38,
    borderRadius: 19,
    backgroundColor: MOBILE_PALETTE.white,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: MOBILE_PALETTE.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 3,
  },
  detailFloatingBackPill: {
    paddingHorizontal: 12,
    gap: 2,
  },
  detailFloatingCirclePill: {
    width: 38,
  },
  detailFloatingPillText: {
    fontSize: 14,
    fontWeight: '600',
    color: CircleColors.light.primary,
  },
  detailUnifiedCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    shadowColor: MOBILE_PALETTE.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  detailUnifiedHeader: {
    gap: 10,
    paddingBottom: 2,
  },
  detailUnifiedDivider: {
    height: 1,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    marginVertical: 14,
  },
  detailSectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailQuickReminderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.accentWash,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.accentBorder,
  },
  detailQuickReminderBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.primary,
  },
  detailReminderRowTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  detailReminderValueText: {
    fontSize: 14,
    fontWeight: '600',
    color: CircleColors.light.text,
  },
  detailReminderTapHint: {
    fontSize: 12,
    color: CircleColors.light.primary,
    fontWeight: '500',
  },
  detailRsvpTotalText: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    fontWeight: '500',
  },
  detailRsvpOptionsCol: {
    gap: 8,
    marginTop: 4,
  },
  detailRsvpBtn: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    height: 44,
    justifyContent: 'center',
  },
  detailRsvpProgressFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 12,
  },
  detailRsvpBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    zIndex: 1,
  },
  detailRsvpLabelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailRsvpCheckCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: MOBILE_PALETTE.token_CBD5E1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MOBILE_PALETTE.white,
  },
  detailRsvpOptionLabel: {
    fontSize: 13,
    color: CircleColors.light.subtle,
    fontWeight: '600',
  },
  detailRsvpStatsRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailRsvpCountText: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    fontWeight: '600',
  },
  detailRsvpAvatarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailRsvpAvatarWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: MOBILE_PALETTE.white,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRsvpAvatarMoreWrap: {
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    borderColor: MOBILE_PALETTE.borderLight,
    marginLeft: -6,
  },
  detailRsvpAvatarMoreText: {
    fontSize: 9,
    fontWeight: '700',
    color: MOBILE_PALETTE.textSecondary,
  },
  detailWebStyleReminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: MOBILE_PALETTE.token_FFFBEB,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.warningBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  detailWebStyleReminderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  detailWebStyleReminderText: {
    fontSize: 13,
    color: MOBILE_PALETTE.token_B45309,
    fontWeight: '600',
    flex: 1,
  },
  detailWebStyleReminderAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: MOBILE_PALETTE.accentWash,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.accentBorder,
  },
  detailWebStyleReminderActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.primary,
  },
  detailUnifiedSection: {
    gap: 10,
  },
  detailSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: CircleColors.light.subtle,
  },
  detailCallEmbed: {
    backgroundColor: MOBILE_PALETTE.token_F0F9FF,
    borderColor: MOBILE_PALETTE.token_BAE6FD,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 2,
  },
  detailMainCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    gap: 10,
  },
  detailEventTitleLarge: {
    fontSize: 22,
    fontWeight: '700',
    color: CircleColors.light.text,
    lineHeight: 30,
  },
  detailStatusCancelledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: MOBILE_PALETTE.dangerWash,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.token_FECACA,
  },
  detailStatusCancelledText: {
    color: MOBILE_PALETTE.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  detailStatusActiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: MOBILE_PALETTE.token_F0FDF4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.token_BBF7D0,
  },
  detailStatusActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: MOBILE_PALETTE.token_16A34A,
  },
  detailStatusActiveText: {
    color: MOBILE_PALETTE.token_16A34A,
    fontSize: 12,
    fontWeight: '600',
  },
  detailCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  detailCallCard: {
    backgroundColor: MOBILE_PALETTE.token_F0F9FF,
    borderColor: MOBILE_PALETTE.token_BAE6FD,
  },
  detailCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  detailCardIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  detailTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderRadius: 12,
    padding: 12,
  },
  detailTimeCol: {
    flex: 1,
  },
  detailTimeDivider: {
    width: 1,
    height: 40,
    backgroundColor: MOBILE_PALETTE.borderLight,
    marginHorizontal: 12,
  },
  detailTimeLabel: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    marginBottom: 2,
    fontWeight: '500',
  },
  detailTimeValueHour: {
    fontSize: 17,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  detailTimeValueDate: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    marginTop: 2,
  },
  detailCardBodyText: {
    fontSize: 14,
    color: CircleColors.light.subtle,
    lineHeight: 20,
    fontWeight: '500',
  },
  detailNotesText: {
    fontSize: 14,
    color: CircleColors.light.subtle,
    lineHeight: 22,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    padding: 12,
    borderRadius: 10,
  },
  detailCallDesc: {
    fontSize: 14,
    color: MOBILE_PALETTE.token_0369A1,
    fontWeight: '500',
    marginBottom: 12,
  },
  detailJoinCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
  },
  detailJoinCallBtnText: {
    color: MOBILE_PALETTE.white,
    fontSize: 15,
    fontWeight: '600',
  },
  detailMapLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 4,
  },
  detailMapLinkBtnText: {
    fontSize: 13,
    color: CircleColors.light.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  detailActionButtonsGroup: {
    marginTop: 12,
    gap: 12,
  },
  detailActionCancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MOBILE_PALETTE.token_FFFBEB,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.warningBorder,
    borderRadius: 14,
    paddingVertical: 14,
  },
  detailActionCancelBtnText: {
    color: MOBILE_PALETTE.token_B45309,
    fontSize: 15,
    fontWeight: '600',
  },
  detailActionDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MOBILE_PALETTE.dangerWash,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.token_FECACA,
    borderRadius: 14,
    paddingVertical: 14,
  },
  detailActionDeleteBtnText: {
    color: MOBILE_PALETTE.danger,
    fontSize: 15,
    fontWeight: '600',
  },
appleYearBtn: {
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  appleYearBtnText: {
    fontSize: 22,
    fontWeight: '800',
    color: CircleColors.light.primary,
    letterSpacing: -0.4,
  },
  appleSearchBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: MOBILE_PALETTE.groupedCanvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarTopContainer: {
    backgroundColor: MOBILE_PALETTE.white,
    height: 312,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.borderIos,
  },
  appleMonthWeekdaysRowFixed: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.groupedCanvas,
    backgroundColor: MOBILE_PALETTE.white,
  },
  monthScrollViewport: {
    height: 276,
  },
  monthScrollContent: {
    flexGrow: 0,
  },
  monthPageBlock: {
    height: 276,
    paddingHorizontal: 16,
    justifyContent: 'flex-start',
  },
  yearSectionContainer: {
    height: 586,
    marginBottom: 28,
  },
  yearSectionTitle: {
    fontSize: 28,
    lineHeight: 34,
    height: 34,
    fontWeight: '800',
    color: MOBILE_PALETTE.black,
    letterSpacing: -0.5,
    marginBottom: 12,
    paddingHorizontal: 4,
    includeFontPadding: false,
  },
  eventsScrollView: {
    flex: 1,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  eventsScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 32,
  },
  yearViewContainer: {
    flex: 1,
    backgroundColor: MOBILE_PALETTE.white,
  },
  appleYearHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.borderIos,
  },
  appleYearHeaderTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: MOBILE_PALETTE.black,
    letterSpacing: -0.5,
  },
  yearCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: MOBILE_PALETTE.groupedCanvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearScrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 36,
  },
  yearGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  miniMonthBox: {
    width: '30.5%',
    height: 126,
    backgroundColor: MOBILE_PALETTE.token_FAFAFA,
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.surfaceSubtle,
    overflow: 'hidden',
  },
  miniMonthBoxActive: {
    borderColor: CircleColors.light.primary,
    backgroundColor: MOBILE_PALETTE.accentWash,
  },
  miniMonthName: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
    color: MOBILE_PALETTE.token_1C1C1E,
    marginBottom: 4,
    textAlign: 'center',
    includeFontPadding: false,
  },
  miniMonthNameActive: {
    color: CircleColors.light.primary,
  },
  miniWeekdaysHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    height: 10,
    marginBottom: 3,
  },
  miniWeekdayChar: {
    fontSize: 7.5,
    lineHeight: 10,
    fontWeight: '600',
    color: CircleColors.light.subtle,
    width: `${100 / 7}%`,
    textAlign: 'center',
    includeFontPadding: false,
  },
  miniDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  miniDayCell: {
    width: `${100 / 7}%`,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniDayNumText: {
    fontSize: 7.5,
    lineHeight: 10,
    color: CircleColors.light.subtle,
    fontWeight: '400',
    includeFontPadding: false,
  },
  miniDayNumToday: {
    color: MOBILE_PALETTE.token_FF3B30,
    fontWeight: '800',
  },
  appleMonthCalendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 68 : 58,
    paddingBottom: 8,
    backgroundColor: 'transparent',
  },
  appleMonthTitleContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  appleMonthTitleText: {
    fontSize: 22,
    fontWeight: '700',
    color: CircleColors.light.text,
    letterSpacing: -0.4,
  },
  appleYearSubtitleText: {
    fontSize: 17,
    fontWeight: '400',
    color: CircleColors.light.subtle,
  },
  appleHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appleMonthTodayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: CircleColors.light.wash,
  },
  appleMonthTodayBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: CircleColors.light.primary,
  },
  appleMonthNavGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CircleColors.light.surface,
    borderRadius: 14,
    paddingHorizontal: 2,
  },
  appleNavArrowBtn: {
    padding: 6,
  },
  appleMonthAddBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: CircleColors.light.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleMonthWeekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
    backgroundColor: CircleColors.light.canvas,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: CircleColors.light.hairline,
  },
  appleMonthWeekdayText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.subtle,
    width: `${100 / 7}%`,
    textAlign: 'center',
  },
  appleMainMonthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: CircleColors.light.canvas,
    paddingVertical: 4,
  },
  appleMonthEmptyDayCell: {
    width: `${100 / 7}%`,
    height: 46,
  },
  appleMonthDayCell: {
    width: `${100 / 7}%`,
    height: 46,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 2,
  },
  appleMonthDayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleMonthDayCircleSelected: {
    backgroundColor: CircleColors.light.text,
  },
  appleMonthDayCircleTodaySelected: {
    backgroundColor: MOBILE_PALETTE.token_FF3B30,
  },
  appleMonthDayText: {
    fontSize: 15,
    fontWeight: '500',
    color: CircleColors.light.text,
  },
  appleMonthDayTextToday: {
    color: CircleColors.light.primary,
    fontWeight: '700',
  },
  appleMonthDayTextSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },
  appleMonthEventDotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    height: 5,
    marginTop: 2,
  },
  appleMonthEventDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: CircleColors.light.subtle,
  },
  appleMonthEventDotSelected: {
    backgroundColor: CircleColors.light.canvas,
  },
  appleMonthHairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: CircleColors.light.hairline,
    marginTop: 10,
    marginBottom: 4,
  },
  appleMonthSelectedDayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 8,
  },
  appleMonthSelectedDayDate: {
    fontSize: 16,
    fontWeight: '700',
    color: CircleColors.light.text,
    textTransform: 'capitalize',
  },
  appleMonthSelectedDayCount: {
    fontSize: 13,
    fontWeight: '500',
    color: CircleColors.light.subtle,
  },
  eventCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    gap: 6,
  },
  eventCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eventCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: CircleColors.light.text,
    flex: 1,
  },
  eventInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eventInfoText: {
    fontSize: 11,
    color: MOBILE_PALETTE.textSecondary,
    fontWeight: '500',
  },
  eventCardDesc: {
    fontSize: 11,
    color: CircleColors.light.subtle,
    marginTop: 2,
    lineHeight: 16,
  },
  noEventsCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    gap: 8,
    marginTop: 8,
  },
  noEventsText: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    fontWeight: '500',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  appleModalContent: {
    backgroundColor: MOBILE_PALETTE.groupedCanvas,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    height: '92%',
    overflow: 'hidden',
  },
  inModalPopupBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
    padding: 24,
  },
  applePickerBodyFixedContainer: {
    minHeight: 250,
    justifyContent: 'center',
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
  popupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  popupCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  popupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.borderIos,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  popupTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: MOBILE_PALETTE.black,
  },
  popupCloseText: {
    fontSize: 15,
    fontWeight: '500',
    color: CircleColors.light.primary,
  },
  popupList: {
    maxHeight: 380,
  },
  popupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  popupItemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.groupedCanvas,
  },
  popupItemText: {
    fontSize: 15,
    color: MOBILE_PALETTE.black,
    fontWeight: '400',
  },
  popupItemTextSelected: {
    color: CircleColors.light.primary,
    fontWeight: '600',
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
  },
  appleLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  appleLocationInput: {
    flex: 1,
    fontSize: 15,
    color: MOBILE_PALETTE.black,
    padding: 0,
  },
  applePillsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  applePill: {
    backgroundColor: 'rgba(118, 118, 128, 0.12)',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  applePillActive: {
    backgroundColor: 'rgba(13, 148, 136, 0.15)',
  },
  applePillText: {
    fontSize: 15,
    fontWeight: '400',
    color: MOBILE_PALETTE.black,
  },
  applePillTextActive: {
    color: CircleColors.light.primary,
    fontWeight: '600',
  },
  appleAddEndPill: {
    backgroundColor: 'rgba(118, 118, 128, 0.12)',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  appleAddEndPillText: {
    fontSize: 14,
    fontWeight: '500',
    color: CircleColors.light.primary,
  },
  appleInlinePickerContainer: {
    backgroundColor: MOBILE_PALETTE.white,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MOBILE_PALETTE.borderIos,
  },
  applePickerMonthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 4,
  },
  applePickerMonthBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  applePickerMonthText: {
    fontSize: 17,
    fontWeight: '600',
    color: MOBILE_PALETTE.black,
  },
  applePickerArrows: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  applePickerArrowBtn: {
    padding: 4,
  },
  appleWeekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 6,
    marginBottom: 2,
  },
  appleWeekdayText: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_PALETTE.textIosMuted,
    width: `${100 / 7}%`,
    textAlign: 'center',
  },
  appleDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  appleDayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 1,
  },
  appleDayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleDayCircleSelected: {
    backgroundColor: CircleColors.light.primary,
  },
  appleDayNumber: {
    fontSize: 17,
    color: MOBILE_PALETTE.black,
    fontWeight: '400',
  },
  appleDayNumberToday: {
    color: CircleColors.light.primary,
    fontWeight: '700',
  },
  appleDayNumberSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '600',
  },
  appleRemoveEndBtn: {
    padding: 4,
    borderRadius: 12,
    backgroundColor: MOBILE_PALETTE.borderIos,
    marginLeft: 2,
  },
  appleReminderChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.groupedCanvas,
  },
  appleReminderChipSelected: {
    backgroundColor: CircleColors.light.primary,
  },
  appleReminderChipText: {
    fontSize: 13,
    color: MOBILE_PALETTE.token_636366,
    fontWeight: '500',
  },
  appleReminderChipTextSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '600',
  },
  appleNotesRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  appleNotesInput: {
    fontSize: 15,
    color: MOBILE_PALETTE.black,
    minHeight: 60,
    textAlignVertical: 'top',
    padding: 0,
  },
  appleSubmitBtn: {
    backgroundColor: CircleColors.light.canvas,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  appleSubmitBtnText: {
    color: MOBILE_PALETTE.white,
    fontSize: 15,
    fontWeight: '600',
  },
  modalContent: {
    backgroundColor: MOBILE_PALETTE.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_PALETTE.borderLight,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  formGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: MOBILE_PALETTE.textSecondary,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12,
    color: CircleColors.light.text,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  locationInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    borderRadius: 10,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  suggestionsDropdown: {
    marginTop: 6,
    backgroundColor: MOBILE_PALETTE.white,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 3,
  },
  suggestionsHeader: {
    fontSize: 9,
    fontWeight: '700',
    color: CircleColors.light.subtle,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_PALETTE.surfaceSubtle,
  },
  suggestionName: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.text,
  },
  suggestionAddress: {
    fontSize: 10,
    color: CircleColors.light.subtle,
    marginTop: 1,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 8,
  },
  splitBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  splitBtnActive: {
    borderColor: CircleColors.light.primary,
    backgroundColor: MOBILE_PALETTE.accentWash,
  },
  splitBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.text,
  },
  endTimeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  removeEndTimeText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_PALETTE.danger,
  },
  addEndTimeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.token_CBD5E1,
    borderStyle: 'dashed',
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  addEndTimeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.subtle,
  },
  dateTimeGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  dateTimeCol: {
    flex: 1,
  },
  endTimeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  pickerTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  pickerTriggerBtnEmpty: {
    borderStyle: 'dashed',
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
  },
  pickerTriggerText: {
    fontSize: 11,
    fontWeight: '600',
    color: CircleColors.light.text,
  },
  pickerTriggerEmptyText: {
    fontSize: 11,
    fontWeight: '500',
    color: CircleColors.light.subtle,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: MOBILE_PALETTE.token_FFE4E6,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.token_FECDD3,
    borderRadius: 8,
    padding: 8,
    marginBottom: 12,
  },
  errorBannerText: {
    fontSize: 11,
    color: MOBILE_PALETTE.dangerRose,
    fontWeight: '600',
    flex: 1,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    marginRight: 6,
  },
  chipSelected: {
    backgroundColor: CircleColors.light.canvas,
    borderColor: CircleColors.light.text,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_PALETTE.textSecondary,
  },
  chipTextSelected: {
    color: MOBILE_PALETTE.white,
  },
  modalButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: MOBILE_PALETTE.borderLight,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  cancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.light.subtle,
  },
  submitBtn: {
    backgroundColor: CircleColors.light.canvas,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitText: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_PALETTE.white,
  },

  pickerTriggerBtnActive: {
    borderColor: CircleColors.light.primary,
    backgroundColor: MOBILE_PALETTE.accentWash,
  },
  inlinePickerContainer: {
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MOBILE_PALETTE.borderIos,
  },
  inlinePickerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_PALETTE.surfaceSubtle,
  },
  inlinePickerTargetBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  inlinePickerCloseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: CircleColors.light.canvas,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  inlinePickerCloseBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: MOBILE_PALETTE.white,
  },
  pickerMonthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    marginBottom: 4,
  },
  pickerMonthYearHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
  },
  pickerMonthYearHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  // BỎ BO KHUNG: không có border, không có backgroundColor thẻ hộp
  wheelStage: {
    height: WHEEL_VISIBLE_HEIGHT,
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginVertical: 4,
  },
  wheelCenterPill: {
    position: 'absolute',
    left: 8,
    right: 8,
    top: WHEEL_PADDING,
    height: WHEEL_ITEM_HEIGHT,
    backgroundColor: MOBILE_PALETTE.borderIos, // Màu xám nhạt Apple thay vì màu đen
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
    color: MOBILE_PALETTE.textIosMuted,
    opacity: 0.65,
  },
  wheelItemTextSelected: {
    color: CircleColors.light.text, // Chữ tối đậm, nổi bật trên nền xám nhạt
    fontWeight: '700',
    opacity: 1,
    transform: [{ scale: 1.08 }],
  },
  wheelDivider: {
    zIndex: 2,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelDividerText: {
    fontSize: 15,
    fontWeight: '700',
    color: CircleColors.light.subtle, // Màu xám trung tính thay vì màu trắng
  },
  pickerDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 4,
  },
  pickerDayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    marginVertical: 1,
  },
  pickerDayCellSelected: {
    backgroundColor: CircleColors.light.canvas,
  },
  pickerDayText: {
    fontSize: 11,
    fontWeight: '600',
    color: CircleColors.light.subtle,
  },
  pickerDayTextSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },
  timeWheelSection: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: MOBILE_PALETTE.surfaceSubtle,
  },
  timeSectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: MOBILE_PALETTE.textSecondary,
    marginBottom: 4,
    textAlign: 'center',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  stepperLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: MOBILE_PALETTE.black,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  stepperBtnText: {
    fontSize: 18,
    fontWeight: '600',
    color: CircleColors.light.primary,
    lineHeight: 20,
  },
  stepperValueText: {
    fontSize: 16,
    fontWeight: '700',
    color: CircleColors.light.text,
    minWidth: 26,
    textAlign: 'center',
  },
  stepperUnitText: {
    fontSize: 15,
    color: CircleColors.light.subtle,
    fontWeight: '500',
  },
  weekdaysSelectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
  },
  weekdayBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  weekdayBtnActive: {
    backgroundColor: CircleColors.light.primary,
    borderColor: CircleColors.light.primary,
  },
  weekdayBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: CircleColors.light.subtle,
  },
  weekdayBtnTextActive: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: MOBILE_PALETTE.token_C7C7CC,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  radioCircleSelected: {
    borderColor: CircleColors.light.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: CircleColors.light.primary,
  },
  radioLabel: {
    fontSize: 15,
    color: MOBILE_PALETTE.black,
    fontWeight: '500',
    flex: 1,
  },
  monthDaysGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 10,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MOBILE_PALETTE.groupedCanvas,
  },
  monthDayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  monthDayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  monthDayCircleSelected: {
    backgroundColor: CircleColors.light.primary,
    borderColor: CircleColors.light.primary,
  },
  monthDayNumber: {
    fontSize: 13,
    fontWeight: '500',
    color: CircleColors.light.text,
  },
  monthDayNumberSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },
  pillPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  optionPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  optionPillSelected: {
    backgroundColor: CircleColors.light.primary,
    borderColor: CircleColors.light.primary,
  },
  optionPillText: {
    fontSize: 13,
    fontWeight: '500',
    color: CircleColors.light.subtle,
  },
  optionPillTextSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },
  monthsGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 8,
  },
  monthBtnPill: {
    width: '22.8%',
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  monthBtnPillSelected: {
    backgroundColor: CircleColors.light.primary,
    borderColor: CircleColors.light.primary,
  },
  monthBtnPillText: {
    fontSize: 12,
    fontWeight: '500',
    color: CircleColors.light.subtle,
  },
  monthBtnPillTextSelected: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },
  summaryPreviewBox: {
    backgroundColor: MOBILE_PALETTE.accentWash,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.accentBorder,
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryPreviewText: {
    fontSize: 14,
    color: MOBILE_PALETTE.token_0F766E,
    fontWeight: '600',
    flex: 1,
    lineHeight: 20,
  },
  // Apple Style Stepper
  appleStepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appleStepperMinusBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(118, 118, 128, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleStepperPlusBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(118, 118, 128, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleStepperInput: {
    minWidth: 40,
    height: 32,
    backgroundColor: 'rgba(118, 118, 128, 0.08)',
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    color: MOBILE_PALETTE.black,
    paddingVertical: 0,
    paddingHorizontal: 6,
  },
  appleStepperUnit: {
    fontSize: 15,
    color: MOBILE_PALETTE.textIosMuted,
    fontWeight: '400',
    marginLeft: 4,
  },

  // Apple Weekdays Pill Selector (7 circle buttons in 1 row)
  appleWeekdaysRowWrapper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  appleWeekdayPill: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(118, 118, 128, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleWeekdayPillActive: {
    backgroundColor: CircleColors.light.primary,
  },
  appleWeekdayPillText: {
    fontSize: 14,
    fontWeight: '500',
    color: MOBILE_PALETTE.black,
  },
  appleWeekdayPillTextActive: {
    color: MOBILE_PALETTE.white,
    fontWeight: '600',
  },

  // Apple Segmented Control (Theo ngày / Theo thứ)
  appleSegmentWrapper: {
    flexDirection: 'row',
    backgroundColor: 'rgba(118, 118, 128, 0.12)',
    borderRadius: 8,
    padding: 2,
  },
  appleSegmentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleSegmentBtnActive: {
    backgroundColor: MOBILE_PALETTE.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  appleSegmentBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: MOBILE_PALETTE.textIosMuted,
  },
  appleSegmentBtnTextActive: {
    color: CircleColors.light.primary,
    fontWeight: '600',
  },

  // Apple Month Days Grid (7 columns for 1..31 days)
  appleMonthDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: MOBILE_PALETTE.white,
  },
  appleDayCellContainer: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  appleDayNumberCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  appleDayNumberCircleActive: {
    backgroundColor: CircleColors.light.primary,
  },
  appleDayNumberText: {
    fontSize: 13,
    fontWeight: '500',
    color: MOBILE_PALETTE.black,
  },
  appleDayNumberTextActive: {
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },

  // Apple Sub-row with horizontal scroll pills
  appleSubRow: {
    paddingVertical: 10,
    paddingLeft: 16,
  },
  appleSubRowLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_PALETTE.textIosMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  applePillsScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 16,
  },

  // Apple Section Footer (Note/Summary)
  appleSectionFooter: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: 'rgba(13, 148, 136, 0.05)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MOBILE_PALETTE.borderIos,
  },
  appleSectionFooterText: {
    fontSize: 13,
    color: MOBILE_PALETTE.token_0F766E,
    lineHeight: 18,
    flex: 1,
    fontWeight: '500',
  },

  // Custom Repeat Modal Styles
  customRepeatModalContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    zIndex: 1100,
  },
  customRepeatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.borderIos,
    backgroundColor: MOBILE_PALETTE.white,
  },
  customRepeatTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: MOBILE_PALETTE.black,
  },
  customRepeatCancelText: {
    fontSize: 16,
    color: MOBILE_PALETTE.black,
    fontWeight: '400',
  },
  customRepeatDoneText: {
    fontSize: 16,
    color: CircleColors.light.primary,
    fontWeight: '600',
  },
  customRepeatScrollContent: {
    padding: 16,
    paddingBottom: 40,
  },

  segmentTabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    borderRadius: 10,
    padding: 3,
    marginHorizontal: 16,
    marginVertical: 6,
  },
  segmentTabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    borderRadius: 8,
  },
  segmentTabItemActive: {
    backgroundColor: MOBILE_PALETTE.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentTabText: {
    fontSize: 13,
    fontWeight: '500',
    color: CircleColors.light.subtle,
  },
  segmentTabTextActive: {
    fontWeight: '700',
    color: CircleColors.light.primary,
  },
  detailNavShareBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: MOBILE_PALETTE.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  scopeModalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  scopeModalSubtitle: {
    fontSize: 12,
    color: CircleColors.light.subtle,
    marginTop: 4,
    lineHeight: 17,
  },
  scopeOptionsContainer: {
    marginTop: 14,
    gap: 8,
  },
  scopeOptionBtn: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  scopeOptionBtnDelete: {
    backgroundColor: MOBILE_PALETTE.token_FFF1F2,
    borderColor: MOBILE_PALETTE.token_FECDD3,
  },
  scopeOptionBtnCancel: {
    backgroundColor: MOBILE_PALETTE.token_FFFBEB,
    borderColor: MOBILE_PALETTE.warningBorder,
  },
  scopeOptionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  scopeOptionSubtext: {
    fontSize: 11,
    color: CircleColors.light.subtle,
    marginTop: 3,
    lineHeight: 15,
  },
  scopeModalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MOBILE_PALETTE.borderLight,
  },
  scopeModalCloseBtn: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  scopeModalCloseText: {
    fontSize: 13,
    fontWeight: '600',
    color: CircleColors.light.subtle,
  },
  scopeConfirmDeleteBtn: {
    backgroundColor: MOBILE_PALETTE.dangerRose,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  scopeConfirmCancelBtn: {
    backgroundColor: MOBILE_PALETTE.warningDark,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  scopeConfirmPrimaryBtn: {
    backgroundColor: CircleColors.light.primary,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  scopeConfirmBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: MOBILE_PALETTE.white,
  },

  // Search Header Styles
  searchHeaderContainer: {
    backgroundColor: MOBILE_PALETTE.white,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_PALETTE.surfaceSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
    zIndex: 10,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: CircleColors.light.text,
    paddingVertical: 0,
  },
  searchClearBtn: {
    padding: 4,
    marginLeft: 4,
  },
  searchClearIconWrap: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.textSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchCancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  searchCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: CircleColors.light.primary,
  },

  // Search Results Loading & Empty
  searchLoadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  searchLoadingText: {
    marginTop: 12,
    fontSize: 14,
    color: CircleColors.light.subtle,
    fontWeight: '500',
  },
  searchEmptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 80,
  },
  searchEmptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  searchEmptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: CircleColors.light.text,
    textAlign: 'center',
    marginBottom: 6,
  },
  searchEmptySubtitle: {
    fontSize: 13,
    color: CircleColors.light.subtle,
    textAlign: 'center',
    lineHeight: 18,
  },

  // Schedule View (như ở Web)
  searchScrollView: {
    flex: 1,
  },
  searchScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  scheduleGroupSection: {
    marginBottom: 20,
  },
  scheduleDateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  scheduleDateLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: CircleColors.light.text,
  },
  scheduleDateLabelToday: {
    color: MOBILE_PALETTE.dangerDark,
    fontWeight: '800',
  },
  scheduleTodayBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: MOBILE_PALETTE.dangerWash,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.token_FECACA,
  },
  scheduleTodayBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: MOBILE_PALETTE.dangerDark,
  },
  scheduleCardsList: {
    gap: 10,
  },
  scheduleCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: webUserRadius.surface,
    padding: 14,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  scheduleCardCancelled: {
    backgroundColor: MOBILE_PALETTE.token_FFF1F2,
    borderColor: MOBILE_PALETTE.token_FECDD3,
  },
  scheduleCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  scheduleCardTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scheduleCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: CircleColors.light.text,
    flexShrink: 1,
  },
  scheduleCardTitleCancelled: {
    color: CircleColors.light.subtle,
    textDecorationLine: 'line-through',
  },
  scheduleCancelledBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: MOBILE_PALETTE.dangerBorder,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.token_FECACA,
  },
  scheduleCancelledBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: MOBILE_PALETTE.dangerDark,
  },
  scheduleMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  scheduleTimeText: {
    fontSize: 13,
    fontWeight: '600',
    color: CircleColors.light.primary,
  },
  scheduleLocationText: {
    fontSize: 13,
    color: CircleColors.light.subtle,
    flex: 1,
  },
  scheduleRsvpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: MOBILE_PALETTE.surfaceSubtle,
  },
  scheduleRsvpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  scheduleRsvpBtnInactive: {
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  scheduleRsvpBtnText: {
    fontSize: 12,
  },
  scheduleLoadMoreWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
    paddingBottom: 12,
  },
  scheduleLoadMoreWrapBottom: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    paddingBottom: 40,
  },
  scheduleLoadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  scheduleLoadMoreText: {
    fontSize: 12,
    fontWeight: '600',
  },
  scheduleEmptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CircleColors.light.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    shadowColor: CircleColors.light.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  scheduleEmptyCreateBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: MOBILE_PALETTE.white,
  },
  scheduleCardCancelledDark: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  scheduleTodayBadgeDark: {
    backgroundColor: CircleColors.dark.wash,
    borderColor: 'rgba(52, 211, 153, 0.25)',
  },
  scheduleCancelledBadgeDark: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  searchInputRowFloating: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 38,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInputFloating: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },

  // Floating Top Header Buttons
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: webUserRadius.capsule,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  headerAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: CircleColors.light.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: CircleColors.light.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTodayPillBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: webUserRadius.capsule,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  headerTodayPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: CircleColors.light.primary,
  },
  headerViewModeBtn: {
    height: 36,
    borderRadius: webUserRadius.capsule,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  headerViewModeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchCloseIconBtn: {
    width: 36,
    height: 36,
    borderRadius: webUserRadius.capsule,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MOBILE_PALETTE.surfaceSubtle,
  },

  // View Mode Modal Styles
  viewModeModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  viewModeModalCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 10,
  },
  viewModeModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.borderLight,
  },
  viewModeModalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  viewModeOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    gap: 12,
  },
  viewModeOptionActive: {
    borderColor: CircleColors.light.primary,
    backgroundColor: 'rgba(13, 148, 136, 0.04)',
  },
  viewModeOptionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewModeOptionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  viewModeOptionSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  calendarTopContainerDark: {
    backgroundColor: CircleColors.dark.canvas,
    borderBottomColor: CircleColors.dark.hairline,
  },
  appleMonthWeekdaysRowFixedDark: {
    backgroundColor: CircleColors.dark.canvas,
    borderBottomColor: CircleColors.dark.hairline,
  },
  appleMonthWeekdayTextDark: {
    color: CircleColors.dark.subtle,
  },
  appleMainMonthGridDark: {
    backgroundColor: CircleColors.dark.canvas,
  },
  appleMonthDayCircleSelectedDark: {
    backgroundColor: CircleColors.dark.text,
  },
  appleMonthDayTextDark: {
    color: CircleColors.dark.text,
  },
  appleMonthDayTextSelectedDark: {
    color: CircleColors.dark.canvas,
  },
  appleMonthEventDotDark: {
    backgroundColor: CircleColors.dark.subtle,
  },
  appleMonthEventDotSelectedDark: {
    backgroundColor: CircleColors.dark.canvas,
  },
  appleMonthTitleTextDark: {
    color: CircleColors.dark.text,
  },
  appleMonthTodayBtnDark: {
    backgroundColor: CircleColors.dark.surface,
    borderColor: CircleColors.dark.hairline,
    borderWidth: 1,
  },
  appleMonthTodayBtnTextDark: {
    color: CircleColors.dark.primary,
  },
  eventsScrollViewDark: {
    backgroundColor: CircleColors.dark.canvas,
  },
  eventCardDark: {
    backgroundColor: CircleColors.dark.surface,
    borderColor: CircleColors.dark.hairline,
  },
  eventCardCancelledDark: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  eventCardTitleDark: {
    color: CircleColors.dark.text,
  },
  eventInfoTextDark: {
    color: CircleColors.dark.subtle,
  },
  noEventsCardDark: {
    backgroundColor: CircleColors.dark.surface,
    borderColor: CircleColors.dark.hairline,
  },
  noEventsTextDark: {
    color: CircleColors.dark.subtle,
  },
  yearSectionTitleDark: {
    color: CircleColors.dark.text,
  },
  miniMonthBoxDark: {
    backgroundColor: CircleColors.dark.surface,
    borderColor: CircleColors.dark.hairline,
  },
  miniMonthBoxActiveDark: {
    borderColor: CircleColors.dark.primary,
    backgroundColor: CircleColors.dark.wash,
  },
  miniMonthNameDark: {
    color: CircleColors.dark.text,
  },
  miniWeekdayCharDark: {
    color: CircleColors.dark.subtle,
  },
  miniDayNumTextDark: {
    color: CircleColors.dark.subtle,
  },
});