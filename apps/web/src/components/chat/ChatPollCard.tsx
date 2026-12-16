'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Vote, Check, Clock, CheckCircle2, Lock, ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { useLanguageStore } from '../../stores/language.store';
import { usePollDetailQuery, useVotePollMutation, useAddPollOptionMutation, TOOLS_KEYS } from '../../hooks/use-circle-tools';
import { playReactionPopSound } from '../../utils/sound-effects';
import { getSocket } from '../../lib/socket';
import { ApiError } from '../../lib/api';
import { formatCollabActivityLog } from '@circle/shared';
import { ChatActivityCard } from './ChatActivityCard';
import { PollVoterStack, PollVotersModal } from '../tools/PollVoters';

interface ChatPollCardProps {
  circleId: string;
  pollId: string;
  initialQuestion?: string;
  initialOptions?: string[];
  isSenderMe?: boolean;
}

export const ChatPollCard: React.FC<ChatPollCardProps> = ({
  circleId,
  pollId,
  initialQuestion,
  initialOptions = [],
  isSenderMe = false,
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const { data: poll, isError, error } = usePollDetailQuery(circleId, pollId);
  const voteMutation = useVotePollMutation(circleId);
  const isDeleted = poll === null || (error instanceof ApiError && error.statusCode === 404);

  // Realtime Socket Listener for Poll Votes & Status Changes
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !pollId) return;

    const detailsKey = TOOLS_KEYS.pollDetail(circleId, pollId);
    const onPollUpdated = (event: { id?: string; pollId?: string }) => {
      if ((event.pollId ?? event.id) === pollId) {
        void queryClient.invalidateQueries({ queryKey: detailsKey, exact: true });
      }
    };
    const onPollDeleted = async (event: { pollId: string }) => {
      if (event.pollId !== pollId) return;
      await queryClient.cancelQueries({ queryKey: detailsKey, exact: true });
      queryClient.setQueryData(detailsKey, null);
    };

    socket.on('circle:poll-updated', onPollUpdated);
    socket.on('circle:poll-voted', onPollUpdated);
    socket.on('circle:poll-closed', onPollUpdated);
    socket.on('circle:poll-deleted', onPollDeleted);
    return () => {
      socket.off('circle:poll-updated', onPollUpdated);
      socket.off('circle:poll-voted', onPollUpdated);
      socket.off('circle:poll-closed', onPollUpdated);
      socket.off('circle:poll-deleted', onPollDeleted);
    };
  }, [circleId, pollId, queryClient]);

  const [pollClock, setPollClock] = useState(() => Date.now());
  useEffect(() => {
    if (!poll?.deadline || poll?.isClosed) return;
    const msLeft = new Date(poll.deadline).getTime() - Date.now();
    if (msLeft <= 0) return;
    const timer = setTimeout(() => setPollClock(Date.now()), Math.min(msLeft + 50, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [poll?.deadline, poll?.isClosed]);

  const question = poll?.question || initialQuestion || t.collab.pollTitle;
  const isClosed = Boolean(poll?.isClosed || (poll?.deadline && new Date(poll.deadline).getTime() <= pollClock));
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
    setDraftVotes(poll?.isMultipleChoice
      ? base.includes(id) ? base.filter((selected) => selected !== id) : [...base, id]
      : [id]);
  };

  const [isExpandedLogs, setIsExpandedLogs] = useState(false);
  const [voteError, setVoteError] = useState(false);
  const [showVoters, setShowVoters] = useState(false);
  const [isAddingOption, setIsAddingOption] = useState(false);
  const [newOptionText, setNewOptionText] = useState('');
  const [addOptionError, setAddOptionError] = useState<string | null>(null);
  const addOptionMutation = useAddPollOptionMutation(circleId);

  const handleAddOption = async () => {
    const trimmed = newOptionText.trim();
    if (!trimmed) {
      setAddOptionError(t.collab.pollNewOptionPlaceholder);
      return;
    }
    if (options.some((opt) => opt.optionText.trim().toLowerCase() === trimmed.toLowerCase())) {
      setAddOptionError(t.collab.pollOptionDuplicate);
      return;
    }
    setAddOptionError(null);
    try {
      await addOptionMutation.mutateAsync({ pollId, input: { optionText: trimmed } });
      setNewOptionText('');
      setIsAddingOption(false);
    } catch (err) {
      setAddOptionError(err instanceof Error ? err.message : t.collab.pollUpdateError);
    }
  };

  useEffect(() => {
    if (!poll?.options || poll.isAnonymous) return;
    const currentByMember = new Map<string, { actorName: string; optionNames: string[] }>();
    poll.options.forEach((opt: any) => {
      (opt.votes || []).forEach((v: any) => {
        const isMe = v.member?.userId === user?.id || (v as any).memberId === user?.id;
        const memberKey = v.member?.userId || (v as any).memberId || v.id;
        const actorName = isMe
          ? (t.collab.meLabel || 'Bạn')
          : (v.member?.user?.profile?.displayName || t.collab.memberDefault || 'Thành viên');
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
          ? (t.collab.meLabel || 'Bạn')
          : (v.member?.user?.profile?.displayName || t.collab.memberDefault || 'Thành viên');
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
          ? (t.collab.pollVotedLogMe || 'Bạn đã bình chọn cho "{option}"').replace('{option}', summary)
          : (t.collab.pollVotedLog || '{actor} đã bình chọn cho "{option}"')
              .replace('{actor}', entry.actorName)
              .replace('{option}', summary),
      });
    });

    return [...logs, ...changeLogs];
  }, [poll, user?.id, t, locale, changeLogs]);

  const handleVote = async () => {
    if (!canVote || voteMutation.isPending || !hasBallotChange) return;
    try {
      setVoteError(false);
      playReactionPopSound();
      await voteMutation.mutateAsync({
        pollId,
        input: { optionIds: ballot },
      });
      setDraftVotes(null);
    } catch {
      setVoteError(true);
    }
  };

  const activityLogs = !isDeleted && voteLogs.length > 0 ? (
    <div className="flex flex-col items-center gap-1 text-[11px] font-medium text-circle-slate dark:text-circle-dark-muted">
      {(isExpandedLogs ? voteLogs : [voteLogs[0]]).map((log) => (
        <div key={log.id} className="flex max-w-full items-center justify-center gap-1.5">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-circle-primary opacity-80" />
          <span className="truncate">{log.text}</span>
        </div>
      ))}
      {voteLogs.length > 1 && (
        <button
          type="button"
          onClick={() => setIsExpandedLogs(!isExpandedLogs)}
          className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[10px] font-bold text-circle-primary transition-colors hover:bg-circle-primary/10 active:scale-95 dark:text-circle-dark-primary"
        >
          <span>
            {isExpandedLogs
              ? (t.common.collapse || 'Thu gọn')
              : (t.common.viewMoreCount?.replace('{count}', String(voteLogs.length - 1)) || `Xem thêm (${voteLogs.length - 1})`)}
          </span>
          {isExpandedLogs ? (
            <ChevronUp className="h-2.5 w-2.5" />
          ) : (
            <ChevronDown className="h-2.5 w-2.5" />
          )}
        </button>
      )}
    </div>
  ) : undefined;

  return (
    <>
    <ChatActivityCard
      id={`message-poll-${pollId}`}
      title={question}
      status={
        <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${
          isClosed || isDeleted
            ? 'bg-circle-wash text-circle-slate dark:bg-circle-dark-wash dark:text-circle-dark-muted'
            : 'bg-circle-primary/10 text-circle-primary dark:text-circle-dark-primary'
        }`}>
          {isClosed || isDeleted ? t.collab.pollClosedBadge : t.collab.pollOpenBadge}
        </span>
      }
      footer={activityLogs}
    >
      <div className="flex flex-col gap-2.5 select-none text-left">
        {(poll?.isMultipleChoice || poll?.isAnonymous) && (
          <div className="flex flex-wrap items-center gap-1.5">
          {poll?.isMultipleChoice && (
            <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold text-[10px]">
              {t.collab.pollIsMultipleChoice}
            </span>
          )}
          {poll?.isAnonymous && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-circle-success/15 text-circle-success dark:text-circle-dark-success font-semibold text-[10px]">
              <Lock className="w-2.5 h-2.5" />
              {t.collab.pollIsAnonymous}
            </span>
          )}
          </div>
        )}

      {(isDeleted || isError) && (
        <p className="text-[11px] italic text-circle-slate dark:text-circle-dark-muted">
          {isDeleted ? t.chat.pollDeletedOrNotFound : t.collab.loadPollsError}
        </p>
      )}

      {canVote && <p className="text-xs">{t.collab.pollBallotFinal}</p>}
      {voteError && <p role="alert" className="text-xs">{t.collab.votePollError}</p>}
      {/* Options List */}
      <div className="flex flex-col gap-2 pt-0.5">
        {!isDeleted && options.map((option: any) => {
          const voteCount = option.votes?.length || 0;
          const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
          const isSelected = (draftVotes !== null ? ballot : myVotes).includes(option.id);

          return (
            <button
              key={option.id}
              type="button"
              disabled={!canVote || isError || voteMutation.isPending}
              aria-pressed={isSelected}
              onClick={() => toggleOption(option.id)}
              className={`relative overflow-hidden w-full text-left rounded-xl border p-2.5 transition-all text-xs flex items-center justify-between gap-3 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75 ${
                isSelected
                  ? isSenderMe
                    ? 'border-white/40 bg-white/20 text-current font-bold'
                    : 'border-circle-primary bg-circle-primary/10 text-circle-sage dark:text-circle-primary font-bold shadow-xs'
                  : isSenderMe
                  ? 'border-white/15 dark:border-white/20 bg-black/10 hover:bg-black/15 dark:bg-white/10 dark:hover:bg-white/15 text-current'
                  : 'border-circle-hairline dark:border-circle-dark-hairline bg-white/60 dark:bg-circle-dark-surface/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text'
              }`}
            >
              {/* Animated Progress Bar Fill */}
              <div
                style={{ width: `${percentage}%` }}
                className={`absolute inset-y-0 left-0 transition-all duration-300 pointer-events-none ${
                  isSelected
                    ? isSenderMe
                      ? 'bg-white/20'
                      : 'bg-circle-primary/20'
                    : isSenderMe
                    ? 'bg-black/10 dark:bg-white/10'
                    : 'bg-circle-slate/10 dark:bg-white/5'
                }`}
              />

              <div className="relative z-10 flex items-center gap-2 min-w-0 flex-1">
                <div
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                    isSelected
                      ? isSenderMe
                        ? 'border-current bg-current text-circle-charcoal'
                        : 'border-circle-primary bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas'
                      : isSenderMe
                      ? 'border-current/40'
                      : 'border-circle-slate/40 dark:border-circle-dark-muted/40'
                  }`}
                >
                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </div>
                <span className="truncate">{option.optionText}</span>
              </div>

              <div className="relative z-10 flex items-center gap-2 shrink-0 ml-auto">
                <PollVoterStack
                  option={option}
                  isAnonymous={poll?.isAnonymous}
                  onPress={() => setShowVoters(true)}
                />

                <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] opacity-80 tabular-nums">
                  <span>{percentage}%</span>
                  <span className="text-[10px] opacity-75">· {voteCount}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {canVote && !isError && options.length < 10 && (
        isAddingOption ? (
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newOptionText}
                onChange={(e) => {
                  setNewOptionText(e.target.value);
                  if (addOptionError) setAddOptionError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddOption();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setIsAddingOption(false);
                    setNewOptionText('');
                    setAddOptionError(null);
                  }
                }}
                maxLength={200}
                placeholder={t.collab.pollNewOptionPlaceholder}
                className={`min-w-0 flex-1 h-9 rounded-xl border px-3 text-xs focus:outline-none focus:ring-1 ${
                  isSenderMe
                    ? 'border-white/30 bg-white/15 text-current placeholder:text-current/60 focus:ring-white/50'
                    : 'border-circle-hairline dark:border-circle-dark-hairline bg-white/80 dark:bg-circle-dark-surface/80 text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 dark:placeholder:text-circle-dark-muted/60 focus:ring-circle-primary'
                }`}
              />
              <button
                type="button"
                disabled={addOptionMutation.isPending}
                onClick={() => void handleAddOption()}
                aria-label={t.common.save}
                title={t.common.save}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors disabled:opacity-50 ${
                  isSenderMe
                    ? 'bg-white/25 hover:bg-white/35 text-current'
                    : 'bg-circle-primary hover:bg-circle-sage text-circle-charcoal'
                }`}
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={addOptionMutation.isPending}
                onClick={() => {
                  setIsAddingOption(false);
                  setNewOptionText('');
                  setAddOptionError(null);
                }}
                aria-label={t.common.cancel}
                title={t.common.cancel}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                  isSenderMe
                    ? 'border-white/20 hover:bg-white/15 text-current'
                    : 'border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {addOptionError && (
              <p className={`text-[11px] font-medium ${isSenderMe ? 'text-current opacity-90' : 'text-circle-danger dark:text-circle-dark-danger'}`}>
                {addOptionError}
              </p>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setIsAddingOption(true);
              setAddOptionError(null);
            }}
            className={`w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed py-2 px-3 text-xs font-medium transition-colors ${
              isSenderMe
                ? 'border-white/25 hover:border-white/45 hover:bg-white/10 text-current/90'
                : 'border-circle-hairline dark:border-circle-dark-hairline hover:border-circle-primary/50 hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/60 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.collab.addOption}</span>
          </button>
        )
      )}

      {canVote && !isError && (
        <button type="button" disabled={!hasBallotChange || voteMutation.isPending} onClick={handleVote}
          className="min-h-11 rounded-xl bg-circle-primary px-3 text-xs font-semibold text-circle-charcoal disabled:opacity-50">
          {myVotes.length ? t.collab.pollChangeVote : t.collab.pollSubmitVote}
        </button>
      )}
      </div>
    </ChatActivityCard>
    {showVoters && poll && (
      <PollVotersModal poll={poll} onClose={() => setShowVoters(false)} />
    )}
    </>
  );
};
