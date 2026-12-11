import { MobileLoadingIndicator } from '../common/MobileLoadingIndicator';
import { MobileDateTimePickerField } from '../common/MobileDateTimePickerField';
import { MobilePollVoterStack, MobilePollVotersSheet } from './MobilePollVoters';
import { MobilePill } from '../common/MobilePill';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { webUserRadius } from '../ui/control-styles';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Vote,
  Plus,
  Trash2,
  Pencil,
  Lock,
  Check,
  X,
} from 'lucide-react-native';
import {
  getPollsApi,
  createPollApi,
  updatePollApi,
  votePollApi,
  closePollApi,
  deletePollApi,
} from '../../services/circle-tools.service';
import { getMobileSocket } from '../../services/socket';
import {
  enqueueOfflineMutation,
  isNetworkOrOfflineError,
} from '../../services/offline-outbox';
import { GroupPollEntity, MessageType, UpdatePollInput } from '@circle/types';
import { formatPollDeadlineInput, getDefaultPollDeadlineInput, hasPollEnded, nextPollDeadlineDelay, parsePollDeadlineInput, locales, getUiExt } from '@circle/shared';
import { ColorTheme } from '../../constants/theme';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useSendMessageMutation } from '../../hooks/use-circle-queries';
import { MobileUtilityHeader, MobileUtilityFab } from '../common/MobileUtilityHeader';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';

import { MOBILE_PALETTE } from '../../constants/theme';

interface MobilePollViewProps {
  notificationPollId?: string;
  circleId: string;
  channelId?: string | null;
  onBack?: () => void;
  onRegisterBack?: (handler: (() => boolean) | null) => void;
}

interface PollCardRowProps {
  poll: GroupPollEntity;
  ballotSelection?: string[];
  pollClock: number;
  isVoting: boolean;
  confirmActionType: 'close' | 'delete' | null;
  isMutating: boolean;
  isDeadlineExpanded: boolean;
  dateLocale: string;
  colors: ColorTheme;
  isDark: boolean;
  styles: ReturnType<typeof createStyles>;
  onToggleOption: (poll: GroupPollEntity, optionId: string) => void;
  onVote: (pollId: string, optionIds: string[]) => void;
  onEdit: (poll: GroupPollEntity) => void;
  onToggleConfirm: (pollId: string, type: 'close' | 'delete') => void;
  onCancelConfirm: () => void;
  onConfirmAction: () => void;
  onToggleDeadlineHistory: (pollId: string) => void;
  onShowVoters: (poll: GroupPollEntity) => void;
}

