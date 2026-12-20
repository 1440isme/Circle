import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import {
  Activity,
  Plus,
  Bell,
  Calendar,
  Users,
  MessageSquare,
  Camera,
  Vote,
  Sparkles,
  KeyRound,
  ChevronRight,
  Clock,
  MapPin,
  PhoneCall,
  Repeat,
} from 'lucide-react-native';
import {
  formatRecurrenceSummary,
  isEventCancelledOnDate,
  parseEventRecurrence,
  resolveEventOccurrencesForDate,
} from '@circle/shared';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../../src/stores/theme.store';
import { MOBILE_PALETTE, withAlpha } from '../../src/constants/theme';
import { getGlassTheme } from '../../src/constants/glass-theme';
import { useLanguageStore } from '../../src/stores/language.store';
import { useAuthStore } from '../../src/stores/auth.store';
import { useCircleStore } from '../../src/stores/circle.store';
import {
  useMyCirclesQuery,
  useHomeSummaryQuery,
  useUnreadNotificationsCountQuery,
  CircleListItem,
} from '../../src/hooks/use-circle-queries';
import { useRouter } from 'expo-router';
import { Avatar } from '../../src/components/ui/Avatar';
import { MobileBrandLogo } from '../../src/components/ui/MobileBrandLogo';
import {
  CalendarEventEntity,
  CalendarEventType,
  CallType,
} from '@circle/types';
import { hasPollEnded } from '@circle/shared';
import * as Haptics from 'expo-haptics';

type HomeOpenActivity = {
  id: string;
  kind: 'poll' | 'call' | 'wheel' | 'location';
  circleId: string;
  circleName: string;
  circleAvatarUrl?: string | null;
  title: string;
  callType?: CallType;
  hasVoted?: boolean;
  sortTime: number;
};

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildNextSevenDays(locale: string): Array<{
  key: string;
  weekdayLabel: string;
  dayNumber: string;
  isToday: boolean;
}> {
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const weekdayFmt = new Intl.DateTimeFormat(intlLocale, { weekday: 'short' });
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return Array.from({ length: 7 }, (_, offset) => {
    const d = new Date(startOfToday);
    d.setDate(startOfToday.getDate() + offset);
    return {
      key: toLocalDateKey(d),
      weekdayLabel: weekdayFmt.format(d),
      dayNumber: String(d.getDate()),
      isToday: offset === 0,
    };
  });
}

