export interface CalendarEventLike {
  id: string;
  eventType?: string;
  eventTitle: string;
  description?: string | null;
  location?: string | null;
  startTime: string;
  endTime?: string | null;
  reminderTime?: string | null;
  isAllDay?: boolean;
  isCancelled?: boolean;
  [key: string]: any;
}

type CalendarEventEntity = CalendarEventLike;

// ==========================================
// RECURRENCE TYPES & HELPERS (EVENTKIT RECURRING MODEL)
// ==========================================
export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type NthWeekdayOrder = 'first' | 'second' | 'third' | 'fourth' | 'last';
export type MonthlyType = 'day_of_month' | 'nth_weekday';
export type YearlyType = 'specific_date' | 'nth_weekday';
export type RecurrenceEndType = 'never' | 'on_date';

/**
 * An exception or detached occurrence for a specific original occurrence date.
 * Based on Apple EventKit (EKEvent exception pattern).
 */
export interface OccurrenceException {
  originalDate: string; // 'YYYY-MM-DD' - original date according to recurrence rule
  date?: string;        // 'YYYY-MM-DD' - target date if shifted to another day
  startTime?: string;   // ISO datetime override
  endTime?: string | null; // ISO datetime override
  eventTitle?: string;  // custom title for this occurrence
  location?: string;    // custom location
  description?: string; // custom description
  isCancelled?: boolean;// true if this single occurrence is cancelled
  reminderTime?: string | null;
  stageId?: string;
}

/**
 * A recurrence stage representing a timeline phase when "This and following events" is changed.
 * Allows infinite sequential changes (e.g. Wednesday -> Friday -> Monday) without losing past history.
 */
export interface RecurrenceStage {
  id?: string;
  createdAt?: number;       // Timestamp when this layer was created (used for priority resolution)
  startDate: string;        // 'YYYY-MM-DD' start of this stage (inclusive)
  endDate?: string | null;  // 'YYYY-MM-DD' end of this stage (inclusive). null = active/ongoing
  frequency: RecurrenceFrequency;
  interval: number;
  weeklyDays?: number[];
  monthlyType?: MonthlyType;
  monthlyDay?: number;
  monthlyNthOrder?: NthWeekdayOrder;
  monthlyNthWeekday?: number;
  yearlyType?: YearlyType;
  yearlyDay?: number;
  yearlyMonth?: number;
  yearlyNthOrder?: NthWeekdayOrder;
  yearlyNthWeekday?: number;
  yearlyNthMonth?: number;
  isCustom?: boolean;
  eventTitle?: string;
  startTime?: string;
  endTime?: string | null;
  location?: string;
  description?: string;
}

export interface RecurrenceConfig {
  frequency: RecurrenceFrequency;
  interval: number; // Mỗi N ngày/tuần/tháng/năm (>= 1)
  weeklyDays: number[]; // 1 = T2, ..., 7 = CN
  monthlyType: MonthlyType;
  monthlyDay: number; // 1 - 31
  monthlyNthOrder: NthWeekdayOrder;
  monthlyNthWeekday: number; // 1 = T2 ... 7 = CN
  yearlyType: YearlyType;
  yearlyDay: number; // 1 - 31
  yearlyMonth: number; // 1 - 12
  yearlyNthOrder: NthWeekdayOrder;
  yearlyNthWeekday: number; // 1 = T2 ... 7 = CN
  yearlyNthMonth: number; // 1 - 12
  endType: RecurrenceEndType;
  endDate: Date | null;
  isCustom?: boolean;
  excludedDates?: string[]; // Danh sách 'YYYY-MM-DD' các lần diễn ra đã bị xóa riêng
  cancelledDates?: string[]; // Danh sách 'YYYY-MM-DD' các lần diễn ra đã bị hủy riêng
  exceptions?: Record<string, OccurrenceException>; // key is originalDate 'YYYY-MM-DD'
  stages?: RecurrenceStage[];
}

export const WEEKDAY_INFO: Record<number, { full: string; short: string }> = {
  1: { full: 'Thứ Hai', short: 'T2' },
  2: { full: 'Thứ Ba', short: 'T3' },
  3: { full: 'Thứ Tư', short: 'T4' },
  4: { full: 'Thứ Năm', short: 'T5' },
  5: { full: 'Thứ Sáu', short: 'T6' },
  6: { full: 'Thứ Bảy', short: 'T7' },
  7: { full: 'Chủ Nhật', short: 'CN' },
};

export const NTH_ORDER_INFO: Record<NthWeekdayOrder, string> = {
  first: 'đầu tiên',
  second: 'thứ hai',
  third: 'thứ ba',
  fourth: 'thứ tư',
  last: 'cuối cùng',
};

export const pad2 = (n: number) => String(n).padStart(2, '0');

export const formatDateKey = (d: Date): string => {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

export const toVnDateKey = (d: Date): string => {
  const vn = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return `${vn.getUTCFullYear()}-${pad2(vn.getUTCMonth() + 1)}-${pad2(vn.getUTCDate())}`;
};

export const parseDateKey = (key: string): Date => {
  const parts = key.split('-').map(Number);
  const y = parts[0] ?? 1970;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return new Date(y, m - 1, d);
};

export const getWeekdayNumber = (d: Date): number => {
  const day = d.getDay();
  return day === 0 ? 7 : day;
};

export const getDefaultWeeklyDays = (start: Date, _end?: Date): number[] => {
  return [getWeekdayNumber(start)];
};

export const getNthOrderFromDate = (d: Date): NthWeekdayOrder => {
  const nextWeek = new Date(d);
  nextWeek.setDate(d.getDate() + 7);
  if (nextWeek.getMonth() !== d.getMonth() || nextWeek.getFullYear() !== d.getFullYear()) {
    return 'last';
  }

  const day = d.getDate();
  if (day <= 7) return 'first';
  if (day <= 14) return 'second';
  if (day <= 21) return 'third';
  return 'fourth';
};

export const formatRecurrenceSummary = (
  config: RecurrenceConfig,
  includeEndDate = false,
): string => {
  if (config.frequency === 'none') {
    return 'Không lặp lại';
  }

  // Nếu không phải tùy chỉnh (preset cơ bản: Hằng ngày, Hằng tuần, Hằng tháng, Hằng năm):
  if (!config.isCustom && (config.interval || 1) === 1) {
    let base = '';
    if (config.frequency === 'daily') base = 'Hằng ngày';
    else if (config.frequency === 'weekly') {
      const days = Array.isArray(config.weeklyDays) ? [...config.weeklyDays] : [];
      const daysStr = days
        .sort((a, b) => a - b)
        .map((d) => WEEKDAY_INFO[d]?.short || `T${d}`)
        .join(', ');
      base = daysStr ? `Hằng tuần vào ${daysStr}` : 'Hằng tuần';
    }
    else if (config.frequency === 'monthly') base = 'Hằng tháng';
    else if (config.frequency === 'yearly') base = 'Hằng năm';

    if (includeEndDate && config.endType === 'on_date' && config.endDate) {
      const end = new Date(config.endDate);
      return `${base} đến ${formatDateOnly(end)}`;
    }
    return base;
  }

  let text = '';
  const { interval } = config;

  if (config.frequency === 'daily') {
    text = interval === 1 ? 'Hằng ngày' : `Mỗi ${interval} ngày`;
  } else if (config.frequency === 'weekly') {
    const days = Array.isArray(config.weeklyDays) ? [...config.weeklyDays] : [];
    const daysStr = days
      .sort((a, b) => a - b)
      .map((d) => WEEKDAY_INFO[d]?.short || `T${d}`)
      .join(', ');
    if (interval === 1) {
      text = daysStr ? `Hằng tuần vào ${daysStr}` : 'Hằng tuần';
    } else {
      text = daysStr ? `Mỗi ${interval} tuần vào ${daysStr}` : `Mỗi ${interval} tuần`;
    }
  } else if (config.frequency === 'monthly') {
    if (config.monthlyType === 'day_of_month') {
      text = interval === 1
        ? `Hằng tháng vào ngày ${config.monthlyDay}`
        : `Mỗi ${interval} tháng vào ngày ${config.monthlyDay}`;
    } else {
      const orderName = NTH_ORDER_INFO[config.monthlyNthOrder] || '';
      const dayName = WEEKDAY_INFO[config.monthlyNthWeekday]?.full || '';
      text = interval === 1
        ? `Hằng tháng vào ${dayName} ${orderName}`
        : `Mỗi ${interval} tháng vào ${dayName} ${orderName}`;
    }
  } else if (config.frequency === 'yearly') {
    if (config.yearlyType === 'specific_date') {
      text = interval === 1
        ? `Hằng năm vào ngày ${config.yearlyDay}/${config.yearlyMonth}`
        : `Mỗi ${interval} năm vào ngày ${config.yearlyDay}/${config.yearlyMonth}`;
    } else {
      const orderName = NTH_ORDER_INFO[config.yearlyNthOrder] || '';
      const dayName = WEEKDAY_INFO[config.yearlyNthWeekday]?.full || '';
      text = interval === 1
        ? `Hằng năm vào ${dayName} ${orderName} của Tháng ${config.yearlyNthMonth}`
        : `Mỗi ${interval} năm vào ${dayName} ${orderName} của Tháng ${config.yearlyNthMonth}`;
    }
  }

  if (includeEndDate && config.endType === 'on_date' && config.endDate) {
    const end = new Date(config.endDate);
    text += ` đến ${formatDateOnly(end)}`;
  }

  return text;
};

export const createDefaultRecurrenceConfig = (
  baseDate: Date,
  endDate?: Date,
): RecurrenceConfig => {
  const dayNum = baseDate.getDate();
  const monthNum = baseDate.getMonth() + 1;
  const weekday = getWeekdayNumber(baseDate);
  const nthOrder = getNthOrderFromDate(baseDate);

  const initialWeeklyDays = endDate
    ? getDefaultWeeklyDays(baseDate, endDate)
    : [weekday];

  return {
    frequency: 'none',
    interval: 1,
    weeklyDays: initialWeeklyDays,
    monthlyType: 'day_of_month',
    monthlyDay: dayNum,
    monthlyNthOrder: nthOrder,
    monthlyNthWeekday: weekday,
    yearlyType: 'specific_date',
    yearlyDay: dayNum,
    yearlyMonth: monthNum,
    yearlyNthOrder: nthOrder,
    yearlyNthWeekday: weekday,
    yearlyNthMonth: monthNum,
    endType: 'never',
    endDate: null,
    excludedDates: [],
    cancelledDates: [],
    exceptions: {},
    stages: [],
  };
};

export const formatDateOnly = (d: Date) => {
  const day = pad2(d.getDate());
  const month = pad2(d.getMonth() + 1);
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const LEAKED_RECURRENCE_KEYS = [
  '"monthlyType":', '"frequency":', '"interval":', '"weeklyDays":', '"endType":',
  '"yearlyType":', '"yearlyMonth":', '"yearlyDay":', '"monthlyDay":', '"monthlyNthOrder":',
  '"monthlyNthWeekday":', '"yearlyNthOrder":', '"yearlyNthWeekday":', '"yearlyNthMonth":',
  '"endDate":', '"isCustom":', '"excludedDates":', '"cancelledDates":', '"exceptions":', '"stages":',
];

function stripLeakedRecurrenceJson(input: string): string {
  let result = input;
  for (const token of LEAKED_RECURRENCE_KEYS) {
    let idx = result.indexOf(token);
    while (idx !== -1) {
      let start = idx;
      while (start > 0 && (result[start - 1] === ' ' || result[start - 1] === '\t' || result[start - 1] === '\n')) {
        start--;
      }
      if (start > 0 && result[start - 1] === ',') start--;
      const closeIdx = result.indexOf('}]', idx);
      result = closeIdx !== -1 ? result.slice(0, start) + result.slice(closeIdx + 2) : result.slice(0, start);
      idx = result.indexOf(token);
    }
  }
  return result;
}

export const serializeRecurrence = (config: RecurrenceConfig, baseDesc?: string): string => {
  const withoutTags = (baseDesc || '')
    .replace(/\[RECURRENCE:(\{[\s\S]*?\}|[^\]]*?)\]/g, '')
    .replace(/\[Lặp lại:[^\]]*?\]/g, '')
    .replace(/\[RECURRENCE:[\s\S]*?\]/g, '');
  const clean = stripLeakedRecurrenceJson(withoutTags).trim();
  const normalizedClean = clean.toLowerCase() === 'body' || clean === 'null' ? '' : clean;

  const hasStages = Boolean(config?.stages && config.stages.length > 0);
  if (!config || (config.frequency === 'none' && !hasStages)) {
    return normalizedClean;
  }

  const repeatSummary = formatRecurrenceSummary(config);
  const serialized = JSON.stringify({
    frequency: config.frequency,
    interval: config.interval,
    weeklyDays: config.weeklyDays,
    monthlyType: config.monthlyType,
    monthlyDay: config.monthlyDay,
    monthlyNthOrder: config.monthlyNthOrder,
    monthlyNthWeekday: config.monthlyNthWeekday,
    yearlyType: config.yearlyType,
    yearlyMonth: config.yearlyMonth,
    yearlyDay: config.yearlyDay,
    yearlyNthOrder: config.yearlyNthOrder,
    yearlyNthWeekday: config.yearlyNthWeekday,
    yearlyNthMonth: config.yearlyNthMonth,
    endType: config.endType,
    endDate: config.endDate ? (config.endDate instanceof Date ? config.endDate.toISOString() : config.endDate) : null,
    isCustom: Boolean(config.isCustom),
    excludedDates: config.excludedDates || [],
    cancelledDates: config.cancelledDates || [],
    exceptions: config.exceptions || {},
    stages: config.stages || [],
  });
  const recurrenceTag = `[RECURRENCE:${serialized}]`;
  const userRepeatText = `[Lặp lại: ${repeatSummary}]`;
  return normalizedClean ? `${normalizedClean}\n${userRepeatText}\n${recurrenceTag}` : `${userRepeatText}\n${recurrenceTag}`;
};

