import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image as RNImage,
  RefreshControl,
  Platform,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Text } from '../ui/UserTypography';
import { Avatar } from '../ui/Avatar';
import {
  LayoutGrid,
  Calendar,
  Clock,
  MapPin,
  Camera,
  Vote,
  Sparkles,
  HeartHandshake,
  FileSpreadsheet,
  Navigation,
  ChevronRight,
  Image as ImageIcon,
  Pin,
  Play,
  Check,
  HelpCircle,
  X,
  Heart,
  Plus,
  Bell,
  Repeat,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  formatDateKey,
  formatRecurrenceSummary,
  getAvatarInitials,
  hasPollEnded,
  isEventCancelledOnDate,
  isMomentVideoUrl,
  normalizeAvatarUrl,
  parseEventRecurrence,
  PROMINENT_QUICK_EMOJIS,
  resolveEventOccurrencesForDate,
} from '@circle/shared';
import {
  AnonymousPostEntity,
  CalendarEventEntity,
  CalendarEventType,
  CircleMeetingPointEntity,
  EventRsvpStatus,
  GroupPollEntity,
  LiveLocationEntity,
  MessageEntity,
  MomentEntity,
  PlanningSheetEntity,
} from '@circle/types';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { resolveMobileMediaUrl } from '../../services/api';
import { getMobileSocket } from '../../services/socket';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import {
  enqueueOfflineMutation,
  isNetworkOrOfflineError,
} from '../../services/offline-outbox';
import {
  getAnonymousPostsApi,
  getLiveLocationsApi,
  getMeetingPointApi,
  getPlanningSheetsApi,
  getPollsApi,
  getUpcomingCalendarEventsApi,
  reactAnonymousPostApi,
  respondCalendarEventRsvpApi,
  votePollApi,
} from '../../services/circle-tools.service';
import {
  useCircleMomentsQuery,
  usePinnedMessagesQuery,
} from '../../hooks/use-circle-queries';
import { getPipCornerStyle, parseMomentPhotos } from '../moment/MomentsView';
import { MomentVideoPlayer } from '../moment/MomentVideoPlayer';
import { PinnedMessagesModal } from '../chat/PinnedMessagesModal';
import { getMobileAnonymousTheme } from '../tools/MobileAnonymousView';
import { Emoji } from '../ui/Emoji';
import { FullEmojiPickerModal } from '../ui/FullEmojiPickerModal';
import { MobileReactionListModal } from '../ui/MobileReactionListModal';
import { MobileEventRsvpBar } from '../tools/MobileEventRsvpBar';
import { Button } from '../common/Button';
import { MobileEmptyState } from '../common/MobileEmptyState';
import { MobileLoadingIndicator } from '../common/MobileLoadingIndicator';
import { MobileNoticeBanner } from '../common/MobileNoticeBanner';
import { MOBILE_PALETTE } from '../../constants/theme';

import {
  MobileRsvpScopeModal,
  RsvpRecurrenceScope,
  isRecurringCalendarEvent,
  executeScopedEventRsvp,
} from '../tools/MobileRsvpScopeModal';

export type ToolKey =
  | 'album'
  | 'calendar'
  | 'planning'
  | 'location'
  | 'poll'
  | 'anonymous';

