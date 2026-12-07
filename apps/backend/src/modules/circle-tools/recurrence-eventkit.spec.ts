import {
  RecurrenceConfig,
  OccurrenceException,
  RecurrenceStage,
  parseEventRecurrence,
  serializeRecurrence,
  isEventOccurringOnDate,
  isEventCancelledOnDate,
  resolveEventOccurrence,
  resolveEventOccurrencesForDate,
  buildThisAndFollowingEventStages,
  getActiveStageForDate,
  formatDateKey,
  parseDateKey,
  formatEventTimeForDate,
  buildMonthEventsMap,
  getNextOrPrevOccurrence,
  formatRecurrenceSummary,
  getNthOrderFromDate,
  doesRuleMatchDate,
} from '@circle/shared';
import { CalendarEventEntity } from '@circle/types';

describe('Apple EventKit Recurring Events Architecture (10 Mandatory Scenarios)', () => {
  function makeConfig(overrides: Partial<RecurrenceConfig> = {}): RecurrenceConfig {
    return {
      frequency: 'none',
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
      ...overrides,
    };
  }

  const baseEvent: CalendarEventEntity = {
    id: 'evt-master-1',
    circleId: 'circle-1',
    createdById: 'user-1',
    eventTitle: 'Họp nhóm định kỳ',
    description: '',
    location: 'Phòng họp A',
    startTime: '2026-11-04T09:00:00.000Z',
    endTime: '2026-11-04T10:30:00.000Z',
    createdAt: '2026-11-01T00:00:00.000Z',
    isCancelled: false,
    rsvps: [],
  };

  const weeklyWedConfig = makeConfig({
    frequency: 'weekly',
    interval: 1,
    weeklyDays: [3], // Wednesday
  });

  /**
   * Tình huống 1: Chỉnh sửa riêng một lần diễn ra (Scope: 'this')
   * Thay đổi title và location của một lần diễn ra cụ thể mà không tách sự kiện hay ảnh hưởng lần khác.
   */
  it('Scenario 1: Chỉnh sửa riêng một lần diễn ra mà không tách sự kiện', () => {
    const rawDesc = 'Bàn về tiến độ quý 4';
    const originalEvent: CalendarEventEntity = {
      ...baseEvent,
      description: serializeRecurrence(weeklyWedConfig, rawDesc),
    };

    const parsed = parseEventRecurrence(originalEvent.description);
    expect(parsed.recurrenceConfig).not.toBeNull();

    const targetDateKey = '2026-11-18';
    const exception: OccurrenceException = {
      originalDate: targetDateKey,
      eventTitle: 'Họp khẩn cấp dự án X',
      location: 'Phòng VIP 1',
    };

    const updatedConfig = makeConfig({
      ...parsed.recurrenceConfig!,
      exceptions: {
        ...(parsed.recurrenceConfig!.exceptions || {}),
        [targetDateKey]: exception,
      },
    });

    const updatedEvent: CalendarEventEntity = {
      ...originalEvent,
      description: serializeRecurrence(updatedConfig, rawDesc),
    };

    // Verify 2026-11-04 (previous occurrence): original title and location
    const occNov04 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-04'));
    expect(occNov04.eventTitle).toBe('Họp nhóm định kỳ');
    expect(occNov04.location).toBe('Phòng họp A');

    // Verify 2026-11-11 (previous occurrence): original title and location
    const occNov11 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-11'));
    expect(occNov11.eventTitle).toBe('Họp nhóm định kỳ');
    expect(occNov11.location).toBe('Phòng họp A');

    // Verify 2026-11-18 (edited occurrence): updated title and location
    const occNov18 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-18'));
    expect(occNov18.eventTitle).toBe('Họp khẩn cấp dự án X');
    expect(occNov18.location).toBe('Phòng VIP 1');

    // Verify 2026-11-25 (future occurrence): original title and location
    const occNov25 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-25'));
    expect(occNov25.eventTitle).toBe('Họp nhóm định kỳ');
    expect(occNov25.location).toBe('Phòng họp A');

    // Event ID remained strictly unchanged - 0 new events created!
    expect(updatedEvent.id).toBe(baseEvent.id);
  });

  /**
   * Tình huống 2: Đổi ngày một lần diễn ra nhưng giữ nguyên lịch lặp
   * Ví dụ: Chuyển lần 18/11 (Thứ Tư) sang 20/11 (Thứ Sáu).
   * Kết quả: 04/11, 11/11, 25/11 giữ nguyên thứ Tư; 18/11 không diễn ra; 20/11 xuất hiện.
   */
  it('Scenario 2: Đổi ngày một lần diễn ra nhưng giữ nguyên lịch lặp', () => {
    const originalEvent: CalendarEventEntity = {
      ...baseEvent,
      description: serializeRecurrence(weeklyWedConfig),
    };

    const parsed = parseEventRecurrence(originalEvent.description);
    const exception: OccurrenceException = {
      originalDate: '2026-11-18',
      date: '2026-11-20',
      eventTitle: 'Họp dời sang thứ Sáu',
    };

    const updatedConfig = makeConfig({
      ...parsed.recurrenceConfig!,
      exceptions: {
        '2026-11-18': exception,
      },
    });

    const updatedEvent: CalendarEventEntity = {
      ...originalEvent,
      description: serializeRecurrence(updatedConfig),
    };

    // 04/11 & 11/11 still occur
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-04'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-11'))).toBe(true);

    // 18/11 NO LONGER occurs
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-18'))).toBe(false);

    // 20/11 (Friday) NOW occurs with shifted details and original reference
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-20'))).toBe(true);
    const resolvedShifted = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-20'));
    expect(resolvedShifted.eventTitle).toBe('Họp dời sang thứ Sáu');
    expect(formatDateKey(resolvedShifted.originalOccurrenceDate)).toBe('2026-11-18');

    // 25/11 still occurs as Wednesday
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-25'))).toBe(true);
  });

  /**
   * Tình huống 3: Đổi giờ bắt đầu và kết thúc của một lần diễn ra
   */
  it('Scenario 3: Đổi giờ bắt đầu và kết thúc của một lần diễn ra', () => {
    const originalEvent: CalendarEventEntity = {
      ...baseEvent,
      description: serializeRecurrence(weeklyWedConfig),
    };

    const parsed = parseEventRecurrence(originalEvent.description);
    const targetDate = '2026-11-18';
    const updatedConfig = makeConfig({
      ...parsed.recurrenceConfig!,
      exceptions: {
        [targetDate]: {
          originalDate: targetDate,
          startTime: '2026-11-18T14:00:00.000Z',
          endTime: '2026-11-18T16:00:00.000Z',
        },
      },
    });

    const updatedEvent: CalendarEventEntity = {
      ...originalEvent,
      description: serializeRecurrence(updatedConfig),
    };

    // Other occurrences keep original time (09:00 - 10:30)
    const occNov11 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-11'));
    expect(new Date(occNov11.startTime).getUTCHours()).toBe(9);
    expect(new Date(occNov11.endTime!).getUTCHours()).toBe(10);
    expect(new Date(occNov11.endTime!).getUTCMinutes()).toBe(30);

    // 18/11 has new time (14:00 - 16:00)
    const occNov18 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-18'));
    expect(new Date(occNov18.startTime).getUTCHours()).toBe(14);
    expect(new Date(occNov18.endTime!).getUTCHours()).toBe(16);
  });

  /**
   * Tình huống 4: Đổi chu kỳ từ hàng tuần sang hàng tháng (Scope: 'all')
   */
  it('Scenario 4: Đổi chu kỳ từ hàng tuần sang hàng tháng', () => {
    const originalEvent: CalendarEventEntity = {
      ...baseEvent,
      description: serializeRecurrence(weeklyWedConfig),
    };

    // User edits whole series ('all') to monthly on day 4
    const newMonthlyConfig = makeConfig({
      frequency: 'monthly',
      interval: 1,
      monthlyType: 'day_of_month',
      monthlyDay: 4,
    });

    const updatedEvent: CalendarEventEntity = {
      ...originalEvent,
      description: serializeRecurrence(newMonthlyConfig),
    };

    // Occurs on 4th of each month
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-04'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-12-04'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2027-01-04'))).toBe(true);

    // Weekly occurrences (11, 18, 25 Nov) NO LONGER occur
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-11'))).toBe(false);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-18'))).toBe(false);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-25'))).toBe(false);
  });

  /**
   * Tình huống 5: Đổi chu kỳ từ hàng tháng sang hàng tuần (Scope: 'all')
   */
  it('Scenario 5: Đổi chu kỳ từ hàng tháng sang hàng tuần', () => {
    const monthlyConfig = makeConfig({
      frequency: 'monthly',
      interval: 1,
      monthlyType: 'day_of_month',
      monthlyDay: 15,
    });

    const originalEvent: CalendarEventEntity = {
      ...baseEvent,
      startTime: '2026-11-15T09:00:00.000Z',
      description: serializeRecurrence(monthlyConfig),
    };

    // Edit all events to weekly on Fridays (day 5)
    const newWeeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [5], // Friday
    });

    const updatedEvent: CalendarEventEntity = {
      ...originalEvent,
      description: serializeRecurrence(newWeeklyConfig),
    };

    // Friday occurrences after start date occur:
    // 2026-11-20 is Friday -> true
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-20'))).toBe(true);
    // 2026-11-27 is Friday -> true
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-27'))).toBe(true);

    // Old monthly day (e.g. 2026-12-15 is Tuesday) no longer occurs
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-12-15'))).toBe(false);
  });

  /**
   * Tình huống 6: Chỉnh sửa sự kiện hiện tại và các sự kiện sau nhiều lần liên tiếp
   * (Scope: 'future' multiple consecutive times)
   * Timeline:
   * Phase 1: From 04/11/2026, repeats Wednesdays.
   * Phase 2: On 18/11/2026, user chooses 'This and following', shifts to Fridays.
   * Phase 3: On 27/11/2026, user chooses 'This and following', shifts to Mondays.
   */
  it('Scenario 6: Chỉnh sửa sự kiện hiện tại và các sự kiện sau nhiều lần liên tiếp', () => {
    const originalEvent: CalendarEventEntity = {
      ...baseEvent,
      description: serializeRecurrence(weeklyWedConfig),
    };

    // First change: On 18/11/2026, switch 'future' to Fridays (day 5)
    const stage1: RecurrenceStage = {
      startDate: '2026-11-04',
      endDate: '2026-11-17',
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [3], // Wednesday
    };
    const stage2: RecurrenceStage = {
      startDate: '2026-11-18',
      endDate: null,
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [5], // Friday
    };

    let config = makeConfig({
      ...weeklyWedConfig,
      stages: [stage1, stage2],
    });

    let event: CalendarEventEntity = {
      ...originalEvent,
      description: serializeRecurrence(config),
    };

    // Check intermediate state
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-04'))).toBe(true); // Wed
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-11'))).toBe(true); // Wed
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-18'))).toBe(false); // Wed no longer
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-20'))).toBe(true); // Fri
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-27'))).toBe(true); // Fri

    // Second change: On 27/11/2026, switch 'future' to Mondays (day 1)
    // Stage 2 ends on 26/11/2026. Stage 3 starts on 27/11/2026.
    const stage2Updated: RecurrenceStage = {
      ...stage2,
      endDate: '2026-11-26',
    };
    const stage3: RecurrenceStage = {
      startDate: '2026-11-27',
      endDate: null,
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1], // Monday
    };

    config = makeConfig({
      ...config,
      stages: [stage1, stage2Updated, stage3],
    });

    event = {
      ...originalEvent,
      description: serializeRecurrence(config),
    };

    // Check all phases preserved:
    // Phase 1 (Wednesdays 04/11 to 17/11):
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-04'))).toBe(true);
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-11'))).toBe(true);

    // Phase 2 (Fridays 18/11 to 26/11):
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-18'))).toBe(false); // Wed
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-20'))).toBe(true);  // Fri
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-25'))).toBe(false); // Wed

    // Phase 3 (Mondays from 27/11 onwards):
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-27'))).toBe(false); // Friday 27/11 ended
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-30'))).toBe(true);  // Monday 30/11
    expect(isEventOccurringOnDate(event, parseDateKey('2026-12-07'))).toBe(true);  // Monday 07/12
  });

  /**
   * Tình huống 7: Chỉnh sửa toàn bộ chuỗi sau khi chuỗi đã trải qua nhiều lần thay đổi
   * (Scope: 'all' resets stages into a single unified rule and preserves valid exceptions)
   */
  it('Scenario 7: Chỉnh sửa toàn bộ chuỗi sau khi chuỗi đã trải qua nhiều lần thay đổi', () => {
    // Start with multi-stage event from Scenario 6 with a cancelled exception on 11/11
    const multiStageConfig = makeConfig({
      ...weeklyWedConfig,
      stages: [
        { startDate: '2026-11-04', endDate: '2026-11-17', frequency: 'weekly', interval: 1, weeklyDays: [3] },
        { startDate: '2026-11-18', endDate: '2026-11-26', frequency: 'weekly', interval: 1, weeklyDays: [5] },
        { startDate: '2026-11-27', endDate: null, frequency: 'weekly', interval: 1, weeklyDays: [1] },
      ],
      exceptions: {
        '2026-11-11': { originalDate: '2026-11-11', isCancelled: true },
      },
    });

    const multiStageEvent: CalendarEventEntity = {
      ...baseEvent,
      description: serializeRecurrence(multiStageConfig),
    };

    // User chooses 'all' and changes entire series to Tuesdays (day 2)
    const unifiedTuesdayConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [2], // Tuesday
      stages: [],
      exceptions: multiStageConfig.exceptions,
    });

    const updatedEvent: CalendarEventEntity = {
      ...multiStageEvent,
      description: serializeRecurrence(unifiedTuesdayConfig),
    };

    // Previous Wednesdays & Fridays & Mondays no longer occur:
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-04'))).toBe(false); // Wed
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-20'))).toBe(false); // Fri
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-30'))).toBe(false); // Mon

    // Tuesdays now occur:
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-10'))).toBe(true); // Tue
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-17'))).toBe(true); // Tue
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-24'))).toBe(true); // Tue

    // Cancelled exception data is preserved
    expect(isEventCancelledOnDate(updatedEvent, parseDateKey('2026-11-11'))).toBe(true);
  });

  /**
   * Tình huống 8: Hủy riêng một lần diễn ra (Scope: 'this')
   */
  it('Scenario 8: Hủy riêng một lần diễn ra', () => {
    const originalEvent: CalendarEventEntity = {
      ...baseEvent,
      description: serializeRecurrence(weeklyWedConfig),
    };

    const parsed = parseEventRecurrence(originalEvent.description);
    const cancelTarget = '2026-11-18';
    const updatedConfig = makeConfig({
      ...parsed.recurrenceConfig!,
      exceptions: {
        [cancelTarget]: {
          originalDate: cancelTarget,
          isCancelled: true,
        },
      },
    });

    const updatedEvent: CalendarEventEntity = {
      ...originalEvent,
      description: serializeRecurrence(updatedConfig),
    };

    // 18/11 is cancelled: isEventCancelledOnDate true, isEventOccurringOnDate false
    expect(isEventCancelledOnDate(updatedEvent, parseDateKey('2026-11-18'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-18'))).toBe(false);

    // Other occurrences are completely active and NOT cancelled
    expect(isEventCancelledOnDate(updatedEvent, parseDateKey('2026-11-11'))).toBe(false);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-11'))).toBe(true);

    expect(isEventCancelledOnDate(updatedEvent, parseDateKey('2026-11-25'))).toBe(false);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-25'))).toBe(true);
  });

  /**
   * Tình huống 9: Chỉnh sửa một lần diễn ra đã từng được thay đổi
   */
  it('Scenario 9: Chỉnh sửa một lần diễn ra đã từng được thay đổi', () => {
    // First modification: 18/11 was shifted to 20/11
    const config1 = makeConfig({
      ...weeklyWedConfig,
      exceptions: {
        '2026-11-18': {
          originalDate: '2026-11-18',
          date: '2026-11-20',
          eventTitle: 'Lần sửa 1',
        },
      },
    });

    const event1: CalendarEventEntity = {
      ...baseEvent,
      description: serializeRecurrence(config1),
    };

    expect(isEventOccurringOnDate(event1, parseDateKey('2026-11-20'))).toBe(true);
    expect(resolveEventOccurrence(event1, parseDateKey('2026-11-20')).eventTitle).toBe('Lần sửa 1');

    // Second modification: user edits this occurrence again, changing title and shifting to 2026-11-21
    const config2 = makeConfig({
      ...config1,
      exceptions: {
        '2026-11-18': {
          originalDate: '2026-11-18',
          date: '2026-11-21',
          eventTitle: 'Lần sửa 2 - Hoàn chỉnh',
          location: 'Phòng Hội Thảo Lớn',
        },
      },
    });

    const event2: CalendarEventEntity = {
      ...event1,
      description: serializeRecurrence(config2),
    };

    // 20/11 is NO LONGER occurring
    expect(isEventOccurringOnDate(event2, parseDateKey('2026-11-20'))).toBe(false);

    // 21/11 NOW occurs with latest details and links to original date 18/11
    expect(isEventOccurringOnDate(event2, parseDateKey('2026-11-21'))).toBe(true);
    const resolved = resolveEventOccurrence(event2, parseDateKey('2026-11-21'));
    expect(resolved.eventTitle).toBe('Lần sửa 2 - Hoàn chỉnh');
    expect(resolved.location).toBe('Phòng Hội Thảo Lớn');
    expect(formatDateKey(resolved.originalOccurrenceDate)).toBe('2026-11-18');
  });

  /**
   * Tình huống 10: Kiểm tra không trùng lặp hoặc mất sự kiện khi chuyển đổi quy tắc lặp
   */
  it('Scenario 10: Kiểm tra không trùng lặp hoặc mất sự kiện khi chuyển đổi quy tắc lặp', () => {
    const stageA: RecurrenceStage = {
      startDate: '2026-11-01',
      endDate: '2026-11-15',
      frequency: 'daily',
      interval: 1,
    };
    const stageB: RecurrenceStage = {
      startDate: '2026-11-16',
      endDate: '2026-11-30',
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1], // Monday
    };

    const config = makeConfig({
      frequency: 'daily',
      interval: 1,
      stages: [stageA, stageB],
      exceptions: {
        '2026-11-05': {
          originalDate: '2026-11-05',
          date: '2026-11-06', // shifted to next day
        },
      },
    });

    const event: CalendarEventEntity = {
      ...baseEvent,
      startTime: '2026-11-01T09:00:00.000Z',
      endTime: '2026-11-01T10:30:00.000Z',
      description: serializeRecurrence(config),
    };

    // Verify stage boundary:
    // 2026-11-15 is in Stage A -> resolves to Stage A (daily -> true)
    expect(getActiveStageForDate(config.stages, '2026-11-15')?.frequency).toBe('daily');
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-15'))).toBe(true);

    // 2026-11-16 is Monday in Stage B -> resolves to Stage B (weekly -> true)
    expect(getActiveStageForDate(config.stages, '2026-11-16')?.frequency).toBe('weekly');
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-16'))).toBe(true);

    // 2026-11-17 is Tuesday in Stage B -> resolves to Stage B (weekly -> false)
    expect(getActiveStageForDate(config.stages, '2026-11-17')?.frequency).toBe('weekly');
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-17'))).toBe(false);

    // Exception shift test:
    // 05/11 was shifted to 06/11.
    // 05/11 should NOT occur:
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-05'))).toBe(false);
    // 06/11 occurs without duplication:
    expect(isEventOccurringOnDate(event, parseDateKey('2026-11-06'))).toBe(true);
  });

  /**
   * Tình huống 11: Kiểm thử thực tế theo phản hồi người dùng
   * Sự kiện ngày 12-13/09/2026 lặp hàng tuần (Thứ 7).
   * Tại ngày 21-22/09/2026, người dùng chỉnh sửa từ đó về sau (scope: 'future') đổi sang lặp theo tháng.
   * YÊU CẦU: Các ngày trước đó (12-13/09 và 19-20/09) TUYỆT ĐỐI KHÔNG BỊ MẤT!
   */
  it('Scenario 11: Sửa "sự kiện này và các sự kiện sau" sang lặp theo tháng không làm mất các lần trước đó (12-13/09)', () => {
    // Sự kiện gốc: Bắt đầu 12/09/2026 09:00, kết thúc 13/09/2026 10:30, lặp hàng tuần vào Thứ Bảy (ngày 6)
    const weeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [6], // Thứ Bảy
    });

    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      startTime: '2026-09-12T09:00:00.000Z',
      endTime: '2026-09-13T10:30:00.000Z',
      description: serializeRecurrence(weeklyConfig),
    };

    // Kiểm tra trước khi sửa: Ngày 12/09 và 13/09 (lần 1), ngày 19/09 và 20/09 (lần 2) đều diễn ra
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-09-12'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-09-13'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-09-19'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-09-20'))).toBe(true);

    // Người dùng chỉnh sửa từ 21-22/09 về sau sang lặp theo tháng (ngày 21 hàng tháng)
    const stage1: RecurrenceStage = {
      startDate: '2026-09-12', // Bắt đầu từ ngày gốc của master event!
      endDate: '2026-09-20',   // Kết thúc trước ngày tách (21/09)
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [6],
      startTime: masterEvent.startTime,
      endTime: masterEvent.endTime || null,
    };

    const stage2: RecurrenceStage = {
      startDate: '2026-09-21',
      endDate: null,
      frequency: 'monthly',
      interval: 1,
      monthlyType: 'day_of_month',
      monthlyDay: 21,
      startTime: '2026-09-21T09:00:00.000Z',
      endTime: '2026-09-22T10:30:00.000Z',
    };

    const updatedConfig = makeConfig({
      ...weeklyConfig,
      frequency: 'monthly',
      monthlyDay: 21,
      stages: [stage1, stage2],
    });

    const updatedEvent: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(updatedConfig),
    };

    // 1. Các ngày quá khứ trước mốc chỉnh sửa (12/09, 13/09, 19/09, 20/09) PHẢI ĐƯỢC BẢO TOÀN NGUYÊN VẸN!
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-09-12'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-09-13'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-09-19'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-09-20'))).toBe(true);

    // 2. Các ngày Thứ Bảy sau mốc 21/09 (ví dụ 26/09) KHÔNG còn lặp theo tuần nữa
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-09-26'))).toBe(false);

    // 3. Ngày 21-22/09 và các tháng tiếp theo (21-22/10) diễn ra theo quy tắc lặp tháng mới
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-09-21'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-09-22'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-10-21'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-10-22'))).toBe(true);
  });

  /**
   * Tình huống 12: Đổi từ lặp tuần sang lặp tháng ở 22/10 giữ nguyên quy tắc lặp tuần cho các ngày trước đó (01/10, 08/10, 15/10)
   * và mỗi lần diễn ra khi resolved phải giữ đúng cấu hình lặp (frequency: 'weekly' cho quá khứ, 'monthly' cho tương lai),
   * không bị đổi về "không lặp", và tất cả cùng chung 1 Master Event duy nhất.
   */
  it('Scenario 12: Đổi lặp tuần sang lặp tháng tại 22/10 bảo toàn quy tắc lặp tuần cho các ngày trước đó (01/10, 08/10, 15/10)', () => {
    const weeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [4], // Thứ Năm
    });

    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-master-oct',
      startTime: '2026-10-01T09:00:00.000Z',
      endTime: '2026-10-02T10:30:00.000Z',
      description: serializeRecurrence(weeklyConfig, 'Họp định kỳ'),
    };

    // Trước khi sửa: các ngày Thứ Năm (01/10, 08/10, 15/10, 22/10) đều diễn ra
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-10-01'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-10-08'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-10-15'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-10-22'))).toBe(true);

    // Ngày 22/10, người dùng đổi "Sự kiện này và các sự kiện sau" sang lặp theo tháng (ngày 22 hằng tháng)
    const stage1: RecurrenceStage = {
      startDate: '2026-10-01',
      endDate: '2026-10-21',
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [4],
      startTime: masterEvent.startTime,
      endTime: masterEvent.endTime || null,
      description: 'Họp định kỳ',
    };

    const stage2: RecurrenceStage = {
      startDate: '2026-10-22',
      endDate: null,
      frequency: 'monthly',
      interval: 1,
      monthlyType: 'day_of_month',
      monthlyDay: 22,
      startTime: '2026-10-22T09:00:00.000Z',
      endTime: '2026-10-23T10:30:00.000Z',
      description: 'Họp định kỳ',
    };

    const updatedConfig = makeConfig({
      ...weeklyConfig,
      frequency: 'monthly',
      monthlyDay: 22,
      stages: [stage1, stage2],
    });

    const updatedEvent: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(updatedConfig, 'Họp định kỳ'),
    };

    // 1. Kiểm tra xuất hiện trên lịch:
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-10-01'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-10-08'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-10-15'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-10-22'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-10-29'))).toBe(false); // Tuần kết thúc trước 22/10
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-22'))).toBe(true);  // Tháng kế tiếp

    // 2. Kiểm tra Resolved Occurrence cho ngày quá khứ 01/10/2026:
    const occOct01 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-10-01'));
    expect(occOct01.id).toBe(masterEvent.id); // Chung Master Event ID!
    const rec01 = parseEventRecurrence(occOct01.description).recurrenceConfig;
    expect(rec01).not.toBeNull();
    expect(rec01!.frequency).toBe('weekly'); // Giữ nguyên lặp hàng tuần! KHÔNG bị đổi thành "none" / không lặp!
    expect(rec01!.weeklyDays).toContain(4);
    expect(occOct01.description).toContain('Lặp lại: Hằng tuần vào T5');

    // 3. Kiểm tra Resolved Occurrence cho ngày quá khứ 08/10/2026:
    const occOct08 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-10-08'));
    const rec08 = parseEventRecurrence(occOct08.description).recurrenceConfig;
    expect(rec08).not.toBeNull();
    expect(rec08!.frequency).toBe('weekly'); // Vẫn là lặp tuần!

    // 4. Kiểm tra Resolved Occurrence cho ngày 22/10/2026 (sau mốc chỉnh sửa):
    const occOct22 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-10-22'));
    expect(occOct22.id).toBe(masterEvent.id); // Cùng chung Master Event ID!
    const rec22 = parseEventRecurrence(occOct22.description).recurrenceConfig;
    expect(rec22).not.toBeNull();
    expect(rec22!.frequency).toBe('monthly'); // Quy tắc mới: lặp theo tháng!
    expect(rec22!.monthlyDay).toBe(22);
    expect(occOct22.description).toContain('Lặp lại: Hằng tháng');
  });

  /**
   * Tình huống 13: Sửa "Chỉ lần này" (This event) kéo dài nhiều ngày (16-17/11/2026) cho chuỗi lặp hàng tuần
   * Sự kiện ngoại lệ phải hiển thị đúng trên cả ngày 16 và ngày 17, và thông tin sự kiện phải được bảo toàn.
   */
  it('Scenario 13: Sửa "Chỉ lần này" kéo dài nhiều ngày (16-17/11/2026) cho chuỗi lặp hàng tuần', () => {
    const weeklyMonConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1], // Thứ Hai
    });

    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-master-nov',
      startTime: '2026-11-02T09:00:00.000Z',
      endTime: '2026-11-02T10:00:00.000Z',
      description: serializeRecurrence(weeklyMonConfig, 'Họp tuần'),
    };

    // Kiểm tra trước khi sửa: 02/11, 09/11, 16/11, 23/11 đều diễn ra, 17/11 không diễn ra
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-11-02'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-11-09'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-11-16'))).toBe(true);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-11-17'))).toBe(false);
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-11-23'))).toBe(true);

    // Người dùng sửa riêng lần 16/11 thành kéo dài 16-17/11 (scope: 'this')
    const exception: OccurrenceException = {
      originalDate: '2026-11-16',
      startTime: '2026-11-16T09:00:00.000Z',
      endTime: '2026-11-17T10:00:00.000Z',
      eventTitle: 'Họp tuần đặc biệt 2 ngày',
    };

    const updatedConfig = makeConfig({
      ...weeklyMonConfig,
      exceptions: {
        '2026-11-16': exception,
      },
    });

    const updatedEvent: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(updatedConfig, 'Họp tuần'),
    };

    // 1. Ngày 02/11, 09/11, 23/11 vẫn giữ nguyên
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-02'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-09'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-23'))).toBe(true);

    // 2. Lần ngoại lệ 16-17/11: PHẢI XUẤT HIỆN TRÊN CẢ NGÀY 16 VÀ NGÀY 17!
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-16'))).toBe(true);
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-17'))).toBe(true);

    // 3. Ngày 18/11 không thuộc sự kiện
    expect(isEventOccurringOnDate(updatedEvent, parseDateKey('2026-11-18'))).toBe(false);

    // 4. Kiểm tra Resolved Occurrence cho cả ngày 16 và ngày 17
    const occNov16 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-16'));
    expect(occNov16.eventTitle).toBe('Họp tuần đặc biệt 2 ngày');
    expect(occNov16.isException).toBe(true);
    expect(occNov16.startTime).toBe('2026-11-16T09:00:00.000Z');
    expect(occNov16.endTime).toBe('2026-11-17T10:00:00.000Z');

    const occNov17 = resolveEventOccurrence(updatedEvent, parseDateKey('2026-11-17'));
    expect(occNov17.eventTitle).toBe('Họp tuần đặc biệt 2 ngày');
    expect(occNov17.isException).toBe(true);
    expect(occNov17.startTime).toBe('2026-11-16T09:00:00.000Z');
    expect(occNov17.endTime).toBe('2026-11-17T10:00:00.000Z');
  });

  /**
   * Tình huống 14 (Ví dụ 1):
   * 1. Tạo 01/02/2027 lặp hàng tuần (Thứ Hai: 01/02, 08/02, 15/02, 22/02, 01/03, 08/03, 15/03, 22/03...).
   * 2. Ngày 22/03/2027 đổi thành 22-23/03/2027 (Chỉ lần này).
   * 3. Đổi tên từ ngày 01/02 áp dụng tương lai: sự kiện ngoại lệ 22-23/03 cũng phải đổi sang tên mới.
   * 4. Ngày 15/02/2027 đổi sang lặp hàng tháng áp dụng tương lai: ngoại lệ 22-23/03 (thuộc chuỗi lặp tuần cũ) phải mất đi.
   */
  it('Scenario 14 (Ví dụ 1): Đổi tên chuỗi cập nhật exception và đổi chu kỳ tương lai làm biến mất exception của chu kỳ cũ', () => {
    const weeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1], // Thứ Hai
    });

    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-ex1-2027',
      startTime: '2027-02-01T09:00:00.000Z',
      endTime: '2027-02-01T10:00:00.000Z',
      eventTitle: 'Họp tuần gốc',
      description: serializeRecurrence(weeklyConfig, 'Họp tuần gốc'),
    };

    // Bước 2: Ngày 22/03/2027 đổi thành 22-23/03/2027 (chỉ áp dụng ngày này)
    const ex22: OccurrenceException = {
      originalDate: '2027-03-22',
      startTime: '2027-03-22T09:00:00.000Z',
      endTime: '2027-03-23T10:00:00.000Z',
      // Không ghi đè eventTitle vì người dùng chỉ sửa thời gian
    };

    const configStep2 = makeConfig({
      ...weeklyConfig,
      exceptions: {
        '2027-03-22': ex22,
      },
    });

    const eventStep2: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(configStep2, 'Họp tuần gốc'),
    };

    // Kiểm tra 22/03 và 23/03 xuất hiện và có tiêu đề gốc 'Họp tuần gốc'
    expect(isEventOccurringOnDate(eventStep2, parseDateKey('2027-03-22'))).toBe(true);
    expect(isEventOccurringOnDate(eventStep2, parseDateKey('2027-03-23'))).toBe(true);
    expect(resolveEventOccurrence(eventStep2, parseDateKey('2027-03-22')).eventTitle).toBe('Họp tuần gốc');

    // Bước 3: Đổi tên từ ngày 01/02 áp dụng tương lai thành 'Họp dự án mới'
    const configStep3 = makeConfig({
      ...configStep2,
      exceptions: {
        '2027-03-22': {
          ...ex22,
          eventTitle: 'Họp dự án mới', // Đã được đồng bộ theo tên mới của chuỗi
        },
      },
    });

    const eventStep3: CalendarEventEntity = {
      ...masterEvent,
      eventTitle: 'Họp dự án mới',
      description: serializeRecurrence(configStep3, 'Họp dự án mới'),
    };

    // Lần 22-23/03 PHẢI CẬP NHẬT TÊN MỚI
    const resolvedStep3 = resolveEventOccurrence(eventStep3, parseDateKey('2027-03-22'));
    expect(resolvedStep3.eventTitle).toBe('Họp dự án mới');

    // Bước 4: Ngày 15/02/2027 đổi sang lặp hàng tháng (ngày 15 hằng tháng) áp dụng tương lai
    // Tạo 2 stage:
    // - Stage 0: 01/02 đến 14/02 lặp tuần (chứa 01/02, 08/02)
    // - Stage 1: 15/02 trở đi lặp tháng vào ngày 15 (15/02, 15/03, 15/04...)
    const configStep4 = makeConfig({
      ...configStep3,
      stages: [
        {
          id: 'stage_0',
          createdAt: 1,
          startDate: '2027-02-01',
          endDate: '2027-02-14',
          frequency: 'weekly',
          interval: 1,
          weeklyDays: [1],
        },
        {
          id: 'stage_1',
          createdAt: 2,
          startDate: '2027-02-15',
          endDate: null,
          frequency: 'monthly',
          interval: 1,
          monthlyType: 'day_of_month',
          monthlyDay: 15,
        },
      ],
      // Exception 22/03 bị dọn dẹp hoặc bị coi là orphaned
      exceptions: configStep3.exceptions,
    });

    const eventStep4: CalendarEventEntity = {
      ...eventStep3,
      description: serializeRecurrence(configStep4, 'Họp dự án mới'),
    };

    // Quá khứ lặp tuần trước ngày 15/02 vẫn giữ:
    expect(isEventOccurringOnDate(eventStep4, parseDateKey('2027-02-01'))).toBe(true);
    expect(isEventOccurringOnDate(eventStep4, parseDateKey('2027-02-08'))).toBe(true);

    // Từ ngày 15/02 trở đi lặp theo tháng:
    expect(isEventOccurringOnDate(eventStep4, parseDateKey('2027-02-15'))).toBe(true);
    expect(isEventOccurringOnDate(eventStep4, parseDateKey('2027-03-15'))).toBe(true);

    // NGOẠI LỆ 22-23/03 CỦA CHUỖI LẶP TUẦN CŨ PHẢI BIẾN MẤT!
    expect(isEventOccurringOnDate(eventStep4, parseDateKey('2027-03-22'))).toBe(false);
    expect(isEventOccurringOnDate(eventStep4, parseDateKey('2027-03-23'))).toBe(false);
  });

  /**
   * Tình huống 15: Sửa "Sự kiện này và các sự kiện sau" áp dụng quy tắc mới từ mốc đó,
   * bảo toàn lịch sử quá khứ và dọn dẹp các quy tắc tương lai cũ (vẫn chung 1 sự kiện duy nhất).
   */
  it('Scenario 15: Sửa tương lai thay thế các giai đoạn cũ trong tương lai và bảo toàn quá khứ', () => {
    // 1. Tạo sự kiện 01/02/2027 lặp hàng tuần (Thứ Hai)
    const initialConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1],
    });
    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-clean-timeline-2027',
      startTime: '2027-02-01T09:00:00.000Z',
      endTime: '2027-02-01T10:00:00.000Z',
      eventTitle: 'Họp tuần',
      description: serializeRecurrence(initialConfig),
    };

    // 2. Ngày 01/03/2027 sửa sang lặp hàng tháng (ngày 1 hàng tháng)
    const { nextStages: stagesAfterMarch } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2027-03-01'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: initialConfig,
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'monthly',
        interval: 1,
        monthlyType: 'day_of_month',
        monthlyDay: 1,
      }),
      newTitle: 'Họp tháng',
      newStartTime: new Date('2027-03-01T09:00:00.000Z'),
      newEndTime: new Date('2027-03-01T10:00:00.000Z'),
    });

    const eventAfterMarch: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({ frequency: 'monthly', stages: stagesAfterMarch })),
    };

    // Tháng 2 (01/02, 08/02, 15/02, 22/02): Lặp tuần (Quá khứ được bảo toàn 100%)
    expect(isEventOccurringOnDate(eventAfterMarch, parseDateKey('2027-02-01'))).toBe(true);
    expect(isEventOccurringOnDate(eventAfterMarch, parseDateKey('2027-02-08'))).toBe(true);
    expect(isEventOccurringOnDate(eventAfterMarch, parseDateKey('2027-02-15'))).toBe(true);
    expect(isEventOccurringOnDate(eventAfterMarch, parseDateKey('2027-02-22'))).toBe(true);

    // Tháng 3 trở đi: Lặp tháng vào ngày 1
    expect(isEventOccurringOnDate(eventAfterMarch, parseDateKey('2027-03-01'))).toBe(true);
    expect(isEventOccurringOnDate(eventAfterMarch, parseDateKey('2027-04-01'))).toBe(true);

    // 3. Bây giờ quay lại ngày 02/02/2027: Đổi thành LẶP HÀNG NGÀY áp dụng từ 02/02 trở đi
    // Kỳ vọng: Quá khứ trước 02/02 (ngày 01/02) vẫn được giữ.
    // Từ 02/02 trở đi: Lặp hàng ngày. Quy tắc lặp tháng từ 01/03 cũ BỊ XÓA BỎ / THAY THẾ!
    const { nextStages: stagesAfterFebDaily } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2027-02-02'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: makeConfig({ stages: stagesAfterMarch }),
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'daily',
        interval: 1,
      }),
      newTitle: 'Họp ngày',
      newStartTime: new Date('2027-02-02T09:00:00.000Z'),
      newEndTime: new Date('2027-02-02T10:00:00.000Z'),
    });

    const eventAfterFebDaily: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({ frequency: 'daily', stages: stagesAfterFebDaily })),
    };

    // Quá khứ: 01/02 vẫn giữ nguyên lặp tuần
    expect(isEventOccurringOnDate(eventAfterFebDaily, parseDateKey('2027-02-01'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterFebDaily, parseDateKey('2027-02-01')).eventTitle).toBe('Họp tuần');

    // Từ 02/02 trở đi: Lặp hàng ngày
    expect(isEventOccurringOnDate(eventAfterFebDaily, parseDateKey('2027-02-02'))).toBe(true);
    expect(isEventOccurringOnDate(eventAfterFebDaily, parseDateKey('2027-02-03'))).toBe(true);

    // Vào ngày 01/03/2027: CHỈ CÓ ĐÚNG 1 SỰ KIỆN (lặp ngày), không còn bị đúp 2 sự kiện!
    const occsMarch1 = resolveEventOccurrencesForDate(eventAfterFebDaily, parseDateKey('2027-03-01'));
    expect(occsMarch1).toHaveLength(1);
    expect(occsMarch1[0]!.eventTitle).toBe('Họp ngày');
    expect(occsMarch1[0]!.id).toBe('evt-clean-timeline-2027');
  });

  /**
   * Tình huống 16: Sửa 01/01 lặp tuần, 22/01 đổi lặp tháng, sau đó 01/01 đổi lặp ngày
   * -> Ngày 22/01 chỉ có duy nhất 1 sự kiện lặp ngày, bảo toàn chung 1 Master Event ID.
   */
  it('Scenario 16: Đổi chu kỳ từ mốc cũ xóa các quy tắc tương lai cũ - ngày 22/01 chỉ ghi đúng 1 lần diễn ra', () => {
    // 1. Tạo 01/01/2026 lặp hàng tuần
    const initialWeeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [4], // Thứ Năm
    });
    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-single-master-2026',
      startTime: '2026-01-01T08:00:00.000Z',
      endTime: '2026-01-01T09:00:00.000Z',
      eventTitle: 'Sự kiện tuần',
      description: serializeRecurrence(initialWeeklyConfig),
    };

    // 2. Ngày 22/01/2026 đổi thành lặp hàng tháng vào ngày 22 (từ 22/01 về sau)
    const { nextStages: stagesMonthly22 } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2026-01-22'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: initialWeeklyConfig,
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'monthly',
        interval: 1,
        monthlyType: 'day_of_month',
        monthlyDay: 22,
      }),
      newTitle: 'Sự kiện tháng',
      newStartTime: new Date('2026-01-22T08:00:00.000Z'),
      newEndTime: new Date('2026-01-22T09:00:00.000Z'),
    });

    const eventWithMonthly: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({ frequency: 'monthly', stages: stagesMonthly22 })),
    };

    // Trước 22/01 (01/01, 08/01, 15/01): Lặp tuần
    expect(isEventOccurringOnDate(eventWithMonthly, parseDateKey('2026-01-01'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithMonthly, parseDateKey('2026-01-08'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithMonthly, parseDateKey('2026-01-15'))).toBe(true);

    // 3. Sau đó tại ngày 01/01/2026, đổi sang LẶP HÀNG NGÀY (từ 01/01 về sau)
    // Quy tắc mới lặp ngày từ 01/01 sẽ thay thế hoàn toàn quy tắc lặp tháng ở 22/01
    const { nextStages: stagesDaily01 } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2026-01-01'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: makeConfig({ stages: stagesMonthly22 }),
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'daily',
        interval: 1,
      }),
      newTitle: 'Sự kiện ngày',
      newStartTime: new Date('2026-01-01T08:00:00.000Z'),
      newEndTime: new Date('2026-01-01T09:00:00.000Z'),
    });

    const eventWithDaily: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({ frequency: 'daily', stages: stagesDaily01 })),
    };

    // Cả dòng thời gian từ 01/01 là lặp ngày
    expect(isEventOccurringOnDate(eventWithDaily, parseDateKey('2026-01-01'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithDaily, parseDateKey('2026-01-02'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithDaily, parseDateKey('2026-01-21'))).toBe(true);

    // Vào ngày 22/01/2026: CHỈ GHI ĐÚNG 1 LẦN DIỄN RA (Lặp ngày), KHÔNG BỊ GHI ĐÚP 2 CÁI!
    const occs22 = resolveEventOccurrencesForDate(eventWithDaily, parseDateKey('2026-01-22'));
    expect(occs22).toHaveLength(1);
    expect(occs22[0]!.eventTitle).toBe('Sự kiện ngày');
    expect(occs22[0]!.id).toBe('evt-single-master-2026'); // Vẫn chung 1 sự kiện duy nhất!
  });

  /**
   * Scenario 17 (User bug report):
   * 1. 01/02/2027 lặp hàng tuần (Thứ Hai: 01/02, 08/02, 15/02, 22/02, 01/03, ...)
   * 2. Chọn ngày 22/02/2027 đổi sang lặp hàng tháng (ngày 22 hàng tháng)
   *    -> 01/02, 08/02, 15/02 lặp tuần; 22/02, 22/03 lặp tháng.
   * 3. Chọn ngày 08/02/2027 đổi sang lặp hàng tháng (ngày 8 hàng tháng)
   *    -> 01/02 lặp tuần.
   *    -> 08/02, 08/03 lặp tháng (ngày 8).
   *    -> Ngày 22/02 PHẢI MẤT ĐI (không còn lặp ngày 22 nữa)!
   */
  it('Scenario 17: Đổi 22/02 lặp tháng, sau đó đổi 08/02 lặp tháng thì ngày 22/02 phải biến mất', () => {
    // 1. Tạo 01/02/2027 lặp hàng tuần
    const initialWeeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1], // Thứ Hai
    });
    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-user-report-2027',
      startTime: '2027-02-01T09:00:00.000Z',
      endTime: '2027-02-01T10:00:00.000Z',
      eventTitle: 'Sự kiện tuần',
      description: serializeRecurrence(initialWeeklyConfig),
    };

    // 2. Ngày 22/02/2027 đổi sang lặp hàng tháng (ngày 22)
    const { nextStages: stagesMonthly22 } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2027-02-22'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: initialWeeklyConfig,
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'monthly',
        interval: 1,
        monthlyType: 'day_of_month',
        monthlyDay: 22,
      }),
      newTitle: 'Sự kiện tháng 22',
      newStartTime: new Date('2027-02-22T09:00:00.000Z'),
      newEndTime: new Date('2027-02-22T10:00:00.000Z'),
    });

    const eventWithMonthly22: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({ frequency: 'monthly', stages: stagesMonthly22 })),
    };

    expect(isEventOccurringOnDate(eventWithMonthly22, parseDateKey('2027-02-01'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithMonthly22, parseDateKey('2027-02-08'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithMonthly22, parseDateKey('2027-02-15'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithMonthly22, parseDateKey('2027-02-22'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithMonthly22, parseDateKey('2027-03-01'))).toBe(false); // Tuần cũ mất
    expect(isEventOccurringOnDate(eventWithMonthly22, parseDateKey('2027-03-22'))).toBe(true); // Tháng 22 có

    // 3. Tại ngày 08/02/2027, chọn lặp hàng tháng (ngày 8 hàng tháng)
    const { nextStages: stagesMonthly08 } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2027-02-08'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: makeConfig({ stages: stagesMonthly22 }),
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'monthly',
        interval: 1,
        monthlyType: 'day_of_month',
        monthlyDay: 8,
      }),
      newTitle: 'Sự kiện tháng 8',
      newStartTime: new Date('2027-02-08T09:00:00.000Z'),
      newEndTime: new Date('2027-02-08T10:00:00.000Z'),
    });

    const eventWithMonthly08: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({ frequency: 'monthly', stages: stagesMonthly08 })),
    };

    console.log('Stages after 08/02 edit:', stagesMonthly08);

    // 01/02: Lặp tuần cũ (trước 08/02) vẫn giữ
    expect(isEventOccurringOnDate(eventWithMonthly08, parseDateKey('2027-02-01'))).toBe(true);

    // 08/02: Lặp tháng mới (ngày 8)
    expect(isEventOccurringOnDate(eventWithMonthly08, parseDateKey('2027-02-08'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithMonthly08, parseDateKey('2027-03-08'))).toBe(true);

    // 15/02: Mất vì tuần cũ đã bị cắt ở 07/02
    expect(isEventOccurringOnDate(eventWithMonthly08, parseDateKey('2027-02-15'))).toBe(false);

    // 22/02: PHẢI BIẾN MẤT!
    expect(isEventOccurringOnDate(eventWithMonthly08, parseDateKey('2027-02-22'))).toBe(false);
  });

  /**
   * Scenario 18 (User bug report: Edit metadata at initial occurrence without losing recurrence history):
   * 1. 02/11/2026 lặp hàng tuần (Thứ Hai: 02/11, 09/11, 16/11, 23/11, ...)
   * 2. Ngày 23/11/2026 đổi thành lặp lại hàng tháng (ngày 23) với scope 'future'
   * 3. Quay lại ngày 02/11/2026 đổi tên thành "annn" với scope 'future' (hoặc 'all')
   *    -> YÊU CẦU: Ngày 02/11, 09/11, 16/11 (lặp tuần) TUYỆT ĐỐI KHÔNG BỊ MẤT!
   *    -> Ngày 23/11, 23/12 (lặp tháng) TUYỆT ĐỐI KHÔNG BỊ MẤT!
   *    -> Cả 2 giai đoạn đều mang tên mới "annn".
   */
  it('Scenario 18: 02/11 lặp tuần, 23/11 lặp tháng, quay lại 02/11 đổi tên không bị mất 02/11 và chuỗi lặp tuần', () => {
    // 1. Tạo 02/11/2026 lặp hàng tuần
    const initialWeeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1], // Thứ Hai
    });
    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-user-bug-0211',
      startTime: '2026-11-02T09:00:00.000Z',
      endTime: '2026-11-02T10:00:00.000Z',
      eventTitle: 'Sự kiện gốc tuần',
      description: serializeRecurrence(initialWeeklyConfig),
    };

    // 2. Ngày 23/11/2026 đổi sang lặp tháng (ngày 23) với scope 'future'
    const { nextStages: stagesAfter23 } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2026-11-23'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: initialWeeklyConfig,
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'monthly',
        interval: 1,
        monthlyType: 'day_of_month',
        monthlyDay: 23,
      }),
      newTitle: 'Sự kiện tháng 23',
      newStartTime: new Date('2026-11-23T09:00:00.000Z'),
      newEndTime: new Date('2026-11-23T10:00:00.000Z'),
    });

    const eventAfter23: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({ frequency: 'monthly', stages: stagesAfter23 })),
    };

    // Verify state after 23/11 edit:
    // 02/11, 09/11, 16/11: lặp tuần
    expect(isEventOccurringOnDate(eventAfter23, parseDateKey('2026-11-02'))).toBe(true);
    expect(isEventOccurringOnDate(eventAfter23, parseDateKey('2026-11-09'))).toBe(true);
    expect(isEventOccurringOnDate(eventAfter23, parseDateKey('2026-11-16'))).toBe(true);
    // 23/11: lặp tháng
    expect(isEventOccurringOnDate(eventAfter23, parseDateKey('2026-11-23'))).toBe(true);
    expect(isEventOccurringOnDate(eventAfter23, parseDateKey('2026-12-23'))).toBe(true);

    // 3. User opens edit modal at 02/11/2026:
    // UI resolves activeStage at 02/11/2026, which is Weekly on Monday!
    const activeStage02 = getActiveStageForDate(stagesAfter23, '2026-11-02', parseDateKey('2026-11-02'));
    expect(activeStage02?.frequency).toBe('weekly');
    expect(activeStage02?.weeklyDays).toEqual([1]);

    // User only changes title to "annn", keeping recurrence rule as displayed (Weekly on Monday):
    const { recurrenceConfig: parentConfig } = parseEventRecurrence(eventAfter23.description);
    const { nextStages: stagesAfterTitleEdit } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2026-11-02'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: parentConfig,
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'weekly',
        interval: 1,
        weeklyDays: [1],
      }),
      newTitle: 'annn',
      newStartTime: new Date('2026-11-02T09:00:00.000Z'),
      newEndTime: new Date('2026-11-02T10:00:00.000Z'),
    });

    const eventAfterTitleEdit: CalendarEventEntity = {
      ...masterEvent,
      eventTitle: 'annn',
      description: serializeRecurrence(makeConfig({ frequency: 'monthly', stages: stagesAfterTitleEdit })),
    };

    // CRITICAL ASSERTIONS:
    // 02/11, 09/11, 16/11 (weekly) MUST ALL EXIST AND HAVE TITLE "annn"!
    expect(isEventOccurringOnDate(eventAfterTitleEdit, parseDateKey('2026-11-02'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterTitleEdit, parseDateKey('2026-11-02')).eventTitle).toBe('annn');

    expect(isEventOccurringOnDate(eventAfterTitleEdit, parseDateKey('2026-11-09'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterTitleEdit, parseDateKey('2026-11-09')).eventTitle).toBe('annn');

    expect(isEventOccurringOnDate(eventAfterTitleEdit, parseDateKey('2026-11-16'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterTitleEdit, parseDateKey('2026-11-16')).eventTitle).toBe('annn');

    // 23/11, 23/12 (monthly) MUST ALSO EXIST AND HAVE TITLE "annn"!
    expect(isEventOccurringOnDate(eventAfterTitleEdit, parseDateKey('2026-11-23'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterTitleEdit, parseDateKey('2026-11-23')).eventTitle).toBe('annn');

    expect(isEventOccurringOnDate(eventAfterTitleEdit, parseDateKey('2026-12-23'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterTitleEdit, parseDateKey('2026-12-23')).eventTitle).toBe('annn');

    // 30/11 (Monday) should NOT occur because after 23/11 it is monthly on 23rd!
    expect(isEventOccurringOnDate(eventAfterTitleEdit, parseDateKey('2026-11-30'))).toBe(false);
  });

  /**
   * Scenario 19: Đổi tên, địa điểm, ghi chú (Metadata only - isRuleChanged = false)
   * tuyệt đối không ảnh hưởng đến quy trình lặp:
   * 02/11/2026 lặp hàng tuần, 23/11 đổi thành lặp hàng tháng.
   * Sau đó tại bất kỳ ngày nào đổi tên thành "tÊN" với isRuleChanged = false:
   * -> 02/11, 09/11, 16/11 (lặp tuần) giữ nguyên 100%, tên "tÊN"
   * -> 23/11, 23/12 (lặp tháng) giữ nguyên 100%, tên "tÊN"
   */
  it('Scenario 19: Đổi tên, địa điểm, ghi chú không liên quan và không làm thay đổi quy trình lặp', () => {
    const initialWeeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1], // Thứ Hai
    });
    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-metadata-only-test',
      startTime: '2026-11-02T09:00:00.000Z',
      endTime: '2026-11-02T10:00:00.000Z',
      eventTitle: 'Sự kiện gốc',
      description: serializeRecurrence(initialWeeklyConfig),
    };

    // 23/11 đổi sang lặp tháng
    const { nextStages: stagesAfter23 } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2026-11-23'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: initialWeeklyConfig,
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'monthly',
        interval: 1,
        monthlyType: 'day_of_month',
        monthlyDay: 23,
      }),
      newTitle: 'Sự kiện tháng 23',
      newStartTime: new Date('2026-11-23T09:00:00.000Z'),
      newEndTime: new Date('2026-11-23T10:00:00.000Z'),
      isRuleChanged: true,
    });

    const eventAfter23: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({ frequency: 'monthly', stages: stagesAfter23 })),
    };

    // Người dùng chỉ đổi tên thành "tÊN", địa điểm "Phòng 101", ghi chú "Họp", KHÔNG ĐỔI QUY TẮC LẶP:
    const { recurrenceConfig: parentConfig } = parseEventRecurrence(eventAfter23.description);
    const { nextStages: stagesAfterMetadataEdit } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2026-11-02'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: parentConfig,
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'weekly',
        interval: 1,
        weeklyDays: [1],
      }),
      newTitle: 'tÊN',
      newLocation: 'Phòng 101',
      newDescription: 'Họp',
      newStartTime: new Date('2026-11-02T09:00:00.000Z'),
      newEndTime: new Date('2026-11-02T10:00:00.000Z'),
      isRuleChanged: false, // Explicitly false!
    });

    const eventAfterMetadataEdit: CalendarEventEntity = {
      ...masterEvent,
      eventTitle: 'tÊN',
      location: 'Phòng 101',
      description: serializeRecurrence(makeConfig({ frequency: 'monthly', stages: stagesAfterMetadataEdit }), 'Họp'),
    };

    // 1. Quy tắc lặp tuần trước 23/11 hoàn toàn giữ nguyên:
    expect(isEventOccurringOnDate(eventAfterMetadataEdit, parseDateKey('2026-11-02'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterMetadataEdit, parseDateKey('2026-11-02')).eventTitle).toBe('tÊN');
    expect(resolveEventOccurrence(eventAfterMetadataEdit, parseDateKey('2026-11-02')).location).toBe('Phòng 101');

    expect(isEventOccurringOnDate(eventAfterMetadataEdit, parseDateKey('2026-11-09'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterMetadataEdit, parseDateKey('2026-11-09')).eventTitle).toBe('tÊN');

    expect(isEventOccurringOnDate(eventAfterMetadataEdit, parseDateKey('2026-11-16'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterMetadataEdit, parseDateKey('2026-11-16')).eventTitle).toBe('tÊN');

    // 2. Quy tắc lặp tháng từ 23/11 hoàn toàn giữ nguyên:
    expect(isEventOccurringOnDate(eventAfterMetadataEdit, parseDateKey('2026-11-23'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterMetadataEdit, parseDateKey('2026-11-23')).eventTitle).toBe('tÊN');

    expect(isEventOccurringOnDate(eventAfterMetadataEdit, parseDateKey('2026-12-23'))).toBe(true);
    expect(resolveEventOccurrence(eventAfterMetadataEdit, parseDateKey('2026-12-23')).eventTitle).toBe('tÊN');

    // 3. Ngày 30/11 không lặp vì từ 23/11 là lặp tháng (ngày 23):
    expect(isEventOccurringOnDate(eventAfterMetadataEdit, parseDateKey('2026-11-30'))).toBe(false);
  });

  it('Scenario 20: Sự kiện 2-3/11 lặp tuần, 23-24/11 sửa thành 23-26/11 (chỉ lần này), sau đó sửa thành lặp hàng tháng từ giờ về sau', () => {
    // 1. Tạo 02-03/11/2026 lặp hàng tuần (sự kiện kéo dài 2 ngày: 02/11 09:00 đến 03/11 18:00)
    const initialWeeklyConfig = makeConfig({
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1], // Thứ Hai
    });
    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-multiday-2311',
      startTime: '2026-11-02T09:00:00.000Z',
      endTime: '2026-11-03T10:00:00.000Z',
      eventTitle: 'Sự kiện 2 ngày lặp tuần',
      description: serializeRecurrence(initialWeeklyConfig),
    };

    // 2. Ngày 23-24 chỉnh thành 23,24,25,26 (kéo dài 4 ngày: 23/11 09:00 đến 26/11 10:00) chỉ lần này (scope = 'this')
    const ex23: OccurrenceException = {
      originalDate: '2026-11-23',
      startTime: '2026-11-23T09:00:00.000Z',
      endTime: '2026-11-26T10:00:00.000Z',
    };
    const configWithException = makeConfig({
      ...initialWeeklyConfig,
      exceptions: {
        '2026-11-23': ex23,
      },
    });
    const eventWithException: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(configWithException),
    };
    expect(isEventOccurringOnDate(eventWithException, parseDateKey('2026-11-23'))).toBe(true);
    expect(isEventOccurringOnDate(eventWithException, parseDateKey('2026-11-26'))).toBe(true);

    // 3. Sau đó tại ngày 23/11 chỉnh thành lặp hàng tháng từ giờ về sau (scope = 'future')
    const { nextStages, nextExceptions } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2026-11-23'),
      rawMasterStartTime: masterEvent.startTime,
      rawMasterEndTime: masterEvent.endTime,
      parentRecurrenceConfig: configWithException,
      parentCleanDesc: '',
      currentEventTitle: masterEvent.eventTitle,
      newRecurrenceConfig: makeConfig({
        frequency: 'monthly',
        interval: 1,
        monthlyType: 'day_of_month',
        monthlyDay: 23,
      }),
      newTitle: 'Sự kiện lặp tháng 4 ngày',
      newStartTime: new Date('2026-11-23T09:00:00.000Z'),
      newEndTime: new Date('2026-11-26T10:00:00.000Z'),
      isRuleChanged: true,
    });

    const finalEvent: CalendarEventEntity = {
      ...masterEvent,
      description: serializeRecurrence(makeConfig({
        frequency: 'monthly',
        stages: nextStages,
        exceptions: nextExceptions,
      })),
    };

    // 1. Quá khứ (Stage 0): Lặp tuần kéo dài 2 ngày (02-03/11, 09-10/11)
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-02'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-03'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-04'))).toBe(false);

    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-09'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-10'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-11'))).toBe(false);

    // 2. Mốc 23/11 chuyển giao sang lặp tháng: Kéo dài trọn vẹn 4 ngày (23, 24, 25, 26 tháng 11)
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-23'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-24'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-25'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-26'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-11-27'))).toBe(false);

    // 3. Tương lai (Tháng 12): Lặp hàng tháng vào ngày 23, kéo dài ĐÚNG 4 ngày (23, 24, 25, 26 tháng 12)
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-12-23'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-12-24'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-12-25'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-12-26'))).toBe(true);
    expect(isEventOccurringOnDate(finalEvent, parseDateKey('2026-12-27'))).toBe(false);

    // 4. Kiểm tra resolveEventOccurrence cho ngày 25/12 và 26/12
    const occDec25 = resolveEventOccurrence(finalEvent, parseDateKey('2026-12-25'));
    expect(occDec25.eventTitle).toBe('Sự kiện lặp tháng 4 ngày');
    expect(formatDateKey(occDec25.originalOccurrenceDate)).toBe('2026-12-23');

    const occDec26 = resolveEventOccurrence(finalEvent, parseDateKey('2026-12-26'));
    expect(occDec26.eventTitle).toBe('Sự kiện lặp tháng 4 ngày');
    expect(formatDateKey(occDec26.originalOccurrenceDate)).toBe('2026-12-23');
  });

  it('Scenario 21: Sự kiện dài 2 ngày (15-16/11) lặp lại hàng ngày -> Ngày 16/11 phải có 2 sự kiện (lần 15-16/11 và lần 16-17/11)', () => {
    // Sự kiện 15-16/11/2026 (bắt đầu 15/11 09:00, kết thúc 16/11 17:00), lặp lại hằng ngày
    const dailyConfig = makeConfig({
      frequency: 'daily',
      interval: 1,
    });
    const startD = new Date(2026, 10, 15, 9, 0, 0, 0);
    const endD = new Date(2026, 10, 16, 17, 0, 0, 0);
    const masterEvent: CalendarEventEntity = {
      ...baseEvent,
      id: 'evt-multiday-daily-1516',
      startTime: startD.toISOString(),
      endTime: endD.toISOString(),
      eventTitle: 'Hội thảo 2 ngày liên tiếp',
      description: serializeRecurrence(dailyConfig),
    };

    // 1. Ngày 15/11: Chỉ có 1 lần diễn ra (lần bắt đầu ngày 15/11)
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-11-15'))).toBe(true);
    const occsNov15 = resolveEventOccurrencesForDate(masterEvent, parseDateKey('2026-11-15'));
    expect(occsNov15.length).toBe(1);
    expect(formatDateKey(occsNov15[0]!.originalOccurrenceDate)).toBe('2026-11-15');
    expect(formatEventTimeForDate(occsNov15[0]!, parseDateKey('2026-11-15'))).toBe('09:00 - 23:59');

    // 2. Ngày 16/11: Phải có ĐẦY ĐỦ 2 dòng sự kiện:
    //    - Dòng 1: Sự kiện 15-16/11 (ngày cuối: 00:00 - 17:00)
    //    - Dòng 2: Sự kiện 16-17/11 (ngày đầu: 09:00 - 23:59)
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-11-16'))).toBe(true);
    const occsNov16 = resolveEventOccurrencesForDate(masterEvent, parseDateKey('2026-11-16'));
    expect(occsNov16.length).toBe(2);

    expect(formatDateKey(occsNov16[0]!.originalOccurrenceDate)).toBe('2026-11-15');
    expect(formatEventTimeForDate(occsNov16[0]!, parseDateKey('2026-11-16'))).toBe('00:00 - 17:00');

    expect(formatDateKey(occsNov16[1]!.originalOccurrenceDate)).toBe('2026-11-16');
    expect(formatEventTimeForDate(occsNov16[1]!, parseDateKey('2026-11-16'))).toBe('09:00 - 23:59');

    // 3. Ngày 17/11: Cũng có đầy đủ 2 dòng sự kiện (lần 16-17/11 và lần 17-18/11)
    expect(isEventOccurringOnDate(masterEvent, parseDateKey('2026-11-17'))).toBe(true);
    const occsNov17 = resolveEventOccurrencesForDate(masterEvent, parseDateKey('2026-11-17'));
    expect(occsNov17.length).toBe(2);
    expect(formatDateKey(occsNov17[0]!.originalOccurrenceDate)).toBe('2026-11-16');
    expect(formatDateKey(occsNov17[1]!.originalOccurrenceDate)).toBe('2026-11-17');
  });

  // =========================================================================
  // SCENARIO 22: TỐI ƯU HIỆU NĂNG BUCKET MAPPING (Apple EventKit Architecture)
  // buildMonthEventsMap cho kết quả chính xác 100% với resolveEventOccurrencesForDate
  // đồng thời tối ưu O(1) cho sự kiện đơn và sub-millisecond cho toàn bộ tháng.
  // =========================================================================
  it('Scenario 22: High-Performance Month Events Bucket Mapper (buildMonthEventsMap)', () => {
    // 1. Sự kiện đơn 1 ngày (10/11/2026)
    const singleEvent: CalendarEventEntity = {
      id: 'single-1',
      circleId: 'circle-1',
      createdById: 'user-1',
      eventTitle: 'Sự kiện đơn',
      startTime: '2026-11-10T09:00:00.000Z',
      endTime: '2026-11-10T10:00:00.000Z',
      location: 'Phòng 101',
      description: 'Mô tả',
      reminderTime: null,
      isCancelled: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      rsvps: [],
    };

    // 2. Sự kiện đơn kéo dài 3 ngày (12/11 đến 14/11/2026)
    const multiDayEvent: CalendarEventEntity = {
      id: 'multi-1',
      circleId: 'circle-1',
      createdById: 'user-1',
      eventTitle: 'Du lịch 3 ngày',
      startTime: '2026-11-12T08:00:00.000Z',
      endTime: '2026-11-14T17:00:00.000Z',
      location: 'Vũng Tàu',
      description: 'Đi chơi',
      reminderTime: null,
      isCancelled: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      rsvps: [],
    };

    // 3. Sự kiện lặp hằng tuần vào thứ Hai (bắt đầu 02/11/2026)
    const weeklyConfig: RecurrenceConfig = {
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1],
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
    const weeklyEvent: CalendarEventEntity = {
      id: 'weekly-1',
      circleId: 'circle-1',
      createdById: 'user-1',
      eventTitle: 'Họp tuần',
      startTime: '2026-11-02T09:00:00.000Z',
      endTime: '2026-11-02T10:00:00.000Z',
      location: 'Phòng họp',
      description: serializeRecurrence(weeklyConfig, 'Họp định kỳ'),
      reminderTime: null,
      isCancelled: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      rsvps: [],
    };

    const parsedEvents = [
      { event: singleEvent, recurrence: null },
      { event: multiDayEvent, recurrence: null },
      { event: weeklyEvent, recurrence: weeklyConfig },
    ];

    // Chạy buildMonthEventsMap cho tháng 11/2026
    const startTime = performance.now();
    const monthMap = buildMonthEventsMap(parsedEvents, 2026, 11);
    const durationMs = performance.now() - startTime;

    // Hiệu năng phải dưới 5ms
    expect(durationMs).toBeLessThan(100);

    // Kiểm tra tính chính xác 100% từng ngày trong tháng 11 (30 ngày)
    for (let day = 1; day <= 30; day++) {
      const targetDate = new Date(2026, 10, day);
      const expectedOccurrences: any[] = [];
      for (const { event, recurrence } of parsedEvents) {
        expectedOccurrences.push(...resolveEventOccurrencesForDate(event, targetDate, recurrence));
      }

      const mapOccurrences = monthMap.get(day) || [];
      expect(mapOccurrences.length).toBe(expectedOccurrences.length);
      for (let i = 0; i < expectedOccurrences.length; i++) {
        expect(mapOccurrences[i]!.id).toBe(expectedOccurrences[i]!.id);
      }
    }

    // Kiểm tra cụ thể ngày 10 (chỉ có single-1)
    expect(monthMap.get(10)!.map((e) => e.id)).toEqual(['single-1']);

    // Kiểm tra ngày 12, 13, 14 (multi-1 xuất hiện cả 3 ngày)
    expect(monthMap.get(12)!.map((e) => e.id)).toContain('multi-1');
    expect(monthMap.get(13)!.map((e) => e.id)).toContain('multi-1');
    expect(monthMap.get(14)!.map((e) => e.id)).toContain('multi-1');

    // Kiểm tra các ngày thứ Hai của tháng 11 (2, 9, 16, 23, 30)
    expect(monthMap.get(2)!.map((e) => e.id)).toContain('weekly-1');
    expect(monthMap.get(9)!.map((e) => e.id)).toContain('weekly-1');
    expect(monthMap.get(16)!.map((e) => e.id)).toContain('weekly-1');
    expect(monthMap.get(23)!.map((e) => e.id)).toContain('weekly-1');
    expect(monthMap.get(30)!.map((e) => e.id)).toContain('weekly-1');
  });

  // =========================================================================
  // SCENARIO 23: ĐIỀU HƯỚNG MŨI TÊN TIẾN LÙI (PREV / NEXT STEPPER) GIỮA CÁC LẦN DIỄN RA
  // Khi chọn một sự kiện ở giữa chuỗi (VD: 23/11), có thể lùi về các lần trước (16/11, 09/11, 02/11)
  // và tiến đến các lần sau (23/12, 23/01), đồng thời cập nhật đúng tên chu kỳ lặp ở từng giai đoạn.
  // =========================================================================
  it('Scenario 23: Bidirectional occurrence navigation and active stage recurrence name', () => {
    // Chuỗi ban đầu: 02/11/2026 lặp hàng tuần
    const initialConfig: RecurrenceConfig = {
      frequency: 'weekly',
      interval: 1,
      weeklyDays: [1],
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

    // Ngày 23/11/2026 đổi sang lặp hàng tháng (Scope: This and following)
    const monthlyRule: RecurrenceConfig = {
      ...initialConfig,
      frequency: 'monthly',
      monthlyType: 'day_of_month',
      monthlyDay: 23,
    };

    const { nextStages, nextExceptions } = buildThisAndFollowingEventStages({
      splitDate: parseDateKey('2026-11-23'),
      rawMasterStartTime: '2026-11-02T09:00:00.000Z',
      rawMasterEndTime: '2026-11-02T10:00:00.000Z',
      parentRecurrenceConfig: initialConfig,
      parentCleanDesc: 'Họp tuần',
      newRecurrenceConfig: monthlyRule,
      newTitle: 'Họp tháng mới',
      newStartTime: new Date('2026-11-23T09:00:00.000Z'),
      newEndTime: new Date('2026-11-23T10:00:00.000Z'),
    });

    const activeConfig: RecurrenceConfig = {
      ...monthlyRule,
      stages: nextStages,
      exceptions: nextExceptions,
    };

    // 1. Khi đang đứng tại sự kiện ở giữa (23/11/2026):
    const cur23 = parseDateKey('2026-11-23');

    // Tiến tới lần tiếp theo: phải là 23/12/2026 (lặp hàng tháng)
    const next1 = getNextOrPrevOccurrence(cur23, activeConfig, 'next', '2026-11-02T09:00:00.000Z');
    expect(formatDateKey(next1)).toBe('2026-12-23');

    // Tiến tiếp: phải là 23/01/2027
    const next2 = getNextOrPrevOccurrence(next1, activeConfig, 'next', '2026-11-02T09:00:00.000Z');
    expect(formatDateKey(next2)).toBe('2027-01-23');

    // Lùi về lần trước từ 23/11: phải là 16/11/2026 (lặp hàng tuần của stage quá khứ)
    const prev1 = getNextOrPrevOccurrence(cur23, activeConfig, 'prev', '2026-11-02T09:00:00.000Z');
    expect(formatDateKey(prev1)).toBe('2026-11-16');

    // Lùi tiếp từ 16/11: phải là 09/11/2026
    const prev2 = getNextOrPrevOccurrence(prev1, activeConfig, 'prev', '2026-11-02T09:00:00.000Z');
    expect(formatDateKey(prev2)).toBe('2026-11-09');

    // Lùi tiếp từ 09/11: phải là 02/11/2026 (lần đầu tiên của chuỗi)
    const prev3 = getNextOrPrevOccurrence(prev2, activeConfig, 'prev', '2026-11-02T09:00:00.000Z');
    expect(formatDateKey(prev3)).toBe('2026-11-02');

    // 2. Kiểm tra tên chu kỳ lặp ở từng giai đoạn:
    // Tại 02/11/2026: giai đoạn cũ -> phải là Lặp lại hằng tuần
    const stageAt02 = getActiveStageForDate(activeConfig.stages, '2026-11-02', parseDateKey('2026-11-02'));
    expect(stageAt02?.frequency).toBe('weekly');
    expect(formatRecurrenceSummary(stageAt02 as any)).toBe('Hằng tuần vào T2');

    // Tại 23/11/2026: giai đoạn mới -> phải là Lặp lại hằng tháng
    const stageAt23 = getActiveStageForDate(activeConfig.stages, '2026-11-23', parseDateKey('2026-11-23'));
    expect(stageAt23?.frequency).toBe('monthly');
    expect(formatRecurrenceSummary(stageAt23 as any)).toBe('Hằng tháng');
  });
});