export const parseEventRecurrence = (desc?: string | null): {
  cleanDesc: string;
  recurrenceConfig: RecurrenceConfig | null;
} => {
  if (!desc) {
    return { cleanDesc: '', recurrenceConfig: null };
  }

  let cleanDesc = desc
    .replace(/\[RECURRENCE:[\s\S]*$/g, '')
    .replace(/\[Lặp lại:[^\]]*?\]/g, '')
    .trim();

  if (cleanDesc.toLowerCase() === 'body' || cleanDesc === 'null') {
    cleanDesc = '';
  }

  let recurrenceConfig: RecurrenceConfig | null = null;
  const tagStart = desc.lastIndexOf('[RECURRENCE:');
  const tagEnd = desc.lastIndexOf(']');
  if (tagStart !== -1 && tagEnd > tagStart) {
    try {
      const jsonStart = tagStart + '[RECURRENCE:'.length;
      const rawJson = desc.substring(jsonStart, tagEnd).trim();
      const raw = JSON.parse(rawJson);
      recurrenceConfig = {
        frequency: raw.frequency || 'none',
        interval: Number(raw.interval) || 1,
        weeklyDays: Array.isArray(raw.weeklyDays) ? raw.weeklyDays : [],
        monthlyType: raw.monthlyType || 'day_of_month',
        monthlyDay: Number(raw.monthlyDay) || 1,
        monthlyNthOrder: raw.monthlyNthOrder || 'first',
        monthlyNthWeekday: Number(raw.monthlyNthWeekday) || 1,
        yearlyType: raw.yearlyType || 'specific_date',
        yearlyDay: Number(raw.yearlyDay) || 1,
        yearlyMonth: Number(raw.yearlyMonth) || 1,
        yearlyNthOrder: raw.yearlyNthOrder || 'first',
        yearlyNthWeekday: Number(raw.yearlyNthWeekday) || 1,
        yearlyNthMonth: Number(raw.yearlyNthMonth) || 1,
        endType: raw.endType || 'never',
        endDate: raw.endDate ? new Date(raw.endDate) : null,
        isCustom: Boolean(raw.isCustom),
        excludedDates: Array.isArray(raw.excludedDates) ? raw.excludedDates : [],
        cancelledDates: Array.isArray(raw.cancelledDates) ? raw.cancelledDates : [],
        exceptions: raw.exceptions && typeof raw.exceptions === 'object' ? raw.exceptions : {},
        stages: Array.isArray(raw.stages) ? raw.stages : [],
      };
    } catch {
      // Fallback
    }
  }

  // Fallback: parse from [Lặp lại: ...] tag if [RECURRENCE:...] is not present
  if (!recurrenceConfig) {
    const repeatTagMatch = desc.match(/\[Lặp lại:([^\]]+)\]/);
    if (repeatTagMatch) {
      const txt = (repeatTagMatch[1] ?? '').trim();
      let freq: RecurrenceFrequency = 'none';
      if (txt.includes('Hằng ngày')) freq = 'daily';
      else if (txt.includes('Hằng tuần')) freq = 'weekly';
      else if (txt.includes('Hằng tháng')) freq = 'monthly';
      else if (txt.includes('Hằng năm')) freq = 'yearly';

      if (freq !== 'none') {
        recurrenceConfig = {
          frequency: freq,
          interval: 1,
          weeklyDays: [],
          monthlyType: 'day_of_month',
          monthlyDay: 1,
          monthlyNthOrder: 'first',
          monthlyNthWeekday: 1,
          yearlyType: 'specific_date',
          yearlyDay: 1,
          yearlyMonth: 1,
          yearlyNthOrder: 'first',
          yearlyNthWeekday: 1,
          yearlyNthMonth: 1,
          endType: 'never',
          endDate: null,
          isCustom: false,
          excludedDates: [],
          cancelledDates: [],
          exceptions: {},
          stages: [],
        };
      }
    }
  }

  return { cleanDesc, recurrenceConfig };
};

export function getMatchingStagesForDate(
  stages: RecurrenceStage[] | undefined,
  targetDate: Date,
): RecurrenceStage[] {
  if (!stages || stages.length === 0) return [];
  const targetDateKey = formatDateKey(targetDate);
  const matching: RecurrenceStage[] = [];

  for (const s of stages) {
    if (s && s.startDate <= targetDateKey && (!s.endDate || s.endDate >= targetDateKey)) {
      const stageBaseDate = parseDateKey(s.startDate);
      if (doesRuleMatchDate(s, stageBaseDate, targetDate)) {
        matching.push(s);
      }
    }
  }

  // Priority: earlier created layer first ("ví dụ mà 2 cái trùng nhau thì ưu tiên cái lớp đc tạo ra trước")
  matching.sort((a, b) => {
    const tA = a.createdAt || 0;
    const tB = b.createdAt || 0;
    return tA - tB;
  });

  return matching;
}

export function getActiveStageForDate(
  stages: RecurrenceStage[] | undefined,
  dateKey: string,
  targetDate?: Date,
): RecurrenceStage | null {
  if (!stages || stages.length === 0) return null;
  const d = targetDate || parseDateKey(dateKey);
  const matching = getMatchingStagesForDate(stages, d);
  if (matching.length > 0 && matching[0]) {
    return matching[0];
  }
  for (let i = stages.length - 1; i >= 0; i--) {
    const s = stages[i];
    if (s && s.startDate <= dateKey && (!s.endDate || s.endDate >= dateKey)) {
      return s;
    }
  }
  return null;
}

export function isRecurrenceRuleChanged(
  currentRule: {
    frequency: RecurrenceFrequency;
    interval?: number;
    weeklyDays?: number[];
    monthlyType?: MonthlyType;
    monthlyDay?: number;
    monthlyNthOrder?: NthWeekdayOrder;
    monthlyNthWeekday?: number;
    yearlyType?: YearlyType;
    yearlyDay?: number;
    yearlyMonth?: number;
    yearlyNthOrder?: NthWeekdayOrder;
    yearlyNthWeekday?: number;
    yearlyNthMonth?: number;
    endType?: RecurrenceEndType;
    endDate?: Date | string | null;
  } | null | undefined,
  newRule: {
    frequency: RecurrenceFrequency;
    interval?: number;
    weeklyDays?: number[];
    monthlyType?: MonthlyType;
    monthlyDay?: number;
    monthlyNthOrder?: NthWeekdayOrder;
    monthlyNthWeekday?: number;
    yearlyType?: YearlyType;
    yearlyDay?: number;
    yearlyMonth?: number;
    yearlyNthOrder?: NthWeekdayOrder;
    yearlyNthWeekday?: number;
    yearlyNthMonth?: number;
    endType?: RecurrenceEndType;
    endDate?: Date | string | null;
  } | null | undefined,
): boolean {
  if (!currentRule || !newRule) return true;
  if (currentRule.frequency !== newRule.frequency) return true;
  if ((currentRule.interval || 1) !== (newRule.interval || 1)) return true;

  if (newRule.frequency === 'weekly') {
    const curDays = [...(currentRule.weeklyDays || [])].sort((a, b) => a - b).join(',');
    const newDays = [...(newRule.weeklyDays || [])].sort((a, b) => a - b).join(',');
    if (curDays !== newDays) return true;
  }

  if (newRule.frequency === 'monthly') {
    const curType = currentRule.monthlyType || 'day_of_month';
    const newType = newRule.monthlyType || 'day_of_month';
    if (curType !== newType) return true;
    if (newType === 'day_of_month') {
      if ((currentRule.monthlyDay || 1) !== (newRule.monthlyDay || 1)) return true;
    } else {
      if (currentRule.monthlyNthOrder !== newRule.monthlyNthOrder) return true;
      if (currentRule.monthlyNthWeekday !== newRule.monthlyNthWeekday) return true;
    }
  }

  if (newRule.frequency === 'yearly') {
    const curType = currentRule.yearlyType || 'specific_date';
    const newType = newRule.yearlyType || 'specific_date';
    if (curType !== newType) return true;
    if (newType === 'specific_date') {
      if ((currentRule.yearlyDay || 1) !== (newRule.yearlyDay || 1)) return true;
      if ((currentRule.yearlyMonth || 1) !== (newRule.yearlyMonth || 1)) return true;
    } else {
      if (currentRule.yearlyNthOrder !== newRule.yearlyNthOrder) return true;
      if (currentRule.yearlyNthWeekday !== newRule.yearlyNthWeekday) return true;
      if (currentRule.yearlyNthMonth !== newRule.yearlyNthMonth) return true;
    }
  }

  if (currentRule.endType && newRule.endType) {
    if (currentRule.endType !== newRule.endType) return true;
    if (newRule.endType === 'on_date') {
      const curEnd = currentRule.endDate ? formatDateKey(new Date(currentRule.endDate)) : '';
      const newEnd = newRule.endDate ? formatDateKey(new Date(newRule.endDate)) : '';
      if (curEnd !== newEnd) return true;
    }
  } else if (newRule.endType === 'on_date' && !currentRule.endDate) {
    return true;
  }

  return false;
}