function formatEventStartClock(startStr: string, locale: string): string {
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const d = new Date(startStr);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

const EMPTY_CIRCLES: CircleListItem[] = [];

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeStore((s) => s.colors);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const uiStyle = useThemeStore((s) => s.uiStyle);
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const user = useAuthStore((s) => s.user);

  const isDark = resolvedTheme === 'dark';
  const isGlass = uiStyle === 'glass';
  const glassTheme = getGlassTheme(isDark, uiStyle);
  const displayName = user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest;

  const {
    data: myCircles = EMPTY_CIRCLES,
    isLoading: isLoadingCircles,
    isRefetching: isRefetchingCircles,
    refetch,
  } = useMyCirclesQuery();

  const setCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);

  // J2 — Single Home BFF query replaces 4 x N per-circle fan-out
  const {
    data: homeSummary,
    isLoading: isLoadingSummary,
    isError: summaryLoadError,
    isRefetching: isRefetchingSummary,
    refetch: refetchHomeSummary,
  } = useHomeSummaryQuery({ enabled: myCircles.length > 0 });

  // J2 — Deduplicated unread notification count query (replaces 3 redundant fetch paths)
  const { data: unreadCount = 0 } = useUnreadNotificationsCountQuery();

  const isRefetching = isRefetchingCircles || isRefetchingSummary;
  const isLoadingActivities = myCircles.length > 0 && isLoadingSummary;
  const activityLoadError = myCircles.length > 0 && summaryLoadError;
  const partialActivityLoadError = false;

  const circleMetaById = useMemo(() => {
    const map = new Map<string, CircleListItem>();
    for (const c of myCircles) {
      map.set(c.id, c);
    }
    return map;
  }, [myCircles]);

  const nextSevenDays = useMemo(() => buildNextSevenDays(locale), [locale]);
  const [selectedEventDateKey, setSelectedEventDateKey] = useState<string>(() =>
    toLocalDateKey(new Date()),
  );

  // Expand upcoming events from BFF summary across the next 7 calendar days
  const upcomingEvents = useMemo(() => {
    const rawEvents = homeSummary?.upcomingEvents ?? [];
    if (rawEvents.length === 0) {
      return [] as Array<
        CalendarEventEntity & {
          circleName?: string;
          circleAvatarUrl?: string | null;
          circleId: string;
        }
      >;
    }

    const collected: Array<
      CalendarEventEntity & {
        circleName?: string;
        circleAvatarUrl?: string | null;
        circleId: string;
      }
    > = [];
    const now = new Date();
    const nowMs = now.getTime();
    const sevenDayEnd = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 6,
      23,
      59,
      59,
      999,
    );
    const maxWindowMs = sevenDayEnd.getTime();

    for (const ev of rawEvents) {
      if (ev.isCancelled) continue;
      const circle = circleMetaById.get(ev.circleId);
      const circleName = ev.circleName ?? circle?.name;
      const circleAvatarUrl = ev.circleAvatarUrl ?? circle?.avatarUrl;

      const { recurrenceConfig } = parseEventRecurrence(ev.description);
      const isRecurring = Boolean(
        (recurrenceConfig && recurrenceConfig.frequency !== 'none') ||
        (recurrenceConfig?.stages && recurrenceConfig.stages.length > 0),
      );

      if (!isRecurring) {
        const startMs = new Date(ev.startTime).getTime();
        const endMs = ev.endTime ? new Date(ev.endTime).getTime() : startMs;
        if (Number.isNaN(startMs) || endMs < nowMs || startMs > maxWindowMs) continue;

        const startDaySource = new Date(startMs);
        const startDayMs = new Date(
          startDaySource.getFullYear(),
          startDaySource.getMonth(),
          startDaySource.getDate(),
        ).getTime();
        const endDaySource = new Date(endMs);
        const endDayMs = new Date(
          endDaySource.getFullYear(),
          endDaySource.getMonth(),
          endDaySource.getDate(),
        ).getTime();

        let addedAny = false;
        for (let offset = 0; offset < 7; offset++) {
          const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
          const dayMs = day.getTime();
          if (dayMs >= startDayMs && dayMs <= endDayMs) {
            const dayKey = toLocalDateKey(day);
            collected.push({
              ...ev,
              occurrenceInstanceId: `${ev.id}-${dayKey}`,
              displayDateKey: dayKey,
              circleId: ev.circleId,
              circleName,
              circleAvatarUrl,
            } as any);
            addedAny = true;
          }
        }
        if (!addedAny) {
          collected.push({
            ...ev,
            circleId: ev.circleId,
            circleName,
            circleAvatarUrl,
          });
        }
        continue;
      }

      const seenKeys = new Set<string>();
      for (let offset = 0; offset < 7; offset++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
        const occs = resolveEventOccurrencesForDate(ev, day, recurrenceConfig);
        for (const occ of occs) {
          if (occ.isCancelled || isEventCancelledOnDate(ev, day, recurrenceConfig)) continue;
          const occStartMs = new Date(occ.startTime).getTime();
          const occEndMs = occ.endTime ? new Date(occ.endTime).getTime() : occStartMs;
          if (Number.isNaN(occStartMs) || occEndMs < nowMs || occStartMs > maxWindowMs) continue;
          const dayKey = toLocalDateKey(day);
          const occUniqueId =
            (occ as any).occurrenceInstanceId || `${occ.id}-${occ.startTime}`;
          const dedupeKey = `${occUniqueId}-${dayKey}`;
          if (seenKeys.has(dedupeKey)) continue;
          seenKeys.add(dedupeKey);
          collected.push({
            ...occ,
            id: ev.id,
            occurrenceInstanceId: dedupeKey,
            displayDateKey: dayKey,
            circleId: ev.circleId,
            circleName,
            circleAvatarUrl,
          } as any);
        }
      }
    }

    collected.sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );
    return collected;
  }, [homeSummary?.upcomingEvents, circleMetaById]);

  const eventsByDateKey = useMemo(() => {
    const map = new Map<string, typeof upcomingEvents>();
    upcomingEvents.forEach((ev) => {
      const explicitKey = (ev as any).displayDateKey as string | undefined;
      const d = new Date(ev.startTime);
      if (!explicitKey && Number.isNaN(d.getTime())) return;
      const key = explicitKey || toLocalDateKey(d);
      const existing = map.get(key);
      if (existing) {
        existing.push(ev);
      } else {
        map.set(key, [ev]);
      }
    });
    return map;
  }, [upcomingEvents]);

  const selectedDayEvents = useMemo(
    () => eventsByDateKey.get(selectedEventDateKey) ?? [],
    [eventsByDateKey, selectedEventDateKey],
  );

  // Derive open activities from the single Home BFF summary response
  const openActivities = useMemo<HomeOpenActivity[]>(() => {
    if (!homeSummary) return [];
    const activities: HomeOpenActivity[] = [];

    for (const poll of homeSummary.openPolls ?? []) {
      if (poll.isClosed || hasPollEnded(poll)) continue;
      const circle = circleMetaById.get(poll.circleId);
      activities.push({
        id: poll.id,
        kind: 'poll',
        circleId: poll.circleId,
        circleName: poll.circleName ?? circle?.name ?? '',
        circleAvatarUrl: poll.circleAvatarUrl ?? circle?.avatarUrl,
        title: poll.question,
        hasVoted: Boolean(
          poll.userVotedOptionId ||
            (poll.userVotedOptionIds && poll.userVotedOptionIds.length > 0),
        ),
        sortTime: new Date(poll.createdAt).getTime(),
      });
    }

    for (const call of homeSummary.activeCalls ?? []) {
      const circle = circleMetaById.get(call.circleId);
      activities.push({
        id: call.id,
        kind: 'call',
        circleId: call.circleId,
        circleName: call.circleName ?? circle?.name ?? '',
        circleAvatarUrl: call.circleAvatarUrl ?? circle?.avatarUrl,
        title: '',
        callType: call.callType,
        sortTime: new Date(call.startedAt).getTime(),
      });
    }

    const nowMs = Date.now();
    for (const wheel of homeSummary.activeWheels ?? []) {
      if (wheel.stageStatus === 'finished' || nowMs > wheel.startedAt + wheel.durationMs) {
        continue;
      }
      const circle = circleMetaById.get(wheel.circleId);
      activities.push({
        id: wheel.id,
        kind: 'wheel',
        circleId: wheel.circleId,
        circleName: wheel.circleName ?? circle?.name ?? '',
        circleAvatarUrl: wheel.circleAvatarUrl ?? circle?.avatarUrl,
        title: wheel.wheelTitle,
        sortTime: wheel.startedAt,
      });
    }

    for (const loc of homeSummary.activeLocations ?? []) {
      const circle = circleMetaById.get(loc.circleId);
      activities.push({
        id: loc.id,
        kind: 'location',
        circleId: loc.circleId,
        circleName: loc.circleName ?? circle?.name ?? '',
        circleAvatarUrl: loc.circleAvatarUrl ?? circle?.avatarUrl,
        title: t.collab.railSharingActive,
        sortTime: new Date(loc.updatedAt).getTime() || nowMs,
      });
    }

    return activities.sort((a, b) => b.sortTime - a.sortTime);
  }, [homeSummary, circleMetaById, t.collab.railSharingActive]);

  const pollActivities = useMemo(
    () =>
      openActivities
        .filter((a) => a.kind === 'poll')
        .sort((a, b) => {
          const aVoted = a.hasVoted ? 1 : 0;
          const bVoted = b.hasVoted ? 1 : 0;
          if (aVoted !== bVoted) return aVoted - bVoted;
          return b.sortTime - a.sortTime;
        }),
    [openActivities],
  );

  const liveActivities = useMemo(
    () => openActivities.filter((a) => a.kind !== 'poll'),
    [openActivities],
  );

  // Circles sorted by most recent activity.
  const filteredCircles = useMemo(() => {
    const list = [...myCircles];
    // Sort by most recent activity (updatedAt desc)
    list.sort((a, b) => {
      const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return timeB - timeA;
    });
    return list;
  }, [myCircles]);

  // Open Circle Workspace: always enters at Home hub per Brief Mục 4.3 & 9
  const handleOpenCircle = (circle: CircleListItem) => {
    void Haptics.selectionAsync();
    setActiveCircle(circle);
    router.push({
      pathname: '/circle/[id]' as any,
      params: { id: circle.id, tab: 'home' },
    });
  };

  // Open Event context directly in circle calendar
  const handleOpenEventContext = (circleId: string, eventId: string, eventStart?: string) => {
    void Haptics.selectionAsync();
    const target = myCircles.find((c) => c.id === circleId);
    if (target) {
      setActiveCircle(target);
    }
    router.push({
      pathname: '/circle/[id]' as any,
      params: {
        id: circleId,
        tab: 'tools',
        tool: 'calendar',
        toolTargetId: eventId,
        ...(eventStart ? { eventStart } : {}),
      },
    });
  };

  const handleOpenActivity = (activity: HomeOpenActivity) => {
    void Haptics.selectionAsync();
    const circle = myCircles.find((item) => item.id === activity.circleId);
    if (circle) setActiveCircle(circle);
    router.push({
      pathname: '/circle/[id]' as any,
      params: {
        id: activity.circleId,
        tab: activity.kind === 'call' ? 'chat' : 'tools',
        ...(activity.kind === 'call'
          ? { joinCallId: activity.id }
          : {
              tool:
                activity.kind === 'poll'
                  ? 'poll'
                  : activity.kind === 'location'
                    ? 'location'
                    : 'wheel',
              ...(activity.kind === 'poll' ? { toolTargetId: activity.id } : {}),
            }),
      },
    });
  };

  const onRefresh = async () => {
    void Haptics.selectionAsync();
    await Promise.allSettled([refetch(), refetchHomeSummary()]);
  };

  const topClearance = Math.max(insets.top + 8, Platform.OS === 'ios' ? 52 : 36);

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {/* Header: Brand and notifications */}
      <View style={[styles.headerBar, { paddingTop: topClearance }]} pointerEvents="box-none">
        <View
          style={[
            styles.brandCapsule,
            {
              backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
              borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
            },
          ]}
          pointerEvents="auto"
        >
          <MobileBrandLogo size={30} />
          <View>
            <Text style={[styles.brandText, { color: colors.text }]}>{t.common.appName}</Text>
            <View style={styles.statusRow}>
              <View style={[styles.onlineDot, { backgroundColor: colors.success }]} />
              <Text style={[styles.subBrandText, { color: colors.subtle }]}>
                {displayName}
              </Text>
            </View>
          </View>
        </View>

        {/* Notifications */}
        <View style={styles.headerRightGroup} pointerEvents="auto">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              void Haptics.selectionAsync();
              router.push('/notifications' as any);
            }}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={[
              styles.headerActionBtn,
              {
                backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
                borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
              },
            ]}
            accessibilityLabel={t.nav.notifications}
          >
            <Bell size={17} color={colors.text} />
            {unreadCount > 0 && (
              <View style={[styles.headerUnreadBadge, { backgroundColor: colors.coral }]}>
                <Text style={styles.headerUnreadBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topClearance + 62 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.sage}
          />
        }
      >
        <View style={styles.openActivitiesSection}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Activity size={15} color={colors.text} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {t.home.activeActivitiesTitle}
              </Text>
            </View>
          </View>

          {isLoadingActivities ? (
            <View style={[styles.openActivitiesState, { backgroundColor: colors.surface }]}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : activityLoadError ? (
            <View style={[styles.openActivitiesState, { backgroundColor: colors.surface }]}>
              <Text style={[styles.openActivitiesEmptyText, { color: colors.subtle }]}>
                {t.home.activityLoadError}
              </Text>
              <TouchableOpacity
                onPress={() => void refetchHomeSummary()}
                accessibilityRole="button"
                style={styles.activityRetryButton}
              >
                <Text style={[styles.activityRetryText, { color: colors.primary }]}>
                  {t.common.retry}
                </Text>
              </TouchableOpacity>
            </View>
          ) : openActivities.length === 0 ? (
            <View style={[styles.openActivitiesState, { backgroundColor: colors.surface }]}>
              <Text style={[styles.openActivitiesEmptyText, { color: colors.subtle }]}>
                {t.home.noActiveActivities}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {pollActivities.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.openActivitiesRail}
                >
                  {pollActivities.map((activity) => {
                    const activityLabel = `${t.collab.railOpenPolls} • ${
                      activity.hasVoted ? t.collab.railVoted : t.collab.railNotVoted
                    }`;
                    const cardTheme = {
                      cardBg: colors.surface,
                      cardBorder: colors.hairline,
                      pillBg: activity.hasVoted
                        ? withAlpha(colors.success, isDark ? 0.16 : 0.12)
                        : colors.wash,
                      accentColor: activity.hasVoted ? colors.success : colors.text,
                    };
                    return (
                      <TouchableOpacity
                        key={`${activity.kind}:${activity.id}`}
                        activeOpacity={0.82}
                        onPress={() => handleOpenActivity(activity)}
                        accessibilityRole="button"
                        style={[
                          styles.openActivityCard,
                          { backgroundColor: cardTheme.cardBg, borderColor: cardTheme.cardBorder },
                        ]}
                      >
                        <View style={styles.activityCardTopRow}>
                          <View style={[styles.activityTypePill, { backgroundColor: cardTheme.pillBg }]}>
                            <Vote size={12} color={cardTheme.accentColor} />
                            <Text style={[styles.activityTypeText, { color: cardTheme.accentColor }]}>
                              {activityLabel}
                            </Text>
                          </View>
                          <Avatar
                            name={activity.circleName}
                            src={activity.circleAvatarUrl}
                            size={28}
                            variant="circle"
                          />
                        </View>
                        <Text
                          style={[styles.openActivityTitle, { color: colors.text }]}
                          numberOfLines={2}
                        >
                          {activity.title}
                        </Text>
                        <Text
                          style={[styles.openActivityCircleName, { color: colors.subtle }]}
                          numberOfLines={1}
                        >
                          {activity.circleName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {liveActivities.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.openActivitiesRail}
                >
                  {liveActivities.map((activity) => {
                    const activityLabel =
                      activity.kind === 'call'
                        ? t.hub.activeCall
                        : activity.kind === 'location'
                        ? t.collab.railSharingActive
                        : t.nav.luckyWheel;
                    const activityTitle =
                      activity.kind === 'call'
                        ? activity.callType === CallType.VIDEO
                          ? t.calls.groupVideoCall
                          : t.calls.voiceRoomTitle
                        : activity.title;
                    const cardTheme =
                      activity.kind === 'call'
                        ? {
                            cardBg: withAlpha(colors.success, isDark ? 0.12 : 0.08),
                            cardBorder: withAlpha(colors.success, isDark ? 0.35 : 0.28),
                            pillBg: withAlpha(colors.success, isDark ? 0.22 : 0.16),
                            accentColor: colors.success,
                          }
                        : activity.kind === 'location'
                        ? {
                            cardBg: withAlpha(MOBILE_PALETTE.info, isDark ? 0.14 : 0.08),
                            cardBorder: withAlpha(
                              isDark ? MOBILE_PALETTE.infoLight : MOBILE_PALETTE.info,
                              isDark ? 0.38 : 0.28,
                            ),
                            pillBg: withAlpha(MOBILE_PALETTE.info, isDark ? 0.24 : 0.16),
                            accentColor: isDark ? MOBILE_PALETTE.infoLight : MOBILE_PALETTE.infoDark,
                          }
                        : {
                            cardBg: withAlpha(MOBILE_PALETTE.violet, isDark ? 0.14 : 0.08),
                            cardBorder: withAlpha(
                              isDark ? MOBILE_PALETTE.violetLight : MOBILE_PALETTE.violet,
                              isDark ? 0.38 : 0.28,
                            ),
                            pillBg: withAlpha(MOBILE_PALETTE.violet, isDark ? 0.24 : 0.16),
                            accentColor: isDark ? MOBILE_PALETTE.violetLight : MOBILE_PALETTE.violetDark,
                          };
                    return (
                      <TouchableOpacity
                        key={`${activity.kind}:${activity.id}`}
                        activeOpacity={0.82}
                        onPress={() => handleOpenActivity(activity)}
                        accessibilityRole="button"
                        style={[
                          styles.openActivityCard,
                          { backgroundColor: cardTheme.cardBg, borderColor: cardTheme.cardBorder },
                        ]}
                      >
                        <View style={styles.activityCardTopRow}>
                          <View style={[styles.activityTypePill, { backgroundColor: cardTheme.pillBg }]}>
                            {activity.kind === 'call' ? (
                              <PhoneCall size={12} color={cardTheme.accentColor} />
                            ) : activity.kind === 'location' ? (
                              <MapPin size={12} color={cardTheme.accentColor} />
                            ) : (
                              <Sparkles size={12} color={cardTheme.accentColor} />
                            )}
                            <Text style={[styles.activityTypeText, { color: cardTheme.accentColor }]}>
                              {activityLabel}
                            </Text>
                          </View>
                          <Avatar
                            name={activity.circleName}
                            src={activity.circleAvatarUrl}
                            size={28}
                            variant="circle"
                          />
                        </View>
                        <Text
                          style={[styles.openActivityTitle, { color: colors.text }]}
                          numberOfLines={2}
                        >
                          {activityTitle}
                        </Text>
                        <Text
                          style={[styles.openActivityCircleName, { color: colors.subtle }]}
                          numberOfLines={1}
                        >
                          {activity.circleName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          )}
          {!isLoadingActivities && partialActivityLoadError && (
            <Text style={[styles.openActivitiesPartialNote, { color: colors.warning }]}>
              {t.home.partialActivityLoadError}
            </Text>
          )}
        </View>

        {/* 4.2 Upcoming events across all joined circles — Mini Calendar (7 days) + Scrollable Event List */}
        {myCircles.length > 0 && (
          <View style={styles.upcomingSection}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithIcon}>
                <Calendar size={15} color={colors.text} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  {t.home.upcomingSectionTitle}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.miniCalendarCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
            >
              {/* 7-day horizontal strip (fits full width without horizontal scroll) */}
              <View style={styles.miniCalendarRow}>
                {nextSevenDays.map((day) => {
                  const isSelected = day.key === selectedEventDateKey;
                  const hasEvents = (eventsByDateKey.get(day.key)?.length ?? 0) > 0;
                  const isTodaySelected = day.isToday && isSelected;

                  return (
                    <TouchableOpacity
                      key={day.key}
                      activeOpacity={0.75}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setSelectedEventDateKey(day.key);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${day.weekdayLabel} ${day.dayNumber}`}
                      accessibilityState={{ selected: isSelected }}
                      style={[
                        styles.miniDayCell,
                        isTodaySelected
                          ? { backgroundColor: colors.primary }
                          : day.isToday
                            ? { backgroundColor: `${colors.primary}18` }
                            : isSelected
                              ? {
                                  backgroundColor: colors.wash,
                                  borderWidth: 1,
                                  borderColor: colors.primary,
                                }
                              : null,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.miniDayWeekday,
                          {
                            color: isTodaySelected
                              ? colors.onPrimary
                              : day.isToday
                                ? colors.primary
                                : colors.subtle,
                          },
                        ]}
                      >
                        {day.weekdayLabel}
                      </Text>
                      <Text
                        style={[
                          styles.miniDayNumber,
                          {
                            color: isTodaySelected
                              ? colors.onPrimary
                              : day.isToday
                                ? colors.primary
                                : colors.text,
                            fontWeight: isSelected || day.isToday ? '800' : '600',
                          },
                        ]}
                      >
                        {day.dayNumber}
                      </Text>
                      <View
                        style={[
                          styles.miniDayDot,
                          {
                            backgroundColor: isTodaySelected ? colors.onPrimary : colors.primary,
                            opacity: hasEvents ? 1 : 0,
                          },
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Selected Day Events (scrollable 2-3 rows across all joined circles, or compact empty state) */}
              <View style={[styles.miniPreviewDivider, { borderTopColor: colors.hairline }]}>
                {selectedDayEvents.length > 0 ? (
                  <ScrollView
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={true}
                    style={styles.miniEventsScroll}
                    contentContainerStyle={styles.miniEventsScrollContent}
                  >
                    {selectedDayEvents.map((ev, index) => (
                      <TouchableOpacity
                        key={(ev as any).occurrenceInstanceId || ev.id}
                        activeOpacity={0.78}
                        onPress={() => handleOpenEventContext(ev.circleId, ev.id, ev.startTime)}
                        accessibilityRole="button"
                        style={[
                          styles.miniEventRow,
                          index > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: colors.hairline,
                            paddingTop: 8,
                          },
                        ]}
                      >
                        <View style={[styles.miniEventTimeBadge, { backgroundColor: colors.wash }]}>
                          <Clock size={11} color={colors.primary} />
                          <Text style={[styles.miniEventTimeText, { color: colors.text }]}>
                            {formatEventStartClock(ev.startTime, locale)}
                          </Text>
                        </View>

                        <View style={styles.miniEventInfo}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                            {((ev as any).eventType || CalendarEventType.EVENT) === CalendarEventType.REMINDER ? (
                              <Bell size={13} color={colors.primary} />
                            ) : ((ev as any).eventType || CalendarEventType.EVENT) === CalendarEventType.ANNIVERSARY ? (
                              <Sparkles size={13} color={colors.primary} />
                            ) : (
                              <Calendar size={13} color={colors.primary} />
                            )}
                            <Text
                              style={[styles.miniEventTitle, { color: colors.text, flex: 1 }]}
                              numberOfLines={1}
                            >
                              {(ev as any).title || ev.eventTitle}
                            </Text>
                          </View>
                          {ev.location ? (
                            <View style={styles.upcomingMetaRow}>
                              <MapPin size={11} color={colors.subtle} />
                              <Text
                                style={[styles.upcomingMetaText, { color: colors.subtle }]}
                                numberOfLines={1}
                              >
                                {ev.location}
                              </Text>
                            </View>
                          ) : null}
                          {(() => {
                            const { recurrenceConfig } = parseEventRecurrence(ev.description);
                            if (!recurrenceConfig || recurrenceConfig.frequency === 'none') return null;
                            return (
                              <View style={styles.upcomingMetaRow}>
                                <Repeat size={11} color={colors.subtle} />
                                <Text
                                  style={[styles.upcomingMetaText, { color: colors.subtle }]}
                                  numberOfLines={1}
                                >
                                  {formatRecurrenceSummary(recurrenceConfig)}
                                </Text>
                              </View>
                            );
                          })()}
                        </View>

                        <View style={styles.upcomingAgendaRight}>
                          {ev.circleAvatarUrl || ev.circleName ? (
                            <Avatar
                              name={ev.circleName}
                              src={ev.circleAvatarUrl}
                              size={28}
                              variant="circle"
                            />
                          ) : null}
                          <ChevronRight size={15} color={colors.subtle} style={{ opacity: 0.6 }} />
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                ) : (
                  <View style={styles.miniEmptyDayRow}>
                    <Text
                      style={[styles.miniEmptyDayText, { color: colors.subtle }]}
                      numberOfLines={1}
                    >
                      {t.collab.noEventsOnDay}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        )}

        {/* 4.3 Circles list */}
        <View style={styles.circlesSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t.home.myCirclesHeading}
            </Text>
          </View>

          {isLoadingCircles ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={colors.sage} />
            </View>
          ) : filteredCircles.length === 0 ? (
            /* Trạng thái trống khi chưa có nhóm hoặc không tìm thấy */
            <View
              style={[
                styles.emptyCirclesCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <View
                style={[
                  styles.emptyIconContainer,
                  { backgroundColor: `${colors.primary}15` },
                ]}
              >
                <Users size={32} color={colors.sage} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t.home.emptyCirclesTitle}
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.subtle }]}>
                {t.home.emptyCirclesDesc}
              </Text>

              <View style={styles.emptyActionRow}>
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => setCreateModalVisible(true)}
                    style={[
                      styles.emptyCreateBtn,
                      { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                  >
                    <Plus size={16} color={colors.onPrimary} strokeWidth={2.4} />
                    <Text
                      numberOfLines={1}
                      style={[styles.emptyCreateBtnText, { color: colors.onPrimary }]}
                    >
                      {t.home.createCircleBtn}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => setJoinModalVisible(true)}
                    style={[
                      styles.emptyJoinBtn,
                      { backgroundColor: colors.wash, borderColor: colors.hairline },
                    ]}
                  >
                    <KeyRound size={15} color={colors.text} />
                    <Text
                      numberOfLines={1}
                      style={[styles.emptyJoinBtnText, { color: colors.text }]}
                    >
                      {t.home.joinWithCodeBtn}
                    </Text>
                  </TouchableOpacity>
              </View>
            </View>
          ) : (
            /* Danh sách các nhóm với hoạt động tổng hợp */
            <View style={styles.circlesListStack}>
              {filteredCircles.map((circle) => {
                const memberCount = circle.memberCount || (circle as any)._count?.members || 1;

                return (
                  <TouchableOpacity
                    key={circle.id}
                    activeOpacity={0.85}
                    onPress={() => handleOpenCircle(circle)}
                    style={[
                      styles.circleCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    <View style={styles.circleCardTopRow}>
                      {/* Avatar nhóm */}
                      <Avatar name={circle.name} src={circle.avatarUrl} size={48} variant="circle" />

                      {/* Tên nhóm & Thông tin thành viên */}
                      <View style={styles.circleMainInfo}>
                        <View style={styles.circleNameLine}>
                          <Text
                            style={[styles.circleNameText, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {circle.name}
                          </Text>
                        </View>

                        <Text style={[styles.circleSubText, { color: colors.subtle }]} numberOfLines={1}>
                          {t.home.membersCountShort.replace('{count}', String(memberCount))}
                        </Text>
                      </View>

                      {/* Mũi tên điều hướng */}
                      <ChevronRight size={17} color={colors.subtle} style={{ opacity: 0.6 }} />
                    </View>

                    {/* Quick Circle Navigation Pills (responsive equal-width fit) */}
                    <View style={[styles.activityPillsRow, { borderColor: colors.hairline }]}>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={(e) => {
                          e.stopPropagation();
                          void Haptics.selectionAsync();
                          setActiveCircle(circle);
                          router.push({
                            pathname: '/circle/[id]' as any,
                            params: { id: circle.id, tab: 'moments' },
                          });
                        }}
                        style={[styles.activityPill, { backgroundColor: colors.wash }]}
                      >
                        <Camera size={12} color={colors.text} />
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={[styles.activityPillText, { color: colors.text }]}
                        >
                          {t.moments.title}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={(e) => {
                          e.stopPropagation();
                          void Haptics.selectionAsync();
                          setActiveCircle(circle);
                          router.push({
                            pathname: '/circle/[id]' as any,
                            params: { id: circle.id, tab: 'chat' },
                          });
                        }}
                        style={[styles.activityPill, { backgroundColor: colors.wash }]}
                      >
                        <MessageSquare size={12} color={colors.text} />
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={[styles.activityPillText, { color: colors.text }]}
                        >
                          {t.chat.title}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={(e) => {
                          e.stopPropagation();
                          void Haptics.selectionAsync();
                          setActiveCircle(circle);
                          router.push({
                            pathname: '/circle/[id]' as any,
                            params: { id: circle.id, tab: 'tools' },
                          });
                        }}
                        style={[styles.activityPill, { backgroundColor: colors.wash }]}
                      >
                        <Sparkles size={12} color={colors.text} />
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={[styles.activityPillText, { color: colors.text }]}
                        >
                          {t.nav.groupTools}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 4,
    paddingRight: 14,
    paddingVertical: 4,
    borderRadius: 24,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  logoPill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 16,
    fontWeight: '800',
  },
  brandText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  subBrandText: {
    fontSize: 11,
    fontWeight: '500',
    maxWidth: 120,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  headerUnreadBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerUnreadBadgeText: {
    color: MOBILE_PALETTE.white,
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 12,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 110,
    gap: 20,
  },
  openActivitiesSection: {
    gap: 10,
  },
  openActivitiesState: {
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  openActivitiesEmptyText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  openActivitiesPartialNote: {
    fontSize: 11,
    fontWeight: '500',
    paddingHorizontal: 2,
  },
  activityRetryButton: {
    minHeight: 36,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityRetryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  openActivitiesRail: {
    gap: 10,
    paddingVertical: 2,
  },
  openActivityCard: {
    width: 220,
    minHeight: 128,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: 'space-between',
    gap: 10,
  },
  activityCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activityTypePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
  },
  activityTypeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  openActivityTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  openActivityCircleName: {
    fontSize: 11,
    fontWeight: '500',
  },
  upcomingSection: {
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
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionCountBadge: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionActionLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  miniCalendarCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: Platform.OS === 'web' ? 16 : 10,
    paddingVertical: Platform.OS === 'web' ? 14 : 10,
    gap: 10,
  },
  miniCalendarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Platform.OS === 'web' ? 8 : 3,
  },
  miniDayCell: {
    flex: 1,
    minWidth: 0,
    minHeight: Platform.OS === 'web' ? 60 : 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    gap: 2,
  },
  miniDayWeekday: {
    fontSize: Platform.OS === 'web' ? 11 : 10,
    fontWeight: '600',
  },
  miniDayNumber: {
    fontSize: Platform.OS === 'web' ? 16 : 15,
    lineHeight: 20,
  },
  miniDayDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 1,
  },
  miniPreviewDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  miniEventsScroll: {
    maxHeight: 162,
  },
  miniEventsScrollContent: {
    gap: 8,
  },
  miniEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
  },
  miniEventTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
  },
  miniEventTimeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  miniEventInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  miniEventTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  upcomingMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  upcomingMetaText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '500',
  },
  upcomingAgendaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  miniEmptyDayRow: {
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniEmptyDayText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  circlesSection: {
    gap: 12,
  },
  loadingContainer: {
    paddingVertical: 36,
    alignItems: 'center',
  },
  circlesListStack: {
    gap: 12,
  },
  circleCard: {
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    gap: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  circleCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  circleMainInfo: {
    flex: 1,
    gap: 2,
  },
  circleNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  circleNameText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  circleSubText: {
    fontSize: 12,
    fontWeight: '500',
  },
  activityPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  activityPill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 12,
  },
  activityPillText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  emptyCirclesCard: {
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  emptyIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 260,
    marginBottom: 12,
  },
  emptyActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
  },
  emptyCreateBtn: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  emptyCreateBtnText: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  emptyJoinBtn: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  emptyJoinBtnText: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
  },
});