interface CircleActivityHubViewProps {
  circleId: string;
  circleName: string;
  defaultChannelId?: string | null;
  onOpenChat: () => void;
  onOpenTool: (tool: ToolKey, targetId?: string) => void;
  onOpenMoments: (momentId?: string) => void;
  onOpenEventContext?: (eventId: string, eventStart?: string) => void;
  onJumpToMessage?: (messageId: string) => void;
  topPadding: number;
  bottomPadding: number;
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatEventDetailRange(
  startStr: string,
  endStr: string | null | undefined,
  locale: string,
): string {
  const start = new Date(startStr);
  if (Number.isNaN(start.getTime())) return '';
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const timeFmt = new Intl.DateTimeFormat(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const fullDateFmt = new Intl.DateTimeFormat(intlLocale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const shortDateFmt = new Intl.DateTimeFormat(intlLocale, {
    day: '2-digit',
    month: '2-digit',
  });

  const startTimeText = timeFmt.format(start);
  const startDateText = `${start.getDate()}/${start.getMonth() + 1}/${start.getFullYear()}`;

  if (!endStr) {
    return `${startTimeText} · ${startDateText}`;
  }
  const end = new Date(endStr);
  if (Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
    return `${startTimeText} · ${startDateText}`;
  }

  const endTimeText = timeFmt.format(end);
  const endDateText = `${end.getDate()}/${end.getMonth() + 1}/${end.getFullYear()}`;
  const isSameDay = toLocalDateKey(start) === toLocalDateKey(end);
  if (isSameDay) {
    return `${startTimeText} - ${endTimeText} · ${startDateText}`;
  }

  return `${startTimeText} ${startDateText} - ${endTimeText} ${endDateText}`;
}

function formatShortRelativeTime(dateStr: string, locale: string, justNowLabel: string): string {
  const ts = Date.parse(dateStr);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return justNowLabel;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return locale === 'vi' ? `${diffMin}p` : `${diffMin}m`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return locale === 'vi' ? `${diffHour}g` : `${diffHour}h`;
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(ts));
}

function buildLiveLocationsPreviewHtml(
  locations: LiveLocationEntity[],
  meetingPoint: CircleMeetingPointEntity | null,
  isDark: boolean,
  primaryHex: string,
  onPrimaryHex: string,
  surfaceHex: string,
  coralHex: string,
): string {
  const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';
  const mapboxStyle = isDark ? 'dark-v11' : 'streets-v12';
  const tileUrl = MAPBOX_TOKEN
    ? `https://api.mapbox.com/styles/v1/mapbox/${mapboxStyle}/tiles/512/{z}/{x}/{y}@2x?access_token=${MAPBOX_TOKEN}`
    : isDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

  const markers = locations.map((loc) => {
    const rawName =
      loc.member?.user?.profile?.displayName ||
      loc.member?.nickname ||
      loc.member?.user?.email?.split('@')[0] ||
      '';
    const rawAvatar = normalizeAvatarUrl(loc.member?.user?.profile?.avatarUrl);
    const avatarUrl = rawAvatar ? resolveMobileMediaUrl(rawAvatar) : '';
    return {
      lat: Number(loc.latitude),
      lng: Number(loc.longitude),
      initials: getAvatarInitials(rawName),
      avatarUrl,
    };
  });

  const meetingJson = meetingPoint
    ? JSON.stringify({
        lat: Number(meetingPoint.latitude),
        lng: Number(meetingPoint.longitude),
      })
    : 'null';

  const markersJson = JSON.stringify(markers);
  const bgHex = surfaceHex;

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${bgHex}; overflow: hidden; }
    .leaflet-control-attribution, .leaflet-control-zoom { display: none !important; }
    .pin {
      width: 34px; height: 34px; border-radius: 17px;
      border: 2px solid ${surfaceHex};
      background: ${primaryHex};
      box-shadow: 0 2px 8px rgba(0,0,0,0.28);
      display: flex; align-items: center; justify-content: center;
      overflow: hidden; font-family: -apple-system, sans-serif;
      font-size: 12px; font-weight: 700; color: ${onPrimaryHex};
    }
    .pin img { width: 100%; height: 100%; object-fit: cover; }
    .mp-pin {
      width: 26px; height: 26px; border-radius: 13px;
      background: ${coralHex}; border: 2px solid ${MOBILE_PALETTE.white};
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      display: flex; align-items: center; justify-content: center;
      color: ${MOBILE_PALETTE.white}; font-size: 12px; font-weight: 800;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var markers = ${markersJson};
    var meeting = ${meetingJson};
    var map = L.map('map', {
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      touchZoom: false,
      boxZoom: false,
      keyboard: false
    });
    L.tileLayer('${tileUrl}', {
      maxZoom: ${MAPBOX_TOKEN ? 22 : 19},
      tileSize: ${MAPBOX_TOKEN ? 512 : 256},
      zoomOffset: ${MAPBOX_TOKEN ? -1 : 0}
    }).addTo(map);
    var latlngs = [];
    markers.forEach(function(m) {
      if (isNaN(m.lat) || isNaN(m.lng)) return;
      latlngs.push([m.lat, m.lng]);
      var safeInitials = (m.initials || '?').replace(/"/g, '&quot;');
      var inner = m.avatarUrl
        ? '<img src="' + m.avatarUrl.replace(/"/g, '&quot;') + '" data-initials="' + safeInitials + '" onerror="this.parentNode.textContent=this.dataset.initials" />'
        : safeInitials;
      var icon = L.divIcon({
        className: '',
        html: '<div class="pin">' + inner + '</div>',
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });
      L.marker([m.lat, m.lng], { icon: icon }).addTo(map);
    });
    if (meeting && !isNaN(meeting.lat) && !isNaN(meeting.lng)) {
      latlngs.push([meeting.lat, meeting.lng]);
      var mpIcon = L.divIcon({
        className: '',
        html: '<div class="mp-pin">★</div>',
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      });
      L.marker([meeting.lat, meeting.lng], { icon: mpIcon }).addTo(map);
    }
    if (latlngs.length === 1) {
      map.setView(latlngs[0], 15);
    } else if (latlngs.length > 1) {
      map.fitBounds(L.latLngBounds(latlngs), { padding: [32, 32], maxZoom: 15 });
    } else {
      map.setView([10.7769, 106.7009], 13);
    }
  </script>
</body>
</html>`;
}

const EMPTY_EVENTS: CalendarEventEntity[] = [];

export const CircleActivityHubView: React.FC<CircleActivityHubViewProps> = ({
  circleId,
  defaultChannelId,
  onOpenChat,
  onOpenTool,
  onOpenMoments,
  onOpenEventContext,
  onJumpToMessage,
  topPadding,
  bottomPadding,
}) => {
  const colors = useThemeStore((s) => s.colors);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => setIsScreenFocused(false);
    }, []),
  );
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { width: screenWidth } = useWindowDimensions();
  const isWideLayout = screenWidth >= 900;

  // Shared React Query caches — J3: only enable 30s fallback polling when Hub screen is actively focused
  const {
    data: moments = [],
    isLoading: isLoadingMoments,
    refetch: refetchMoments,
  } = useCircleMomentsQuery(circleId, isScreenFocused);

  const {
    data: pinnedMessages = [],
    refetch: refetchPinned,
  } = usePinnedMessagesQuery(defaultChannelId || null);

  // Dashboard sections live in React Query caches (one key per section), so the
  // hub shares cache state instead of keeping parallel local copies, and realtime
  // events invalidate only the section they affect.
  const queryClient = useQueryClient();
  const hubKey = (section: string) => ['circle-hub', circleId, section] as const;

  const {
    data: upcomingEvents = EMPTY_EVENTS,
    isLoading: isLoadingEvents,
    isError: hasEventsError,
    refetch: refetchEvents,
  } = useQuery({
    queryKey: hubKey('events'),
    enabled: !!circleId,
    queryFn: async () => {
      const res = await getUpcomingCalendarEventsApi(circleId);
      const now = new Date();
      const nowMs = now.getTime();
      const sevenDayEndMs = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 6,
        23,
        59,
        59,
        999,
      ).getTime();

      const expanded: CalendarEventEntity[] = [];
      const seenKeys = new Set<string>();

      for (const rawEv of Array.isArray(res) ? res : []) {
        if (rawEv.isCancelled) continue;
        const { recurrenceConfig } = parseEventRecurrence(rawEv.description);
        const isRecurring = Boolean(
          (recurrenceConfig && recurrenceConfig.frequency !== 'none') ||
          (recurrenceConfig?.stages && recurrenceConfig.stages.length > 0),
        );

        if (!isRecurring) {
          const startMs = Date.parse(rawEv.startTime);
          const endMs = rawEv.endTime ? Date.parse(rawEv.endTime) : startMs;
          if (!Number.isNaN(startMs) && endMs >= nowMs && startMs <= sevenDayEndMs) {
            expanded.push(rawEv);
          }
          continue;
        }

        for (let offset = 0; offset < 7; offset++) {
          const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
          const occs = resolveEventOccurrencesForDate(rawEv, day, recurrenceConfig);
          for (const occ of occs) {
            if (occ.isCancelled || isEventCancelledOnDate(rawEv, day, recurrenceConfig)) continue;
            const startMs = Date.parse(occ.startTime);
            const endMs = occ.endTime ? Date.parse(occ.endTime) : startMs;
            if (Number.isNaN(startMs) || endMs < nowMs || startMs > sevenDayEndMs) continue;
            const dedupeKey = `${occ.id}-${toLocalDateKey(new Date(startMs))}`;
            if (seenKeys.has(dedupeKey)) continue;
            seenKeys.add(dedupeKey);
            expanded.push({
              ...occ,
              id: rawEv.id,
              occurrenceInstanceId: dedupeKey,
            } as CalendarEventEntity);
          }
        }
      }

      return expanded.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
    },
  });

  const {
    data: openPolls = [],
    isLoading: isLoadingPolls,
    refetch: refetchPolls,
  } = useQuery({
    queryKey: hubKey('polls'),
    enabled: !!circleId,
    queryFn: async () => {
      const res = await getPollsApi(circleId);
      return (Array.isArray(res) ? res : []).filter(
        (poll) => !poll.isClosed && !hasPollEnded(poll),
      );
    },
  });

  const {
    data: activeLocations = [],
    isLoading: isLoadingLocations,
    refetch: refetchLocations,
  } = useQuery({
    queryKey: hubKey('locations'),
    enabled: !!circleId,
    queryFn: async () => {
      const res = await getLiveLocationsApi(circleId);
      // Backend already returns active, non-expired locations (same as MobileLocationView)
      return (Array.isArray(res) ? res : []).filter(
        (loc) =>
          loc &&
          loc.isActive !== false &&
          Number.isFinite(Number(loc.latitude)) &&
          Number.isFinite(Number(loc.longitude)),
      );
    },
  });

  const {
    data: meetingPoint = null,
    isLoading: isLoadingMeetingPoint,
    refetch: refetchMeetingPoint,
  } = useQuery({
    queryKey: hubKey('meeting-point'),
    enabled: !!circleId,
    queryFn: async () => (await getMeetingPointApi(circleId)) ?? null,
  });

  const {
    data: todayPlanningSheets = [],
    isLoading: isLoadingPlanning,
    refetch: refetchPlanning,
  } = useQuery({
    queryKey: hubKey('planning-sheets'),
    enabled: !!circleId,
    queryFn: async () => {
      const res = await getPlanningSheetsApi(circleId);
      const todayKey = toLocalDateKey(new Date());
      return (Array.isArray(res) ? res : []).filter((sheet) => {
        const createdKey = toLocalDateKey(new Date(sheet.createdAt));
        const updatedKey = toLocalDateKey(new Date(sheet.updatedAt));
        return createdKey === todayKey || updatedKey === todayKey;
      });
    },
  });

  const {
    data: anonymousPosts = [],
    isLoading: isLoadingAnonymous,
    refetch: refetchAnonymous,
  } = useQuery({
    queryKey: hubKey('anonymous-posts'),
    enabled: !!circleId,
    queryFn: async () => {
      const res = await getAnonymousPostsApi(circleId);
      return (Array.isArray(res) ? [...res] : [])
        .sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt))
        .slice(0, 3);
    },
  });

  const isLoadingDashboard =
    isLoadingEvents ||
    isLoadingPolls ||
    isLoadingLocations ||
    isLoadingMeetingPoint ||
    isLoadingPlanning ||
    isLoadingAnonymous;
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPinnedModalOpen, setIsPinnedModalOpen] = useState(false);

  // Inline RSVP, Poll voting & Anonymous reactions state
  const [rsvpMap, setRsvpMap] = useState<Record<string, EventRsvpStatus | null>>({});
  const [rsvpingEventId, setRsvpingEventId] = useState<string | null>(null);
  const [pendingRsvp, setPendingRsvp] = useState<{
    event: CalendarEventEntity;
    status: EventRsvpStatus;
  } | null>(null);
  const [votingPollId, setVotingPollId] = useState<string | null>(null);
  const [draftVotesByPoll, setDraftVotesByPoll] = useState<Record<string, string[] | null>>({});
  const [activeQuickReactionPostId, setActiveQuickReactionPostId] = useState<string | null>(null);
  const [fullEmojiPostId, setFullEmojiPostId] = useState<string | null>(null);
  const [reactorsPostId, setReactorsPostId] = useState<string | null>(null);

  // Seed the viewer's RSVP state from the events cache whenever it refreshes
  useEffect(() => {
    if (!currentUserId) return;
    const initialRsvp: Record<string, EventRsvpStatus | null> = {};
    upcomingEvents.forEach((ev) => {
      const mine = ev.rsvps?.find(
        (r: any) =>
          r.userId === currentUserId ||
          r.user?.id === currentUserId ||
          r.member?.userId === currentUserId ||
          r.creator?.userId === currentUserId,
      );
      initialRsvp[ev.id] = (mine?.status as EventRsvpStatus) ?? null;
    });
    setRsvpMap((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(initialRsvp);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((k) => prev[k] === initialRsvp[k])
      ) {
        return prev;
      }
      return initialRsvp;
    });
  }, [upcomingEvents, currentUserId]);

  // Realtime Socket.IO sync: each event invalidates only its own dashboard section
  useEffect(() => {
    if (!circleId) return;
    let isMounted = true;
    let detach: (() => void) | undefined;

    const invalidateFor = (eventName: string) => {
      if (eventName.startsWith('circle:poll-')) {
        void queryClient.invalidateQueries({ queryKey: hubKey('polls') });
      } else if (eventName.startsWith('circle:calendar-event-')) {
        void queryClient.invalidateQueries({ queryKey: hubKey('events') });
      } else if (
        eventName.startsWith('circle:location-') ||
        eventName === 'circle:meeting-point-updated'
      ) {
        void queryClient.invalidateQueries({ queryKey: hubKey('locations') });
        void queryClient.invalidateQueries({ queryKey: hubKey('meeting-point') });
      } else if (eventName === 'circle:anonymous-post-reaction-updated') {
        void queryClient.invalidateQueries({ queryKey: hubKey('anonymous-posts') });
      }
    };

    void getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;
      const events = [
        'circle:poll-voted',
        'circle:poll-closed',
        'circle:poll-deleted',
        'circle:calendar-event-updated',
        'circle:calendar-event-rsvp-updated',
        'circle:location-updated',
        'circle:location-stopped',
        'circle:meeting-point-updated',
        'circle:anonymous-post-reaction-updated',
      ];
      const handlers = new Map<string, (payload?: { circleId?: string }) => void>();
      events.forEach((ev) => {
        const handler = (payload?: { circleId?: string }) => {
          if (!isMounted) return;
          if (payload?.circleId && payload.circleId !== circleId) return;
          invalidateFor(ev);
        };
        handlers.set(ev, handler);
        socket.on(ev, handler);
      });
      detach = () => {
        handlers.forEach((handler, ev) => socket.off(ev, handler));
      };
    });

    return () => {
      isMounted = false;
      detach?.();
    };
  }, [circleId, queryClient]);

  const handleRefresh = useCallback(async () => {
    void Haptics.selectionAsync();
    setIsRefreshing(true);
    try {
      await Promise.allSettled([
        refetchEvents(),
        refetchPolls(),
        refetchLocations(),
        refetchMeetingPoint(),
        refetchPlanning(),
        refetchAnonymous(),
        refetchMoments(),
        refetchPinned(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [
    refetchEvents,
    refetchPolls,
    refetchLocations,
    refetchMeetingPoint,
    refetchPlanning,
    refetchAnonymous,
    refetchMoments,
    refetchPinned,
  ]);

  const executeInlineRsvp = async (
    eventId: string,
    status: EventRsvpStatus,
    scope?: RsvpRecurrenceScope,
    targetEvent?: CalendarEventEntity,
  ) => {
    if (rsvpingEventId) return;
    const prev = rsvpMap[eventId] ?? null;
    const occDate = targetEvent?.startTime
      ? formatDateKey(new Date(targetEvent.startTime))
      : undefined;
    setRsvpMap((curr) => ({ ...curr, [eventId]: status }));
    setRsvpingEventId(eventId);
    try {
      if (scope && targetEvent) {
        await executeScopedEventRsvp({
          circleId,
          event: targetEvent,
          status,
          scope,
          occDate: new Date(targetEvent.startTime),
        });
      } else {
        await respondCalendarEventRsvpApi(
          circleId,
          eventId,
          occDate ? { status, occurrenceDate: occDate } : { status },
        );
      }
      if (currentUserId) {
        queryClient.setQueryData<CalendarEventEntity[]>(hubKey('events'), (curr) =>
          (curr ?? []).map((ev) => {
            if (ev.id !== eventId) return ev;
            const filtered = (ev.rsvps ?? []).filter(
              (r: any) =>
                r.userId !== currentUserId &&
                r.user?.id !== currentUserId &&
                r.member?.userId !== currentUserId,
            );
            filtered.push({
              id: `rsvp-${Date.now()}`,
              eventId,
              userId: currentUserId,
              status,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } as any);
            return { ...ev, rsvps: filtered };
          }),
        );
      }
      void queryClient.invalidateQueries({ queryKey: hubKey('events') });
      void queryClient.invalidateQueries({ queryKey: ['mobile-home-summary'] });
    } catch (err) {
      if (isNetworkOrOfflineError(err) && !scope) {
        void enqueueOfflineMutation({
          kind: 'event_rsvp',
          circleId,
          eventId,
          payload: occDate ? { status, occurrenceDate: occDate } : { status },
        }).catch(() => {});
      } else {
        setRsvpMap((curr) => ({ ...curr, [eventId]: prev }));
      }
    } finally {
      setRsvpingEventId(null);
    }
  };

  // Inline RSVP handler (realtime optimistic update, no pull-to-refresh flash)
  const handleInlineRsvp = async (eventId: string, status: EventRsvpStatus) => {
    if (rsvpingEventId) return;
    void Haptics.selectionAsync();
    const targetEvent = upcomingEvents.find((ev) => ev.id === eventId);
    if (targetEvent && isRecurringCalendarEvent(targetEvent.description)) {
      setPendingRsvp({ event: targetEvent, status });
      return;
    }
    await executeInlineRsvp(eventId, status, undefined, targetEvent);
  };

  const handleSelectRsvpScope = async (scope: RsvpRecurrenceScope) => {
    const pending = pendingRsvp;
    setPendingRsvp(null);
    if (!pending) return;
    await executeInlineRsvp(pending.event.id, pending.status, scope, pending.event);
  };

  // Inline Poll vote submit handler (staged ballot like Chat poll card)
  const handleSubmitPollVote = async (pollId: string, optionIds: string[]) => {
    if (votingPollId || optionIds.length === 0) return;
    void Haptics.selectionAsync();
    setVotingPollId(pollId);
    try {
      const updated = await votePollApi(circleId, pollId, { optionIds });
      if (updated) {
        queryClient.setQueryData<GroupPollEntity[]>(hubKey('polls'), (prev) =>
          (prev ?? []).map((p) => (p.id === pollId ? updated : p)),
        );
      }
      setDraftVotesByPoll((prev) => ({ ...prev, [pollId]: null }));
      void queryClient.invalidateQueries({ queryKey: ['mobile-home-summary'] });
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        void enqueueOfflineMutation({
          kind: 'poll_vote',
          circleId,
          pollId,
          payload: { optionId: optionIds[0], optionIds },
        }).catch(() => {});
        setDraftVotesByPoll((prev) => ({ ...prev, [pollId]: null }));
      } else {
        void queryClient.invalidateQueries({ queryKey: hubKey('polls') });
      }
    } finally {
      setVotingPollId(null);
    }
  };

  // Inline Anonymous reaction handler (matches MobileAnonymousView)
  const handleToggleAnonReaction = async (postId: string, emoji: string) => {
    void Haptics.selectionAsync();
    setActiveQuickReactionPostId(null);
    try {
      const { myReactions, reactors } = await reactAnonymousPostApi(circleId, postId, emoji);
      queryClient.setQueryData<AnonymousPostEntity[]>(hubKey('anonymous-posts'), (prev) =>
        (prev ?? []).map((post) =>
          post.id === postId
            ? {
                ...post,
                reactions: myReactions,
                reactors,
              }
            : post,
        ),
      );
    } catch {
      void queryClient.invalidateQueries({ queryKey: hubKey('anonymous-posts') });
    }
  };

  // 4 newest moments sorted newest first
  const recentMoments = useMemo(() => {
    return [...moments]
      .sort((a: MomentEntity, b: MomentEntity) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 4);
  }, [moments]);

  // Upcoming events within the next 7 days (tagged Ongoing, Today, or Upcoming)
  const featuredEvents = useMemo(() => {
    const nowMs = Date.now();
    const todayKey = toLocalDateKey(new Date());
    return upcomingEvents.map((event) => {
      const startMs = Date.parse(event.startTime);
      const endMs = event.endTime ? Date.parse(event.endTime) : startMs;
      const isOngoing = !Number.isNaN(startMs) && startMs <= nowMs && endMs >= nowMs;
      const isToday = !isOngoing && toLocalDateKey(new Date(event.startTime)) === todayKey;
      return { event, isOngoing, isToday };
    });
  }, [upcomingEvents]);

  // Ongoing count
  const hasLiveLocationCard = activeLocations.length > 0 || Boolean(meetingPoint);
  const ongoingCount =
    openPolls.length + (hasLiveLocationCard ? 1 : 0) + todayPlanningSheets.length;

  // Live map HTML for active locations & meeting point
  const liveMapHtml = useMemo(() => {
    if (!hasLiveLocationCard) return '';
    return buildLiveLocationsPreviewHtml(
      activeLocations,
      meetingPoint,
      isDark,
      colors.primary,
      colors.onPrimary,
      colors.surface,
      colors.coral,
    );
  }, [hasLiveLocationCard, activeLocations, meetingPoint, isDark, colors.primary, colors.onPrimary, colors.surface, colors.coral]);

  const activeReactorsPost = useMemo(
    () => anonymousPosts.find((p) => p.id === reactorsPostId) ?? null,
    [anonymousPosts, reactorsPostId],
  );

  // Up to 2 pinned items
  const topPinnedMessages = useMemo(
    () => (Array.isArray(pinnedMessages) ? pinnedMessages.slice(0, 2) : []),
    [pinnedMessages],
  );

  // Utilities grid items (unboxed bare colored icons + 2-line labels)
  const utilityItems = useMemo(
    () => [
      { key: 'calendar' as ToolKey, label: t.composer.eventTitle, Icon: Calendar, color: colors.info },
      { key: 'planning' as ToolKey, label: t.nav.planningSheet, Icon: FileSpreadsheet, color: colors.primary },
      { key: 'poll' as ToolKey, label: t.nav.groupPoll, Icon: Vote, color: colors.warning },
      { key: 'location' as ToolKey, label: t.nav.liveLocation, Icon: Navigation, color: colors.coral },
      { key: 'album' as ToolKey, label: t.nav.photoAlbum, Icon: ImageIcon, color: colors.peach },
      { key: 'anonymous' as ToolKey, label: t.nav.reflectionMailbox, Icon: HeartHandshake, color: colors.sage },
    ],
    [t, colors],
  );

  const handlePinnedTap = (messageId: string) => {
    void Haptics.selectionAsync();
    if (onJumpToMessage) {
      onJumpToMessage(messageId);
    } else {
      onOpenChat();
    }
  };

  // --- SECTION RENDERERS ---

  // Section 1: Pinned content (ABOVE Utilities, unboxed — no gray container box)
  const pinnedSection =
    topPinnedMessages.length > 0 ? (
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWithIcon}>
            <Pin size={15} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t.hub.pinnedSectionTitle}
            </Text>
          </View>
          <Button
            title={t.moments.viewAll}
            variant="ghost"
            size="sm"
            textStyle={{ color: colors.subtle, fontSize: 12 }}
            trailingIcon={<ChevronRight size={14} color={colors.subtle} />}
            onPress={() => {
              void Haptics.selectionAsync();
              setIsPinnedModalOpen(true);
            }}
          />
        </View>

        <View style={styles.pinnedUnboxedList}>
          {topPinnedMessages.map((msg: MessageEntity, idx: number) => {
            const previewText = msg.content?.trim()
              ? msg.content.startsWith('[')
                ? t.chat.sharedContentPreview
                : msg.content
              : t.chat.fileSelectedPrefix;

            return (
              <TouchableOpacity
                key={msg.id}
                activeOpacity={0.72}
                onPress={() => handlePinnedTap(msg.id)}
                accessibilityRole="button"
                style={[
                  styles.pinnedUnboxedRow,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: colors.hairline,
                  },
                ]}
              >
                <View style={[styles.pinnedAccentBar, { backgroundColor: colors.primary }]} />
                <View style={styles.pinnedRowBody}>
                  <Text
                    style={[styles.pinnedPreview, { color: colors.text }]}
                    numberOfLines={2}
                  >
                    {previewText}
                  </Text>
                </View>
                <ChevronRight size={15} color={colors.subtle} style={{ opacity: 0.6 }} />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    ) : null;

  // Section 2: Utilities (unboxed colored icons + 2-line labels)
  const utilitiesSection = (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionTitleWithIcon}>
          <LayoutGrid size={15} color={colors.text} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t.nav.groupTools}
          </Text>
        </View>
      </View>

      <View style={styles.utilitiesGrid}>
        {utilityItems.map(({ key, label, Icon, color }) => (
          <TouchableOpacity
            key={key}
            activeOpacity={0.7}
            onPress={() => {
              void Haptics.selectionAsync();
              onOpenTool(key);
            }}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={styles.utilityGridCell}
          >
            <Icon size={24} color={color} strokeWidth={2} />
            <Text
              numberOfLines={2}
              ellipsizeMode="tail"
              style={[styles.utilityGridLabel, { color: colors.text }]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  // Section 3: Recent Moments (4 newest, with Dual-cam PiP overlay & Video support)
  const momentsSection = (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionTitleWithIcon}>
          <Camera size={15} color={colors.text} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t.hub.recentMomentsTitle}
          </Text>
        </View>
        <Button
          title={t.moments.viewAll}
          variant="ghost"
          size="sm"
          textStyle={{ color: colors.subtle, fontSize: 12 }}
          trailingIcon={<ChevronRight size={14} color={colors.subtle} />}
          onPress={() => {
            void Haptics.selectionAsync();
            onOpenMoments();
          }}
        />
      </View>

      {isLoadingMoments ? (
        <MobileLoadingIndicator
          label={t.common.loading}
          style={[
            styles.compactCard,
            { backgroundColor: colors.surface, borderColor: colors.hairline },
          ]}
        />
      ) : recentMoments.length === 0 ? (
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => {
            void Haptics.selectionAsync();
            onOpenMoments();
          }}
          accessibilityRole="button"
          accessibilityLabel={t.moments.emptyCircleTitle}
          style={[
            styles.emptyMomentRow,
            { minHeight: 48 },
          ]}
        >
          <MobileEmptyState
            icon={<Camera size={18} color={colors.subtle} />}
            title={t.moments.emptyCircleTitle}
            style={[
              styles.compactCard,
              styles.emptyMomentRow,
              { backgroundColor: colors.surface, borderColor: colors.hairline },
            ]}
          >
            <ChevronRight size={15} color={colors.subtle} />
          </MobileEmptyState>
        </TouchableOpacity>
      ) : (
        <View style={styles.momentsStripRow}>
          {recentMoments.map((moment: MomentEntity) => {
            const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(moment.photoUrl);
            const isVideo = moment.mediaType === 'VIDEO' || isMomentVideoUrl(mainUrl);
            return (
              <TouchableOpacity
                key={moment.id}
                activeOpacity={0.85}
                onPress={() => {
                  void Haptics.selectionAsync();
                  onOpenMoments(moment.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={moment.caption || t.moments.title}
                style={[
                  styles.momentThumbTile,
                  recentMoments.length === 1 && styles.momentThumbSingle,
                  { backgroundColor: colors.wash, borderColor: colors.hairline },
                ]}
              >
                {mainUrl ? (
                  isVideo ? (
                    <>
                      <MomentVideoPlayer
                        uri={mainUrl}
                        style={StyleSheet.absoluteFill}
                        surfaceType="textureView"
                        firstFrameOnly
                      />
                      <View style={styles.videoBadge}>
                        <Play size={11} color={MOBILE_PALETTE.white} fill={MOBILE_PALETTE.white} />
                      </View>
                    </>
                  ) : (
                    <>
                      <RNImage
                        source={{ uri: mainUrl }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                      />
                      {pipUrl ? (
                        <View
                          style={[
                            styles.momentPipOverlay,
                            getPipCornerStyle(cornerIndex, 4),
                            { borderColor: colors.primary },
                          ]}
                        >
                          <RNImage
                            source={{ uri: pipUrl }}
                            style={StyleSheet.absoluteFill}
                            resizeMode="cover"
                          />
                        </View>
                      ) : null}
                    </>
                  )
                ) : (
                  <View style={styles.momentFallbackBox}>
                    <ImageIcon size={20} color={colors.subtle} />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );

  // Section 4: Events (1 Today + 1 Upcoming with inline RSVP buttons)
  const upcomingEventsSection = (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionTitleWithIcon}>
          <Calendar size={15} color={colors.text} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t.home.upcomingSectionTitle}
          </Text>
        </View>
        <Button
          title={t.moments.viewAll}
          variant="ghost"
          size="sm"
          textStyle={{ color: colors.subtle, fontSize: 12 }}
          trailingIcon={<ChevronRight size={14} color={colors.subtle} />}
          onPress={() => {
            void Haptics.selectionAsync();
            onOpenTool('calendar');
          }}
        />
      </View>

      {hasEventsError ? (
        <MobileNoticeBanner
          variant="error"
          message={t.collab.loadEventsError}
          actionLabel={t.common.retry}
          onAction={() => void refetchEvents()}
          style={[
            styles.compactCard,
            { backgroundColor: colors.surface, borderColor: colors.hairline },
          ]}
        />
      ) : isLoadingDashboard && featuredEvents.length === 0 ? (
        <MobileLoadingIndicator
          label={t.common.loading}
          style={[
            styles.compactCard,
            { backgroundColor: colors.surface, borderColor: colors.hairline },
          ]}
        />
      ) : featuredEvents.length === 0 ? (
        <MobileEmptyState
          title={t.hub.noUpcomingEvent}
          style={[
            styles.compactCard,
            { backgroundColor: colors.surface, borderColor: colors.hairline },
          ]}
        />
      ) : (
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.eventCardsRail}
        >
          {featuredEvents.map(({ event, isOngoing, isToday }) => {
            const myStatus = rsvpMap[event.id] ?? null;
            const isBusy = rsvpingEventId === event.id;
            const cardWidth =
              featuredEvents.length === 1
                ? Math.max(screenWidth - 32, 260)
                : Math.min(screenWidth - 52, 300);
            return (
              <View
                key={(event as any).occurrenceInstanceId || event.id}
                style={[
                  styles.eventCard,
                  {
                    width: cardWidth,
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    if (onOpenEventContext) {
                      onOpenEventContext(event.id, event.startTime);
                    } else {
                      onOpenTool('calendar', event.id);
                    }
                  }}
                  style={styles.eventCardTop}
                >
                  <View style={styles.eventBadgeRow}>
                    <View
                      style={[
                        styles.eventTagPill,
                        {
                          backgroundColor: isToday ? `${colors.primary}18` : colors.wash,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.eventTagText,
                          { color: isOngoing || isToday ? colors.primary : colors.subtle },
                        ]}
                      >
                        {isOngoing
                          ? t.collab.eventStatusOngoing
                          : isToday
                          ? t.collab.today
                          : t.home.upcomingSectionTitle}
                      </Text>
                    </View>
                    <ChevronRight size={15} color={colors.subtle} style={{ opacity: 0.6 }} />
                  </View>

                  {/* 1. Event Title */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {((event as any).eventType || CalendarEventType.EVENT) === CalendarEventType.REMINDER ? (
                      <Bell size={14} color={colors.primary} />
                    ) : ((event as any).eventType || CalendarEventType.EVENT) === CalendarEventType.ANNIVERSARY ? (
                      <Sparkles size={14} color={colors.primary} />
                    ) : (
                      <Calendar size={14} color={colors.primary} />
                    )}
                    <Text
                      style={[styles.eventCardTitle, { color: colors.text, flex: 1 }]}
                      numberOfLines={1}
                    >
                      {event.eventTitle || (event as any).title}
                    </Text>
                  </View>

                  {/* 2. Address / Location */}
                  {event.location ? (
                    <View style={styles.metaInlineRow}>
                      <MapPin size={12} color={colors.subtle} />
                      <Text
                        style={[styles.metaInlineText, { color: colors.subtle }]}
                        numberOfLines={1}
                      >
                        {event.location}
                      </Text>
                    </View>
                  ) : null}

                  {/* 3. Full Date & Time Range (matches Event Detail) */}
                  <View style={styles.metaInlineRow}>
                    <Clock size={12} color={colors.primary} />
                    <Text
                      style={[styles.metaInlineText, { color: colors.subtle }]}
                      numberOfLines={1}
                    >
                      {formatEventDetailRange(event.startTime, event.endTime, locale)}
                    </Text>
                  </View>

                  {/* 4. Recurrence summary if recurring */}
                  {(() => {
                    const { recurrenceConfig } = parseEventRecurrence(event.description);
                    if (!recurrenceConfig || recurrenceConfig.frequency === 'none') return null;
                    return (
                      <View style={styles.metaInlineRow}>
                        <Repeat size={12} color={colors.subtle} />
                        <Text
                          style={[styles.metaInlineText, { color: colors.subtle }]}
                          numberOfLines={1}
                        >
                          {formatRecurrenceSummary(recurrenceConfig)}
                        </Text>
                      </View>
                    );
                  })()}
                </TouchableOpacity>

                {/* Inline RSVP Voting Row (Chỉ cho Sự kiện) */}
                {((event as any).eventType || CalendarEventType.EVENT) === CalendarEventType.EVENT && (
                  <MobileEventRsvpBar
                    selectedStatus={myStatus}
                    disabled={isBusy}
                    onSelect={(status) => void handleInlineRsvp(event.id, status)}
                    labels={{
                      yes: t.collab.rsvpGoing,
                      maybe: t.collab.rsvpMaybe,
                      no: t.collab.rsvpDeclined,
                    }}
                    showTopDivider
                    containerStyle={styles.eventCardRsvpBar}
                  />
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );

  // Section 5: Ongoing Activities (Interactive Poll cards, Live Map Preview, Today's Planning Sheets)
  const ongoingSection =
    ongoingCount > 0 ? (
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWithIcon}>
            <Vote size={15} color={colors.text} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t.hub.ongoingSectionTitle}
            </Text>
            <View style={[styles.countPill, { backgroundColor: colors.wash }]}>
              <Text style={[styles.countPillText, { color: colors.text }]}>{ongoingCount}</Text>
            </View>
          </View>
        </View>

        <View style={styles.ongoingCardsStack}>
          {/* A. Interactive Poll Cards */}
          {openPolls.map((poll) => {
            const totalVotes = poll.totalVotes || 0;
            const isVotingThis = votingPollId === poll.id;
            const pollOptions = poll.options ?? [];
            const myVotes: string[] = Array.isArray((poll as any).userVotedOptionIds)
              ? (poll as any).userVotedOptionIds
              : poll.userVotedOptionId
                ? [poll.userVotedOptionId]
                : pollOptions
                    .filter(
                      (opt: any) =>
                        opt.hasVoted ||
                        (Array.isArray(opt.votes) &&
                          opt.votes.some(
                            (v: any) =>
                              v.member?.userId === currentUserId ||
                              v.userId === currentUserId,
                          )),
                    )
                    .map((opt: any) => opt.id);
            const draftVotes = draftVotesByPoll[poll.id] ?? null;
            const ballot = (draftVotes ?? []).filter((id) =>
              pollOptions.some((o: any) => o.id === id),
            );
            const hasBallotChange =
              ballot.length > 0 &&
              (myVotes.length === 0 ||
                ballot.length !== myVotes.length ||
                ballot.some((id) => !myVotes.includes(id)));
            const activeSelection = draftVotes !== null ? ballot : myVotes;

            const toggleOption = (optId: string) => {
              void Haptics.selectionAsync();
              const base = draftVotes !== null ? ballot : myVotes;
              const next = (poll as any).isMultipleChoice
                ? base.includes(optId)
                  ? base.filter((id) => id !== optId)
                  : [...base, optId]
                : [optId];
              setDraftVotesByPoll((prev) => ({ ...prev, [poll.id]: next }));
            };

            return (
              <View
                key={`poll:${poll.id}`}
                style={[
                  styles.pollCard,
                  { backgroundColor: colors.surface, borderColor: colors.hairline },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onOpenTool('poll', poll.id);
                  }}
                  style={styles.pollCardHeader}
                >
                  <View style={styles.pollTitleRow}>
                    <Vote size={15} color={colors.warning} />
                    <Text
                      style={[styles.pollQuestionText, { color: colors.text }]}
                      numberOfLines={2}
                    >
                      {poll.question}
                    </Text>
                  </View>
                  <ChevronRight size={15} color={colors.subtle} style={{ opacity: 0.6 }} />
                </TouchableOpacity>

                <View style={styles.pollOptionsList}>
                  {pollOptions.slice(0, 4).map((opt: any, idx: number) => {
                    const optVotes = opt.voteCount ?? (opt.votes ? opt.votes.length : 0);
                    const pct = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;
                    const isSelected = activeSelection.includes(opt.id);

                    return (
                      <TouchableOpacity
                        key={opt.id || idx}
                        activeOpacity={0.8}
                        disabled={isVotingThis}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected, disabled: isVotingThis }}
                        onPress={() => toggleOption(opt.id)}
                        style={[
                          styles.pollOptionBtn,
                          {
                            backgroundColor: isSelected ? `${colors.primary}18` : colors.wash,
                            borderColor: isSelected ? colors.primary : colors.hairline,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.pollProgressBar,
                            {
                              width: `${pct}%`,
                              backgroundColor: `${colors.primary}22`,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.pollOptionLabel,
                            {
                              color: isSelected ? colors.primary : colors.text,
                              fontWeight: isSelected ? '700' : '500',
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {opt.optionText || opt.text}
                        </Text>
                        <Text style={[styles.pollOptionPct, { color: colors.subtle }]}>
                          {pct}%
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {hasBallotChange && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    disabled={isVotingThis}
                    onPress={() => void handleSubmitPollVote(poll.id, ballot)}
                    style={[
                      styles.pollSubmitBtn,
                      {
                        backgroundColor: colors.primary,
                        opacity: isVotingThis ? 0.5 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.pollSubmitBtnText, { color: colors.onPrimary }]}>
                      {myVotes.length ? t.collab.pollChangeVote : t.collab.pollSubmitVote}
                    </Text>
                  </TouchableOpacity>
                )}

                <Text style={[styles.pollFooterMeta, { color: colors.subtle }]}>
                  {t.hub.voteCount.replace('{count}', String(totalVotes))}
                </Text>
              </View>
            );
          })}

          {/* B. Live Location Sharing Map Preview showing all active members & meeting point */}
          {hasLiveLocationCard ? (
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => {
                void Haptics.selectionAsync();
                onOpenTool('location');
              }}
              accessibilityRole="button"
              accessibilityLabel={t.nav.liveLocation}
              style={[
                styles.liveMapCard,
                { backgroundColor: colors.surface, borderColor: colors.hairline },
              ]}
            >
              <View pointerEvents="none" style={styles.liveMapFrame}>
                {Platform.OS === 'web' ? (
                  <View style={[styles.liveMapWebFallback, { backgroundColor: colors.wash }]}>
                    <Navigation size={22} color={colors.coral} />
                  </View>
                ) : (
                  <WebView
                    key={`${activeLocations.length}-${meetingPoint?.id || 'none'}-${isDark ? 'd' : 'l'}`}
                    source={{ html: liveMapHtml }}
                    style={StyleSheet.absoluteFill}
                    scrollEnabled={false}
                    javaScriptEnabled={true}
                    domStorageEnabled={true}
                    originWhitelist={['*']}
                  />
                )}
              </View>
              <View style={styles.liveMapOverlayFooter}>
                <View
                  style={[
                    styles.liveMapBadge,
                    { backgroundColor: colors.surface, borderColor: colors.hairline },
                  ]}
                >
                  <Navigation size={13} color={colors.coral} />
                  <Text
                    style={[styles.liveMapBadgeText, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {activeLocations.length > 0
                      ? t.hub.liveLocationSharingCount.replace(
                          '{count}',
                          String(activeLocations.length),
                        )
                      : meetingPoint?.title || t.nav.liveLocation}
                  </Text>
                  <ChevronRight size={14} color={colors.subtle} />
                </View>
              </View>
            </TouchableOpacity>
          ) : null}

          {/* C. Today's Planning Sheets */}
          {todayPlanningSheets.length > 0 ? (
            <View
              style={[
                styles.listCard,
                { backgroundColor: colors.surface, borderColor: colors.hairline },
              ]}
            >
              {todayPlanningSheets.map((sheet, idx) => {
                const taskCount = Array.isArray(sheet.rows) ? sheet.rows.length : 0;
                return (
                  <TouchableOpacity
                    key={`planning:${sheet.id}`}
                    activeOpacity={0.78}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      onOpenTool('planning', sheet.id);
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.ongoingRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: colors.hairline,
                      },
                    ]}
                  >
                    <FileSpreadsheet size={17} color={colors.primary} />
                    <View style={styles.ongoingRowBody}>
                      <Text
                        style={[styles.ongoingRowTitle, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {sheet.title}
                      </Text>
                      <Text
                        style={[styles.ongoingRowMeta, { color: colors.subtle }]}
                        numberOfLines={1}
                      >
                        {t.hub.planningTasksCount.replace('{count}', String(taskCount))}
                      </Text>
                    </View>
                    <ChevronRight size={15} color={colors.subtle} style={{ opacity: 0.6 }} />
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>
    ) : null;

  // Section 6: Words Unsaid (3 newest themed cards matching MobileAnonymousView + CTA)
  const anonymousSection = (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionTitleWithIcon}>
          <HeartHandshake size={15} color={colors.text} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t.collab.anonymousTitle}
          </Text>
        </View>
        <Button
          title={t.moments.viewAll}
          variant="ghost"
          size="sm"
          textStyle={{ color: colors.subtle, fontSize: 12 }}
          trailingIcon={<ChevronRight size={14} color={colors.subtle} />}
          onPress={() => {
            void Haptics.selectionAsync();
            onOpenTool('anonymous');
          }}
        />
      </View>

      <View style={styles.anonCardsStack}>
        {anonymousPosts.length === 0 ? (
          <MobileEmptyState
            title={t.hub.noAnonymousNotesYet}
            style={[
              styles.compactCard,
              { backgroundColor: colors.surface, borderColor: colors.hairline },
            ]}
          />
        ) : (
          anonymousPosts.map((post) => {
            const th = getMobileAnonymousTheme(post.cardTheme);
            const reactors = post.reactors ?? [];
            const myReaction = post.reactions?.find((reaction) => reaction.userReacted);
            return (
              <View
                key={post.id}
                style={[
                  styles.anonThemedCard,
                  { backgroundColor: th.bg, borderColor: th.border },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onOpenTool('anonymous');
                  }}
                  style={styles.anonCardBodyTap}
                >
                  <View style={styles.anonCardHeader}>
                    <View style={[styles.anonTagPill, { backgroundColor: th.tagBg }]}>
                      <Text style={[styles.anonTagText, { color: th.tagText }]}>
                        {t.hub.anonymousLabel}
                      </Text>
                    </View>
                    <Text style={[styles.anonCardTime, { color: th.tagText }]}>
                      {formatShortRelativeTime(post.postedAt, locale, t.moments.justNow)}
                    </Text>
                  </View>
                  <Text
                    style={[styles.anonCardContent, { color: th.text }]}
                    numberOfLines={3}
                  >
                    {post.content}
                  </Text>
                </TouchableOpacity>

                {/* Interactive Reactions Footer (matches MobileAnonymousView) */}
                <View style={styles.anonCardFooter}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => void handleToggleAnonReaction(post.id, myReaction?.emoji || '❤️')}
                    onLongPress={() => setActiveQuickReactionPostId(post.id)}
                    delayLongPress={250}
                    hitSlop={8}
                    style={styles.anonReactionBtn}
                    accessibilityRole="button"
                    accessibilityState={{ selected: Boolean(myReaction) }}
                    accessibilityLabel={
                      myReaction
                        ? t.moments.removeOwnReaction.replace('{emoji}', myReaction.emoji)
                        : t.moments.reactWithHeart
                    }
                  >
                    {myReaction ? (
                      <Emoji emoji={myReaction.emoji} size={18} />
                    ) : (
                      <Heart size={18} color={th.tagText} />
                    )}
                  </TouchableOpacity>

                  {reactors.length > 0 && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={t.moments.viewReactions}
                      activeOpacity={0.75}
                      onPress={() => setReactorsPostId(post.id)}
                      style={styles.anonReactorPreview}
                    >
                      {reactors.slice(0, 5).map(({ id, name, avatarUrl, emoji }, index) => (
                        <View
                          key={id}
                          style={[
                            styles.anonReactorItem,
                            { marginLeft: index ? -8 : 0, zIndex: 6 - index },
                          ]}
                        >
                          <Avatar
                            name={name || t.moments.defaultAuthorName}
                            src={avatarUrl}
                            size={24}
                            variant="user"
                            style={styles.anonReactorAvatarRing}
                          />
                          <View style={styles.anonReactorEmojiBadge}>
                            <Emoji emoji={emoji} size={10} />
                          </View>
                        </View>
                      ))}
                      {reactors.length > 5 && (
                        <View style={[styles.anonReactorAvatar, styles.anonReactorMore]}>
                          <Text style={styles.anonReactorMoreLabel}>+{reactors.length - 5}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );

  return (
    <>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          {
            paddingTop: topPadding + 12,
            paddingBottom: bottomPadding + 80,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {isWideLayout ? (
          <View style={styles.twoColumnLayout}>
            <View style={styles.primaryColumn}>
              {pinnedSection}
              {utilitiesSection}
              {momentsSection}
              {upcomingEventsSection}
            </View>
            <View style={styles.secondaryColumn}>
              {ongoingSection}
              {anonymousSection}
            </View>
          </View>
        ) : (
          <View style={styles.singleColumnLayout}>
            {pinnedSection}
            {utilitiesSection}
            {momentsSection}
            {upcomingEventsSection}
            {ongoingSection}
            {anonymousSection}
          </View>
        )}
      </ScrollView>

      {/* Reused PinnedMessagesModal for "View All" pinned items */}
      <PinnedMessagesModal
        visible={isPinnedModalOpen}
        onClose={() => setIsPinnedModalOpen(false)}
        pinnedMessages={pinnedMessages}
        onJumpToMessage={(messageId) => {
          setIsPinnedModalOpen(false);
          handlePinnedTap(messageId);
        }}
        colors={colors}
        t={t}
      />

      {/* Quick Emoji Picker Overlay for Anonymous Cards */}
      <Modal
        visible={Boolean(activeQuickReactionPostId)}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveQuickReactionPostId(null)}
      >
        <TouchableOpacity
          style={styles.quickReactionBackdrop}
          activeOpacity={1}
          onPress={() => setActiveQuickReactionPostId(null)}
        >
          <View
            style={[
              styles.quickReactionBar,
              { backgroundColor: colors.surface, borderColor: colors.hairline },
            ]}
          >
            {PROMINENT_QUICK_EMOJIS.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                activeOpacity={0.75}
                onPress={() => {
                  if (activeQuickReactionPostId) {
                    void handleToggleAnonReaction(activeQuickReactionPostId, emoji);
                  }
                }}
                style={styles.quickEmojiBtn}
              >
                <Emoji emoji={emoji} size={24} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                const targetId = activeQuickReactionPostId;
                setActiveQuickReactionPostId(null);
                if (targetId) setFullEmojiPostId(targetId);
              }}
              style={[styles.quickEmojiMoreBtn, { backgroundColor: colors.wash }]}
              accessibilityLabel={t.emoji.addOtherEmoji}
            >
              <Plus size={18} color={colors.text} />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Full Emoji Picker Modal */}
      <FullEmojiPickerModal
        visible={Boolean(fullEmojiPostId)}
        onClose={() => setFullEmojiPostId(null)}
        onSelectEmoji={(emoji) => {
          const targetId = fullEmojiPostId;
          setFullEmojiPostId(null);
          if (targetId) void handleToggleAnonReaction(targetId, emoji);
        }}
      />

      {/* Reactors List Modal */}
      <MobileReactionListModal
        visible={Boolean(activeReactorsPost)}
        onClose={() => setReactorsPostId(null)}
        colors={colors}
        t={t}
        reactions={(activeReactorsPost?.reactors ?? []).map((r) => ({
          id: r.id,
          emoji: r.emoji,
          user: {
            profile: {
              displayName: r.name || t.moments.defaultAuthorName,
              avatarUrl: r.avatarUrl,
            },
          },
        }))}
      />
      {/* Recurring Event RSVP Scope Modal */}
      <MobileRsvpScopeModal
        visible={pendingRsvp !== null}
        onClose={() => setPendingRsvp(null)}
        onSelectScope={handleSelectRsvpScope}
      />
    </>
  );
};

const styles = StyleSheet.create({
  scrollContainer: {
    paddingHorizontal: 16,
  },
  singleColumnLayout: {
    gap: 18,
  },
  twoColumnLayout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
  },
  primaryColumn: {
    flex: 1.15,
    minWidth: 0,
    gap: 18,
  },
  secondaryColumn: {
    flex: 0.85,
    minWidth: 0,
    gap: 18,
  },
  section: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  countPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  compactCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  listCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  // Section 1: Pinned Content (unboxed — colored accent bar + content only)
  pinnedUnboxedList: {
    paddingHorizontal: 2,
  },
  pinnedUnboxedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  pinnedAccentBar: {
    width: 3,
    alignSelf: 'stretch',
    minHeight: 20,
    borderRadius: 2,
  },
  pinnedRowBody: {
    flex: 1,
    minWidth: 0,
  },
  pinnedPreview: {
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 19,
  },
  // Section 2: Utilities 3x2 Grid (unboxed)
  utilitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
    columnGap: 6,
    paddingVertical: 4,
  },
  utilityGridCell: {
    width: '31.5%',
    flexGrow: 1,
    minWidth: 92,
    minHeight: 64,
    paddingHorizontal: 6,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 6,
  },
  utilityGridLabel: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 15.5,
    textAlign: 'center',
  },
  // Section 3: Recent Moments (up to 4, with Dual PiP overlay)
  momentsStripRow: {
    flexDirection: 'row',
    gap: 8,
  },
  momentThumbTile: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 168,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  momentThumbSingle: {
    maxWidth: 180,
  },
  momentPipOverlay: {
    position: 'absolute',
    width: '34%',
    height: '34%',
    borderRadius: 7,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  momentFallbackBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMomentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emptyInlineText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  // Section 4: Events (Horizontal swipeable rail — Today + 1 Upcoming with inline RSVP)
  eventCardsRail: {
    gap: 10,
    paddingVertical: 2,
    alignItems: 'stretch',
  },
  eventCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  eventCardTop: {
    flex: 1,
    padding: 13,
    gap: 6,
  },
  eventCardRsvpBar: {
    marginTop: 0,
    paddingTop: 10,
    paddingHorizontal: 13,
    paddingBottom: 12,
  },
  eventBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eventClockLeftText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  eventTagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  eventTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  eventTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eventCardTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  metaInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaInlineText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  rsvpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rsvpChip: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  rsvpChipText: {
    flexShrink: 1,
    fontSize: 11.5,
    fontWeight: '600',
  },
  // Section 5: Ongoing Activities (Poll cards, Live Map, Planning Sheets)
  ongoingCardsStack: {
    gap: 10,
  },
  pollCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  pollCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pollTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  pollQuestionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  pollOptionsList: {
    gap: 7,
  },
  pollOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 38,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  pollProgressBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  pollOptionLabel: {
    flex: 1,
    fontSize: 13,
    paddingRight: 8,
  },
  pollOptionPct: {
    fontSize: 12,
    fontWeight: '700',
  },
  pollSubmitBtn: {
    minHeight: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  pollSubmitBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pollFooterMeta: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  liveMapCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    height: 168,
    position: 'relative',
  },
  liveMapFrame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  liveMapWebFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveMapOverlayFooter: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveMapBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '100%',
  },
  liveMapBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  ongoingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 54,
  },
  ongoingRowBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  ongoingRowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  ongoingRowMeta: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  // Section 6: Words Unsaid (Themed Cards like MobileAnonymousView)
  anonCardsStack: {
    gap: 10,
  },
  anonThemedCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  anonCardBodyTap: {
    gap: 8,
  },
  anonCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  anonTagPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  anonTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  anonCardTime: {
    fontSize: 11,
    fontWeight: '600',
  },
  anonCardContent: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  anonCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
  },
  anonReactionBtn: {
    padding: 4,
    borderRadius: 12,
  },
  anonReactorPreview: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  anonReactorItem: {
    position: 'relative',
  },
  anonReactorAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1.5,
    borderColor: MOBILE_PALETTE.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anonReactorAvatarRing: {
    borderWidth: 1.5,
    borderColor: MOBILE_PALETTE.white,
  },
  anonReactorEmojiBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: MOBILE_PALETTE.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anonReactorMore: {
    marginLeft: -6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  anonReactorMoreLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: MOBILE_PALETTE.white,
  },
  quickReactionBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  quickReactionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickEmojiBtn: {
    padding: 4,
  },
  quickEmojiMoreBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