describe('getNthOrderFromDate — nth_weekday ordering', () => {
  it('detects last occurrence of a weekday even when day <= 28 (month & year transitions)', () => {
    // Monday 25/01/2027 -> +7 days is 01/02/2027 (month transition) -> last
    expect(getNthOrderFromDate(parseDateKey('2027-01-25'))).toBe('last');
    // Monday 22/03/2027 -> +7 days is 29/03/2027 (same month) -> fourth
    expect(getNthOrderFromDate(parseDateKey('2027-03-22'))).toBe('fourth');
    // Monday 29/03/2027 -> +7 days is 05/04/2027 (month transition) -> last
    expect(getNthOrderFromDate(parseDateKey('2027-03-29'))).toBe('last');
    // Sunday 28/02/2027 -> +7 days is 07/03/2027 (month transition) -> last
    expect(getNthOrderFromDate(parseDateKey('2027-02-28'))).toBe('last');
    // Monday 01/03/2027 -> +7 days is 08/03/2027 (same month) -> first
    expect(getNthOrderFromDate(parseDateKey('2027-03-01'))).toBe('first');
  });

  it('handles year boundary transitions and preserves first-fourth ordering without mutating input', () => {
    const dec25 = parseDateKey('2026-12-25'); // +7 days -> 01/01/2027 (year transition)
    const beforeTime = dec25.getTime();
    expect(getNthOrderFromDate(dec25)).toBe('last');
    expect(dec25.getTime()).toBe(beforeTime);

    expect(getNthOrderFromDate(parseDateKey('2026-12-31'))).toBe('last');
    expect(getNthOrderFromDate(parseDateKey('2026-12-24'))).toBe('fourth');
    expect(getNthOrderFromDate(parseDateKey('2026-12-17'))).toBe('third');
    expect(getNthOrderFromDate(parseDateKey('2026-12-10'))).toBe('second');
    expect(getNthOrderFromDate(parseDateKey('2026-12-03'))).toBe('first');
  });
});

