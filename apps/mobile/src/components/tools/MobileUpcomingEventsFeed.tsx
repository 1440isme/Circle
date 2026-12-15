import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Avatar } from '../ui/Avatar';
import { Text } from '../ui/UserTypography';
import * as Haptics from 'expo-haptics';
import {
  CalendarDays,
  Clock,
  MapPin,
  MessageSquareShare,
  Check,
  HelpCircle,
  X,
  ChevronRight,
  Sparkles,
  Bell,
} from 'lucide-react-native';
import {
  getUpcomingCalendarEventsApi,
  shareCalendarEventToChatApi,
  respondCalendarEventRsvpApi,
} from '../../services/circle-tools.service';
import { getSocket } from '../../services/socket';
import {
  enqueueOfflineMutation,
  isNetworkOrOfflineError,
} from '../../services/offline-outbox';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { CalendarEventEntity, CalendarEventType, EventRsvpStatus } from '@circle/types';
import { MOBILE_PALETTE } from '../../constants/theme';

import { formatDateKey, locales, getUiExt } from '@circle/shared';

import {
  MobileRsvpScopeModal,
  RsvpRecurrenceScope,
  isRecurringCalendarEvent,
  executeScopedEventRsvp,
} from './MobileRsvpScopeModal';

interface MobileUpcomingEventsFeedProps {
  circleId: string;
  onSelectEvent: (event: CalendarEventEntity) => void;
}

