import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Bell,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  HelpCircle,
  MapPin,
  Repeat,
  Sparkles,
  Users,
  X,
} from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  CalendarEventEntity,
  CalendarEventType,
  EventRsvpStatus,
} from '@circle/types';
import {
  formatDateKey,
  formatRecurrenceSummary,
  getUiExt,
  parseEventRecurrence,
} from '@circle/shared';
import { Text } from '../ui/UserTypography';
import { Avatar } from '../ui/Avatar';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import {
  executeScopedEventRsvp,
  isRecurringCalendarEvent,
  MobileRsvpScopeModal,
  RsvpRecurrenceScope,
} from './MobileRsvpScopeModal';
import { useCalendarEventDetailQuery } from '../../hooks/use-circle-queries';
import { respondCalendarEventRsvpApi } from '../../services/circle-tools.service';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { MOBILE_PALETTE } from '../../constants/theme';
import {
  enqueueOfflineMutation,
  isNetworkOrOfflineError,
} from '../../services/offline-outbox';

export interface MobileGlobalEventDetailTarget {
  event: CalendarEventEntity & {
    circleId: string;
    circleName?: string;
    circleAvatarUrl?: string | null;
  };
}

interface MobileEventDetailSheetProps {
  target: MobileGlobalEventDetailTarget | null;
  onClose: () => void;
  onOpenInCalendar?: (circleId: string, eventId: string, eventStart?: string) => void;
}

function extractLocationUrl(loc?: string | null): string | null {
  if (!loc) return null;
  const match = loc.match(
    /(https?:\/\/[^\s]+|(?:meet\.google\.com|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps)\/[^\s]+)/i,
  );
  if (!match) return null;
  return match[0].startsWith('http') ? match[0] : `https://${match[0]}`;
}

function cleanLocationText(loc?: string | null, locale: 'vi' | 'en' = 'vi'): string {
  if (!loc) return '';
  const cleaned = loc
    .replace(/https?:\/\/[^\s]+/g, '')
    .trim();
  let end = cleaned.length;
  while (end > 0 && '-–—: \t\r\n'.includes(cleaned.charAt(end - 1))) end--;
  const trimmed = cleaned.slice(0, end).trim();
  if (!trimmed) {
    if (/meet\.google\.com/i.test(loc)) return 'Google Meet';
    if (/zoom\.us/i.test(loc)) return 'Zoom Meeting';
    if (/maps/i.test(loc)) return getUiExt(locale).mapLocation;
    return getUiExt(locale).viewLink;
  }
  return trimmed;
}

