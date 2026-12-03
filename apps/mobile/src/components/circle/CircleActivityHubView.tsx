import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image as RNImage,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import {
  Calendar,
  Clock,
  MapPin,
  Check,
  HelpCircle,
  X,
  Camera,
  MessageSquare,
  Vote,
  Sparkles,
  HeartHandshake,
  FileSpreadsheet,
  Navigation,
  ChevronRight,
  Image as ImageIcon,
  Plus,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Button } from '../common/Button';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import {
  getUpcomingCalendarEventsApi,
  respondCalendarEventRsvpApi,
  getPollsApi,
  votePollApi,
} from '../../services/circle-tools.service';
import {
  useCircleMomentsQuery,
  useChannelMessagesQuery,
} from '../../hooks/use-circle-queries';
import {
  CalendarEventEntity,
  GroupPollEntity,
  EventRsvpStatus,
  MessageEntity,
  MomentEntity,
} from '@circle/types';
import { getItem, setItem } from '../../services/storage';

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
  onOpenTool: (tool: ToolKey) => void;
  onOpenMoments: () => void;
  onOpenEventContext?: (eventId: string) => void;
  topPadding: number;
  bottomPadding: number;
}

export const CircleActivityHubView: React.FC<CircleActivityHubViewProps> = ({
  circleId,
  circleName,
  defaultChannelId,
  onOpenChat,
  onOpenTool,
  onOpenMoments,
  onOpenEventContext,
  topPadding,
  bottomPadding,
}) => {
  const { colors } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const { user } = useAuthStore();
  const currentUserId = user?.id;

  // 1. Block: Upcoming Event State
  const [upcomingEvents, setUpcomingEvents] = useState<CalendarEventEntity[]>([]);
  const [isLoadingEvent, setIsLoadingEvent] = useState(false);
  const [isEventLoadError, setIsEventLoadError] = useState(false);
  const [userRsvpStatus, setUserRsvpStatus] = useState<string | null>(null);
  const [isRsvping, setIsRsvping] = useState(false);
  const [hasRsvpError, setHasRsvpError] = useState(false);

  // 2. Block: Recent Moments Query
  const { data: moments = [], isLoading: isLoadingMoments } = useCircleMomentsQuery(circleId, true);
  const [unseenMomentsCount, setUnseenMomentsCount] = useState(0);
  const momentSeenAtStorageKey = `circle_home_moments_seen_at_${circleId}`;
  const latestMoment = useMemo(
    () =>
      moments.reduce(
        (latest: MomentEntity | null, moment: MomentEntity) =>
          !latest || Date.parse(moment.createdAt) > Date.parse(latest.createdAt)
            ? moment
            : latest,
        null,
      ),
    [moments],
  );
  const latestMomentTimestamp = latestMoment ? Date.parse(latestMoment.createdAt) : 0;

  useEffect(() => {
    if (!latestMomentTimestamp) return;

    let isMounted = true;
    const updateUnseenCount = async () => {
      try {
        const lastSeenValue = await getItem(momentSeenAtStorageKey);
        if (!isMounted) return;

        const lastSeenTimestamp = Number(lastSeenValue);
        if (!lastSeenValue || !Number.isFinite(lastSeenTimestamp)) {
          await setItem(momentSeenAtStorageKey, String(latestMomentTimestamp));
          return;
        }

        setUnseenMomentsCount(
          moments.filter(
            (moment: MomentEntity) =>
              moment.authorId !== currentUserId &&
              Date.parse(moment.createdAt) > lastSeenTimestamp,
          ).length,
        );
      } catch (error) {
        console.error('Failed to load Circle moment view state:', error);
      }
    };

    void updateUnseenCount();
    return () => {
      isMounted = false;
    };
  }, [circleId, currentUserId, latestMomentTimestamp, momentSeenAtStorageKey, moments]);

  const handleOpenMoments = async () => {
    if (latestMomentTimestamp) {
      try {
        await setItem(
          momentSeenAtStorageKey,
          String(latestMomentTimestamp),
        );
        setUnseenMomentsCount(0);
      } catch (error) {
        console.error('Failed to save Circle moment view state:', error);
      }
    }
    onOpenMoments();
  };

  // 3. Block: Chat Preview Query
  const { data: chatData, isLoading: isLoadingChat } = useChannelMessagesQuery(
    defaultChannelId || null,
  );
  const allMessages = useMemo(
    () => chatData?.pages.flatMap((page) => page.messages || []) ?? [],
    [chatData],
  );
  const recentMessages = allMessages.slice(0, 2);
  const unreadMessagesCount = currentUserId
    ? allMessages.filter((message: MessageEntity) => {
        const isIncoming = message.sender?.userId !== currentUserId;
        const hasReadReceipt =
          message.readers?.some((reader) => reader.userId === currentUserId) ||
          message.receipts?.some((receipt) => receipt.userId === currentUserId);
        return isIncoming && !message.deletedAt && !hasReadReceipt;
      }).length
    : 0;

  // 4. Block: Pending Polls State
  const [activePoll, setActivePoll] = useState<GroupPollEntity | null>(null);
  const [isLoadingPoll, setIsLoadingPoll] = useState(false);
  const [isPollLoadError, setIsPollLoadError] = useState(false);
  const [isVoting, setIsVoting] = useState(false);
  const [hasVoteError, setHasVoteError] = useState(false);

  // Load upcoming events
  const loadUpcomingEvents = useCallback(async () => {
    if (!circleId) return;
    try {
      setIsLoadingEvent(true);
      setIsEventLoadError(false);
      const data = await getUpcomingCalendarEventsApi(circleId);
      if (Array.isArray(data)) {
        setUpcomingEvents(data);
        const firstEvent = data[0];
        const myRsvp = firstEvent && currentUserId
          ? firstEvent.rsvps?.find(
            (r: any) => r.userId === currentUserId || r.creator?.userId === currentUserId,
          )
          : null;
        setUserRsvpStatus(myRsvp?.status ?? null);
      }
    } catch {
      setIsEventLoadError(true);
    } finally {
      setIsLoadingEvent(false);
    }
  }, [circleId, currentUserId]);

  // Load active polls
  const loadPolls = useCallback(async () => {
    if (!circleId) return;
    try {
      setIsLoadingPoll(true);
      setIsPollLoadError(false);
      const data = await getPollsApi(circleId);
      if (Array.isArray(data)) {
        const openPoll = data.find((p) => !p.isClosed);
        setActivePoll(openPoll || null);
      }
    } catch {
      setIsPollLoadError(true);
    } finally {
      setIsLoadingPoll(false);
    }
  }, [circleId]);

  useEffect(() => {
    loadUpcomingEvents();
    loadPolls();
  }, [loadUpcomingEvents, loadPolls]);

  // Handle inline RSVP
  const handleRsvp = async (status: EventRsvpStatus) => {
    if (!upcomingEvents[0] || isRsvping) return;
    Haptics.selectionAsync();
    const eventId = upcomingEvents[0].id;
    const prevStatus = userRsvpStatus;
    setUserRsvpStatus(status);
    setIsRsvping(true);
    setHasRsvpError(false);

    try {
      await respondCalendarEventRsvpApi(circleId, eventId, { status });
      await loadUpcomingEvents();
    } catch {
      setUserRsvpStatus(prevStatus);
      setHasRsvpError(true);
    } finally {
      setIsRsvping(false);
    }
  };

  // Handle inline Vote
  const handleVote = async (optionId: string) => {
    if (!activePoll || isVoting) return;
    Haptics.selectionAsync();
    setIsVoting(true);
    setHasVoteError(false);
    try {
      const updated = await votePollApi(circleId, activePoll.id, { optionId });
      if (updated) {
        setActivePoll(updated);
      }
    } catch {
      setHasVoteError(true);
      await loadPolls();
    } finally {
      setIsVoting(false);
    }
  };

  const nearestEvent = upcomingEvents[0] || null;

  const formatEventDay = (dateStr: string) =>
    new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(dateStr));
  const formatEventTime = (dateStr: string) =>
    new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
      timeStyle: 'short',
    }).format(new Date(dateStr));

  return (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContainer,
        {
          paddingTop: topPadding + 14,
          paddingBottom: bottomPadding + 88,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {isLoadingEvent && (
        <View style={[styles.hubBlockCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          <View style={styles.inlineStateRow}>
            <ActivityIndicator color={colors.primary} />
            <Text style={{ color: colors.subtle }}>{t.home.upcomingSectionTitle}</Text>
          </View>
        </View>
      )}
      {isEventLoadError && (
        <View style={[styles.hubBlockCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          <Text style={{ color: colors.danger }}>{t.collab.loadEventsError}</Text>
          <Button
            title={t.common.retry}
            onPress={() => void loadUpcomingEvents()}
            variant="outline"
            style={{ alignSelf: 'flex-start', minHeight: 44 }}
          />
        </View>
      )}
      {/* =========================================================================
          BLOCK 1: SỰ KIỆN SẮP DIỄN RA (RSVP TẠI CHỖ — ẨN HOÀN TOÀN KHI RỖNG)
         ========================================================================= */}
      {nearestEvent && (
        <View
          style={[
            styles.hubBlockCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
            },
          ]}
        >
          <View style={styles.blockHeaderRow}>
            <View style={styles.blockTitleWithIcon}>
              <View style={[styles.blockIconBubble, { backgroundColor: `${colors.primary}18` }]}>
                <Calendar size={15} color={colors.primary} />
              </View>
              <Text style={[styles.blockTitleText, { color: colors.text }]}>
                {t.home.upcomingSectionTitle}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onOpenTool('calendar')}
              style={styles.blockSeeAllBtn}
            >
              <Text style={[styles.blockSeeAllText, { color: colors.primary }]}>
                {t.home.upcomingEventsTitle}
              </Text>
              <ChevronRight size={13} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onOpenTool('calendar')}
            style={styles.eventSummary}
          >
            <View style={[styles.eventDateMark, { backgroundColor: `${colors.primary}14` }]}>
              <Calendar size={16} color={colors.primary} />
              <Text style={[styles.eventDateMarkText, { color: colors.primary }]} numberOfLines={2}>
                {formatEventDay(nearestEvent.startTime)}
              </Text>
            </View>
            <View style={styles.eventSummaryText}>
              <Text style={[styles.eventHeadline, { color: colors.text }]} numberOfLines={2}>
                {nearestEvent.eventTitle || (nearestEvent as any).title}
              </Text>
              {nearestEvent.location ? (
                <View style={styles.eventLocationRow}>
                  <MapPin size={12} color={colors.primary} />
                  <Text style={[styles.eventLocationText, { color: colors.subtle }]} numberOfLines={1}>
                    {nearestEvent.location}
                  </Text>
                </View>
              ) : null}
              <View style={styles.eventTimeRow}>
                <Clock size={12} color={colors.primary} />
                <Text style={[styles.timePillText, { color: colors.subtle }]} numberOfLines={1}>
                  {formatEventTime(nearestEvent.startTime)}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Interactive Inline RSVP Buttons (Thao tác ngay trên block) */}
          <View style={[styles.rsvpActionRow, { borderColor: colors.hairline }]}>
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isRsvping}
              accessibilityRole="button"
              accessibilityLabel={t.collab.rsvpGoing}
              accessibilityState={{ disabled: isRsvping, selected: userRsvpStatus === EventRsvpStatus.YES }}
              onPress={() => handleRsvp(EventRsvpStatus.YES)}
              style={[
                styles.rsvpBtn,
                userRsvpStatus === EventRsvpStatus.YES
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.wash, borderColor: colors.hairline },
              ]}
            >
              <Check
                size={13}
                color={userRsvpStatus === EventRsvpStatus.YES ? colors.onPrimary : colors.primary}
              />
              <Text
                style={[
                  styles.rsvpBtnText,
                  { color: userRsvpStatus === EventRsvpStatus.YES ? colors.onPrimary : colors.text },
                ]}
              >
                {t.collab.rsvpGoing}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isRsvping}
              accessibilityRole="button"
              accessibilityLabel={t.collab.rsvpMaybe}
              accessibilityState={{ disabled: isRsvping, selected: userRsvpStatus === EventRsvpStatus.MAYBE }}
              onPress={() => handleRsvp(EventRsvpStatus.MAYBE)}
              style={[
                styles.rsvpBtn,
                userRsvpStatus === EventRsvpStatus.MAYBE
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.wash, borderColor: colors.hairline },
              ]}
            >
              <HelpCircle
                size={13}
                color={userRsvpStatus === EventRsvpStatus.MAYBE ? colors.onPrimary : colors.primary}
              />
              <Text
                style={[
                  styles.rsvpBtnText,
                  { color: userRsvpStatus === EventRsvpStatus.MAYBE ? colors.onPrimary : colors.text },
                ]}
              >
                {t.collab.rsvpMaybe}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isRsvping}
              accessibilityRole="button"
              accessibilityLabel={t.collab.rsvpDeclined}
              accessibilityState={{ disabled: isRsvping, selected: userRsvpStatus === EventRsvpStatus.NO }}
              onPress={() => handleRsvp(EventRsvpStatus.NO)}
              style={[
                styles.rsvpBtn,
                userRsvpStatus === EventRsvpStatus.NO
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.wash, borderColor: colors.hairline },
              ]}
            >
              <X
                size={13}
                color={userRsvpStatus === EventRsvpStatus.NO ? colors.onPrimary : colors.primary}
              />
              <Text
                style={[
                  styles.rsvpBtnText,
                  { color: userRsvpStatus === EventRsvpStatus.NO ? colors.onPrimary : colors.text },
                ]}
              >
                {t.collab.rsvpDeclined}
              </Text>
            </TouchableOpacity>
          </View>
          {hasRsvpError && (
            <Text style={{ color: colors.danger }}>{t.collab.rsvpUpdateError}</Text>
          )}
        </View>
      )}

      <View style={styles.bentoGrid}>
        {/* Block 2: Latest Moment preview */}
        <View
          style={[
            styles.hubBlockCard,
            styles.bentoMomentCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
            },
          ]}
        >
          <View style={styles.blockHeaderRow}>
            <View style={styles.blockTitleWithIcon}>
              <View style={[styles.blockIconBubble, { backgroundColor: `${colors.primary}18` }]}>
                <Camera size={15} color={colors.primary} />
              </View>
              <Text style={[styles.blockTitleText, { color: colors.text }]}>
                {t.moments.title}
              </Text>
              {unseenMomentsCount > 0 && (
                <View style={[styles.activityCountBadge, { backgroundColor: `${colors.primary}18` }]}>
                  <Text style={[styles.activityCountText, { color: colors.primary }]}>
                    {t.common.newCount.replace('{count}', String(unseenMomentsCount))}
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => void handleOpenMoments()}
              style={styles.blockSeeAllBtn}
            >
              <Text style={[styles.blockSeeAllText, { color: colors.primary }]}>
                {t.common.all}
              </Text>
              <ChevronRight size={13} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {isLoadingMoments ? (
            <View style={[styles.momentLoading, { backgroundColor: colors.wash }]}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => void handleOpenMoments()}
              accessibilityRole="button"
              accessibilityLabel={t.moments.title}
              style={[styles.featuredMoment, { backgroundColor: colors.wash }]}
            >
              {latestMoment?.photoUrl ? (
                <RNImage
                  source={{ uri: latestMoment.photoUrl }}
                  style={styles.featuredMomentImage}
                />
              ) : (
                <View style={[styles.featuredMomentImage, styles.momentEmptyPreview]}>
                  <Camera size={28} color={colors.primary} />
                  <Text
                    style={[styles.momentEmptyText, { color: colors.subtle }]}
                    numberOfLines={2}
                  >
                    {t.moments.emptyCircleTitle}
                  </Text>
                </View>
              )}
              {latestMoment && (
                <View style={[styles.featuredMomentCaption, { backgroundColor: colors.sheetBg }]}>
                  <Text
                    style={[styles.featuredMomentAuthor, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {latestMoment.author?.profile?.displayName || t.chat.defaultMemberName}
                  </Text>
                  <Text
                    style={[styles.featuredMomentText, { color: colors.subtle }]}
                    numberOfLines={1}
                  >
                    {latestMoment.caption || t.moments.title}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          <View style={styles.momentFooter}>
            <Text style={[styles.momentCountText, { color: colors.subtle }]} numberOfLines={1}>
              {moments.length}{' '}
              {t.moments.title.toLocaleLowerCase(locale === 'vi' ? 'vi-VN' : 'en-US')}
            </Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => void handleOpenMoments()}
              style={[styles.addMomentButton, { backgroundColor: `${colors.primary}14` }]}
            >
              <Plus size={15} color={colors.primary} />
              <Text style={[styles.addMomentText, { color: colors.primary }]}>
                {t.moments.addMoment}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Block 3: Recent chat preview */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={onOpenChat}
          style={[
            styles.hubBlockCard,
            styles.bentoChatCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
            },
          ]}
        >
        <View style={styles.blockHeaderRow}>
          <View style={styles.blockTitleWithIcon}>
            <View style={[styles.blockIconBubble, { backgroundColor: `${colors.primary}18` }]}>
              <MessageSquare size={15} color={colors.primary} />
            </View>
            <Text style={[styles.blockTitleText, { color: colors.text }]}>
              {t.chat.title}
            </Text>
            {unreadMessagesCount > 0 && (
              <View style={[styles.activityCountBadge, { backgroundColor: `${colors.primary}18` }]}>
                <Text style={[styles.activityCountText, { color: colors.primary }]}>
                  {unreadMessagesCount}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.blockSeeAllBtn}>
            <Text style={[styles.blockSeeAllText, { color: colors.primary }]}>
              {t.nav.chatChannels}
            </Text>
            <ChevronRight size={13} color={colors.primary} />
          </View>
        </View>

        {/* Recent messages and server read receipts */}
        {isLoadingChat ? (
          <View style={styles.chatLoading}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : recentMessages.length > 0 ? (
          <View style={styles.chatPreviewStack}>
            {recentMessages.map((msg: any) => {
              const senderName =
                msg.sender?.user?.profile?.displayName ||
                msg.sender?.nickname ||
                msg.sender?.user?.email?.split('@')[0] ||
                t.chat.defaultMemberName;
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.chatPreviewMessage,
                    { backgroundColor: colors.wash },
                  ]}
                >
                  <Text style={[styles.miniChatAuthor, { color: colors.primary }]} numberOfLines={1}>
                    {senderName}
                  </Text>
                  <Text style={[styles.miniChatContent, { color: colors.text }]} numberOfLines={2}>
                    {msg.content?.startsWith('[')
                      ? t.chat.sharedContentPreview
                      : msg.content || t.chat.fileSelectedPrefix}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={[styles.chatEmptyState, { backgroundColor: colors.wash }]}>
            <MessageSquare size={17} color={colors.subtle} />
            <Text style={[styles.chatEmptyText, { color: colors.subtle }]} numberOfLines={2}>
              {t.chat.noMessagesYet}
            </Text>
          </View>
        )}

        <View style={styles.chatFooter}>
          <Text style={[styles.chatUnreadHint, { color: colors.subtle }]} numberOfLines={1}>
            {unreadMessagesCount > 0
              ? t.common.unreadCount.replace('{count}', String(unreadMessagesCount))
              : t.hub.openFullChat}
          </Text>
          <View style={[styles.chatOpenIcon, { backgroundColor: colors.primary }]}>
            <ChevronRight size={15} color={colors.onPrimary} />
          </View>
        </View>
      </TouchableOpacity>

      {/* =========================================================================
          BLOCK 4: BỎ PHIẾU ĐANG CHỜ (BẦU TRỰC TIẾP TẠI CHỖ — ẨN KHI RỖNG)
         ========================================================================= */}
      {(isLoadingPoll || isPollLoadError) && (
        <View style={[styles.hubBlockCard, styles.bentoPollCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          {isLoadingPoll ? (
            <View style={styles.inlineStateRow}>
              <ActivityIndicator color={colors.primary} />
              <Text style={{ color: colors.subtle }}>{t.collab.pollTitle}</Text>
            </View>
          ) : (
            <>
              <Text style={{ color: colors.danger }}>{t.collab.loadPollsError}</Text>
              <Button
                title={t.common.retry}
                onPress={() => void loadPolls()}
                variant="outline"
                style={{ alignSelf: 'flex-start', minHeight: 44 }}
              />
            </>
          )}
        </View>
      )}
      {activePoll && (
        <View
          style={[
            styles.hubBlockCard,
            styles.bentoPollCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
            },
          ]}
        >
          <View style={styles.blockHeaderRow}>
            <View style={styles.blockTitleWithIcon}>
              <View style={[styles.blockIconBubble, { backgroundColor: `${colors.primary}18` }]}>
                <Vote size={15} color={colors.primary} />
              </View>
              <Text style={[styles.blockTitleText, { color: colors.text }]}>
                {t.collab.pollTitle}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onOpenTool('poll')}
              style={styles.blockSeeAllBtn}
            >
              <Text style={[styles.blockSeeAllText, { color: colors.sage }]}>
                {t.common.all}
              </Text>
              <ChevronRight size={13} color={colors.sage} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.pollQuestionTitle, { color: colors.text }]}>
            {activePoll.question}
          </Text>

          {/* Inline Voting Options */}
          <View style={styles.pollOptionsContainer}>
            {activePoll.options?.slice(0, 3).map((opt: any, idx: number) => {
              const voteCount = opt.voteCount || (opt.votes ? opt.votes.length : 0);
              const totalVotes = activePoll.totalVotes || 1;
              const pct = Math.round((voteCount / totalVotes) * 100) || 0;
              const hasVotedThis =
                activePoll.userVotedOptionId === opt.id ||
                (activePoll.userVotedOptionIds && activePoll.userVotedOptionIds.includes(opt.id)) ||
                opt.hasVoted ||
                (opt.votes && opt.votes.some((v: any) => v.member?.userId === currentUserId || v.userId === currentUserId));

              return (
                <TouchableOpacity
                  key={opt.id || idx}
                  activeOpacity={0.8}
                  onPress={() => handleVote(opt.id)}
                  style={[
                    styles.pollOptionBtn,
                    {
                      backgroundColor: hasVotedThis ? `${colors.primary}20` : colors.wash,
                      borderColor: hasVotedThis ? colors.primary : colors.hairline,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.pollProgressFill,
                      {
                        width: `${pct}%`,
                        backgroundColor: `${colors.primary}25`,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.pollOptionLabel,
                      {
                        color: hasVotedThis ? colors.sage : colors.text,
                        fontWeight: hasVotedThis ? '700' : '500',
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
          {hasVoteError && (
            <Text style={{ color: colors.danger }}>{t.collab.votePollError}</Text>
          )}
        </View>
      )}
      </View>

      {/* =========================================================================
          BLOCK 5: TIỆN ÍCH NHÓM (LƯỚI CÔNG CỤ HOẠT ĐỘNG)
         ========================================================================= */}
      <View
        style={[
          styles.hubBlockCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.hairline,
          },
        ]}
      >
        <View style={styles.blockHeaderRow}>
          <View style={styles.blockTitleWithIcon}>
            <View style={[styles.blockIconBubble, { backgroundColor: `${colors.primary}18` }]}>
              <Sparkles size={15} color={colors.warning} />
            </View>
            <Text style={[styles.blockTitleText, { color: colors.text }]}>
              {t.nav.groupTools}
            </Text>
          </View>
        </View>

        <View style={styles.toolsShortcutGrid}>
          {/* Lịch & Sự kiện */}
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => onOpenTool('calendar')}
            style={[styles.toolGridItem, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
          >
            <View style={[styles.toolIconFrame, { backgroundColor: `${colors.primary}18` }]}>
              <Calendar size={18} color={colors.sage} />
            </View>
            <Text style={[styles.toolGridLabel, { color: colors.text }]}>
              {locale === 'vi' ? 'Lịch nhóm' : 'Calendar'}
            </Text>
          </TouchableOpacity>

          {/* Bảng Kế hoạch */}
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => onOpenTool('planning')}
            style={[styles.toolGridItem, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
          >
            <View style={[styles.toolIconFrame, { backgroundColor: `${colors.primary}18` }]}>
              <FileSpreadsheet size={18} color={colors.sage} />
            </View>
            <Text style={[styles.toolGridLabel, { color: colors.text }]}>
              {t.nav.planningSheet}
            </Text>
          </TouchableOpacity>

          {/* Bình chọn */}
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => onOpenTool('poll')}
            style={[styles.toolGridItem, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
          >
            <View style={[styles.toolIconFrame, { backgroundColor: `${colors.primary}18` }]}>
              <Vote size={18} color={colors.sage} />
            </View>
            <Text style={[styles.toolGridLabel, { color: colors.text }]}>
              {t.nav.groupPoll}
            </Text>
          </TouchableOpacity>

          {/* Vị trí */}
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => onOpenTool('location')}
            style={[styles.toolGridItem, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
          >
            <View style={[styles.toolIconFrame, { backgroundColor: `${colors.primary}18` }]}>
              <Navigation size={18} color={colors.sage} />
            </View>
            <Text style={[styles.toolGridLabel, { color: colors.text }]}>
              {t.nav.liveLocation}
            </Text>
          </TouchableOpacity>

          {/* Album */}
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => onOpenTool('album')}
            style={[styles.toolGridItem, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
          >
            <View style={[styles.toolIconFrame, { backgroundColor: `${colors.primary}18` }]}>
              <ImageIcon size={18} color={colors.sage} />
            </View>
            <Text style={[styles.toolGridLabel, { color: colors.text }]}>
              {t.nav.photoAlbum}
            </Text>
          </TouchableOpacity>

          {/* Điều muốn nói */}
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => onOpenTool('anonymous')}
            style={[styles.toolGridItem, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
          >
            <View style={[styles.toolIconFrame, { backgroundColor: `${colors.coral}18` }]}>
              <HeartHandshake size={18} color={colors.coral} />
            </View>
            <Text style={[styles.toolGridLabel, { color: colors.text }]}>
              {t.nav.reflectionMailbox}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContainer: {
    paddingHorizontal: 16,
    gap: 14,
  },
  bentoGrid: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  bentoMomentCard: {
    width: '100%',
  },
  bentoChatCard: {
    width: '100%',
  },
  bentoPollCard: {
    width: '100%',
  },
  hubBlockCard: {
    padding: 14,
    borderRadius: 24,
    borderWidth: 1,
    gap: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 6,
    elevation: 1,
  },
  blockHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  blockTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  blockIconBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockTitleText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  timePillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  blockSeeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  blockSeeAllText: {
    fontSize: 12,
    fontWeight: '600',
  },
  eventHeadline: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  eventSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 2,
  },
  eventDateMark: {
    width: 76,
    minHeight: 76,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    gap: 6,
  },
  eventDateMarkText: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  eventSummaryText: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  eventTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  eventLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  eventLocationText: {
    fontSize: 12,
    fontWeight: '500',
  },
  rsvpActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rsvpBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
  },
  rsvpBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  activityCountBadge: {
    minHeight: 22,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: 11,
  },
  activityCountText: {
    fontSize: 10,
    fontWeight: '700',
  },
  featuredMoment: {
    height: 184,
    borderRadius: 18,
    overflow: 'hidden',
  },
  featuredMomentImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
  },
  momentEmptyPreview: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
  },
  momentEmptyText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  featuredMomentCaption: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  featuredMomentAuthor: {
    fontSize: 12,
    fontWeight: '700',
  },
  featuredMomentText: {
    fontSize: 11,
    marginTop: 2,
  },
  momentLoading: {
    height: 184,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  momentFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  momentCountText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  addMomentButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  addMomentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  inlineStateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chatPreviewStack: {
    gap: 8,
  },
  chatPreviewMessage: {
    gap: 3,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
  },
  miniChatAuthor: {
    fontSize: 11,
    fontWeight: '700',
  },
  miniChatContent: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
  chatLoading: {
    minHeight: 104,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatEmptyState: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 14,
  },
  chatEmptyText: {
    fontSize: 12,
    flex: 1,
  },
  chatFooter: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  chatUnreadHint: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  chatOpenIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pollQuestionTitle: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  pollOptionsContainer: {
    gap: 8,
  },
  pollOptionBtn: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  pollProgressFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  pollOptionLabel: {
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  pollOptionPct: {
    fontSize: 12,
    fontWeight: '700',
  },
  toolsShortcutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  toolGridItem: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  toolIconFrame: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolGridLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
});
