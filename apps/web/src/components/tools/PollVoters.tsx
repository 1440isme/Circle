'use client';

import React from 'react';
import { Vote } from 'lucide-react';
import { ReactionListModal, type ReactionListMember } from '../ui/ReactionListModal';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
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
    return <img src={avatar} alt={name} loading="lazy" decoding="async" className={`${sizeClass} rounded-full object-cover shrink-0`} />;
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

export const PollVotersModal: React.FC<{
  poll: GroupPollEntity;
  onClose: () => void;
}> = ({ poll, onClose }) => {
  const t = useLanguageStore((s) => s.t);
  const membersQuery = useCircleMembersQuery(poll.isAnonymous ? null : poll.circleId);
  if (poll.isAnonymous) return null;

  const unvotedKey = '__unvoted__';
  const votedIds = new Set<string>();
  const memberItems: ReactionListMember[] = [];
  const filterTabs = poll.options.map((option) => {
    const votes = option.votes ?? [];
    for (const vote of votes) {
      if (vote.memberId) votedIds.add(vote.memberId);
      if (vote.member?.id) votedIds.add(vote.member.id);
      if (vote.member?.userId) votedIds.add(vote.member.userId);
      memberItems.push({
        id: vote.id,
        tabKey: option.id,
        name: getPollVoterName(vote, t.collab.memberDefault),
        avatarUrl: getPollVoterAvatar(vote),
        badgeLabel: option.optionText,
      });
    }
    return { key: option.id, label: option.optionText, count: votes.length };
  });

  const unvotedMembers = (membersQuery.data ?? []).filter(
    (member) => ![member.id, member.userId, member.user?.id].some((id) => id && votedIds.has(id)),
  );
  for (const member of unvotedMembers) {
    memberItems.push({
      id: `unvoted-${member.id}`,
      tabKey: unvotedKey,
      name: member.user?.profile?.displayName || member.nickname || member.user?.email?.split('@')[0] || t.collab.memberDefault,
      avatarUrl: member.user?.profile?.avatarUrl,
      badgeLabel: t.collab.pollNotVotedYet,
      includeInAll: false,
    });
  }

  return (
    <ReactionListModal
      isOpen
      onClose={onClose}
      title={t.collab.pollVotersTitle}
      subtitle={poll.question}
      headerIcon={<Vote className="h-4 w-4" />}
      filterTabs={[
        ...filterTabs,
        {
          key: unvotedKey,
          label: t.collab.pollNotVotedYet,
          count: membersQuery.data ? unvotedMembers.length : undefined,
          emptyMessage: membersQuery.isPending ? t.common.loading : membersQuery.isError ? (
            <button type="button" className="underline" onClick={() => void membersQuery.refetch()}>
              {t.common.retry}
            </button>
          ) : t.collab.pollAllMembersVoted,
        },
      ]}
      memberItems={memberItems}
      emptyMessage={t.collab.pollNoVoters}
    />
  );
};
