import React, { useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Text } from '../ui/UserTypography';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { ColorTheme } from '../../constants/theme';
import { MOBILE_PALETTE } from '../../constants/theme';

interface MobileDateTimePickerFieldProps {
  value: Date | null;
  onChange: (date: Date) => void;
  colors: ColorTheme;
  locale: string;
  placeholder: string;
  disabled?: boolean;
}

/**
 * Self-contained date + time picker (issue #244), following the custom
 * calendar pattern already used by MobileCreateEventModal: a month grid for
 * the day and chip rows for hour/minute. No native datetime module is
 * required, so it works in Expo Go as well as dev builds.
 */
export const MobileDateTimePickerField: React.FC<MobileDateTimePickerFieldProps> = ({
  value,
  onChange,
  colors,
  locale,
  placeholder,
  disabled = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [monthCursor, setMonthCursor] = useState<Date>(() => {
    const base = value ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const displayText = value
    ? value.toLocaleString(dateLocale, { dateStyle: 'medium', timeStyle: 'short' })
    : placeholder;

  const days = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number; date: Date } | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push({ day: d, date: new Date(year, month, d) });
    return cells;
  }, [monthCursor]);

  const weekdayLabels = useMemo(() => {
    const base = new Date(2024, 0, 7); // a Sunday
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return d.toLocaleDateString(dateLocale, { weekday: 'narrow' });
    });
  }, [dateLocale]);

  const applyDate = (dayDate: Date) => {
    const next = value ? new Date(value) : new Date();
    next.setFullYear(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate());
    if (!value) next.setHours(23, 59, 0, 0);
    void Haptics.selectionAsync();
    onChange(next);
  };

  const applyTime = (hours: number, minutes: number) => {
    const next = value ? new Date(value) : new Date();
    next.setHours(hours, minutes, 0, 0);
    void Haptics.selectionAsync();
    onChange(next);
  };

  const isPastDay = (date: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date.getTime() < today.getTime();
  };

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = [0, 15, 30, 45];

  return (
    <View>
      <TouchableOpacity
        activeOpacity={0.7}
        disabled={disabled}
        onPress={() => {
          if (value) setMonthCursor(new Date(value.getFullYear(), value.getMonth(), 1));
          setExpanded((prev) => !prev);
        }}
        style={[
          styles.field,
          { backgroundColor: colors.canvas, borderColor: colors.hairline },
          disabled && { opacity: 0.5 },
        ]}
        accessibilityLabel={displayText}
      >
        <CalendarDays size={15} color={colors.primary} />
        <Text style={[styles.fieldText, { color: value ? colors.text : colors.subtle }]}>
          {displayText}
        </Text>
        <Clock size={14} color={colors.subtle} />
      </TouchableOpacity>

      {expanded && !disabled && (
        <View style={[styles.panel, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
          <View style={styles.monthHeader}>
            <TouchableOpacity
              onPress={() =>
                setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))
              }
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Previous month"
            >
              <ChevronLeft size={16} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.monthTitle, { color: colors.text }]}>
              {monthCursor.toLocaleDateString(dateLocale, { month: 'long', year: 'numeric' })}
            </Text>
            <TouchableOpacity
              onPress={() =>
                setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))
              }
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Next month"
            >
              <ChevronRight size={16} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekdayRow}>
            {weekdayLabels.map((label, i) => (
              <Text key={i} style={[styles.weekdayText, { color: colors.subtle }]}>
                {label}
              </Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {days.map((cell, i) => {
              if (!cell) return <View key={`empty-${i}`} style={styles.dayCell} />;
              const selected =
                value != null &&
                cell.date.getFullYear() === value.getFullYear() &&
                cell.date.getMonth() === value.getMonth() &&
                cell.date.getDate() === value.getDate();
              const past = isPastDay(cell.date);
              return (
                <TouchableOpacity
                  key={cell.day}
                  disabled={past}
                  onPress={() => applyDate(cell.date)}
                  style={[
                    styles.dayCell,
                    selected && { backgroundColor: colors.primary, borderRadius: 999 },
                    past && { opacity: 0.3 },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: selected ? MOBILE_PALETTE.white : colors.text },
                    ]}
                  >
                    {cell.day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.timeLabel, { color: colors.subtle }]}>
            {value
              ? value.toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })
              : placeholder}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            <View style={styles.chipRow}>
              {hours.map((h) => {
                const selected = value != null && value.getHours() === h;
                return (
                  <TouchableOpacity
                    key={h}
                    onPress={() => applyTime(h, value ? value.getMinutes() : 59)}
                    style={[
                      styles.chip,
                      { borderColor: colors.hairline, backgroundColor: colors.wash },
                      selected && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: selected ? MOBILE_PALETTE.white : colors.text }]}>
                      {String(h).padStart(2, '0')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            <View style={styles.chipRow}>
              {minutes.map((m) => {
                const selected = value != null && value.getMinutes() === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => applyTime(value ? value.getHours() : 23, m)}
                    style={[
                      styles.chip,
                      { borderColor: colors.hairline, backgroundColor: colors.wash },
                      selected && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: selected ? MOBILE_PALETTE.white : colors.text }]}>
                      :{String(m).padStart(2, '0')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <TouchableOpacity
            onPress={() => setExpanded(false)}
            style={[styles.doneBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.doneText, { color: MOBILE_PALETTE.white }]}>OK</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  fieldText: { flex: 1, fontSize: 13, fontWeight: '600' },
  panel: { marginTop: 8, borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { fontSize: 13, fontWeight: '700', textTransform: 'capitalize' },
  weekdayRow: { flexDirection: 'row' },
  weekdayText: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontWeight: '600' },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: { fontSize: 13, fontWeight: '600' },
  timeLabel: { fontSize: 11, fontWeight: '700', marginTop: 4 },
  chipScroll: { flexGrow: 0 },
  chipRow: { flexDirection: 'row', gap: 6, paddingRight: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontSize: 12, fontWeight: '600' },
  doneBtn: { borderRadius: 999, paddingVertical: 8, alignItems: 'center', marginTop: 2 },
  doneText: { fontSize: 13, fontWeight: '700' },
});