const PollCardRow = React.memo(function PollCardRow({
  poll,
  ballotSelection,
  pollClock,
  isVoting,
  confirmActionType,
  isMutating,
  isDeadlineExpanded,
  dateLocale,
  colors,
  isDark,
  styles,
  onToggleOption,
  onVote,
  onEdit,
  onToggleConfirm,
  onCancelConfirm,
  onConfirmAction,
  onToggleDeadlineHistory,
  onShowVoters,
}: PollCardRowProps) {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);

  const isClosed = hasPollEnded(poll, Math.max(Date.now(), pollClock));
  const recordedVotes = poll.userVotedOptionIds ?? (poll.userVotedOptionId ? [poll.userVotedOptionId] : []);
  const hasDraft = ballotSelection !== undefined;
  const ballot = (ballotSelection ?? []).filter((id) => poll.options.some((option) => option.id === id));
  const activeSelection = hasDraft ? ballot : recordedVotes;
  const hasBallotChange =
    ballot.length > 0 &&
    (recordedVotes.length === 0 ||
      ballot.length !== recordedVotes.length ||
      ballot.some((id) => !recordedVotes.includes(id)));
  const canVote = !isClosed;
  const totalVotesLabel =
    poll.totalVotes === 0
      ? t.collab.pollEmptyVotes
      : poll.totalVotes === 1
      ? t.collab.pollSingleVote
      : t.collab.pollTotalVotes.replace('{count}', String(poll.totalVotes));

  return (
    <View
      style={[
        styles.pollCard,
        { backgroundColor: colors.surface, borderColor: colors.hairline },
      ]}
    >
      {/* Header row */}
      <View style={styles.pollCardHeader}>
        <View style={styles.statusBadgeRow}>
          {isClosed ? (
            <MobilePill size="sm" variant="muted">
              <Lock size={10} color={colors.subtle} />
              {t.collab.pollClosedBadge}
            </MobilePill>
          ) : (
            <MobilePill size="sm" variant="success">
              {t.collab.pollOpenBadge}
            </MobilePill>
          )}
          <Text style={[styles.voteCountText, { color: colors.subtle }]}>
            {totalVotesLabel}
          </Text>
        </View>

        {poll.canManage && (
          <View style={styles.cardActions}>
            {!isClosed && (
              <TouchableOpacity
                onPress={() => onEdit(poll)}
                style={styles.iconBtn}
                accessibilityLabel={t.collab.pollEditTitle}
              >
                <Pencil size={14} color={colors.subtle} />
              </TouchableOpacity>
            )}
            {!isClosed && (
              <TouchableOpacity
                onPress={() => onToggleConfirm(poll.id, 'close')}
                style={styles.iconBtn}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityLabel={t.collab.pollCloseTitle}
              >
                <Lock size={14} color={colors.subtle} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => onToggleConfirm(poll.id, 'delete')}
              style={styles.iconBtn}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel={t.collab.pollDeleteTitle}
            >
              <Trash2 size={14} color={colors.danger} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Inline 2-step Close / Delete confirmation */}
      {confirmActionType && (
        <View
          style={[
            styles.inlineConfirmBar,
            {
              backgroundColor: colors.canvas,
              borderColor: confirmActionType === 'delete' ? MOBILE_PALETTE.dangerDark : colors.hairline,
            },
          ]}
        >
          <Text style={[styles.inlineConfirmTitle, { color: colors.text }]}>
            {confirmActionType === 'close'
              ? t.collab.pollCloseConfirm
              : t.collab.pollDeleteConfirm}
          </Text>
          <View style={styles.inlineConfirmBtns}>
            <TouchableOpacity
              onPress={onCancelConfirm}
              disabled={isMutating}
              style={[styles.inlineCancelBtn, { borderColor: colors.hairline }]}
            >
              <Text style={[styles.inlineCancelText, { color: colors.text }]}>
                {t.common.cancel}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirmAction}
              disabled={isMutating}
              style={
                confirmActionType === 'delete'
                  ? styles.inlineDeleteConfirmBtn
                  : [styles.inlineCloseConfirmBtn, { backgroundColor: colors.primary }]
              }
            >
              {isMutating ? (
                <ActivityIndicator
                  size="small"
                  color={confirmActionType === 'delete' ? MOBILE_PALETTE.white : colors.onPrimary}
                />
              ) : (
                <Text
                  style={[
                    styles.inlineConfirmActionText,
                    {
                      color:
                        confirmActionType === 'delete' ? MOBILE_PALETTE.white : colors.onPrimary,
                    },
                  ]}
                >
                  {confirmActionType === 'close' ? t.common.confirm : t.common.delete}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Badges */}
      {((poll as any).isMultipleChoice || (poll as any).isAnonymous) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          {(poll as any).isMultipleChoice && (
            <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: '#6366f120' }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: MOBILE_PALETTE.token_6366F1 }}>
                {t.collab.pollIsMultipleChoice || (getUiExt(locale).multipleChoice)}
              </Text>
            </View>
          )}
          {(poll as any).isAnonymous && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: '#10b98120' }}>
              <Lock size={10} color={MOBILE_PALETTE.primary} />
              <Text style={{ fontSize: 10, fontWeight: '700', color: MOBILE_PALETTE.primary }}>
                {t.collab.pollIsAnonymous || (getUiExt(locale).anonymous)}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Question */}
      <Text style={[styles.pollQuestion, { color: colors.text }]}>{poll.question}</Text>

      {canVote && <Text style={{ color: colors.subtle, fontSize: 12 }}>{t.collab.pollBallotFinal}</Text>}
      {/* Options */}
      <View style={styles.optionsList}>
        {poll.options.map((opt) => {
          const isSelected = activeSelection.includes(opt.id);

          return (
            <TouchableOpacity
              key={opt.id}
              activeOpacity={0.8}
              disabled={!canVote || isVoting}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled: !canVote || isVoting }}
              onPress={() => onToggleOption(poll, opt.id)}
              style={[
                styles.optionCard,
                {
                  backgroundColor: isSelected
                    ? colors.wash
                    : isDark
                    ? colors.elevated
                    : colors.canvas,
                  borderColor: isSelected ? colors.sage : colors.hairline,
                },
              ]}
            >
              {/* Progress bar background */}
              <View
                style={[
                  styles.optionProgressFill,
                  {
                    width: `${Math.min(100, Math.max(0, opt.percentage || 0))}%`,
                    backgroundColor: isSelected
                      ? colors.sage
                      : isDark
                      ? 'rgba(255,255,255,0.20)'
                      : MOBILE_PALETTE.token_CBD5E1,
                    opacity: isSelected ? (isDark ? 0.25 : 0.16) : isDark ? 0.22 : 0.32,
                  },
                ]}
              />

              <View style={styles.optionContent}>
                <View style={styles.optionLeft}>
                  <View
                    style={[
                      styles.optionCheck,
                      { borderColor: isSelected ? colors.primary : colors.hairline },
                      isSelected && { backgroundColor: colors.primary },
                    ]}
                  >
                    {isSelected && (
                      <Check size={10} color={colors.onPrimary} strokeWidth={3} />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.optionText,
                      { color: colors.text },
                      isSelected && { fontWeight: '700' },
                    ]}
                  >
                    {opt.optionText}
                  </Text>
                </View>

                <MobilePollVoterStack
                  option={opt}
                  isAnonymous={poll.isAnonymous}
                  onPress={() => onShowVoters(poll)}
                />
                <Text
                  style={[
                    styles.optionPercent,
                    { color: isSelected ? colors.sage : colors.subtle },
                  ]}
                >
                  {opt.voteCount} ({opt.percentage}%)
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
        {canVote && hasBallotChange && (
          <TouchableOpacity
            accessibilityRole="button"
            disabled={isVoting}
            onPress={() => onVote(poll.id, ballot)}
            style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: colors.primary, opacity: !isVoting ? 1 : 0.5 }}
          >
            <Text style={{ color: colors.onPrimary, fontWeight: '700' }}>{recordedVotes.length ? t.collab.pollChangeVote : t.collab.pollSubmitVote}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Footer info */}
      <View style={[styles.pollFooter, { borderTopColor: colors.hairline }]}>
        <Text style={[styles.pollCreator, { color: colors.subtle }]}>
          {t.collab.pollCreatedBy.replace(
            '{name}',
            poll.creator?.user?.profile?.displayName ||
              poll.creator?.nickname ||
              t.collab.memberDefault,
          )}
        </Text>
        <Text style={[styles.pollDate, { color: colors.subtle }]}>
          {poll.deadline
            ? t.collab.pollDeadlinePrefix.replace(
                '{date}',
                new Date(poll.deadline).toLocaleString(dateLocale, { dateStyle: 'short', timeStyle: 'short' }),
              )
            : new Date(poll.createdAt).toLocaleDateString(dateLocale)}
        </Text>
      </View>
      {!!poll.deadlineChanges?.length && (
        <View style={{ gap: 4, marginTop: 8 }}>
          <TouchableOpacity
            onPress={() => onToggleDeadlineHistory(poll.id)}
            accessibilityRole="button"
            accessibilityState={{ expanded: isDeadlineExpanded }}
          >
            <Text style={[styles.pollDate, { color: colors.subtle }]}>{t.collab.pollDeadlineHistory}</Text>
          </TouchableOpacity>
          {isDeadlineExpanded && poll.deadlineChanges.map((change, index) => {
            const changedAt = new Date(change.changedAt).toLocaleString(dateLocale);
            const label = change.deadline
              ? t.collab.pollDeadlineChanged.replace('{deadline}', new Date(change.deadline).toLocaleString(dateLocale))
              : t.collab.pollDeadlineRemoved;
            return (
              <Text key={index} style={[styles.pollDate, { color: colors.subtle }]}>
                {label.replace('{changedAt}', changedAt)}
              </Text>
            );
          })}
        </View>
      )}
    </View>
  );
});

