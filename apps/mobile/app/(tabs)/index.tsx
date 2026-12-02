import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  AppState,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  RefreshControl,
  ActivityIndicator,
  Image as RNImage,
} from 'react-native';
import {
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
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../../src/stores/theme.store';
import { getGlassTheme } from '../../src/constants/glass-theme';
import { useLanguageStore } from '../../src/stores/language.store';
import { useAuthStore } from '../../src/stores/auth.store';
import { useCircleStore } from '../../src/stores/circle.store';
import { useMyCirclesQuery, CircleListItem } from '../../src/hooks/use-circle-queries';
import { useFocusEffect, useRouter } from 'expo-router';
import { CreateCircleModal } from '../../src/components/circle/CreateCircleModal';
import { JoinCircleModal } from '../../src/components/circle/JoinCircleModal';
import { getUnreadCountApi } from '../../src/services/notifications.service';
import { getMobileSocket } from '../../src/services/socket';
import {
  getActiveLiveWheelApi,
  getPollsApi,
  getUpcomingCalendarEventsApi,
} from '../../src/services/circle-tools.service';
import { getActiveCallApi } from '../../src/hooks/use-call-queries';
import {
  CalendarEventEntity,
  CallSessionDetailEntity,
  CallType,
  GroupPollEntity,
  LiveWheelSession,
} from '@circle/types';
import { hasPollEnded } from '@circle/shared';
import * as Haptics from 'expo-haptics';

type HomeOpenActivity = {
  id: string;
  kind: 'poll' | 'call' | 'wheel';
  circleId: string;
  circleName: string;
  circleAvatarUrl?: string | null;
  title: string;
  callType?: CallType;
  sortTime: number;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatEventTime(dateStr: string, locale: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();

  const time = d.toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  if (isToday) return locale === 'vi' ? `Hôm nay, ${time}` : `Today, ${time}`;
  if (isTomorrow) return locale === 'vi' ? `Ngày mai, ${time}` : `Tomorrow, ${time}`;

  const dayMonth = d.toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: 'numeric',
    month: 'short',
  });
  return `${dayMonth}, ${time}`;
}

