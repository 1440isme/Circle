'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ChatActivityCard } from './ChatActivityCard';
import {
  CalendarDays,
  Clock,
  MapPin,
  Bell,
  Check,
  HelpCircle,
  Lock,
  X,
  Repeat,
  FileText,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import { CalendarEventMessagePayload, CalendarEventType, EventRsvpStatus } from '@circle/types';
import { useCircleStore } from '../../stores/circle.store';
import { useLanguageStore } from '../../stores/language.store';
import {
  useRespondEventRsvpMutation,
  useUpdateCalendarEventMutation,
  useCalendarEventDetailQuery,
  TOOLS_KEYS,
} from '../../hooks/use-circle-tools';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '../../lib/socket';
import { EventLocationDisplay } from '../tools/EventLocationDisplay';
import { Avatar } from '../ui/Avatar';
import {
  parseEventRecurrence,
  formatRecurrenceSummary,
  formatDateOnly,
  formatDateKey,
  serializeRecurrence,
  RecurrenceConfig,
  formatCollabActivityLog, sortCollabActivityNewestFirst, getUiExt } from '@circle/shared';

export interface CalendarEventChatEmbedProps {
  eventData: CalendarEventMessagePayload;
  isSenderMe?: boolean;
  messageId?: string;
  currentUserId?: string;
  senderDisplayName?: string;
  senderAvatarUrl?: string | null;
  sentAt?: string;
}

export const CalendarEventChatEmbed: React.FC<CalendarEventChatEmbedProps> = ({
  eventData,
  isSenderMe = false,
  currentUserId,
  senderDisplayName,
  senderAvatarUrl,
  sentAt,
}) => {
  const router = useRouter();
  const activeCircleId = useCircleStore((s) => s.activeCircleId);
  const setActiveCircleView = useCircleStore((s) => s.setActiveCircleView);
  const setTargetCalendarEvent = useCircleStore((s) => s.setTargetCalendarEvent);
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);

  // Recurrence & Description Parsing
  const { cleanDesc, recurrenceConfig } = useMemo(
    () => parseEventRecurrence(eventData.description),
    [eventData.description]
  );
  const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');

  // Modal scope voting for recurring events
  const [showScopeModal, setShowScopeModal] = useState(false);
  const [pendingVoteStatus, setPendingVoteStatus] = useState<EventRsvpStatus | null>(null);

  // Dynamic system message action tracker (thay đổi nội dung theo tạo, sửa, có người bình chọn, hủy, xóa)
  const getActionType = (data: CalendarEventMessagePayload): 'CREATED' | 'UPDATED' | 'CANCELLED' | 'DELETED' | 'RSVP_UPDATED' => {
    if (data.action === 'DELETED' || data.latestAction === 'DELETED') {
      return 'DELETED';
    }
    if (data.isCancelled || data.action === 'CANCELLED' || data.latestAction === 'CANCELLED') {
      return 'CANCELLED';
    }
    const act = data.latestAction || data.action;
    if (act === 'UPDATED') return 'UPDATED';
    if (act === 'RSVP_UPDATED') return 'RSVP_UPDATED';
    return 'CREATED';
  };

  const [lastAction, setLastAction] = useState<{
    type: 'CREATED' | 'UPDATED' | 'CANCELLED' | 'DELETED' | 'RSVP_UPDATED';
    actorName?: string;
    actorUserId?: string;
    rsvpStatus?: EventRsvpStatus;
  }>(() => {
    const actType = getActionType(eventData);
    return {
      type: actType,
      actorName: eventData.lastActorName || senderDisplayName || eventData.creatorName,
      actorUserId: eventData.lastActorUserId || (isSenderMe && actType === 'CREATED' ? currentUserId : undefined),
      rsvpStatus: eventData.lastRsvpStatus,
    };
  });

  const rsvpMutation = useRespondEventRsvpMutation(activeCircleId || '');
  const updateMutation = useUpdateCalendarEventMutation(activeCircleId || '');
  const queryClient = useQueryClient();
  const showCardQuery =
    (eventData.action === 'CREATED' || eventData.action === 'REMINDER') &&
    eventData.latestAction !== 'DELETED';
  const { data: eventDetail } = useCalendarEventDetailQuery(
    activeCircleId,
    eventData.eventId || null,
    showCardQuery,
  );

  // "Phản hồi tham gia sẽ được tạo lúc đầu" (COL-09)
  // Ensure creator RSVP is always created and initialized as YES (1 Tham gia)
  const initialRsvps = useMemo(() => {
    if (
      eventData.rsvps &&
      (eventData.rsvps.yesCount > 0 ||
        eventData.rsvps.noCount > 0 ||
        eventData.rsvps.maybeCount > 0)
    ) {
      return eventData.rsvps;
    }
    return {
      yesCount: 1,
      noCount: 0,
      maybeCount: 0,
      userRsvps: [
        {
          userId: isSenderMe ? (currentUserId || '') : '',
          status: EventRsvpStatus.YES,
          displayName: eventData.creatorName,
          avatarUrl: senderAvatarUrl || null,
        },
      ],
    };
  }, [eventData.rsvps, eventData.creatorName, isSenderMe, currentUserId, senderAvatarUrl]);

  const [rsvps, setRsvps] = useState(initialRsvps);

  // Keep local state in sync when prop changes
  useEffect(() => {
    setRsvps(initialRsvps);
  }, [initialRsvps]);

  // Đồng bộ trạng thái khi prop eventData thay đổi (ví dụ khi tin nhắn cập nhật realtime qua chat:message-updated)
  useEffect(() => {
    const actType = getActionType(eventData);
    setLastAction({
      type: actType,
      actorName: eventData.lastActorName || senderDisplayName || eventData.creatorName,
      actorUserId: eventData.lastActorUserId || (isSenderMe && actType === 'CREATED' ? currentUserId : undefined),
      rsvpStatus: eventData.lastRsvpStatus,
    });
  }, [
    eventData,
    senderDisplayName,
    isSenderMe,
    currentUserId,
  ]);

  // Realtime Socket.IO sync for RSVP updates (COL-09)
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleRsvpUpdated = (data: { eventId: string; circleId: string; rsvps: any; rsvp?: any }) => {
      if (data.eventId === eventData.eventId) {
        if (data.rsvps) {
          setRsvps(data.rsvps);
        }
        if (data.rsvp) {
          setLastAction({
            type: 'RSVP_UPDATED',
            actorName: data.rsvp.user?.profile?.displayName || 'Thành viên',
            actorUserId: data.rsvp.userId,
            rsvpStatus: data.rsvp.status,
          });
        }
        if (activeCircleId) {
          void queryClient.invalidateQueries({
            queryKey: TOOLS_KEYS.calendarEventDetail(activeCircleId, eventData.eventId),
          });
        }
      }
    };

    socket.on('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
    return () => {
      socket.off('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
    };
  }, [eventData.eventId, activeCircleId, queryClient]);

  const startDate = useMemo(() => new Date(eventData.startTime), [eventData.startTime]);
  const endDate = useMemo(
    () => (eventData.endTime ? new Date(eventData.endTime) : null),
    [eventData.endTime],
  );

  const recurrenceSummaryText = useMemo(() => {
    if (!recurrenceConfig || recurrenceConfig.frequency === 'none') return null;
    return formatRecurrenceSummary(recurrenceConfig);
  }, [recurrenceConfig]);

  const isSameDay = useMemo(() => {
    if (!endDate) return true;
    return (
      startDate.getFullYear() === endDate.getFullYear() &&
      startDate.getMonth() === endDate.getMonth() &&
      startDate.getDate() === endDate.getDate()
    );
  }, [startDate, endDate]);

  const durationDays = useMemo(() => {
    if (!endDate) return 1;
    const startDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).getTime();
    const endDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()).getTime();
    return Math.max(1, Math.round((endDay - startDay) / (24 * 60 * 60 * 1000)) + 1);
  }, [startDate, endDate]);

  const weekdayShorts = [
    t.collab.weekdaySun,
    t.collab.weekdayMon,
    t.collab.weekdayTue,
    t.collab.weekdayWed,
    t.collab.weekdayThu,
    t.collab.weekdayFri,
    t.collab.weekdaySat,
  ];
  const weekdayStr = weekdayShorts[startDate.getDay()];

  const startTimeStr = startDate.toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const endTimeStr = endDate
    ? endDate.toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : null;

  // Reminder format
  let reminderStr: string | null = null;
  if (eventData.reminderTime) {
    const remDate = new Date(eventData.reminderTime);
    const diffMinutes = Math.round((startDate.getTime() - remDate.getTime()) / (60 * 1000));
    if (diffMinutes > 0) {
      if (diffMinutes >= 1440) {
        const days = Math.round(diffMinutes / 1440);
        reminderStr = t.collab.remindDaysBefore.replace('{count}', String(days));
      } else if (diffMinutes >= 60) {
        const hours = Math.round(diffMinutes / 60);
        reminderStr = t.collab.remindHoursBefore.replace('{count}', String(hours));
      } else {
        reminderStr = t.collab.remindMinutesBefore.replace('{count}', String(diffMinutes));
      }
    }
  }

  const isCancelled = Boolean(eventData.isCancelled || eventData.action === 'CANCELLED' || eventData.action === 'DELETED');
  const isStarted = new Date(eventData.startTime) <= new Date();
  const isEnded = (eventData.endTime ? new Date(eventData.endTime).getTime() : new Date(eventData.startTime).getTime()) <= Date.now();
  const isHappeningNow = !isCancelled && !isEnded && isStarted;
  const isLocked = isEnded || isCancelled;

  const [isExpandedLogs, setIsExpandedLogs] = useState(false);

  // Compute RSVP interaction logs
  const rsvpLogs = useMemo(() => {
    const list: Array<{
      id: string;
      text: string;
      userId?: string;
      actorName: string;
      status: EventRsvpStatus;
    }> = [];
    const name = eventData.eventTitle || t.collab.calendarEventFallback || 'lịch hẹn';

    const userRsvps = rsvps?.userRsvps || [];
    userRsvps.forEach((u: any, idx: number) => {
      const isMe = u.userId === currentUserId || (isSenderMe && idx === 0);
      const actor = isMe ? (t.collab.meLabel || 'Bạn') : (u.displayName || t.collab.memberDefault || 'Thành viên');
      let statusText = t.collab.eventRsvpYes || 'tham gia';
      if (u.status === EventRsvpStatus.MAYBE) {
        statusText = t.collab.eventRsvpMaybe || 'có thể tham gia';
      } else if (u.status === EventRsvpStatus.NO) {
        statusText = t.collab.eventRsvpNo || 'từ chối';
      }
      const text = isMe
        ? (t.collab.eventRsvpLogMe || 'Bạn đã xác nhận {status} lịch hẹn "{title}"')
            .replace('{status}', statusText)
            .replace('{title}', name)
        : (t.collab.eventRsvpLog || '{actor} đã xác nhận {status} lịch hẹn "{title}"')
            .replace('{actor}', actor)
            .replace('{status}', statusText)
            .replace('{title}', name);
      list.push({
        id: `${u.userId || idx}-${u.status}`,
        text,
        userId: u.userId,
        actorName: actor,
        status: u.status,
      });
    });

    return list;
  }, [rsvps?.userRsvps, eventData.eventTitle, isSenderMe, currentUserId, t]);

  const visibleRsvpLogs = rsvpLogs.filter((log) => {
    if (lastAction.type !== 'RSVP_UPDATED' || log.status !== lastAction.rsvpStatus) {
      return true;
    }

    if (lastAction.actorUserId) {
      return log.userId !== lastAction.actorUserId;
    }

    const actorName = lastAction.actorName === 'Bạn'
      ? t.collab.meLabel || 'Bạn'
      : lastAction.actorName;
    return log.actorName !== actorName;
  });
  const myRsvp = useMemo(() => {
    const found = rsvps?.userRsvps?.find((u) => u.userId && u.userId === currentUserId)?.status;
    if (found) return found;
    if (isSenderMe) return EventRsvpStatus.YES;
    return undefined;
  }, [rsvps, currentUserId, isSenderMe]);

  const handleRsvp = async (status: EventRsvpStatus) => {
    if (!activeCircleId) return;
    try {
      // Optimistic update
      const prevUserRsvps = rsvps?.userRsvps || [];
      const updatedUserRsvps = [
        ...prevUserRsvps.filter((u) => u.userId !== currentUserId),
        {
          userId: currentUserId || '',
          status,
          displayName: t.calls.youLabel,
        },
      ];
      const yesCount = updatedUserRsvps.filter((u) => u.status === EventRsvpStatus.YES).length;
      const maybeCount = updatedUserRsvps.filter((u) => u.status === EventRsvpStatus.MAYBE).length;
      const noCount = updatedUserRsvps.filter((u) => u.status === EventRsvpStatus.NO).length;
      setRsvps({ yesCount, maybeCount, noCount, userRsvps: updatedUserRsvps });

      // Cập nhật thông báo hệ thống phía trên thẻ
      setLastAction({
        type: 'RSVP_UPDATED',
        actorName: 'Bạn',
        actorUserId: currentUserId,
        rsvpStatus: status,
      });

      await rsvpMutation.mutateAsync({
        eventId: eventData.eventId,
        status,
        occurrenceDate: formatDateKey(startDate),
      });
    } catch (err) {
      console.error('Failed to update RSVP:', err);
    }
  };

  const handleVoteOptionClick = (status: EventRsvpStatus) => {
    if (isLocked || rsvpMutation.isPending) return;
    if (isRecurring) {
      setPendingVoteStatus(status);
      setShowScopeModal(true);
    } else {
      void handleRsvp(status);
    }
  };

  const handleApplyVoteScope = async (scope: 'this' | 'future' | 'all') => {
    const status = pendingVoteStatus;
    if (!status || !activeCircleId) return;
    setShowScopeModal(false);

    try {
      if (isRecurring && scope === 'this') {
        const occKey = formatDateKey(startDate);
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
          eventId: eventData.eventId,
          input: { description: updatedParentDesc },
        });

        await handleRsvp(status);
      } else {
        await handleRsvp(status);
      }
    } catch (err: any) {
      console.warn('Failed to apply vote scope in chat embed:', err);
      await handleRsvp(status);
    } finally {
      setPendingVoteStatus(null);
    }
  };

  const handleOpenCalendar = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTargetCalendarEvent(eventData.startTime, eventData.eventId);
    setActiveCircleView('calendar');
    router.push('/calendar');
  };

  const yesUsers = useMemo(
    () => rsvps?.userRsvps?.filter((u) => u.status === EventRsvpStatus.YES) || [],
    [rsvps]
  );

  // Nội dung thông báo hệ thống động theo hành động: Tạo, Sửa, Huỷ, Xoá, hoặc Bình chọn
  // Tất cả đều có "lịch hẹn [tên lịch hẹn]" theo yêu cầu
  const systemMessageText = useMemo(() => {
    const isMe =
      (lastAction.actorUserId && lastAction.actorUserId === currentUserId) ||
      lastAction.actorName === 'Bạn' ||
      (isSenderMe && lastAction.type === 'CREATED');
    const actor = isMe
      ? 'Bạn'
      : (lastAction.actorName || senderDisplayName || eventData.creatorName || 'Một thành viên');
    const eventTitle = eventData.eventTitle || 'sự kiện';

    if (lastAction.type === 'DELETED' || eventData.action === 'DELETED' || eventData.latestAction === 'DELETED') {
      return isMe ? `Bạn đã xóa lịch hẹn "${eventTitle}"` : `${actor} đã xóa lịch hẹn "${eventTitle}"`;
    }
    if (lastAction.type === 'CANCELLED' || isCancelled) {
      return isMe ? `Bạn đã hủy lịch hẹn "${eventTitle}"` : `${actor} đã hủy lịch hẹn "${eventTitle}"`;
    }
    if (lastAction.type === 'UPDATED') {
      return isMe ? `Bạn đã cập nhật lịch hẹn "${eventTitle}"` : `${actor} đã cập nhật lịch hẹn "${eventTitle}"`;
    }
    if (eventData.action === 'REMINDER' || eventData.latestAction === 'REMINDER') {
      return `Nhắc hẹn: Lịch hẹn "${eventTitle}" sắp diễn ra`;
    }
    if (lastAction.type === 'RSVP_UPDATED') {
      let actionVerb = 'tham gia';
      if (lastAction.rsvpStatus === EventRsvpStatus.MAYBE) {
        actionVerb = 'có thể tham gia';
      } else if (lastAction.rsvpStatus === EventRsvpStatus.NO) {
        actionVerb = 'từ chối tham gia';
      }
      return isMe
        ? `Bạn đã xác nhận ${actionVerb} lịch hẹn "${eventTitle}"`
        : `${actor} đã xác nhận ${actionVerb} lịch hẹn "${eventTitle}"`;
    }
    return isMe ? `Bạn đã tạo lịch hẹn "${eventTitle}"` : `${actor} đã tạo lịch hẹn "${eventTitle}"`;
  }, [
    lastAction,
    isCancelled,
    currentUserId,
    isSenderMe,
    senderDisplayName,
    eventData.creatorName,
    eventData.action,
    eventData.latestAction,
    eventData.eventTitle,
  ]);

  // Per-action activity log fetched from the event detail endpoint (issue #148),
  // with payload fallback for legacy messages. The newest RSVP is already
  // narrated by the system line below, so its duplicate is dropped.
  const serverActivityLogs = useMemo(() => {
    const rawEntries = eventDetail?.activity ?? eventData.activity;
    if (!rawEntries) return null;
    // Embedded payloads on saved cards can predate the newest-first
    // ordering (issue #245); normalise at the read site before the
    // first-match dedupe below.
    const entries = sortCollabActivityNewestFirst(rawEntries);
    let visible = entries;
    if (lastAction.type === 'RSVP_UPDATED') {
      // Entries arrive newest-first (issue #245): the first match is the
      // newest RSVP, which the system line below already narrates.
      const dropIdx = entries.findIndex(
        (entry) =>
          entry.action === 'EVENT_RSVP' &&
          (entry.detail as any)?.status === lastAction.rsvpStatus &&
          (!lastAction.actorUserId || entry.actorUserId === lastAction.actorUserId),
      );
      if (dropIdx !== -1) {
        visible = entries.filter((_, idx) => idx !== dropIdx);
      }
    }
    return formatCollabActivityLog(visible, {
      t,
      currentUserId,
      locale,
      eventTitle: eventData.eventTitle || t.collab.calendarEventFallback,
    });
  }, [eventDetail?.activity, eventData.activity, eventData.eventTitle, lastAction, currentUserId, t, locale]);

  const eventLogs = [
    { id: 'latest-event-activity', text: systemMessageText },
    ...(serverActivityLogs ?? visibleRsvpLogs),
  ];
  const displayedEventLogs = isExpandedLogs ? eventLogs : eventLogs.slice(0, 1);

  // Secondary event activity is already recorded in the event card footer.
  const showCard =
    (eventData.action === 'CREATED' || eventData.action === 'REMINDER') &&
    eventData.latestAction !== 'DELETED';

  if (!showCard) {
    return null;
  }

  const eventStatus = (
    <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${
      isCancelled || isEnded
        ? 'bg-circle-wash text-circle-slate dark:bg-circle-dark-wash dark:text-circle-dark-muted'
        : 'bg-circle-primary/10 text-circle-primary dark:text-circle-dark-primary'
    }`}>
      {isCancelled
        ? t.collab.eventCancelledTag
        : isEnded
        ? t.collab.eventStatusEnded
        : isHappeningNow
        ? t.collab.eventStatusOngoing
        : t.collab.eventStatusUpcoming}
    </span>
  );
  const activityLogs = (
    <div className="flex w-full flex-col items-center gap-1 text-[11px] font-medium text-circle-slate dark:text-circle-dark-muted">
      {displayedEventLogs.map((log) => (
        <div key={log.id} className="flex max-w-full items-center justify-center gap-1.5">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-circle-primary opacity-80" />
          <span className="truncate">{log.text}</span>
        </div>
      ))}
      {eventLogs.length > 1 && (
        <button
          type="button"
          onClick={() => setIsExpandedLogs(!isExpandedLogs)}
          className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[10px] font-bold text-circle-primary transition-colors hover:bg-circle-primary/10 active:scale-95 dark:text-circle-dark-primary"
        >
          <span>
            {isExpandedLogs
              ? (t.common.collapse || 'Thu gọn')
              : (t.common.viewMoreCount?.replace('{count}', String(eventLogs.length - 1)) || `Xem thêm (${eventLogs.length - 1})`)}
          </span>
          {isExpandedLogs ? (
            <ChevronUp className="h-2.5 w-2.5" />
          ) : (
            <ChevronDown className="h-2.5 w-2.5" />
          )}
        </button>
      )}
    </div>
  );

  return (
    <div className="w-full max-w-sm mx-auto transition-all select-text">
      <ChatActivityCard
        icon={
          (eventData.eventType || CalendarEventType.EVENT) === CalendarEventType.REMINDER ? (
            <Bell className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
          ) : (eventData.eventType || CalendarEventType.EVENT) === CalendarEventType.ANNIVERSARY ? (
            <Sparkles className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
          ) : (
            <CalendarDays className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
          )
        }
        title={eventData.eventTitle || t.collab.calendarEventFallback}
        status={eventStatus}
        footer={activityLogs}
      >

        {/* Event Details: Time & Location & Note */}
        <div className="pb-3 space-y-2">
          {/* Thời gian */}
          <div className="flex items-center gap-2 text-xs text-circle-charcoal dark:text-circle-dark-text bg-white/70 dark:bg-circle-dark-surface/70 rounded-2xl p-2.5 border border-circle-hairline/60 dark:border-circle-dark-hairline/60">
            <Clock className="w-4 h-4 text-circle-success dark:text-circle-dark-success shrink-0" />
            <span className="font-semibold text-xs leading-tight">
              {isSameDay ? (
                `${startTimeStr}${endTimeStr ? ` – ${endTimeStr}` : ''} • ${weekdayStr}, ${formatDateOnly(startDate)}`
              ) : (
                `${startTimeStr}, ${formatDateOnly(startDate)} ➔ ${endTimeStr || ''}, ${formatDateOnly(endDate!)} (${durationDays} ngày)`
              )}
            </span>
          </div>

          {/* Địa điểm nếu có */}
          {eventData.location && (
            <div className="flex items-center gap-2 text-xs text-circle-charcoal dark:text-circle-dark-text bg-white/70 dark:bg-circle-dark-surface/70 rounded-2xl p-2.5 border border-circle-hairline/60 dark:border-circle-dark-hairline/60">
              <MapPin className="w-4 h-4 text-circle-danger shrink-0" />
              <div className="min-w-0 flex-1 font-semibold text-xs leading-tight truncate">
                <EventLocationDisplay
                  location={eventData.location}
                  className="text-xs font-semibold"
                  iconClassName="hidden"
                />
              </div>
            </div>
          )}

          {/* Lặp lại nếu có */}
          {isRecurring && recurrenceSummaryText && (
            <div className="flex items-center gap-2 text-xs text-circle-charcoal dark:text-circle-dark-text bg-white/70 dark:bg-circle-dark-surface/70 rounded-2xl p-2 border border-circle-hairline/60 dark:border-circle-dark-hairline/60">
              <Repeat className="w-3.5 h-3.5 text-circle-success dark:text-circle-dark-success shrink-0" />
              <span className="font-medium text-[11px] leading-tight truncate">{recurrenceSummaryText}</span>
            </div>
          )}

          {/* Ghi chú nếu có */}
          {cleanDesc && (
            <div className="flex items-start gap-2 text-xs text-circle-slate dark:text-circle-dark-muted bg-white/70 dark:bg-circle-dark-surface/70 rounded-2xl p-2.5 border border-circle-hairline/60 dark:border-circle-dark-hairline/60">
              <FileText className="w-3.5 h-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed line-clamp-2 italic">{cleanDesc}</p>
            </div>
          )}
        </div>

        {/* Stack of Participants Avatars (Only for EVENT) */}
        {(eventData.eventType || CalendarEventType.EVENT) === CalendarEventType.EVENT && yesUsers.length > 0 && (
          <div className="flex items-center gap-1.5 pb-3">
            <div className="flex -space-x-2 overflow-hidden py-1">
              {yesUsers.slice(0, 5).map((p, idx) => (
                <Avatar
                  key={p.userId || idx}
                  name={p.displayName}
                  src={p.avatarUrl}
                  size={28}
                  variant="user"
                  className="border-2 border-white dark:border-circle-dark-surface"
                />
              ))}
            </div>
            {yesUsers.length > 5 && (
              <span className="text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted">
                +{yesUsers.length - 5}
              </span>
            )}
          </div>
        )}

        {/* Quick RSVP 3-Option Buttons (Only for EVENT) */}
        {(eventData.eventType || CalendarEventType.EVENT) === CalendarEventType.EVENT && !isCancelled && !isEnded && (
          <div className="grid grid-cols-3 gap-1.5 pb-3">
            <button
              type="button"
              disabled={isLocked || rsvpMutation.isPending}
              onClick={() => handleVoteOptionClick(EventRsvpStatus.YES)}
              className={`flex h-9 min-w-0 items-center justify-center gap-1 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap tabular-nums transition-all cursor-pointer ${
                myRsvp === EventRsvpStatus.YES
                  ? 'bg-circle-primary dark:bg-circle-dark-primary text-circle-charcoal dark:text-circle-dark-canvas shadow-xs'
                  : 'bg-white/80 dark:bg-circle-dark-surface text-circle-charcoal dark:text-circle-dark-text border border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-success/10 dark:hover:bg-circle-dark-success/15 hover:text-circle-success dark:hover:text-circle-dark-success'
              }`}
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getUiExt(locale).yes}</span>
              <span className="shrink-0 text-[10px] opacity-75 tabular-nums">{rsvps?.yesCount || 0}</span>
            </button>
            <button
              type="button"
              disabled={isLocked || rsvpMutation.isPending}
              onClick={() => handleVoteOptionClick(EventRsvpStatus.MAYBE)}
              className={`flex h-9 min-w-0 items-center justify-center gap-1 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap tabular-nums transition-all cursor-pointer ${
                myRsvp === EventRsvpStatus.MAYBE
                  ? 'bg-circle-warning dark:bg-circle-dark-warning text-white dark:text-circle-dark-canvas shadow-xs'
                  : 'bg-white/80 dark:bg-circle-dark-surface text-circle-charcoal dark:text-circle-dark-text border border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-warning/10 dark:hover:bg-circle-dark-warning/15 hover:text-circle-warning dark:hover:text-circle-dark-warning'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getUiExt(locale).maybe}</span>
              <span className="shrink-0 text-[10px] opacity-75 tabular-nums">{rsvps?.maybeCount || 0}</span>
            </button>
            <button
              type="button"
              disabled={isLocked || rsvpMutation.isPending}
              onClick={() => handleVoteOptionClick(EventRsvpStatus.NO)}
              className={`flex h-9 min-w-0 items-center justify-center gap-1 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap tabular-nums transition-all cursor-pointer ${
                myRsvp === EventRsvpStatus.NO
                  ? 'bg-circle-danger dark:bg-circle-dark-danger text-white dark:text-circle-dark-canvas shadow-xs'
                  : 'bg-white/80 dark:bg-circle-dark-surface text-circle-charcoal dark:text-circle-dark-text border border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 hover:text-circle-danger dark:hover:text-circle-dark-danger'
              }`}
            >
              <X className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getUiExt(locale).no}</span>
              <span className="shrink-0 text-[10px] opacity-75 tabular-nums">{rsvps?.noCount || 0}</span>
            </button>
          </div>
        )}

        {/* Action Button: Xem chi tiết lịch hẹn (chuẩn theo Live Wheel Embed) */}
        {isCancelled ? (
          <div className="w-full h-10 px-4 rounded-2xl bg-circle-wash dark:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted font-bold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-default border border-circle-hairline/80 dark:border-circle-dark-hairline">
            <span>{getUiExt(locale).eventCancelled}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleOpenCalendar}
            className="w-full h-10 px-4 rounded-2xl bg-circle-primary hover:bg-circle-primary/90 text-circle-charcoal dark:text-circle-dark-canvas font-bold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shadow-md transition-all active:scale-[0.98] cursor-pointer"
          >
            <CalendarDays className="w-4 h-4 shrink-0" />
            <span>{getUiExt(locale).viewEventDetails2}</span>
            <ArrowRight className="w-4 h-4 shrink-0 ml-0.5" />
          </button>
        )}
      </ChatActivityCard>

      {/* ===================================================================
          MODAL XÁC NHẬN PHẠM VI BÌNH CHỌN CHO SỰ KIỆN LẶP LẠI
          =================================================================== */}
      {showScopeModal && (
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
                onClick={() => handleApplyVoteScope('this')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Chỉ lần này
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Chỉ áp dụng phản hồi cho riêng lần diễn ra này ({formatDateOnly(startDate)}).
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleApplyVoteScope('future')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Lần này và các lần tiếp theo
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Áp dụng phản hồi từ ngày {formatDateOnly(startDate)} trở đi.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleApplyVoteScope('all')}
                className="w-full text-left p-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all cursor-pointer"
              >
                <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                  Tất cả các lần
                </p>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                  Áp dụng cho toàn bộ các lần trong chuỗi lặp lại.
                </p>
              </button>
            </div>

            <div className="pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline flex justify-end">
              <button
                type="button"
                onClick={() => setShowScopeModal(false)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-circle-slate hover:bg-circle-wash transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
