import React, { useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Text } from '../ui/UserTypography';
import { Vote } from 'lucide-react-native';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
import {
  MobileReactionListModal,
  MobileSheetFilterTab,
  MobileSheetMemberItem,
} from '../ui/MobileReactionListModal';
import type { GroupPollEntity, PollOptionEntity, PollVoteEntity } from '@circle/types';

/** Identity helpers shared by the avatar stack and the voters sheet (issue #244). */
export function getPollVoterName(vote: PollVoteEntity, fallback: string): string {
  return vote.member?.user?.profile?.displayName || vote.member?.nickname || fallback;
}

export function getPollVoterAvatar(vote: PollVoteEntity): string | null {
  return vote.member?.user?.profile?.avatarUrl || null;
}

const VoterAvatar: React.FC<{ vote: PollVoteEntity; fallback: string; size: number }> = ({
  vote,
  fallback,
  size,
}) => {
  const { colors } = useThemeStore();
  const avatar = getPollVoterAvatar(vote);
  const name = getPollVoterName(vote, fallback);
  if (avatar) {
    return (
      <Image
        source={{ uri: avatar }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        accessibilityLabel={name}
      />
    );
  }
  return (
    <View
      style={[
        styles.avatarFallback,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.wash },
      ]}
    >
      <Text style={{ fontSize: size * 0.42, fontWeight: '700', color: colors.primary }}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
};

/**
 * Overlapping avatar stack at the end of a poll option (Zalo-style).
 * Renders nothing for anonymous polls or options without votes — anonymous
 * polls never expose voter identities (playbook COL-14).
 */
export const MobilePollVoterStack: React.FC<{
  option: PollOptionEntity;
  isAnonymous?: boolean;
  onPress: () => void;
}> = ({ option, isAnonymous, onPress }) => {
  const { t } = useLanguageStore();
  const votes = option.votes || [];
  if (isAnonymous || votes.length === 0) return null;
  const visible = votes.slice(0, 5);
  const extra = votes.length - visible.length;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityLabel={t.collab.pollVotersTitle}
      style={styles.stackRow}
    >
      <View style={styles.stackAvatars}>
        {visible.map((vote, index) => (
          <View key={vote.id} style={[styles.stackAvatarWrap, { marginLeft: index === 0 ? 0 : -6 }]}>
            <VoterAvatar vote={vote} fallback={t.collab.memberDefault} size={20} />
          </View>
        ))}
      </View>
      {extra > 0 && (
        <Text style={styles.stackExtra}>+{extra}</Text>
      )}
    </TouchableOpacity>
  );
};

/** Voters sheet: reuses MobileReactionListModal layout and animation (issue #244). */
export const MobilePollVotersSheet: React.FC<{
  poll: GroupPollEntity | null;
  onClose: () => void;
}> = ({ poll, onClose }) => {
  const { t } = useLanguageStore();
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const { data: circleMembers = [] } = useCircleMembersQuery(
    poll && !poll.isAnonymous ? poll.circleId : null,
  );

  const { filterTabs, customItems } = useMemo(() => {
    if (!poll || poll.isAnonymous) {
      return { filterTabs: [] as MobileSheetFilterTab[], customItems: [] as MobileSheetMemberItem[] };
    }
    const tabs: MobileSheetFilterTab[] = [];
    const items: MobileSheetMemberItem[] = [];
    const votedIds = new Set<string>();

    for (const option of poll.options || []) {
      const votes = option.votes || [];
      tabs.push({
        key: option.id,
        label: option.optionText,
        count: votes.length,
      });
      for (const vote of votes) {
        if (vote.memberId) votedIds.add(vote.memberId);
        if (vote.member?.id) votedIds.add(vote.member.id);
        if (vote.member?.userId) votedIds.add(vote.member.userId);
        items.push({
          id: `${option.id}-${vote.id}`,
          tabKey: option.id,
          name: getPollVoterName(vote, t.collab.memberDefault),
          avatarUrl: getPollVoterAvatar(vote),
          badgeLabel: option.optionText,
        });
      }
    }

    const unvotedMembers = (Array.isArray(circleMembers) ? circleMembers : []).filter((m: any) => {
      const ids = [m?.id, m?.userId, m?.user?.id].filter(Boolean);
      return ids.length > 0 && !ids.some((id) => votedIds.has(id));
    });

    tabs.push({
      key: '__unvoted__',
      label: t.collab.pollNotVotedYet,
      count: unvotedMembers.length,
      emptyMessage: t.collab.pollAllMembersVoted,
    });

    for (const member of unvotedMembers) {
      const displayName =
        member?.user?.profile?.displayName ||
        member?.nickname ||
        member?.user?.email?.split('@')[0] ||
        t.collab.memberDefault;
      const avatarUrl = member?.user?.profile?.avatarUrl || null;
      items.push({
        id: `unvoted-${member?.id || member?.userId}`,
        tabKey: '__unvoted__',
        name: displayName,
        avatarUrl,
        badgeLabel: t.collab.pollNotVotedYet,
        includeInAll: false,
      });
    }

    return { filterTabs: tabs, customItems: items };
  }, [poll, circleMembers, t.collab.pollNotVotedYet, t.collab.pollAllMembersVoted, t.collab.memberDefault]);

  return (
    <MobileReactionListModal
      visible={Boolean(poll && !poll.isAnonymous)}
      onClose={onClose}
      title={t.collab.pollVotersTitle}
      subtitle={poll?.question}
      headerIcon={<Vote size={16} color={colors.primary} />}
      filterTabs={filterTabs}
      customItems={customItems}
      emptyMessage={t.collab.pollNoVoters}
      colors={colors}
      t={t}
      isDark={isDark}
    />
  );
};

const styles = StyleSheet.create({
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  stackRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stackAvatars: { flexDirection: 'row', alignItems: 'center' },
  stackAvatarWrap: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  stackExtra: { fontSize: 10, fontWeight: '700', opacity: 0.8 },
});
