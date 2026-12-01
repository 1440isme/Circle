import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  StatusBar,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Users,
  SwitchCamera,
} from 'lucide-react-native';
import { CallType, CallSessionDetailEntity, CallParticipantEntity } from '@circle/types';
import { CircleColors } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { useIceServersQuery, useLeaveCallMutation } from '../../hooks/use-call-queries';
import { useNativeCircleCall } from '../../hooks/use-native-circle-call';
import { getMobileSocket } from '../../services/socket';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';

interface MobileCallStageModalProps {
  callSession: CallSessionDetailEntity | null;
  visible: boolean;
  onClose: () => void;
}

export function MobileCallStageModal({
  callSession,
  visible,
  onClose,
}: MobileCallStageModalProps) {
  const colors = CircleColors.dark;
  const { t } = useLanguageStore();
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const leaveCallMutation = useLeaveCallMutation();

  const circleId = callSession?.circleId || null;
  const { data: members = [] } = useCircleMembersQuery(circleId);

  const { data: iceServers, isPending: isLoadingIceServers } = useIceServersQuery(visible);
  const {
    RTCView, localStream, remoteStreams, connectionState,
    isAudioMuted, isVideoMuted, toggleAudio, toggleVideo,
  } = useNativeCircleCall(
    visible && !isLoadingIceServers ? callSession?.id ?? null : null,
    callSession?.callType ?? CallType.AUDIO,
    user?.id,
    iceServers,
    onClose,
  );
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);

  // Call timer
  useEffect(() => {
    if (!visible) {
      setDurationSeconds(0);
      return;
    }
    if (connectionState !== 'connected') return;
    const interval = setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [visible, connectionState]);

  if (!visible || !callSession) return null;

  const formatDuration = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleLeaveCall = async () => {
    if (isLeaving) return;
    setIsLeaving(true);
    try {
      const socket = await getMobileSocket();
      const left = socket?.connected
        ? await socket.timeout(2500).emitWithAck('call:leave', { callSessionId: callSession.id }).catch(() => null)
        : null;
      if (!left?.success) await leaveCallMutation.mutateAsync({ callSessionId: callSession.id });
    } catch (error) {
      console.warn('Unable to leave the call session:', error);
    } finally {
      setIsLeaving(false);
      onClose();
    }
  };

  const statusText =
    connectionState === 'unsupported' ? t.calls.nativeCallBuildRequired :
    connectionState === 'media-error' ? t.calls.mediaAccessDenied :
    connectionState === 'connection-error' ? t.calls.connectionError :
    connectionState === 'waiting' ? t.calls.waitingForPeers :
    connectionState === 'connecting' ? t.common.connecting : null;

  const currentParticipants: CallParticipantEntity[] = callSession.participants || [];
  const otherParticipants = currentParticipants.filter(
    (p) => p.member?.userId !== user?.id && (p as any).userId !== user?.id,
  );

  const userDisplayName =
    user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest;

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const tileWidth = width > 400 ? '47%' : '46%';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleLeaveCall}
    >
      <StatusBar barStyle="light-content" />
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.canvas,
            paddingTop: insets.top,
          },
        ]}
      >
        {/* Top Header Bar */}
        <View style={styles.headerBar}>
          <View style={styles.headerInfo}>
            <View style={styles.badgeRow}>
              <View style={styles.liveIndicator}>
                <View style={styles.livePulseDot} />
                <Text style={styles.liveBadgeText}>
                  {callSession.callType === CallType.VIDEO
                    ? t.calls.videoStageLabel
                    : t.calls.voiceStageLabel}
                </Text>
              </View>
              {connectionState === 'connected' && (
                <Text style={styles.durationText}>{formatDuration(durationSeconds)}</Text>
              )}
            </View>
            <Text style={styles.circleName} numberOfLines={1}>
              {callSession.circle?.name || t.calls.defaultCircleName}
            </Text>
          </View>

          <View style={styles.participantCountBadge}>
            <Users size={14} color={colors.subtle} />
            <Text style={styles.participantCountText}>
              {otherParticipants.length + 1}
            </Text>
          </View>
        </View>

        {statusText && (
          <Text accessibilityRole="alert" style={styles.callStatus}>{statusText}</Text>
        )}

        {/* Stage Center Area / Participant Grid */}
        <ScrollView
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Local User Tile */}
          <View style={[styles.participantTile, { width: tileWidth, borderColor: colors.hairline }]}>
            {RTCView && localStream && callSession.callType === CallType.VIDEO && !isVideoMuted ? (
              <RTCView style={StyleSheet.absoluteFill} streamURL={localStream.toURL()} objectFit="cover" mirror />
            ) : (
              <View style={styles.avatarGlowWrapper}>
                <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.avatarInitials, { color: colors.onPrimary }]}>{getInitials(userDisplayName)}</Text>
                </View>
              </View>
            )}

            <View style={styles.tileFooter}>
              <Text style={styles.participantName} numberOfLines={1}>
                {userDisplayName} ({t.calls.youLabel})
              </Text>
              <View style={styles.micStatusBadge}>
                {isAudioMuted ? (
                  <MicOff size={12} color={colors.danger} />
                ) : (
                  <Mic size={12} color={colors.sage} />
                )}
              </View>
            </View>
          </View>

          {/* Remote Participants */}
          {otherParticipants.map((p, idx) => {
            const peerUserId = p.member?.userId || (p as any).userId;
            const memberMatch = members.find((m) => m.userId === peerUserId || m.id === p.memberId);
            const pName =
              p.member?.user?.profile?.displayName ||
              p.member?.nickname ||
              memberMatch?.user?.profile?.displayName ||
              memberMatch?.nickname ||
              p.member?.user?.email?.split('@')[0] ||
              `${t.calls.memberDefault} ${idx + 1}`;

            const peerVideo = peerUserId ? remoteStreams[peerUserId] : undefined;

            return (
              <View
                key={p.id || idx}
                style={[styles.participantTile, { width: tileWidth, borderColor: colors.hairline }]}
              >
                {RTCView && peerVideo?.getVideoTracks().length ? (
                  <RTCView style={StyleSheet.absoluteFill} streamURL={peerVideo.toURL()} objectFit="cover" />
                ) : (
                  <View style={styles.avatarGlowWrapper}>
                    <View style={[styles.avatarCircle, { backgroundColor: colors.elevated }]}>
                      <Text style={[styles.avatarInitials, { color: colors.text }]}>{getInitials(pName)}</Text>
                    </View>
                  </View>
                )}
                <View style={styles.tileFooter}>
                  <Text style={styles.participantName} numberOfLines={1}>{pName}</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* Floating Call Stage Controls Bar */}
        <View style={[styles.controlsBar, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          {/* Mic Toggle */}
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={!localStream}
            onPress={toggleAudio}
            accessibilityRole="button"
            accessibilityState={{ disabled: !localStream }}
            accessibilityLabel={isAudioMuted ? t.calls.unmuteShort : t.calls.muteShort}
            style={styles.controlBtn}
          >
            {isAudioMuted ? (
              <MicOff size={22} color={colors.danger} />
            ) : (
              <Mic size={22} color={colors.text} />
            )}
          </TouchableOpacity>

          {/* Video Toggle */}
          {callSession.callType === CallType.VIDEO && (
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={!localStream}
              onPress={toggleVideo}
              accessibilityRole="button"
              accessibilityState={{ disabled: !localStream }}
              accessibilityLabel={isVideoMuted ? t.calls.camOnShort : t.calls.camOffShort}
              style={styles.controlBtn}
            >
              {isVideoMuted ? (
                <VideoOff size={22} color={colors.danger} />
              ) : (
                <Video size={22} color={colors.text} />
              )}
            </TouchableOpacity>
          )}

          {callSession.callType === CallType.VIDEO && localStream && !isVideoMuted && (
            <TouchableOpacity
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t.moments.switchCamera}
              onPress={() => localStream.getVideoTracks()[0]?._switchCamera()}
              style={styles.controlBtn}
            >
              <SwitchCamera size={22} color={colors.text} />
            </TouchableOpacity>
          )}

          {/* End / Leave Call */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleLeaveCall}
            disabled={isLeaving}
            accessibilityRole="button"
            accessibilityState={{ disabled: isLeaving, busy: isLeaving }}
            accessibilityLabel={t.calls.leaveShort}
            style={[styles.controlBtn, styles.endCallBtn]}
          >
            <PhoneOff size={20} color={colors.text} />
            <Text style={[styles.controlBtnLabel, { color: colors.text, fontWeight: '700' }]} numberOfLines={1}>
              {t.calls.leaveShort}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  callStatus: {
    color: CircleColors.dark.subtle,
    paddingHorizontal: 16,
    paddingVertical: 8,
    textAlign: 'center',
  },
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: CircleColors.dark.hairline,
  },
  headerInfo: {
    gap: 3,
    flex: 1,
    paddingRight: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: CircleColors.dark.sage,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: CircleColors.dark.sage,
    letterSpacing: 0.5,
  },
  durationText: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.dark.subtle,
  },
  circleName: {
    fontSize: 16,
    fontWeight: '700',
    color: CircleColors.dark.text,
  },
  participantCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  participantCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: CircleColors.dark.text,
  },
  gridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
    justifyContent: 'center',
  },
  participantTile: {
    aspectRatio: 1,
    backgroundColor: CircleColors.dark.surface,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarGlowWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 22,
    fontWeight: '700',
  },
  tileFooter: {
    marginTop: 'auto',
    padding: 6,
    backgroundColor: CircleColors.dark.glass,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 6,
  },
  participantName: {
    fontSize: 12,
    fontWeight: '600',
    color: CircleColors.dark.text,
    flex: 1,
  },
  micStatusBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingTop: 18,
    paddingHorizontal: 20,
    backgroundColor: CircleColors.dark.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: CircleColors.dark.hairline,
  },
  controlBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: CircleColors.dark.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CircleColors.dark.hairline,
    gap: 3,
  },
  controlBtnLabel: {
    fontSize: 10,
    color: CircleColors.dark.subtle,
    fontWeight: '500',
  },
  endCallBtn: {
    width: 'auto',
    flexDirection: 'row',
    paddingHorizontal: 16,
    backgroundColor: CircleColors.light.danger,
  },
});