function formatEventRange(
  startStr: string,
  endStr: string | null | undefined,
  locale: 'vi' | 'en',
): string {
  const start = new Date(startStr);
  if (Number.isNaN(start.getTime())) return '';
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const timeFmt = new Intl.DateTimeFormat(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const startTimeText = timeFmt.format(start);
  const startDateText = `${start.getDate()}/${start.getMonth() + 1}/${start.getFullYear()}`;
  if (!endStr) {
    return `${startTimeText} · ${startDateText}`;
  }
  const end = new Date(endStr);
  if (Number.isNaN(end.getTime())) {
    return `${startTimeText} · ${startDateText}`;
  }
  const endTimeText = timeFmt.format(end);
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();
  if (sameDay) {
    return `${startTimeText} - ${endTimeText} · ${startDateText}`;
  }
  const endDateText = `${end.getDate()}/${end.getMonth() + 1}/${end.getFullYear()}`;
  return `${startTimeText} ${startDateText} - ${endTimeText} ${endDateText}`;
}

export const MobileEventDetailSheet: React.FC<MobileEventDetailSheetProps> = ({
  target,
  onClose,
  onOpenInCalendar,
}) => {
  const colors = useThemeStore((s) => s.colors);
  const isDark = useThemeStore((s) => s.resolvedTheme) === 'dark';
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();

  const baseEvent = target?.event ?? null;
  const circleId = baseEvent?.circleId ?? '';
  const eventId = baseEvent?.id ?? '';

  const { data: detailData } = useCalendarEventDetailQuery(
    circleId,
    eventId,
    Boolean(baseEvent && circleId && eventId),
  );

  const mergedEvent = React.useMemo(() => detailData
    ? {
        ...detailData,
        ...baseEvent,
        creator: detailData.creator ?? baseEvent?.creator,
        rsvps: detailData.rsvps ?? baseEvent?.rsvps,
        description: detailData.description ?? baseEvent?.description,
        location: detailData.location ?? baseEvent?.location,
      }
    : baseEvent, [baseEvent, detailData]);

  const [myStatus, setMyStatus] = useState<EventRsvpStatus | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [pendingScopeStatus, setPendingScopeStatus] = useState<EventRsvpStatus | null>(null);

  useEffect(() => {
    if (!mergedEvent || !currentUserId) {
      setMyStatus(null);
      return;
    }
    const mine = mergedEvent.rsvps?.find(
      (r: any) =>
        r.userId === currentUserId ||
        r.user?.id === currentUserId ||
        r.creator?.userId === currentUserId,
    );
    setMyStatus((mine?.status as EventRsvpStatus) ?? null);
  }, [mergedEvent, currentUserId]);

  const executeRsvp = async (status: EventRsvpStatus, scope?: RsvpRecurrenceScope) => {
    if (!mergedEvent || !circleId || isBusy) return;
    const prev = myStatus;
    setMyStatus(status);
    setIsBusy(true);
    try {
      const occDate = mergedEvent.startTime
        ? formatDateKey(new Date(mergedEvent.startTime))
        : undefined;
      if (scope) {
        await executeScopedEventRsvp({
          circleId,
          event: mergedEvent,
          status,
          scope,
          occDate: new Date(mergedEvent.startTime),
        });
      } else {
        await respondCalendarEventRsvpApi(circleId, mergedEvent.id, {
          status,
          occurrenceDate: occDate,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['mobile-home-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['circle-hub', circleId, 'events'] });
      void queryClient.invalidateQueries({
        queryKey: ['circle-calendar-event-detail', circleId, mergedEvent.id],
      });
    } catch (err) {
      if (isNetworkOrOfflineError(err) && !scope) {
        const occDate = mergedEvent.startTime
          ? formatDateKey(new Date(mergedEvent.startTime))
          : undefined;
        void enqueueOfflineMutation({
          kind: 'event_rsvp',
          circleId,
          eventId: mergedEvent.id,
          payload: { status, occurrenceDate: occDate },
        }).catch(() => {});
      } else {
        setMyStatus(prev);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const eventType =
    ((mergedEvent as any)?.eventType as CalendarEventType) || CalendarEventType.EVENT;
  const isEventEnded = Boolean(
    mergedEvent &&
      (mergedEvent.endTime
        ? new Date(mergedEvent.endTime).getTime()
        : new Date(mergedEvent.startTime).getTime()) < Date.now(),
  );
  const isRsvpLocked = Boolean(mergedEvent?.isCancelled || isEventEnded);

  const handleRsvpPress = (status: EventRsvpStatus) => {
    if (!mergedEvent || isBusy || isRsvpLocked) return;
    void Haptics.selectionAsync();
    if (isRecurringCalendarEvent(mergedEvent.description)) {
      setPendingScopeStatus(status);
      return;
    }
    void executeRsvp(status);
  };
  const { cleanDesc, recurrenceConfig } = parseEventRecurrence(mergedEvent?.description);
  const hasRecurrence = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');
  const yesCount =
    mergedEvent?.rsvps?.filter((r) => r.status === EventRsvpStatus.YES).length ?? 0;
  const maybeCount =
    mergedEvent?.rsvps?.filter((r) => r.status === EventRsvpStatus.MAYBE).length ?? 0;
  const noCount =
    mergedEvent?.rsvps?.filter((r) => r.status === EventRsvpStatus.NO).length ?? 0;

  return (
    <>
      <MobileUtilitySheetModal
        visible={Boolean(target)}
        title={t.collab.calendarTitle}
        onClose={onClose}
        heightPreset="full"
        scrollable
      >
        {mergedEvent ? (
          <View style={styles.container}>
            {/* Circle badge */}
            {baseEvent?.circleName ? (
              <View style={[styles.circleBadge, { backgroundColor: colors.wash }]}>
                <Avatar
                  name={baseEvent.circleName}
                  src={baseEvent.circleAvatarUrl}
                  size={20}
                  variant="circle"
                />
                <Text
                  style={[styles.circleBadgeText, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {baseEvent.circleName}
                </Text>
              </View>
            ) : null}

            {/* Title */}
            <View style={styles.titleRow}>
              {eventType === CalendarEventType.REMINDER ? (
                <Bell size={18} color={colors.primary} />
              ) : eventType === CalendarEventType.ANNIVERSARY ? (
                <Sparkles size={18} color={colors.primary} />
              ) : (
                <Calendar size={18} color={colors.primary} />
              )}
              <Text style={[styles.titleText, { color: colors.text }]}>
                {(mergedEvent as any).title || mergedEvent.eventTitle}
              </Text>
            </View>

            {/* Creator */}
            {mergedEvent.creator?.user ? (
              <View style={styles.metaRow}>
                <Avatar
                  src={mergedEvent.creator.user.profile?.avatarUrl}
                  name={
                    mergedEvent.creator.user.profile?.displayName ||
                    getUiExt(locale).member
                  }
                  size={20}
                />
                <Text style={[styles.metaText, { color: colors.subtle }]}>
                  {t.collab.calendarCreatorLabel.replace(
                    '{name}',
                    mergedEvent.creator.user.profile?.displayName ||
                      getUiExt(locale).member,
                  )}
                </Text>
              </View>
            ) : null}

            {/* Info Card */}
            <View
              style={[
                styles.infoCard,
                { backgroundColor: colors.surface, borderColor: colors.hairline },
              ]}
            >
              {/* Time */}
              <View style={styles.infoRow}>
                <Clock size={16} color={colors.primary} />
                <Text style={[styles.infoText, { color: colors.text }]}>
                  {formatEventRange(mergedEvent.startTime, mergedEvent.endTime, locale)}
                </Text>
              </View>

              {/* Location */}
              {mergedEvent.location ? (
                <TouchableOpacity
                  activeOpacity={0.75}
                  style={[styles.infoRow, styles.infoRowDivider, { borderTopColor: colors.hairline }]}
                  onPress={() => {
                    const url = extractLocationUrl(mergedEvent.location);
                    const targetUrl =
                      url ||
                      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        mergedEvent.location!,
                      )}`;
                    Linking.openURL(targetUrl).catch(() => {});
                  }}
                >
                  <MapPin size={16} color={MOBILE_PALETTE.warningDark} />
                  <Text
                    style={[styles.infoText, { color: colors.primary, flex: 1 }]}
                    numberOfLines={2}
                  >
                    {cleanLocationText(mergedEvent.location, locale)}
                  </Text>
                  <ChevronRight size={15} color={colors.subtle} />
                </TouchableOpacity>
              ) : null}

              {/* Recurrence */}
              {hasRecurrence && recurrenceConfig ? (
                <View
                  style={[
                    styles.infoRow,
                    styles.infoRowDivider,
                    { borderTopColor: colors.hairline },
                  ]}
                >
                  <Repeat size={16} color={colors.subtle} />
                  <Text style={[styles.infoText, { color: colors.subtle }]}>
                    {formatRecurrenceSummary(recurrenceConfig)}
                  </Text>
                </View>
              ) : null}

              {/* RSVP Summary */}
              {eventType === CalendarEventType.EVENT ? (
                <View
                  style={[
                    styles.infoRow,
                    styles.infoRowDivider,
                    { borderTopColor: colors.hairline },
                  ]}
                >
                  <Users size={16} color={colors.subtle} />
                  <Text style={[styles.infoText, { color: colors.subtle }]}>
                    {`${t.collab.rsvpGoing}: ${yesCount} · ${t.collab.rsvpMaybe}: ${maybeCount} · ${t.collab.rsvpDeclined}: ${noCount}`}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Description */}
            {cleanDesc ? (
              <View
                style={[
                  styles.descBox,
                  { backgroundColor: colors.wash, borderColor: colors.hairline },
                ]}
              >
                <Text style={[styles.descText, { color: colors.text }]}>{cleanDesc}</Text>
              </View>
            ) : null}

            {/* Inline RSVP */}
            {eventType === CalendarEventType.EVENT ? (
              <View style={styles.rsvpRow}>
                {[
                  {
                    status: EventRsvpStatus.YES,
                    label: t.collab.rsvpGoing,
                    Icon: Check,
                    activeBg: colors.success,
                    activeBorder: colors.success,
                    idleTint: colors.success,
                  },
                  {
                    status: EventRsvpStatus.MAYBE,
                    label: t.collab.rsvpMaybe,
                    Icon: HelpCircle,
                    activeBg: colors.warning,
                    activeBorder: colors.warning,
                    idleTint: colors.warning,
                  },
                  {
                    status: EventRsvpStatus.NO,
                    label: t.collab.rsvpDeclined,
                    Icon: X,
                    activeBg: colors.danger,
                    activeBorder: colors.danger,
                    idleTint: colors.danger,
                  },
                ].map(({ status, label, Icon, activeBg, activeBorder, idleTint }) => {
                  const selected = myStatus === status;
                  const selectedFg = isDark ? colors.onPrimary : MOBILE_PALETTE.white;
                  return (
                    <TouchableOpacity
                      key={status}
                      activeOpacity={0.82}
                      disabled={isBusy || isRsvpLocked}
                      accessibilityRole="button"
                      accessibilityLabel={label}
                      accessibilityState={{ selected, disabled: isBusy || isRsvpLocked }}
                      onPress={() => handleRsvpPress(status)}
                      style={[
                        styles.rsvpChip,
                        selected
                          ? { backgroundColor: activeBg, borderColor: activeBorder }
                          : { backgroundColor: colors.wash, borderColor: colors.hairline },
                      ]}
                    >
                      <Icon
                        size={13}
                        color={selected ? selectedFg : idleTint}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.rsvpChipText,
                          { color: selected ? selectedFg : colors.text },
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {/* Optional link to jump to group calendar */}
            {onOpenInCalendar ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  void Haptics.selectionAsync();
                  onClose();
                  onOpenInCalendar(circleId, mergedEvent.id, mergedEvent.startTime);
                }}
                style={[
                  styles.openCalendarBtn,
                  { backgroundColor: colors.wash, borderColor: colors.hairline },
                ]}
              >
                <ExternalLink size={14} color={colors.primary} />
                <Text style={[styles.openCalendarText, { color: colors.primary }]}>
                  {getUiExt(locale).viewEventDetails}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </MobileUtilitySheetModal>

      <MobileRsvpScopeModal
        visible={Boolean(pendingScopeStatus)}
        onClose={() => setPendingScopeStatus(null)}
        onSelectScope={(scope) => {
          const next = pendingScopeStatus;
          setPendingScopeStatus(null);
          if (next) {
            void executeRsvp(next, scope);
          }
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingBottom: 8,
  },
  circleBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  circleBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    maxWidth: 220,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  infoRowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  infoText: {
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 19,
  },
  descBox: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  descText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  rsvpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rsvpChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  rsvpChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  openCalendarBtn: {
    minHeight: 42,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  openCalendarText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
