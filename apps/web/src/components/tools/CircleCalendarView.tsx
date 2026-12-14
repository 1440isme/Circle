'use client';

import { LoadingIndicator } from '../ui/LoadingIndicator';
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  MapPin,
  Trash2,
  Pencil,
  Ban,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Bell,
  Loader2,
  CalendarDays,
  Repeat,
  Share2,
  Info,
  RotateCcw,
  ArrowRight,
  AlignLeft,
  Check,
  HelpCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '../../lib/socket';
import { EventLocationDisplay } from './EventLocationDisplay';
import { LocationSearchInput } from './LocationSearchInput';
import { CustomDateTimePicker } from './CustomDateTimePicker';
import { CustomRecurrenceModal } from './CustomRecurrenceModal';
import { useAuth } from '../../context/AuthContext';

const CircleEventDetailModal = dynamic(
  () => import('./CircleEventDetailModal').then((m) => m.CircleEventDetailModal),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-circle-primary border-t-transparent" />
      </div>
    ),
  },
);
import { Pill, PillGroup, PillSegment } from '../ui/Pill';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import {
  useCalendarEventsQuery,
  useCreateCalendarEventMutation,
  useCancelCalendarEventMutation,
  useDeleteCalendarEventMutation,
  useUpdateCalendarEventMutation,
  useRespondEventRsvpMutation,
  useShareCalendarEventToChatMutation,
  TOOLS_KEYS,
} from '../../hooks/use-circle-tools';
import { CalendarEventEntity, CalendarEventType, EventRsvpStatus } from '@circle/types';
import {
  RecurrenceFrequency,
  RecurrenceConfig,
  RecurrenceStage,
  formatDateKey,
  formatDateOnly,
  parseDateKey,
  getActiveStageForDate,
  getWeekdayNumber,
  getDefaultWeeklyDays,
  getNthOrderFromDate,
  formatRecurrenceSummary,
  createDefaultRecurrenceConfig,
  serializeRecurrence,
  parseEventRecurrence,
  isEventOccurringOnDate,
  resolveEventOccurrence,
  resolveEventOccurrencesForDate,
  buildThisAndFollowingEventStages,
  formatEventTimeForDate,
  isRecurrenceRuleChanged,
  buildMonthEventsMap,
  type CalendarEventOccurrence, locales, getUiExt } from '@circle/shared';

interface CircleCalendarViewProps {
  circleId: string;
}