export const MobilePollView: React.FC<MobilePollViewProps> = ({
  circleId,
  channelId,
  onBack,
  onRegisterBack,
  notificationPollId,
}) => {
  const colors = useThemeStore((s) => s.colors);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const sendMessageMutation = useSendMessageMutation(channelId ?? null);
  const insets = useSafeAreaInsets();
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const topClearance = Math.max(insets.top + 52, Platform.OS === 'ios' ? 74 : 64);
  const bottomClearance = Math.max(insets.bottom + 16, 24);
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [polls, setPolls] = useState<GroupPollEntity[]>([]);
  const [ballots, setBallots] = useState<Record<string, string[]>>({});
  const [isVoting, setIsVoting] = useState(false);
  const pollListRef = useRef<FlatList<GroupPollEntity>>(null);
  const scrolledNotificationId = useRef<string | null>(null);
  const [expandedDeadlinePollId, setExpandedDeadlinePollId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Inline feedback & per-poll 2-step confirm (zero Alert.alert)
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    pollId: string;
    type: 'close' | 'delete';
  } | null>(null);
  const [isMutatingId, setIsMutatingId] = useState<string | null>(null);

  // Modal: Create Poll
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPoll, setEditingPoll] = useState<{
    poll: GroupPollEntity;
    contentLocked: boolean;
    initialDeadline: string;
  } | null>(null);

  useEffect(() => {
    if (onRegisterBack) {
      if (isCreateModalOpen) {
        onRegisterBack(() => {
          setIsCreateModalOpen(false);
          return true;
        });
      } else {
        onRegisterBack(null);
      }
    }
    return () => onRegisterBack?.(null);
  }, [isCreateModalOpen, onRegisterBack]);
  const [pollClock, setPollClock] = useState(Date.now);

  useEffect(() => {
    const delay = nextPollDeadlineDelay(polls, pollClock);
    if (delay === null) return;
    const timer = setTimeout(() => setPollClock(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [polls, pollClock]);

  const liveEditingPoll = editingPoll
    ? polls.find((poll) => poll.id === editingPoll.poll.id) ?? editingPoll.poll
    : null;
  const editEnded = liveEditingPoll !== null && hasPollEnded(liveEditingPoll, Math.max(Date.now(), pollClock));
  const [question, setQuestion] = useState('');
  const [deadline, setDeadline] = useState('');
  const [votersPoll, setVotersPoll] = useState<GroupPollEntity | null>(null);
  const [options, setOptions] = useState<string[]>(['', '']);
  const [isMultipleChoice, setIsMultipleChoice] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const showNotice = (message: string, type: 'success' | 'error' = 'error') => {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    setStatusNotice({ type, message });
    statusTimerRef.current = setTimeout(() => {
      setStatusNotice(null);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const loadPolls = async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const data = await getPollsApi(circleId);
      setPolls(data);
    } catch (err: any) {
      showNotice(err?.message || t.collab.loadPollsError, 'error');
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    let sockInstance: any = null;
    const refresh = () => {
      if (isMounted) void loadPolls(true);
    };

    setConfirmAction(null);
    void loadPolls();

    void getMobileSocket().then((sock) => {
      if (!isMounted || !sock) return;
      sockInstance = sock;

      sock.on('circle:poll-created', refresh);
      sock.on('circle:poll-updated', refresh);
      sock.on('circle:poll-voted', refresh);
      sock.on('circle:poll-closed', refresh);
      sock.on('circle:poll-deleted', refresh);
    });

    return () => {
      isMounted = false;
      if (sockInstance) {
        sockInstance.off('circle:poll-created', refresh);
        sockInstance.off('circle:poll-updated', refresh);
        sockInstance.off('circle:poll-voted', refresh);
        sockInstance.off('circle:poll-closed', refresh);
        sockInstance.off('circle:poll-deleted', refresh);
      }
    };
  }, [circleId]);

  const handleOpenCreateModal = () => {
    setEditingPoll(null);
    setDeadline(getDefaultPollDeadlineInput().replace('T', ' '));
    setIsMultipleChoice(false);
    setIsAnonymous(false);
    setFormError(null);
    setQuestion('');
    setOptions(['', '']);
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (poll: GroupPollEntity) => {
    if (hasPollEnded(poll)) {
      setPollClock(Date.now());
      return;
    }
    const initialDeadline = formatPollDeadlineInput(poll.deadline).replace('T', ' ');
    const contentLocked = poll.totalVotes > 0;
    setEditingPoll({ poll, contentLocked, initialDeadline });
    setFormError(null);
    setQuestion(poll.question);
    setIsMultipleChoice(Boolean(poll.isMultipleChoice));
    setIsAnonymous(Boolean(poll.isAnonymous));
    setOptions(poll.options.map((option) => option.optionText));
    setDeadline(initialDeadline);
    setIsCreateModalOpen(true);
  };

  const handleAddOptionField = () => {
    if (options.length < 10) {
      setOptions([...options, '']);
    }
  };

  const handleRemoveOptionField = (idx: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== idx));
    }
  };

  const handleOptionChange = (idx: number, val: string) => {
    const updated = [...options];
    updated[idx] = val;
    setOptions(updated);
    if (formError) setFormError(null);
  };

  const handleSavePoll = async () => {
    if (isCreating) return;
    if (liveEditingPoll && hasPollEnded(liveEditingPoll)) {
      setFormError(t.collab.pollEditEnded);
      setPollClock(Date.now());
      return;
    }
    setFormError(null);
    const validOptions = options.map((option) => option.trim()).filter(Boolean);
    if (!editingPoll?.contentLocked) {
      if (!question.trim()) {
        setFormError(t.collab.pollValidationQuestion);
        return;
      }
      if (validOptions.length < 2 || validOptions.length > 10 ||
          new Set(validOptions.map((option) => option.toLowerCase())).size !== validOptions.length) {
        setFormError(t.collab.pollDistinctOptions);
        return;
      }
    }

    const deadlineChanged = !editingPoll || deadline !== editingPoll.initialDeadline;
    const parsedDeadline = deadlineChanged ? parsePollDeadlineInput(deadline) : null;
    if (deadlineChanged && deadline.trim() && (!parsedDeadline || parsedDeadline <= new Date())) {
      setFormError(t.collab.pollInvalidDeadline);
      return;
    }
    if (!editingPoll && !channelId) {
      setFormError(t.collab.pollChatUnavailable);
      return;
    }
    try {
      setIsCreating(true);
      if (editingPoll) {
        const input: UpdatePollInput = {};
        if (!editingPoll.contentLocked) {
          if (question.trim() !== editingPoll.poll.question) input.question = question.trim();
          if (isMultipleChoice !== Boolean(editingPoll.poll.isMultipleChoice)) {
            input.isMultipleChoice = isMultipleChoice;
          }
          const previousOptions = editingPoll.poll.options.map((option) => option.optionText);
          if (validOptions.length !== previousOptions.length ||
              validOptions.some((option, index) => option !== previousOptions[index])) {
            input.options = validOptions;
          }
        }
        if (deadlineChanged) input.deadline = parsedDeadline?.toISOString() ?? null;
        if (Object.keys(input).length === 0) {
          setIsCreateModalOpen(false);
          return;
        }
        await updatePollApi(circleId, editingPoll.poll.id, input);
      } else {
        const createdPoll = await createPollApi(circleId, {
          question: question.trim(),
          options: validOptions,
          deadline: parsedDeadline?.toISOString(),
          isMultipleChoice,
          isAnonymous,
        });
        setPolls((current) => [createdPoll, ...current.filter((poll) => poll.id !== createdPoll.id)]);
        try {
          await sendMessageMutation.mutateAsync({
            content: `[GROUP_POLL]:${JSON.stringify({
              pollId: createdPoll.id,
              question: createdPoll.question,
              options: createdPoll.options.map((option) => option.optionText),
            })}`,
            type: MessageType.TEXT,
          });
        } catch {
          setIsCreateModalOpen(false);
          showNotice(t.collab.pollCreatedChatShareFailed, 'error');
          return;
        }
      }
      setIsCreateModalOpen(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showNotice(editingPoll ? t.collab.pollUpdatedSuccess : t.collab.pollCreatedSuccess, 'success');
      void loadPolls(true);
    } catch (err: any) {
      setFormError(err?.message || (editingPoll ? t.collab.pollUpdateError : t.collab.createPollError));
    } finally {
      setIsCreating(false);
    }
  };

  const handleVote = useCallback(async (pollId: string, optionIds: string[]) => {
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setIsVoting(true);
      const updated = await votePollApi(circleId, pollId, { optionIds });
      setPolls((current) => current.map((poll) => poll.id === pollId ? updated : poll));
      setBallots((current) => {
        const next = { ...current };
        delete next[pollId];
        return next;
      });
      showNotice(t.collab.pollVoteSubmitted, 'success');
      void loadPolls(true);
    } catch (err: any) {
      if (isNetworkOrOfflineError(err)) {
        void enqueueOfflineMutation({
          kind: 'poll_vote',
          circleId,
          pollId,
          payload: { optionIds },
        }).catch(() => {});
      }
      showNotice(err?.message || t.collab.votePollError, 'error');
    } finally {
      setIsVoting(false);
    }
  }, [circleId, t.collab.pollVoteSubmitted, t.collab.votePollError]);

  const handleToggleOption = useCallback((poll: GroupPollEntity, id: string) => {
    setBallots((current) => {
      const recordedVotes = poll.userVotedOptionIds ?? (poll.userVotedOptionId ? [poll.userVotedOptionId] : []);
      const hasDraft = current[poll.id] !== undefined;
      const existing = (current[poll.id] ?? []).filter((optId) => poll.options.some((option) => option.id === optId));
      const base = hasDraft ? existing : recordedVotes;
      return {
        ...current,
        [poll.id]: poll.isMultipleChoice
          ? base.includes(id) ? base.filter((selected) => selected !== id) : [...base, id]
          : [id],
      };
    });
  }, []);

  const handleToggleConfirm = useCallback((pollId: string, type: 'close' | 'delete') => {
    setConfirmAction((prev) =>
      prev?.pollId === pollId && prev.type === type ? null : { pollId, type },
    );
  }, []);

  const handleCancelConfirm = useCallback(() => {
    setConfirmAction(null);
  }, []);

  const handleToggleDeadlineHistory = useCallback((pollId: string) => {
    setExpandedDeadlinePollId((prev) => (prev === pollId ? null : pollId));
  }, []);

  useEffect(() => {
    if (!notificationPollId || scrolledNotificationId.current === notificationPollId || polls.length === 0) {
      return;
    }
    const targetIndex = polls.findIndex((p) => p.id === notificationPollId);
    if (targetIndex >= 0) {
      scrolledNotificationId.current = notificationPollId;
      pollListRef.current?.scrollToIndex({ index: targetIndex, animated: true, viewPosition: 0 });
    }
  }, [notificationPollId, polls]);

  const handleConfirmPollAction = async () => {
    if (!confirmAction || isMutatingId) return;
    const { pollId, type } = confirmAction;
    try {
      setIsMutatingId(pollId);
      if (type === 'close') {
        await closePollApi(circleId, pollId);
        showNotice(t.collab.pollClosedSuccess, 'success');
      } else {
        await deletePollApi(circleId, pollId);
        showNotice(t.collab.pollDeletedSuccess, 'success');
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setConfirmAction(null);
      void loadPolls(true);
    } catch (err: any) {
      showNotice(
        err?.message || (type === 'close' ? t.collab.closePollError : t.collab.deletePollError),
        'error',
      );
    } finally {
      setIsMutatingId(null);
    }
  };

  const renderPollItem = useCallback(
    ({ item: poll }: { item: GroupPollEntity }) => (
      <PollCardRow
        poll={poll}
        ballotSelection={ballots[poll.id]}
        pollClock={pollClock}
        isVoting={isVoting}
        confirmActionType={confirmAction?.pollId === poll.id ? confirmAction.type : null}
        isMutating={isMutatingId === poll.id}
        isDeadlineExpanded={expandedDeadlinePollId === poll.id}
        dateLocale={dateLocale}
        colors={colors}
        isDark={isDark}
        styles={styles}
        onToggleOption={handleToggleOption}
        onVote={handleVote}
        onEdit={handleOpenEditModal}
        onToggleConfirm={handleToggleConfirm}
        onCancelConfirm={handleCancelConfirm}
        onConfirmAction={handleConfirmPollAction}
        onToggleDeadlineHistory={handleToggleDeadlineHistory}
          onShowVoters={(p) => setVotersPoll(p)}
      />
    ),
    [
      ballots,
      pollClock,
      isVoting,
      confirmAction,
      isMutatingId,
      expandedDeadlinePollId,
      dateLocale,
      colors,
      isDark,
      styles,
      handleToggleOption,
      handleVote,
      handleToggleConfirm,
      handleCancelConfirm,
      handleToggleDeadlineHistory,
    ],
  );

  const keyExtractor = useCallback((item: GroupPollEntity) => item.id, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      <MobileUtilityHeader
        title={t.collab.pollTitle}
        onBack={onBack}
        top={Math.max(insets.top + 8, 16)}
      />
      {statusNotice ? (
        <View pointerEvents="box-none" style={[styles.noticeWrapper, { top: topClearance + 4 }]}>
          <View
            style={[
              styles.noticeBanner,
              {
                backgroundColor: colors.surface,
                borderColor: statusNotice.type === 'success' ? colors.sage : MOBILE_PALETTE.dangerDark,
              },
            ]}
          >
            {statusNotice.type === 'success' ? (
              <Check size={14} color={colors.sage} />
            ) : (
              <X size={14} color={MOBILE_PALETTE.dangerDark} />
            )}
            <Text style={[styles.noticeText, { color: colors.text }]} numberOfLines={2}>
              {statusNotice.message}
            </Text>
            <TouchableOpacity
              onPress={() => setStatusNotice(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel={t.common.close}
            >
              <X size={14} color={colors.subtle} />
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Polls List (Floating glass controls with scroll-under content) */}
      {isLoading ? (
        <View style={styles.centerContainer}>
          <MobileLoadingIndicator label={t.common.loading} size="large" />
        </View>
      ) : polls.length === 0 ? (
        <View style={[styles.emptyContainer, { paddingTop: topClearance }]}>
          <Vote size={48} color={colors.subtle} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {t.collab.pollEmptyTitle}
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.subtle }]}>
            {t.collab.pollEmptyDesc}
          </Text>
          <TouchableOpacity
            onPress={handleOpenCreateModal}
            style={[styles.emptyCreateBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.emptyCreateBtnText, { color: colors.onPrimary }]}>
              {t.collab.pollCreateFirst}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          ref={pollListRef}
          data={polls}
          keyExtractor={keyExtractor}
          renderItem={renderPollItem}
          style={styles.scrollList}
          contentContainerStyle={[
            styles.listContent,
            { paddingTop: topClearance + 8, paddingBottom: bottomClearance + 76 },
          ]}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            pollListRef.current?.scrollToOffset({
              offset: Math.max(0, index * (averageItemLength || 260)),
              animated: true,
            });
          }}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews={Platform.OS !== 'web'}
        />
      )}

      <MobileUtilityFab
        label={t.collab.createPoll}
        onPress={handleOpenCreateModal}
        bottom={bottomClearance}
      />

      {/* Modal: Create Poll (Apple Sheet) */}
      <MobileUtilitySheetModal
        visible={isCreateModalOpen}
        title={editingPoll ? t.collab.pollEditTitle : t.collab.pollCreateModalTitle}
        submitLabel={editingPoll ? t.common.save : t.collab.pollCreateSubmit}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleSavePoll}
        isSubmitting={isCreating}
        submitDisabled={editEnded}
      >
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.hairline,
            borderWidth: 1,
            borderRadius: 16,
            padding: 16,
          }}
        >
            {/* Quick Template Chips */}
            {!editingPoll && (
            <View style={{ marginBottom: 12 }}>
              <Text style={[styles.inputSectionTitle, { color: colors.subtle, marginBottom: 6 }]}>
                {t.collab.pollQuickTemplates || (getUiExt(locale).quickPollTemplates)}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {[
                  {
                    label: t.collab.pollTemplateFood || (getUiExt(locale).food),
                    question: getUiExt(locale).whatShouldWeEatFor,
                    options: locale === 'en'
                      ? ['Broken rice', 'Hue beef noodle soup', 'Beef pho', 'Milk tea']
                      : ['Cơm tấm', 'Bún bò Huế', 'Phở bò', 'Trà sữa'],
                  },
                  {
                    label: t.collab.pollTemplateOuting || (getUiExt(locale).hangout),
                    question: getUiExt(locale).whereShouldWeGoThis,
                    options: locale === 'en'
                      ? ['Chill cafe', 'Camping picnic', 'Watch a movie', 'Stay home and rest']
                      : ['Cà phê chill', 'Dã ngoại cắm trại', 'Đi xem phim', 'Ở nhà ngủ'],
                  },
                  {
                    label: t.collab.pollTemplateTime || (getUiExt(locale).time),
                    question: getUiExt(locale).whatTimeShouldWeMeet,
                    options: locale === 'en'
                      ? ['08:00 AM', '10:30 AM', '02:00 PM', '06:30 PM']
                      : ['08:00 sáng', '10:30 sáng', '14:00 chiều', '18:30 tối'],
                  },
                ].map((tpl, i) => (
                  <TouchableOpacity
                    key={i}
                    activeOpacity={0.7}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      if (formError) setFormError(null);
                      setQuestion(tpl.question);
                      setOptions([...tpl.options]);
                    }}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 14,
                      backgroundColor: colors.wash,
                      borderWidth: 1,
                      borderColor: colors.hairline,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '600', color: colors.text }}>
                      {tpl.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
            )}

            {(editEnded || editingPoll?.contentLocked) && (
              <Text style={{ color: colors.subtle }}>{editEnded ? t.collab.pollEditEnded : t.collab.pollContentLocked}</Text>
            )}
            <Text style={[styles.inputSectionTitle, { color: colors.subtle }]}>
              {t.collab.pollQuestionLabel}
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.canvas,
                  borderColor: colors.hairline,
                  color: colors.text,
                },
              ]}
              value={question}
              onChangeText={(val) => {
                setQuestion(val);
                if (formError) setFormError(null);
              }}
              placeholder={t.collab.pollQuestionExample}
              placeholderTextColor={colors.subtle}
              editable={!editEnded && !editingPoll?.contentLocked}
            />

            {/* Advanced Poll Toggles */}
            <View style={{ paddingTop: 10, marginTop: 8, borderTopWidth: 1, borderTopColor: colors.hairline, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
                  {t.collab.pollIsMultipleChoice}
                </Text>
                <Switch
                  value={isMultipleChoice}
                  disabled={editEnded || editingPoll?.contentLocked}
                  accessibilityLabel={t.collab.pollIsMultipleChoice}
                  onValueChange={(val) => {
                    void Haptics.selectionAsync();
                    setIsMultipleChoice(val);
                  }}
                  trackColor={{ false: colors.wash, true: colors.primary }}
                  thumbColor={MOBILE_PALETTE.white}
                />
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Lock size={12} color={MOBILE_PALETTE.primary} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
                      {t.collab.pollIsAnonymous}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 10, color: colors.subtle, marginTop: 2 }}>
                    {editingPoll ? t.collab.pollPrivacyLocked : t.collab.pollAnonymousNotice}
                  </Text>
                </View>
                <Switch
                  value={isAnonymous}
                  disabled={Boolean(editingPoll)}
                  accessibilityLabel={t.collab.pollIsAnonymous}
                  onValueChange={(val) => {
                    void Haptics.selectionAsync();
                    setIsAnonymous(val);
                  }}
                  trackColor={{ false: colors.wash, true: colors.primary }}
                  thumbColor={MOBILE_PALETTE.white}
                />
              </View>
            </View>

            <Text style={[styles.inputSectionTitle, { color: colors.subtle, marginTop: 12 }]}>
              {t.collab.pollOptionsLabel}
            </Text>
            <View>
              <View style={styles.optionsInputGroup}>
                {options.map((opt, idx) => {
                  const isLockedOption = Boolean(
                    editEnded || (editingPoll?.contentLocked && idx < (editingPoll?.poll?.options?.length ?? 0)),
                  );
                  return (
                  <View key={idx} style={styles.optionInputRow}>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          flex: 1,
                          backgroundColor: colors.canvas,
                          borderColor: colors.hairline,
                          color: colors.text,
                          opacity: isLockedOption ? 0.65 : 1,
                        },
                      ]}
                      value={opt}
                      editable={!isLockedOption}
                      onChangeText={(val) => handleOptionChange(idx, val)}
                      placeholder={t.collab.pollOptionPlaceholder.replace(
                        '{index}',
                        String(idx + 1),
                      )}
                      placeholderTextColor={colors.subtle}
                    />
                    {!isLockedOption && options.length > 2 && (
                      <TouchableOpacity
                        onPress={() => handleRemoveOptionField(idx)}
                        style={styles.removeOptionBtn}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        accessibilityLabel={t.collab.removeOption}
                      >
                        <X size={15} color={colors.danger} />
                      </TouchableOpacity>
                    )}
                  </View>
                  );
                })}
              </View>
            </View>

            {!editEnded && options.length < 10 && (
              <TouchableOpacity
                onPress={handleAddOptionField}
                style={styles.addOptionBtn}
              >
                <Plus size={13} color={colors.primary} />
                <Text style={[styles.addOptionBtnText, { color: colors.primary }]}>
                  {t.collab.addOption}
                </Text>
              </TouchableOpacity>
            )}

            <Text style={[styles.inputSectionTitle, { color: colors.subtle, marginTop: 12 }]}>
              {t.collab.pollDeadline}
            </Text>
            <MobileDateTimePickerField
              value={parsePollDeadlineInput(deadline)}
              onChange={(date) => setDeadline(formatPollDeadlineInput(date.toISOString()).replace('T', ' '))}
              colors={colors}
              locale={locale}
              placeholder={t.collab.pollDeadlinePlaceholder}
              disabled={editEnded}
            />

            {formError ? (
              <Text style={[styles.inlineErrorText, { color: isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerDark }]}>
                {formError}
              </Text>
            ) : null}
        </View>
      </MobileUtilitySheetModal>

      <MobilePollVotersSheet poll={votersPoll} onClose={() => setVotersPoll(null)} />
    </View>
  );
};

