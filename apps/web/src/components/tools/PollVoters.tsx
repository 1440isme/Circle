'use client';

import React from 'react';
import { X } from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import type { GroupPollEntity, PollOptionEntity, PollVoteEntity } from '@circle/types';

/** Identity helpers shared by the avatar stack and the voters sheet (issue #244). */
export function getPollVoterName(vote: PollVoteEntity, fallback: string): string {
  return (
    vote.member?.user?.profile?.displayName ||
    vote.member?.nickname ||
    fallback
  );
}

export function getPollVoterAvatar(vote: PollVoteEntity): string | null {
  return vote.member?.user?.profile?.avatarUrl || null;
}

function VoterAvatar({ vote, fallback, sizeClass }: { vote: PollVoteEntity; fallback: string; sizeClass: string }) {
  const avatar = getPollVoterAvatar(vote);
  const name = getPollVoterName(vote, fallback);
  if (avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={avatar} alt={name} className={`${sizeClass} rounded-full object-cover shrink-0`} />;
  }
  return (
    <span
      className={`${sizeClass} rounded-full bg-circle-primary/20 text-circle-sage dark:text-circle-dark-primary flex items-center justify-center text-[9px] font-bold shrink-0`}
      aria-label={name}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

/**
 * Overlapping avatar stack shown at the end of a poll option (Zalo-style).
 * Renders nothing for anonymous polls or options without votes — anonymous
 * polls never expose voter identities (playbook COL-14).
 */
export const PollVoterStack: React.FC<{
  option: PollOptionEntity;
  isAnonymous?: boolean;
  onPress: () => void;
}> = ({ option, isAnonymous, onPress }) => {
  const t = useLanguageStore((s) => s.t);
  const votes = option.votes || [];
  if (isAnonymous || votes.length === 0) return null;
  const visible = votes.slice(0, 5);
  const extra = votes.length - visible.length;
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={t.collab.pollVotersTitle}
      title={t.collab.pollVotersTitle}
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onPress();
        }
      }}
      className="relative z-10 flex items-center shrink-0 cursor-pointer"
    >
      <span className="flex -space-x-1.5">
        {visible.map((vote) => (
          <span key={vote.id} className="ring-2 ring-white dark:ring-circle-dark-surface rounded-full">
            <VoterAvatar vote={vote} fallback={t.collab.memberDefault} sizeClass="w-5 h-5" />
          </span>
        ))}
      </span>
      {extra > 0 && (
        <span className="ml-1 text-[10px] font-bold opacity-80">+{extra}</span>
      )}
    </span>
  );
};

/** Voters sheet: every option with the members who picked it (issue #244). */
export const PollVotersModal: React.FC<{
  poll: GroupPollEntity;
  onClose: () => void;
}> = ({ poll, onClose }) => {
  const t = useLanguageStore((s) => s.t);
  if (poll.isAnonymous) return null;
  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.collab.pollVotersTitle}
    >
      <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
        className="w-full sm:max-w-md max-h-[80vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-circle-dark-surface p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-1">
          <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
            {t.collab.pollVotersTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-circle-slate dark:text-circle-dark-muted mb-4">{poll.question}</p>
        <div className="flex flex-col gap-4">
          {poll.options.map((option) => {
            const votes = option.votes || [];
            return (
              <div key={option.id}>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {option.optionText}
                  </span>
                  <span className="text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted">
                    {t.collab.pollTotalVotes.replace('{count}', String(votes.length))}
                  </span>
                </div>
                {votes.length === 0 ? (
                  <p className="text-[11px] italic text-circle-slate dark:text-circle-dark-muted">
                    {t.collab.pollNoVoters}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {votes.map((vote) => (
                      <li key={vote.id} className="flex items-center gap-2">
                        <VoterAvatar vote={vote} fallback={t.collab.memberDefault} sizeClass="w-6 h-6" />
                        <span className="text-xs text-circle-charcoal dark:text-circle-dark-text">
                          {getPollVoterName(vote, t.collab.memberDefault)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