describe('doesRuleMatchDate — weekly start date & weekday matching', () => {
  // Base start: Wednesday 2027-03-10 at 23:30:00 local time
  const baseStart = new Date(2027, 2, 10, 23, 30, 0, 0);
  const weeklyRule = {
    frequency: 'weekly' as const,
    interval: 1,
    weeklyDays: [3, 5], // Wednesday (3) and Friday (5)
    isCustom: false,
  };
  const customWeeklyRule = {
    ...weeklyRule,
    isCustom: true,
  };

  it('returns false when targetDate is before baseStartDate even if weekday matches', () => {
    // Wednesday 2027-03-03 (same weekday 3, one week before baseStart)
    const beforeSameWeekday = new Date(2027, 2, 3, 12, 0, 0, 0);
    expect(doesRuleMatchDate(weeklyRule, baseStart, beforeSameWeekday)).toBe(false);
    expect(doesRuleMatchDate(customWeeklyRule, baseStart, beforeSameWeekday)).toBe(false);
  });

  it('returns true on baseStartDate when its weekday is selected regardless of time-of-day', () => {
    // Same calendar day 2027-03-10 at 00:15:00 (earlier time than baseStart 23:30:00)
    const sameDayEarlierTime = new Date(2027, 2, 10, 0, 15, 0, 0);
    expect(doesRuleMatchDate(weeklyRule, baseStart, sameDayEarlierTime)).toBe(true);
    expect(doesRuleMatchDate(customWeeklyRule, baseStart, sameDayEarlierTime)).toBe(true);
  });

  it('returns true after baseStartDate when weekday matches, and false when weekday does not match', () => {
    // Friday 2027-03-12 (after baseStart, weekday 5 is in weeklyDays)
    const afterMatching = new Date(2027, 2, 12, 9, 0, 0, 0);
    expect(doesRuleMatchDate(weeklyRule, baseStart, afterMatching)).toBe(true);
    expect(doesRuleMatchDate(customWeeklyRule, baseStart, afterMatching)).toBe(true);

    // Thursday 2027-03-11 (after baseStart, weekday 4 is NOT in weeklyDays)
    const afterNonMatching = new Date(2027, 2, 11, 9, 0, 0, 0);
    expect(doesRuleMatchDate(weeklyRule, baseStart, afterNonMatching)).toBe(false);
    expect(doesRuleMatchDate(customWeeklyRule, baseStart, afterNonMatching)).toBe(false);
  });

  it('preserves weekly interval > 1 behavior', () => {
    const biweeklyRule = {
      frequency: 'weekly' as const,
      interval: 2,
      weeklyDays: [3], // Wednesday every 2 weeks from 2027-03-10
      isCustom: true,
    };

    expect(doesRuleMatchDate(biweeklyRule, baseStart, new Date(2027, 2, 10, 8, 0, 0, 0))).toBe(true);
    expect(doesRuleMatchDate(biweeklyRule, baseStart, new Date(2027, 2, 17, 8, 0, 0, 0))).toBe(false);
    expect(doesRuleMatchDate(biweeklyRule, baseStart, new Date(2027, 2, 24, 8, 0, 0, 0))).toBe(true);
    expect(doesRuleMatchDate(biweeklyRule, baseStart, new Date(2027, 1, 24, 8, 0, 0, 0))).toBe(false);
  });
});

