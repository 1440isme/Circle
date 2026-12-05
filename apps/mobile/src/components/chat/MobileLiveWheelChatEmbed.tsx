import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ActivityIndicator, DeviceEventEmitter } from 'react-native';
import { Compass, Users, ArrowRight, Trophy } from 'lucide-react-native';
import { MobileChatActivityCard } from './MobileChatActivityCard';
import { LiveWheelMessagePayload, LiveWheelSession } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { joinLiveWheelApi } from '../../services/circle-tools.service';
import { getSocket } from '../../services/socket';

export interface MobileLiveWheelChatEmbedProps {
  content: string;
  circleId: string;
  isSenderMe?: boolean;
  onOpenLiveWheel?: (sessionId: string) => void;
}

export const MobileLiveWheelChatEmbed: React.FC<MobileLiveWheelChatEmbedProps> = ({
  content,
  circleId,
  onOpenLiveWheel,
}) => {
  const { colors } = useThemeStore();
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

  if (!payload) return null;

  const [isSessionClosed, setIsSessionClosed] = useState(payload.stageStatus === 'finished');

  useEffect(() => {
    if (payload?.stageStatus === 'finished') {
      setIsSessionClosed(true);
      return;
    }

    let cleanup: (() => void) | undefined;
    getSocket().then((socket) => {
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
  }, [circleId, payload?.stageStatus]);

  const results = payload.results || [];
  const hasResults = results.length > 0;
  const isFinished = payload.stageStatus === 'finished' || isSessionClosed || hasResults;
  const participants = payload.participants || [];
  const participantsCount = participants.length;

  const handleJoin = async () => {
    if (isFinished) return;
    let joinedSession: LiveWheelSession | null = null;
    try {
      setIsJoining(true);
      joinedSession = await joinLiveWheelApi(circleId, payload?.sessionId);
    } catch {}
    finally {
      setIsJoining(false);
      DeviceEventEmitter.emit('circle:open-live-wheel', {
        circleId,
        sessionId: payload?.sessionId,
        session: joinedSession,
      });
      onOpenLiveWheel?.(payload?.sessionId || '');
    }
  };

  const title = payload.wheelTitle || (locale === 'vi' ? 'Vòng quay ngẫu nhiên' : 'Random Wheel');
  const status = (
    <Text
      style={[
        styles.status,
        {
          color: isFinished ? colors.subtle : colors.primary,
          backgroundColor: isFinished ? colors.wash : `${colors.primary}18`,
        },
      ]}
    >
      {isFinished ? t.collab.pollClosedBadge : t.collab.liveBadge}
    </Text>
  );
  const activityLog = (
    <View style={styles.creatorRow}>
      {payload.creatorAvatar ? (
        <Image source={{ uri: payload.creatorAvatar }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatarFallback, { backgroundColor: `${colors.primary}20` }]}>
          <Text style={[styles.avatarFallbackText, { color: colors.primary }]}>
            {payload.creatorName?.charAt(0) || 'U'}
          </Text>
        </View>
      )}
      <Text style={[styles.creatorText, { color: colors.subtle }]}>
        <Text style={[styles.creatorNameBold, { color: colors.text }]}>{payload.creatorName}</Text>{' '}
        {hasResults
          ? locale === 'vi'
            ? 'đã hoàn tất vòng quay ngẫu nhiên'
            : 'completed the random wheel'
          : locale === 'vi'
            ? 'đã mở phiên vòng quay ngẫu nhiên'
            : 'started a random wheel session'}
      </Text>
    </View>
  );

  return (
    <MobileChatActivityCard title={title} status={status} footer={activityLog}>
      {hasResults ? (
        <View style={styles.resultsBox}>
          <View style={styles.resultsHeaderRow}>
            <Trophy size={13} color={colors.primary} />
            <Text style={[styles.resultsHeaderText, { color: colors.subtle }]}>
              {locale === 'vi' ? 'KẾT QUẢ VÒNG QUAY' : 'WHEEL RESULTS'}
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
            <Users size={13} color={colors.primary} />
            <Text style={[styles.participantsCountText, { color: colors.subtle }]}>
              {participantsCount > 0
                ? locale === 'vi'
                  ? `${participantsCount} người đang tham gia`
                  : `${participantsCount} participants`
                : locale === 'vi'
                ? 'Chưa có người tham gia'
                : 'No participants'}
            </Text>
          </View>
          {participantsCount > 0 && (
            <View style={styles.avatarStackRow}>
              {participants.slice(0, 5).map((p, idx) => (
                <View
                  key={p.userId || idx}
                  style={[
                    styles.stackedAvatar,
                    {
                      borderColor: colors.surface,
                      backgroundColor: `${colors.primary}20`,
                    },
                  ]}
                >
                  {p.avatarUrl ? (
                    <Image source={{ uri: p.avatarUrl }} style={styles.stackedImg} />
                  ) : (
                    <Text style={[styles.stackedFallbackText, { color: colors.primary }]}>
                      {p.displayName?.charAt(0) || 'U'}
                    </Text>
                  )}
                </View>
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
                backgroundColor: isFinished ? colors.wash : colors.primary,
              },
            ]}
          >
            {isJoining ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <>
                <Compass size={15} color={isFinished ? colors.subtle : colors.onPrimary} />
                <Text
                  style={[
                    styles.joinBtnText,
                    { color: isFinished ? colors.subtle : colors.onPrimary },
                  ]}
                >
                  {isFinished
                    ? (locale === 'vi' ? 'Phiên đã kết thúc' : 'Stage Closed')
                    : (locale === 'vi' ? 'Tham gia vòng quay' : 'Join Wheel')}
                </Text>
                {!isFinished && <ArrowRight size={14} color={colors.onPrimary} />}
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
  avatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  avatarFallback: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontSize: 10,
    fontWeight: 'bold',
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
  stackedAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    marginRight: -6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stackedImg: {
    width: '100%',
    height: '100%',
  },
  stackedFallbackText: {
    fontSize: 9,
    fontWeight: 'bold',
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