export const CircleCalendarView: React.FC<CircleCalendarViewProps> = ({ circleId }) => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const setActiveCircleView = useCircleStore((s) => s.setActiveCircleView);
  const targetCalendarDate = useCircleStore((s) => s.targetCalendarDate);
  const targetCalendarEventId = useCircleStore((s) => s.targetCalendarEventId);

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [calendarType, setCalendarType] = useState<CalendarEventType>(CalendarEventType.EVENT);
  const [isAllDay, setIsAllDay] = useState(false);

  const now = new Date();
  const formatToLocalDateTimeInput = (date: Date, hours = 0, minutes = 0) => {
    const d = new Date(date);
    d.setHours(hours, minutes, 0, 0);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day}T${h}:${min}`;
  };

  // Form states matching web style (mặc định 06:00 đến 23:59)
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [startTime, setStartTime] = useState(() => formatToLocalDateTimeInput(now, 6, 0));
  const [endTime, setEndTime] = useState(() => formatToLocalDateTimeInput(now, 23, 59));
  const [reminderMinutes, setReminderMinutes] = useState('15');

  const [recurrenceConfig, setRecurrenceConfig] = useState<RecurrenceConfig>(() =>
    createDefaultRecurrenceConfig(new Date())
  );
  const [isRecurrenceModified, setIsRecurrenceModified] = useState(false);

  // Dedicated Scope & Modal States
  const [editingEvent, setEditingEvent] = useState<CalendarEventEntity | null>(null);
  const [editingOccurrenceDate, setEditingOccurrenceDate] = useState<Date | null>(null);

  const hasRecurrenceRuleChanged = useMemo(() => {
    if (!editingEvent) return isRecurrenceModified;
    const initialRec = parseEventRecurrence(editingEvent.description).recurrenceConfig;
    return isRecurrenceModified || isRecurrenceRuleChanged(initialRec, recurrenceConfig);
  }, [editingEvent, isRecurrenceModified, recurrenceConfig]);
  const [showScopeModal, setShowScopeModal] = useState(false);
  const [showUnsavedChangesModal, setShowUnsavedChangesModal] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const previousDetailModalRef = useRef<{
    event: CalendarEventEntity;
    occDate: Date | null;
  } | null>(null);

  const initialFormSnapshotRef = useRef<{
    title: string;
    location: string;
    description: string;
    startTime: string;
    endTime: string;
    reminderMinutes: string;
    recurrenceConfigStr: string;
  } | null>(null);

  // Native date input ref for jumping to any month/year in the main calendar header
  const monthDateInputRef = useRef<HTMLInputElement>(null);
  const [isMonthPickerFocused, setIsMonthPickerFocused] = useState(false);

  // Poll Scope State khi bình chọn tham gia trên thẻ ngoài cho sự kiện lặp lại
  const [pollScopeState, setPollScopeState] = useState<{
    isOpen: boolean;
    event: CalendarEventEntity | null;
    status: EventRsvpStatus | null;
    occDate: Date;
  } | null>(null);
  const [isApplyingPollScope, setIsApplyingPollScope] = useState(false);

  // Phân trang lịch trình theo số lượng sự kiện: ban đầu 5 sự kiện cũ + 15 sự kiện mới, mỗi lần tải thêm +10 sự kiện
  const [schedulePastLimit, setSchedulePastLimit] = useState(5);
  const [scheduleFutureLimit, setScheduleFutureLimit] = useState(15);
  const [isLoadingMorePast, setIsLoadingMorePast] = useState(false);
  const [isLoadingMoreFuture, setIsLoadingMoreFuture] = useState(false);
  const hasInitialScrolledRef = useRef(false);

  // Delete & Cancel Scope Modals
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

  // Event Detail Modal & Custom Recurrence Popup Modal
  const [detailModalState, setDetailModalState] = useState<{
    isOpen: boolean;
    event: CalendarEventEntity | null;
    occDate: Date | null;
  }>({ isOpen: false, event: null, occDate: null });

  const [isCustomRepeatOpen, setIsCustomRepeatOpen] = useState(false);
  const [isRepeatDropdownOpen, setIsRepeatDropdownOpen] = useState(false);
  const repeatDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        repeatDropdownRef.current &&
        !repeatDropdownRef.current.contains(e.target as Node)
      ) {
        setIsRepeatDropdownOpen(false);
      }
    };
    if (isRepeatDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isRepeatDropdownOpen]);

  const month = currentDate.getMonth() + 1;
  const year = currentDate.getFullYear();

  const { data: events = [], isLoading } = useCalendarEventsQuery(circleId, month, year);
  const createMutation = useCreateCalendarEventMutation(circleId);
  const updateMutation = useUpdateCalendarEventMutation(circleId);
  const cancelMutation = useCancelCalendarEventMutation(circleId);
  const deleteMutation = useDeleteCalendarEventMutation(circleId);
  const rsvpMutation = useRespondEventRsvpMutation(circleId);
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'month' | 'upcoming'>('month');
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 250);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    if (isSearchActive) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    }
  }, [isSearchActive]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isSearchActive) {
        setIsSearchActive(false);
        setSearchQuery('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchActive]);

  const handleOpenSearch = () => {
    setIsSearchActive(true);
  };

  const handleCloseSearch = () => {
    setIsSearchActive(false);
    setSearchQuery('');
  };

  const handleToggleSearch = () => {
    if (isSearchActive) {
      handleCloseSearch();
    } else {
      handleOpenSearch();
    }
  };

  const isSearchQueryActive = isSearchActive && debouncedSearchQuery.trim().length > 0;
  const { data: fullCalendarEvents = [], isLoading: isFullCalendarLoading } =
    useCalendarEventsQuery(circleId, undefined, undefined, {
      enabled: !!circleId && (viewMode === 'upcoming' || isSearchQueryActive),
    });
  const allCalendarEvents =
    isSearchQueryActive || viewMode === 'upcoming' ? fullCalendarEvents : events;
  const isAllEventsLoading =
    isSearchQueryActive || viewMode === 'upcoming' ? isFullCalendarLoading : isLoading;
  const shareToChatMutation = useShareCalendarEventToChatMutation(circleId);
  const [shareSuccessId, setShareSuccessId] = useState<string | null>(null);

  // Realtime Socket.IO sync for calendar & RSVP updates
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleCalendarSync = () => {
      queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.calendar(circleId) });
      queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.upcomingCalendar(circleId) });
    };

    socket.on('circle:calendar-event-rsvp-updated', handleCalendarSync);
    socket.on('circle:calendar-event-updated', handleCalendarSync);
    return () => {
      socket.off('circle:calendar-event-rsvp-updated', handleCalendarSync);
      socket.off('circle:calendar-event-updated', handleCalendarSync);
    };
  }, [circleId, queryClient]);

  // Xử lý RSVP từ thẻ ngoài (Nếu là sự kiện lặp lại thì hỏi phạm vi áp dụng)
  const renderCalendarTypeIcon = (
    type: CalendarEventType,
    className = 'h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0',
  ) => {
    if (type === CalendarEventType.REMINDER) return <Bell className={className} />;
    if (type === CalendarEventType.ANNIVERSARY) return <Sparkles className={className} />;
    return <CalendarDays className={className} />;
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

  const isOccurrenceEnded = useCallback((ev: CalendarEventEntity, occDate: Date) => {
    const rawMasterStart = (ev as any).masterStartTime || ev.startTime;
    const rawMasterEnd = (ev as any).masterEndTime !== undefined ? (ev as any).masterEndTime : ev.endTime;
    const s = new Date(rawMasterStart);
    const e = rawMasterEnd ? new Date(rawMasterEnd) : null;
    const occStart = new Date(occDate);
    occStart.setHours(s.getHours(), s.getMinutes(), s.getSeconds(), 0);
    const durationMs = e ? Math.max(0, e.getTime() - s.getTime()) : 0;
    const occEnd = new Date(occStart.getTime() + durationMs);
    return occEnd.getTime() <= Date.now();
  }, []);

  const handleCardRsvpClick = (ev: CalendarEventEntity, status: EventRsvpStatus, occDate: Date) => {
    const evType = ev.eventType || CalendarEventType.EVENT;
    if (evType !== CalendarEventType.EVENT) return;
    if (ev.isCancelled || isOccurrenceEnded(ev, occDate) || rsvpMutation.isPending || isApplyingPollScope) return;
    const occKey = formatDateKey(occDate);
    const { recurrenceConfig } = parseEventRecurrence(ev.description);
    const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');
    if (isRecurring) {
      setPollScopeState({
        isOpen: true,
        event: ev,
        status,
        occDate,
      });
    } else {
      rsvpMutation.mutate({ eventId: ev.id, status, occurrenceDate: occKey });
    }
  };

  const handleApplyPollScope = async (scope: 'this' | 'future' | 'all') => {
    if (!pollScopeState || !pollScopeState.event || !pollScopeState.status) return;
    const { event, status, occDate } = pollScopeState;
    setIsApplyingPollScope(true);

    const { recurrenceConfig, cleanDesc } = parseEventRecurrence(event.description);
    const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');
    const evStart = new Date(event.startTime);
    const evEnd = event.endTime ? new Date(event.endTime) : evStart;
    const durationMs = Math.max(0, evEnd.getTime() - evStart.getTime());

    const occStartDate = new Date(occDate);
    occStartDate.setHours(evStart.getHours(), evStart.getMinutes(), evStart.getSeconds(), 0);
    const occEndDate = new Date(occStartDate.getTime() + durationMs);

    try {
      if (isRecurring && scope === 'this') {
        const occKey = formatDateKey(occDate);
        const exceptions = { ...(recurrenceConfig?.exceptions || {}) };
        exceptions[occKey] = {
          ...(exceptions[occKey] || { originalDate: occKey }),
        };
        const updatedParentRecurrence: RecurrenceConfig = {
          ...(recurrenceConfig!),
          exceptions,
        };
        const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, cleanDesc);

        await updateMutation.mutateAsync({
          eventId: event.id,
          input: { description: updatedParentDesc },
        });

        await rsvpMutation.mutateAsync({ eventId: event.id, status });
      } else {
        await rsvpMutation.mutateAsync({ eventId: event.id, status });
      }
    } catch (err: any) {
      console.warn('Failed to apply poll vote scope from card:', err);
    } finally {
      setIsApplyingPollScope(false);
      setPollScopeState(null);
    }
  };



  const handleShareToChat = async (eventId: string) => {
    try {
      await shareToChatMutation.mutateAsync(eventId);
      setShareSuccessId(eventId);
      setTimeout(() => setShareSuccessId(null), 2500);
    } catch (err: any) {
      alert(err.message || 'Lỗi khi chia sẻ sự kiện');
    }
  };

  // Memoize parsed recurrence configs to avoid thousands of JSON.parse calls
  const parsedAllEvents = useMemo(() => {
    return allCalendarEvents.map((ev) => ({
      event: ev,
      recurrence: parseEventRecurrence(ev.description).recurrenceConfig,
    }));
  }, [allCalendarEvents]);

  // Group schedule events chronologically by date: "Thứ, ngày tháng năm"
  // Cơ chế hiển thị phân trang theo số lượng sự kiện: 5 sự kiện cũ gần nhất + 15 sự kiện mới/sắp tới (mỗi lần tải thêm +10)
  const {
    groupedScheduleByDate,
    hasMorePast,
    hasMoreFuture,
  } = useMemo(() => {
    if (viewMode !== 'upcoming') {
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

    // Filter events if search query is active
    const baseList = parsedAllEvents.length > 0
      ? parsedAllEvents
      : events.map((ev) => ({
          event: ev,
          recurrence: parseEventRecurrence(ev.description).recurrenceConfig,
        }));

    const filtered = query
      ? baseList.filter(
          ({ event: ev }) =>
            ev.eventTitle?.toLowerCase().includes(query) ||
            (ev.location && ev.location.toLowerCase().includes(query)),
        )
      : baseList;

    for (const { event: ev, recurrence } of filtered) {
      const hasStages = Boolean(recurrence?.stages && recurrence.stages.length > 0);
      const isRecurring = Boolean(recurrence && (recurrence.frequency !== 'none' || hasStages));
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
        const scanEnd = (recurrence?.endType === 'on_date' && recurrence.endDate)
          ? new Date(Math.min(new Date(recurrence.endDate).getTime(), maxFuture.getTime()))
          : maxFuture;

        const cur = new Date(scanStart);
        while (cur.getTime() <= scanEnd.getTime()) {
          const occEvents = resolveEventOccurrencesForDate(ev, cur, recurrence);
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

    // Deduplicate exact duplicate on the same date for the same occurrence instance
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
  }, [
    viewMode,
    parsedAllEvents,
    events,
    debouncedSearchQuery,
    schedulePastLimit,
    scheduleFutureLimit,
  ]);

  // Determine current active target for "Hôm nay" jump and red header highlighting
  const currentTargetDateLabel = useMemo(() => {
    if (viewMode !== 'upcoming') return null;
    const now = new Date();
    const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    // 1. Try finding today
    const todayGroup = groupedScheduleByDate.find((g) => {
      const gTime = new Date(g.dateObj.getFullYear(), g.dateObj.getMonth(), g.dateObj.getDate()).getTime();
      return gTime === todayDateOnly;
    });
    if (todayGroup) return todayGroup.dateLabel;

    // 2. Try finding the first upcoming group (future)
    const nextGroup = groupedScheduleByDate.find((g) => {
      const gTime = new Date(g.dateObj.getFullYear(), g.dateObj.getMonth(), g.dateObj.getDate()).getTime();
      return gTime > todayDateOnly;
    });
    if (nextGroup) return nextGroup.dateLabel;

    // 3. Fallback to the last past group if everything is in the past
    if (groupedScheduleByDate.length > 0) {
      return groupedScheduleByDate[groupedScheduleByDate.length - 1].dateLabel;
    }
    return null;
  }, [viewMode, groupedScheduleByDate]);

  const openCreateFormWithType = (type: CalendarEventType) => {
    setCalendarType(type);
    setEditingEvent(null);
    setEditingOccurrenceDate(null);
    setSubmitError(null);
    setTitle('');
    setLocation('');
    setDescription('');

    const nowDate = new Date();
    const baseDate = new Date(selectedDate);
    const isTodayOrPast = formatDateKey(baseDate) <= formatDateKey(nowDate);
    let defaultHour = 9;
    if (isTodayOrPast && formatDateKey(baseDate) === formatDateKey(nowDate)) {
      defaultHour = Math.min(23, nowDate.getHours() + 1);
    }

    let initialStart = formatToLocalDateTimeInput(baseDate, defaultHour, 0);
    let initialEnd = formatToLocalDateTimeInput(baseDate, Math.min(23, defaultHour + 1), 59);
    let initialRec = createDefaultRecurrenceConfig(baseDate);
    let defaultReminder = '1440';
    let defaultAllDay = false;

    if (type === CalendarEventType.REMINDER) {
      defaultReminder = '15';
      defaultAllDay = false;
      initialEnd = initialStart;
    } else if (type === CalendarEventType.ANNIVERSARY) {
      defaultAllDay = true;
      defaultReminder = '1440';
      initialStart = formatToLocalDateTimeInput(baseDate, 0, 0);
      initialEnd = formatToLocalDateTimeInput(baseDate, 23, 59);
      initialRec = {
        ...initialRec,
        frequency: 'yearly',
        yearlyType: 'specific_date',
        yearlyDay: baseDate.getDate(),
        yearlyMonth: baseDate.getMonth() + 1,
      };
    }

    setIsAllDay(defaultAllDay);
    setReminderMinutes(defaultReminder);
    setStartTime(initialStart);
    setEndTime(initialEnd);
    setRecurrenceConfig(initialRec);
    setIsRecurrenceModified(false);

    previousDetailModalRef.current = null;
    initialFormSnapshotRef.current = {
      title: '',
      location: '',
      description: '',
      startTime: initialStart,
      endTime: initialEnd,
      reminderMinutes: defaultReminder,
      recurrenceConfigStr: JSON.stringify(initialRec),
    };

    setIsAddModalOpen(true);
  };

  const handleOpenCreateModal = () => {
    openCreateFormWithType(CalendarEventType.EVENT);
  };

  const handleOpenEditModal = (ev: CalendarEventEntity, occDate?: Date) => {
    const rawMaster =
      allCalendarEvents.find((x) => x.id === ev.id) ||
      events.find((x) => x.id === ev.id) ||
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
    const targetOcc = (ev as any).originalOccurrenceDate || occDate || (selectedDate ? new Date(selectedDate) : new Date(ev.startTime));
    setEditingOccurrenceDate(targetOcc);
    setSubmitError(null);
    setTitle(ev.eventTitle);
    setLocation(ev.location || '');

    const { cleanDesc, recurrenceConfig: parsedRec } = parseEventRecurrence(rawMaster.description);
    setDescription(cleanDesc);

    const s = new Date(ev.startTime);
    const e = ev.endTime ? new Date(ev.endTime) : new Date(s.getTime() + 3600000);

    let startVal = '';
    let endVal = '';

    if (parsedRec && parsedRec.frequency !== 'none' && targetOcc) {
      const occStart = new Date(targetOcc);
      occStart.setHours(s.getHours(), s.getMinutes(), 0, 0);
      startVal = formatToLocalDateTimeInput(occStart, s.getHours(), s.getMinutes());

      const diffDays = Math.round(
        (new Date(e.getFullYear(), e.getMonth(), e.getDate()).getTime() -
          new Date(s.getFullYear(), s.getMonth(), s.getDate()).getTime()) /
          (1000 * 60 * 60 * 24)
      );
      const occEnd = new Date(targetOcc);
      occEnd.setDate(occEnd.getDate() + Math.max(0, diffDays));
      endVal = formatToLocalDateTimeInput(occEnd, e.getHours(), e.getMinutes());
    } else {
      startVal = formatToLocalDateTimeInput(s, s.getHours(), s.getMinutes());
      endVal = formatToLocalDateTimeInput(e, e.getHours(), e.getMinutes());
    }

    setStartTime(startVal);
    setEndTime(endVal);

    let recVal: RecurrenceConfig;
    if (parsedRec) {
      if (parsedRec.stages && parsedRec.stages.length > 0 && targetOcc) {
        const targetOccKey = formatDateKey(targetOcc);
        const activeStage = getActiveStageForDate(parsedRec.stages, targetOccKey, targetOcc);
        if (activeStage) {
          recVal = {
            ...parsedRec,
            frequency: activeStage.frequency,
            interval: activeStage.interval || 1,
            weeklyDays: activeStage.weeklyDays ? [...activeStage.weeklyDays] : [getWeekdayNumber(targetOcc)],
            monthlyType: activeStage.monthlyType || 'day_of_month',
            monthlyDay: activeStage.monthlyDay || targetOcc.getDate(),
            monthlyNthOrder: activeStage.monthlyNthOrder || getNthOrderFromDate(targetOcc),
            monthlyNthWeekday: activeStage.monthlyNthWeekday || getWeekdayNumber(targetOcc),
            yearlyType: activeStage.yearlyType || 'specific_date',
            yearlyDay: activeStage.yearlyDay || targetOcc.getDate(),
            yearlyMonth: activeStage.yearlyMonth || targetOcc.getMonth() + 1,
            yearlyNthOrder: activeStage.yearlyNthOrder || getNthOrderFromDate(targetOcc),
            yearlyNthWeekday: activeStage.yearlyNthWeekday || getWeekdayNumber(targetOcc),
            yearlyNthMonth: activeStage.yearlyNthMonth || targetOcc.getMonth() + 1,
            endType: parsedRec.endType || 'never',
            endDate: parsedRec.endDate || null,
            isCustom: Boolean(activeStage.isCustom),
          };
        } else {
          recVal = parsedRec;
        }
      } else {
        recVal = parsedRec;
      }
    } else {
      recVal = createDefaultRecurrenceConfig(s, e);
    }
    setRecurrenceConfig(recVal);
    setIsRecurrenceModified(false);

    let remVal = 'none';
    if (ev.reminderTime && ev.startTime) {
      const diffMins = Math.round(
        (new Date(ev.startTime).getTime() - new Date(ev.reminderTime).getTime()) / 60000
      );
      if ([0, 5, 15, 30, 60, 120, 1440, 2880].includes(diffMins)) {
        remVal = String(diffMins);
      }
    }
    setReminderMinutes(remVal);

    previousDetailModalRef.current = {
      event: ev,
      occDate: targetOcc,
    };
    initialFormSnapshotRef.current = {
      title: ev.eventTitle,
      location: ev.location || '',
      description: cleanDesc,
      startTime: startVal,
      endTime: endVal,
      reminderMinutes: remVal,
      recurrenceConfigStr: JSON.stringify(recVal),
    };

    setDetailModalState({ isOpen: false, event: null, occDate: null });
    setIsAddModalOpen(true);
  };

  const hasFormChanges = useCallback(() => {
    const initial = initialFormSnapshotRef.current;
    if (!initial) return false;
    if (title.trim() !== initial.title.trim()) return true;
    if (location.trim() !== initial.location.trim()) return true;
    if (description.trim() !== initial.description.trim()) return true;
    if (startTime !== initial.startTime) return true;
    if (endTime !== initial.endTime) return true;
    if (reminderMinutes !== initial.reminderMinutes) return true;
    if (JSON.stringify(recurrenceConfig) !== initial.recurrenceConfigStr) return true;
    return false;
  }, [title, location, description, startTime, endTime, reminderMinutes, recurrenceConfig]);

  const handleForceCloseForm = useCallback(() => {
    setShowUnsavedChangesModal(false);
    setIsAddModalOpen(false);
    const prev = previousDetailModalRef.current;
    setEditingEvent(null);
    setEditingOccurrenceDate(null);
    previousDetailModalRef.current = null;
    initialFormSnapshotRef.current = null;

    if (prev && prev.event) {
      setDetailModalState({
        isOpen: true,
        event: prev.event,
        occDate: prev.occDate,
      });
    }
  }, []);

  const handleRequestCloseForm = useCallback(() => {
    if (hasFormChanges()) {
      setShowUnsavedChangesModal(true);
    } else {
      handleForceCloseForm();
    }
  }, [hasFormChanges, handleForceCloseForm]);

  const handleRepeatOptionChange = (value: string) => {
    setIsRecurrenceModified(true);
    if (value === 'custom') {
      const sDate = startTime ? new Date(startTime) : new Date();
      const eDate = endTime ? new Date(endTime) : sDate;
      const baseWk = getDefaultWeeklyDays(sDate, eDate);
      setRecurrenceConfig((prev) => ({
        ...prev,
        frequency: prev.frequency === 'none' ? 'weekly' : prev.frequency,
        interval: Math.max(1, prev.interval || 1),
        weeklyDays: prev.weeklyDays.length > 0 ? prev.weeklyDays : baseWk,
        isCustom: true,
      }));
      setIsCustomRepeatOpen(true);
      return;
    }

    const freq = value as RecurrenceFrequency;
    if (freq === 'none') {
      setRecurrenceConfig((prev) => ({
        ...prev,
        frequency: 'none',
        isCustom: false,
      }));
    } else {
      const sDate = startTime ? new Date(startTime) : new Date();
      const eDate = endTime ? new Date(endTime) : sDate;
      const baseWk = getDefaultWeeklyDays(sDate, eDate);
      setRecurrenceConfig((prev) => ({
        ...prev,
        frequency: freq,
        interval: 1,
        weeklyDays: baseWk,
        monthlyType: 'day_of_month',
        monthlyDay: sDate.getDate(),
        monthlyNthWeekday: getWeekdayNumber(sDate),
        monthlyNthOrder: getNthOrderFromDate(sDate),
        yearlyType: 'specific_date',
        yearlyDay: sDate.getDate(),
        yearlyMonth: sDate.getMonth() + 1,
        isCustom: false,
      }));
    }
  };

  // Calendar math
  const daysInMonth = useMemo(() => {
    return new Date(year, month, 0).getDate();
  }, [year, month]);

  const firstDayOfWeek = useMemo(() => {
    const day = new Date(year, month - 1, 1).getDay();
    return day === 0 ? 6 : day - 1; // 0 = Thứ Hai, 6 = Chủ Nhật
  }, [year, month]);

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 2, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month, 1));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);

    if (isSearchActive) {
      setIsSearchActive(false);
      setSearchQuery('');
    }

    if (viewMode === 'upcoming') {
      setTimeout(() => {
        const el = document.getElementById('schedule-current-target');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 50);
    }
  };

  // Tải thêm các sự kiện trong quá khứ (+10 sự kiện cũ)
  const handleLoadMorePast = () => {
    if (isLoadingMorePast) return;
    setIsLoadingMorePast(true);
    setTimeout(() => {
      setSchedulePastLimit((prev) => prev + 10);
      setIsLoadingMorePast(false);
    }, 150);
  };

  // Tải thêm các sự kiện trong tương lai (+10 sự kiện tiếp theo)
  const handleLoadMoreFuture = () => {
    if (isLoadingMoreFuture) return;
    setIsLoadingMoreFuture(true);
    setTimeout(() => {
      setScheduleFutureLimit((prev) => prev + 10);
      setIsLoadingMoreFuture(false);
    }, 150);
  };

  // Auto-scroll to today or next upcoming event when switching to schedule view or searching
  useEffect(() => {
    hasInitialScrolledRef.current = false;
  }, [debouncedSearchQuery]);

  useEffect(() => {
    if (viewMode !== 'upcoming') {
      hasInitialScrolledRef.current = false;
    } else if (!hasInitialScrolledRef.current && !isAllEventsLoading && groupedScheduleByDate.length > 0) {
      hasInitialScrolledRef.current = true;
      const timer = setTimeout(() => {
        const el = document.getElementById('schedule-current-target');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [viewMode, isAllEventsLoading, groupedScheduleByDate.length, debouncedSearchQuery]);

  // Memoize parsed recurrence configs for current month events (10x faster)
  const parsedEvents = useMemo(() => {
    return events.map((ev) => ({
      event: ev,
      recurrence: parseEventRecurrence(ev.description).recurrenceConfig,
    }));
  }, [events]);

  // Map events to days of the current month using high-performance single-pass bucket mapper
  const eventsByDay = useMemo(() => {
    return buildMonthEventsMap(parsedEvents, year, month);
  }, [parsedEvents, month, year]);

  // Sync calendar target date from navigation
  useEffect(() => {
    if (targetCalendarDate) {
      const d = new Date(targetCalendarDate);
      if (!isNaN(d.getTime())) {
        setCurrentDate(d);
        setSelectedDate(d);
      }
    }
  }, [targetCalendarDate]);

  const selectedDayEvents = useMemo(() => {
    if (
      selectedDate.getMonth() + 1 !== month ||
      selectedDate.getFullYear() !== year
    ) {
      return [];
    }
    return eventsByDay.get(selectedDate.getDate()) || [];
  }, [eventsByDay, selectedDate, month, year]);

  useEffect(() => {
    if (targetCalendarEventId && selectedDayEvents.length > 0) {
      const targetEv = selectedDayEvents.find((e) => e.id === targetCalendarEventId);
      if (targetEv) {
        setDetailModalState({
          isOpen: true,
          event: targetEv,
          occDate: new Date(selectedDate),
        });
      }
      const timer = setTimeout(() => {
        const el = document.getElementById(`calendar-event-${targetCalendarEventId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [targetCalendarEventId, selectedDayEvents, selectedDate]);

  // Form Submit Handler supporting isolated occurrence scopes
  const handleCreateOrUpdateEvent = async (scope: 'this' | 'future' | 'all' = 'all') => {
    setSubmitError(null);

    if (!title.trim()) {
      setSubmitError(t.collab.calendarTitleRequiredError);
      return;
    }
    if (!startTime) {
      setSubmitError(t.collab.calendarTimeRequiredError);
      return;
    }

    let start = new Date(startTime);
    if (isNaN(start.getTime())) {
      setSubmitError(t.collab.calendarStartInvalidError);
      return;
    }

    let end = endTime ? new Date(endTime) : new Date(start.getTime() + 60 * 60 * 1000);
    if (calendarType === CalendarEventType.REMINDER) {
      if (start.getTime() <= Date.now()) {
        setSubmitError(t.collab.reminderMustBeFutureError);
        return;
      }
      end = start;
    } else {
      if (isAllDay) {
        start = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0, 0);
        end = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 0);
      }
      if (calendarType === CalendarEventType.EVENT && !editingEvent && start.getTime() <= Date.now()) {
        setSubmitError(t.collab.eventMustBeFutureError);
        return;
      }
      if (!endTime || isNaN(end.getTime())) {
        setSubmitError(t.collab.calendarEndInvalidError);
        return;
      }
      if (end.getTime() <= start.getTime()) {
        setSubmitError(t.collab.calendarEndAfterStartError);
        return;
      }
    }

    const finalDesc = serializeRecurrence(recurrenceConfig, description);

    let reminderIso: string | undefined = undefined;
    if (reminderMinutes && reminderMinutes !== 'none') {
      const mins = parseInt(reminderMinutes, 10);
      reminderIso = new Date(start.getTime() - mins * 60 * 1000).toISOString();
    }

    try {
      if (editingEvent) {
        const isRecurring = Boolean(
          recurrenceConfig.frequency !== 'none' ||
          (editingEvent.description &&
            (editingEvent.description.includes('[RECURRENCE:') || editingEvent.description.includes('[Lặp lại:')))
        );

        if (isRecurring && scope === 'this' && (editingOccurrenceDate || start)) {
          const occD = editingOccurrenceDate || start;
          const origOccKey = formatDateKey(occD);
          const newDateKey = formatDateKey(start);

          const { recurrenceConfig: parentConfig, cleanDesc: parentCleanDesc } = parseEventRecurrence(editingEvent.description);
          const currentExceptions = { ...(parentConfig?.exceptions || {}) };
          const prevEx = currentExceptions[origOccKey] || { originalDate: origOccKey };

          const baseTitle = (editingEvent.eventTitle || '').trim();
          const hasTitleChange = title.trim() !== baseTitle;

          currentExceptions[origOccKey] = {
            ...prevEx,
            originalDate: origOccKey,
            date: newDateKey !== origOccKey ? newDateKey : undefined,
            startTime: start.toISOString(),
            endTime: end ? end.toISOString() : null,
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

          const updated = await updateMutation.mutateAsync({
            eventId: editingEvent.id,
            input: {
              description: updatedParentDesc,
            },
          });

          if (previousDetailModalRef.current) {
            const resolved = resolveEventOccurrence(updated, start);
            setDetailModalState({
              isOpen: true,
              event: resolved,
              occDate: new Date(start),
            });
          }
        } else if (isRecurring && scope === 'future' && (editingOccurrenceDate || startTime)) {
          const splitDate = start;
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
            newStartTime: start,
            newEndTime: end,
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

          const updated = await updateMutation.mutateAsync({
            eventId: editingEvent.id,
            input: patchInput,
          });

          if (previousDetailModalRef.current) {
            const resolved = resolveEventOccurrence(updated, start);
            setDetailModalState({
              isOpen: true,
              event: resolved,
              occDate: new Date(start),
            });
          }
        } else {
          // scope === 'all'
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

          const updated = await updateMutation.mutateAsync({
            eventId: editingEvent.id,
            input: {
              eventTitle: title.trim(),
              description: updatedDesc,
              location: location.trim() || undefined,
              startTime: start.toISOString(),
              endTime: calendarType === CalendarEventType.REMINDER ? undefined : end.toISOString(),
              reminderTime: reminderIso,
              isAllDay,
            },
          });

          if (previousDetailModalRef.current) {
            setDetailModalState({
              isOpen: true,
              event: updated,
              occDate: editingOccurrenceDate || new Date(updated.startTime),
            });
          }
        }
      } else {
        await createMutation.mutateAsync({
          eventType: calendarType,
          eventTitle: title.trim(),
          description: finalDesc,
          location: location.trim() || undefined,
          startTime: start.toISOString(),
          endTime: calendarType === CalendarEventType.REMINDER ? undefined : end.toISOString(),
          reminderTime: reminderIso,
          isAllDay,
        });
        setActiveCircleView('chat');
      }

      setIsAddModalOpen(false);
      setEditingEvent(null);
      setEditingOccurrenceDate(null);
      previousDetailModalRef.current = null;
      initialFormSnapshotRef.current = null;
    } catch (err: any) {
      setSubmitError(err?.message || 'Có lỗi xảy ra khi lưu sự kiện');
    }
  };

  const handleAttemptSubmit = () => {
    if (editingEvent) {
      const isRecurring = Boolean(
        recurrenceConfig.frequency !== 'none' ||
        (editingEvent.description &&
          (editingEvent.description.includes('[RECURRENCE:') || editingEvent.description.includes('[Lặp lại:')))
      );
      if (isRecurring) {
        setShowScopeModal(true);
        return;
      }
    }
    handleCreateOrUpdateEvent('all');
  };

  // Execution handler for Deleting events with 3 options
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

          await updateMutation.mutateAsync({
            eventId: ev.id,
            input: {
              description: updatedParentDesc,
            },
          });
        } else if (scope === 'future') {
          const startOfOld = new Date(ev.startTime);
          if (formatDateKey(occD) <= formatDateKey(startOfOld)) {
            await deleteMutation.mutateAsync(ev.id);
          } else {
            const dayBefore = new Date(occD);
            dayBefore.setDate(dayBefore.getDate() - 1);
            const updatedConfig: RecurrenceConfig = {
              ...parentConfig,
              endType: 'on_date',
              endDate: dayBefore,
            };
            const newDesc = serializeRecurrence(updatedConfig, parentCleanDesc);
            await updateMutation.mutateAsync({
              eventId: ev.id,
              input: {
                description: newDesc,
              },
            });
          }
        } else {
          await deleteMutation.mutateAsync(ev.id);
        }
      } else {
        await deleteMutation.mutateAsync(ev.id);
      }

      setDeleteModalState({ isOpen: false, event: null, occDate: null });
      if (detailModalState.event?.id === ev.id) {
        setDetailModalState({ isOpen: false, event: null, occDate: null });
      }
    } catch (err: any) {
      alert(err?.message || 'Có lỗi xảy ra khi xóa sự kiện');
    }
  };

  // Execution handler for Cancelling events with 3 options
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

          const updated = await updateMutation.mutateAsync({
            eventId: ev.id,
            input: {
              description: updatedParentDesc,
            },
          });

          if (detailModalState.event?.id === ev.id) {
            setDetailModalState((prev) => (prev.event ? { ...prev, event: updated } : prev));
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
          const updated = await updateMutation.mutateAsync({
            eventId: ev.id,
            input: {
              description: newDesc,
            },
          });

          if (detailModalState.event?.id === ev.id) {
            setDetailModalState((prev) => (prev.event ? { ...prev, event: updated } : prev));
          }
        } else {
          await cancelMutation.mutateAsync(ev.id);
          if (detailModalState.event?.id === ev.id) {
            setDetailModalState((prev) =>
              prev.event ? { ...prev, event: { ...prev.event, isCancelled: true } } : prev
            );
          }
        }
      } else {
        await cancelMutation.mutateAsync(ev.id);
        if (detailModalState.event?.id === ev.id) {
          setDetailModalState((prev) =>
            prev.event ? { ...prev, event: { ...prev.event, isCancelled: true } } : prev
          );
        }
      }

      setCancelModalState({ isOpen: false, event: null, occDate: null });
    } catch (err: any) {
      alert(err?.message || 'Có lỗi xảy ra khi hủy lịch hẹn');
    }
  };

  // Execution handler for Restoring cancelled events / occurrences with Scope
  const executeRestore = async (scope: 'this' | 'all') => {
    const ev = restoreModalState.event;
    const occD = restoreModalState.occDate || selectedDate || (ev ? new Date(ev.startTime) : new Date());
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

          const updated = await updateMutation.mutateAsync({
            eventId: ev.id,
            input: {
              description: updatedParentDesc,
              isCancelled: false,
            },
          });

          if (detailModalState.event?.id === ev.id) {
            setDetailModalState((prev) => (prev.event ? { ...prev, event: updated } : prev));
          }
        } else {
          // scope === 'all'
          const updatedParentRecurrence: RecurrenceConfig = {
            ...parentConfig,
            cancelledDates: [],
          };
          const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, parentCleanDesc);

          const updated = await updateMutation.mutateAsync({
            eventId: ev.id,
            input: {
              description: updatedParentDesc,
              isCancelled: false,
            },
          });

          if (detailModalState.event?.id === ev.id) {
            setDetailModalState((prev) => (prev.event ? { ...prev, event: updated } : prev));
          }
        }
      } else {
        const updated = await updateMutation.mutateAsync({
          eventId: ev.id,
          input: {
            description: parentCleanDesc,
            isCancelled: false,
          },
        });

        if (detailModalState.event?.id === ev.id) {
          setDetailModalState((prev) =>
            prev.event ? { ...prev, event: { ...prev.event, isCancelled: false } } : prev
          );
        }
      }

      setRestoreModalState({ isOpen: false, event: null, occDate: null });
    } catch (err: any) {
      alert(err?.message || 'Không thể khôi phục lịch hẹn');
    }
  };

  const renderScheduleEventCard = (
    ev: CalendarEventEntity,
    dateObj: Date,
    dateLabel: string,
    isPast: boolean,
    evIdx: number,
  ) => {
    const evType = (ev.eventType || CalendarEventType.EVENT) as CalendarEventType;
    const isCancelled = ev.isCancelled;
    const isOccEnded = isOccurrenceEnded(ev, dateObj);
    const occKey = formatDateKey(dateObj);
    const myRsvp = ev.rsvps?.find((r) => r.userId === user?.id && (r.occurrenceDate === occKey || !r.occurrenceDate))?.status;

    return (
      <div
        key={`${(ev as any).occurrenceInstanceId || ev.id}-${dateLabel}-${evIdx}`}
        onClick={() =>
          setDetailModalState({
            isOpen: true,
            event: ev,
            occDate: dateObj,
          })
        }
        className={`w-full group cursor-pointer hover:border-circle-primary/60 hover:shadow-xs transition-all rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas p-4 shadow-2xs space-y-2.5 ${
          isPast ? 'bg-circle-surface/40 dark:bg-circle-dark-surface/20' : ''
        }`}
      >
        {/* Row 1: Tiêu đề & Tag Đã Hủy (bên trái), 3 Nút phản hồi nhanh (bên phải) */}
        <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2 min-w-0">
            {renderCalendarTypeIcon(evType)}
            <span
              className={`text-sm sm:text-base font-bold truncate ${
                isPast
                  ? 'text-circle-slate dark:text-circle-dark-muted'
                  : 'text-circle-charcoal dark:text-circle-dark-text'
              }`}
            >
              {ev.eventTitle}
            </span>
            {evType !== CalendarEventType.EVENT && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-circle-primary/10 text-circle-sage dark:text-circle-dark-primary border border-circle-primary/20 shrink-0">
                {evType === CalendarEventType.REMINDER ? t.collab.calendarTypeReminder : t.collab.calendarTypeAnniversary}
              </span>
            )}
            {isCancelled && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-circle-danger/10 text-circle-danger border border-circle-danger/20 shrink-0">
                ĐÃ HỦY
              </span>
            )}
          </div>

          {/* 3 Nút phản hồi nhanh (Chỉ cho Sự kiện) */}
          {evType === CalendarEventType.EVENT && (
          <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            {[
              {
                status: EventRsvpStatus.YES,
                label: 'Tham gia',
                icon: Check,
                active:
                  'bg-circle-success/15 dark:bg-circle-dark-success/15 text-circle-success dark:text-circle-dark-success border-circle-success/40 dark:border-circle-dark-success/40 font-bold',
                hover: 'hover:border-circle-success/50 dark:hover:border-circle-dark-success/50 hover:text-circle-success dark:hover:text-circle-dark-success',
              },
              {
                status: EventRsvpStatus.MAYBE,
                label: 'Chưa chắc',
                icon: HelpCircle,
                active:
                  'bg-circle-warning/15 dark:bg-circle-dark-warning/15 text-circle-warning dark:text-circle-dark-warning border-circle-warning/40 dark:border-circle-dark-warning/40 font-bold',
                hover: 'hover:border-circle-warning/50 dark:hover:border-circle-dark-warning/50 hover:text-circle-warning dark:hover:text-circle-dark-warning',
              },
              {
                status: EventRsvpStatus.NO,
                label: 'Bận',
                icon: X,
                active:
                  'bg-circle-danger/15 dark:bg-circle-dark-danger/15 text-circle-danger dark:text-circle-dark-danger border-circle-danger/40 dark:border-circle-dark-danger/40 font-bold',
                hover: 'hover:border-circle-danger/50 dark:hover:border-circle-dark-danger/50 hover:text-circle-danger dark:hover:text-circle-dark-danger',
              },
            ].map((btn) => {
              const isSelected = myRsvp === btn.status;
              const Icon = btn.icon;
              return (
                <button
                  key={btn.status}
                  type="button"
                  disabled={ev.isCancelled || isOccEnded || rsvpMutation.isPending || isApplyingPollScope}
                  onClick={() => handleCardRsvpClick(ev, btn.status, dateObj)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition-all cursor-pointer shadow-2xs ${
                    isSelected
                      ? btn.active
                      : `bg-white dark:bg-circle-dark-surface text-circle-slate dark:text-circle-dark-muted border-circle-hairline dark:border-white/10 ${btn.hover}`
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isSelected && <Icon className="h-3 w-3 shrink-0" />}
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
          )}
        </div>

        {/* Row 2: Thời gian diễn ra (dòng riêng) */}
        <div className="flex items-center gap-1.5 text-xs text-circle-sage dark:text-circle-dark-primary font-medium">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>{formatEventTimeForDate(ev, dateObj)}</span>
        </div>

        {/* Row 3: Địa điểm (dòng riêng bên dưới, duy nhất 1 icon từ EventLocationDisplay) */}
        {ev.location && (
          <div className="text-xs text-circle-slate dark:text-circle-dark-muted min-w-0">
            <EventLocationDisplay location={ev.location} className="text-xs" />
          </div>
        )}
      </div>
    );
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="relative flex-1 flex flex-col h-full bg-circle-canvas dark:bg-circle-dark-surface overflow-hidden transition-colors">
      {isAddModalOpen ? (
        /* ============================================================== */
        /* FULL-VIEW FORM TẠO & CHỈNH SỬA SỰ KIỆN (ICON-DRIVEN VERTICAL) */
        /* ============================================================== */
        <>
          {/* Floating Pill Controls (Full gần sát lề như lịch hẹn sự kiện) */}
          <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-30 flex flex-col items-center gap-2 px-4 md:px-6">
            <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
              {/* Left: Nút Quay lại - Floating Pill Button: "< Lịch" khi Tạo mới, "< Chi tiết" khi Chỉnh sửa */}
                <Pill
                  className="pointer-events-auto"
                  onClick={handleRequestCloseForm}
                  title={getCalendarFormTitle(calendarType, Boolean(editingEvent))}
                >
                  <ChevronLeft className="w-4 h-4 text-circle-sage dark:text-circle-dark-primary" />
                  <span>{editingEvent ? t.collab.backToDetailLabel : t.collab.backToCalendarLabel}</span>
                </Pill>

                <span className="pointer-events-none hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 dark:bg-circle-dark-surface/85 border border-circle-hairline/70 dark:border-white/10 text-xs font-bold text-circle-charcoal dark:text-circle-dark-text shadow-2xs">
                  {renderCalendarTypeIcon(calendarType, 'w-3.5 h-3.5 text-circle-sage dark:text-circle-dark-primary')}
                  <span>{getCalendarFormTitle(calendarType, Boolean(editingEvent))}</span>
                </span>

              {/* Right: Floating Pill Buttons: Đóng và Lưu (Cân bằng kích thước chuẩn xác) */}
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <Pill className="w-20 sm:w-24" onClick={handleRequestCloseForm}>
                  Đóng
                </Pill>
                <Pill
                  variant="primary"
                  className="w-20 sm:w-24"
                  disabled={isSubmitting}
                  onClick={handleAttemptSubmit}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Lưu</span>
                  )}
                </Pill>
              </div>
            </div>
          </div>

          {/* Form Scroll Container */}
          <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-28 lg:pt-20 pb-16">
            <div className="space-y-6 max-w-4xl mx-auto w-full animate-in fade-in duration-200">

          {/* Form Fields: Xếp hàng dọc theo thứ tự, bỏ khung thẻ mượt mà trực tiếp */}
          <div className="space-y-6 pt-1">
            {/* Thanh chọn loại lịch (chỉ hiện khi tạo mới) */}
            {!editingEvent && (
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-circle-canvas dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-hairline">
                {[
                  { type: CalendarEventType.EVENT, label: t.collab.calendarTypeEvent },
                  { type: CalendarEventType.REMINDER, label: t.collab.calendarTypeReminder },
                  { type: CalendarEventType.ANNIVERSARY, label: t.collab.calendarTypeAnniversary },
                ].map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => {
                      setCalendarType(opt.type);
                      setSubmitError(null);
                      const baseDate = startTime ? new Date(startTime) : new Date(selectedDate);
                      if (opt.type === CalendarEventType.ANNIVERSARY) {
                        setIsAllDay(true);
                        setReminderMinutes('1440');
                        setStartTime(formatToLocalDateTimeInput(baseDate, 0, 0));
                        setEndTime(formatToLocalDateTimeInput(baseDate, 23, 59));
                        setRecurrenceConfig((prev) => ({
                          ...prev,
                          frequency: 'yearly',
                          yearlyType: 'specific_date',
                          yearlyDay: baseDate.getDate(),
                          yearlyMonth: baseDate.getMonth() + 1,
                        }));
                      } else if (opt.type === CalendarEventType.REMINDER) {
                        setIsAllDay(false);
                        setReminderMinutes('15');
                        setEndTime(startTime);
                        setRecurrenceConfig((prev) =>
                          prev.frequency === 'yearly' ? createDefaultRecurrenceConfig(baseDate) : prev,
                        );
                      } else {
                        setIsAllDay(false);
                        setReminderMinutes('1440');
                        setRecurrenceConfig((prev) =>
                          prev.frequency === 'yearly' ? createDefaultRecurrenceConfig(baseDate) : prev,
                        );
                      }
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      calendarType === opt.type
                        ? 'bg-white dark:bg-circle-dark-surface text-circle-sage dark:text-circle-dark-primary shadow-2xs border border-circle-hairline/60 dark:border-white/10'
                        : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* 1. Tiêu đề theo loại lịch */}
            <div>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  calendarType === CalendarEventType.REMINDER
                    ? t.collab.reminderTitlePlaceholder
                    : calendarType === CalendarEventType.ANNIVERSARY
                    ? t.collab.anniversaryTitlePlaceholder
                    : getUiExt(locale).addEventTitle
                }
                className="w-full text-xl sm:text-2xl font-bold tracking-tight text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/40 border-b border-circle-hairline dark:border-circle-dark-hairline pb-3 focus:outline-none focus:border-circle-primary bg-transparent transition-colors"
              />
            </div>

            {/* 2. Địa chỉ / Vị trí / Họp online */}
            <div className="flex items-center gap-4 pt-2">
              <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <LocationSearchInput
                  value={location}
                  onChange={(loc) => setLocation(loc)}
                  placeholder={getUiExt(locale).addLocation}
                />
              </div>
            </div>

            {/* 3. Hàng Thời gian (Icon Clock) — tách riêng theo loại lịch */}
            <div className="flex items-start gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
              <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5">
                <Clock className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0 space-y-3">
                {calendarType === CalendarEventType.REMINDER ? (
                  <div className="max-w-sm">
                    <CustomDateTimePicker
                      required
                      value={startTime}
                      min={formatToLocalDateTimeInput(new Date(), new Date().getHours(), new Date().getMinutes())}
                      onChange={(val) => {
                        setStartTime(val);
                        setEndTime(val);
                      }}
                      placeholder="dd/mm/yyyy --:--"
                      align="left"
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-circle-slate dark:text-circle-dark-muted">
                        {t.collab.allDay}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsAllDay((prev) => !prev)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                          isAllDay ? 'bg-circle-primary' : 'bg-circle-hairline dark:bg-white/20'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            isAllDay ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                      <div className="flex-1 min-w-0">
                        <CustomDateTimePicker
                          dateOnly={isAllDay}
                          required
                          value={isAllDay ? (startTime ? startTime.split('T')[0] : '') : startTime}
                          onChange={(val) => {
                            if (isAllDay) {
                              if (val) {
                                setStartTime(`${val}T00:00`);
                                const endD = endTime ? endTime.split('T')[0] : val;
                                setEndTime(`${endD < val ? val : endD}T23:59`);
                              }
                              return;
                            }
                            const prevStartDate = startTime ? startTime.split('T')[0] : '';
                            setStartTime(val);
                            if (val) {
                              const s = new Date(val);
                              setEditingOccurrenceDate(s);
                              const newStartDate = val.split('T')[0];
                              const newStartTimePart = val.includes('T') ? val.split('T')[1] : '06:00';

                              if (!endTime) {
                                setEndTime(`${newStartDate}T23:59`);
                              } else {
                                const [endD, endT] = endTime.includes('T') ? endTime.split('T') : [endTime, '23:59'];
                                const timePart = endT || '23:59';

                                if (newStartDate !== prevStartDate || endD < newStartDate) {
                                  if (timePart > newStartTimePart) {
                                    setEndTime(`${newStartDate}T${timePart}`);
                                  } else if (newStartTimePart === '23:59') {
                                    const nextDay = new Date(s);
                                    nextDay.setDate(nextDay.getDate() + 1);
                                    setEndTime(`${formatDateKey(nextDay)}T23:59`);
                                  } else {
                                    setEndTime(`${newStartDate}T23:59`);
                                  }
                                } else if (endD === newStartDate && timePart <= newStartTimePart) {
                                  if (newStartTimePart === '23:59') {
                                    const nextDay = new Date(s);
                                    nextDay.setDate(nextDay.getDate() + 1);
                                    setEndTime(`${formatDateKey(nextDay)}T23:59`);
                                  } else {
                                    setEndTime(`${newStartDate}T23:59`);
                                  }
                                }
                              }
                            }
                          }}
                          min={
                            calendarType === CalendarEventType.EVENT
                              ? isAllDay
                                ? formatDateKey(new Date())
                                : formatToLocalDateTimeInput(new Date(), new Date().getHours(), new Date().getMinutes())
                              : undefined
                          }
                          placeholder={isAllDay ? 'dd/mm/yyyy' : 'dd/mm/yyyy --:--'}
                          align="left"
                        />
                      </div>

                      <div className="flex items-center justify-center px-1 text-circle-slate shrink-0">
                        <ArrowRight className="h-4 w-4" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <CustomDateTimePicker
                          dateOnly={isAllDay}
                          required
                          value={isAllDay ? (endTime ? endTime.split('T')[0] : '') : endTime}
                          onChange={(val) => {
                            if (isAllDay) {
                              if (val) setEndTime(`${val}T23:59`);
                            } else {
                              setEndTime(val);
                            }
                          }}
                          min={isAllDay ? (startTime ? startTime.split('T')[0] : undefined) : (startTime || undefined)}
                          placeholder={isAllDay ? 'dd/mm/yyyy' : 'dd/mm/yyyy --:--'}
                          align="right"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 3. Hàng Lặp lại (Icon Repeat) */}
            <div className="flex items-start gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
              <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5">
                <Repeat className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0 space-y-3">
                <div ref={repeatDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setIsRepeatDropdownOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/40 dark:bg-circle-dark-canvas/40 px-3.5 py-2.5 text-xs text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-canvas/60 transition-colors text-left focus:outline-none focus:ring-1 focus:ring-circle-primary focus:border-circle-primary cursor-pointer"
                  >
                    <span className="truncate font-medium">
                      {recurrenceConfig.frequency === 'none'
                        ? 'Không lặp lại'
                        : recurrenceConfig.isCustom
                        ? formatRecurrenceSummary(recurrenceConfig, false)
                        : recurrenceConfig.frequency === 'daily'
                        ? 'Hằng ngày'
                        : recurrenceConfig.frequency === 'weekly'
                        ? 'Hằng tuần'
                        : recurrenceConfig.frequency === 'monthly'
                        ? 'Hằng tháng'
                        : 'Hằng năm'}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-circle-slate transition-transform duration-200 shrink-0 ml-2 ${
                        isRepeatDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isRepeatDropdownOpen && (
                    <div className="absolute left-0 top-full mt-1.5 w-full bg-white dark:bg-circle-dark-surface rounded-xl border border-circle-hairline dark:border-circle-dark-hairline shadow-lg z-50 py-1 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          handleRepeatOptionChange('none');
                          setIsRepeatDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                          recurrenceConfig.frequency === 'none'
                            ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                            : 'text-circle-charcoal dark:text-circle-dark-text'
                        }`}
                      >
                        <span>Không lặp lại</span>
                        {recurrenceConfig.frequency === 'none' && (
                          <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleRepeatOptionChange('daily');
                          setIsRepeatDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                          !recurrenceConfig.isCustom && recurrenceConfig.frequency === 'daily'
                            ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                            : 'text-circle-charcoal dark:text-circle-dark-text'
                        }`}
                      >
                        <span>Hằng ngày</span>
                        {!recurrenceConfig.isCustom && recurrenceConfig.frequency === 'daily' && (
                          <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleRepeatOptionChange('weekly');
                          setIsRepeatDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                          !recurrenceConfig.isCustom && recurrenceConfig.frequency === 'weekly'
                            ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                            : 'text-circle-charcoal dark:text-circle-dark-text'
                        }`}
                      >
                        <span>Hằng tuần</span>
                        {!recurrenceConfig.isCustom && recurrenceConfig.frequency === 'weekly' && (
                          <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleRepeatOptionChange('monthly');
                          setIsRepeatDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                          !recurrenceConfig.isCustom && recurrenceConfig.frequency === 'monthly'
                            ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                            : 'text-circle-charcoal dark:text-circle-dark-text'
                        }`}
                      >
                        <span>Hằng tháng</span>
                        {!recurrenceConfig.isCustom && recurrenceConfig.frequency === 'monthly' && (
                          <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleRepeatOptionChange('yearly');
                          setIsRepeatDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                          !recurrenceConfig.isCustom && recurrenceConfig.frequency === 'yearly'
                            ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                            : 'text-circle-charcoal dark:text-circle-dark-text'
                        }`}
                      >
                        <span>Hằng năm</span>
                        {!recurrenceConfig.isCustom && recurrenceConfig.frequency === 'yearly' && (
                          <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                        )}
                      </button>

                      <div className="my-1 border-t border-circle-hairline dark:border-circle-dark-hairline" />

                      <button
                        type="button"
                        onClick={() => {
                          setIsRepeatDropdownOpen(false);
                          handleRepeatOptionChange('custom');
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                          recurrenceConfig.isCustom
                            ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                            : 'text-circle-charcoal dark:text-circle-dark-text'
                        }`}
                      >
                        <span>Tùy chỉnh...</span>
                        {recurrenceConfig.isCustom && (
                          <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Kết thúc lặp lại nếu frequency !== 'none' */}
                {recurrenceConfig.frequency !== 'none' && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="text-xs font-semibold text-circle-slate dark:text-circle-dark-muted">
                      Kết thúc lặp:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsRecurrenceModified(true);
                          setRecurrenceConfig((prev) => ({
                            ...prev,
                            endType: 'never',
                            endDate: null,
                          }));
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          recurrenceConfig.endType === 'never'
                            ? 'bg-circle-primary text-circle-charcoal border-circle-primary shadow-2xs font-bold'
                            : 'bg-white dark:bg-circle-dark-surface border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
                        }`}
                      >
                        Không giới hạn
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsRecurrenceModified(true);
                          setRecurrenceConfig((prev) => ({
                            ...prev,
                            endType: 'on_date',
                            endDate: prev.endDate || (startTime ? new Date(startTime) : new Date()),
                          }));
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          recurrenceConfig.endType === 'on_date'
                            ? 'bg-circle-primary text-circle-charcoal border-circle-primary shadow-2xs font-bold'
                            : 'bg-white dark:bg-circle-dark-surface border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
                        }`}
                      >
                        Vào ngày
                      </button>
                    </div>

                    {recurrenceConfig.endType === 'on_date' && (
                      <div className="w-48">
                        <CustomDateTimePicker
                          dateOnly
                          value={
                            recurrenceConfig.endDate
                              ? formatDateKey(recurrenceConfig.endDate)
                              : ''
                          }
                          onChange={(val) => {
                            setIsRecurrenceModified(true);
                            if (!val) {
                              setRecurrenceConfig((prev) => ({
                                ...prev,
                                endType: 'never',
                                endDate: null,
                              }));
                            } else {
                              const [y, m, d] = val.split('-').map(Number);
                              const targetDate = new Date(y, m - 1, d, 23, 59, 59);
                              setRecurrenceConfig((prev) => ({
                                ...prev,
                                endType: 'on_date',
                                endDate: targetDate,
                              }));
                            }
                          }}
                          min={
                            startTime
                              ? startTime.split('T')[0]
                              : undefined
                          }
                          placeholder="dd/mm/yyyy"
                          align="left"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 5. Hàng Nhắc nhở */}
            <div className="flex items-start gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
              <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5">
                <Bell className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0 max-w-sm">
                <select
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(e.target.value)}
                  className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/40 dark:bg-circle-dark-canvas/40 px-3.5 py-2.5 text-xs text-circle-charcoal dark:text-circle-dark-text focus:outline-none focus:ring-1 focus:ring-circle-primary focus:border-circle-primary"
                >
                  <option value="none">Không nhắc</option>
                  <option value="0">Khi sự kiện diễn ra</option>
                  <option value="5">Trước 5 phút</option>
                  <option value="15">Trước 15 phút</option>
                  <option value="30">Trước 30 phút</option>
                  <option value="60">Trước 1 giờ</option>
                  <option value="120">Trước 2 giờ</option>
                  <option value="1440">Trước 1 ngày</option>
                  <option value="2880">Trước 2 ngày</option>
                </select>
              </div>
            </div>

            {/* 6. Hàng Ghi chú / Mô tả (Icon AlignLeft) */}
            <div className="flex items-start gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
              <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5">
                <AlignLeft className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={getUiExt(locale).addNotesLinksOrPreparation2}
                  className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/40 dark:bg-circle-dark-canvas/40 px-3.5 py-2.5 text-xs text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:outline-none focus:ring-1 focus:ring-circle-primary focus:border-circle-primary resize-y min-h-[96px]"
                />
              </div>
            </div>

            {submitError && (
              <div className="p-3.5 rounded-2xl bg-circle-danger/10 dark:bg-circle-dark-danger/15 text-circle-danger dark:text-circle-dark-danger border border-circle-danger/30 dark:border-circle-dark-danger/35 text-xs font-medium">
                {submitError}
              </div>
            )}
            </div>
          </div>
        </div>
      </>
      ) : detailModalState.isOpen && detailModalState.event ? (
        /* ============================================================== */
        /* FULL-VIEW CHI TIẾT LỊCH HẸN (TƯƠNG TỰ FORM TẠO/SỬA) */
        /* ============================================================== */
        <CircleEventDetailModal
          isOpen={detailModalState.isOpen}
          onClose={(finalOccDate) => {
            if (finalOccDate) {
              setSelectedDate(finalOccDate);
              setCurrentDate(finalOccDate);
            }
            setDetailModalState({ isOpen: false, event: null, occDate: null });
          }}
          event={detailModalState.event}
          occurrenceDate={detailModalState.occDate}
          circleId={circleId}
          onEdit={(ev, occDate) => {
            handleOpenEditModal(ev, occDate);
          }}
          onDelete={(ev, occDate) => {
            setDeleteModalState({
              isOpen: true,
              event: ev,
              occDate,
            });
          }}
          onCancel={(ev, occDate) => {
            setCancelModalState({
              isOpen: true,
              event: ev,
              occDate,
            });
          }}
          onRestore={(ev, occDate) => {
            setRestoreModalState({
              isOpen: true,
              event: ev,
              occDate,
            });
          }}
          onShareToChat={handleShareToChat}
        />
      ) : (
        <>
          {/* Floating Pill Controls (Full gần sát lề như lịch hẹn sự kiện) */}
          <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-30 flex flex-col items-center gap-2 px-4 md:px-6">
            <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
              {/* Left: View mode toggle pill (Theo tháng / Lịch trình sắp tới) */}
              <PillGroup>
                <PillSegment
                  active={viewMode === 'month' && !isSearchActive}
                  onClick={() => {
                    setViewMode('month');
                    setIsSearchActive(false);
                  }}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Theo tháng</span>
                </PillSegment>
                <PillSegment
                  active={viewMode === 'upcoming' && !isSearchActive}
                  onClick={() => {
                    setViewMode('upcoming');
                    setIsSearchActive(false);
                  }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>Theo lịch trình</span>
                </PillSegment>
              </PillGroup>

              {/* Right: Floating Pill Buttons: "Tìm kiếm", "Hôm nay" và "Tạo sự kiện" */}
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                {isSearchActive ? (
                  <div className="relative flex items-center animate-in fade-in duration-150">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSearchQuery(val);
                        if (val && viewMode !== 'upcoming') {
                          setViewMode('upcoming');
                        }
                        hasInitialScrolledRef.current = false;
                      }}
                      placeholder={getUiExt(locale).searchEvents}
                      className="h-9 w-44 sm:w-60 md:w-64 lg:w-72 pl-8 pr-7 rounded-full backdrop-blur-xl bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-primary ring-2 ring-circle-primary/20 shadow-xs text-xs sm:text-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 focus:outline-none transition-all"
                      autoFocus
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          hasInitialScrolledRef.current = false;
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate hover:text-circle-charcoal dark:hover:text-circle-dark-text cursor-pointer transition-colors"
                        title={getUiExt(locale).clearSearch}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleCloseSearch}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate hover:text-circle-charcoal dark:hover:text-circle-dark-text cursor-pointer transition-colors"
                        title={getUiExt(locale).closeSearch}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenSearch}
                    className="inline-flex items-center justify-center h-9 w-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text transition-all active:scale-95 cursor-pointer"
                    title={getUiExt(locale).searchEvents2}
                    aria-label={getUiExt(locale).searchEvents2}
                  >
                    <Search className="h-4 w-4" />
                  </button>
                )}

                <Pill className="px-4" onClick={goToToday}>
                  Hôm nay
                </Pill>
                <Pill variant="primary" className="px-4" onClick={handleOpenCreateModal}>
                  <Plus className="h-4 w-4" />
                  <span>Tạo sự kiện</span>
                </Pill>
              </div>
            </div>
          </div>

          {/* Scroll-under Content Layer */}
          <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-28 lg:pt-20 pb-12">
            <div className="max-w-6xl mx-auto w-full">

      {/* Main Content Area */}
      {viewMode === 'upcoming' ? (
        /* Schedule feed (Cơ chế cuộn vô tận giống tin nhắn với 5 sự kiện cũ + 15 sự kiện mới) */
        <div className="space-y-6 w-full">
          {isAllEventsLoading ? (
            <div className="flex items-center justify-center py-16">
              <LoadingIndicator label={t.common.loading} size="md" />
            </div>
          ) : groupedScheduleByDate.length === 0 ? (
            <div className="text-center py-16 rounded-2xl border border-dashed border-circle-hairline bg-white dark:bg-circle-dark-canvas p-8">
              {debouncedSearchQuery.trim() ? (
                <>
                  <Search className="h-10 w-10 text-circle-slate/40 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text">
                    Không tìm thấy sự kiện phù hợp
                  </p>
                  <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1">
                    Thử tìm kiếm với từ khóa khác hoặc kiểm tra lại chính tả.
                  </p>
                </>
              ) : (
                <>
                  <CalendarIcon className="h-10 w-10 text-circle-slate/40 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text">
                    Chưa có sự kiện nào trong lịch
                  </p>
                  <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1 mb-4">
                    Hãy nhấn vào nút &ldquo;Tạo sự kiện&rdquo; để thêm lịch trình mới cho Circle.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-circle-primary hover:bg-circle-sage text-circle-charcoal font-bold text-xs shadow-xs transition-all active:scale-95 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tạo sự kiện đầu tiên</span>
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
              {/* Nút tải sự kiện cũ hơn ở trên đỉnh (giống cuộn lên xem tin nhắn cũ) */}
              {hasMorePast && (
                <div className="flex justify-center pt-1 pb-2">
                  <button
                    type="button"
                    disabled={isLoadingMorePast}
                    onClick={handleLoadMorePast}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-dark-primary bg-circle-wash/60 dark:bg-circle-dark-surface/60 hover:bg-circle-wash dark:hover:bg-circle-dark-surface border border-circle-hairline dark:border-white/10 transition-all cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50"
                    title={getUiExt(locale).loadEarlierEvents}
                  >
                    {isLoadingMorePast ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-circle-primary" />
                        <span>Đang tải sự kiện trước đó...</span>
                      </>
                    ) : (
                      <span>Tải sự kiện trước đó (+10 sự kiện)</span>
                    )}
                  </button>
                </div>
              )}

              {groupedScheduleByDate.map(({ dateLabel, dateObj, isPast, isToday, isFuture, list }) => {
                const isCurrentTarget = dateLabel === currentTargetDateLabel;

                return (
                  <div
                    key={dateLabel}
                    id={isCurrentTarget ? 'schedule-current-target' : undefined}
                    className={`space-y-3 scroll-mt-24 ${isPast ? 'opacity-85' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <h3
                        className={`text-xs sm:text-sm font-bold transition-colors ${
                          isCurrentTarget
                            ? 'text-circle-danger dark:text-circle-dark-danger font-extrabold'
                            : isPast
                            ? 'text-circle-slate/80 dark:text-circle-dark-muted/80 font-medium'
                            : 'text-circle-charcoal dark:text-circle-dark-text font-bold'
                        }`}
                      >
                        {dateLabel}
                      </h3>
                      {isToday ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-circle-danger/10 text-circle-danger dark:text-circle-dark-danger border border-circle-danger/20">
                          Hôm nay
                        </span>
                      ) : isCurrentTarget ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-circle-danger/10 text-circle-danger dark:text-circle-dark-danger border border-circle-danger/20">
                          Sắp diễn ra
                        </span>
                      ) : null}
                    </div>
                    <div className="space-y-3">
                      {list.map((ev, evIdx) => renderScheduleEventCard(ev, dateObj, dateLabel, isPast, evIdx))}
                    </div>
                  </div>
                );
              })}

              {/* Nút tải thêm sự kiện tương lai ở cuối (giống cuộn xuống tin nhắn mới) */}
              {hasMoreFuture && (
                <div className="flex justify-center pt-3 pb-8">
                  <button
                    type="button"
                    disabled={isLoadingMoreFuture}
                    onClick={handleLoadMoreFuture}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-dark-primary bg-circle-wash/60 dark:bg-circle-dark-surface/60 hover:bg-circle-wash dark:hover:bg-circle-dark-surface border border-circle-hairline dark:border-white/10 transition-all cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50"
                    title={getUiExt(locale).loadLaterEvents}
                  >
                    {isLoadingMoreFuture ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-circle-primary" />
                        <span>Đang tải sự kiện tiếp theo...</span>
                      </>
                    ) : (
                      <span>Tải sự kiện tiếp theo (+10 sự kiện)</span>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        /* Month View Grid */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Calendar Grid (2 cols) */}
          <div className="lg:col-span-2 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas p-4 shadow-2xs space-y-4">
            {/* Month Navigator */}
            <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={prevMonth}
                  className="p-1.5 rounded-lg text-circle-slate hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
                  title={getUiExt(locale).previousMonth}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {/* Month & Year Picker (Native browser calendar popup with unlimited years) */}
                <div className="relative inline-flex items-center">
                  <div
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash border border-transparent hover:border-circle-hairline dark:hover:border-white/10 transition-all pointer-events-none"
                    title={getUiExt(locale).selectMonthAndYear}
                  >
                    <span>
                      {locale === 'vi'
                        ? `Tháng ${month} / ${year}`
                        : `${new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(year, month - 1, 1))} ${year}`}
                    </span>
                    {isMonthPickerFocused ? (
                      <ChevronDown className="h-3.5 w-3.5 text-circle-slate" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-circle-slate" />
                    )}
                  </div>
                  <input
                    ref={monthDateInputRef}
                    type="month"
                    lang={locale === 'vi' ? 'vi-VN' : 'en-US'}
                    value={`${year}-${String(month).padStart(2, '0')}`}
                    aria-label={getUiExt(locale).selectMonthAndYear}
                    onClick={() => {
                      const el = monthDateInputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
                      setIsMonthPickerFocused((prev) => {
                        const next = !prev;
                        if (next) {
                          try {
                            el?.showPicker?.();
                          } catch {
                            // Ignore unsupported gesture errors
                          }
                        } else {
                          el?.blur();
                        }
                        return next;
                      });
                    }}
                    onBlur={() => setIsMonthPickerFocused(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setIsMonthPickerFocused(false);
                        e.currentTarget.blur();
                      }
                    }}
                    onChange={(e) => {
                      setIsMonthPickerFocused(false);
                      e.currentTarget.blur();
                      const val = e.target.value;
                      if (!val) return;
                      const [y, m] = val.split('-').map(Number);
                      if (!y || !m) return;
                      setCurrentDate(new Date(y, m - 1, 1));
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
                  />
                </div>

                <button
                  type="button"
                  onClick={nextMonth}
                  className="p-1.5 rounded-lg text-circle-slate hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
                  title={getUiExt(locale).nextMonth}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <span className="text-xs text-circle-slate dark:text-circle-dark-muted font-medium">
                {events.length} sự kiện trong tháng
              </span>
            </div>

            {/* Weekday Labels (Thứ 2 đến CN) */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-circle-slate dark:text-circle-dark-muted mb-2">
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {/* Empty leading slots */}
              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="min-h-[80px] p-1 rounded-xl bg-circle-canvas/30 dark:bg-circle-dark-surface/20 border border-transparent"
                />
              ))}

              {/* Day cells */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const isSelected =
                  selectedDate.getDate() === dayNum &&
                  selectedDate.getMonth() + 1 === month &&
                  selectedDate.getFullYear() === year;

                const isToday =
                  now.getDate() === dayNum &&
                  now.getMonth() + 1 === month &&
                  now.getFullYear() === year;

                const dayEvents = eventsByDay.get(dayNum) || [];

                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => setSelectedDate(new Date(year, month - 1, dayNum))}
                    className={`min-h-[80px] p-1.5 rounded-xl border text-center flex flex-col justify-between items-center transition-all cursor-pointer group active:scale-95 ${
                      isSelected
                        ? 'border-circle-primary ring-2 ring-circle-primary/20 bg-circle-wash dark:bg-circle-dark-wash'
                        : isToday
                        ? 'border-circle-primary/40 bg-circle-wash/60'
                        : 'border-circle-hairline/60 dark:border-circle-dark-hairline/40 hover:bg-circle-wash/50 dark:hover:bg-circle-dark-surface/50'
                    }`}
                  >
                    {/* Top: Số ngày căn giữa */}
                    <div className="flex items-center justify-center w-full">
                      <span
                        className={`text-xs font-bold h-6 w-6 rounded-full flex items-center justify-center transition-all ${
                          isToday
                            ? 'bg-circle-primary text-circle-charcoal font-bold'
                            : isSelected
                            ? 'text-circle-sage dark:text-circle-dark-primary font-extrabold'
                            : 'text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-primary'
                        }`}
                      >
                        {dayNum}
                      </span>
                    </div>

                    {/* Bottom: Dấu chấm nhỏ căn giữa, nhỏ hơn và gần nhau hơn */}
                    {dayEvents.length > 0 && (
                      <div className="w-full flex items-center justify-center gap-0.5 flex-wrap pb-1">
                        {dayEvents.slice(0, 5).map((ev, evIdx) => {
                          const isCancelled = Boolean(ev.isCancelled);
                          return (
                            <span
                              key={`${(ev as any).occurrenceInstanceId || ev.id}-${evIdx}`}
                              title={ev.eventTitle}
                              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                                isCancelled
                                  ? 'bg-circle-danger'
                                  : isSelected
                                  ? 'bg-circle-primary dark:bg-circle-dark-primary'
                                  : isToday
                                  ? 'bg-circle-primary dark:bg-circle-dark-primary'
                                  : 'bg-circle-sage dark:bg-circle-dark-primary'
                              }`}
                            />
                          );
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Day Events Details (1 col) */}
          <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas p-4 shadow-2xs flex flex-col h-full">
            <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline mb-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-circle-dark-muted">
                  Lịch trình ngày
                </h2>
                <p className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {selectedDate.toLocaleDateString('vi-VN', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3">
              {isLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-5 w-5 animate-spin text-circle-slate" />
                </div>
              ) : selectedDayEvents.length === 0 ? (
                <div className="text-center py-12">
                  <Clock className="h-8 w-8 text-circle-slate/40 mx-auto mb-2" />
                  <p className="text-xs font-medium text-circle-slate dark:text-circle-dark-muted">
                    Không có lịch hẹn nào trong ngày này
                  </p>
                </div>
              ) : (
                selectedDayEvents.map((ev, evIdx) => {
                  const evType = (ev.eventType || CalendarEventType.EVENT) as CalendarEventType;
                  const isOccCancelled = Boolean(ev.isCancelled);
                  const isOccEnded = isOccurrenceEnded(ev, selectedDate);
                  const occKey = formatDateKey(selectedDate);

                  return (
                    <div
                      key={`${(ev as any).occurrenceInstanceId || ev.id}-${evIdx}`}
                      id={`calendar-event-${ev.id}-${evIdx}`}
                      onClick={() => {
                        setDetailModalState({
                          isOpen: true,
                          event: ev,
                          occDate: new Date(selectedDate),
                        });
                      }}
                      className={`rounded-xl border p-3 space-y-2.5 transition-all cursor-pointer hover:border-circle-primary/60 hover:shadow-xs ${
                        isOccCancelled
                          ? 'border-circle-danger/40 bg-circle-danger/10 dark:border-circle-dark-danger/40 dark:bg-circle-dark-danger/15'
                          : 'border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-surface'
                      }`}
                    >
                      {/* Row 1: Tiêu đề & Tag Đã Hủy */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {renderCalendarTypeIcon(evType, 'h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0')}
                        <span
                          className={`text-xs sm:text-sm font-bold ${
                            isOccCancelled
                              ? 'text-circle-danger dark:text-circle-dark-danger line-through'
                              : 'text-circle-charcoal dark:text-circle-dark-text'
                          }`}
                        >
                          {ev.eventTitle}
                        </span>
                        {evType !== CalendarEventType.EVENT && (
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-circle-primary/10 text-circle-sage dark:text-circle-dark-primary border border-circle-primary/20">
                            {evType === CalendarEventType.REMINDER ? t.collab.calendarTypeReminder : t.collab.calendarTypeAnniversary}
                          </span>
                        )}
                        {isOccCancelled && (
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-circle-danger/10 text-circle-danger border border-circle-danger/20">
                            Đã hủy
                          </span>
                        )}
                      </div>

                      {/* Row 2: Thời gian diễn ra */}
                      <div className="flex items-center gap-1.5 text-xs text-circle-sage dark:text-circle-dark-primary font-medium">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>{formatEventTimeForDate(ev, selectedDate)}</span>
                      </div>

                      {/* Row 3: Địa điểm */}
                      {ev.location && (
                        <div className="text-xs text-circle-slate dark:text-circle-dark-muted min-w-0">
                          <EventLocationDisplay location={ev.location} className="text-xs" />
                        </div>
                      )}

                      {/* Row 4: 3 Nút phản hồi nhanh RSVP (Chỉ cho Sự kiện) */}
                      {evType === CalendarEventType.EVENT && (() => {
                        const rsvps = ev.rsvps || [];
                        const myVote = rsvps.find((r) => r.userId === user?.id && (r.occurrenceDate === occKey || !r.occurrenceDate))?.status;

                        return (
                          <div
                            className="pt-2 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60 flex items-center justify-end gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {[
                              { status: EventRsvpStatus.YES, label: 'Tham gia', icon: Check, active: 'bg-circle-success/15 dark:bg-circle-dark-success/15 text-circle-success dark:text-circle-dark-success border-circle-success/40 dark:border-circle-dark-success/40 font-bold', hover: 'hover:border-circle-success/50 dark:hover:border-circle-dark-success/50 hover:text-circle-success dark:hover:text-circle-dark-success' },
                              { status: EventRsvpStatus.MAYBE, label: 'Chưa chắc', icon: HelpCircle, active: 'bg-circle-warning/15 dark:bg-circle-dark-warning/15 text-circle-warning dark:text-circle-dark-warning border-circle-warning/40 dark:border-circle-dark-warning/40 font-bold', hover: 'hover:border-circle-warning/50 dark:hover:border-circle-dark-warning/50 hover:text-circle-warning dark:hover:text-circle-dark-warning' },
                              { status: EventRsvpStatus.NO, label: 'Bận', icon: X, active: 'bg-circle-danger/15 dark:bg-circle-dark-danger/15 text-circle-danger dark:text-circle-dark-danger border-circle-danger/40 dark:border-circle-dark-danger/40 font-bold', hover: 'hover:border-circle-danger/50 dark:hover:border-circle-dark-danger/50 hover:text-circle-danger dark:hover:text-circle-dark-danger' },
                            ].map((btn) => {
                              const isSelected = myVote === btn.status;
                              const Icon = btn.icon;
                              return (
                                <button
                                  key={btn.status}
                                  type="button"
                                  disabled={isOccCancelled || isOccEnded || rsvpMutation.isPending || isApplyingPollScope}
                                  onClick={() => handleCardRsvpClick(ev, btn.status, new Date(selectedDate))}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border transition-all cursor-pointer ${
                                    isSelected
                                      ? btn.active
                                      : `bg-white dark:bg-circle-dark-surface text-circle-slate dark:text-circle-dark-muted border-circle-hairline dark:border-white/10 ${btn.hover}`
                                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                                >
                                  {isSelected && <Icon className="h-3 w-3 shrink-0" />}
                                  <span>{btn.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
            </div>
          </div>
        </>
      )}



      {/* ============================================================== */}
      {/* MODAL PHẠM VI ÁP DỤNG KHI BÌNH CHỌN TRÊN THẺ CHO SỰ KIỆN LẶP LẠI */}
      {/* ============================================================== */}
      {pollScopeState && pollScopeState.isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-5 shadow-2xl space-y-4">
            <div>
              <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                Bạn muốn áp dụng thay đổi như thế nào ?
              </h4>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={isApplyingPollScope}
                onClick={() => handleApplyPollScope('this')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer disabled:opacity-50"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Chỉ lần này
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Chỉ áp dụng phản hồi cho riêng ngày {formatDateOnly(pollScopeState.occDate)}, các lần khác giữ nguyên.
                </p>
              </button>

              <button
                type="button"
                disabled={isApplyingPollScope}
                onClick={() => handleApplyPollScope('future')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer disabled:opacity-50"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Lần này và các lần tiếp theo
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Áp dụng phản hồi từ ngày {formatDateOnly(pollScopeState.occDate)} trở đi.
                </p>
              </button>

              <button
                type="button"
                disabled={isApplyingPollScope}
                onClick={() => handleApplyPollScope('all')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer disabled:opacity-50"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Tất cả các lần
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Cập nhật phản hồi cho toàn bộ các lần diễn ra trong chuỗi lặp lại.
                </p>
              </button>
            </div>

            <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex justify-end">
              <button
                type="button"
                disabled={isApplyingPollScope}
                onClick={() => setPollScopeState(null)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* POPUP TÙY CHỈNH QUY TẮC LẶP */}
      {/* ============================================================== */}
      <CustomRecurrenceModal
        isOpen={isCustomRepeatOpen}
        onClose={() => setIsCustomRepeatOpen(false)}
        config={recurrenceConfig}
        startDate={startTime ? new Date(startTime) : new Date()}
        onApply={(updated) => {
          setIsRecurrenceModified(true);
          setRecurrenceConfig(updated);
        }}
      />

      



      {/* ============================================================== */}
      {/* MODAL CẢNH BÁO: THAY ĐỔI CHƯA LƯU */}
      {/* ============================================================== */}
      {showUnsavedChangesModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-5 shadow-2xl space-y-4">
            <div className="space-y-1.5">
              <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                Thay đổi chưa lưu
              </h4>
              <p className="text-xs text-circle-slate dark:text-circle-dark-muted leading-relaxed">
                Bạn muốn bỏ nội dung chỉnh sửa hay tiếp tục chỉnh sửa?
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline">
              <button
                type="button"
                onClick={handleForceCloseForm}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-circle-danger dark:text-circle-dark-danger hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 border border-circle-danger/40 dark:border-circle-dark-danger/40 transition-colors cursor-pointer"
              >
                Bỏ nội dung chỉnh sửa
              </button>
              <button
                type="button"
                onClick={() => setShowUnsavedChangesModal(false)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-circle-charcoal bg-circle-primary hover:bg-circle-sage transition-colors shadow-xs cursor-pointer active:scale-95"
              >
                Tiếp tục chỉnh sửa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* SCOPE CONFIRMATION MODAL CHO LƯU / SỬA (3 OPTIONS) */}
      {/* ============================================================== */}
      {showScopeModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-5 shadow-2xl space-y-4">
            <div>
              <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                Bạn muốn áp dụng thay đổi như thế nào ?
              </h4>
            </div>

            <div className="space-y-2">
              {!hasRecurrenceRuleChanged && (
                <button
                  type="button"
                  onClick={() => {
                    setShowScopeModal(false);
                    handleCreateOrUpdateEvent('this');
                  }}
                  className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all"
                >
                  <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                    Chỉ lần này
                  </p>
                  <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                    Chỉ thay đổi riêng ngày {editingOccurrenceDate ? formatDateOnly(editingOccurrenceDate) : ''}, các lần khác giữ nguyên.
                  </p>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowScopeModal(false);
                  handleCreateOrUpdateEvent('future');
                }}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Lần này và các lần tiếp theo
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  {hasRecurrenceRuleChanged
                    ? `Áp dụng chu kỳ lặp mới từ ngày ${startTime ? formatDateOnly(new Date(startTime)) : ''} trở đi (các lần trước đó giữ nguyên lịch cũ).`
                    : `Cập nhật thông tin (tên, địa điểm, ghi chú) từ ngày ${startTime ? formatDateOnly(new Date(startTime)) : ''} trở đi, chu kỳ lặp được giữ nguyên 100%.`}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowScopeModal(false);
                  handleCreateOrUpdateEvent('all');
                }}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Tất cả các lần
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Cập nhật toàn bộ các lần diễn ra trong chuỗi lặp lại.
                </p>
              </button>
            </div>

            <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex justify-end">
              <button
                type="button"
                onClick={() => setShowScopeModal(false)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* SCOPE CONFIRMATION MODAL CHO XÓA (3 OPTIONS HOẶC CONFIRM ĐƠN) */}
      {/* ============================================================== */}
      {deleteModalState.isOpen && deleteModalState.event && (() => {
        const ev = deleteModalState.event;
        const occD = deleteModalState.occDate || selectedDate || new Date(ev.startTime);
        const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
        const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');

        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-sm rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-5 shadow-2xl space-y-4">
              <div>
                <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {isRecurring ? 'Xóa sự kiện lặp lại' : 'Xóa vĩnh viễn sự kiện'}
                </h4>
                <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1">
                  {isRecurring
                    ? 'Bạn muốn xóa sự kiện này cho lần diễn ra này, các lần tiếp theo hay tất cả các lần?'
                    : 'Bạn có chắc chắn muốn xóa vĩnh viễn sự kiện này khỏi lịch nhóm?'}
                </p>
              </div>

              {isRecurring ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => executeDelete('this')}
                    className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-danger/50 hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 transition-all"
                  >
                    <p className="text-xs font-bold text-circle-danger dark:text-circle-dark-danger">
                      Chỉ xóa lần này
                    </p>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      Ẩn sự kiện vào ngày {formatDateOnly(occD)}. Các lần khác vẫn hiển thị bình thường.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => executeDelete('future')}
                    className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-danger/50 hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 transition-all"
                  >
                    <p className="text-xs font-bold text-circle-danger dark:text-circle-dark-danger">
                      Xóa lần này và các lần tiếp theo
                    </p>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      Ngừng chuỗi lặp lại từ ngày {formatDateOnly(occD)} trở đi.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => executeDelete('all')}
                    className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-danger/50 hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 transition-all"
                  >
                    <p className="text-xs font-bold text-circle-danger dark:text-circle-dark-danger">
                      Xóa tất cả các lần
                    </p>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      Xóa vĩnh viễn toàn bộ chuỗi sự kiện khỏi lịch nhóm.
                    </p>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-circle-hairline">
                  <button
                    type="button"
                    onClick={() => setDeleteModalState({ isOpen: false, event: null, occDate: null })}
                    className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash transition-colors"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    onClick={() => executeDelete('all')}
                    className="px-4 py-1.5 rounded-xl text-xs font-bold bg-circle-danger hover:bg-circle-danger text-white transition-colors"
                  >
                    Xác nhận xóa
                  </button>
                </div>
              )}

              {isRecurring && (
                <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDeleteModalState({ isOpen: false, event: null, occDate: null })}
                    className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash transition-colors"
                  >
                    Đóng
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ============================================================== */}
      {/* SCOPE CONFIRMATION MODAL CHO HỦY (3 OPTIONS HOẶC CONFIRM ĐƠN) */}
      {/* ============================================================== */}
      {cancelModalState.isOpen && cancelModalState.event && (() => {
        const ev = cancelModalState.event;
        const occD = cancelModalState.occDate || selectedDate || new Date(ev.startTime);
        const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
        const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');

        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-sm rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-5 shadow-2xl space-y-4">
              <div>
                <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {isRecurring ? 'Hủy sự kiện lặp lại' : 'Hủy lịch hẹn'}
                </h4>
                <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1">
                  {isRecurring
                    ? 'Bạn muốn hủy sự kiện này cho lần diễn ra này, các lần tiếp theo hay tất cả các lần?'
                    : 'Bạn có chắc chắn muốn hủy lịch hẹn này? Sự kiện sẽ được đánh dấu [Đã hủy] và giữ lại trên lịch nhóm.'}
                </p>
              </div>

              {isRecurring ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => executeCancel('this')}
                    className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-warning/50 hover:bg-circle-warning/10 dark:hover:bg-circle-dark-warning/15 transition-all"
                  >
                    <p className="text-xs font-bold text-circle-warning dark:text-circle-dark-warning">
                      Chỉ hủy lần này
                    </p>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      Đánh dấu đã hủy cho ngày {formatDateOnly(occD)}. Lịch hẹn vẫn lưu lại để nhóm theo dõi.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => executeCancel('future')}
                    className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-warning/50 hover:bg-circle-warning/10 dark:hover:bg-circle-dark-warning/15 transition-all"
                  >
                    <p className="text-xs font-bold text-circle-warning dark:text-circle-dark-warning">
                      Hủy lần này và các lần tiếp theo
                    </p>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      Đánh dấu đã hủy từ ngày {formatDateOnly(occD)} trở đi.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => executeCancel('all')}
                    className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-warning/50 hover:bg-circle-warning/10 dark:hover:bg-circle-dark-warning/15 transition-all"
                  >
                    <p className="text-xs font-bold text-circle-warning dark:text-circle-dark-warning">
                      Hủy tất cả các lần
                    </p>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      Đánh dấu đã hủy cho toàn bộ chuỗi sự kiện.
                    </p>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-circle-hairline">
                  <button
                    type="button"
                    onClick={() => setCancelModalState({ isOpen: false, event: null, occDate: null })}
                    className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash transition-colors"
                  >
                    Quay lại
                  </button>
                  <button
                    type="button"
                    onClick={() => executeCancel('all')}
                    className="px-4 py-1.5 rounded-xl text-xs font-bold bg-circle-warning hover:bg-circle-warning text-white transition-colors"
                  >
                    Xác nhận hủy
                  </button>
                </div>
              )}

              {isRecurring && (
                <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCancelModalState({ isOpen: false, event: null, occDate: null })}
                    className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash transition-colors"
                  >
                    Đóng
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ============================================================== */}
      {/* SCOPE CONFIRMATION MODAL CHO KHÔI PHỤC (2 OPTIONS HOẶC CONFIRM ĐƠN) */}
      {/* ============================================================== */}
      {restoreModalState.isOpen && restoreModalState.event && (() => {
        const ev = restoreModalState.event;
        const occD = restoreModalState.occDate || selectedDate || new Date(ev.startTime);
        const { recurrenceConfig: parsedRec } = parseEventRecurrence(ev.description);
        const isRecurring = Boolean(parsedRec && parsedRec.frequency !== 'none');

        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-sm rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-5 shadow-2xl space-y-4">
              <div>
                <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {isRecurring ? 'Khôi phục sự kiện lặp lại' : 'Khôi phục lịch hẹn'}
                </h4>
                <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1">
                  {isRecurring
                    ? 'Bạn muốn khôi phục sự kiện này cho lần diễn ra này hay khôi phục tất cả các lần?'
                    : 'Bạn có chắc chắn muốn khôi phục lịch hẹn này? Lịch hẹn sẽ hoạt động bình thường trở lại.'}
                </p>
              </div>

              {isRecurring ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => executeRestore('this')}
                    className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-success/50 hover:bg-circle-success/10 dark:hover:bg-circle-dark-success/15 transition-all cursor-pointer"
                  >
                    <p className="text-xs font-bold text-circle-success dark:text-circle-dark-success">
                      Chỉ khôi phục lần này
                    </p>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      Khôi phục lịch hẹn cho ngày {formatDateOnly(occD)}. Lịch hẹn sẽ hoạt động bình thường trở lại.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => executeRestore('all')}
                    className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-success/50 hover:bg-circle-success/10 dark:hover:bg-circle-dark-success/15 transition-all cursor-pointer"
                  >
                    <p className="text-xs font-bold text-circle-success dark:text-circle-dark-success">
                      Khôi phục tất cả các lần
                    </p>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      Khôi phục trạng thái hoạt động cho toàn bộ chuỗi sự kiện.
                    </p>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-circle-hairline">
                  <button
                    type="button"
                    onClick={() => setRestoreModalState({ isOpen: false, event: null, occDate: null })}
                    className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash transition-colors cursor-pointer"
                  >
                    Quay lại
                  </button>
                  <button
                    type="button"
                    onClick={() => executeRestore('all')}
                    className="px-4 py-1.5 rounded-xl text-xs font-bold bg-circle-primary hover:bg-circle-success text-circle-charcoal transition-colors cursor-pointer"
                  >
                    Xác nhận khôi phục
                  </button>
                </div>
              )}

              {isRecurring && (
                <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex justify-end">
                  <button
                    type="button"
                    onClick={() => setRestoreModalState({ isOpen: false, event: null, occDate: null })}
                    className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash transition-colors cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
