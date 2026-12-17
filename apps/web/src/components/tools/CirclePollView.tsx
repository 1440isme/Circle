'use client';

import { LoadingIndicator } from '../ui/LoadingIndicator';
import { PollVoterStack, PollVotersModal } from './PollVoters';
import { Pill } from '../ui/Pill';
import React, { useState, useEffect, useCallback } from 'react';
import {
  Vote,
  Plus,
  Trash2,
  Pencil,
  Lock,
  Clock,
  Users,
  AlertCircle,
  Check,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useLanguageStore } from '../../stores/language.store';
import {
  usePollsQuery,
  useCreatePollMutation,
  useUpdatePollMutation,
  useAddPollOptionMutation,
  useVotePollMutation,
  useClosePollMutation,
  useDeletePollMutation,
  TOOLS_KEYS,
} from '../../hooks/use-circle-tools';
import { useCircleStore } from '../../stores/circle.store';
import { getSocket } from '../../lib/socket';
import { useCircleDetailQuery } from '../../hooks/use-circle-queries';
import { useSendMessageMutation } from '../../hooks/use-chat-queries';
import { buildPollChatShareContent, createPollAndShare, retryPollShare } from '../../lib/poll-chat-share';
import { GroupPollEntity, MessageType, UpdatePollInput } from '@circle/types';
import { formatPollDeadlineInput, getDefaultPollDeadlineInput, hasPollEnded, nextPollDeadlineDelay, parsePollDeadlineInput, MAX_POLL_OPTIONS, getPollQuickTemplates } from '@circle/shared';

interface CirclePollViewProps {
  circleId: string;
}