const createStyles = (colors: ColorTheme, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    centerContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    noticeWrapper: {
      position: 'absolute',
      left: 16,
      right: 16,
      zIndex: 60,
    },
    noticeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.35 : 0.1,
      shadowRadius: 6,
      elevation: 4,
    },
    noticeText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
    },
    emptyContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 32,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '700',
      marginTop: 12,
      textAlign: 'center',
    },
    emptySubtitle: {
      fontSize: 12,
      textAlign: 'center',
      marginTop: 4,
      lineHeight: 18,
      marginBottom: 16,
    },
    emptyCreateBtn: {
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 999,
    },
    emptyCreateBtnText: {
      fontSize: 13,
      fontWeight: '700',
    },
    scrollList: {
      flex: 1,
    },
    listContent: {
      paddingHorizontal: 16,
      gap: 12,
    },
    fab: {
      position: 'absolute',
      right: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 12,
      paddingHorizontal: 18,
      borderRadius: 999,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.35 : 0.22,
      shadowRadius: 8,
      elevation: 4,
      zIndex: 20,
    },
    fabText: {
      fontSize: 13,
      fontWeight: '700',
    },
    pollCard: {
      borderRadius: webUserRadius.surface,
      padding: 16,
      borderWidth: 1,
    },
    pollCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    statusBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    voteCountText: {
      fontSize: 11,
    },
    cardActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconBtn: {
      padding: 4,
    },
    inlineConfirmBar: {
      borderRadius: 12,
      borderWidth: 1,
      padding: 10,
      marginBottom: 10,
      gap: 8,
    },
    inlineConfirmTitle: {
      fontSize: 12,
      fontWeight: '600',
    },
    inlineConfirmBtns: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 8,
    },
    inlineCancelBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
    },
    inlineCancelText: {
      fontSize: 11,
      fontWeight: '600',
    },
    inlineCloseConfirmBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      minWidth: 64,
      alignItems: 'center',
    },
    inlineDeleteConfirmBtn: {
      backgroundColor: MOBILE_PALETTE.dangerDark,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      minWidth: 64,
      alignItems: 'center',
    },
    inlineConfirmActionText: {
      fontSize: 11,
      fontWeight: '700',
    },
    pollQuestion: {
      fontSize: 15,
      fontWeight: '700',
      marginBottom: 12,
    },
    optionsList: {
      gap: 8,
      marginBottom: 12,
    },
    optionCard: {
      position: 'relative',
      borderWidth: 1,
      borderRadius: webUserRadius.surface,
      overflow: 'hidden',
    },
    optionProgressFill: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
    },
    optionContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 11,
      paddingHorizontal: 12,
      zIndex: 1,
      gap: 8,
    },
    optionLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
    },
    optionCheck: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionText: {
      fontSize: 13,
      fontWeight: '500',
      flex: 1,
    },
    optionPercent: {
      fontSize: 11,
      fontWeight: '600',
    },
    pollFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingTop: 8,
    },
    pollCreator: {
      fontSize: 11,
    },
    pollDate: {
      fontSize: 11,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: {
      borderRadius: webUserRadius.surface,
      borderWidth: 1,
      padding: 20,
      width: '100%',
      maxWidth: 380,
      maxHeight: '100%',
    },
    modalHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
      gap: 8,
    },
    modalTitle: {
      fontSize: 15,
      fontWeight: '700',
      flex: 1,
    },
    inputSectionTitle: {
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 13,
    },
    optionsInputGroup: {
      gap: 8,
    },
    optionInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    removeOptionBtn: {
      padding: 6,
    },
    addOptionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 10,
      alignSelf: 'flex-start',
    },
    addOptionBtnText: {
      fontSize: 12,
      fontWeight: '600',
    },
    inlineErrorText: {
      fontSize: 12,
      fontWeight: '600',
      marginTop: 8,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 8,
      marginTop: 16,
    },
    modalCancelBtn: {
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 8,
    },
    modalCancelText: {
      fontSize: 12,
      fontWeight: '600',
    },
    modalSubmitBtn: {
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: 999,
      minWidth: 96,
      alignItems: 'center',
    },
    modalSubmitText: {
      fontSize: 12,
      fontWeight: '700',
    },
  });
