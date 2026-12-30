import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, DeviceEventEmitter } from 'react-native';
import { Avatar } from '../ui/Avatar';
import { Compass, Users, ArrowRight, Trophy } from 'lucide-react-native';
import { MobileChatActivityCard } from './MobileChatActivityCard';
import { LiveWheelMessagePayload, LiveWheelSession } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { joinLiveWheelApi } from '../../services/circle-tools.service';
import { getSocket } from '../../services/socket';

import { getUiExt } from '@circle/shared';

export interface MobileLiveWheelChatEmbedProps {
  content: string;
  circleId: string;
  isSenderMe?: boolean;
  accentColor?: string;
  accentSoftBg?: string;
  onOpenLiveWheel?: (sessionId: string) => void;
}

export const MobileLiveWheelChatEmbed: React.FC<MobileLiveWheelChatEmbedProps> = ({
  content,
  circleId,
  accentColor,
  accentSoftBg,
  onOpenLiveWheel,
}) => {
  const { colors } = useThemeStore();
  const resolvedAccent = accentColor || colors.primary;
  const resolvedAccentBg = accentSoftBg || `${resolvedAccent}18`;
  const resolvedOnAccent = accentColor ? '#FFFFFF' : colors.onPrimary;
  const { locale, t } = useLanguageStore();

  const [isJoining, setIsJoining] = useState(false);

  let payload: LiveWheelMessagePayload | null = null;
  try {
    const raw = content.startsWith('[LIVE_WHEEL]:')
      ? content.replace('[LIVE_WHEEL]:', '').trim()
      : content;
    payload = JSON.parse(raw);
  } catch {
    payload = null;
  }

  const [isSessionClosed, setIsSessionClosed] = useState(payload?.stageStatus === 'finished');

  useEffect(() => {
    if (!payload) return;
    if (payload.stageStatus === 'finished') {
      setIsSessionClosed(true);
      return;
    }

    let cleanup: (() => void) | undefined;
    void getSocket().then((socket) => {
      if (!socket) return;
      const handleStageClosed = (data?: any) => {
        if (!data || !data.circleId || data.circleId === circleId) {
          setIsSessionClosed(true);
        }
      };
      socket.on('circle:live-wheel:closed', handleStageClosed);
      socket.on('circle:live-wheel:stage-closed', handleStageClosed);
      cleanup = () => {
        socket.off('circle:live-wheel:closed', handleStageClosed);
        socket.off('circle:live-wheel:stage-closed', handleStageClosed);
      };
    });

    return () => cleanup?.();
  }, [circleId, payload, payload?.stageStatus]);

  if (!payload) return null;

  const results = payload.results || [];
  const hasResults = results.length > 0;
  const isSharedBatch = payload.stageStatus === 'shared';
  const isFinished = !isSharedBatch && (payload.stageStatus === 'finished' || isSessionClosed || hasResults);
  const participants = payload.participants || [];
  const participantsCount = participants.length;

  const handleJoin = async () => {
    if (isFinished || isSharedBatch) return;
    let joinedSession: LiveWheelSession | null = null;
    try {
      setIsJoining(true);
      joinedSession = await joinLiveWheelApi(circleId, payload?.sessionId);
    } catch {
      // The stage opens anyway and shows the current state of the session.
    } finally {
      setIsJoining(false);
      DeviceEventEmitter.emit('circle:open-live-wheel', {
        circleId,
        sessionId: payload?.sessionId,
        session: joinedSession,
      });
      onOpenLiveWheel?.(payload?.sessionId || '');
    }
  };

  const title = payload.wheelTitle || (getUiExt(locale).randomWheel);
  const status = (
    <Text
      style={[
        styles.status,
        {
          color: isFinished ? colors.subtle : resolvedAccent,
          backgroundColor: isFinished ? colors.wash : resolvedAccentBg,
        },
      ]}
    >
      {isFinished ? t.collab.pollClosedBadge : t.collab.liveBadge}
    </Text>
  );
  const activityLog = (
    <View style={styles.creatorRow}>
      <Avatar name={payload.creatorName} src={payload.creatorAvatar} size={22} />
      <Text style={[styles.creatorText, { color: colors.subtle }]}>
        <Text style={[styles.creatorNameBold, { color: colors.text }]}>{payload.creatorName}</Text>{' '}
        {hasResults
          ? isSharedBatch
            ? getUiExt(locale).wheelResults2
            : getUiExt(locale).completedTheRandomWheel
          : getUiExt(locale).startedARandomWheelSession}
      </Text>
    </View>
  );

  return (
    <MobileChatActivityCard title={title} status={status} footer={activityLog}>
      {hasResults ? (
        <View style={styles.resultsBox}>
          <View style={styles.resultsHeaderRow}>
            <Trophy size={13} color={resolvedAccent} />
            <Text style={[styles.resultsHeaderText, { color: colors.subtle }]}>
              {getUiExt(locale).wheelResults2}
            </Text>
          </View>
          {results.map((item, idx) => (
            <View
              key={`${item.wheelTitle}-${idx}`}
              style={[
                styles.resultItemRow,
                {
                  backgroundColor: colors.canvas,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <Text style={[styles.resultWheelLabel, { color: colors.subtle }]} numberOfLines={1}>
                {item.wheelTitle || (locale === 'vi' ? `Vòng ${idx + 1}` : `Wheel ${idx + 1}`)}
              </Text>
              <Text style={[styles.resultWinnerText, { color: colors.text }]} numberOfLines={1}>
                {item.winner}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <>
          <View style={styles.participantsRow}>
            <Users size={13} color={resolvedAccent} />
            <Text style={[styles.participantsCountText, { color: colors.subtle }]}>
              {participantsCount > 0
                ? locale === 'vi'
                  ? `${participantsCount} người đang tham gia`
                  : `${participantsCount} participants`
                : getUiExt(locale).noParticipants}
            </Text>
          </View>
          {participantsCount > 0 && (
            <View style={styles.avatarStackRow}>
              {participants.slice(0, 5).map((p, idx) => (
                <Avatar
                  key={p.userId || idx}
                  name={p.displayName}
                  src={p.avatarUrl}
                  size={24}
                  style={{
                    borderWidth: 2,
                    borderColor: colors.surface,
                    marginRight: -6,
                  }}
                />
              ))}
              {participantsCount > 5 && (
                <Text style={[styles.moreCountText, { color: colors.subtle }]}>
                  +{participantsCount - 5}
                </Text>
              )}
            </View>
          )}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={isJoining || isFinished}
            onPress={handleJoin}
            style={[
              styles.joinBtn,
              {
                backgroundColor: isFinished ? colors.wash : resolvedAccent,
              },
            ]}
          >
            {isJoining ? (
              <ActivityIndicator size="small" color={resolvedOnAccent} />
            ) : (
              <>
                <Compass size={15} color={isFinished ? colors.subtle : resolvedOnAccent} />
                <Text
                  style={[
                    styles.joinBtnText,
                    { color: isFinished ? colors.subtle : resolvedOnAccent },
                  ]}
                >
                  {isFinished
                    ? (getUiExt(locale).stageClosed)
                    : (getUiExt(locale).joinWheel)}
                </Text>
                {!isFinished && <ArrowRight size={14} color={resolvedOnAccent} />}
              </>
            )}
          </TouchableOpacity>
        </>
      )}
    </MobileChatActivityCard>
  );
};

const styles = StyleSheet.create({
  status: {
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    fontSize: 10,
    fontWeight: '700',
  },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
  },
  creatorText: {
    fontSize: 10.5,
    lineHeight: 15,
    flexShrink: 1,
  },
  creatorNameBold: {
    fontWeight: '700',
  },
  participantsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  participantsCountText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  avatarStackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  moreCountText: {
    fontSize: 10,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  joinBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  resultsBox: {
    gap: 6,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  resultsHeaderText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  resultItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  resultWheelLabel: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  resultWinnerText: {
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 0,
  },
});