function formatRelativeTime(dateStr: string, locale: string): string {
  const diffSec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diffSec < 60) return locale === 'vi' ? 'Vừa xong' : 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} ${locale === 'vi' ? 'phút trước' : 'm ago'}`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} ${locale === 'vi' ? 'giờ trước' : 'h ago'}`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ${locale === 'vi' ? 'ngày trước' : 'd ago'}`;
  return new Date(dateStr).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: 'numeric',
    month: 'short',
  });
}

const EMPTY_CIRCLES: CircleListItem[] = [];

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const { user } = useAuthStore();

  const isDark = resolvedTheme === 'dark';
  const isGlass = uiStyle === 'glass';
  const glassTheme = getGlassTheme(isDark, uiStyle);
  const displayName = user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest;

  const {
    data: myCircles = EMPTY_CIRCLES,
    isLoading: isLoadingCircles,
    isRefetching,
    refetch,
  } = useMyCirclesQuery();

  const setCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);

  // Notifications state
  const [unreadCount, setUnreadCount] = useState(0);

  // Multi-circle upcoming events
  const [upcomingEvents, setUpcomingEvents] = useState<
    Array<CalendarEventEntity & {
      circleName?: string;
      circleAvatarUrl?: string | null;
      circleId: string;
    }>
  >([]);
  const [openActivities, setOpenActivities] = useState<HomeOpenActivity[]>([]);
  const [isLoadingActivities, setIsLoadingActivities] = useState(false);
  const [activityLoadError, setActivityLoadError] = useState(false);
  const [partialActivityLoadError, setPartialActivityLoadError] = useState(false);

  // Fetch upcoming events across user's circles
  const fetchUpcomingEvents = useCallback(async () => {
    if (!myCircles || myCircles.length === 0) {
      setUpcomingEvents([]);
      return;
    }
    try {
      const results = await Promise.allSettled(
        myCircles.map((c) => getUpcomingCalendarEventsApi(c.id)),
      );
      const collected: Array<CalendarEventEntity & {
        circleName?: string;
        circleAvatarUrl?: string | null;
        circleId: string;
      }> = [];
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
          const c = myCircles[idx];
          res.value.forEach((ev) => {
            collected.push({
              ...ev,
              circleId: ev.circleId || c.id,
              circleName: c.name,
              circleAvatarUrl: c.avatarUrl,
            });
          });
        }
      });
      collected.sort(
        (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      );
      setUpcomingEvents(collected.slice(0, 6));
    } catch {
      setUpcomingEvents([]);
    }
  }, [myCircles]);

  useEffect(() => {
    fetchUpcomingEvents();
  }, [fetchUpcomingEvents]);

  const fetchOpenActivities = useCallback(async () => {
    if (myCircles.length === 0) {
      setOpenActivities([]);
      setActivityLoadError(false);
      setPartialActivityLoadError(false);
      return;
    }

    setIsLoadingActivities(true);
    try {
      const results = await Promise.all(
        myCircles.map(async (circle) => {
          const [pollResult, callResult, wheelResult] = await Promise.allSettled([
            getPollsApi(circle.id),
            getActiveCallApi(circle.id),
            getActiveLiveWheelApi(circle.id),
          ]);
          const activities: HomeOpenActivity[] = [];
          let successfulRequests = 0;

          if (pollResult.status === 'fulfilled') {
            successfulRequests += 1;
            pollResult.value
              .filter((poll: GroupPollEntity) => !poll.isClosed && !hasPollEnded(poll))
              .forEach((poll) => {
                activities.push({
                  id: poll.id,
                  kind: 'poll',
                  circleId: circle.id,
                  circleName: circle.name,
                  circleAvatarUrl: circle.avatarUrl,
                  title: poll.question,
                  sortTime: new Date(poll.createdAt).getTime(),
                });
              });
          }

          if (callResult.status === 'fulfilled') {
            successfulRequests += 1;
            if (callResult.value) {
              const call: CallSessionDetailEntity = callResult.value;
              activities.push({
                id: call.id,
                kind: 'call',
                circleId: circle.id,
                circleName: circle.name,
                circleAvatarUrl: circle.avatarUrl,
                title: '',
                callType: call.callType,
                sortTime: new Date(call.startedAt).getTime(),
              });
            }
          }

          if (wheelResult.status === 'fulfilled') {
            successfulRequests += 1;
            const wheel: LiveWheelSession | null = wheelResult.value;
            if (
              wheel &&
              wheel.stageStatus !== 'finished' &&
              Date.now() <= wheel.startedAt + wheel.durationMs
            ) {
              activities.push({
                id: wheel.id,
                kind: 'wheel',
                circleId: circle.id,
                circleName: circle.name,
                circleAvatarUrl: circle.avatarUrl,
                title: wheel.wheelTitle,
                sortTime: wheel.startedAt,
              });
            }
          }

          return {
            activities,
            successfulRequests,
            failedRequests: 3 - successfulRequests,
          };
        }),
      );
      const successfulRequests = results.reduce(
        (total, result) => total + result.successfulRequests,
        0,
      );
      const failedRequests = results.reduce(
        (total, result) => total + result.failedRequests,
        0,
      );
      setOpenActivities(
        results
          .flatMap((result) => result.activities)
          .sort((a, b) => b.sortTime - a.sortTime)
          .slice(0, 8),
      );
      setActivityLoadError(successfulRequests === 0);
      setPartialActivityLoadError(successfulRequests > 0 && failedRequests > 0);
    } finally {
      setIsLoadingActivities(false);
    }
  }, [myCircles]);

  useEffect(() => {
    void fetchOpenActivities();
  }, [fetchOpenActivities]);

  // Notifications socket & initial count
  useEffect(() => {
    let isMounted = true;
    const refreshUnreadCount = () => {
      getUnreadCountApi()
        .then((res) => {
          if (isMounted && res.success && res.data) {
            setUnreadCount(res.data.unreadCount);
          }
        })
        .catch(() => {});
    };
    refreshUnreadCount();
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshUnreadCount();
    });

    let detach: (() => void) | undefined;
    getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;

      const handleUnread = (payload: { unreadCount: number }) => {
        if (isMounted && typeof payload?.unreadCount === 'number') {
          setUnreadCount(payload.unreadCount);
        }
      };
      socket.on('notification:unread_count', handleUnread);
      socket.on('notification:new', handleUnread);
      socket.on('connect', refreshUnreadCount);
      detach = () => {
        socket.off('notification:unread_count', handleUnread);
        socket.off('notification:new', handleUnread);
        socket.off('connect', refreshUnreadCount);
      };
    });

    return () => {
      isMounted = false;
      detach?.();
      foreground.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isFocused = true;
      getUnreadCountApi()
        .then((res) => {
          if (isFocused && res.success && res.data) {
            setUnreadCount(res.data.unreadCount);
          }
        })
        .catch((error) => {
          console.error('Failed to refresh unread notification count:', error);
        });
      return () => {
        isFocused = false;
      };
    }, []),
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
    Haptics.selectionAsync();
    setActiveCircle(circle);
    router.push({
      pathname: '/circle/[id]' as any,
      params: { id: circle.id, tab: 'home' },
    });
  };

  // Open Event context directly in circle calendar
  const handleOpenEventContext = (circleId: string, eventId: string) => {
    Haptics.selectionAsync();
    const target = myCircles.find((c) => c.id === circleId);
    if (target) {
      setActiveCircle(target);
    }
    router.push({
      pathname: '/circle/[id]' as any,
      params: { id: circleId, tab: 'tools', tool: 'calendar', eventId },
    });
  };

  const handleOpenActivity = (activity: HomeOpenActivity) => {
    Haptics.selectionAsync();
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
              tool: activity.kind === 'poll' ? 'poll' : 'wheel',
              ...(activity.kind === 'poll' ? { toolTargetId: activity.id } : {}),
            }),
      },
    });
  };

  const onRefresh = async () => {
    Haptics.selectionAsync();
    await Promise.allSettled([refetch(), fetchUpcomingEvents(), fetchOpenActivities()]);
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
          <View style={[styles.logoPill, { backgroundColor: colors.primary }]}>
            <Text style={[styles.logoText, { color: colors.onPrimary }]}>C</Text>
          </View>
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
              Haptics.selectionAsync();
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
              <View style={[styles.headerCoralDot, { backgroundColor: colors.coral }]} />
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
              <Sparkles size={15} color={colors.sage} />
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
                onPress={() => void fetchOpenActivities()}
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
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.openActivitiesRail}
            >
              {openActivities.map((activity) => {
                const activityLabel =
                  activity.kind === 'poll'
                    ? t.hub.activePoll
                    : activity.kind === 'call'
                    ? t.hub.activeCall
                    : t.nav.luckyWheel;
                const activityTitle =
                  activity.kind === 'call'
                    ? activity.callType === CallType.VIDEO
                      ? t.calls.groupVideoCall
                      : t.calls.voiceRoomTitle
                    : activity.title;
                return (
                  <TouchableOpacity
                    key={`${activity.kind}:${activity.id}`}
                    activeOpacity={0.82}
                    onPress={() => handleOpenActivity(activity)}
                    accessibilityRole="button"
                    style={[
                      styles.openActivityCard,
                      { backgroundColor: colors.surface, borderColor: colors.hairline },
                    ]}
                  >
                    <View style={styles.activityCardTopRow}>
                      <View style={[styles.activityTypePill, { backgroundColor: `${colors.primary}18` }]}>
                        {activity.kind === 'poll' ? (
                          <Vote size={12} color={colors.primary} />
                        ) : activity.kind === 'call' ? (
                          <PhoneCall size={12} color={colors.primary} />
                        ) : (
                          <Sparkles size={12} color={colors.primary} />
                        )}
                        <Text style={[styles.activityTypeText, { color: colors.primary }]}>
                          {activityLabel}
                        </Text>
                      </View>
                      {activity.circleAvatarUrl ? (
                        <RNImage
                          source={{ uri: activity.circleAvatarUrl }}
                          style={styles.activityCircleAvatar}
                          accessible={false}
                        />
                      ) : (
                        <View style={[styles.activityCircleAvatar, { backgroundColor: colors.primary }]}>
                          <Text style={[styles.activityCircleInitial, { color: colors.onPrimary }]}>
                            {getInitials(activity.circleName)}
                          </Text>
                        </View>
                      )}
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
          {!isLoadingActivities && partialActivityLoadError && (
            <Text style={[styles.openActivitiesPartialNote, { color: colors.warning }]}>
              {t.home.partialActivityLoadError}
            </Text>
          )}
        </View>

        {/* 4.2 Khu vực sự kiện sắp diễn ra (LIÊN NHÓM, ẨN HOÀN TOÀN KHI RỖNG) */}
        {upcomingEvents.length > 0 && (
          <View style={styles.upcomingSection}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithIcon}>
                <Calendar size={15} color={colors.sage} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  {t.home.upcomingSectionTitle}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  Haptics.selectionAsync();
                  router.push('/(tabs)/calendar' as any);
                }}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.sage }}>
                  {t.home.showMoreEvents} ›
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.upcomingCardsRail}
            >
              {upcomingEvents.map((ev) => {
                const timeStr = formatEventTime(ev.startTime, locale);
                const rsvpCount = ev.rsvps?.length || 0;
                return (
                  <TouchableOpacity
                    key={ev.id}
                    activeOpacity={0.82}
                    onPress={() => handleOpenEventContext(ev.circleId, ev.id)}
                    style={[
                      styles.upcomingCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    <View style={styles.upcomingCardTop}>
                      <View
                        style={[
                          styles.upcomingTimePill,
                          {
                            backgroundColor: `${colors.primary}18`,
                            borderColor: `${colors.primary}35`,
                          },
                        ]}
                      >
                        <Clock size={11} color={colors.sage} />
                        <Text style={[styles.upcomingTimeText, { color: colors.sage }]}>
                          {timeStr}
                        </Text>
                      </View>

                      {ev.circleAvatarUrl ? (
                        <RNImage
                          source={{ uri: ev.circleAvatarUrl }}
                          style={styles.eventCircleAvatar}
                          accessibilityLabel={ev.circleName || undefined}
                        />
                      ) : ev.circleName ? (
                        <View style={[styles.eventCircleAvatar, { backgroundColor: colors.primary }]}>
                          <Text style={[styles.activityCircleInitial, { color: colors.onPrimary }]}>
                            {getInitials(ev.circleName)}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <Text style={[styles.upcomingCardTitle, { color: colors.text }]} numberOfLines={2}>
                      {(ev as any).title || ev.eventTitle}
                    </Text>

                    <View style={styles.upcomingCardFooter}>
                      {ev.location ? (
                        <View style={styles.eventFooterItem}>
                          <MapPin size={11} color={colors.subtle} />
                          <Text
                            style={[styles.eventFooterText, { color: colors.subtle }]}
                            numberOfLines={1}
                          >
                            {ev.location}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.eventFooterItem}>
                          <Users size={11} color={colors.subtle} />
                          <Text style={[styles.eventFooterText, { color: colors.subtle }]}>
                            {t.home.eventParticipantsCount.replace('{count}', String(rsvpCount))}
                          </Text>
                        </View>
                      )}
                      <ChevronRight size={13} color={colors.subtle} />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* 4.3 Danh sách nhóm (Thẻ nhóm & Tóm tắt hoạt động gộp) */}
        <View style={styles.circlesSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t.home.myCirclesHeading || 'Nhóm của bạn'}
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                Haptics.selectionAsync();
                setCreateModalVisible(true);
              }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.sage }}>
                {t.home.createCircleBtn} ›
              </Text>
            </TouchableOpacity>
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
                    style={[styles.emptyCreateBtn, { backgroundColor: colors.primary }]}
                  >
                    <Plus size={16} color={colors.onPrimary} strokeWidth={2.4} />
                    <Text style={[styles.emptyCreateBtnText, { color: colors.onPrimary }]}>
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
                    <Text style={[styles.emptyJoinBtnText, { color: colors.text }]}>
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
                const activityTime = formatRelativeTime(
                  circle.updatedAt || circle.createdAt || new Date().toISOString(),
                  locale,
                );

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
                      {circle.avatarUrl ? (
                        <RNImage
                          source={{ uri: circle.avatarUrl }}
                          style={styles.circleAvatarImg}
                        />
                      ) : (
                        <View
                          style={[
                            styles.circleAvatarFallback,
                            { backgroundColor: colors.primary },
                          ]}
                        >
                          <Text style={[styles.circleAvatarInitial, { color: colors.onPrimary }]}>
                            {getInitials(circle.name)}
                          </Text>
                        </View>
                      )}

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

                        <Text style={[styles.circleSubText, { color: colors.subtle }]}>
                          {t.home.membersCountShort
                            ? t.home.membersCountShort.replace('{count}', String(memberCount))
                            : `${memberCount} ${locale === 'vi' ? 'thành viên' : 'members'}`}{' '}
                          · {activityTime}
                        </Text>
                      </View>

                      {/* Mũi tên điều hướng */}
                      <ChevronRight size={17} color={colors.subtle} style={{ opacity: 0.6 }} />
                    </View>

                    {/* Tóm tắt hoạt động mới nhất của nhóm (Brief Mục 4.3 - Interactive Action Chips) */}
                    <View style={[styles.activityPillsRow, { borderColor: colors.hairline }]}>
                      {/* Pill Khoảnh khắc */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={(e) => {
                          e.stopPropagation();
                          Haptics.selectionAsync();
                          setActiveCircle(circle);
                          router.push({
                            pathname: '/circle/[id]' as any,
                            params: { id: circle.id, tab: 'moments' },
                          });
                        }}
                        style={[styles.activityPill, { backgroundColor: colors.wash }]}
                      >
                        <Camera size={12} color={colors.sage} />
                        <Text style={[styles.activityPillText, { color: colors.text }]}>
                          {t.moments.title}
                        </Text>
                      </TouchableOpacity>

                      {/* Pill Trò chuyện */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={(e) => {
                          e.stopPropagation();
                          Haptics.selectionAsync();
                          setActiveCircle(circle);
                          router.push({
                            pathname: '/circle/[id]' as any,
                            params: { id: circle.id, tab: 'chat' },
                          });
                        }}
                        style={[styles.activityPill, { backgroundColor: colors.wash }]}
                      >
                        <MessageSquare size={12} color={colors.sage} />
                        <Text style={[styles.activityPillText, { color: colors.text }]}>
                          {t.chat.title}
                        </Text>
                      </TouchableOpacity>

                      {/* Pill Tiện ích */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={(e) => {
                          e.stopPropagation();
                          Haptics.selectionAsync();
                          setActiveCircle(circle);
                          router.push({
                            pathname: '/circle/[id]' as any,
                            params: { id: circle.id, tab: 'tools' },
                          });
                        }}
                        style={[styles.activityPill, { backgroundColor: colors.wash }]}
                      >
                        <Sparkles size={12} color={colors.warning} />
                        <Text style={[styles.activityPillText, { color: colors.text }]}>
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

      {/* Modals tạo nhóm và tham gia nhóm */}
      <CreateCircleModal />
      <JoinCircleModal />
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
  headerCoralDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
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
  activityCircleAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityCircleInitial: {
    fontSize: 8,
    fontWeight: '800',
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
  upcomingCardsRail: {
    gap: 12,
    paddingVertical: 2,
  },
  upcomingCard: {
    width: 230,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    gap: 8,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  upcomingCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  upcomingTimePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  upcomingTimeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  eventCircleAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
    minHeight: 36,
  },
  upcomingCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  eventFooterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  eventFooterText: {
    fontSize: 11,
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
  circleAvatarImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  circleAvatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleAvatarInitial: {
    fontSize: 17,
    fontWeight: '800',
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
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  activityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activityPillText: {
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
    gap: 10,
    width: '100%',
  },
  emptyCreateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 16,
  },
  emptyCreateBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptyJoinBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  emptyJoinBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
