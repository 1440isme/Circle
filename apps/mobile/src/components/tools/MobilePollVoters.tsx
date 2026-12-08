import React from 'react';
import { View, StyleSheet, TouchableOpacity, Modal, ScrollView, Image } from 'react-native';
import { Text } from '../ui/UserTypography';
import { X } from 'lucide-react-native';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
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

/** Voters sheet: every option with the members who picked it (issue #244). */
export const MobilePollVotersSheet: React.FC<{
  poll: GroupPollEntity | null;
  onClose: () => void;
}> = ({ poll, onClose }) => {
  const { t } = useLanguageStore();
  const { colors } = useThemeStore();
  if (!poll || poll.isAnonymous) return null;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.overlayTouch} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>
              {t.collab.pollVotersTitle}
            </Text>
            <TouchableOpacity onPress={onClose} accessibilityLabel={t.common.close} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={18} color={colors.subtle} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.sheetQuestion, { color: colors.subtle }]} numberOfLines={2}>
            {poll.question}
          </Text>
          <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
            {poll.options.map((option) => {
              const votes = option.votes || [];
              return (
                <View key={option.id} style={styles.optionGroup}>
                  <View style={styles.optionHeader}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>{option.optionText}</Text>
                    <Text style={[styles.optionCount, { color: colors.subtle }]}>
                      {t.collab.pollTotalVotes.replace('{count}', String(votes.length))}
                    </Text>
                  </View>
                  {votes.length === 0 ? (
                    <Text style={[styles.noVoters, { color: colors.subtle }]}>
                      {t.collab.pollNoVoters}
                    </Text>
                  ) : (
                    votes.map((vote) => (
                      <View key={vote.id} style={styles.voterRow}>
                        <VoterAvatar vote={vote} fallback={t.collab.memberDefault} size={26} />
                        <Text style={[styles.voterName, { color: colors.text }]}>
                          {getPollVoterName(vote, t.collab.memberDefault)}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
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
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  overlayTouch: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '80%',
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontSize: 15, fontWeight: '800' },
  sheetQuestion: { fontSize: 12, marginTop: 4, marginBottom: 12 },
  sheetScroll: { flexGrow: 0 },
  optionGroup: { marginBottom: 16 },
  optionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  optionTitle: { fontSize: 13, fontWeight: '700', flex: 1, paddingRight: 8 },
  optionCount: { fontSize: 11, fontWeight: '600' },
  noVoters: { fontSize: 11, fontStyle: 'italic' },
  voterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  voterName: { fontSize: 13 },
});