/**
 * Builds new stages and exceptions when updating with scope "This and following events" (Future).
 * Invariant: Preserves 100% of past stages before splitDate, while wiping/replacing any future stages
 * from splitDate forward with the new stage. Strictly maintains a single Master Event in database.
 */
export function buildThisAndFollowingEventStages(params: {
  splitDate: Date;
  rawMasterStartTime: string;
  rawMasterEndTime?: string | null;
  parentRecurrenceConfig: RecurrenceConfig | null;
  parentCleanDesc: string;
  currentEventTitle?: string;
  currentLocation?: string;
  newRecurrenceConfig: RecurrenceConfig;
  newTitle: string;
  newStartTime: Date;
  newEndTime: Date | null;
  newLocation?: string;
  newDescription?: string;
  isRuleChanged?: boolean;
}): {
  nextStages: RecurrenceStage[];
  nextExceptions: Record<string, OccurrenceException>;
} {
  const {
    splitDate,
    rawMasterStartTime,
    rawMasterEndTime,
    parentRecurrenceConfig,
    parentCleanDesc,
    currentEventTitle,
    currentLocation,
    newRecurrenceConfig,
    newTitle,
    newStartTime,
    newEndTime,
    newLocation,
    newDescription,
    isRuleChanged: explicitRuleChanged,
  } = params;

  const evOriginalStart = new Date(rawMasterStartTime);
  const evOriginalStartKey = formatDateKey(evOriginalStart);
  const splitDateKey = formatDateKey(splitDate);

  const existingStages: RecurrenceStage[] = [...(parentRecurrenceConfig?.stages || [])];
  const nextStages: RecurrenceStage[] = [];

  const dayBefore = new Date(splitDate);
  dayBefore.setDate(dayBefore.getDate() - 1);
  const dayBeforeKey = formatDateKey(dayBefore);

  // Determine active stage or rule at splitDateKey
  const activeStageAtSplit = existingStages.length > 0
    ? getActiveStageForDate(existingStages, splitDateKey, splitDate)
    : parentRecurrenceConfig;

  const ruleChanged = explicitRuleChanged !== undefined
    ? explicitRuleChanged
    : (activeStageAtSplit
        ? isRecurrenceRuleChanged(activeStageAtSplit, newRecurrenceConfig)
        : true);

  if (!ruleChanged) {
    // Case A: Recurrence rule was UNCHANGED (user only edited title/location/time/details)
    // Invariant: Preserve ALL timeline stages and recurrence frequencies!
    // Update title/location/details for all stages from splitDateKey forward.
    if (existingStages.length === 0) {
      if (splitDateKey <= evOriginalStartKey) {
        // Metadata changed for the entire event from the beginning
        // Keep stages empty; master event fields handle the update
      } else {
        // Metadata changed from a future occurrence
        const initialStage: RecurrenceStage = {
          id: `stage_base_${Date.now()}`,
          createdAt: 1,
          startDate: evOriginalStartKey,
          endDate: dayBeforeKey,
          frequency: parentRecurrenceConfig?.frequency || 'weekly',
          interval: parentRecurrenceConfig?.interval || 1,
          weeklyDays: parentRecurrenceConfig?.weeklyDays && parentRecurrenceConfig.weeklyDays.length > 0
            ? parentRecurrenceConfig.weeklyDays
            : [getWeekdayNumber(evOriginalStart)],
          monthlyType: parentRecurrenceConfig?.monthlyType || 'day_of_month',
          monthlyDay: parentRecurrenceConfig?.monthlyDay || evOriginalStart.getDate(),
          monthlyNthOrder: parentRecurrenceConfig?.monthlyNthOrder || getNthOrderFromDate(evOriginalStart),
          monthlyNthWeekday: parentRecurrenceConfig?.monthlyNthWeekday || getWeekdayNumber(evOriginalStart),
          yearlyType: parentRecurrenceConfig?.yearlyType || 'specific_date',
          yearlyDay: parentRecurrenceConfig?.yearlyDay || evOriginalStart.getDate(),
          yearlyMonth: parentRecurrenceConfig?.yearlyMonth || evOriginalStart.getMonth() + 1,
          yearlyNthOrder: parentRecurrenceConfig?.yearlyNthOrder || getNthOrderFromDate(evOriginalStart),
          yearlyNthWeekday: parentRecurrenceConfig?.yearlyNthWeekday || getWeekdayNumber(evOriginalStart),
          yearlyNthMonth: parentRecurrenceConfig?.yearlyNthMonth || evOriginalStart.getMonth() + 1,
          isCustom: parentRecurrenceConfig?.isCustom ?? false,
          eventTitle: currentEventTitle,
          startTime: rawMasterStartTime,
          endTime: rawMasterEndTime || null,
          location: currentLocation || undefined,
          description: parentCleanDesc,
        };
        nextStages.push(initialStage);

        const newMetadataStage: RecurrenceStage = {
          id: `stage_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          createdAt: Date.now(),
          startDate: splitDateKey,
          endDate: parentRecurrenceConfig?.endDate ? formatDateKey(new Date(parentRecurrenceConfig.endDate)) : null,
          frequency: parentRecurrenceConfig?.frequency || 'weekly',
          interval: parentRecurrenceConfig?.interval || 1,
          weeklyDays: parentRecurrenceConfig?.weeklyDays && parentRecurrenceConfig.weeklyDays.length > 0
            ? parentRecurrenceConfig.weeklyDays
            : [getWeekdayNumber(splitDate)],
          monthlyType: parentRecurrenceConfig?.monthlyType || 'day_of_month',
          monthlyDay: parentRecurrenceConfig?.monthlyDay || splitDate.getDate(),
          monthlyNthOrder: parentRecurrenceConfig?.monthlyNthOrder || getNthOrderFromDate(splitDate),
          monthlyNthWeekday: parentRecurrenceConfig?.monthlyNthWeekday || getWeekdayNumber(splitDate),
          yearlyType: parentRecurrenceConfig?.yearlyType || 'specific_date',
          yearlyDay: parentRecurrenceConfig?.yearlyDay || splitDate.getDate(),
          yearlyMonth: parentRecurrenceConfig?.yearlyMonth || splitDate.getMonth() + 1,
          yearlyNthOrder: parentRecurrenceConfig?.yearlyNthOrder || getNthOrderFromDate(splitDate),
          yearlyNthWeekday: parentRecurrenceConfig?.yearlyNthWeekday || getWeekdayNumber(splitDate),
          yearlyNthMonth: parentRecurrenceConfig?.yearlyNthMonth || splitDate.getMonth() + 1,
          isCustom: parentRecurrenceConfig?.isCustom ?? false,
          eventTitle: newTitle.trim(),
          startTime: newStartTime.toISOString(),
          endTime: newEndTime ? newEndTime.toISOString() : null,
          location: newLocation?.trim() || undefined,
          description: newDescription?.trim() || undefined,
        };
        nextStages.push(newMetadataStage);
      }
    } else {
      for (const s of existingStages) {
        if (s.endDate && s.endDate < splitDateKey) {
          // Stage is entirely in past before splitDateKey -> preserve as is
          nextStages.push(s);
        } else if (s.startDate >= splitDateKey) {
          // Stage starts at or after splitDateKey -> update its title & metadata
          nextStages.push({
            ...s,
            eventTitle: newTitle.trim(),
            location: newLocation?.trim() || undefined,
            description: newDescription?.trim() || undefined,
          });
        } else {
          // Stage spans across splitDateKey -> split into:
          // [s.startDate..dayBeforeKey] with old metadata, and [splitDateKey..s.endDate] with new metadata
          nextStages.push({
            ...s,
            endDate: dayBeforeKey,
          });
          nextStages.push({
            ...s,
            id: `stage_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            createdAt: Date.now(),
            startDate: splitDateKey,
            endDate: s.endDate,
            eventTitle: newTitle.trim(),
            location: newLocation?.trim() || undefined,
            description: newDescription?.trim() || undefined,
          });
        }
      }
    }
  } else {
    // Case B: Recurrence rule WAS changed (or no stages existed)
    // Sequential Timeline Truncation:
    // Past before splitDateKey is 100% preserved.
    // Future from splitDateKey forward is wiped out and replaced by newStage.
    if (existingStages.length === 0) {
      if (splitDateKey > evOriginalStartKey) {
        const initialStage: RecurrenceStage = {
          id: `stage_base_${Date.now()}`,
          createdAt: 1,
          startDate: evOriginalStartKey,
          endDate: dayBeforeKey,
          frequency: parentRecurrenceConfig?.frequency || 'weekly',
          interval: parentRecurrenceConfig?.interval || 1,
          weeklyDays: parentRecurrenceConfig?.weeklyDays && parentRecurrenceConfig.weeklyDays.length > 0
            ? parentRecurrenceConfig.weeklyDays
            : [getWeekdayNumber(evOriginalStart)],
          monthlyType: parentRecurrenceConfig?.monthlyType || 'day_of_month',
          monthlyDay: parentRecurrenceConfig?.monthlyDay || evOriginalStart.getDate(),
          monthlyNthOrder: parentRecurrenceConfig?.monthlyNthOrder || getNthOrderFromDate(evOriginalStart),
          monthlyNthWeekday: parentRecurrenceConfig?.monthlyNthWeekday || getWeekdayNumber(evOriginalStart),
          yearlyType: parentRecurrenceConfig?.yearlyType || 'specific_date',
          yearlyDay: parentRecurrenceConfig?.yearlyDay || evOriginalStart.getDate(),
          yearlyMonth: parentRecurrenceConfig?.yearlyMonth || evOriginalStart.getMonth() + 1,
          yearlyNthOrder: parentRecurrenceConfig?.yearlyNthOrder || getNthOrderFromDate(evOriginalStart),
          yearlyNthWeekday: parentRecurrenceConfig?.yearlyNthWeekday || getWeekdayNumber(evOriginalStart),
          yearlyNthMonth: parentRecurrenceConfig?.yearlyNthMonth || evOriginalStart.getMonth() + 1,
          isCustom: parentRecurrenceConfig?.isCustom ?? false,
          eventTitle: currentEventTitle,
          startTime: rawMasterStartTime,
          endTime: rawMasterEndTime || null,
          location: currentLocation || undefined,
          description: parentCleanDesc,
        };
        nextStages.push(initialStage);
      }
    } else {
      for (const s of existingStages) {
        // 1. Quá khứ: Chỉ giữ lại các stage bắt đầu TRƯỚC splitDateKey (Bảo toàn lịch sử quá khứ)
        if (s.startDate < splitDateKey) {
          if (!s.endDate || s.endDate >= splitDateKey) {
            nextStages.push({
              ...s,
              endDate: dayBeforeKey,
            });
          } else {
            nextStages.push(s);
          }
        }
        // 2. Tương lai: Bất kỳ stage nào có s.startDate >= splitDateKey sẽ BỊ XÓA BỎ / THAY THẾ bằng quy tắc mới
      }
    }

    // Thêm giai đoạn mới bắt đầu từ splitDate
    const newStage: RecurrenceStage = {
      id: `stage_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: Date.now(),
      startDate: splitDateKey,
      endDate: newRecurrenceConfig.endType === 'on_date' && newRecurrenceConfig.endDate
        ? formatDateKey(new Date(newRecurrenceConfig.endDate))
        : null,
      frequency: newRecurrenceConfig.frequency,
      interval: newRecurrenceConfig.interval,
      weeklyDays: newRecurrenceConfig.weeklyDays,
      monthlyType: newRecurrenceConfig.monthlyType,
      monthlyDay: newRecurrenceConfig.monthlyDay,
      monthlyNthOrder: newRecurrenceConfig.monthlyNthOrder,
      monthlyNthWeekday: newRecurrenceConfig.monthlyNthWeekday,
      yearlyType: newRecurrenceConfig.yearlyType,
      yearlyDay: newRecurrenceConfig.yearlyDay,
      yearlyMonth: newRecurrenceConfig.yearlyMonth,
      yearlyNthOrder: newRecurrenceConfig.yearlyNthOrder,
      yearlyNthWeekday: newRecurrenceConfig.yearlyNthWeekday,
      yearlyNthMonth: newRecurrenceConfig.yearlyNthMonth,
      isCustom: newRecurrenceConfig.isCustom,
      eventTitle: newTitle.trim(),
      startTime: newStartTime.toISOString(),
      endTime: newEndTime ? newEndTime.toISOString() : null,
      location: newLocation?.trim() || undefined,
      description: newDescription?.trim() || undefined,
    };
    nextStages.push(newStage);
  }

  // Xử lý các exception hiện tại:
  // 1. Dọn dẹp exception tương lai không còn thuộc bất kỳ quy tắc nào trong nextStages
  // 2. Cập nhật tên mới cho exception tương lai nếu có đổi tên
  const currentExceptions = { ...(parentRecurrenceConfig?.exceptions || {}) };
  const hasTitleChange = currentEventTitle && newTitle.trim() !== currentEventTitle.trim();

  for (const [k, ex] of Object.entries(currentExceptions)) {
    if (ex.originalDate >= splitDateKey) {
      if (ruleChanged) {
        // Nếu exception thuộc đúng mốc splitDateKey, stage mới đã tiếp quản mốc này với thời gian và quy tắc mới
        if (ex.originalDate === splitDateKey) {
          delete currentExceptions[k];
          continue;
        }
        const origDateObj = parseDateKey(ex.originalDate);
        const isValid = getMatchingStagesForDate(nextStages, origDateObj).length > 0;
        if (!isValid) {
          delete currentExceptions[k];
        } else if (hasTitleChange) {
          currentExceptions[k] = {
            ...ex,
            eventTitle: newTitle.trim(),
          };
        }
      } else {
        if (hasTitleChange) {
          currentExceptions[k] = {
            ...ex,
            eventTitle: newTitle.trim(),
          };
        }
      }
    }
  }

  return {
    nextStages,
    nextExceptions: currentExceptions,
  };
}

export function isOriginalOccurrenceValid(
  ev: CalendarEventEntity,
  origDate: Date,
  recurrenceConfig: RecurrenceConfig,
): boolean {
  if (recurrenceConfig.stages && recurrenceConfig.stages.length > 0) {
    const matching = getMatchingStagesForDate(recurrenceConfig.stages, origDate);
    return matching.length > 0;
  }
  const masterStartIso = (ev as any).masterStartTime || ev.startTime;
  const evStart = new Date(masterStartIso);
  return doesRuleMatchDate(recurrenceConfig, evStart, origDate);
}

export function doesRuleMatchDate(
  rule: {
    frequency: RecurrenceFrequency;
    interval: number;
    weeklyDays?: number[];
    monthlyType?: MonthlyType;
    monthlyDay?: number;
    monthlyNthOrder?: NthWeekdayOrder;
    monthlyNthWeekday?: number;
    yearlyType?: YearlyType;
    yearlyDay?: number;
    yearlyMonth?: number;
    yearlyNthOrder?: NthWeekdayOrder;
    yearlyNthWeekday?: number;
    yearlyNthMonth?: number;
    isCustom?: boolean;
  },
  baseStartDate: Date,
  targetDate: Date,
): boolean {
  const targetY = targetDate.getFullYear();
  const targetM = targetDate.getMonth();
  const targetD = targetDate.getDate();

  const dayStartTime = new Date(targetY, targetM, targetD, 0, 0, 0, 0).getTime();
  const dayEndTime = new Date(targetY, targetM, targetD, 23, 59, 59, 999).getTime();

  const baseStartDayTime = new Date(
    baseStartDate.getFullYear(),
    baseStartDate.getMonth(),
    baseStartDate.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();

  if (dayEndTime < baseStartDayTime) {
    return false;
  }

  const { frequency, interval } = rule;
  const safeInterval = Math.max(1, interval || 1);

  if (frequency === 'daily') {
    const diffDays = Math.round((dayStartTime - baseStartDayTime) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays % safeInterval === 0;
  }

  if (frequency === 'weekly') {
    if (dayStartTime < baseStartDayTime) {
      return false;
    }

    const targetWeekday = targetDate.getDay() === 0 ? 7 : targetDate.getDay();
    const baseWk = baseStartDate.getDay() === 0 ? 7 : baseStartDate.getDay();
    const allowedDays = rule.weeklyDays && rule.weeklyDays.length > 0 ? rule.weeklyDays : [baseWk];

    if (!allowedDays.includes(targetWeekday)) {
      return false;
    }

    if (safeInterval === 1) {
      return true;
    }

    const startWkMonday = new Date(baseStartDate);
    const startWkDay = startWkMonday.getDay() === 0 ? 7 : startWkMonday.getDay();
    startWkMonday.setDate(startWkMonday.getDate() - (startWkDay - 1));
    startWkMonday.setHours(0, 0, 0, 0);

    const targetWkMonday = new Date(targetDate);
    targetWkMonday.setDate(targetWkMonday.getDate() - (targetWeekday - 1));
    targetWkMonday.setHours(0, 0, 0, 0);

    const diffWeeks = Math.round(
      (targetWkMonday.getTime() - startWkMonday.getTime()) / (1000 * 60 * 60 * 24 * 7),
    );
    return diffWeeks >= 0 && diffWeeks % safeInterval === 0;
  }

  if (frequency === 'monthly') {
    const diffMonths = (targetY - baseStartDate.getFullYear()) * 12 + (targetM - baseStartDate.getMonth());
    if (diffMonths < 0 || diffMonths % safeInterval !== 0) {
      return false;
    }

    if (rule.monthlyType === 'day_of_month') {
      const neededDay = rule.monthlyDay || baseStartDate.getDate();
      const daysInTargetMonth = new Date(targetY, targetM + 1, 0).getDate();
      const effectiveDay = Math.min(neededDay, daysInTargetMonth);
      return targetD === effectiveDay;
    }

    const neededWk = rule.monthlyNthWeekday || (baseStartDate.getDay() === 0 ? 7 : baseStartDate.getDay());
    const curWk = targetDate.getDay() === 0 ? 7 : targetDate.getDay();
    if (curWk !== neededWk) return false;

    const neededOrder = rule.monthlyNthOrder || getNthOrderFromDate(baseStartDate);
    return getNthOrderFromDate(targetDate) === neededOrder;
  }

  if (frequency === 'yearly') {
    const diffYears = targetY - baseStartDate.getFullYear();
    if (diffYears < 0 || diffYears % safeInterval !== 0) {
      return false;
    }

    if (rule.yearlyType === 'specific_date') {
      const neededMonth = (rule.yearlyMonth || baseStartDate.getMonth() + 1) - 1;
      const neededDay = rule.yearlyDay || baseStartDate.getDate();
      return targetM === neededMonth && targetD === neededDay;
    }

    const neededMonth = (rule.yearlyNthMonth || baseStartDate.getMonth() + 1) - 1;
    if (targetM !== neededMonth) return false;

    const neededWk = rule.yearlyNthWeekday || (baseStartDate.getDay() === 0 ? 7 : baseStartDate.getDay());
    const curWk = targetDate.getDay() === 0 ? 7 : targetDate.getDay();
    if (curWk !== neededWk) return false;

    const neededOrder = rule.yearlyNthOrder || getNthOrderFromDate(baseStartDate);
    return getNthOrderFromDate(targetDate) === neededOrder;
  }

  return false;
}

export const doesRecurrenceStartOnDate = (
  ev: CalendarEventEntity,
  targetDate: Date,
  recurrenceConfig: RecurrenceConfig,
): boolean => {
  const targetDateKey = formatDateKey(targetDate);

  // 1. Permanently excluded occurrences do not occur
  if (recurrenceConfig.excludedDates && recurrenceConfig.excludedDates.includes(targetDateKey)) {
    return false;
  }

  // 2. Check exceptions / detached occurrences
  if (recurrenceConfig.exceptions) {
    const exList = Object.values(recurrenceConfig.exceptions);

    // Case 2A: An exception was explicitly shifted or placed on this targetDate
    const shiftedToThis = exList.find((ex) => {
      const isMatch = ex.date ? ex.date === targetDateKey : ex.originalDate === targetDateKey;
      if (!isMatch) return false;
      const origDateObj = parseDateKey(ex.originalDate);
      return isOriginalOccurrenceValid(ev, origDateObj, recurrenceConfig);
    });
    if (shiftedToThis) {
      if (shiftedToThis.isCancelled) {
        return false;
      }
      return true;
    }

    // Case 2B: An occurrence originally belonging to targetDate was shifted AWAY to another date
    const shiftedAway = exList.find((ex) => {
      if (ex.originalDate === targetDateKey && ex.date && ex.date !== targetDateKey) {
        const origDateObj = parseDateKey(ex.originalDate);
        return isOriginalOccurrenceValid(ev, origDateObj, recurrenceConfig);
      }
      return false;
    });
    if (shiftedAway) {
      return false;
    }
  }

  // 3. Recurrence Stages (support timeline phases when "This and following" was edited)
  if (recurrenceConfig.stages && recurrenceConfig.stages.length > 0) {
    const matchingStages = getMatchingStagesForDate(recurrenceConfig.stages, targetDate);
    return matchingStages.length > 0;
  }

  // 4. Standard master rule
  if (recurrenceConfig.endType === 'on_date' && recurrenceConfig.endDate) {
    const repeatEndDate = new Date(recurrenceConfig.endDate);
    const repeatEndDayTime = new Date(
      repeatEndDate.getFullYear(),
      repeatEndDate.getMonth(),
      repeatEndDate.getDate(),
      23,
      59,
      59,
      999,
    ).getTime();
    const dayStartTime = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0).getTime();
    if (dayStartTime > repeatEndDayTime) {
      return false;
    }
  }

  const evStart = new Date(ev.startTime);
  return doesRuleMatchDate(recurrenceConfig, evStart, targetDate);
};

export function getOccurrenceDurationDays(
  stage: RecurrenceStage | null | undefined,
  masterStart: Date,
  masterEnd: Date,
): number {
  if (stage && stage.startTime) {
    const sStart = new Date(stage.startTime);
    const sEnd = stage.endTime ? new Date(stage.endTime) : sStart;
    const sStartCal = new Date(sStart.getFullYear(), sStart.getMonth(), sStart.getDate()).getTime();
    const sEndCal = new Date(sEnd.getFullYear(), sEnd.getMonth(), sEnd.getDate()).getTime();
    return Math.max(0, Math.round((sEndCal - sStartCal) / (1000 * 60 * 60 * 24)));
  }
  const startCal = new Date(masterStart.getFullYear(), masterStart.getMonth(), masterStart.getDate()).getTime();
  const endCal = new Date(masterEnd.getFullYear(), masterEnd.getMonth(), masterEnd.getDate()).getTime();
  return Math.max(0, Math.round((endCal - startCal) / (1000 * 60 * 60 * 24)));
}

export function getMaxOccurrenceDurationDays(
  ev: CalendarEventEntity,
  recurrenceConfig: RecurrenceConfig | null | undefined,
): number {
  const masterStartIso = (ev as any).masterStartTime || ev.startTime;
  const masterEndIso = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;
  const evStart = new Date(masterStartIso);
  const evEnd = masterEndIso ? new Date(masterEndIso) : evStart;
  const startCal = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate()).getTime();
  const endCal = new Date(evEnd.getFullYear(), evEnd.getMonth(), evEnd.getDate()).getTime();
  let maxDays = Math.max(0, Math.round((endCal - startCal) / (1000 * 60 * 60 * 24)));

  if (recurrenceConfig?.stages) {
    for (const stage of recurrenceConfig.stages) {
      if (stage && stage.startTime) {
        const sStart = new Date(stage.startTime);
        const sEnd = stage.endTime ? new Date(stage.endTime) : sStart;
        const sStartCal = new Date(sStart.getFullYear(), sStart.getMonth(), sStart.getDate()).getTime();
        const sEndCal = new Date(sEnd.getFullYear(), sEnd.getMonth(), sEnd.getDate()).getTime();
        const sDays = Math.max(0, Math.round((sEndCal - sStartCal) / (1000 * 60 * 60 * 24)));
        if (sDays > maxDays) maxDays = sDays;
      }
    }
  }

  if (recurrenceConfig?.exceptions) {
    for (const ex of Object.values(recurrenceConfig.exceptions)) {
      if (ex && ex.startTime && ex.endTime) {
        const exStart = new Date(ex.startTime);
        const exEnd = new Date(ex.endTime);
        const exStartCal = new Date(exStart.getFullYear(), exStart.getMonth(), exStart.getDate()).getTime();
        const exEndCal = new Date(exEnd.getFullYear(), exEnd.getMonth(), exEnd.getDate()).getTime();
        const exDays = Math.max(0, Math.round((exEndCal - exStartCal) / (1000 * 60 * 60 * 24)));
        if (exDays > maxDays) maxDays = exDays;
      }
    }
  }

  return maxDays;
}

export const isEventOccurringOnDate = (
  ev: CalendarEventEntity,
  targetDate: Date,
  cachedRecurrence?: RecurrenceConfig | null,
): boolean => {
  const masterStartIso = (ev as any).masterStartTime || ev.startTime;
  const masterEndIso = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;
  const evStart = new Date(masterStartIso);
  const evEnd = masterEndIso ? new Date(masterEndIso) : evStart;

  const targetY = targetDate.getFullYear();
  const targetM = targetDate.getMonth();
  const targetD = targetDate.getDate();

  const dayStartTime = new Date(targetY, targetM, targetD, 0, 0, 0, 0).getTime();
  const dayEndTime = new Date(targetY, targetM, targetD, 23, 59, 59, 999).getTime();

  const recurrenceConfig =
    cachedRecurrence !== undefined
      ? cachedRecurrence
      : parseEventRecurrence(ev.description).recurrenceConfig;

  const hasStages = Boolean(recurrenceConfig?.stages && recurrenceConfig.stages.length > 0);

  // 1. Sự kiện đơn hoặc kéo dài nhiều ngày KHÔNG lặp lại
  if (!recurrenceConfig || (recurrenceConfig.frequency === 'none' && !hasStages)) {
    const startMs = evStart.getTime();
    const endMs = evEnd.getTime();
    return startMs <= dayEndTime && endMs >= dayStartTime;
  }

  // 2. Kiểm tra nếu có Exception (Ngoại lệ riêng cho lần diễn ra này, bao gồm cả ngoại lệ kéo dài nhiều ngày)
  if (recurrenceConfig.exceptions) {
    const exList = Object.values(recurrenceConfig.exceptions);

    // Case 2A: Exception bao phủ targetDate (kể cả exception kéo dài nhiều ngày như 16-17/11)
    for (const ex of exList) {
      const origDateObj = parseDateKey(ex.originalDate);
      if (!isOriginalOccurrenceValid(ev, origDateObj, recurrenceConfig)) {
        continue;
      }

      const exStartKey = ex.date || ex.originalDate;
      const exStart = ex.startTime ? new Date(ex.startTime) : parseDateKey(exStartKey);
      const exEnd = ex.endTime ? new Date(ex.endTime) : (ex.startTime ? new Date(ex.startTime) : exStart);

      const exStartDayTime = new Date(exStart.getFullYear(), exStart.getMonth(), exStart.getDate(), 0, 0, 0, 0).getTime();
      const exEndDayTime = new Date(exEnd.getFullYear(), exEnd.getMonth(), exEnd.getDate(), 23, 59, 59, 999).getTime();

      if (dayStartTime <= exEndDayTime && dayEndTime >= exStartDayTime) {
        if (ex.isCancelled) {
          return false;
        }
        return true;
      }
    }
  }

  // 3. Sự kiện lặp thông thường hoặc có Stages (Hỗ trợ đầy đủ sự kiện kéo dài nhiều ngày trong từng lần lặp)
  const maxDurationCalendarDays = getMaxOccurrenceDurationDays(ev, recurrenceConfig);

  // Một lần lặp bao phủ targetDate nếu nó bắt đầu vào targetDate hoặc lùi lại tối đa offset ngày,
  // và offset đó nằm trong khoảng thời lượng thực tế của giai đoạn/lần lặp đó!
  for (let offset = 0; offset <= maxDurationCalendarDays; offset++) {
    const candidateStartDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() - offset);
    const candidateKey = formatDateKey(candidateStartDate);
    if (recurrenceConfig.excludedDates?.includes(candidateKey)) {
      continue;
    }

    if (doesRecurrenceStartOnDate(ev, candidateStartDate, recurrenceConfig)) {
      let occDuration = 0;
      if (recurrenceConfig.stages && recurrenceConfig.stages.length > 0) {
        const matchingStages = getMatchingStagesForDate(recurrenceConfig.stages, candidateStartDate);
        if (matchingStages.length > 0) {
          occDuration = Math.max(...matchingStages.map((st) => getOccurrenceDurationDays(st, evStart, evEnd)));
        } else {
          occDuration = getOccurrenceDurationDays(null, evStart, evEnd);
        }
      } else {
        occDuration = getOccurrenceDurationDays(null, evStart, evEnd);
      }

      if (offset <= occDuration) {
        // Nếu candidate này có exception riêng, kiểm tra xem nó có bị dời đi nơi khác hay không
        const ex = recurrenceConfig.exceptions?.[candidateKey];
        if (ex) {
          if (ex.isCancelled) continue;
          if (ex.date && ex.date !== ex.originalDate) {
            const exStart = ex.startTime ? new Date(ex.startTime) : parseDateKey(ex.date);
            const exEnd = ex.endTime ? new Date(ex.endTime) : (ex.startTime ? new Date(ex.startTime) : exStart);
            const exStartDayTime = new Date(exStart.getFullYear(), exStart.getMonth(), exStart.getDate(), 0, 0, 0, 0).getTime();
            const exEndDayTime = new Date(exEnd.getFullYear(), exEnd.getMonth(), exEnd.getDate(), 23, 59, 59, 999).getTime();
            if (dayStartTime <= exEndDayTime && dayEndTime >= exStartDayTime) {
              return true;
            }
            continue;
          }
        }
        return true;
      }
    }
  }

  return false;
};

export const isEventCancelledOnDate = (
  ev: CalendarEventEntity,
  targetDate: Date,
  cachedRecurrence?: RecurrenceConfig | null,
): boolean => {
  if (ev.isCancelled) return true;
  const recurrenceConfig =
    cachedRecurrence !== undefined
      ? cachedRecurrence
      : parseEventRecurrence(ev.description).recurrenceConfig;
  if (!recurrenceConfig) return false;

  const targetDateKey = formatDateKey(targetDate);

  // 1. Check exception override (including multi-day exceptions)
  if (recurrenceConfig.exceptions) {
    const exList = Object.values(recurrenceConfig.exceptions);
    for (const ex of exList) {
      const exStartKey = ex.date || ex.originalDate;
      const exStart = ex.startTime ? new Date(ex.startTime) : parseDateKey(exStartKey);
      const exEnd = ex.endTime ? new Date(ex.endTime) : (ex.startTime ? new Date(ex.startTime) : exStart);

      const exStartDayTime = new Date(exStart.getFullYear(), exStart.getMonth(), exStart.getDate(), 0, 0, 0, 0).getTime();
      const exEndDayTime = new Date(exEnd.getFullYear(), exEnd.getMonth(), exEnd.getDate(), 23, 59, 59, 999).getTime();

      const curDayTime = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 12, 0, 0, 0).getTime();
      if (curDayTime >= exStartDayTime && curDayTime <= exEndDayTime) {
        if (ex.isCancelled !== undefined) {
          return Boolean(ex.isCancelled);
        }
      }
    }
  }

  // 2. Check cancelledDates
  const cancelledDates = recurrenceConfig.cancelledDates || [];
  if (cancelledDates.includes(targetDateKey)) return true;

  const masterStartIso = (ev as any).masterStartTime || ev.startTime;
  const masterEndIso = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;
  const evStart = new Date(masterStartIso);
  const evEnd = masterEndIso ? new Date(masterEndIso) : evStart;
  const maxDurationCalendarDays = getMaxOccurrenceDurationDays(ev, recurrenceConfig);

  for (let offset = 1; offset <= maxDurationCalendarDays; offset++) {
    const candidateStartDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() - offset);
    const candidateKey = formatDateKey(candidateStartDate);
    if (cancelledDates.includes(candidateKey) && doesRecurrenceStartOnDate(ev, candidateStartDate, recurrenceConfig)) {
      let occDuration = 0;
      if (recurrenceConfig.stages && recurrenceConfig.stages.length > 0) {
        const matchingStages = getMatchingStagesForDate(recurrenceConfig.stages, candidateStartDate);
        if (matchingStages.length > 0) {
          occDuration = Math.max(...matchingStages.map((st) => getOccurrenceDurationDays(st, evStart, evEnd)));
        } else {
          occDuration = getOccurrenceDurationDays(null, evStart, evEnd);
        }
      } else {
        occDuration = getOccurrenceDurationDays(null, evStart, evEnd);
      }

      if (offset <= occDuration) {
        return true;
      }
    }
  }

  return false;
};

export function computeOccurrenceStartTime(baseStartIso: string, targetDate: Date): string {
  const baseStart = new Date(baseStartIso);
  const result = new Date(targetDate);
  result.setHours(
    baseStart.getHours(),
    baseStart.getMinutes(),
    baseStart.getSeconds(),
    baseStart.getMilliseconds(),
  );
  return result.toISOString();
}

export function computeOccurrenceEndTime(
  baseStartIso: string,
  baseEndIso: string | null | undefined,
  targetDate: Date,
): string | null {
  if (!baseEndIso) return null;
  const baseStart = new Date(baseStartIso);
  const baseEnd = new Date(baseEndIso);
  const durationMs = Math.max(0, baseEnd.getTime() - baseStart.getTime());
  const startOcc = new Date(targetDate);
  startOcc.setHours(
    baseStart.getHours(),
    baseStart.getMinutes(),
    baseStart.getSeconds(),
    baseStart.getMilliseconds(),
  );
  return new Date(startOcc.getTime() + durationMs).toISOString();
}

/**
 * Resolves effective event occurrences for a specific date according to EventKit model.
 * If multiple recurrence stages/layers coincide on the same date (e.g., daily stage and monthly stage),
 * this returns an occurrence for EACH matching stage/layer rather than deduplicating to one.
 */
export function resolveEventOccurrencesForDate<T extends CalendarEventLike = CalendarEventLike>(
  ev: T,
  targetDate: Date,
  cachedRecurrence?: RecurrenceConfig | null,
): CalendarEventOccurrence<T>[] {
  const masterStartTime = (ev as any).masterStartTime || ev.startTime;
  const masterEndTime = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;
  const masterReminderTime =
    (ev as any).masterReminderTime !== undefined ? (ev as any).masterReminderTime : ev.reminderTime;

  const targetDateKey = formatDateKey(targetDate);
  const recurrenceConfig =
    cachedRecurrence !== undefined
      ? cachedRecurrence
      : parseEventRecurrence(ev.description).recurrenceConfig;

  const hasStages = Boolean(recurrenceConfig?.stages && recurrenceConfig.stages.length > 0);

  // 1. Non-recurring event
  if (!recurrenceConfig || (recurrenceConfig.frequency === 'none' && !hasStages)) {
    const evStart = new Date(masterStartTime);
    const evEnd = masterEndTime ? new Date(masterEndTime) : evStart;
    const sDate = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate(), 0, 0, 0, 0);
    const eDate = new Date(evEnd.getFullYear(), evEnd.getMonth(), evEnd.getDate(), 23, 59, 59, 999);
    const tDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 12, 0, 0, 0);
    if (tDate.getTime() < sDate.getTime() || tDate.getTime() > eDate.getTime()) {
      return [];
    }

    return [{
      ...ev,
      masterStartTime,
      masterEndTime,
      masterReminderTime,
      originalOccurrenceDate: new Date(masterStartTime),
      isException: false,
      isShifted: false,
    }];
  }

  // Determine true occurrence start date for multi-day events
  const evStart = new Date(masterStartTime);
  const evEnd = masterEndTime ? new Date(masterEndTime) : evStart;
  const maxDurationCalendarDays = getMaxOccurrenceDurationDays(ev, recurrenceConfig);
  const rawCleanDesc = parseEventRecurrence(ev.description).cleanDesc;

  // Helper to build occurrence from an exception
  const buildExceptionOccurrence = (ex: OccurrenceException, activeStage?: RecurrenceStage | null) => {
    const origDateObj = parseDateKey(ex.originalDate);
    const targetDateForTime = ex.date ? parseDateKey(ex.date) : origDateObj;

    const isCancelled = Boolean(
      ex.isCancelled ??
      (ev.isCancelled ||
        recurrenceConfig.cancelledDates?.includes(ex.originalDate) ||
        recurrenceConfig.cancelledDates?.includes(targetDateKey)),
    );

    const startTime = ex.startTime || computeOccurrenceStartTime(masterStartTime, targetDateForTime);
    const endTime = ex.endTime !== undefined
      ? ex.endTime
      : (masterEndTime ? computeOccurrenceEndTime(masterStartTime, masterEndTime, targetDateForTime) : null);

    const stageForRule = activeStage || getActiveStageForDate(recurrenceConfig.stages, ex.date || ex.originalDate, targetDateForTime);
    const effectiveRule = stageForRule || recurrenceConfig;
    const effectiveRecurrence: RecurrenceConfig = {
      ...recurrenceConfig,
      frequency: effectiveRule.frequency,
      interval: effectiveRule.interval || 1,
      weeklyDays: effectiveRule.weeklyDays && effectiveRule.weeklyDays.length > 0
        ? effectiveRule.weeklyDays
        : (effectiveRule.frequency === 'weekly' ? [getWeekdayNumber(targetDateForTime)] : []),
      monthlyType: effectiveRule.monthlyType || 'day_of_month',
      monthlyDay: effectiveRule.monthlyDay || targetDateForTime.getDate(),
      monthlyNthOrder: effectiveRule.monthlyNthOrder || getNthOrderFromDate(targetDateForTime),
      monthlyNthWeekday: effectiveRule.monthlyNthWeekday || getWeekdayNumber(targetDateForTime),
      yearlyType: effectiveRule.yearlyType || 'specific_date',
      yearlyDay: effectiveRule.yearlyDay || targetDateForTime.getDate(),
      yearlyMonth: effectiveRule.yearlyMonth || targetDateForTime.getMonth() + 1,
      yearlyNthOrder: effectiveRule.yearlyNthOrder || getNthOrderFromDate(targetDateForTime),
      yearlyNthWeekday: effectiveRule.yearlyNthWeekday || getWeekdayNumber(targetDateForTime),
      yearlyNthMonth: effectiveRule.yearlyNthMonth || targetDateForTime.getMonth() + 1,
      isCustom: effectiveRule.isCustom ?? recurrenceConfig.isCustom,
      stages: recurrenceConfig.stages,
      exceptions: recurrenceConfig.exceptions,
      excludedDates: recurrenceConfig.excludedDates,
      cancelledDates: recurrenceConfig.cancelledDates,
    };
    const exCleanDesc = ex.description !== undefined
      ? parseEventRecurrence(ex.description).cleanDesc
      : rawCleanDesc;
    const description = serializeRecurrence(effectiveRecurrence, exCleanDesc);

    return {
      ...ev,
      masterStartTime,
      masterEndTime,
      masterReminderTime,
      eventTitle: ex.eventTitle || (stageForRule ? stageForRule.eventTitle : ev.eventTitle) || ev.eventTitle,
      location: ex.location !== undefined ? ex.location : (stageForRule?.location !== undefined ? stageForRule.location : ev.location),
      description,
      startTime,
      endTime,
      reminderTime: ex.reminderTime !== undefined ? ex.reminderTime : ev.reminderTime,
      isCancelled,
      originalOccurrenceDate: origDateObj,
      isException: true,
      isShifted: Boolean(ex.date && ex.date !== ex.originalDate),
      stageId: stageForRule?.id,
      occurrenceInstanceId: `${ev.id}__ex_${ex.originalDate}`,
    };
  };

  const results: CalendarEventOccurrence<T>[] = [];

  const processedExKeys = new Set<string>();

  // 1. Kiểm tra tất cả Exception bao phủ targetDate (kể cả ngoại lệ kéo dài nhiều ngày, dời ngày, hay chỉnh sửa chi tiết)
  if (recurrenceConfig.exceptions) {
    const exList = Object.values(recurrenceConfig.exceptions);
    for (const ex of exList) {
      const origDateObj = parseDateKey(ex.originalDate);
      if (!isOriginalOccurrenceValid(ev, origDateObj, recurrenceConfig)) {
        continue;
      }

      const exStartKey = ex.date || ex.originalDate;
      const exStart = ex.startTime ? new Date(ex.startTime) : parseDateKey(exStartKey);
      const exEnd = ex.endTime ? new Date(ex.endTime) : (ex.startTime ? new Date(ex.startTime) : exStart);

      const exStartDayTime = new Date(exStart.getFullYear(), exStart.getMonth(), exStart.getDate(), 0, 0, 0, 0).getTime();
      const exEndDayTime = new Date(exEnd.getFullYear(), exEnd.getMonth(), exEnd.getDate(), 23, 59, 59, 999).getTime();

      const curDayTime = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 12, 0, 0, 0).getTime();
      if (curDayTime >= exStartDayTime && curDayTime <= exEndDayTime) {
        processedExKeys.add(ex.originalDate);
        results.push(buildExceptionOccurrence(ex));
      }
    }
  }

  // 2. Xác định các candidate ngày bắt đầu của chu kỳ lặp mà lần diễn ra bao phủ targetDate
  const candidateDates: Date[] = [];
  if (maxDurationCalendarDays > 0) {
    for (let offset = 0; offset <= maxDurationCalendarDays; offset++) {
      const candidate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() - offset);
      if (doesRecurrenceStartOnDate(ev, candidate, recurrenceConfig)) {
        let occDuration = 0;
        if (recurrenceConfig.stages && recurrenceConfig.stages.length > 0) {
          const matchingStages = getMatchingStagesForDate(recurrenceConfig.stages, candidate);
          if (matchingStages.length > 0) {
            occDuration = Math.max(...matchingStages.map((st) => getOccurrenceDurationDays(st, evStart, evEnd)));
          } else {
            occDuration = getOccurrenceDurationDays(null, evStart, evEnd);
          }
        } else {
          occDuration = getOccurrenceDurationDays(null, evStart, evEnd);
        }

        if (offset <= occDuration) {
          candidateDates.push(candidate);
        }
      }
    }
  } else {
    if (doesRecurrenceStartOnDate(ev, targetDate, recurrenceConfig)) {
      candidateDates.push(targetDate);
    }
  }

  for (const candidate of candidateDates) {
    const candKey = formatDateKey(candidate);
    if (recurrenceConfig.excludedDates?.includes(candKey)) {
      continue;
    }
    // Nếu lần diễn ra này đã được xử lý bởi Exception ở trên, bỏ qua
    if (processedExKeys.has(candKey)) {
      continue;
    }
    // Nếu có exception cho lần này nhưng exception đó đã bị dời sang ngày khác (không bao phủ targetDate), bỏ qua
    if (recurrenceConfig.exceptions?.[candKey]) {
      continue;
    }

    // Stages hoặc Master recurring rule
    if (hasStages) {
      const matchingStages = getMatchingStagesForDate(recurrenceConfig.stages, candidate);
      if (matchingStages.length > 0) {
        for (let idx = 0; idx < matchingStages.length; idx++) {
          const stage = matchingStages[idx]!;
          const isCancelled = Boolean(
            ev.isCancelled ||
            recurrenceConfig.cancelledDates?.includes(candKey)
          );

          const baseStart = stage.startTime || masterStartTime;
          const baseEnd = stage.endTime !== undefined ? stage.endTime : masterEndTime;
          const startTime = computeOccurrenceStartTime(baseStart, candidate);
          const endTime = baseEnd
            ? computeOccurrenceEndTime(baseStart, baseEnd, candidate)
            : null;

          const stageCleanDesc = stage.description !== undefined
            ? parseEventRecurrence(stage.description).cleanDesc
            : rawCleanDesc;

          const effectiveRecurrence: RecurrenceConfig = {
            ...recurrenceConfig,
            frequency: stage.frequency,
            interval: stage.interval || 1,
            weeklyDays: stage.weeklyDays && stage.weeklyDays.length > 0
              ? stage.weeklyDays
              : (stage.frequency === 'weekly' ? [getWeekdayNumber(candidate)] : []),
            monthlyType: stage.monthlyType || 'day_of_month',
            monthlyDay: stage.monthlyDay || candidate.getDate(),
            monthlyNthOrder: stage.monthlyNthOrder || getNthOrderFromDate(candidate),
            monthlyNthWeekday: stage.monthlyNthWeekday || getWeekdayNumber(candidate),
            yearlyType: stage.yearlyType || 'specific_date',
            yearlyDay: stage.yearlyDay || candidate.getDate(),
            yearlyMonth: stage.yearlyMonth || candidate.getMonth() + 1,
            yearlyNthOrder: stage.yearlyNthOrder || getNthOrderFromDate(candidate),
            yearlyNthWeekday: stage.yearlyNthWeekday || getWeekdayNumber(candidate),
            yearlyNthMonth: stage.yearlyNthMonth || candidate.getMonth() + 1,
            isCustom: stage.isCustom ?? recurrenceConfig.isCustom,
            stages: recurrenceConfig.stages,
            exceptions: recurrenceConfig.exceptions,
            excludedDates: recurrenceConfig.excludedDates,
            cancelledDates: recurrenceConfig.cancelledDates,
          };
          const description = serializeRecurrence(effectiveRecurrence, stageCleanDesc);

          results.push({
            ...ev,
            masterStartTime,
            masterEndTime,
            masterReminderTime,
            eventTitle: stage.eventTitle || ev.eventTitle,
            location: stage.location !== undefined ? stage.location : ev.location,
            description,
            startTime,
            endTime,
            isCancelled,
            originalOccurrenceDate: new Date(candidate),
            isException: false,
            isShifted: false,
            stageId: stage.id,
            occurrenceInstanceId: `${ev.id}__stage_${stage.id || stage.startDate}_${candKey}_${idx}`,
          });
        }
        continue;
      }
    }

    // Master recurring rule
    const isCancelled = Boolean(
      ev.isCancelled ||
      recurrenceConfig.cancelledDates?.includes(candKey)
    );

    const startTime = computeOccurrenceStartTime(masterStartTime, candidate);
    const endTime = masterEndTime
      ? computeOccurrenceEndTime(masterStartTime, masterEndTime, candidate)
      : null;

    const description = serializeRecurrence(recurrenceConfig, rawCleanDesc);

    results.push({
      ...ev,
      masterStartTime,
      masterEndTime,
      masterReminderTime,
      description,
      startTime,
      endTime,
      isCancelled,
      originalOccurrenceDate: new Date(candidate),
      isException: false,
      isShifted: false,
      occurrenceInstanceId: `${ev.id}__occ_${candKey}`,
    });
  }

  results.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  return results;
}

export function resolveEventOccurrence<T extends CalendarEventLike = CalendarEventLike>(
  ev: T,
  targetDate: Date,
  cachedRecurrence?: RecurrenceConfig | null,
): CalendarEventOccurrence<T> {
  const occs = resolveEventOccurrencesForDate(ev, targetDate, cachedRecurrence);
  if (occs.length > 0 && occs[0]) {
    return occs[0];
  }
  const masterStartTime = (ev as any).masterStartTime || ev.startTime;
  const masterEndTime = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;
  const masterReminderTime =
    (ev as any).masterReminderTime !== undefined ? (ev as any).masterReminderTime : ev.reminderTime;
  return {
    ...ev,
    masterStartTime,
    masterEndTime,
    masterReminderTime,
    originalOccurrenceDate: new Date(masterStartTime),
    isException: false,
    isShifted: false,
  };
}

export const formatEventTimeForDate = (ev: CalendarEventEntity, targetDate: Date): string => {
  const evStart = new Date(ev.startTime);
  const evEnd = ev.endTime ? new Date(ev.endTime) : null;
  const sStr = `${pad2(evStart.getHours())}:${pad2(evStart.getMinutes())}`;
  if (!evEnd) return sStr;
  const eStr = `${pad2(evEnd.getHours())}:${pad2(evEnd.getMinutes())}`;

  // Start date at midnight (00:00:00)
  const startDayTime = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate()).getTime();
  // End date at midnight (00:00:00)
  const endDayTime = new Date(evEnd.getFullYear(), evEnd.getMonth(), evEnd.getDate()).getTime();
  // Target date at midnight (00:00:00)
  const targetDayTime = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();

  // If single-day event: start and end are on the same calendar day
  if (startDayTime === endDayTime) {
    return `${sStr} - ${eStr}`;
  }

  // Multi-day event:
  // 1. First day: from start time to 23:59
  if (targetDayTime <= startDayTime) {
    return `${sStr} - 23:59`;
  }
  // 2. Last day: from 00:00 to end time
  if (targetDayTime >= endDayTime) {
    return `00:00 - ${eStr}`;
  }
  // 3. Middle days: 00:00 - 23:59
  return '00:00 - 23:59';
};

// ==========================================
// OCCURRENCE STEPPERS FOR DETAIL NAVIGATION
// ==========================================
export function getNextOrPrevOccurrenceStep(
  currentDate: Date,
  config: RecurrenceConfig | null,
  direction: 'next' | 'prev',
): Date {
  const result = new Date(currentDate);
  if (!config || config.frequency === 'none') {
    result.setDate(result.getDate() + (direction === 'next' ? 1 : -1));
    return result;
  }

  const interval = Math.max(1, config.interval || 1);
  const factor = direction === 'next' ? 1 : -1;

  switch (config.frequency) {
    case 'daily':
      result.setDate(result.getDate() + factor * interval);
      break;

    case 'weekly': {
      const weeklyDays =
        config.weeklyDays && config.weeklyDays.length > 0
          ? [...config.weeklyDays].sort((a, b) => a - b)
          : null;

      if (!weeklyDays || weeklyDays.length <= 1) {
        result.setDate(result.getDate() + factor * 7 * interval);
        break;
      }

      const curDay = result.getDay() === 0 ? 7 : result.getDay();
      if (direction === 'next') {
        const nextInWeek = weeklyDays.find((d) => d > curDay);
        if (nextInWeek) {
          result.setDate(result.getDate() + (nextInWeek - curDay));
        } else {
          const firstDay = weeklyDays[0] ?? curDay;
          const daysToNextWeek = 7 - curDay + (interval - 1) * 7 + firstDay;
          result.setDate(result.getDate() + daysToNextWeek);
        }
      } else {
        const reversedDays = [...weeklyDays].reverse();
        const prevInWeek = reversedDays.find((d) => d < curDay);
        if (prevInWeek) {
          result.setDate(result.getDate() - (curDay - prevInWeek));
        } else {
          const lastDay = reversedDays[0] ?? curDay;
          const daysBack = curDay + (interval - 1) * 7 + (7 - lastDay);
          result.setDate(result.getDate() - daysBack);
        }
      }
      break;
    }

    case 'monthly':
      result.setMonth(result.getMonth() + factor * interval);
      break;

    case 'yearly':
      result.setFullYear(result.getFullYear() + factor * interval);
      break;

    default:
      result.setDate(result.getDate() + factor);
      break;
  }

  return result;
}

export function getNextOrPrevOccurrence(
  currentDate: Date,
  config: RecurrenceConfig | null,
  direction: 'next' | 'prev',
  rawMasterStart?: string | Date | null,
): Date {
  if (config?.stages && config.stages.length > 0) {
    let iter = new Date(currentDate);
    const dayDelta = direction === 'next' ? 1 : -1;
    for (let i = 0; i < 730; i++) {
      iter.setDate(iter.getDate() + dayDelta);
      const k = formatDateKey(iter);
      if (config.excludedDates?.includes(k)) continue;
      const ex = config.exceptions?.[k];
      if (ex && !ex.isCancelled) {
        return iter;
      }
      const stage = getActiveStageForDate(config.stages, k);
      if (stage) {
        const stageStart = parseDateKey(stage.startDate);
        if (doesRuleMatchDate(stage, stageStart, iter)) {
          return iter;
        }
      } else {
        const baseStart = rawMasterStart ? new Date(rawMasterStart) : parseDateKey(config.stages[0]?.startDate || k);
        if (config.frequency && config.frequency !== 'none' && doesRuleMatchDate(config, baseStart, iter)) {
          return iter;
        }
      }
    }
  }

  let iter = new Date(currentDate);
  for (let step = 0; step < 100; step++) {
    iter = getNextOrPrevOccurrenceStep(iter, config, direction);
    const key = formatDateKey(iter);
    if (config?.excludedDates?.includes(key)) {
      continue;
    }
    const ex = config?.exceptions?.[key];
    if (ex?.isCancelled) {
      continue;
    }
    return iter;
  }
  return iter;
}

export type CalendarEventOccurrence<T extends CalendarEventLike = CalendarEventLike> = T & {
  originalOccurrenceDate: Date;
  isException?: boolean;
  isShifted?: boolean;
  masterStartTime: string;
  masterEndTime?: string | null;
  stageId?: string;
  occurrenceInstanceId?: string;
};

/**
 * High-performance single-pass month events bucket mapper.
 * Based on Apple EventKit predicate bounding-box & bucket insertion.
 * Non-recurring events are clamped and assigned in O(1) without iterating 31 days.
 * Recurring events are pre-filtered and expanded directly without redundant isEventOccurring checks.
 */
export function buildMonthEventsMap<T extends CalendarEventLike = CalendarEventLike>(
  parsedEvents: {
    event: T;
    recurrence?: RecurrenceConfig | null;
    recurrenceConfig?: RecurrenceConfig | null;
  }[],
  year: number,
  month: number, // 1-based (1..12)
): Map<number, CalendarEventOccurrence<T>[]> {
  const map = new Map<number, CalendarEventOccurrence<T>[]>();
  const daysInMonth = new Date(year, month, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    map.set(d, []);
  }

  const monthStartTimestamp = new Date(year, month - 1, 1, 0, 0, 0, 0).getTime();
  const monthEndTimestamp = new Date(year, month - 1, daysInMonth, 23, 59, 59, 999).getTime();

  for (const item of parsedEvents) {
    const ev = item.event;
    const rec = item.recurrence !== undefined ? item.recurrence : item.recurrenceConfig;
    const hasStages = Boolean(rec?.stages && rec.stages.length > 0);
    const isRecurring = Boolean(rec && (rec.frequency !== 'none' || hasStages));

    const masterStartTime = (ev as any).masterStartTime || ev.startTime;
    const masterEndTime = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;

    if (!isRecurring) {
      // 1. Non-recurring event: Fast direct day-clamping (O(1))
      const evStart = new Date(masterStartTime);
      const evEnd = masterEndTime ? new Date(masterEndTime) : evStart;

      const evStartDateOnly = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate(), 0, 0, 0, 0);
      const evEndDateOnly = new Date(evEnd.getFullYear(), evEnd.getMonth(), evEnd.getDate(), 23, 59, 59, 999);

      if (evEndDateOnly.getTime() >= monthStartTimestamp && evStartDateOnly.getTime() <= monthEndTimestamp) {
        let startDay = 1;
        if (evStartDateOnly.getTime() >= monthStartTimestamp) {
          startDay = evStart.getDate();
        }
        let endDay = daysInMonth;
        if (evEndDateOnly.getTime() <= monthEndTimestamp) {
          endDay = evEnd.getDate();
        }

        const occ: CalendarEventOccurrence<T> = {
          ...ev,
          masterStartTime,
          masterEndTime,
          originalOccurrenceDate: evStart,
          isException: false,
          isShifted: false,
        };

        for (let d = startDay; d <= endDay; d++) {
          map.get(d)!.push(occ);
        }
      }
    } else {
      // 2. Recurring event: Fast bounding check then single-pass resolution
      const evStart = new Date(masterStartTime);
      if (evStart.getTime() > monthEndTimestamp) {
        continue;
      }
      if (rec?.endType === 'on_date' && rec.endDate) {
        const endDateTime = new Date(rec.endDate).getTime();
        if (endDateTime < monthStartTimestamp) {
          continue;
        }
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const targetDate = new Date(year, month - 1, d);
        const resolvedList = resolveEventOccurrencesForDate(ev, targetDate, rec);
        if (resolvedList.length > 0) {
          map.get(d)!.push(...resolvedList);
        }
      }
    }
  }

  return map;
}


export interface GroupedScheduleSection<T> {
  dateObj: Date;
  dateKey: string;
  dateLabel: string;
  isPast: boolean;
  isToday: boolean;
  isFuture: boolean;
  list: T[];
}

export function buildGroupedSchedule<T extends { id: string; eventTitle?: string | null; location?: string | null; description?: string | null; startTime: string | Date; endTime?: string | Date | null }>(params: {
  items: { event: T; recurrence?: RecurrenceConfig | null }[];
  searchQuery: string;
  schedulePastLimit: number;
  scheduleFutureLimit: number;
  locale?: string;
}): {
  groupedScheduleByDate: GroupedScheduleSection<T>[];
  hasMorePast: boolean;
  hasMoreFuture: boolean;
} {
  const { items, searchQuery, schedulePastLimit, scheduleFutureLimit, locale = 'vi' } = params;
  const now = new Date();
  const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const query = searchQuery.trim().toLowerCase();

  interface OccItem {
    dateObj: Date;
    dateKey: string;
    dateLabel: string;
    isPast: boolean;
    isToday: boolean;
    isFuture: boolean;
    event: T;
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
    return `${weekday}, ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`;
  };

  const addRawOccurrence = (d: Date, ev: T) => {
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
    if (isPast) pastOccurrences.push(entry);
    else upcomingOccurrences.push(entry);
  };

  const filtered = query
    ? items.filter(
        ({ event: ev }) =>
          ev.eventTitle?.toLowerCase().includes(query) ||
          (ev.location && ev.location.toLowerCase().includes(query)),
      )
    : items;

  for (const { event: ev, recurrence: providedRecurrence } of filtered) {
    const recurrence = providedRecurrence !== undefined ? providedRecurrence : parseEventRecurrence(ev.description).recurrenceConfig;
    const hasStages = Boolean(recurrence?.stages && recurrence.stages.length > 0);
    const isRecurring = Boolean(recurrence && (recurrence.frequency !== 'none' || hasStages));
    const masterStartTime = (ev as any).masterStartTime || ev.startTime;
    const masterEndTime = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;
    const evStart = new Date(masterStartTime);
    const evEnd = masterEndTime ? new Date(masterEndTime) : evStart;

    if (!isRecurring) {
      const cur = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate());
      const endLimit =
        evEnd.getTime() >= evStart.getTime()
          ? new Date(evEnd.getFullYear(), evEnd.getMonth(), evEnd.getDate())
          : cur;
      while (cur.getTime() <= endLimit.getTime()) {
        const occ = {
          ...ev,
          masterStartTime,
          masterEndTime,
          originalOccurrenceDate: evStart,
          isException: false,
          isShifted: false,
        } as T;
        addRawOccurrence(new Date(cur), occ);
        cur.setDate(cur.getDate() + 1);
      }
    } else {
      const recStart = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate(), 0, 0, 0, 0);
      const minPast = new Date(now.getFullYear() - 10, 0, 1, 0, 0, 0, 0);
      const scanStart = new Date(Math.max(recStart.getTime(), minPast.getTime()));
      const maxFuture = new Date(now.getFullYear() + 5, 11, 31, 23, 59, 59, 999);
      const scanEnd =
        recurrence?.endType === 'on_date' && recurrence.endDate
          ? new Date(Math.min(new Date(recurrence.endDate).getTime(), maxFuture.getTime()))
          : maxFuture;

      const cur = new Date(scanStart);
      while (cur.getTime() <= scanEnd.getTime()) {
        const occEvents = resolveEventOccurrencesForDate(ev as any, cur, recurrence) as T[];
        for (const occEvent of occEvents) {
          addRawOccurrence(new Date(cur), occEvent);
        }
        cur.setDate(cur.getDate() + 1);
      }
    }
  }

  pastOccurrences.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
  upcomingOccurrences.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());

  const dedupe = (list: OccItem[]) => {
    const out: OccItem[] = [];
    const seen = new Set<string>();
    for (const item of list) {
      const key = `${item.dateKey}-${item.instanceId}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(item);
      }
    }
    return out;
  };

  const uniquePast = dedupe(pastOccurrences);
  const uniqueUpcoming = dedupe(upcomingOccurrences);
  const isSearching = Boolean(query);
  const visiblePast = isSearching ? uniquePast : uniquePast.slice(-schedulePastLimit);
  const visibleUpcoming = isSearching ? uniqueUpcoming : uniqueUpcoming.slice(0, scheduleFutureLimit);
  const hasMorePast = isSearching ? false : uniquePast.length > schedulePastLimit;
  const hasMoreFuture = isSearching ? false : uniqueUpcoming.length > scheduleFutureLimit;

  const map = new Map<string, GroupedScheduleSection<T>>();
  for (const item of [...visiblePast, ...visibleUpcoming]) {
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

  return {
    groupedScheduleByDate: Array.from(map.values()).sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime()),
    hasMorePast,
    hasMoreFuture,
  };
}