export const MobileUpcomingEventsFeed: React.FC<MobileUpcomingEventsFeedProps> = ({
  circleId,
  onSelectEvent,
}) => {
  const t = useLanguageStore((state) => state.t);
  const locale = useLanguageStore((state) => state.locale);
  const user = useAuthStore((s) => s.user);
  const [events, setEvents] = useState<CalendarEventEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sharingEventId, setSharingEventId] = useState<string | null>(null);
  const [pendingRsvp, setPendingRsvp] = useState<{
    event: CalendarEventEntity;
    status: EventRsvpStatus;
  } | null>(null);

  const fetchUpcoming = useCallback(async (isPull = false) => {
    try {
      if (isPull) setIsRefreshing(true);
      else setIsLoading(true);
      const data = await getUpcomingCalendarEventsApi(circleId);
      setEvents(data);
    } catch (err: any) {
      if (!isPull) {
        Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotLoadUpcomingEvents));
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [circleId]);

  useEffect(() => {
    void fetchUpcoming();
  }, [fetchUpcoming]);

  // Realtime Socket listener
  useEffect(() => {
    const handleRsvpUpdated = (payload: any) => {
      if (payload.circleId === circleId) {
        const rsvpPayload = payload.rsvp || payload;
        const actorUserId = rsvpPayload.userId;
        const nextStatus = rsvpPayload.status;
        const occDate = rsvpPayload.occurrenceDate;
        if (!actorUserId || !nextStatus) return;

        setEvents((prev) =>
          prev.map((ev) => {
            if (ev.id !== payload.eventId) return ev;
            const curRsvps = ev.rsvps || [];
            const idx = curRsvps.findIndex((r) =>
              occDate
                ? r.userId === actorUserId && (r.occurrenceDate === occDate || !r.occurrenceDate)
                : r.userId === actorUserId,
            );
            const nextRsvps = [...curRsvps];
            if (idx >= 0) {
              nextRsvps[idx] = {
                ...nextRsvps[idx],
                status: nextStatus,
                occurrenceDate: occDate ?? nextRsvps[idx]?.occurrenceDate,
                user: rsvpPayload.user || nextRsvps[idx]?.user,
                updatedAt: rsvpPayload.updatedAt || new Date().toISOString(),
              };
            } else {
              nextRsvps.push({
                id: rsvpPayload.id || payload.rsvpId || `rsvp-${Date.now()}`,
                eventId: payload.eventId,
                userId: actorUserId,
                occurrenceDate: occDate,
                status: nextStatus,
                user: rsvpPayload.user,
                createdAt: rsvpPayload.createdAt || new Date().toISOString(),
                updatedAt: rsvpPayload.updatedAt || new Date().toISOString(),
              });
            }
            return { ...ev, rsvps: nextRsvps };
          }),
        );
      }
    };

    const handleCalendarChanged = (payload: any) => {
      if (payload?.circleId === circleId) {
        void fetchUpcoming();
      }
    };

    let activeSocket: any = null;
    let isMounted = true;
    void getSocket().then((s) => {
      if (!s || !isMounted) return;
      activeSocket = s;
      s.on('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
      s.on('circle:calendar-event-updated', handleCalendarChanged);
    });

    return () => {
      isMounted = false;
      if (activeSocket) {
        activeSocket.off('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
        activeSocket.off('circle:calendar-event-updated', handleCalendarChanged);
      }
    };
  }, [circleId, fetchUpcoming]);

  const handleShareToChat = async (eventId: string) => {
    if (sharingEventId) return;
    setSharingEventId(eventId);
    void Haptics.selectionAsync();

    try {
      await shareCalendarEventToChatApi(circleId, eventId);
      Alert.alert(t.collab.shareToChatSuccess);
    } catch (err: any) {
      Alert.alert(t.common.error, err.message || (getUiExt(locale).couldNotShareToChat));
    } finally {
      setSharingEventId(null);
    }
  };

  const applyOptimisticRsvp = (eventId: string, status: EventRsvpStatus) => {
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== eventId) return ev;
        const occKey = formatDateKey(new Date(ev.startTime));
        const curRsvps = ev.rsvps || [];
        const filtered = curRsvps.filter(
          (r) => !(r.userId === user?.id && (!r.occurrenceDate || r.occurrenceDate === occKey)),
        );
        filtered.push({
          id: `rsvp-${Date.now()}`,
          eventId,
          userId: user?.id || '',
          occurrenceDate: occKey,
          status,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        return { ...ev, rsvps: filtered };
      }),
    );
  };

  const handleRsvp = async (eventId: string, status: EventRsvpStatus) => {
    void Haptics.selectionAsync();
    const targetEvent = events.find((ev) => ev.id === eventId);
    if (targetEvent && isRecurringCalendarEvent(targetEvent.description)) {
      setPendingRsvp({ event: targetEvent, status });
      return;
    }

    applyOptimisticRsvp(eventId, status);

    try {
      const occDate = targetEvent ? formatDateKey(new Date(targetEvent.startTime)) : undefined;
      await respondCalendarEventRsvpApi(circleId, eventId, { status, occurrenceDate: occDate });
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        const occDate = targetEvent ? formatDateKey(new Date(targetEvent.startTime)) : undefined;
        void enqueueOfflineMutation({
          kind: 'event_rsvp',
          circleId,
          eventId,
          payload: { status, occurrenceDate: occDate },
        }).catch(() => {});
      } else {
        void fetchUpcoming();
      }
    }
  };

  const handleSelectRsvpScope = async (scope: RsvpRecurrenceScope) => {
    const pending = pendingRsvp;
    setPendingRsvp(null);
    if (!pending) return;

    applyOptimisticRsvp(pending.event.id, pending.status);
    try {
      await executeScopedEventRsvp({
        circleId,
        event: pending.event,
        status: pending.status,
        scope,
        occDate: new Date(pending.event.startTime),
      });
    } catch {
      void fetchUpcoming();
    }
  };

  const grouped = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toDateString();
    const oneWeekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const sorted = [...events].sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );

    const res: {
      today: CalendarEventEntity[];
      tomorrow: CalendarEventEntity[];
      thisWeek: CalendarEventEntity[];
      upcoming: CalendarEventEntity[];
    } = {
      today: [],
      tomorrow: [],
      thisWeek: [],
      upcoming: [],
    };

    sorted.forEach((ev) => {
      const d = new Date(ev.startTime);
      const dStr = d.toDateString();
      if (dStr === todayStr) {
        res.today.push(ev);
      } else if (dStr === tomorrowStr) {
        res.tomorrow.push(ev);
      } else if (d <= oneWeekLater) {
        res.thisWeek.push(ev);
      } else {
        res.upcoming.push(ev);
      }
    });

    return res;
  }, [events]);

  const sections = [
    { key: 'today', label: getUiExt(locale).today, items: grouped.today },
    { key: 'tomorrow', label: getUiExt(locale).tomorrow, items: grouped.tomorrow },
    { key: 'thisWeek', label: getUiExt(locale).thisWeek, items: grouped.thisWeek },
    { key: 'upcoming', label: getUiExt(locale).upcoming, items: grouped.upcoming },
  ];

  const isEmpty =
    grouped.today.length === 0 &&
    grouped.tomorrow.length === 0 &&
    grouped.thisWeek.length === 0 &&
    grouped.upcoming.length === 0;

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="small" color={MOBILE_PALETTE.accent} />
        <Text style={styles.loadingText}>
          {getUiExt(locale).loadingUpcomingEvents}
        </Text>
      </View>
    );
  }

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => fetchUpcoming(true)}
          tintColor={MOBILE_PALETTE.accent}
        />
      }
    >
      {isEmpty ? (
        <View style={styles.emptyContainer}>
          <CalendarDays size={42} color={MOBILE_PALETTE.textSubtle} />
          <Text style={styles.emptyTitle}>
            {getUiExt(locale).noUpcomingEventsYet}
          </Text>
          <Text style={styles.emptySubtitle}>
            {getUiExt(locale).createANewEventOr}
          </Text>
        </View>
      ) : (
        sections.map((sec) => {
          if (sec.items.length === 0) return null;
          return (
            <View key={sec.key} style={styles.sectionWrap}>
              <View style={styles.sectionHeaderRow}>
                <Sparkles size={14} color={MOBILE_PALETTE.accent} />
                <Text style={styles.sectionHeaderTitle}>{sec.label}</Text>
                <Text style={styles.sectionHeaderCount}>({sec.items.length})</Text>
              </View>

              {sec.items.map((ev) => {
                const startTime = new Date(ev.startTime);
                const timeStr = `${startTime.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })} · ${startTime.toLocaleDateString([], {
                  day: '2-digit',
                  month: '2-digit',
                })}`;

                const occKey = formatDateKey(startTime);
                const rawRsvps = (ev.rsvps || []).filter(
                  (r) => !r.occurrenceDate || r.occurrenceDate === occKey,
                );
                const dedupedMap = new Map<string, typeof rawRsvps[number]>();
                for (const r of rawRsvps) {
                  if (!r?.userId) continue;
                  const existing = dedupedMap.get(r.userId);
                  if (!existing || (r.occurrenceDate === occKey && existing.occurrenceDate !== occKey)) {
                    dedupedMap.set(r.userId, r);
                  }
                }
                const rsvps = Array.from(dedupedMap.values());
                const yesList = rsvps.filter((r) => r.status === EventRsvpStatus.YES);
                const maybeList = rsvps.filter((r) => r.status === EventRsvpStatus.MAYBE);
                const noList = rsvps.filter((r) => r.status === EventRsvpStatus.NO);

                const myRsvp = rsvps.find((r) => r.userId === user?.id)?.status;

                return (
                  <TouchableOpacity
                    key={ev.id}
                    style={[styles.card, ev.isCancelled && styles.cardCancelled]}
                    activeOpacity={0.7}
                    onPress={() => onSelectEvent(ev)}
                  >
                    {/* Header */}
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          {(ev.eventType || CalendarEventType.EVENT) === CalendarEventType.REMINDER ? (
                            <Bell size={14} color={MOBILE_PALETTE.primary} />
                          ) : (ev.eventType || CalendarEventType.EVENT) === CalendarEventType.ANNIVERSARY ? (
                            <Sparkles size={14} color={MOBILE_PALETTE.primary} />
                          ) : (
                            <CalendarDays size={14} color={MOBILE_PALETTE.primary} />
                          )}
                          <Text numberOfLines={1} style={[styles.cardTitle, { flex: 1 }]}>
                            {ev.eventTitle}
                          </Text>
                        </View>
                        {ev.isCancelled && (
                          <Text style={styles.cancelledBadge}>
                            {getUiExt(locale).cancelled}
                          </Text>
                        )}
                      </View>

                      {/* Share to Chat button */}
                      <TouchableOpacity
                        style={styles.shareBtn}
                        disabled={sharingEventId === ev.id}
                        onPress={() => handleShareToChat(ev.id)}
                      >
                        {sharingEventId === ev.id ? (
                          <ActivityIndicator size="small" color={MOBILE_PALETTE.accent} />
                        ) : (
                          <>
                            <MessageSquareShare size={13} color={MOBILE_PALETTE.accent} />
                            <Text style={styles.shareBtnText}>
                              {getUiExt(locale).shareToChat}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>

                    {/* Meta */}
                    <View style={styles.metaRow}>
                      <Clock size={12} color={MOBILE_PALETTE.accent} />
                      <Text style={styles.metaText}>{timeStr}</Text>
                    </View>

                    {ev.location ? (
                      <View style={styles.metaRow}>
                        <MapPin size={12} color={MOBILE_PALETTE.textMuted} />
                        <Text numberOfLines={1} style={styles.metaText}>
                          {ev.location}
                        </Text>
                      </View>
                    ) : null}

                    {/* RSVP Summary Pills & Avatars (Only for EVENT) */}
                    {(ev.eventType || CalendarEventType.EVENT) === CalendarEventType.EVENT && (
                    <>
                    <View style={styles.rsvpSummaryRow}>
                      <View style={styles.rsvpBadgesGroup}>
                        <View style={[styles.rsvpBadge, { backgroundColor: MOBILE_PALETTE.token_DCFCE7 }]}>
                          <Text style={[styles.rsvpBadgeText, { color: MOBILE_PALETTE.token_15803D }]}>
                            {yesList.length} {getUiExt(locale).going}
                          </Text>
                        </View>
                        {maybeList.length > 0 && (
                          <View style={[styles.rsvpBadge, { backgroundColor: MOBILE_PALETTE.token_FEF9C3 }]}>
                            <Text style={[styles.rsvpBadgeText, { color: MOBILE_PALETTE.token_A16207 }]}>
                              {maybeList.length} {getUiExt(locale).maybe3}
                            </Text>
                          </View>
                        )}
                        {noList.length > 0 && (
                          <View style={[styles.rsvpBadge, { backgroundColor: MOBILE_PALETTE.dangerBorder }]}>
                            <Text style={[styles.rsvpBadgeText, { color: MOBILE_PALETTE.token_B91C1C }]}>
                              {noList.length} {getUiExt(locale).busy}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Avatars */}
                      {yesList.length > 0 && (
                        <View style={styles.avatarStack}>
                          {yesList.slice(0, 3).map((r, i) => (
                            <Avatar
                              key={r.userId || i}
                              name={r.user?.profile?.displayName}
                              src={r.user?.profile?.avatarUrl}
                              size={22}
                              style={[styles.avatarWrap, { marginLeft: i === 0 ? 0 : -6 }]}
                            />
                          ))}
                        </View>
                      )}
                    </View>

                    {/* Quick RSVP buttons */}
                    <View style={styles.quickRsvpRow}>
                      <TouchableOpacity
                        style={[
                          styles.quickRsvpBtn,
                          myRsvp === EventRsvpStatus.YES && styles.quickRsvpBtnActiveYes,
                        ]}
                        onPress={() => handleRsvp(ev.id, EventRsvpStatus.YES)}
                      >
                        <Check
                          size={12}
                          color={myRsvp === EventRsvpStatus.YES ? MOBILE_PALETTE.white : MOBILE_PALETTE.token_15803D}
                        />
                        <Text
                          style={[
                            styles.quickRsvpBtnText,
                            myRsvp === EventRsvpStatus.YES
                              ? { color: MOBILE_PALETTE.white, fontWeight: '700' }
                              : { color: MOBILE_PALETTE.token_15803D },
                          ]}
                        >
                          {getUiExt(locale).going}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.quickRsvpBtn,
                          myRsvp === EventRsvpStatus.MAYBE && styles.quickRsvpBtnActiveMaybe,
                        ]}
                        onPress={() => handleRsvp(ev.id, EventRsvpStatus.MAYBE)}
                      >
                        <HelpCircle
                          size={12}
                          color={myRsvp === EventRsvpStatus.MAYBE ? MOBILE_PALETTE.white : MOBILE_PALETTE.warning}
                        />
                        <Text
                          style={[
                            styles.quickRsvpBtnText,
                            myRsvp === EventRsvpStatus.MAYBE
                              ? { color: MOBILE_PALETTE.white, fontWeight: '700' }
                              : { color: MOBILE_PALETTE.warning },
                          ]}
                        >
                          {getUiExt(locale).maybe3}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.quickRsvpBtn,
                          myRsvp === EventRsvpStatus.NO && styles.quickRsvpBtnActiveNo,
                        ]}
                        onPress={() => handleRsvp(ev.id, EventRsvpStatus.NO)}
                      >
                        <X
                          size={12}
                          color={myRsvp === EventRsvpStatus.NO ? MOBILE_PALETTE.white : MOBILE_PALETTE.token_B91C1C}
                        />
                        <Text
                          style={[
                            styles.quickRsvpBtnText,
                            myRsvp === EventRsvpStatus.NO
                              ? { color: MOBILE_PALETTE.white, fontWeight: '700' }
                              : { color: MOBILE_PALETTE.token_B91C1C },
                          ]}
                        >
                          {getUiExt(locale).busy}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    </>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })
      )}
    </ScrollView>
    <MobileRsvpScopeModal
      visible={pendingRsvp !== null}
      onClose={() => setPendingRsvp(null)}
      onSelectScope={handleSelectRsvpScope}
    />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: MOBILE_PALETTE.textMuted,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: MOBILE_PALETTE.textHeading,
  },
  emptySubtitle: {
    fontSize: 13,
    color: MOBILE_PALETTE.textMuted,
    textAlign: 'center',
    maxWidth: 260,
  },
  sectionWrap: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: MOBILE_PALETTE.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionHeaderCount: {
    fontSize: 12,
    color: MOBILE_PALETTE.textMuted,
    fontWeight: '600',
  },
  card: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
    shadowColor: MOBILE_PALETTE.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
    gap: 8,
  },
  cardCancelled: {
    opacity: 0.6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: MOBILE_PALETTE.textPrimary,
  },
  cancelledBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: MOBILE_PALETTE.danger,
    marginTop: 2,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.accentWash,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.accentBorder,
  },
  shareBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_PALETTE.accent,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    color: MOBILE_PALETTE.textSecondary,
    flex: 1,
  },
  rsvpSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MOBILE_PALETTE.surfaceSubtle,
  },
  rsvpBadgesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  rsvpBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rsvpBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    borderWidth: 1.5,
    borderColor: MOBILE_PALETTE.white,
  },
  quickRsvpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  quickRsvpBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: MOBILE_PALETTE.surfaceLight,
    borderWidth: 1,
    borderColor: MOBILE_PALETTE.borderLight,
  },
  quickRsvpBtnActiveYes: {
    backgroundColor: MOBILE_PALETTE.token_16A34A,
    borderColor: MOBILE_PALETTE.token_15803D,
  },
  quickRsvpBtnActiveMaybe: {
    backgroundColor: MOBILE_PALETTE.warning,
    borderColor: MOBILE_PALETTE.warning,
  },
  quickRsvpBtnActiveNo: {
    backgroundColor: MOBILE_PALETTE.dangerDark,
    borderColor: MOBILE_PALETTE.token_B91C1C,
  },
  quickRsvpBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