export const CirclePollView: React.FC<CirclePollViewProps> = ({ circleId }) => {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPoll, setEditingPoll] = useState<{
    poll: GroupPollEntity;
    contentLocked: boolean;
    initialDeadline: string;
  } | null>(null);
  // Chat parity (issue #244): a poll created here must also land in the
  // Circle chat, exactly like mobile Tools and the chat composer do.
  const { data: circleDetail } = useCircleDetailQuery(circleId);
  const defaultChannel = circleDetail?.channels?.[0];
  const sendMessageMutation = useSendMessageMutation(defaultChannel?.id ?? null);

  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [deadline, setDeadline] = useState('');
  const [isMultipleChoice, setIsMultipleChoice] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  // A poll whose creation succeeded but whose chat card failed to send
  // (PR #254 review): the modal stays open and the submit button retries
  // ONLY the share, never a second create.
  const [pendingSharePoll, setPendingSharePoll] = useState<GroupPollEntity | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    pollId: string;
    type: 'close' | 'delete';
  } | null>(null);
  const [votersPollId, setVotersPollId] = useState<string | null>(null);
  const [inlineAddPollId, setInlineAddPollId] = useState<string | null>(null);
  const [inlineOptionText, setInlineOptionText] = useState('');
  const [inlineOptionError, setInlineOptionError] = useState<string | null>(null);
  const addPollOptionMutation = useAddPollOptionMutation(circleId);

  const handleInlineAddOption = async (poll: GroupPollEntity) => {
    const trimmed = inlineOptionText.trim();
    if (!trimmed) {
      setInlineOptionError(t.collab.pollNewOptionPlaceholder);
      return;
    }
    if (poll.options.some((opt) => opt.optionText.trim().toLowerCase() === trimmed.toLowerCase())) {
      setInlineOptionError(t.collab.pollOptionDuplicate);
      return;
    }
    setInlineOptionError(null);
    try {
      await addPollOptionMutation.mutateAsync({ pollId: poll.id, input: { optionText: trimmed } });
      setInlineOptionText('');
      setInlineAddPollId(null);
    } catch (err) {
      setInlineOptionError(err instanceof Error ? err.message : t.collab.pollUpdateError);
    }
  };

  const { data: polls = [], isLoading: isLoadingPolls } = usePollsQuery(circleId);
  const votersPoll = polls.find((poll) => poll.id === votersPollId);
  const [pollClock, setPollClock] = useState(Date.now);
  const notificationPollId = useCircleStore((state) => state.notificationPollId);
  useEffect(() => {
    if (!notificationPollId || isLoadingPolls) return;
    const el = document.getElementById(`notification-poll-${notificationPollId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-circle-primary', 'shadow-lg', 'transition-all');
      setTimeout(() => el.classList.remove('ring-2', 'ring-circle-primary', 'shadow-lg'), 2500);
    }
    useCircleStore.getState().setNotificationPollId(null);
  }, [notificationPollId, isLoadingPolls, polls]);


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
  const lockedOptionCount = editingPoll?.contentLocked ? editingPoll.poll.options.length : 0;

  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !circleId) return;

    const onPollUpdated = () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.polls(circleId) });
    };

    socket.on('circle:poll-created', onPollUpdated);
    socket.on('circle:poll-updated', onPollUpdated);
    socket.on('circle:poll-voted', onPollUpdated);
    socket.on('circle:poll-closed', onPollUpdated);
    socket.on('circle:poll-deleted', onPollUpdated);

    return () => {
      socket.off('circle:poll-created', onPollUpdated);
      socket.off('circle:poll-updated', onPollUpdated);
      socket.off('circle:poll-voted', onPollUpdated);
      socket.off('circle:poll-closed', onPollUpdated);
      socket.off('circle:poll-deleted', onPollUpdated);
    };
  }, [circleId, queryClient]);

  const createPollMutation = useCreatePollMutation(circleId);
  const updatePollMutation = useUpdatePollMutation(circleId);
  const isSaving = createPollMutation.isPending || updatePollMutation.isPending || sendMessageMutation.isPending;
  const votePollMutation = useVotePollMutation(circleId);
  const [ballots, setBallots] = useState<Record<string, string[]>>({});
  const [selectedTemplateIndex, setSelectedTemplateIndex] = useState<number | null>(null);
  const closePollMutation = useClosePollMutation(circleId);
  const deletePollMutation = useDeletePollMutation(circleId);

  const handleOpenCreateModal = () => {
    setEditingPoll(null);
    setPendingSharePoll(null);
    setCreateError(null);
    setQuestion('');
    setOptions(['', '']);
    setDeadline(getDefaultPollDeadlineInput());
    setIsMultipleChoice(false);
    setIsAnonymous(false);
    setSelectedTemplateIndex(null);
    setIsCreateModalOpen(true);
  };

  const handleApplyQuickTemplate = (tpl: { question: string; options: string[] }, idx: number) => {
    if (createError) setCreateError(null);
    if (selectedTemplateIndex === idx) {
      setSelectedTemplateIndex(null);
      setQuestion('');
      setOptions(['', '']);
      return;
    }
    setSelectedTemplateIndex(idx);
    setQuestion(tpl.question);
    setOptions([...tpl.options]);
  };

  const handleOpenEditModal = (poll: GroupPollEntity) => {
    if (hasPollEnded(poll)) {
      setPollClock(Date.now());
      return;
    }
    const initialDeadline = formatPollDeadlineInput(poll.deadline);
    const contentLocked = poll.totalVotes > 0;
    setEditingPoll({ poll, contentLocked, initialDeadline });
    setPendingSharePoll(null);
    setCreateError(null);
    setQuestion(poll.question);
    setIsMultipleChoice(Boolean(poll.isMultipleChoice));
    setIsAnonymous(Boolean(poll.isAnonymous));
    setOptions(poll.options.map((option) => option.optionText));
    setDeadline(initialDeadline);
    setSelectedTemplateIndex(null);
    setIsCreateModalOpen(true);
  };

  const handleAddOptionField = () => {
    if (options.length < MAX_POLL_OPTIONS) {
      if (createError) setCreateError(null);
      setOptions([...options, '']);
    }
  };

  const handleRemoveOptionField = (idx: number) => {
    if (editingPoll?.contentLocked) {
      if (idx >= lockedOptionCount) {
        if (createError) setCreateError(null);
        setOptions(options.filter((_, i) => i !== idx));
      }
      return;
    }
    if (options.length > 2) {
      if (createError) setCreateError(null);
      setOptions(options.filter((_, i) => i !== idx));
    }
  };

  const handleOptionChange = (idx: number, val: string) => {
    if (editingPoll?.contentLocked && idx < lockedOptionCount) return;
    if (createError) setCreateError(null);
    const updated = [...options];
    updated[idx] = val;
    setOptions(updated);
  };

  const sharePollToChat = async (poll: GroupPollEntity) => {
    await sendMessageMutation.mutateAsync({
      content: buildPollChatShareContent(poll),
      type: MessageType.TEXT,
    });
  };

  const handleCloseCreateModal = useCallback(() => {
    if (pendingSharePoll) {
      // The poll exists; closing must not pretend the share succeeded.
      setPollError(t.collab.pollCreatedChatShareFailed);
      setPendingSharePoll(null);
    }
    setIsCreateModalOpen(false);
  }, [pendingSharePoll, t.collab.pollCreatedChatShareFailed]);

  useEffect(() => {
    if (!isCreateModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseCreateModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCreateModalOpen, handleCloseCreateModal]);

  const handleSavePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (pendingSharePoll) {
      // Retry path (PR #254 review): re-send only the chat card for the
      // already-created poll; never run the create mutation again.
      try {
        await retryPollShare(pendingSharePoll, sharePollToChat);
        setPendingSharePoll(null);
        setIsCreateModalOpen(false);
      } catch {
        setCreateError(t.collab.pollCreatedChatShareFailed);
      }
      return;
    }
    if (liveEditingPoll && hasPollEnded(liveEditingPoll)) {
      setCreateError(t.collab.pollEditEnded);
      setPollClock(Date.now());
      return;
    }
    setCreateError(null);
    const validOptions = options.map((option) => option.trim()).filter(Boolean);
    if (!editingPoll?.contentLocked) {
      if (!question.trim()) {
        setCreateError(t.collab.pollValidationQuestion);
        return;
      }
    }
    if (validOptions.length < 2 || validOptions.length > MAX_POLL_OPTIONS ||
        new Set(validOptions.map((option) => option.toLowerCase())).size !== validOptions.length) {
      setCreateError(t.collab.pollDistinctOptions);
      return;
    }

    const deadlineChanged = !editingPoll || deadline !== editingPoll.initialDeadline;
    const parsedDeadline = deadlineChanged ? parsePollDeadlineInput(deadline) : null;
    if (deadlineChanged && deadline.trim() && (!parsedDeadline || parsedDeadline <= new Date())) {
      setCreateError(t.collab.pollInvalidDeadline);
      return;
    }
    if (!editingPoll && !defaultChannel) {
      setCreateError(t.collab.pollChatUnavailable);
      return;
    }
    try {
      if (editingPoll) {
        const input: UpdatePollInput = {};
        const previousOptions = editingPoll.poll.options.map((option) => option.optionText);
        if (!editingPoll.contentLocked) {
          if (question.trim() !== editingPoll.poll.question) input.question = question.trim();
          if (isMultipleChoice !== Boolean(editingPoll.poll.isMultipleChoice)) {
            input.isMultipleChoice = isMultipleChoice;
          }
          if (validOptions.length !== previousOptions.length ||
              validOptions.some((option, index) => option !== previousOptions[index])) {
            input.options = validOptions;
          }
        } else if (validOptions.length > previousOptions.length) {
          input.options = validOptions;
        }
        if (deadlineChanged) input.deadline = parsedDeadline?.toISOString() ?? null;
        if (Object.keys(input).length === 0) {
          setIsCreateModalOpen(false);
          return;
        }
        await updatePollMutation.mutateAsync({ pollId: editingPoll.poll.id, input });
      } else {
        // Post the poll card into the Circle chat (issue #244), mirroring
        // mobile Tools. If the share fails, the poll stays "share pending"
        // and the modal stays open so the user can retry the share alone
        // (PR #254 review) instead of recreating the poll.
        const result = await createPollAndShare({
          createPoll: () =>
            createPollMutation.mutateAsync({
              question: question.trim(),
              options: validOptions,
              deadline: parsedDeadline?.toISOString(),
              isMultipleChoice,
              isAnonymous,
            }),
          sharePoll: sharePollToChat,
        });
        if (result.status === 'share-pending') {
          setPendingSharePoll(result.poll);
          setCreateError(t.collab.pollCreatedChatShareFailed);
          return;
        }
      }
      setIsCreateModalOpen(false);
    } catch (err: any) {
      setCreateError(err?.message || (editingPoll ? t.collab.pollUpdateError : t.collab.createPollError));
    }
  };

  const handleVote = async (pollId: string, optionIds: string[]) => {
    setPollError(null);
    try {
      await votePollMutation.mutateAsync({
        pollId,
        input: { optionIds },
      });
      setBallots((current) => {
        const next = { ...current };
        delete next[pollId];
        return next;
      });
    } catch (err: any) {
      setPollError(err?.message || t.collab.votePollError);
    }
  };

  const handleConfirmPollAction = async () => {
    if (!pendingAction) return;
    setPollError(null);
    try {
      if (pendingAction.type === 'close') {
        await closePollMutation.mutateAsync(pendingAction.pollId);
      } else {
        await deletePollMutation.mutateAsync(pendingAction.pollId);
      }
      setPendingAction(null);
    } catch (err: any) {
      setPollError(
        err?.message ||
          (pendingAction.type === 'close' ? t.collab.closePollError : t.collab.deletePollError),
      );
    }
  };

  return (
    <div className="relative flex-1 flex flex-col h-full bg-circle-canvas dark:bg-circle-dark-surface overflow-hidden transition-colors">
      {/* Floating Pill Controls (Full gần sát lề như lịch hẹn sự kiện) */}
      <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-20 flex items-center justify-end px-4 md:px-6">
        <Pill variant="primary" className="pointer-events-auto" onClick={handleOpenCreateModal}>
          <Plus className="h-4 w-4" />
          <span>{t.collab.createPoll}</span>
        </Pill>
      </div>

      {/* Poll Cards List (Scroll-under content with safe top padding) */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-28 lg:pt-20 pb-12">
        {pollError && (
          <div className="mb-4 max-w-5xl mx-auto flex items-center justify-between gap-2 rounded-2xl border border-circle-danger/30 bg-circle-danger/10 px-4 py-2.5 text-xs font-medium text-circle-danger dark:text-circle-dark-danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{pollError}</span>
            </div>
            <button
              type="button"
              onClick={() => setPollError(null)}
              className="p-1 hover:opacity-75"
              aria-label={t.common.close}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {isLoadingPolls ? (
          <div className="h-64 flex items-center justify-center">
            <LoadingIndicator label={t.common.loading} size="lg" />
          </div>
        ) : polls.length === 0 ? (
          <div className="h-72 max-w-2xl mx-auto flex flex-col items-center justify-center text-center p-8 border border-dashed border-circle-hairline dark:border-circle-dark-hairline rounded-2xl bg-white/70 dark:bg-circle-dark-surface/70">
            <Vote className="w-8 h-8 text-circle-slate dark:text-circle-dark-muted opacity-70 mb-3" />
            <h3 className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text mb-1">
              {t.collab.pollEmptyTitle}
            </h3>
            <p className="text-xs text-circle-slate dark:text-circle-dark-muted max-w-sm mb-5">
              {t.collab.pollEmptyDesc}
            </p>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-1.5 px-5 h-9 rounded-full bg-circle-primary hover:bg-circle-sage text-circle-charcoal hover:text-circle-charcoal text-xs sm:text-sm font-semibold transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{t.collab.pollCreateFirst}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-5xl mx-auto">
            {polls.map((poll) => {
              const isClosed = hasPollEnded(poll, Math.max(Date.now(), pollClock));
              const recordedVotes = poll.userVotedOptionIds ?? (poll.userVotedOptionId ? [poll.userVotedOptionId] : []);
              const ballot = (ballots[poll.id] ?? []).filter((id) => poll.options.some((option) => option.id === id));
              const hasDraft = ballots[poll.id] !== undefined;
              const canVote = !isClosed;
              const hasBallotChange =
                ballot.length > 0 &&
                (recordedVotes.length === 0 ||
                  ballot.length !== recordedVotes.length ||
                  ballot.some((id) => !recordedVotes.includes(id)));
              const toggleOption = (id: string) => {
                const base = hasDraft ? ballot : recordedVotes;
                setBallots((current) => ({
                  ...current,
                  [poll.id]: poll.isMultipleChoice
                    ? base.includes(id) ? base.filter((selected) => selected !== id) : [...base, id]
                    : [id],
                }));
              };
              const isPendingAction = pendingAction?.pollId === poll.id;

              return (
                <div
                  key={poll.id}
                  id={`notification-poll-${poll.id}`}
                  className="min-w-0 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas p-4 sm:p-5 transition-colors flex flex-col justify-between"
                >
                  <div>
                    {/* Header Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isClosed ? (
                          <Pill size="sm" variant="muted">
                            <Lock className="w-3 h-3" /> {t.collab.pollClosedBadge}
                          </Pill>
                        ) : (
                          <Pill size="sm" variant="success">
                            <span className="w-1.5 h-1.5 rounded-full bg-circle-charcoal/70 dark:bg-white/70" />
                            {t.collab.pollOpenBadge}
                          </Pill>
                        )}
                        <span className="text-xs text-circle-slate dark:text-circle-dark-muted">
                          {t.collab.pollTotalVotes.replace('{count}', String(poll.totalVotes))}
                        </span>
                      </div>

                      {/* Actions */}
                      {poll.canManage && (
                      <div className="flex items-center gap-1 shrink-0">
                        {!isClosed && (
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(poll)}
                            className="p-1.5 text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash rounded-lg"
                            aria-label={t.collab.pollEditTitle}
                            title={t.collab.pollEditTitle}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {!isClosed && (
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction(
                                isPendingAction && pendingAction?.type === 'close'
                                  ? null
                                  : { pollId: poll.id, type: 'close' },
                              )
                            }
                            className="p-1.5 text-circle-slate dark:text-circle-dark-muted hover:text-circle-warning dark:hover:text-circle-warning rounded-lg hover:bg-circle-warning/10 transition-colors"
                            title={t.collab.pollCloseTitle}
                          >
                            <Lock className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction(
                              isPendingAction && pendingAction?.type === 'delete'
                                ? null
                                : { pollId: poll.id, type: 'delete' },
                            )
                          }
                          className="p-1.5 text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger rounded-lg hover:bg-circle-danger/10 transition-colors"
                          title={t.collab.pollDeleteTitle}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      )}
                    </div>

                    {/* Inline Confirmation Bar */}
                    {isPendingAction && (
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-circle-warning/30 bg-circle-warning/10 px-3 py-2 text-xs">
                        <span className="text-circle-charcoal dark:text-circle-dark-text font-medium">
                          {pendingAction.type === 'close'
                            ? `${t.collab.pollCloseConfirm} ${t.collab.pollCloseDesc}`
                            : t.collab.pollDeleteConfirm}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                          <button
                            type="button"
                            onClick={() => setPendingAction(null)}
                            className="px-2.5 py-1 rounded-lg text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash font-semibold"
                          >
                            {t.common.cancel}
                          </button>
                          <button
                            type="button"
                            disabled={closePollMutation.isPending || deletePollMutation.isPending}
                            onClick={handleConfirmPollAction}
                            className={`px-2.5 py-1 rounded-lg text-white font-semibold disabled:opacity-50 ${
                              pendingAction.type === 'close'
                                ? 'bg-circle-warning hover:bg-circle-warning'
                                : 'bg-circle-danger hover:bg-circle-danger'
                            }`}
                          >
                            {t.common.confirm}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Question */}
                    <h3 className="text-[15px] font-semibold leading-snug text-circle-charcoal dark:text-circle-dark-text mb-3.5">
                      {poll.question}
                    </h3>

                    {/* Options List */}
                    <div className="space-y-2 mb-4">
                      {poll.options.map((opt) => {
                        const isSelected = (hasDraft ? ballot : recordedVotes).includes(opt.id);

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!canVote || votePollMutation.isPending}
                            aria-pressed={isSelected}
                            onClick={() => toggleOption(opt.id)}
                            className={`w-full text-left relative overflow-hidden rounded-xl border px-3.5 py-2.5 transition-colors ${
                              isSelected
                                ? 'border-circle-charcoal/40 dark:border-white/30 bg-black/[0.02] dark:bg-white/[0.04]'
                                : 'border-circle-hairline dark:border-circle-dark-hairline hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
                            } ${isClosed ? 'cursor-default' : 'cursor-pointer'}`}
                          >
                            {/* Animated Percentage Fill Bar */}
                            <div
                              style={{ width: `${opt.percentage}%` }}
                              className={`absolute top-0 bottom-0 left-0 transition-all duration-500 ease-out pointer-events-none ${
                                isSelected
                                  ? 'bg-black/[0.06] dark:bg-white/[0.11]'
                                  : 'bg-black/[0.03] dark:bg-white/[0.05]'
                              }`}
                            />

                            <div className="relative z-10 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div
                                  className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center transition-colors ${
                                    isSelected
                                      ? 'border-circle-primary bg-circle-primary text-circle-charcoal'
                                      : 'border-circle-hairline dark:border-white/20'
                                  }`}
                                >
                                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </div>
                                <span
                                  className={`text-sm leading-snug break-words ${
                                    isSelected
                                      ? 'font-semibold text-circle-charcoal dark:text-circle-dark-text'
                                      : 'font-normal text-circle-charcoal dark:text-circle-dark-text'
                                  }`}
                                >
                                  {opt.optionText}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 ml-auto">
                                <PollVoterStack option={opt} isAnonymous={poll.isAnonymous} onPress={() => setVotersPollId(poll.id)} />

                                <div className="flex items-center gap-1.5 text-xs font-medium text-circle-charcoal dark:text-circle-dark-text shrink-0">
                                  <span>{t.collab.pollVoteUnit.replace('{count}', String(opt.voteCount))}</span>
                                  <span className="text-circle-slate dark:text-circle-dark-muted font-normal">
                                    ({opt.percentage}%)
                                  </span>
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                      {canVote && poll.options.length < 10 && (
                        inlineAddPollId === poll.id ? (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={inlineOptionText}
                                onChange={(e) => {
                                  setInlineOptionText(e.target.value);
                                  if (inlineOptionError) setInlineOptionError(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleInlineAddOption(poll);
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    setInlineAddPollId(null);
                                    setInlineOptionText('');
                                    setInlineOptionError(null);
                                  }
                                }}
                                maxLength={200}
                                placeholder={t.collab.pollNewOptionPlaceholder}
                                className="min-w-0 flex-1 h-9 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-3 text-xs text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 dark:placeholder:text-circle-dark-muted/60 focus:outline-none focus:ring-1 focus:ring-circle-primary"
                              />
                              <button
                                type="button"
                                disabled={addPollOptionMutation.isPending}
                                onClick={() => void handleInlineAddOption(poll)}
                                aria-label={t.common.save}
                                title={t.common.save}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={addPollOptionMutation.isPending}
                                onClick={() => {
                                  setInlineAddPollId(null);
                                  setInlineOptionText('');
                                  setInlineOptionError(null);
                                }}
                                aria-label={t.common.cancel}
                                title={t.common.cancel}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted transition-colors cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            {inlineOptionError && (
                              <p className="text-[11px] font-medium text-circle-danger dark:text-circle-dark-danger">
                                {inlineOptionError}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setInlineAddPollId(poll.id);
                              setInlineOptionText('');
                              setInlineOptionError(null);
                            }}
                            className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-circle-hairline dark:border-circle-dark-hairline py-2 px-3 text-xs font-medium text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text hover:border-circle-primary/50 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{t.collab.addOption}</span>
                          </button>
                        )
                      )}

                      {canVote && hasBallotChange && (
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            disabled={votePollMutation.isPending}
                            onClick={() => handleVote(poll.id, ballot)}
                            className="h-9 rounded-full bg-circle-primary hover:bg-circle-sage px-4 text-xs font-semibold text-circle-charcoal hover:text-circle-charcoal disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {recordedVotes.length ? t.collab.pollChangeVote : t.collab.pollSubmitVote}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer Info */}
                  <div className="pt-3 border-t border-circle-hairline/70 dark:border-circle-dark-hairline flex items-center justify-between text-[11px] text-circle-slate dark:text-circle-dark-muted gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {t.collab.pollCreatedBy.replace(
                          '{name}',
                          poll.creator?.user?.profile?.displayName || t.collab.memberDefault,
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {poll.isMultipleChoice && (
                        <span className="px-2 py-0.5 rounded-full border border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-circle-dark-muted font-medium text-[10px]">
                          {t.collab.pollIsMultipleChoice || 'Nhiều lựa chọn'}
                        </span>
                      )}
                      {poll.isAnonymous && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-circle-dark-muted font-medium text-[10px]">
                          <Lock className="w-2.5 h-2.5" />
                          {t.collab.pollIsAnonymous || 'Ẩn danh'}
                        </span>
                      )}
                      {poll.deadline && (
                        <div className="flex items-center gap-1 text-circle-slate dark:text-circle-dark-muted font-medium shrink-0">
                          <Clock className="w-3 h-3" />
                          <span>
                            {t.collab.pollDeadlinePrefix.replace(
                              '{date}',
                              new Date(poll.deadline).toLocaleString(dateLocale, { dateStyle: 'short', timeStyle: 'short' }),
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  {!!poll.deadlineChanges?.length && (
                    <details className="mt-2 text-xs text-circle-slate dark:text-circle-dark-muted">
                      <summary className="cursor-pointer">{t.collab.pollDeadlineHistory}</summary>
                      <ul className="mt-1 space-y-1">
                        {poll.deadlineChanges.map((change, index) => {
                          const changedAt = new Date(change.changedAt).toLocaleString(dateLocale);
                          const label = change.deadline
                            ? t.collab.pollDeadlineChanged.replace('{deadline}', new Date(change.deadline).toLocaleString(dateLocale))
                            : t.collab.pollDeadlineRemoved;
                          return <li key={index}>{label.replace('{changedAt}', changedAt)}</li>;
                        })}
                      </ul>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Create / Edit Poll */}
      {isCreateModalOpen && (
        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
          onClick={(e) => e.target === e.currentTarget && !isSaving && handleCloseCreateModal()}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline p-6 shadow-2xl animate-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline mb-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <Vote className="w-5 h-5 text-circle-sage dark:text-circle-primary shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {editingPoll ? t.collab.pollEditTitle : t.collab.pollCreateModalTitle}
                  </h3>
                  <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">
                    {t.collab.createPollHint}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseCreateModal}
                disabled={isSaving}
                className="p-1 rounded-lg text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createError && (
              <div className="mb-3 flex items-center gap-1.5 rounded-xl bg-circle-danger/10 border border-circle-danger/20 px-3 py-2 text-xs font-medium text-circle-danger dark:text-circle-dark-danger shrink-0">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form
              id="circle-poll-form"
              onSubmit={handleSavePoll}
              className="flex flex-col flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-3.5 pr-1 pb-2"
            >
              {(editEnded || editingPoll?.contentLocked) && (
                <p className="text-xs text-circle-slate dark:text-circle-dark-muted">
                  {editEnded ? t.collab.pollEditEnded : t.collab.pollContentLocked}
                </p>
              )}

              {/* Quick Template Chips */}
              {!editingPoll && (
                <div>
                  <label className="block text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted mb-1.5">
                    {t.collab.pollQuickTemplates || 'Mẫu bình chọn nhanh'}
                  </label>
                  <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
                    {getPollQuickTemplates(locale, t.collab).map((tpl, i) => {
                      const isSelected = selectedTemplateIndex === i;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleApplyQuickTemplate(tpl, i)}
                          className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-xs border transition-all active:scale-95 cursor-pointer ${
                            isSelected
                              ? 'border-circle-primary bg-circle-primary/10 text-circle-sage dark:text-circle-dark-primary font-bold shadow-xs'
                              : 'border-circle-hairline dark:border-circle-dark-border bg-circle-canvas dark:bg-circle-dark-canvas font-medium text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-hover'
                          }`}
                        >
                          {tpl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Group 1: Question */}
              <div className="rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 overflow-hidden">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => {
                    if (createError) setCreateError(null);
                    setQuestion(e.target.value);
                  }}
                  placeholder={`${t.collab.pollQuestionLabel} *`}
                  disabled={editEnded || editingPoll?.contentLocked}
                  required
                  className="w-full px-3.5 py-3 bg-transparent text-circle-charcoal dark:text-circle-dark-text text-sm font-medium placeholder:text-circle-slate/60 outline-none disabled:text-circle-slate dark:disabled:text-circle-dark-muted disabled:cursor-not-allowed"
                />
              </div>

              {/* Group 2: Options */}
              <div className="rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 divide-y divide-circle-hairline dark:divide-circle-dark-hairline overflow-hidden">
                <div className="max-h-48 overflow-y-auto divide-y divide-circle-hairline dark:divide-circle-dark-hairline">
                  {options.map((opt, idx) => {
                    const isLockedOption = editEnded || (Boolean(editingPoll?.contentLocked) && idx < lockedOptionCount);
                    const canRemoveOption = !editEnded && (editingPoll?.contentLocked ? idx >= lockedOptionCount : options.length > 2);
                    return (
                      <div
                        key={idx}
                        className={`flex items-center gap-2 pr-2 ${
                          isLockedOption ? 'bg-circle-wash/40 dark:bg-circle-dark-wash/30' : ''
                        }`}
                      >
                        <input
                          type="text"
                          value={opt}
                          disabled={isLockedOption}
                          autoFocus={Boolean(editingPoll?.contentLocked) && idx >= lockedOptionCount && idx === options.length - 1}
                          onChange={(e) => handleOptionChange(idx, e.target.value)}
                          placeholder={t.collab.pollOptionPlaceholder.replace('{index}', String(idx + 1))}
                          required={!editingPoll?.contentLocked || idx < lockedOptionCount}
                          className="flex-1 px-3.5 py-2.5 bg-transparent text-circle-charcoal dark:text-circle-dark-text text-xs placeholder:text-circle-slate/60 outline-none disabled:text-circle-slate dark:disabled:text-circle-dark-muted disabled:cursor-not-allowed"
                        />
                        {Boolean(editingPoll?.contentLocked) && idx < lockedOptionCount && (
                          <span
                            className="p-1.5 text-circle-slate/70 dark:text-circle-dark-muted/70 shrink-0"
                            title={t.collab.pollOptionLocked}
                            aria-label={t.collab.pollOptionLocked}
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {canRemoveOption && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOptionField(idx)}
                            className="p-1.5 text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger rounded-lg hover:bg-circle-wash dark:hover:bg-circle-dark-hover cursor-pointer"
                            title={t.collab.removeOption}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!editEnded && options.length < MAX_POLL_OPTIONS && (
                  <button
                    type="button"
                    onClick={handleAddOptionField}
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-circle-sage dark:text-circle-dark-primary hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/60 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {t.collab.addOption}
                  </button>
                )}
              </div>

              {/* Group 3: Settings & Deadline */}
              <div className="rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 divide-y divide-circle-hairline dark:divide-circle-dark-hairline overflow-hidden">
                <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer select-none">
                  <span className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text">
                    {t.collab.pollIsMultipleChoice}
                  </span>
                  <input
                    id="circle-poll-anonymous"
                    type="checkbox"
                    checked={isMultipleChoice}
                    disabled={editEnded || editingPoll?.contentLocked}
                    onChange={(e) => setIsMultipleChoice(e.target.checked)}
                    className="w-4 h-4 rounded text-circle-primary focus:ring-circle-primary accent-circle-primary cursor-pointer"
                  />
                </label>

                <label
                  htmlFor="circle-poll-anonymous"
                  aria-label={t.collab.pollIsAnonymous}
                  className="flex items-start justify-between gap-3 px-3.5 py-2.5 cursor-pointer select-none"
                >
                  <div>
                    <span className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text flex items-center gap-1.5">
                      <Lock className="w-3 h-3 text-circle-success" />
                      {t.collab.pollIsAnonymous}
                    </span>
                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted mt-0.5">
                      {editingPoll ? t.collab.pollPrivacyLocked : t.collab.pollAnonymousNotice}
                    </p>
                  </div>
                  <input
                    id="circle-poll-anonymous"
                    type="checkbox"
                    checked={isAnonymous}
                    disabled={Boolean(editingPoll)}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="w-4 h-4 rounded text-circle-primary focus:ring-circle-primary accent-circle-primary mt-0.5 cursor-pointer shrink-0"
                  />
                </label>

                <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                  <label className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text shrink-0">
                    {t.collab.pollDeadline}
                  </label>
                  <input
                    type="datetime-local"
                    value={deadline}
                    disabled={editEnded}
                    onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="min-w-0 max-w-full px-2.5 py-1.5 rounded-lg border border-circle-hairline dark:border-circle-dark-border bg-white dark:bg-circle-dark-bg text-circle-charcoal dark:text-circle-dark-text text-xs outline-none focus:border-circle-primary [color-scheme:light] dark:[color-scheme:dark]"
                  />
                </div>
              </div>
            </form>

            {/* Footer */}
            <div className="flex justify-end gap-2.5 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline mt-3 shrink-0">
              <button
                type="button"
                onClick={handleCloseCreateModal}
                disabled={isSaving}
                className="px-4 h-9 text-xs sm:text-sm font-semibold text-circle-slate dark:text-circle-dark-muted hover:bg-black/[0.04] dark:hover:bg-white/[0.06] rounded-full transition-all active:scale-95 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                form="circle-poll-form"
                disabled={isSaving || editEnded}
                className="px-5 h-9 text-xs sm:text-sm font-semibold bg-circle-primary hover:bg-circle-sage text-circle-charcoal hover:text-circle-charcoal rounded-full shadow-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {pendingSharePoll ? t.collab.pollShareRetry : editingPoll ? t.common.save : isSaving ? t.collab.pollCreating : t.collab.createPoll}
              </button>
            </div>
          </div>
        </div>
      )}
      {votersPoll && (
        <PollVotersModal key={votersPoll.id} poll={votersPoll} onClose={() => setVotersPollId(null)} />
      )}
    </div>
  );
};