export function buildRecurringFuturePatch(params: {
  editingEvent: {
    eventTitle: string;
    location?: string | null;
    description?: string | null;
    startTime: string | Date;
    endTime?: string | Date | null;
  };
  splitDate: Date;
  newEndTime: Date | null;
  recurrenceConfig: RecurrenceConfig;
  title: string;
  location: string;
  description: string;
  hasRecurrenceRuleChanged: boolean;
}): Record<string, any> {
  const { editingEvent, splitDate, newEndTime, recurrenceConfig, title, location, description, hasRecurrenceRuleChanged } = params;
  const rawMasterStartTime = (editingEvent as any).masterStartTime || editingEvent.startTime;
  const rawMasterEndTime = (editingEvent as any).masterEndTime !== undefined ? (editingEvent as any).masterEndTime : editingEvent.endTime;
  const evOriginalStartKey = formatDateKey(new Date(rawMasterStartTime));
  const splitDateKey = formatDateKey(splitDate);
  const { recurrenceConfig: parentConfig, cleanDesc: parentCleanDesc } = parseEventRecurrence(editingEvent.description);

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
    newStartTime: splitDate,
    newEndTime,
    newLocation: location,
    newDescription: description,
    isRuleChanged: hasRecurrenceRuleChanged,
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

  const patchInput: Record<string, any> = {
    description: serializeRecurrence(updatedParentRecurrence, parentCleanDesc),
  };
  if (splitDateKey <= evOriginalStartKey || !hasRecurrenceRuleChanged) {
    patchInput.eventTitle = title.trim();
    patchInput.location = location.trim() || undefined;
  }
  return patchInput;
}