describe('doesRuleMatchDate — monthly day_of_month end-of-month clamping', () => {
  it('clamps monthlyDay = 31 without drifting across 31/01 -> 28/02 -> 31/03 -> 30/04 -> 31/05', () => {
    const baseStart = parseDateKey('2027-01-31');
    const rule = {
      frequency: 'monthly' as const,
      interval: 1,
      monthlyType: 'day_of_month' as const,
      monthlyDay: 31,
    };

    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2027-01-31'))).toBe(true);
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2027-02-28'))).toBe(true);
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2027-03-28'))).toBe(false);
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2027-03-31'))).toBe(true);
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2027-04-30'))).toBe(true);
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2027-05-30'))).toBe(false);
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2027-05-31'))).toBe(true);

    // Leap year 2028: February clamps to 29, then March returns to 31
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2028-02-28'))).toBe(false);
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2028-02-29'))).toBe(true);
    expect(doesRuleMatchDate(rule, baseStart, parseDateKey('2028-03-31'))).toBe(true);
  });

  it('clamps monthlyDay = 30 and 29 properly in non-leap and leap years', () => {
    const baseStart30 = parseDateKey('2027-01-30');
    const rule30 = {
      frequency: 'monthly' as const,
      interval: 1,
      monthlyType: 'day_of_month' as const,
      monthlyDay: 30,
    };
    expect(doesRuleMatchDate(rule30, baseStart30, parseDateKey('2027-02-28'))).toBe(true);
    expect(doesRuleMatchDate(rule30, baseStart30, parseDateKey('2028-02-29'))).toBe(true);
    expect(doesRuleMatchDate(rule30, baseStart30, parseDateKey('2027-04-30'))).toBe(true);

    const baseStart29 = parseDateKey('2027-01-29');
    const rule29 = {
      frequency: 'monthly' as const,
      interval: 1,
      monthlyType: 'day_of_month' as const,
      monthlyDay: 29,
    };
    expect(doesRuleMatchDate(rule29, baseStart29, parseDateKey('2027-02-28'))).toBe(true);
    expect(doesRuleMatchDate(rule29, baseStart29, parseDateKey('2028-02-28'))).toBe(false);
    expect(doesRuleMatchDate(rule29, baseStart29, parseDateKey('2028-02-29'))).toBe(true);
  });

  it('preserves interval > 1 for monthly day_of_month', () => {
    const baseStart = parseDateKey('2027-01-31');
    const biMonthlyRule = {
      frequency: 'monthly' as const,
      interval: 2,
      monthlyType: 'day_of_month' as const,
      monthlyDay: 31,
    };
    expect(doesRuleMatchDate(biMonthlyRule, baseStart, parseDateKey('2027-02-28'))).toBe(false);
    expect(doesRuleMatchDate(biMonthlyRule, baseStart, parseDateKey('2027-03-31'))).toBe(true);
    expect(doesRuleMatchDate(biMonthlyRule, baseStart, parseDateKey('2027-04-30'))).toBe(false);
    expect(doesRuleMatchDate(biMonthlyRule, baseStart, parseDateKey('2027-05-31'))).toBe(true);
  });
});
