import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import * as Haptics from 'expo-haptics';
import { Check, Lock, AlertCircle, ChevronDown, ChevronUp, Plus, X } from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { getPollApi, votePollApi, addPollOptionApi } from '../../services/circle-tools.service';
import { ApiError } from '../../services/api';
import { getMobileSocket } from '../../services/socket';
import { GroupPollEntity } from '@circle/types';
import { formatCollabActivityLog, hasPollEnded, schedulePollDeadlineTick, locales, getUiExt } from '@circle/shared';
import { MobileChatActivityCard } from './MobileChatActivityCard';
import { MobilePollVoterStack, MobilePollVotersSheet } from '../tools/MobilePollVoters';

import { MOBILE_PALETTE } from '../../constants/theme';

interface MobileChatPollCardProps {
  circleId: string;
  pollId: string;
  initialQuestion?: string;
  initialOptions?: string[];
  isSenderMe?: boolean;
  senderTextColor?: string;
  accentColor?: string;
  accentSoftBg?: string;
}

export const MobileChatPollCard: React.FC<MobileChatPollCardProps> = ({
  circleId,
  pollId,
  initialQuestion,
  initialOptions = [],
  isSenderMe = false,
  senderTextColor,
  accentColor,
  accentSoftBg,
}) => {
  const { colors: baseColors, resolvedTheme } = useThemeStore();
  const colors = React.useMemo(
    () =>
      accentColor
        ? {
            ...baseColors,
            primary: accentColor,
            sage: accentColor,
            wash: accentSoftBg || baseColors.wash,
            onPrimary: '#FFFFFF',
          }
        : baseColors,
    [baseColors, accentColor, accentSoftBg],
  );
  const isDark = resolvedTheme === 'dark';
  const { t, locale } = useLanguageStore();
  const user = useAuthStore((s) => s.user);

  const [poll, setPoll] = useState<GroupPollEntity | null>(null);
  const [isDeleted, setIsDeleted] = useState(false);
  const [isVoting, setIsVoting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isExpandedLogs, setIsExpandedLogs] = useState(false);
  const [showVoters, setShowVoters] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let requestId = 0;
    let socket: Awaited<ReturnType<typeof getMobileSocket>> = null;
    setPoll(null);
    setIsDeleted(false);
    setNotice(null);

    const fetchPoll = async () => {
      const currentRequest = ++requestId;
      try {
        const found = await getPollApi(circleId, pollId);
        if (isMounted && currentRequest === requestId) {
          setPoll(found);
          setNotice(null);
        }
      } catch (error) {
        if (!isMounted || currentRequest !== requestId) return;
        if (error instanceof ApiError && error.statusCode === 404) setIsDeleted(true);
        else setNotice(t.collab.loadPollsError);
      }
    };
    const onPollUpdated = (event: { id?: string; pollId?: string }) => {
      if ((event.pollId ?? event.id) === pollId) void fetchPoll();
    };
    const onPollDeleted = (event: { pollId: string }) => {
      if (event.pollId !== pollId) return;
      requestId++;
      setIsDeleted(true);
    };

    void fetchPoll();
    void getMobileSocket().then((connectedSocket) => {
      if (!isMounted || !connectedSocket) return;
      socket = connectedSocket;
      socket.on('circle:poll-updated', onPollUpdated);
      socket.on('circle:poll-voted', onPollUpdated);
      socket.on('circle:poll-closed', onPollUpdated);
      socket.on('circle:poll-deleted', onPollDeleted);
    });

    return () => {
      isMounted = false;
      socket?.off('circle:poll-updated', onPollUpdated);
      socket?.off('circle:poll-voted', onPollUpdated);
      socket?.off('circle:poll-closed', onPollUpdated);
      socket?.off('circle:poll-deleted', onPollDeleted);
    };
  }, [circleId, pollId, t.collab.loadPollsError]);

  const [pollClock, setPollClock] = useState(() => Date.now());
  useEffect(() => schedulePollDeadlineTick(poll, () => setPollClock(Date.now())), [poll?.deadline, poll?.isClosed]);

  const question = poll?.question || initialQuestion || t.collab.pollTitle;
  const isClosed = Boolean(poll && hasPollEnded(poll, pollClock));
  const statusBadge = (
    <View
      style={[
        styles.statusBadge,
        { backgroundColor: isClosed || isDeleted ? colors.wash : `${colors.primary}18` },
      ]}
    >
      <Text
        style={[
          styles.statusBadgeText,
          { color: isClosed || isDeleted ? colors.subtle : colors.primary },
        ]}
      >
        {isClosed || isDeleted ? t.collab.pollClosedBadge : t.collab.pollOpenBadge}
      </Text>
    </View>
  );

  const options = poll?.options || initialOptions.map((opt, idx) => ({
    id: `opt-${idx}`,
    pollId,
    optionText: opt,
    orderIndex: idx,
    votes: [],
  }));

  const totalVotes = options.reduce((sum, opt) => sum + (opt.votes?.length || 0), 0);
  const myVotes = poll?.userVotedOptionIds ?? (poll?.userVotedOptionId ? [poll.userVotedOptionId] : []);
  const [draftVotes, setDraftVotes] = useState<string[] | null>(null);
  const [isAddingOption, setIsAddingOption] = useState(false);
  const [newOptionText, setNewOptionText] = useState('');
  const [isAddingPending, setIsAddingPending] = useState(false);
  const [changeLogs, setChangeLogs] = useState<Array<{ id: string; memberKey: string; text: string }>>([]);
  const prevVotesByMemberRef = useRef<Map<string, string> | null>(null);
  const ballot = (draftVotes ?? []).filter((id) => options.some((option) => option.id === id));
  const hasBallotChange =
    ballot.length > 0 &&
    (myVotes.length === 0 ||
      ballot.length !== myVotes.length ||
      ballot.some((id) => !myVotes.includes(id)));
  const canVote = Boolean(poll && !isClosed);
  const toggleOption = (id: string) => {
    const base = draftVotes !== null ? ballot : myVotes;
    setDraftVotes(
      poll?.isMultipleChoice
        ? base.includes(id) ? base.filter((selected) => selected !== id) : [...base, id]
        : [id],
    );
  };

  useEffect(() => {
    if (!poll?.options || poll.isAnonymous) return;
    const currentByMember = new Map<string, { actorName: string; optionNames: string[] }>();
    poll.options.forEach((opt: any) => {
      (opt.votes || []).forEach((v: any) => {
        const isMe = v.member?.userId === user?.id || (v as any).memberId === user?.id;
        const memberKey = v.member?.userId || (v as any).memberId || v.id;
        const actorName = isMe
          ? (t.collab.meLabel || (getUiExt(locale).you))
          : (v.member?.user?.profile?.displayName || t.collab.memberDefault || (getUiExt(locale).member));
        const existing = currentByMember.get(memberKey);
        if (existing) {
          existing.optionNames.push(opt.optionText);
        } else {
          currentByMember.set(memberKey, { actorName, optionNames: [opt.optionText] });
        }
      });
    });

    const nextSummaryMap = new Map<string, string>();
    currentByMember.forEach((entry, memberKey) => {
      nextSummaryMap.set(memberKey, entry.optionNames.join(', '));
    });

    if (prevVotesByMemberRef.current !== null) {
      const additions: Array<{ id: string; memberKey: string; text: string }> = [];
      currentByMember.forEach((entry, memberKey) => {
        const prevSummary = prevVotesByMemberRef.current?.get(memberKey);
        const nextSummary = entry.optionNames.join(', ');
        if (prevSummary && nextSummary && prevSummary !== nextSummary) {
          additions.push({
            id: `change-${memberKey}-${Date.now()}-${additions.length}`,
            memberKey,
            text: `${entry.actorName}: ${prevSummary} → ${nextSummary}`,
          });
        }
      });
      if (additions.length > 0) {
        setChangeLogs((prev) => [...prev, ...additions]);
      }
    }
    prevVotesByMemberRef.current = nextSummaryMap;
  }, [poll?.options, poll?.isAnonymous, user?.id, t.collab.meLabel, t.collab.memberDefault]);

  // Per-action activity log recorded by the server (issue #148): one line
  // per action, in order. Falls back to logs derived from the current
  // votes for polls that have no recorded activity yet.
  const voteLogs = useMemo(() => {
    if (!poll) return [];
    if (poll.activity) {
      return formatCollabActivityLog(poll.activity, {
        t,
        currentUserId: user?.id,
        locale,
      });
    }
    if (!poll.options || poll.isAnonymous) return [];
    const byMember = new Map<string, { id: string; isMe: boolean; actorName: string; optionNames: string[] }>();

    poll.options.forEach((opt: any) => {
      (opt.votes || []).forEach((v: any) => {
        const isMe = v.member?.userId === user?.id || (v as any).memberId === user?.id;
        const memberKey = v.member?.userId || (v as any).memberId || v.id;
        const actorName = isMe
          ? (t.collab.meLabel || (getUiExt(locale).you))
          : (v.member?.user?.profile?.displayName || t.collab.memberDefault || (getUiExt(locale).member));
        const existing = byMember.get(memberKey);
        if (existing) {
          existing.optionNames.push(opt.optionText);
        } else {
          byMember.set(memberKey, {
            id: v.id || `${opt.id}-${memberKey}`,
            isMe,
            actorName,
            optionNames: [opt.optionText],
          });
        }
      });
    });

    const changedKeys = new Set(changeLogs.map((c) => c.memberKey));
    const logs: Array<{ id: string; text: string }> = [];
    byMember.forEach((entry, memberKey) => {
      if (changedKeys.has(memberKey)) return;
      const summary = entry.optionNames.join(', ');
      logs.push({
        id: entry.id,
        text: entry.isMe
          ? (t.collab.pollVotedLogMe || (getUiExt(locale).youVotedForOption)).replace('{option}', summary)
          : (t.collab.pollVotedLog || (getUiExt(locale).actorVotedForOption))
              .replace('{actor}', entry.actorName)
              .replace('{option}', summary),
      });
    });

    return [...logs, ...changeLogs];
  }, [poll, user?.id, t, locale, changeLogs]);

  if (isDeleted) {
    return (
      <MobileChatActivityCard title={question} status={statusBadge}>
        <View style={styles.deletedMessage}>
          <AlertCircle size={15} color={colors.subtle} />
          <Text style={[styles.deletedText, { color: colors.subtle }]}>
            {t.chat.pollDeletedOrNotFound}
          </Text>
        </View>
      </MobileChatActivityCard>
    );
  }

  const handleAddOption = async () => {
    const trimmed = newOptionText.trim();
    if (!trimmed) {
      setNotice(t.collab.pollNewOptionPlaceholder);
      return;
    }
    if (options.some((opt) => opt.optionText.trim().toLowerCase() === trimmed.toLowerCase())) {
      setNotice(t.collab.pollOptionDuplicate);
      return;
    }
    try {
      setNotice(null);
      setIsAddingPending(true);
      void Haptics.selectionAsync();
      const updated = await addPollOptionApi(circleId, pollId, { optionText: trimmed });
      setPoll(updated);
      setNewOptionText('');
      setIsAddingOption(false);
    } catch (err: any) {
      setNotice(err?.message || t.collab.pollUpdateError);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsAddingPending(false);
    }
  };

  const handleVote = async () => {
    if (!canVote || isVoting || !hasBallotChange) return;

    try {
      setNotice(null);
      setIsVoting(true);
      void Haptics.selectionAsync();
      const updated = await votePollApi(circleId, pollId, { optionIds: ballot });
      setPoll(updated);
      setDraftVotes(null);
    } catch {
      setNotice(t.collab.votePollError);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsVoting(false);
    }
  };

  const isHexColorLight = (hex: string): boolean => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6 && clean.length !== 3) return isDark;
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const r = Number.parseInt(full.slice(0, 2), 16);
    const g = Number.parseInt(full.slice(2, 4), 16);
    const b = Number.parseInt(full.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return isDark;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
  };

  const textColor = isSenderMe ? senderTextColor || colors.text : colors.text;
  const subtleColor = isSenderMe ? (senderTextColor || colors.text) : colors.subtle;
  const senderCheckIconColor = isSenderMe
    ? (isHexColorLight(textColor) ? colors.canvas : MOBILE_PALETTE.white)
    : colors.onPrimary;

  const activityLogs = voteLogs.length > 0 ? (
    <View style={styles.activityLogsContainer}>
      {voteLogs.length <= 3 ? (
        <View style={{ width: '100%', alignItems: 'center', gap: 4 }}>
          {voteLogs.map((log) => (
            <View key={log.id} style={styles.singleLogItem}>
              <View style={[styles.logDot, { backgroundColor: colors.primary }]} />
              <Text style={[styles.logText, { color: colors.subtle }]}>
                {log.text}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={{ width: '100%', alignItems: 'center', gap: 4 }}>
          {(isExpandedLogs ? voteLogs : voteLogs.slice(0, 2)).map((log) => (
            <View key={log.id} style={styles.singleLogItem}>
              <View style={[styles.logDot, { backgroundColor: colors.primary }]} />
              <Text style={[styles.logText, { color: colors.subtle }]}>
                {log.text}
              </Text>
            </View>
          ))}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              void Haptics.selectionAsync();
              setIsExpandedLogs(!isExpandedLogs);
            }}
            style={[
              styles.viewMoreBtn,
              {
                backgroundColor: `${colors.primary}14`,
                borderColor: colors.hairline,
              },
            ]}
          >
            <Text style={[styles.viewMoreText, { color: colors.primary }]}>
              {isExpandedLogs
                ? (t.common.collapse || (getUiExt(locale).collapse))
                : (t.common.viewMoreCount?.replace('{count}', String(voteLogs.length - 2)) || (locale === 'en' ? `View more (${voteLogs.length - 2})` : `Xem thêm (${voteLogs.length - 2})`))}
            </Text>
            {isExpandedLogs ? (
              <ChevronUp size={11} color={colors.primary} />
            ) : (
              <ChevronDown size={11} color={colors.primary} />
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  ) : undefined;

  return (
    <MobileChatActivityCard title={question} status={statusBadge} footer={activityLogs}>
      <View style={styles.container}>
        {(poll as any)?.isMultipleChoice || (poll as any)?.isAnonymous ? (
          <View style={styles.pollMetaRow}>
            {(poll as any)?.isMultipleChoice && (
              <Text style={[styles.pollMeta, { color: colors.primary, backgroundColor: `${colors.primary}14` }]}>
                {t.collab.pollIsMultipleChoice}
              </Text>
            )}
            {(poll as any)?.isAnonymous && (
              <View style={[styles.pollMetaWithIcon, { backgroundColor: `${colors.primary}14` }]}>
                <Lock size={10} color={colors.primary} />
                <Text style={[styles.pollMetaText, { color: colors.primary }]}>
                  {t.collab.pollIsAnonymous}
                </Text>
              </View>
            )}
          </View>
        ) : null}

      {notice && (
        <Text style={{ fontSize: 11, color: MOBILE_PALETTE.dangerDark, fontWeight: '600', marginTop: -2 }}>
          {notice}
        </Text>
      )}

      {canVote && <Text style={{ color: textColor, fontSize: 11 }}>{t.collab.pollBallotFinal}</Text>}
      {/* Options List */}
      <View style={styles.optionsList}>
        {options.map((option: any) => {
          const voteCount = option.votes?.length || 0;
          const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
          const isSelected = (draftVotes !== null ? ballot : myVotes).includes(option.id);

          return (
            <TouchableOpacity
              key={option.id}
              activeOpacity={0.8}
              disabled={!canVote || isVoting}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled: !canVote || isVoting }}
              onPress={() => toggleOption(option.id)}
              style={[
                styles.optionBtn,
                {
                  opacity: isClosed ? 0.78 : 1,
                  borderColor: isSelected
                    ? isSenderMe
                      ? `${textColor}55`
                      : colors.sage
                    : isSenderMe
                    ? `${textColor}22`
                    : colors.hairline,
                  backgroundColor: isSelected
                    ? isSenderMe
                      ? `${textColor}16`
                      : `${colors.sage}14`
                    : isSenderMe
                    ? isDark
                      ? 'rgba(255,255,255,0.06)'
                      : 'rgba(0,0,0,0.04)'
                    : colors.surface,
                },
              ]}
            >
              {/* Progress Bar Fill */}
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${percentage}%`,
                    backgroundColor: isSelected
                      ? isSenderMe
                        ? `${textColor}1C`
                        : `${colors.sage}22`
                      : isSenderMe
                      ? isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(0,0,0,0.06)'
                      : colors.wash,
                  },
                ]}
              />

              <View style={styles.optionContentRow}>
                <View style={styles.optionLeft}>
                  <View
                    style={[
                      styles.checkCircle,
                      {
                        borderColor: isSelected
                          ? isSenderMe
                            ? textColor
                            : colors.sage
                          : isSenderMe
                          ? `${textColor}55`
                          : colors.hairline,
                        backgroundColor: isSelected
                          ? isSenderMe
                            ? textColor
                            : colors.primary
                          : 'transparent',
                      },
                    ]}
                  >
                    {isSelected && (
                      <Check
                        size={10}
                        color={isSenderMe ? senderCheckIconColor : colors.onPrimary}
                        strokeWidth={3}
                      />
                    )}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.optionLabel,
                      {
                        color: textColor,
                        fontWeight: isSelected ? '700' : '500',
                      },
                    ]}
                  >
                    {option.optionText}
                  </Text>
                </View>

                <View style={styles.optionRight}>
                  <MobilePollVoterStack
                    option={option}
                    isAnonymous={poll?.isAnonymous}
                    onPress={() => setShowVoters(true)}
                  />
                  <Text style={[styles.percentageText, { color: textColor }]}>
                    {percentage}%
                  </Text>
                  <Text style={[styles.voteCountText, { color: subtleColor, opacity: 0.8 }]}>
                    ({voteCount})
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {canVote && options.length < 10 && (
        isAddingOption ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 }}>
            <TextInput
              value={newOptionText}
              onChangeText={(val) => {
                setNewOptionText(val);
                if (notice) setNotice(null);
              }}
              placeholder={t.collab.pollNewOptionPlaceholder}
              placeholderTextColor={isSenderMe ? `${textColor}99` : colors.subtle}
              maxLength={200}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleAddOption}
              style={{
                flex: 1,
                minHeight: 40,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: isSenderMe ? 'rgba(255,255,255,0.3)' : colors.hairline,
                backgroundColor: isSenderMe ? 'rgba(255,255,255,0.14)' : colors.canvas,
                color: textColor,
                paddingHorizontal: 10,
                fontSize: 13,
              }}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t.common.save}
              disabled={isAddingPending}
              onPress={handleAddOption}
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.primary,
                opacity: isAddingPending ? 0.5 : 1,
              }}
            >
              <Check size={16} color={colors.onPrimary} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t.common.cancel}
              disabled={isAddingPending}
              onPress={() => {
                setIsAddingOption(false);
                setNewOptionText('');
                setNotice(null);
              }}
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: isSenderMe ? 'rgba(255,255,255,0.22)' : colors.hairline,
              }}
            >
              <X size={16} color={textColor} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              setIsAddingOption(true);
              setNotice(null);
            }}
            style={{
              minHeight: 38,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              borderRadius: 10,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: isSenderMe ? 'rgba(255,255,255,0.32)' : colors.hairline,
              paddingHorizontal: 10,
            }}
          >
            <Plus size={14} color={subtleColor} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: subtleColor }}>
              {t.collab.addOption}
            </Text>
          </TouchableOpacity>
        )
      )}

      {canVote && hasBallotChange && (
        <TouchableOpacity accessibilityRole="button" disabled={isVoting}
          onPress={handleVote}
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.primary, opacity: !isVoting ? 1 : 0.5 }}>
          <Text style={{ color: colors.onPrimary, fontWeight: '700' }}>{myVotes.length ? t.collab.pollChangeVote : t.collab.pollSubmitVote}</Text>
        </TouchableOpacity>
      )}
      </View>
      {showVoters && (
        <MobilePollVotersSheet poll={poll} onClose={() => setShowVoters(false)} />
      )}
    </MobileChatActivityCard>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 9,
  },
  deletedMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 36,
  },
  deletedText: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  pollMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  pollMeta: {
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    fontSize: 10,
    fontWeight: '600',
  },
  pollMetaWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  pollMetaText: {
    fontSize: 10,
    fontWeight: '600',
  },
  optionsList: {
    gap: 6,
  },
  optionBtn: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  progressFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  optionContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  checkCircle: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: {
    fontSize: 12,
    flex: 1,
  },
  optionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  percentageText: {
    fontSize: 11,
    fontWeight: '700',
  },
  voteCountText: {
    fontSize: 10,
  },
  activityLogsContainer: {
    alignItems: 'center',
    width: '100%',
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