export function buildRecurringAllDescription(params: {
  editingEventDescription?: string | null;
  recurrenceConfig: RecurrenceConfig;
  title: string;
  location: string;
  description: string;
  hasRecurrenceRuleChanged: boolean;
}): string {
  const { editingEventDescription, recurrenceConfig, title, location, description, hasRecurrenceRuleChanged } = params;
  const { recurrenceConfig: parentConfig } = parseEventRecurrence(editingEventDescription);
  const preservedExceptions = { ...(parentConfig?.exceptions || {}) };
  for (const [k, ex] of Object.entries(preservedExceptions)) {
    preservedExceptions[k] = { ...ex, eventTitle: title.trim() };
  }

  let updatedParentRecurrence: RecurrenceConfig;
  if (!hasRecurrenceRuleChanged && parentConfig?.stages && parentConfig.stages.length > 0) {
    updatedParentRecurrence = {
      ...parentConfig,
      stages: parentConfig.stages.map((st) => ({
        ...st,
        eventTitle: title.trim(),
        location: location.trim() || undefined,
        description: description.trim() || undefined,
      })),
      exceptions: preservedExceptions,
    };
  } else {
    updatedParentRecurrence = {
      ...recurrenceConfig,
      stages: [],
      exceptions: preservedExceptions,
    };
  }
  return serializeRecurrence(updatedParentRecurrence, description);
}

export function applyRecurrenceFrequencyPreset(
  prev: RecurrenceConfig,
  freq: RecurrenceFrequency,
  startTime?: string | Date | null,
  endTime?: string | Date | null,
): RecurrenceConfig {
  if (freq === 'none') {
    return { ...prev, frequency: 'none', isCustom: false };
  }
  const sDate = startTime ? new Date(startTime) : new Date();
  const eDate = endTime ? new Date(endTime) : sDate;
  return {
    ...prev,
    frequency: freq,
    interval: 1,
    weeklyDays: getDefaultWeeklyDays(sDate, eDate),
    monthlyType: 'day_of_month',
    monthlyDay: sDate.getDate(),
    monthlyNthWeekday: getWeekdayNumber(sDate),
    monthlyNthOrder: getNthOrderFromDate(sDate),
    yearlyType: 'specific_date',
    yearlyDay: sDate.getDate(),
    yearlyMonth: sDate.getMonth() + 1,
    isCustom: false,
  };
}
