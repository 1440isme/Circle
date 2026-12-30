import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  View,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import { Avatar } from '../ui/Avatar';
import * as Haptics from 'expo-haptics';
import { MobileChatActivityCard } from './MobileChatActivityCard';
import {
  Clock,
  MapPin,
  Repeat,
  Bell,
  CalendarDays,
  FileText,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';
import { MobileEventRsvpBar } from '../tools/MobileEventRsvpBar';
import { MobileRsvpScopeModal, RsvpRecurrenceScope } from '../tools/MobileRsvpScopeModal';
import {
  respondCalendarEventRsvpApi,
  updateCalendarEventApi,
} from '../../services/circle-tools.service';
import { CIRCLE_KEYS, useCalendarEventDetailQuery } from '../../hooks/use-circle-queries';
import { CalendarEventType, EventRsvpStatus, CollabActivityEntry } from '@circle/types';
import { MOBILE_PALETTE } from '../../constants/theme';

import {
  parseEventRecurrence,
  formatRecurrenceSummary,
  formatDateKey,
  serializeRecurrence,
  RecurrenceConfig,
  formatCollabActivityLog,
  sortCollabActivityNewestFirst,
  summarizeCalendarEventRsvps,
  type CalendarRsvpSummary,
  getUiExt,
} from '@circle/shared';

interface CalendarEmbedData {
  id?: string;
  eventId?: string;
  title?: string;
  eventTitle?: string;
  startTime: string;
  endTime?: string | null;
  location?: string | null;
  description?: string | null;
  reminderTime?: string | null;
  creatorName?: string;
  action?: string;
  latestAction?: string;
  lastActorName?: string;
  lastActorUserId?: string;
  lastRsvpStatus?: EventRsvpStatus;
  isCancelled?: boolean;
  eventType?: CalendarEventType;
  isAllDay?: boolean;
  activity?: CollabActivityEntry[];
  rsvps?:
    | {
        yesCount?: number;
        noCount?: number;
        maybeCount?: number;
        userRsvps?: {
          userId: string;
          status: EventRsvpStatus;
          displayName?: string;
          avatarUrl?: string | null;
        }[];
      }
    | {
        id?: string;
        userId: string;
        status: EventRsvpStatus;
        displayName?: string;
        avatarUrl?: string | null;
        user?: {
          id?: string;
          email?: string;
          profile?: {
            displayName?: string;
            avatarUrl?: string | null;
          };
        };
      }[];
}

export interface MobileCalendarEventChatEmbedProps {
  content?: string;
  data?: any;
  circleId: string;
  currentUserId?: string;
  isSenderMe?: boolean;
  senderDisplayName?: string;
  senderAvatarUrl?: string | null;
  sentAt?: string;
  senderTextColor?: string;
  colors?: {
    primary?: string;
    wash?: string;
    subtle?: string;
    text?: string;
    card?: string;
    border?: string;
    surface?: string;
    hairline?: string;
    danger?: string;
    sage?: string;
    onPrimary?: string;
  };
  onOpenCalendar?: () => void;
  onViewOnCalendar?: (eventId?: string) => void;
}

interface NormalizedRsvpUser {
  userId: string;
  status: EventRsvpStatus;
  displayName?: string;
  avatarUrl?: string | null;
}

function dedupeUserRsvps(list: any[] | null | undefined): NormalizedRsvpUser[] {
  if (!Array.isArray(list) || list.length === 0) return [];
  const byUserId = new Map<string, NormalizedRsvpUser>();
  const anonymous: NormalizedRsvpUser[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const normalized: NormalizedRsvpUser = {
      userId: typeof item.userId === 'string' ? item.userId : '',
      status: item.status,
      displayName: typeof item.displayName === 'string' ? item.displayName : undefined,
      avatarUrl: typeof item.avatarUrl === 'string' ? item.avatarUrl : null,
    };
    if (normalized.userId) {
      byUserId.set(normalized.userId, normalized);
    } else {
      anonymous.push(normalized);
    }
  }
  return [...byUserId.values(), ...anonymous];
}

const EMPTY_COLORS: NonNullable<MobileCalendarEventChatEmbedProps['colors']> = {};

export const MobileCalendarEventChatEmbed: React.FC<MobileCalendarEventChatEmbedProps> = React.memo(({
  content,
  data: propData,
  circleId,
  currentUserId,
  isSenderMe = false,
  senderDisplayName,
  senderAvatarUrl,
  sentAt,
  senderTextColor = MOBILE_PALETTE.white,
  colors = EMPTY_COLORS,
  onOpenCalendar,
  onViewOnCalendar,
}) => {
  const queryClient = useQueryClient();
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const themeColors = useThemeStore((s) => s.colors);
  const isDark = resolvedTheme === 'dark';
  const effectiveColors = useMemo(() => ({ ...themeColors, ...colors }), [themeColors, colors]);
  const authUser = useAuthStore((s) => s.user);
  const authUserId = authUser?.id;
  const effectiveUserId = currentUserId || authUserId;
  const { t, locale } = useLanguageStore();

  const data = useMemo<CalendarEmbedData | null>(() => {
    if (propData) return propData;
    if (!content) return null;
    try {
      const jsonStr = content.startsWith('[CALENDAR_EVENT]:')
        ? content.replace('[CALENDAR_EVENT]:', '').trim()
        : content;
      return JSON.parse(jsonStr);
    } catch {
      return null;
    }
  }, [propData, content]);

  // Trạng thái hành động mới nhất của lịch hẹn để hiển thị thông báo hệ thống động
  const getActionType = (raw: any): 'CREATED' | 'UPDATED' | 'CANCELLED' | 'DELETED' | 'RSVP_UPDATED' => {
    if (raw?.action === 'DELETED' || raw?.latestAction === 'DELETED') {
      return 'DELETED';
    }
    if (raw?.isCancelled || raw?.action === 'CANCELLED' || raw?.latestAction === 'CANCELLED') {
      return 'CANCELLED';
    }
    const act = raw?.latestAction || raw?.action;
    if (act === 'UPDATED') return 'UPDATED';
    if (act === 'RSVP_UPDATED') return 'RSVP_UPDATED';
    return 'CREATED';
  };

  type MobileEventActionState = {
    type: 'CREATED' | 'UPDATED' | 'RSVP_UPDATED' | 'CANCELLED' | 'DELETED';
    actorName?: string;
    actorUserId?: string;
    rsvpStatus?: EventRsvpStatus;
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showScopeModal, setShowScopeModal] = useState(false);
  const [pendingVoteStatus, setPendingVoteStatus] = useState<EventRsvpStatus | null>(null);

  const eventId = data?.eventId || data?.id;
  const eventTitle = data?.eventTitle || data?.title || t.chat.calendarEventCardTitle;
  const showCardQuery = Boolean(
    data &&
      eventId &&
      (data.action === 'CREATED' || data.action === 'REMINDER') &&
      (data as any)?.latestAction !== 'DELETED',
  );
  const { data: eventDetail } = useCalendarEventDetailQuery(
    circleId || null,
    eventId || null,
    showCardQuery,
  );

  // Date and Time Calculations
  const startDate = useMemo(
    () => new Date(data?.startTime ?? '1970-01-01T00:00:00.000Z'),
    [data?.startTime],
  );
  const endDate = useMemo(
    () => (data?.endTime ? new Date(data.endTime) : null),
    [data?.endTime],
  );
  const occKey = useMemo(() => formatDateKey(startDate), [startDate]);

  // Recurrence & Description Parsing
  const { cleanDesc, recurrenceConfig } = useMemo(
    () => parseEventRecurrence(data?.description),
    [data?.description]
  );
  const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');

  const recurrenceSummaryText = useMemo(() => {
    if (!isRecurring || !recurrenceConfig) return null;
    return formatRecurrenceSummary(recurrenceConfig);
  }, [isRecurring, recurrenceConfig]);

  // Fallback snapshot from message payload until live eventDetail loads
  const initialNormalizedRsvps = useMemo<CalendarRsvpSummary>(() => {
    if (!data) return { yesCount: 0, noCount: 0, maybeCount: 0, userRsvps: [] as NormalizedRsvpUser[] };

    if (data.rsvps && !Array.isArray(data.rsvps) && data.rsvps.userRsvps) {
      const userRsvps = dedupeUserRsvps(data.rsvps.userRsvps);
      return {
        yesCount: data.rsvps.yesCount || 0,
        noCount: data.rsvps.noCount || 0,
        maybeCount: data.rsvps.maybeCount || 0,
        userRsvps,
      };
    }

    if (Array.isArray(data.rsvps) && data.rsvps.length > 0) {
      return summarizeCalendarEventRsvps(data.rsvps, occKey, getUiExt(locale).member);
    }

    // Default: creator has YES RSVP per COL-09
    return {
      yesCount: 1,
      noCount: 0,
      maybeCount: 0,
      userRsvps: [
        {
          userId: isSenderMe ? (effectiveUserId || '') : '',
          status: EventRsvpStatus.YES,
          displayName:
            senderDisplayName ||
            data.creatorName ||
            (getUiExt(locale).creator),
          avatarUrl: senderAvatarUrl || null,
        },
      ],
    };
  }, [data, occKey, isSenderMe, effectiveUserId, senderDisplayName, senderAvatarUrl, locale]);

  // Single Source of Truth (same pattern as ChatPollCard):
  // Derive RSVPs from live React Query `eventDetail`, with short-lived local/socket override.
  const detailRsvps = useMemo<CalendarRsvpSummary | null>(() => {
    if (!eventDetail?.rsvps) return null;
    return summarizeCalendarEventRsvps(eventDetail.rsvps, occKey, t.collab.memberDefault);
  }, [eventDetail?.rsvps, occKey, t.collab.memberDefault]);

  const [liveOverride, setLiveOverride] = useState<{
    eventId: string;
    rsvps?: CalendarRsvpSummary;
    action?: MobileEventActionState;
  } | null>(null);

  useEffect(() => {
    if (!eventDetail?.activity || !eventId) return;
    setLiveOverride((prev) => (prev && prev.eventId === eventId ? null : prev));
  }, [eventDetail?.activity, eventId]);

  const rsvps: CalendarRsvpSummary =
    (eventId && liveOverride?.eventId === eventId ? liveOverride.rsvps : undefined) ??
    detailRsvps ??
    initialNormalizedRsvps;

  const lastAction = useMemo<MobileEventActionState>(() => {
    const castData = data as any;
    const baseType = getActionType(data);
    if (baseType === 'DELETED' || baseType === 'CANCELLED') {
      return {
        type: baseType,
        actorName: castData?.lastActorName || senderDisplayName || data?.creatorName,
        actorUserId: castData?.lastActorUserId,
        rsvpStatus: castData?.lastRsvpStatus,
      };
    }
    if (eventId && liveOverride?.eventId === eventId && liveOverride.action) {
      return liveOverride.action;
    }
    if (eventDetail?.activity?.length) {
      const latest = sortCollabActivityNewestFirst(eventDetail.activity)[0];
      if (latest?.action === 'EVENT_RSVP') {
        const status = (latest.detail as { status?: EventRsvpStatus } | null)?.status;
        if (status) {
          return {
            type: 'RSVP_UPDATED',
            actorName: latest.actorName || t.collab.memberDefault,
            actorUserId: latest.actorUserId ?? undefined,
            rsvpStatus: status,
          };
        }
      }
    }
    return {
      type: baseType,
      actorName: castData?.lastActorName || senderDisplayName || data?.creatorName,
      actorUserId: castData?.lastActorUserId || (isSenderMe && baseType === 'CREATED' ? effectiveUserId : undefined),
      rsvpStatus: castData?.lastRsvpStatus,
    };
  }, [
    data,
    eventDetail?.activity,
    eventId,
    liveOverride,
    senderDisplayName,
    isSenderMe,
    effectiveUserId,
    t.collab.memberDefault,
  ]);

  // Realtime Socket.IO sync for RSVP updates
  useEffect(() => {
    if (!eventId) return;

    const handleRsvpUpdated = (payload: any) => {
      if (payload.circleId === circleId && payload.eventId === eventId) {
        setLiveOverride({
          eventId,
          rsvps: payload.rsvps
            ? {
                yesCount: payload.rsvps.yesCount || 0,
                noCount: payload.rsvps.noCount || 0,
                maybeCount: payload.rsvps.maybeCount || 0,
                userRsvps: dedupeUserRsvps(payload.rsvps.userRsvps),
              }
            : undefined,
          action: payload.rsvp
            ? {
                type: 'RSVP_UPDATED',
                actorName:
                  payload.rsvp.user?.profile?.displayName ||
                  getUiExt(useLanguageStore.getState().locale).member,
                actorUserId: payload.rsvp.userId,
                rsvpStatus: payload.rsvp.status,
              }
            : undefined,
        });
      }
    };

    let activeSocket: any = null;
    void getSocket().then((s) => {
      if (!s) return;
      activeSocket = s;
      s.on('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
    });

    return () => {
      if (activeSocket) {
        activeSocket.off('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
      }
    };
  }, [circleId, eventId]);

  const isSameDay = useMemo(() => {
    if (!endDate) return true;
    return (
      startDate.getFullYear() === endDate.getFullYear() &&
      startDate.getMonth() === endDate.getMonth() &&
      startDate.getDate() === endDate.getDate()
    );
  }, [startDate, endDate]);



  const WEEKDAY_NAMES =
    locale === 'en'
      ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      : ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const weekdayStr = WEEKDAY_NAMES[startDate.getDay()];

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const startTimeStr = `${pad(startDate.getHours())}:${pad(startDate.getMinutes())}`;
  const endTimeStr = endDate ? `${pad(endDate.getHours())}:${pad(endDate.getMinutes())}` : null;
  const startDateStr = `${pad(startDate.getDate())}/${pad(
    startDate.getMonth() + 1
  )}/${startDate.getFullYear()}`;
  const endDateStr = endDate
    ? `${pad(endDate.getDate())}/${pad(endDate.getMonth() + 1)}/${endDate.getFullYear()}`
    : null;



  // Reminder String


  const isCancelled = Boolean(
    data?.isCancelled || data?.action === 'CANCELLED' || data?.action === 'DELETED'
  );
  const isStarted = startDate.getTime() <= Date.now();
  const isEnded = (endDate ? endDate.getTime() : startDate.getTime()) <= Date.now();
  const isHappeningNow = !isCancelled && !isEnded && isStarted;
  const isLocked = isEnded || isCancelled;

  const myRsvp = useMemo(() => {
    const found = rsvps?.userRsvps?.find(
      (u) => u.userId && u.userId === effectiveUserId
    )?.status;
    if (found) return found;
    if (isSenderMe) return EventRsvpStatus.YES;
    return undefined;
  }, [rsvps, effectiveUserId, isSenderMe]);

  // Voting Execution
  const executeVote = async (status: EventRsvpStatus) => {
    if (!circleId || !eventId) return;
    setIsSubmitting(true);

    const prevUsers = rsvps?.userRsvps || [];
    const filtered = prevUsers.filter((u) => !effectiveUserId || u.userId !== effectiveUserId);
    filtered.push({
      userId: effectiveUserId || '',
      status,
      displayName: getUiExt(locale).you,
      avatarUrl: authUser?.profile?.avatarUrl || null,
    });
    const deduped = dedupeUserRsvps(filtered);
    const yesCount = deduped.filter((u) => u.status === EventRsvpStatus.YES).length;
    const maybeCount = deduped.filter((u) => u.status === EventRsvpStatus.MAYBE).length;
    const noCount = deduped.filter((u) => u.status === EventRsvpStatus.NO).length;

    setLiveOverride({
      eventId,
      rsvps: { yesCount, maybeCount, noCount, userRsvps: deduped },
      action: {
        type: 'RSVP_UPDATED',
        actorName: getUiExt(locale).you,
        actorUserId: effectiveUserId,
        rsvpStatus: status,
      },
    });

    try {
      await respondCalendarEventRsvpApi(circleId, eventId, {
        status,
        occurrenceDate: occKey,
      });
      void queryClient.invalidateQueries({
        queryKey: [...CIRCLE_KEYS.all, circleId, 'calendar-events', eventId],
      });
      void queryClient.invalidateQueries({ queryKey: ['circle-hub', circleId, 'events'] });
      void queryClient.invalidateQueries({ queryKey: ['mobile-home-summary'] });
    } catch (err) {
      setLiveOverride(null);
      console.warn('Failed to update RSVP on mobile:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVoteOptionClick = (status: EventRsvpStatus) => {
    if (isLocked || isSubmitting) return;
    void Haptics.selectionAsync();
    if (isRecurring) {
      setPendingVoteStatus(status);
      setShowScopeModal(true);
    } else {
      void executeVote(status);
    }
  };

  const handleApplyVoteScope = async (scope: 'this' | 'future' | 'all') => {
    const status = pendingVoteStatus;
    if (!status || !circleId || !eventId || !data) return;
    setShowScopeModal(false);

    try {
      if (isRecurring && scope === 'this') {
        setIsSubmitting(true);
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

        await updateCalendarEventApi(circleId, eventId, { description: updatedParentDesc });
        await executeVote(status);
      } else {
        await executeVote(status);
      }
    } catch (err: any) {
      console.warn('Failed to apply vote scope on mobile:', err);
      await executeVote(status);
    } finally {
      setIsSubmitting(false);
      setPendingVoteStatus(null);
    }
  };

  const handleOpenCalendar = () => {
    void Haptics.selectionAsync();
    if (onOpenCalendar) {
      onOpenCalendar();
    } else if (onViewOnCalendar) {
      onViewOnCalendar(eventId);
    }
  };

  // Poll Statistics






  const yesUsers = useMemo(
    () => rsvps?.userRsvps?.filter((u) => u.status === EventRsvpStatus.YES) || [],
    [rsvps]
  );





  // Nội dung thông báo hệ thống động theo hành động: Tạo, Sửa, Huỷ, Xoá, hoặc Bình chọn
  // Tất cả đều có "lịch hẹn [tên lịch hẹn]" theo yêu cầu
  const systemMessageText = useMemo(() => {
    const meLabel = getUiExt(locale).you;
    const isMe =
      (lastAction.actorUserId && lastAction.actorUserId === effectiveUserId) ||
      lastAction.actorName === meLabel ||
      (isSenderMe && lastAction.type === 'CREATED');
    const actor = isMe
      ? meLabel
      : (lastAction.actorName ||
          senderDisplayName ||
          data?.creatorName ||
          (getUiExt(locale).aMember));
    const name =
      eventTitle ||
      data?.eventTitle ||
      (data as any)?.title ||
      (getUiExt(locale).event);

    if (lastAction.type === 'DELETED' || data?.action === 'DELETED' || (data as any)?.latestAction === 'DELETED') {
      return locale === 'en'
        ? isMe
          ? `You deleted the event "${name}"`
          : `${actor} deleted the event "${name}"`
        : isMe
        ? `Bạn đã xóa lịch hẹn "${name}"`
        : `${actor} đã xóa lịch hẹn "${name}"`;
    }
    if (lastAction.type === 'CANCELLED' || isCancelled) {
      return locale === 'en'
        ? isMe
          ? `You cancelled the event "${name}"`
          : `${actor} cancelled the event "${name}"`
        : isMe
        ? `Bạn đã hủy lịch hẹn "${name}"`
        : `${actor} đã hủy lịch hẹn "${name}"`;
    }
    if (lastAction.type === 'UPDATED') {
      return locale === 'en'
        ? isMe
          ? `You updated the event "${name}"`
          : `${actor} updated the event "${name}"`
        : isMe
        ? `Bạn đã cập nhật lịch hẹn "${name}"`
        : `${actor} đã cập nhật lịch hẹn "${name}"`;
    }
    if (data?.action === 'REMINDER' || (data as any)?.latestAction === 'REMINDER') {
      return locale === 'en'
        ? `Reminder: Event "${name}" is starting soon`
        : `Nhắc hẹn: Lịch hẹn "${name}" sắp diễn ra`;
    }
    if (lastAction.type === 'RSVP_UPDATED') {
      let actionVerb = getUiExt(locale).goingTo;
      if (lastAction.rsvpStatus === EventRsvpStatus.MAYBE) {
        actionVerb = getUiExt(locale).maybeGoingTo;
      } else if (lastAction.rsvpStatus === EventRsvpStatus.NO) {
        actionVerb = getUiExt(locale).declining;
      }
      return locale === 'en'
        ? isMe
          ? `You confirmed ${actionVerb} "${name}"`
          : `${actor} confirmed ${actionVerb} "${name}"`
        : isMe
        ? `Bạn đã xác nhận ${actionVerb} lịch hẹn "${name}"`
        : `${actor} đã xác nhận ${actionVerb} lịch hẹn "${name}"`;
    }
    return locale === 'en'
      ? isMe
        ? `You created the event "${name}"`
        : `${actor} created the event "${name}"`
      : isMe
      ? `Bạn đã tạo lịch hẹn "${name}"`
      : `${actor} đã tạo lịch hẹn "${name}"`;
  }, [locale, lastAction.actorUserId, lastAction.actorName, lastAction.type, lastAction.rsvpStatus, effectiveUserId, isSenderMe, senderDisplayName, data, eventTitle, isCancelled]);

  const [isExpandedLogs, setIsExpandedLogs] = useState(false);

  // Compute RSVP interaction logs for events
  const rsvpLogs = useMemo(() => {
    const list: {
      id: string;
      text: string;
      userId?: string;
      actorName: string;
      status: EventRsvpStatus;
    }[] = [];
    const name =
      eventTitle ||
      data?.eventTitle ||
      (data as any)?.title ||
      t.collab.calendarEventFallback ||
      (getUiExt(locale).event2);

    const userRsvps = (rsvps as any)?.userRsvps || [];
    userRsvps.forEach((u: any, idx: number) => {
      const isMe = u.userId === effectiveUserId || (isSenderMe && idx === 0);
      const actor = isMe
        ? (t.collab.meLabel || (getUiExt(locale).you))
        : (u.displayName ||
            u.user?.profile?.displayName ||
            t.collab.memberDefault ||
            (getUiExt(locale).member));
      let statusText = t.collab.eventRsvpYes || (getUiExt(locale).going2);
      if (u.status === EventRsvpStatus.MAYBE) {
        statusText = t.collab.eventRsvpMaybe || (getUiExt(locale).maybe2);
      } else if (u.status === EventRsvpStatus.NO) {
        statusText = t.collab.eventRsvpNo || (getUiExt(locale).declined);
      }
      const text = isMe
        ? (
            t.collab.eventRsvpLogMe ||
            (getUiExt(locale).youRespondedStatusToTitle)
          )
            .replace('{status}', statusText)
            .replace('{title}', name)
        : (
            t.collab.eventRsvpLog ||
            (getUiExt(locale).actorRespondedStatusToTitle)
          )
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
  }, [eventTitle, data, t.collab.calendarEventFallback, t.collab.meLabel, t.collab.memberDefault, t.collab.eventRsvpYes, t.collab.eventRsvpLogMe, t.collab.eventRsvpLog, t.collab.eventRsvpMaybe, t.collab.eventRsvpNo, locale, rsvps, effectiveUserId, isSenderMe]);

  const visibleRsvpLogs = rsvpLogs.filter((log) => {
    if (lastAction.type !== 'RSVP_UPDATED' || log.status !== lastAction.rsvpStatus) {
      return true;
    }

    if (lastAction.actorUserId) {
      return log.userId !== lastAction.actorUserId;
    }

    const defaultMeLabel = getUiExt(locale).you;
    const actorName = lastAction.actorName === defaultMeLabel
      ? t.collab.meLabel || defaultMeLabel
      : lastAction.actorName;
    return log.actorName !== actorName;
  });
  // Per-action activity log fetched from the event detail endpoint (issue #148),
  // with payload fallback for legacy messages. The newest RSVP is already
  // narrated by the system line below, so its duplicate is dropped.
  const serverActivityLogs = useMemo(() => {
    const rawEntries = eventDetail?.activity ?? data?.activity;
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
      currentUserId: effectiveUserId,
      locale,
      eventTitle:
        eventTitle || data?.eventTitle || (data as any)?.title || t.collab.calendarEventFallback,
    });
  }, [eventDetail?.activity, data, lastAction.type, lastAction.rsvpStatus, lastAction.actorUserId, t, effectiveUserId, locale, eventTitle]);

  const avatarStackItemStyle = useMemo(
    () => ({
      borderWidth: 2,
      borderColor: isDark
        ? effectiveColors.elevated || MOBILE_PALETTE.textHeading
        : MOBILE_PALETTE.white,
      marginRight: -6,
    }),
    [isDark, effectiveColors.elevated],
  );

  const rsvpLabels = useMemo(
    () => ({
      yes: t.collab.rsvpGoing,
      maybe: t.collab.rsvpMaybe,
      no: t.collab.rsvpDeclined,
    }),
    [t.collab.rsvpGoing, t.collab.rsvpMaybe, t.collab.rsvpDeclined],
  );

  const rsvpCounts = useMemo(
    () => ({
      yes: rsvps?.yesCount || 0,
      maybe: rsvps?.maybeCount || 0,
      no: rsvps?.noCount || 0,
    }),
    [rsvps?.yesCount, rsvps?.maybeCount, rsvps?.noCount],
  );

  const handleCloseScopeModal = useCallback(() => {
    setShowScopeModal(false);
    setPendingVoteStatus(null);
  }, []);

  const eventLogs = [
    { id: 'latest-event-activity', text: systemMessageText },
    ...(serverActivityLogs ?? visibleRsvpLogs),
  ];
  const displayedEventLogs = isExpandedLogs ? eventLogs : eventLogs.slice(0, 1);

  if (!data || !eventId) {
    return null;
  }

  // Secondary event activity is already recorded in the event card footer.
  const showCard =
    (data.action === 'CREATED' || data.action === 'REMINDER') &&
    (data as any)?.latestAction !== 'DELETED';

  if (!showCard) {
    return null;
  }

  const eventStatus = (
    <View
      style={[
        styles.tagBadge,
        {
          backgroundColor: isCancelled
            ? `${effectiveColors.danger || effectiveColors.subtle}18`
            : isEnded
            ? effectiveColors.wash
            : `${effectiveColors.primary}18`,
        },
      ]}
    >
      <Text
        style={[
          styles.tagBadgeText,
          {
            color: isCancelled
              ? effectiveColors.danger || effectiveColors.subtle
              : isEnded
              ? effectiveColors.subtle
              : effectiveColors.primary,
          },
        ]}
      >
        {isCancelled
          ? t.collab.eventCancelledTag
          : isEnded
          ? t.collab.eventStatusEnded
          : isHappeningNow
          ? t.collab.eventStatusOngoing
          : t.collab.eventStatusUpcoming}
      </Text>
    </View>
  );
  const activityLogs = (
    <View style={styles.activityLogsContainer}>
      {displayedEventLogs.map((log) => (
        <View key={log.id} style={styles.singleLogItem}>
          <View style={[styles.logDot, { backgroundColor: effectiveColors.primary }]} />
          <Text numberOfLines={2} style={[styles.logText, { color: effectiveColors.subtle }]}>
            {log.text}
          </Text>
        </View>
      ))}
      {eventLogs.length > 1 && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setIsExpandedLogs(!isExpandedLogs);
          }}
          style={[
            styles.viewMoreBtn,
            {
              backgroundColor: `${effectiveColors.primary}14`,
              borderColor: effectiveColors.hairline,
            },
          ]}
        >
          <Text style={[styles.viewMoreText, { color: effectiveColors.primary }]}>
            {isExpandedLogs
              ? (t.common.collapse || (getUiExt(locale).showLess))
              : (t.common.viewMoreCount?.replace('{count}', String(eventLogs.length - 1)) ||
                  (locale === 'en'
                    ? `Show more (${eventLogs.length - 1})`
                    : `Xem thêm (${eventLogs.length - 1})`))}
          </Text>
          {isExpandedLogs ? (
            <ChevronUp size={11} color={effectiveColors.primary} />
          ) : (
            <ChevronDown size={11} color={effectiveColors.primary} />
          )}
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={styles.outerContainer}>
      <MobileChatActivityCard
        icon={
          (data?.eventType || CalendarEventType.EVENT) === CalendarEventType.REMINDER ? (
            <Bell size={15} color={effectiveColors.primary || MOBILE_PALETTE.primary} />
          ) : (data?.eventType || CalendarEventType.EVENT) === CalendarEventType.ANNIVERSARY ? (
            <Sparkles size={15} color={effectiveColors.primary || MOBILE_PALETTE.primary} />
          ) : (
            <CalendarDays size={15} color={effectiveColors.primary || MOBILE_PALETTE.primary} />
          )
        }
        title={eventTitle}
        status={eventStatus}
        footer={activityLogs}
      >
        {/* Details Area: Time, Location, Recurrence, Notes */}
        <View style={styles.detailsArea}>
          {/* Time */}
          <View style={[styles.detailItemBox, { backgroundColor: effectiveColors.wash || MOBILE_PALETTE.surfaceLight, borderColor: effectiveColors.hairline || MOBILE_PALETTE.borderLight }]}>
            <Clock size={13} color={effectiveColors.primary || MOBILE_PALETTE.primary} />
            <Text numberOfLines={1} style={[styles.detailItemText, { color: effectiveColors.text || MOBILE_PALETTE.textPrimary }]}>
              {isSameDay
                ? `${startTimeStr}${endTimeStr ? ` – ${endTimeStr}` : ''} • ${weekdayStr}, ${startDateStr}`
                : `${startTimeStr}, ${startDateStr} ➔ ${endTimeStr || ''}, ${endDateStr}`}
            </Text>
          </View>

          {/* Location if exists */}
          {Boolean(data?.location) && (
            <View style={[styles.detailItemBox, { backgroundColor: effectiveColors.wash || MOBILE_PALETTE.surfaceLight, borderColor: effectiveColors.hairline || MOBILE_PALETTE.borderLight }]}>
              <MapPin size={13} color={MOBILE_PALETTE.danger} />
              <Text numberOfLines={1} style={[styles.detailItemText, { color: effectiveColors.text || MOBILE_PALETTE.textPrimary }]}>
                {data?.location}
              </Text>
            </View>
          )}

          {/* Recurrence if exists */}
          {isRecurring && recurrenceSummaryText ? (
            <View style={[styles.detailItemBox, { backgroundColor: effectiveColors.wash || MOBILE_PALETTE.surfaceLight, borderColor: effectiveColors.hairline || MOBILE_PALETTE.borderLight }]}>
              <Repeat size={13} color={effectiveColors.primary || MOBILE_PALETTE.primary} />
              <Text numberOfLines={1} style={[styles.detailItemText, { color: effectiveColors.text || MOBILE_PALETTE.textPrimary }]}>
                {recurrenceSummaryText}
              </Text>
            </View>
          ) : null}

          {/* Notes if exists */}
          {cleanDesc ? (
            <View style={[styles.detailItemBox, { backgroundColor: effectiveColors.wash || MOBILE_PALETTE.surfaceLight, borderColor: effectiveColors.hairline || MOBILE_PALETTE.borderLight, alignItems: 'flex-start' }]}>
              <FileText size={13} color={MOBILE_PALETTE.textMuted} style={{ marginTop: 1 }} />
              <Text numberOfLines={2} style={[styles.detailItemText, { color: effectiveColors.subtle || MOBILE_PALETTE.textMuted, fontStyle: 'italic', flex: 1 }]}>
                {cleanDesc}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Participants Avatars Stack (Chỉ cho Sự kiện) */}
        {(data?.eventType || CalendarEventType.EVENT) === CalendarEventType.EVENT && yesUsers.length > 0 && (
          <View style={styles.avatarStackRow}>
            {yesUsers.slice(0, 5).map((p, idx) => (
              <Avatar
                key={p.userId ? `${p.userId}-${idx}` : `yes-${idx}`}
                name={p?.displayName}
                src={p?.avatarUrl}
                size={24}
                style={avatarStackItemStyle}
              />
            ))}
            {yesUsers.length > 5 && (
              <Text style={[styles.moreCountText, { color: effectiveColors.subtle || MOBILE_PALETTE.textMuted }]}>
                +{yesUsers.length - 5}
              </Text>
            )}
          </View>
        )}

        {/* Quick 3 RSVP Options Buttons (Only for EVENT) */}
        {(data?.eventType || CalendarEventType.EVENT) === CalendarEventType.EVENT && !isCancelled && !isEnded && (
          <MobileEventRsvpBar
            selectedStatus={myRsvp}
            disabled={isLocked || isSubmitting}
            onSelect={handleVoteOptionClick}
            labels={rsvpLabels}
            counts={rsvpCounts}
            containerStyle={styles.quickRsvpRow}
          />
        )}

        {/* Action Button: Xem chi tiết lịch hẹn */}
        {isCancelled ? (
          <View
            style={[
              styles.joinBtn,
              { backgroundColor: isDark ? MOBILE_PALETTE.token_334155 : MOBILE_PALETTE.surfaceSubtle, borderWidth: 1, borderColor: effectiveColors.hairline || MOBILE_PALETTE.borderLight },
            ]}
          >
            <Text style={[styles.joinBtnText, { color: isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted }]}>
              {getUiExt(locale).eventCancelled}
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleOpenCalendar}
            style={[styles.joinBtn, { backgroundColor: effectiveColors.primary || MOBILE_PALETTE.primary }]}
          >
            <CalendarDays size={15} color={MOBILE_PALETTE.white} />
            <Text style={styles.joinBtnText}>
              {getUiExt(locale).viewEventDetails}
            </Text>
            <ArrowRight size={14} color={MOBILE_PALETTE.white} />
          </TouchableOpacity>
        )}
      </MobileChatActivityCard>

      {/* 5. Scope Confirmation Modal for Recurring Events (unified via MobileRsvpScopeModal) */}
      <MobileRsvpScopeModal
        visible={showScopeModal}
        onClose={handleCloseScopeModal}
        onSelectScope={(scope: RsvpRecurrenceScope) => {
          void handleApplyVoteScope(scope);
        }}
      />
    </View>
  );
});
MobileCalendarEventChatEmbed.displayName = 'MobileCalendarEventChatEmbed';

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
    alignItems: 'center',
    marginVertical: 4,
  },
  standaloneSystemMessageRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginVertical: 4,
    paddingHorizontal: 8,
  },
  systemMessageText: {
    fontSize: 12,
    fontWeight: '500',
  },
  systemMessageDots: {
    fontSize: 12,
    opacity: 0.6,
  },
  systemMessageAction: {
    fontSize: 12,
    fontWeight: '700',
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 10,
  },
  tagBadgeText: {
    fontSize: 9.5,
    fontWeight: 'bold',
  },
  detailsArea: {
    gap: 6,
    paddingBottom: 10,
  },
  detailItemBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  detailItemText: {
    fontSize: 11.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  avatarStackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
  },
  moreCountText: {
    fontSize: 10,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  quickRsvpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 10,
  },
  quickRsvpBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  quickRsvpBtnText: {
    fontSize: 10,
    fontWeight: '700',
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  joinBtnText: {
    color: MOBILE_PALETTE.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  titleCancelled: {
    textDecorationLine: 'line-through',
    color: MOBILE_PALETTE.danger,
    opacity: 0.8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalDialog: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    shadowColor: MOBILE_PALETTE.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  modalHeader: {
    gap: 4,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  modalOptionsCol: {
    gap: 8,
  },
  modalOptionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 2,
  },
  modalOptionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  modalOptionDesc: {
    fontSize: 11,
  },
  modalFooter: {
    alignItems: 'flex-end',
    paddingTop: 2,
  },
  modalCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  modalCancelText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  activityLogsContainer: {
    alignItems: 'center',
    width: '100%',
    gap: 4,
  },
  singleLogItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 1,
    maxWidth: '100%',
  },
  logDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    opacity: 0.8,
  },
  logText: {
    fontSize: 10.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  viewMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 3,
  },
  viewMoreText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
