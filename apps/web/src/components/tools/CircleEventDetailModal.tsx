import React, { useState } from 'react';
import {
  X,
  Clock,
  MapPin,
  Calendar as CalendarIcon,
  Bell,
  Users,
  Repeat,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Trash2,
  Share2,
  Ban,
  RotateCcw,
  Check,
    AlignLeft,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { CalendarEventEntity, CalendarEventType, EventRsvpStatus } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import {
  parseEventRecurrence,
  formatRecurrenceSummary,
  formatDateOnly,
  formatDateKey,
  getWeekdayNumber,
  serializeRecurrence,
  RecurrenceConfig,
  isEventCancelledOnDate,
  getNextOrPrevOccurrence,
  getActiveStageForDate,
  getNthOrderFromDate, locales, getUiExt } from '@circle/shared';
import { useAuth } from '../../context/AuthContext';
import { useCircleStore } from '../../stores/circle.store';
import { Avatar } from '../ui/Avatar';
import { ReactionListModal, type ReactionListMember } from '../ui/ReactionListModal';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
import {
  useCalendarEventDetailQuery,
  useRespondEventRsvpMutation,
  useUpdateCalendarEventMutation,
} from '../../hooks/use-circle-tools';
import { parseEventLocation } from './EventLocationDisplay';

interface CircleEventDetailModalProps {
  isOpen: boolean;
  onClose: (finalOccDate?: Date) => void;
  event: CalendarEventEntity | null;
  occurrenceDate: Date | null;
  circleId: string;
  onEdit: (ev: CalendarEventEntity, occDate: Date) => void;
  onDelete: (ev: CalendarEventEntity, occDate: Date) => void;
  onCancel: (ev: CalendarEventEntity, occDate: Date) => void;
  onRestore: (ev: CalendarEventEntity, occDate: Date) => void;
  onShareToChat?: (eventId: string) => void;
  onEventUpdated?: (updated: CalendarEventEntity, activeOccDate?: Date) => void;
}

export const CircleEventDetailModal: React.FC<CircleEventDetailModalProps> = ({
  isOpen,
  onClose,
  event,
  occurrenceDate,
  circleId,
  onEdit,
  onDelete,
  onCancel,
  onRestore,
  onShareToChat,
  onEventUpdated,
}) => {
  const { user } = useAuth();
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const canManageEvent = Boolean(
    event &&
      (event.creator?.userId === user?.id ||
        event.createdById === user?.id ||
        (activeCircle?.id === event.circleId && activeCircle?.role === 'OWNER')),
  );
  const locale = useLanguageStore((s) => s.locale);
  const [currentOccDate, setCurrentOccDate] = useState<Date>(() => occurrenceDate || new Date());
  
  // Tách biệt hoàn toàn: Modal Danh sách phản hồi & Modal Bình chọn
  const [showAttendeesModal, setShowAttendeesModal] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // Reminder Scope & Confirmation Modals
  const [showReminderScopeModal, setShowReminderScopeModal] = useState(false);
  const [showReminderConfirmModal, setShowReminderConfirmModal] = useState(false);
  const [pendingReminderValue, setPendingReminderValue] = useState<string | null>(null);

  // Poll Vote Scope Modal cho sự kiện lặp lại
  const [showPollScopeModal, setShowPollScopeModal] = useState(false);
  const [pendingPollStatus, setPendingPollStatus] = useState<EventRsvpStatus | null>(null);

  const rsvpMutation = useRespondEventRsvpMutation(circleId);
  const updateMutation = useUpdateCalendarEventMutation(circleId);
  const { data: liveEventDetail } = useCalendarEventDetailQuery(
    circleId,
    event?.id ?? null,
    isOpen && Boolean(event?.id),
  );
  const membersQuery = useCircleMembersQuery(circleId, { enabled: isOpen && showAttendeesModal });

  // Sync occurrence date when prop changes
  const lastSyncedEventKeyRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!isOpen || !event) {
      lastSyncedEventKeyRef.current = null;
      return;
    }
    const occMs = occurrenceDate ? occurrenceDate.getTime() : '';
    const nextKey = `${event.id}:${occMs}`;
    if (lastSyncedEventKeyRef.current === nextKey) return;
    lastSyncedEventKeyRef.current = nextKey;
    if (occurrenceDate) {
      setCurrentOccDate(new Date(occurrenceDate));
    } else {
      setCurrentOccDate(new Date(event.startTime));
    }
  }, [isOpen, occurrenceDate, event]);

  const calculatedDiffMins = (() => {
    if (!event) return 'none';
    const { recurrenceConfig: parsedRec } = parseEventRecurrence(event.description);
    const occKey = formatDateKey(currentOccDate);
    const ex = parsedRec?.exceptions?.[occKey];
    const masterRem =
      (event as any).masterReminderTime !== undefined
        ? (event as any).masterReminderTime
        : event.reminderTime;
    const effectiveReminder = ex && ex.reminderTime !== undefined ? ex.reminderTime : masterRem;
    if (!effectiveReminder) return 'none';

    const masterStart = new Date((event as any).masterStartTime || event.startTime);
    let baseStart = masterStart;
    if (ex && ex.reminderTime !== undefined) {
      if (ex.startTime) {
        baseStart = new Date(ex.startTime);
      } else {
        baseStart = new Date(currentOccDate);
        baseStart.setHours(masterStart.getHours(), masterStart.getMinutes(), 0, 0);
      }
    }

    const mins = Math.round((baseStart.getTime() - new Date(effectiveReminder).getTime()) / 60000);
    if (mins <= 0) return '0';
    const standardOptions = [0, 5, 15, 30, 60, 120, 1440, 2880];
    return String(standardOptions.find((option) => Math.abs(option - mins) <= 1) ?? mins);
  })();
  const [currentReminderValue, setCurrentReminderValue] = useState(calculatedDiffMins);
  const [isUpdatingReminder, setIsUpdatingReminder] = useState(false);

  React.useEffect(() => {
    setCurrentReminderValue(calculatedDiffMins);
  }, [calculatedDiffMins]);

  if (!isOpen || !event) return null;

  const eventType = ((event as any).eventType || CalendarEventType.EVENT) as CalendarEventType;
  const { cleanDesc, recurrenceConfig } = parseEventRecurrence(event.description);
  const isThisOccurrenceCancelled = isEventCancelledOnDate(event, currentOccDate);
  const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');

  // Time calculations using masterStartTime to preserve series boundary
  const rawMasterStart = (event as any).masterStartTime || event.startTime;
  const rawMasterEnd = (event as any).masterEndTime !== undefined ? (event as any).masterEndTime : event.endTime;
  const evStart = new Date(rawMasterStart);
  const evEnd = rawMasterEnd ? new Date(rawMasterEnd) : null;

  const occStartDate = new Date(currentOccDate);
  occStartDate.setHours(evStart.getHours(), evStart.getMinutes(), 0, 0);

  const diffMs = evEnd ? evEnd.getTime() - evStart.getTime() : 0;
  const occEndDate = new Date(occStartDate.getTime() + Math.max(0, diffMs));
  const isOccEnded = occEndDate.getTime() <= Date.now();

  const isSameDay =
    occStartDate.getFullYear() === occEndDate.getFullYear() &&
    occStartDate.getMonth() === occEndDate.getMonth() &&
    occStartDate.getDate() === occEndDate.getDate();

  // Determine active stage or rule at currentOccDate
  const currentOccKey = formatDateKey(currentOccDate);
  const activeStage = recurrenceConfig?.stages?.length
    ? getActiveStageForDate(recurrenceConfig.stages, currentOccKey, currentOccDate)
    : null;

  const activeRule = activeStage || recurrenceConfig;

  // Recurrence summary text: dynamically reflects active stage/rule at currentOccDate
  const repeatSummaryText = (() => {
    if (!activeRule || activeRule.frequency === 'none') {
      if (recurrenceConfig && recurrenceConfig.frequency !== 'none') {
        const raw = formatRecurrenceSummary(recurrenceConfig, false);
        return raw.toLowerCase().startsWith('lặp lại')
          ? raw
          : `Lặp lại ${raw.charAt(0).toLowerCase() + raw.slice(1)}`;
      }
      return '';
    }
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
    const raw = formatRecurrenceSummary(cfg, false);
    return raw.toLowerCase().startsWith('lặp lại')
      ? raw
      : `Lặp lại ${raw.charAt(0).toLowerCase() + raw.slice(1)}`;
  })();

  const currentTitle = (() => {
    const ex = recurrenceConfig?.exceptions?.[currentOccKey];
    if (ex?.eventTitle) return ex.eventTitle;
    if (activeStage?.eventTitle) return activeStage.eventTitle;
    return (event as any).masterTitle || event.eventTitle;
  })();

  const currentLocation = (() => {
    const ex = recurrenceConfig?.exceptions?.[currentOccKey];
    if (ex?.location !== undefined) return ex.location;
    if (activeStage?.location !== undefined) return activeStage.location;
    return event.location;
  })();

  // When user picks an option in the Reminder dropdown: ask confirmation/scope first
  const handleReminderSelectChange = (newVal: string) => {
    if (!canManageEvent || isThisOccurrenceCancelled || isUpdatingReminder) return;
    if (newVal === currentReminderValue) return;

    setPendingReminderValue(newVal);
    if (isRecurring) {
      setShowReminderScopeModal(true);
    } else {
      setShowReminderConfirmModal(true);
    }
  };

  const handleCancelReminderModal = () => {
    setShowReminderScopeModal(false);
    setShowReminderConfirmModal(false);
    setCurrentReminderValue(calculatedDiffMins);
    setPendingReminderValue(null);
  };

  const handleApplyReminder = async (scope: 'this' | 'future' | 'all') => {
    const newVal = pendingReminderValue;
    if (!newVal) return;

    setShowReminderScopeModal(false);
    setShowReminderConfirmModal(false);
    setCurrentReminderValue(newVal);
    setIsUpdatingReminder(true);

    try {
      const diffMins = newVal !== 'none' ? Number.parseInt(newVal, 10) : null;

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

        const updated = await updateMutation.mutateAsync({
          eventId: event.id,
          input: {
            description: updatedParentDesc,
          },
        });
        onEventUpdated?.(updated, currentOccDate);
      } else {
        // Apply to all / future series (or standalone event)
        let newReminderIso: string | null = null;
        if (diffMins !== null) {
          const s = new Date((event as any).masterStartTime || event.startTime);
          s.setMinutes(s.getMinutes() - diffMins);
          newReminderIso = s.toISOString();
        }

        const updated = await updateMutation.mutateAsync({
          eventId: event.id,
          input: {
            reminderTime: newReminderIso,
          },
        });
        onEventUpdated?.(updated, currentOccDate);
      }
    } catch (err: any) {
      console.warn('Failed to update reminder:', err);
      setCurrentReminderValue(calculatedDiffMins);
    } finally {
      setIsUpdatingReminder(false);
      setPendingReminderValue(null);
    }
  };

  // Location parsing
  const parsedLocation = currentLocation ? parseEventLocation(currentLocation) : null;

  // RSVP statistics (per occurrence, deduplicated by userId) — prefer live event detail query
  // so status changes from chat, detail modal, or realtime sockets appear immediately.
  const t = locales[locale];
  const rsvpSource = liveEventDetail?.rsvps ?? event.rsvps ?? [];
  const rsvps = (() => {
    const filtered = rsvpSource.filter(
      (r) => !r.occurrenceDate || r.occurrenceDate === currentOccKey,
    );
    const byUser = new Map<string, (typeof filtered)[number]>();
    for (const r of filtered) {
      const rUserId = r?.userId || r?.user?.id;
      if (!rUserId) continue;
      const existing = byUser.get(rUserId);
      if (!existing || (r.occurrenceDate === currentOccKey && existing.occurrenceDate !== currentOccKey)) {
        byUser.set(rUserId, r);
      }
    }
    return Array.from(byUser.values());
  })();
  const myRsvp = rsvps.find((r) => (r.userId || r.user?.id) === user?.id)?.status;
  const rsvpStatusLabel = (status: EventRsvpStatus) =>
    status === EventRsvpStatus.YES
      ? t.collab.rsvpGoing
      : status === EventRsvpStatus.MAYBE
        ? t.collab.rsvpMaybe
        : t.collab.rsvpDeclined;
  const yesRsvps = rsvps.filter((r) => r.status === EventRsvpStatus.YES);
  const maybeRsvps = rsvps.filter((r) => r.status === EventRsvpStatus.MAYBE);
  const noRsvps = rsvps.filter((r) => r.status === EventRsvpStatus.NO);
  const totalRsvps = rsvps.length;

  const handleVote = (status: EventRsvpStatus) => {
    if (eventType !== CalendarEventType.EVENT || isThisOccurrenceCancelled || isOccEnded || rsvpMutation.isPending) return;
    rsvpMutation.mutate({ eventId: event.id, status, occurrenceDate: currentOccKey });
  };

  // Click chọn phương án bình chọn: Nếu là sự kiện lặp lại thì hỏi scope trước
  const handleVoteOptionClick = (status: EventRsvpStatus) => {
    if (eventType !== CalendarEventType.EVENT || isThisOccurrenceCancelled || isOccEnded || rsvpMutation.isPending) return;
    setShowPollModal(false);
    if (isRecurring) {
      setPendingPollStatus(status);
      setShowPollScopeModal(true);
    } else {
      handleVote(status);
    }
  };

  const handleApplyPollScope = async (_scope: 'this' | 'future' | 'all') => {
    const status = pendingPollStatus;
    if (!status) return;

    setShowPollScopeModal(false);

    try {
      await rsvpMutation.mutateAsync({ eventId: event.id, status, occurrenceDate: currentOccKey });
    } catch (err: any) {
      console.warn('Failed to apply poll vote scope:', err);
    } finally {
      setPendingPollStatus(null);
    }
  };

  // Boundary check for occurrences: cannot go prior to initial start date
  const evStartDay = new Date(evStart.getFullYear(), evStart.getMonth(), evStart.getDate());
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
    if (!isRecurring) return;
    if (direction === 'prev' && isPrevDisabled) return;
    if (direction === 'next' && isNextDisabled) return;

    const target = getNextOrPrevOccurrence(currentOccDate, recurrenceConfig, direction, rawMasterStart);
    const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());

    if (direction === 'prev' && targetDay.getTime() < evStartDay.getTime()) {
      return;
    }
    if (
      direction === 'next' &&
      recurrenceConfig?.endType === 'on_date' &&
      recurrenceConfig?.endDate
    ) {
      const endDay = new Date(
        new Date(recurrenceConfig.endDate).getFullYear(),
        new Date(recurrenceConfig.endDate).getMonth(),
        new Date(recurrenceConfig.endDate).getDate(),
      );
      if (targetDay.getTime() > endDay.getTime()) {
        return;
      }
    }

    setCurrentOccDate(target);
  };

  const handleShareClick = () => {
    if (onShareToChat) {
      onShareToChat(event.id);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  return (
    <>
      {/* Floating Pill Buttons Bar (No static heading, pure floating controls with scroll-under content) */}
      <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-30 flex flex-col items-center gap-2 px-4 md:px-6">
        <div className="w-full flex items-center justify-between gap-3">
          {/* Left: Nút Quay lại dạng ngày tháng năm - Floating Pill Button */}
          <button
            type="button"
            onClick={() => onClose(currentOccDate)}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text font-bold text-xs sm:text-sm transition-all active:scale-95 cursor-pointer"
            title={getUiExt(locale).backToCalendar}
          >
          <ChevronLeft className="w-4 h-4 text-circle-sage dark:text-circle-dark-primary" />
          <span>
            {currentOccDate.toLocaleDateString('vi-VN', {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })}
          </span>
        </button>

        {/* Right: Cụm Floating Pill Buttons (Share, Sửa, Hủy/Khôi phục, Xóa) */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {onShareToChat && (
            <button
              type="button"
              onClick={handleShareClick}
              title={getUiExt(locale).shareToGroupChat}
              className="flex items-center justify-center h-9 w-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-dark-primary transition-all active:scale-95 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-circle-slate dark:text-circle-dark-muted" />
            </button>
          )}

          {canManageEvent && (
            <>
              {(eventType !== CalendarEventType.EVENT || isRecurring || !isOccEnded) && (
                <button
                  type="button"
                  onClick={() => onEdit(event, currentOccDate)}
                  title={
                    eventType === CalendarEventType.REMINDER
                      ? locales[locale].collab.editReminderTitle
                      : eventType === CalendarEventType.ANNIVERSARY
                      ? locales[locale].collab.editAnniversaryTitle
                      : locales[locale].collab.editEventTitle
                  }
                  className="flex items-center justify-center h-9 w-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-dark-primary transition-all active:scale-95 cursor-pointer"
                >
                  <Pencil className="w-4 h-4 text-circle-slate dark:text-circle-dark-muted" />
                </button>
              )}

              {eventType === CalendarEventType.EVENT && !isOccEnded && (
                isThisOccurrenceCancelled ? (
                  <button
                    type="button"
                    onClick={() => onRestore(event, currentOccDate)}
                    title={getUiExt(locale).restoreEvent}
                    className="flex items-center justify-center h-9 w-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-success transition-all active:scale-95 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onCancel(event, currentOccDate)}
                    title={getUiExt(locale).cancelThisOccurrence}
                    className="flex items-center justify-center h-9 w-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-warning transition-all active:scale-95 cursor-pointer"
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => onDelete(event, currentOccDate)}
                title={getUiExt(locale).deleteEvent}
                className="flex items-center justify-center h-9 w-9 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger dark:hover:text-circle-dark-danger transition-all active:scale-95 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>

    {/* Detail Content Scroll Container */}
    <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-28 lg:pt-20 pb-16">
      <div className="space-y-6 max-w-4xl mx-auto w-full animate-in fade-in duration-200">
        {/* Share Feedback Toast */}
        {copiedShare && (
          <div className="p-2.5 rounded-xl bg-circle-primary text-circle-charcoal text-xs text-center font-bold animate-in fade-in shadow-xs">
            Đã chia sẻ lịch hẹn vào tin nhắn nhóm thành công!
          </div>
        )}

        {/* Chi tiết sự kiện (Bỏ khung thẻ, giao diện trực tiếp mượt mà như app) */}
        <div className="space-y-6 pt-1">
        {/* Tiêu đề & Trạng thái */}
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {eventType === CalendarEventType.REMINDER ? (
                <Bell className="h-5 w-5 text-circle-sage dark:text-circle-dark-primary shrink-0" />
              ) : eventType === CalendarEventType.ANNIVERSARY ? (
                <Sparkles className="h-5 w-5 text-circle-sage dark:text-circle-dark-primary shrink-0" />
              ) : (
                <CalendarIcon className="h-5 w-5 text-circle-sage dark:text-circle-dark-primary shrink-0" />
              )}
              <h2
                className={`text-xl sm:text-2xl font-bold tracking-tight text-circle-charcoal dark:text-circle-dark-text leading-snug ${
                  isThisOccurrenceCancelled ? 'line-through opacity-70 text-circle-danger dark:text-circle-dark-danger' : ''
                }`}
              >
                {currentTitle}
              </h2>
            </div>
            {isThisOccurrenceCancelled && (
              <span className="shrink-0 px-3 py-1 rounded-full text-xs font-bold bg-circle-danger/10 text-circle-danger dark:text-circle-dark-danger border border-circle-danger/20">
                Đã hủy
              </span>
            )}
          </div>

          {isThisOccurrenceCancelled && (
            <div className="p-3.5 rounded-2xl bg-circle-danger/10 dark:bg-circle-dark-danger/15 border border-circle-danger/30 dark:border-circle-dark-danger/35 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-circle-danger dark:text-circle-dark-danger">
                <Ban className="h-4 w-4 shrink-0" />
                <span>Lịch hẹn này đã bị hủy trên lịch nhóm.</span>
              </div>
              {canManageEvent && (
                <button
                  type="button"
                  onClick={() => onRestore(event, currentOccDate)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-circle-danger dark:bg-circle-dark-danger hover:opacity-90 text-white dark:text-circle-dark-canvas transition-colors cursor-pointer"
                >
                  Khôi phục
                </button>
              )}
            </div>
          )}

          {event.creator?.user && (
            <div className="flex items-center gap-2 text-xs text-circle-slate dark:text-circle-dark-muted">
              <Avatar
                src={event.creator.user.profile?.avatarUrl}
                name={event.creator.user.profile?.displayName || getUiExt(locale).member}
                size={20}
              />
              <span>
                {locales[locale].collab.calendarCreatorLabel.replace(
                  '{name}',
                  event.creator.user.profile?.displayName || getUiExt(locale).member,
                )}
              </span>
            </div>
          )}
        </div>

        {/* 1. Hàng Thời gian (Icon Clock - màu xanh hệ thống) */}
        <div className="flex items-start gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
          <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5">
            <Clock className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
              {isSameDay
                ? `${String(occStartDate.getHours()).padStart(2, '0')}:${String(occStartDate.getMinutes()).padStart(2, '0')} - ${String(occEndDate.getHours()).padStart(2, '0')}:${String(occEndDate.getMinutes()).padStart(2, '0')}`
                : `Từ ${String(occStartDate.getHours()).padStart(2, '0')}:${String(occStartDate.getMinutes()).padStart(2, '0')} ngày ${formatDateOnly(occStartDate)} - ${String(occEndDate.getHours()).padStart(2, '0')}:${String(occEndDate.getMinutes()).padStart(2, '0')} ngày ${formatDateOnly(occEndDate)}`}
            </div>
            {isSameDay && (
              <div className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1">
                {occStartDate.toLocaleDateString('vi-VN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </div>
            )}
          </div>
        </div>

        {/* 2. Hàng Địa điểm (Icon MapPin cố định chuẩn vị trí) */}
        {parsedLocation && parsedLocation.text && (
          <div className="flex items-start gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
            <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <a
                href={
                  parsedLocation.url ||
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parsedLocation.text)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 text-sm font-bold text-circle-charcoal dark:text-circle-dark-text hover:text-circle-sage dark:hover:text-circle-dark-primary transition-colors"
                title={parsedLocation.url ? 'Mở liên kết' : 'Xem địa chỉ trên Google Maps'}
              >
                <span className="truncate group-hover:underline">{parsedLocation.text}</span>
                <ExternalLink className="h-4 w-4 shrink-0 text-circle-slate group-hover:text-circle-sage dark:group-hover:text-circle-dark-primary transition-colors" />
              </a>
            </div>
          </div>
        )}

        {/* 3. Hàng Lặp lại (Ghi rõ: Lặp lại hằng tuần vào T4) */}
        {isRecurring && recurrenceConfig && (
          <div className="flex items-start gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
            <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5">
              <Repeat className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0 flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {repeatSummaryText}
                </div>
                {recurrenceConfig.endType === 'on_date' && recurrenceConfig.endDate && (
                  <div className="text-xs text-circle-slate dark:text-circle-dark-muted mt-0.5">
                    Kết thúc vào {formatDateOnly(new Date(recurrenceConfig.endDate))}
                  </div>
                )}
              </div>

              {/* Prev / Next occurrence stepper */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isPrevDisabled}
                  onClick={() => handleJumpOccurrence('prev')}
                  title={isPrevDisabled ? 'Đã là lần diễn ra đầu tiên' : 'Xem lần diễn ra trước'}
                  className={`p-1.5 rounded-full border transition-all ${
                    isPrevDisabled
                      ? 'opacity-25 cursor-not-allowed border-circle-hairline text-circle-slate'
                      : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text cursor-pointer'
                  }`}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isNextDisabled}
                  onClick={() => handleJumpOccurrence('next')}
                  title={isNextDisabled ? 'Đã là lần diễn ra cuối cùng' : 'Xem lần diễn ra tiếp theo'}
                  className={`p-1.5 rounded-full border transition-all ${
                    isNextDisabled
                      ? 'opacity-25 cursor-not-allowed border-circle-hairline text-circle-slate'
                      : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text cursor-pointer'
                  }`}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. Hàng Người tham gia (Chỉ dành cho Sự kiện) */}
        {eventType === CalendarEventType.EVENT && (
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
          {/* Cụm thông tin & Avatar: Nhấn vào để mở Popup Danh sách người tham gia (3 Tabs) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setShowAttendeesModal(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setShowAttendeesModal(true);
              }
            }}
            className="flex items-center gap-3 min-w-0 cursor-pointer group flex-1"
            title={getUiExt(locale).viewAttendees}
          >
            <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 group-hover:bg-circle-wash transition-colors">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-sage dark:group-hover:text-circle-dark-primary transition-colors">
                  Người tham gia
                </span>
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-circle-wash dark:bg-circle-dark-elevated px-1.5 text-[11px] font-bold text-circle-slate dark:text-circle-dark-muted tabular-nums">
                  {totalRsvps}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-circle-slate group-hover:text-circle-sage dark:group-hover:text-circle-dark-primary transition-colors" />
              </div>
              <div className="text-xs text-circle-slate dark:text-circle-dark-muted font-medium mt-0.5">
                {totalRsvps > 0 ? `${yesRsvps.length} người tham gia` : 'Chưa có phản hồi nào'}
              </div>

              {/* Avatar stack preview */}
              {totalRsvps > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto pt-1.5">
                  {rsvps.slice(0, 8).map((r, i) => {
                    const isMe = r.userId === user?.id;
                    const dName = isMe ? 'Bạn' : r.user?.profile?.displayName || 'TV';
                    const avUrl = r.user?.profile?.avatarUrl ?? (isMe ? user?.profile?.avatarUrl : undefined);
                    const avatarName = r.user?.profile?.displayName || (isMe ? user?.profile?.displayName : undefined) || dName;

                    return (
                      <Avatar
                        key={r.id || r.userId || i}
                        name={avatarName}
                        src={avUrl}
                        size={24}
                        variant="user"
                        title={`${dName} (${rsvpStatusLabel(r.status)})`}
                        className="border-2 border-white dark:border-circle-dark-surface shadow-2xs"
                      />
                    );
                  })}
                  {rsvps.length > 8 && (
                    <span className="text-[11px] font-bold text-circle-slate ml-1">
                      +{rsvps.length - 8}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Nút bấm mở Modal Bình chọn tham gia riêng biệt */}
          <button
            type="button"
            disabled={isThisOccurrenceCancelled || isOccEnded}
            onClick={() => setShowPollModal(true)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer shrink-0 active:scale-95 disabled:opacity-50 ${
              myRsvp
                ? myRsvp === EventRsvpStatus.YES
                  ? 'bg-circle-success/12 dark:bg-circle-dark-success/15 text-circle-success dark:text-circle-dark-success border-circle-success/35 dark:border-circle-dark-success/35 hover:bg-circle-success/20 dark:hover:bg-circle-dark-success/25'
                  : myRsvp === EventRsvpStatus.MAYBE
                  ? 'bg-circle-warning/12 dark:bg-circle-dark-warning/15 text-circle-warning dark:text-circle-dark-warning border-circle-warning/35 dark:border-circle-dark-warning/35 hover:bg-circle-warning/20 dark:hover:bg-circle-dark-warning/25'
                  : 'bg-circle-danger/12 dark:bg-circle-dark-danger/15 text-circle-danger dark:text-circle-dark-danger border-circle-danger/35 dark:border-circle-dark-danger/35 hover:bg-circle-danger/20 dark:hover:bg-circle-dark-danger/25'
                : 'bg-circle-primary hover:bg-circle-sage text-circle-charcoal dark:bg-circle-dark-primary dark:text-circle-dark-canvas border-transparent shadow-xs'
            }`}
          >
            <span>
              {myRsvp
                ? t.collab.rsvpSelectedLabel.replace('{status}', rsvpStatusLabel(myRsvp))
                : getUiExt(locale).rsvp}
            </span>
            <ChevronRight className="h-3.5 w-3.5 opacity-80" />
          </button>
        </div>
        )}

        {/* 5. Hàng Nhắc nhở */}
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0">
              <Bell className="h-5 w-5" />
            </div>
            <span className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text shrink-0">
              Nhắc hẹn trước
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isUpdatingReminder && (
              <div className="flex items-center gap-1.5 text-xs text-circle-primary font-medium">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">Đang lưu...</span>
              </div>
            )}
            <select
              value={currentReminderValue}
              disabled={!canManageEvent || isThisOccurrenceCancelled || isUpdatingReminder}
              onChange={(e) => handleReminderSelectChange(e.target.value)}
              className="rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-surface px-3 py-1.5 text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text focus:outline-none focus:ring-1 focus:ring-circle-primary cursor-pointer disabled:opacity-50"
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

        {/* 6. Hàng Ghi chú (Icon AlignLeft - đồng bộ màu xanh hệ thống) */}
        <div className="flex items-start gap-4 pt-4 border-t border-circle-hairline/60 dark:border-circle-dark-hairline/60">
          <div className="h-9 w-9 rounded-xl bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5">
            <AlignLeft className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
              Ghi chú
            </div>
            {cleanDesc ? (
              <div className="text-xs sm:text-sm text-circle-slate dark:text-circle-dark-muted mt-1 whitespace-pre-wrap leading-relaxed">
                {cleanDesc}
              </div>
            ) : (
              <div className="text-xs text-circle-slate/60 dark:text-circle-dark-muted/60 italic mt-0.5">
                Không có ghi chú thêm
              </div>
            )}
          </div>
        </div>
      </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* POPUP 1: BÌNH CHỌN THAM GIA (TÁCH BIỆT HOÀN TOÀN) */}
      {/* ============================================================== */}
      {showPollModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-circle-dark-surface p-5 shadow-2xl space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary" />
                <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Bình chọn tham gia
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPollModal(false)}
                className="p-1.5 rounded-lg hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Các tùy chọn bình chọn dạng Apple Bar giống như App */}
            <div className="space-y-2.5">
              {[
                {
                  status: EventRsvpStatus.YES,
                  label: t.collab.rsvpGoing,
                  count: yesRsvps.length,
                  percent: totalRsvps > 0 ? Math.round((yesRsvps.length / totalRsvps) * 100) : 0,
                  activeBg: 'bg-circle-success/12 dark:bg-circle-dark-success/15 border-circle-success/50 dark:border-circle-dark-success/50 text-circle-success dark:text-circle-dark-success ring-2 ring-circle-success/20 dark:ring-circle-dark-success/20',
                  inactiveBg: 'bg-circle-canvas/60 dark:bg-circle-dark-canvas border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text',
                  progressBg: 'bg-circle-success/15 dark:bg-circle-dark-success/20',
                  checkBg: 'bg-circle-primary dark:bg-circle-dark-primary text-circle-charcoal dark:text-circle-dark-canvas border-circle-success dark:border-circle-dark-success',
                },
                {
                  status: EventRsvpStatus.MAYBE,
                  label: t.collab.rsvpMaybe,
                  count: maybeRsvps.length,
                  percent: totalRsvps > 0 ? Math.round((maybeRsvps.length / totalRsvps) * 100) : 0,
                  activeBg: 'bg-circle-warning/12 dark:bg-circle-dark-warning/15 border-circle-warning/50 dark:border-circle-dark-warning/50 text-circle-warning dark:text-circle-dark-warning ring-2 ring-circle-warning/20 dark:ring-circle-dark-warning/20',
                  inactiveBg: 'bg-circle-canvas/60 dark:bg-circle-dark-canvas border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text',
                  progressBg: 'bg-circle-warning/15 dark:bg-circle-dark-warning/20',
                  checkBg: 'bg-circle-warning dark:bg-circle-dark-warning text-white dark:text-circle-dark-canvas border-circle-warning dark:border-circle-dark-warning',
                },
                {
                  status: EventRsvpStatus.NO,
                  label: t.collab.rsvpDeclined,
                  count: noRsvps.length,
                  percent: totalRsvps > 0 ? Math.round((noRsvps.length / totalRsvps) * 100) : 0,
                  activeBg: 'bg-circle-danger/12 dark:bg-circle-dark-danger/15 border-circle-danger/50 dark:border-circle-dark-danger/50 text-circle-danger dark:text-circle-dark-danger ring-2 ring-circle-danger/20 dark:ring-circle-dark-danger/20',
                  inactiveBg: 'bg-circle-canvas/60 dark:bg-circle-dark-canvas border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text',
                  progressBg: 'bg-circle-danger/15 dark:bg-circle-dark-danger/20',
                  checkBg: 'bg-circle-danger dark:bg-circle-dark-danger text-white dark:text-circle-dark-canvas border-circle-danger dark:border-circle-dark-danger',
                },
              ].map((opt) => {
                const isSelected = myRsvp === opt.status;

                return (
                  <button
                    key={opt.status}
                    type="button"
                    disabled={isThisOccurrenceCancelled || isOccEnded || rsvpMutation.isPending}
                    onClick={() => handleVoteOptionClick(opt.status)}
                    className={`relative overflow-hidden w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-98 ${
                      isSelected ? opt.activeBg : opt.inactiveBg
                    } disabled:opacity-50`}
                  >
                    {/* Thanh phần trăm tiến trình mờ */}
                    <div
                      className={`absolute inset-y-0 left-0 transition-all ${opt.progressBg}`}
                      style={{ width: `${opt.percent}%` }}
                    />

                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`h-4 w-4 rounded-full border flex items-center justify-center transition-all ${
                            isSelected
                              ? opt.checkBg
                              : 'border-circle-hairline dark:border-white/20 bg-white dark:bg-circle-dark-surface'
                          }`}
                        >
                          {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </div>
                        <span className="text-xs font-bold">{opt.label}</span>
                      </div>
                      <span className="text-xs font-semibold opacity-75 whitespace-nowrap tabular-nums">
                        {opt.percent}% · {opt.count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setShowPollModal(false);
                  setShowAttendeesModal(true);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-circle-sage dark:text-circle-dark-primary hover:underline cursor-pointer whitespace-nowrap tabular-nums"
              >
                <span>Xem danh sách</span>
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-circle-wash dark:bg-circle-dark-elevated px-1.5 text-[10px]">
                  {totalRsvps}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowPollModal(false)}
                className="h-9 px-4 rounded-xl text-xs font-semibold whitespace-nowrap text-circle-slate hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* POPUP 2: HIỂN THỊ DANH SÁCH NGƯỜI THAM GIA (3 TABS NHƯ APP) */}
      {/* ============================================================== */}
      {showAttendeesModal && (() => {
        const labels = getUiExt(locale);
        const t = locales[locale];
        const respondedIds = new Set(rsvps.flatMap((rsvp) => [rsvp.userId, rsvp.user?.id]));
        const unvotedMembers = (membersQuery.data ?? []).filter(
          (member) => !respondedIds.has(member.userId) && !respondedIds.has(member.user?.id ?? member.userId),
        );
        const groups = [
          { key: EventRsvpStatus.YES, label: t.collab.rsvpGoing, responses: yesRsvps },
          { key: EventRsvpStatus.MAYBE, label: t.collab.rsvpMaybe, responses: maybeRsvps },
          { key: EventRsvpStatus.NO, label: t.collab.rsvpDeclined, responses: noRsvps },
        ];
        const unvotedKey = '__unvoted__';
        const memberItems: ReactionListMember[] = groups.flatMap(({ key, label, responses }) =>
          responses.map((response) => {
            const isMe = response.userId === user?.id;
            return {
              id: response.id || response.userId,
              tabKey: key,
              name: isMe ? `${labels.you} ${labels.me3}` : response.user?.profile?.displayName || labels.member,
              avatarUrl: response.user?.profile?.avatarUrl ?? (isMe ? user?.profile?.avatarUrl : null),
              badgeLabel: label,
            };
          }),
        );
        for (const member of unvotedMembers) {
          const isMe = member.userId === user?.id;
          memberItems.push({
            id: `unvoted-${member.id}`,
            tabKey: unvotedKey,
            name: isMe
              ? `${labels.you} ${labels.me3}`
              : member.user?.profile?.displayName || member.nickname || member.user?.email?.split('@')[0] || labels.member,
            avatarUrl: member.user?.profile?.avatarUrl ?? (isMe ? user?.profile?.avatarUrl : null),
            badgeLabel: t.collab.pollNotVotedYet,
            includeInAll: false,
          });
        }

        return (
          <ReactionListModal
            key={currentOccKey}
            isOpen
            onClose={() => setShowAttendeesModal(false)}
            title={labels.responses}
            headerIcon={<Users className="h-4 w-4" />}
            filterTabs={[
              ...groups.map(({ key, label, responses }) => ({ key, label, count: responses.length })),
              {
                key: unvotedKey,
                label: t.collab.pollNotVotedYet,
                count: membersQuery.data ? unvotedMembers.length : undefined,
                emptyMessage: membersQuery.isPending ? t.common.loading : membersQuery.isError ? (
                  <button type="button" className="underline" onClick={() => void membersQuery.refetch()}>
                    {t.common.retry}
                  </button>
                ) : t.collab.pollAllMembersVoted,
              },
            ]}
            memberItems={memberItems}
            emptyMessage={labels.noMembersSelectedThisOption}
            footer={
              <button
                type="button"
                onClick={() => {
                  setShowAttendeesModal(false);
                  setShowPollModal(true);
                }}
                className="text-xs font-bold text-circle-sage hover:underline dark:text-circle-dark-primary"
              >
                {labels.attendanceRsvp}
              </button>
            }
          />
        );
      })()}

      {/* ============================================================== */}
      {/* SCOPE MODAL KHI CẬP NHẬT NHẮC HẸN CHO SỰ KIỆN LẶP LẠI (3 OPTIONS) */}
      {/* ============================================================== */}
      {showReminderScopeModal && (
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
                onClick={() => handleApplyReminder('this')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Chỉ lần này
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Chỉ thay đổi riêng ngày {formatDateOnly(occStartDate)}, các lần khác giữ nguyên.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleApplyReminder('future')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Lần này và các lần tiếp theo
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Áp dụng thay đổi từ ngày {formatDateOnly(occStartDate)} trở đi.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleApplyReminder('all')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Tất cả các lần
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Cập nhật thời gian nhắc hẹn cho toàn bộ các lần diễn ra trong chuỗi lặp lại.
                </p>
              </button>
            </div>

            <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex justify-end">
              <button
                type="button"
                onClick={handleCancelReminderModal}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* SCOPE MODAL KHI BÌNH CHỌN CHO SỰ KIỆN LẶP LẠI (3 OPTIONS) */}
      {/* ============================================================== */}
      {showPollScopeModal && (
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
                onClick={() => handleApplyPollScope('this')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Chỉ lần này
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Chỉ áp dụng phản hồi cho riêng ngày {formatDateOnly(occStartDate)}, các lần khác giữ nguyên.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleApplyPollScope('future')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Lần này và các lần tiếp theo
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Áp dụng phản hồi từ ngày {formatDateOnly(occStartDate)} trở đi.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleApplyPollScope('all')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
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
                onClick={() => {
                  setShowPollScopeModal(false);
                  setPendingPollStatus(null);
                }}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* CONFIRMATION MODAL KHI CẬP NHẬT NHẮC HẸN CHO SỰ KIỆN ĐƠN */}
      {/* ============================================================== */}
      {showReminderConfirmModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-5 shadow-2xl space-y-4">
            <div>
              <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                Cập nhật thời gian nhắc hẹn
              </h4>
              <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1">
                Bạn có chắc chắn muốn thay đổi thời gian nhắc hẹn cho sự kiện này?
              </p>
            </div>

            <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelReminderModal}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => handleApplyReminder('all')}
                className="px-4 py-1.5 rounded-full text-xs font-bold bg-circle-primary hover:bg-circle-sage text-circle-charcoal transition-all active:scale-95 cursor-pointer shadow-xs"
              >
                Cập nhật
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
