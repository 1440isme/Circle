import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  Modal,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import * as Haptics from 'expo-haptics';
import { MobileChatActivityCard } from './MobileChatActivityCard';
import {
  Clock,
  MapPin,
  Check,
  HelpCircle,
  X,
  Repeat,
  Bell,
  Lock,
  CalendarDays,
  FileText,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';
import { MobileActionChoiceModal } from '../ui/MobileActionChoiceModal';
import {
  respondCalendarEventRsvpApi,
  updateCalendarEventApi,
} from '../../services/circle-tools.service';
import { useCalendarEventDetailQuery } from '../../hooks/use-circle-queries';
import { EventRsvpStatus, CollabActivityEntry } from '@circle/types';
import { MOBILE_PALETTE } from '../../constants/theme';

import {
  parseEventRecurrence,
  formatRecurrenceSummary,
  formatDateKey,
  serializeRecurrence,
  RecurrenceConfig,
  formatCollabActivityLog,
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
  activity?: CollabActivityEntry[];
  rsvps?:
    | {
        yesCount?: number;
        noCount?: number;
        maybeCount?: number;
        userRsvps?: Array<{
          userId: string;
          status: EventRsvpStatus;
          displayName?: string;
          avatarUrl?: string | null;
        }>;
      }
    | Array<{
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
      }>;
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

export const MobileCalendarEventChatEmbed: React.FC<MobileCalendarEventChatEmbedProps> = ({
  content,
  data: propData,
  circleId,
  currentUserId,
  isSenderMe = false,
  senderDisplayName,
  senderAvatarUrl,
  sentAt,
  senderTextColor = MOBILE_PALETTE.white,
  colors = {},
  onOpenCalendar,
  onViewOnCalendar,
}) => {
  const { resolvedTheme, colors: themeColors } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const effectiveColors = { ...themeColors, ...colors };
  const authUserId = useAuthStore((s) => s.user?.id);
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

  const [lastAction, setLastAction] = useState<{
    type: 'CREATED' | 'UPDATED' | 'RSVP_UPDATED' | 'CANCELLED' | 'DELETED';
    actorName?: string;
    actorUserId?: string;
    rsvpStatus?: EventRsvpStatus;
  }>(() => {
    const castData = data as any;
    const actType = getActionType(data);
    return {
      type: actType,
      actorName: castData?.lastActorName || senderDisplayName || data?.creatorName,
      actorUserId: castData?.lastActorUserId || (isSenderMe && actType === 'CREATED' ? effectiveUserId : undefined),
      rsvpStatus: castData?.lastRsvpStatus,
    };
  });

  // Cập nhật lastAction khi data thay đổi (realtime update qua chat:message-updated)
  useEffect(() => {
    if (!data) return;
    const castData = data as any;
    const actType = getActionType(data);
    setLastAction({
      type: actType,
      actorName: castData.lastActorName || senderDisplayName || data.creatorName,
      actorUserId: castData.lastActorUserId || (isSenderMe && actType === 'CREATED' ? effectiveUserId : undefined),
      rsvpStatus: castData.lastRsvpStatus,
    });
  }, [
    data?.action,
    (data as any)?.latestAction,
    data?.isCancelled,
    (data as any)?.lastActorName,
    (data as any)?.lastActorUserId,
    (data as any)?.lastRsvpStatus,
    data?.creatorName,
    senderDisplayName,
    isSenderMe,
    effectiveUserId,
  ]);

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

  // Normalize initial RSVPs
  const initialNormalizedRsvps = useMemo(() => {
    if (!data) return { yesCount: 0, noCount: 0, maybeCount: 0, userRsvps: [] };

    if (data.rsvps && !Array.isArray(data.rsvps) && data.rsvps.userRsvps) {
      return {
        yesCount: data.rsvps.yesCount || 0,
        noCount: data.rsvps.noCount || 0,
        maybeCount: data.rsvps.maybeCount || 0,
        userRsvps: data.rsvps.userRsvps || [],
      };
    }

    if (Array.isArray(data.rsvps) && data.rsvps.length > 0) {
      const yesUsers = data.rsvps.filter((r) => r.status === EventRsvpStatus.YES);
      const maybeUsers = data.rsvps.filter((r) => r.status === EventRsvpStatus.MAYBE);
      const noUsers = data.rsvps.filter((r) => r.status === EventRsvpStatus.NO);
      return {
        yesCount: yesUsers.length,
        maybeCount: maybeUsers.length,
        noCount: noUsers.length,
        userRsvps: data.rsvps.map((r: any) => ({
          userId: r.userId,
          status: r.status,
          displayName:
            r.user?.profile?.displayName ||
            r.displayName ||
            (locale === 'en' ? 'Member' : 'Thành viên'),
          avatarUrl: r.user?.profile?.avatarUrl || r.avatarUrl || null,
        })),
      };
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
            (locale === 'en' ? 'Creator' : 'Người tạo'),
          avatarUrl: senderAvatarUrl || null,
        },
      ],
    };
  }, [data, isSenderMe, effectiveUserId, senderDisplayName, senderAvatarUrl, locale]);

  const [rsvps, setRsvps] = useState(initialNormalizedRsvps);

  useEffect(() => {
    setRsvps(initialNormalizedRsvps);
  }, [initialNormalizedRsvps]);

  // Realtime Socket.IO sync for RSVP updates
  useEffect(() => {
    if (!eventId) return;

    const handleRsvpUpdated = (payload: any) => {
      if (payload.circleId === circleId && payload.eventId === eventId) {
        if (payload.rsvps) {
          setRsvps({
            yesCount: payload.rsvps.yesCount || 0,
            noCount: payload.rsvps.noCount || 0,
            maybeCount: payload.rsvps.maybeCount || 0,
            userRsvps: payload.rsvps.userRsvps || [],
          });
        }
        if (payload.rsvp) {
          setLastAction({
            type: 'RSVP_UPDATED',
            actorName:
              payload.rsvp.user?.profile?.displayName ||
              (useLanguageStore.getState().locale === 'en' ? 'Member' : 'Thành viên'),
            actorUserId: payload.rsvp.userId,
            rsvpStatus: payload.rsvp.status,
          });
        }
      }
    };

    let activeSocket: any = null;
    getSocket().then((s) => {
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

  // Date and Time Calculations
  const startDate = new Date(data?.startTime ?? '1970-01-01T00:00:00.000Z');
  const endDate = data?.endTime ? new Date(data.endTime) : null;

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
    const startDay = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate()
    ).getTime();
    const endDay = new Date(
      endDate.getFullYear(),
      endDate.getMonth(),
      endDate.getDate()
    ).getTime();
    return Math.max(1, Math.round((endDay - startDay) / (24 * 60 * 60 * 1000)) + 1);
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

  const sentTimeStr = useMemo(() => {
    if (!sentAt) return null;
    const d = new Date(sentAt);
    if (isNaN(d.getTime())) return null;
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }, [sentAt]);

  // Reminder String
  const reminderStr = useMemo(() => {
    if (!data?.reminderTime) return null;
    const remDate = new Date(data.reminderTime);
    const diffMinutes = Math.round((startDate.getTime() - remDate.getTime()) / (60 * 1000));
    if (diffMinutes <= 0) return null;
    if (diffMinutes >= 1440) {
      const days = Math.round(diffMinutes / 1440);
      return locale === 'en' ? `${days} ${days > 1 ? 'days' : 'day'} before` : `Trước ${days} ngày`;
    }
    if (diffMinutes >= 60) {
      const hours = Math.round(diffMinutes / 60);
      return locale === 'en' ? `${hours} ${hours > 1 ? 'hours' : 'hour'} before` : `Trước ${hours} giờ`;
    }
    return locale === 'en'
      ? `${diffMinutes} ${diffMinutes > 1 ? 'minutes' : 'minute'} before`
      : `Trước ${diffMinutes} phút`;
  }, [data?.reminderTime, startDate, locale]);

  const isCancelled = Boolean(
    data?.isCancelled || data?.action === 'CANCELLED' || data?.action === 'DELETED'
  );
  const isStarted = startDate.getTime() <= Date.now();
  const isEnded = Boolean(endDate && endDate.getTime() < Date.now());
  const isHappeningNow = !isCancelled && !isEnded && isStarted;
  const isLocked = isStarted || isCancelled;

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

    // Optimistic update
    setRsvps((prev) => {
      const prevUsers = prev?.userRsvps || [];
      const filtered = prevUsers.filter((u) => u.userId !== effectiveUserId);
      filtered.push({
        userId: effectiveUserId || '',
        status,
        displayName: locale === 'en' ? 'You' : 'Bạn',
        avatarUrl: null,
      });
      const yesCount = filtered.filter((u) => u.status === EventRsvpStatus.YES).length;
      const maybeCount = filtered.filter((u) => u.status === EventRsvpStatus.MAYBE).length;
      const noCount = filtered.filter((u) => u.status === EventRsvpStatus.NO).length;
      return { yesCount, maybeCount, noCount, userRsvps: filtered };
    });

    // Cập nhật thông báo hệ thống phía trên thẻ
    setLastAction({
      type: 'RSVP_UPDATED',
      actorName: locale === 'en' ? 'You' : 'Bạn',
      actorUserId: effectiveUserId,
      rsvpStatus: status,
    });

    try {
      await respondCalendarEventRsvpApi(circleId, eventId, { status });
    } catch (err) {
      console.warn('Failed to update RSVP on mobile:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVoteOptionClick = (status: EventRsvpStatus) => {
    if (isLocked || isSubmitting) return;
    Haptics.selectionAsync();
    if (isRecurring) {
      setPendingVoteStatus(status);
      setShowScopeModal(true);
    } else {
      executeVote(status);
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
    Haptics.selectionAsync();
    if (onOpenCalendar) {
      onOpenCalendar();
    } else if (onViewOnCalendar) {
      onViewOnCalendar(eventId);
    }
  };

  // Poll Statistics
  const totalVotes =
    (rsvps?.yesCount || 0) + (rsvps?.maybeCount || 0) + (rsvps?.noCount || 0);

  const yesPercent =
    totalVotes > 0 ? Math.round(((rsvps?.yesCount || 0) / totalVotes) * 100) : 0;
  const maybePercent =
    totalVotes > 0 ? Math.round(((rsvps?.maybeCount || 0) / totalVotes) * 100) : 0;
  const noPercent =
    totalVotes > 0 ? Math.round(((rsvps?.noCount || 0) / totalVotes) * 100) : 0;

  const yesUsers = useMemo(
    () => rsvps?.userRsvps?.filter((u) => u.status === EventRsvpStatus.YES) || [],
    [rsvps]
  );
  const maybeUsers = useMemo(
    () => rsvps?.userRsvps?.filter((u) => u.status === EventRsvpStatus.MAYBE) || [],
    [rsvps]
  );
  const noUsers = useMemo(
    () => rsvps?.userRsvps?.filter((u) => u.status === EventRsvpStatus.NO) || [],
    [rsvps]
  );

  const pollOptions = [
    {
      status: EventRsvpStatus.YES,
      label: locale === 'en' ? 'Going' : 'Tham gia',
      icon: Check,
      count: rsvps?.yesCount || 0,
      percent: yesPercent,
      users: yesUsers,
      barColor: MOBILE_PALETTE.token_DCFCE7,
      activeBarColor: MOBILE_PALETTE.token_BBF7D0,
      activeBorder: MOBILE_PALETTE.primary,
      iconColor: MOBILE_PALETTE.primaryDark,
      textColor: MOBILE_PALETTE.primaryDark,
    },
    {
      status: EventRsvpStatus.MAYBE,
      label: locale === 'en' ? 'Maybe' : 'Có thể',
      icon: HelpCircle,
      count: rsvps?.maybeCount || 0,
      percent: maybePercent,
      users: maybeUsers,
      barColor: MOBILE_PALETTE.token_FEF9C3,
      activeBarColor: MOBILE_PALETTE.token_FDE047,
      activeBorder: MOBILE_PALETTE.token_CA8A04,
      iconColor: MOBILE_PALETTE.token_A16207,
      textColor: MOBILE_PALETTE.token_A16207,
    },
    {
      status: EventRsvpStatus.NO,
      label: locale === 'en' ? 'Decline' : 'Từ chối',
      icon: X,
      count: rsvps?.noCount || 0,
      percent: noPercent,
      users: noUsers,
      barColor: MOBILE_PALETTE.dangerBorder,
      activeBarColor: MOBILE_PALETTE.token_FECACA,
      activeBorder: MOBILE_PALETTE.dangerDark,
      iconColor: MOBILE_PALETTE.token_B91C1C,
      textColor: MOBILE_PALETTE.token_B91C1C,
    },
  ];

  // Nội dung thông báo hệ thống động theo hành động: Tạo, Sửa, Huỷ, Xoá, hoặc Bình chọn
  // Tất cả đều có "lịch hẹn [tên lịch hẹn]" theo yêu cầu
  const systemMessageText = useMemo(() => {
    const meLabel = locale === 'en' ? 'You' : 'Bạn';
    const isMe =
      (lastAction.actorUserId && lastAction.actorUserId === effectiveUserId) ||
      lastAction.actorName === meLabel ||
      (isSenderMe && lastAction.type === 'CREATED');
    const actor = isMe
      ? meLabel
      : (lastAction.actorName ||
          senderDisplayName ||
          data?.creatorName ||
          (locale === 'en' ? 'A member' : 'Một thành viên'));
    const name =
      eventTitle ||
      data?.eventTitle ||
      (data as any)?.title ||
      (locale === 'en' ? 'event' : 'sự kiện');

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
      let actionVerb = locale === 'en' ? 'going to' : 'tham gia';
      if (lastAction.rsvpStatus === EventRsvpStatus.MAYBE) {
        actionVerb = locale === 'en' ? 'maybe going to' : 'có thể tham gia';
      } else if (lastAction.rsvpStatus === EventRsvpStatus.NO) {
        actionVerb = locale === 'en' ? 'declining' : 'từ chối tham gia';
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
  }, [
    lastAction,
    isCancelled,
    effectiveUserId,
    isSenderMe,
    senderDisplayName,
    data?.creatorName,
    data?.action,
    (data as any)?.latestAction,
    eventTitle,
    data?.eventTitle,
    locale,
  ]);

  const [isExpandedLogs, setIsExpandedLogs] = useState(false);

  // Compute RSVP interaction logs for events
  const rsvpLogs = useMemo(() => {
    const list: Array<{
      id: string;
      text: string;
      userId?: string;
      actorName: string;
      status: EventRsvpStatus;
    }> = [];
    const name =
      eventTitle ||
      data?.eventTitle ||
      (data as any)?.title ||
      t.collab.calendarEventFallback ||
      (locale === 'en' ? 'event' : 'lịch hẹn');

    const userRsvps = (rsvps as any)?.userRsvps || [];
    userRsvps.forEach((u: any, idx: number) => {
      const isMe = u.userId === effectiveUserId || (isSenderMe && idx === 0);
      const actor = isMe
        ? (t.collab.meLabel || (locale === 'en' ? 'You' : 'Bạn'))
        : (u.displayName ||
            u.user?.profile?.displayName ||
            t.collab.memberDefault ||
            (locale === 'en' ? 'Member' : 'Thành viên'));
      let statusText = t.collab.eventRsvpYes || (locale === 'en' ? 'going' : 'tham gia');
      if (u.status === EventRsvpStatus.MAYBE) {
        statusText = t.collab.eventRsvpMaybe || (locale === 'en' ? 'maybe' : 'có thể tham gia');
      } else if (u.status === EventRsvpStatus.NO) {
        statusText = t.collab.eventRsvpNo || (locale === 'en' ? 'declined' : 'từ chối');
      }
      const text = isMe
        ? (
            t.collab.eventRsvpLogMe ||
            (locale === 'en'
              ? 'You responded {status} to "{title}"'
              : 'Bạn đã xác nhận {status} lịch hẹn "{title}"')
          )
            .replace('{status}', statusText)
            .replace('{title}', name)
        : (
            t.collab.eventRsvpLog ||
            (locale === 'en'
              ? '{actor} responded {status} to "{title}"'
              : '{actor} đã xác nhận {status} lịch hẹn "{title}"')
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
  }, [rsvps, eventTitle, data?.eventTitle, effectiveUserId, isSenderMe, t, locale]);

  const visibleRsvpLogs = rsvpLogs.filter((log) => {
    if (lastAction.type !== 'RSVP_UPDATED' || log.status !== lastAction.rsvpStatus) {
      return true;
    }

    if (lastAction.actorUserId) {
      return log.userId !== lastAction.actorUserId;
    }

    const defaultMeLabel = locale === 'en' ? 'You' : 'Bạn';
    const actorName = lastAction.actorName === defaultMeLabel
      ? t.collab.meLabel || defaultMeLabel
      : lastAction.actorName;
    return log.actorName !== actorName;
  });
  // Per-action activity log fetched from the event detail endpoint (issue #148),
  // with payload fallback for legacy messages. The newest RSVP is already
  // narrated by the system line below, so its duplicate is dropped.
  const serverActivityLogs = useMemo(() => {
    const entries = eventDetail?.activity ?? data?.activity;
    if (!entries) return null;
    let visible = entries;
    if (lastAction.type === 'RSVP_UPDATED') {
      const reversedIdx = [...entries]
        .reverse()
        .findIndex(
          (entry) =>
            entry.action === 'EVENT_RSVP' &&
            (entry.detail as any)?.status === lastAction.rsvpStatus &&
            (!lastAction.actorUserId || entry.actorUserId === lastAction.actorUserId),
        );
      if (reversedIdx !== -1) {
        const dropIdx = entries.length - 1 - reversedIdx;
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
  }, [eventDetail?.activity, data?.activity, data?.eventTitle, eventTitle, lastAction, effectiveUserId, t, locale]);

  const eventLogs = [
    ...(serverActivityLogs ?? visibleRsvpLogs),
    { id: 'latest-event-activity', text: systemMessageText },
  ];
  const displayedEventLogs = isExpandedLogs ? eventLogs : eventLogs.slice(-1);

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
              ? (t.common.collapse || (locale === 'en' ? 'Show less' : 'Thu gọn'))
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

        {/* Participants Avatars Stack */}
        {yesUsers.length > 0 && (
          <View style={styles.avatarStackRow}>
            {yesUsers.slice(0, 5).map((p, idx) => (
              <View
                key={p.userId || idx}
                style={[
                  styles.stackedAvatar,
                  {
                    borderColor: isDark ? (effectiveColors.elevated || MOBILE_PALETTE.textHeading) : MOBILE_PALETTE.white,
                    backgroundColor: `${effectiveColors.primary || MOBILE_PALETTE.primary}30`,
                  },
                ]}
              >
                {p.avatarUrl ? (
                  <Image source={{ uri: p.avatarUrl }} style={styles.stackedImg} />
                ) : (
                  <Text style={[styles.stackedFallbackText, { color: effectiveColors.primary || MOBILE_PALETTE.primary }]}>
                    {(p.displayName || 'U').charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
            ))}
            {yesUsers.length > 5 && (
              <Text style={[styles.moreCountText, { color: effectiveColors.subtle || MOBILE_PALETTE.textMuted }]}>
                +{yesUsers.length - 5}
              </Text>
            )}
          </View>
        )}

        {/* Quick 3 RSVP Options Buttons */}
        {!isCancelled && !isEnded && (
          <View style={styles.quickRsvpRow}>
            <TouchableOpacity
              activeOpacity={0.7}
              disabled={isLocked || isSubmitting}
              onPress={() => handleVoteOptionClick(EventRsvpStatus.YES)}
              style={[
                styles.quickRsvpBtn,
                {
                  backgroundColor: myRsvp === EventRsvpStatus.YES ? (effectiveColors.primary || MOBILE_PALETTE.primary) : (effectiveColors.wash || MOBILE_PALETTE.surfaceLight),
                  borderColor: myRsvp === EventRsvpStatus.YES ? (effectiveColors.primary || MOBILE_PALETTE.primary) : (effectiveColors.hairline || MOBILE_PALETTE.borderLight),
                },
              ]}
            >
              <Check size={11} color={myRsvp === EventRsvpStatus.YES ? (effectiveColors.onPrimary || MOBILE_PALETTE.white) : (effectiveColors.subtle || MOBILE_PALETTE.textMuted)} />
              <Text style={[styles.quickRsvpBtnText, { color: myRsvp === EventRsvpStatus.YES ? (effectiveColors.onPrimary || MOBILE_PALETTE.white) : (effectiveColors.text || MOBILE_PALETTE.textPrimary) }]}>
                {locale === 'en' ? 'Going' : 'Tham gia'} ({rsvps?.yesCount || 0})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              disabled={isLocked || isSubmitting}
              onPress={() => handleVoteOptionClick(EventRsvpStatus.MAYBE)}
              style={[
                styles.quickRsvpBtn,
                {
                  backgroundColor: myRsvp === EventRsvpStatus.MAYBE ? (effectiveColors.primary || MOBILE_PALETTE.primary) : (effectiveColors.wash || MOBILE_PALETTE.surfaceLight),
                  borderColor: myRsvp === EventRsvpStatus.MAYBE ? (effectiveColors.primary || MOBILE_PALETTE.primary) : (effectiveColors.hairline || MOBILE_PALETTE.borderLight),
                },
              ]}
            >
              <HelpCircle size={11} color={myRsvp === EventRsvpStatus.MAYBE ? (effectiveColors.onPrimary || MOBILE_PALETTE.white) : (effectiveColors.subtle || MOBILE_PALETTE.textMuted)} />
              <Text style={[styles.quickRsvpBtnText, { color: myRsvp === EventRsvpStatus.MAYBE ? (effectiveColors.onPrimary || MOBILE_PALETTE.white) : (effectiveColors.text || MOBILE_PALETTE.textPrimary) }]}>
                {locale === 'en' ? 'Maybe' : 'Có thể'} ({rsvps?.maybeCount || 0})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              disabled={isLocked || isSubmitting}
              onPress={() => handleVoteOptionClick(EventRsvpStatus.NO)}
              style={[
                styles.quickRsvpBtn,
                {
                  backgroundColor: myRsvp === EventRsvpStatus.NO ? MOBILE_PALETTE.dangerRose : (effectiveColors.wash || MOBILE_PALETTE.surfaceLight),
                  borderColor: myRsvp === EventRsvpStatus.NO ? MOBILE_PALETTE.dangerRose : (effectiveColors.hairline || MOBILE_PALETTE.borderLight),
                },
              ]}
            >
              <X size={11} color={myRsvp === EventRsvpStatus.NO ? MOBILE_PALETTE.white : MOBILE_PALETTE.dangerRose} />
              <Text style={[styles.quickRsvpBtnText, { color: myRsvp === EventRsvpStatus.NO ? MOBILE_PALETTE.white : (effectiveColors.text || MOBILE_PALETTE.textPrimary) }]}>
                {locale === 'en' ? 'Decline' : 'Từ chối'} ({rsvps?.noCount || 0})
              </Text>
            </TouchableOpacity>
          </View>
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
              {locale === 'en' ? 'Event cancelled' : 'Lịch hẹn đã bị hủy'}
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
              {locale === 'en' ? 'View event details' : 'Xem chi tiết lịch hẹn'}
            </Text>
            <ArrowRight size={14} color={MOBILE_PALETTE.white} />
          </TouchableOpacity>
        )}
      </MobileChatActivityCard>

      {/* 5. Scope Confirmation Modal for Recurring Events (unified via MobileActionChoiceModal) */}
      <MobileActionChoiceModal
        visible={showScopeModal}
        onClose={() => {
          setShowScopeModal(false);
          setPendingVoteStatus(null);
        }}
        title={locale === 'en' ? 'How would you like to apply this change?' : 'Bạn muốn áp dụng thay đổi như thế nào?'}
        confirmVariant="default"
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        defaultSelectedId="this"
        colors={colors}
        isDark={isDark}
        t={t}
        options={[
          {
            id: 'this',
            title: locale === 'en' ? 'This event only' : 'Chỉ lần này',
            description:
              locale === 'en'
                ? `Apply response only to this occurrence (${startDateStr}).`
                : `Chỉ áp dụng phản hồi cho riêng lần diễn ra này (${startDateStr}).`,
          },
          {
            id: 'future',
            title: locale === 'en' ? 'This and following events' : 'Lần này và các lần tiếp theo',
            description:
              locale === 'en'
                ? `Apply response from ${startDateStr} onward.`
                : `Áp dụng phản hồi từ ngày ${startDateStr} trở đi.`,
          },
          {
            id: 'all',
            title: locale === 'en' ? 'All events' : 'Tất cả các lần',
            description:
              locale === 'en'
                ? 'Apply to all occurrences in this recurring series.'
                : 'Áp dụng cho toàn bộ các lần trong chuỗi lặp lại.',
          },
        ]}
        onConfirm={(selectedId) => {
          handleApplyVoteScope(selectedId as 'this' | 'future' | 'all');
        }}
      />
    </View>
  );
};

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
  stackedAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    marginRight: -6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stackedImg: {
    width: '100%',
    height: '100%',
  },
  stackedFallbackText: {
    fontSize: 9,
    fontWeight: 'bold',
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
