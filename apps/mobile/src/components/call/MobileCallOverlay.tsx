import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  PanResponder,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  Volume1,
  Volume2,
} from 'lucide-react-native';
import { CircleColors, formatCallDuration, getCallStageLayout, type CallPeerStatus } from '@circle/shared';
import { CallType, type CallSessionDetailEntity } from '@circle/types';
import { useActiveCallQuery } from '../../hooks/use-call-queries';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
import type { NativeCallFailure, NativeCallPeer, NativeCircleCall } from '../../hooks/use-native-circle-call';
import { useAuthStore } from '../../stores/auth.store';
import { useCircleStore } from '../../stores/circle.store';
import { useLanguageStore } from '../../stores/language.store';
import { Text } from '../ui/UserTypography';
import { MobileCallTile, type MobileCallMember } from './MobileCallTile';

const colors = CircleColors.dark;
const MINI_WIDTH = 148;
const MINI_TILE_HEIGHT = 176;
const MINI_HEIGHT = MINI_TILE_HEIGHT + 52;
const MINI_MARGIN = 12;
const SELF_VIEW_LONG_SIDE = 156;
const SELF_VIEW_SHORT_SIDE = 104;

interface MobileCallOverlayProps {
  session: CallSessionDetailEntity;
  call: NativeCircleCall;
  isInPictureInPicture: boolean;
  onLeave: () => void;
}

function useDuration(startedAt: number | null): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return startedAt === null ? null : formatCallDuration((now - startedAt) / 1000);
}

function CallButton({
  label,
  isActive = false,
  isDanger = false,
  isCompact = false,
  onPress,
  children,
}: {
  label: string;
  isActive?: boolean;
  isDanger?: boolean;
  isCompact?: boolean;
  onPress: () => void;
  children: React.ReactElement;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      hitSlop={isCompact ? 4 : 0}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isActive }}
      style={[
        styles.button,
        isCompact && styles.buttonCompact,
        isActive && { backgroundColor: colors.text },
        isDanger && { backgroundColor: CircleColors.light.danger },
      ]}
    >
      {children}
    </TouchableOpacity>
  );
}

/** Something small that floats above the content. It can be dragged and comes to rest at the nearest side. */
function FloatingWindow({ width, height, insets, children }: {
  width: number;
  height: number;
  /** Space at the top and bottom where the window must not come to rest. */
  insets: { top: number; bottom: number };
  children: React.ReactNode;
}) {
  const screen = useWindowDimensions();
  const [initial] = useState(() => ({ x: screen.width - width - MINI_MARGIN, y: insets.top + MINI_MARGIN }));
  const [position] = useState(() => new Animated.ValueXY(initial));
  const settledRef = useRef(initial);

  const settle = useMemo(() => {
    return (x: number, y: number) => {
      const top = insets.top + MINI_MARGIN;
      const target = {
        x: x + width / 2 < screen.width / 2 ? MINI_MARGIN : screen.width - width - MINI_MARGIN,
        y: Math.max(top, Math.min(y, screen.height - insets.bottom - height - MINI_MARGIN)),
      };
      settledRef.current = target;
      Animated.spring(position, { toValue: target, bounciness: 4, useNativeDriver: false }).start();
    };
  }, [height, insets.bottom, insets.top, position, screen.height, screen.width, width]);

  // Rotation, split screen or the call buttons can end up where the window is.
  useEffect(() => settle(settledRef.current.x, settledRef.current.y), [settle]);

  const panHandlers = useMemo(() => {
    const drag = (dx: number, dy: number) => ({ x: settledRef.current.x + dx, y: settledRef.current.y + dy });
    const finish = (dx: number, dy: number) => {
      const { x, y } = drag(dx, dy);
      settle(x, y);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.hypot(dx, dy) > 6,
      onPanResponderMove: (_, { dx, dy }) => position.setValue(drag(dx, dy)),
      onPanResponderRelease: (_, { dx, dy }) => finish(dx, dy),
      onPanResponderTerminate: (_, { dx, dy }) => finish(dx, dy),
    }).panHandlers;
  }, [position, settle]);

  return (
    <Animated.View
      {...panHandlers}
      style={[styles.floating, { width, height, transform: position.getTranslateTransform() }]}
    >
      {children}
    </Animated.View>
  );
}

/** The current call: full size, minimized above the app, or alone in the Android picture-in-picture window. */
export function MobileCallOverlay({ session, call, isInPictureInPicture, onLeave }: MobileCallOverlayProps) {
  const t = useLanguageStore((s) => s.t);
  const user = useAuthStore((s) => s.user);
  const isMinimized = useCircleStore((s) => s.isCallMinimized);
  const setMinimized = useCircleStore((s) => s.setCallMinimized);
  const { data: members = [] } = useCircleMembersQuery(session.circleId);
  const { data: activeCall } = useActiveCallQuery(session.circleId);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [barHeights, setBarHeights] = useState({ top: 0, bottom: 0 });
  const [areControlsHidden, setControlsHidden] = useState(false);
  const duration = useDuration(call.connectedAt);
  const isVideoCall = session.callType === CallType.VIDEO;
  const isFullSize = !isInPictureInPicture && (!isMinimized || call.failure !== null);

  useEffect(() => {
    if (!isFullSize) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (call.failure) onLeave();
      else setMinimized(true);
      return true;
    });
    return () => subscription.remove();
  }, [call.failure, isFullSize, onLeave, setMinimized]);

  const failureText: Record<NativeCallFailure, string> = {
    full: t.calls.callFull,
    forbidden: t.calls.callForbidden,
    replaced: t.calls.callReplaced,
    failed: t.calls.connectionError,
    'media-denied': t.calls.mediaAccessDenied,
    unsupported: t.calls.nativeCallBuildRequired,
  };
  const peerStatusText: Record<CallPeerStatus, string | null> = {
    connected: null,
    connecting: t.calls.callConnecting,
    reconnecting: t.calls.reconnectingMedia,
    unreachable: t.calls.peerUnreachable,
  };

  const describePeer = (peer: NativeCallPeer): MobileCallMember => {
    const member = members.find(({ userId }) => userId === peer.userId);
    const participant = activeCall?.participants.find((entry) => entry.member?.userId === peer.userId)?.member;
    const profile = member?.user?.profile ?? participant?.user?.profile;
    const showsVideo = isVideoCall && peer.status === 'connected' && (peer.media.screenSharing || !peer.media.videoMuted);
    return {
      id: peer.userId,
      name: member?.nickname || profile?.displayName || t.calls.memberDefault,
      avatarUrl: profile?.avatarUrl,
      video: showsVideo ? peer.stream : null,
      isScreen: peer.media.screenSharing,
      isAudioMuted: peer.media.audioMuted,
      isSpeaking: peer.speaking,
      statusLabel: peerStatusText[peer.status],
    };
  };
  const localMember: MobileCallMember = {
    id: 'local',
    name: `${user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest} ${t.calls.meSuffix}`,
    avatarUrl: user?.profile?.avatarUrl,
    video: isVideoCall && !call.isVideoMuted ? call.localStream : null,
    isMirrored: call.isFrontCamera,
    isAudioMuted: call.isAudioMuted,
    isSpeaking: call.localSpeaking,
  };
  const remoteMembers = call.peers.map(describePeer);
  const shared = remoteMembers.find(({ isScreen, video }) => isScreen && video);
  const featured =
    shared ??
    remoteMembers.find(({ isSpeaking }) => isSpeaking) ??
    remoteMembers.find(({ video }) => video) ??
    remoteMembers[0] ??
    localMember;

  const renderTile = (
    { id, ...member }: MobileCallMember,
    width: number,
    height: number,
    options?: Partial<React.ComponentProps<typeof MobileCallTile>>,
  ) => (
    <MobileCallTile
      key={id}
      {...member}
      {...options}
      RTCView={call.RTCView}
      width={width}
      height={height}
      isPictureInPictureSource={id === featured.id && id !== localMember.id}
    />
  );
  const iconColor = (isActive: boolean) => (isActive ? colors.canvas : colors.text);
  const renderControls = (isCompact: boolean) => {
    const size = isCompact ? 16 : 22;
    return (
      <>
        <CallButton
          label={call.isAudioMuted ? t.calls.unmuteShort : t.calls.muteShort}
          isActive={call.isAudioMuted}
          isCompact={isCompact}
          onPress={call.toggleAudio}
        >
          {call.isAudioMuted ? <MicOff size={size} color={iconColor(true)} /> : <Mic size={size} color={colors.text} />}
        </CallButton>
        {!isCompact && isVideoCall && call.hasCamera && (
          <CallButton
            label={call.isVideoMuted ? t.calls.camOnShort : t.calls.camOffShort}
            isActive={call.isVideoMuted}
            onPress={call.toggleVideo}
          >
            {call.isVideoMuted ? <VideoOff size={size} color={iconColor(true)} /> : <Video size={size} color={colors.text} />}
          </CallButton>
        )}
        {!isCompact && isVideoCall && call.hasCamera && !call.isVideoMuted && (
          <CallButton label={t.moments.switchCamera} onPress={() => void call.switchCamera()}>
            <SwitchCamera size={size} color={colors.text} />
          </CallButton>
        )}
        {!isCompact && (
          <CallButton
            label={call.isSpeakerOn ? t.calls.speakerOffShort : t.calls.speakerOnShort}
            isActive={call.isSpeakerOn}
            onPress={call.toggleSpeaker}
          >
            {call.isSpeakerOn ? <Volume2 size={size} color={iconColor(true)} /> : <Volume1 size={size} color={colors.text} />}
          </CallButton>
        )}
        {isCompact && (
          <CallButton label={t.calls.expandCall} isCompact onPress={() => setMinimized(false)}>
            <Maximize2 size={size} color={colors.text} />
          </CallButton>
        )}
        <CallButton label={t.calls.leaveRoom} isDanger isCompact={isCompact} onPress={onLeave}>
          <PhoneOff size={size} color={colors.text} />
        </CallButton>
      </>
    );
  };

  if (isInPictureInPicture) {
    return <View style={styles.stage}>{renderTile(featured, window.width, window.height)}</View>;
  }
  if (!isFullSize) {
    return (
      <FloatingWindow width={MINI_WIDTH} height={MINI_HEIGHT} insets={{ top: insets.top + 52, bottom: insets.bottom }}>
        <TouchableOpacity
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel={t.calls.expandCall}
          onPress={() => setMinimized(false)}
        >
          {renderTile(
            { ...featured, statusLabel: featured.statusLabel ?? duration ?? t.calls.callConnecting },
            MINI_WIDTH,
            MINI_TILE_HEIGHT,
            { isOnTop: true },
          )}
        </TouchableOpacity>
        <View style={styles.miniControls}>{renderControls(true)}</View>
      </FloatingWindow>
    );
  }

  const memberCount = remoteMembers.length + 1;
  // With one other member the video fills the screen and the own camera floats above it.
  const isOneToOne = isVideoCall && remoteMembers.length === 1;
  const stageMembers = isOneToOne ? remoteMembers : [...remoteMembers, localMember];
  const isFullBleed = isVideoCall && stageMembers.length === 1;
  const isHidingControls = areControlsHidden && isVideoCall && remoteMembers.length > 0;
  const bars = isHidingControls ? { top: insets.top, bottom: insets.bottom } : barHeights;
  const stage = isFullBleed
    ? { left: 0, top: 0, width: window.width, height: window.height }
    : {
        left: insets.left,
        top: bars.top,
        width: window.width - insets.left - insets.right,
        height: window.height - bars.top - bars.bottom,
      };
  const tiles = getCallStageLayout(
    stageMembers.length,
    shared ? stageMembers.indexOf(shared) : -1,
    stage.width,
    stage.height,
  );
  const [selfWidth, selfHeight] =
    window.width > window.height
      ? [SELF_VIEW_LONG_SIDE, SELF_VIEW_SHORT_SIDE]
      : [SELF_VIEW_SHORT_SIDE, SELF_VIEW_LONG_SIDE];
  const summary = [t.calls.participantsActiveCount.replace('{count}', String(memberCount)), duration]
    .filter(Boolean)
    .join(' · ');
  const hint =
    call.status === 'offline'
      ? t.calls.reconnectingMedia
      : call.status === 'joining'
        ? t.calls.callConnecting
        : isVideoCall && !call.hasCamera
          ? t.calls.cameraUnavailable
          : call.peers.length === 0
            ? t.calls.waitingForPeers
            : null;
  const measureBar =
    (side: 'top' | 'bottom') =>
    ({ nativeEvent }: LayoutChangeEvent) => {
      const { height } = nativeEvent.layout;
      setBarHeights((current) => ({ ...current, [side]: height }));
    };
  const sidePadding = { paddingLeft: insets.left + 16, paddingRight: insets.right + 16 };

  return (
    <View accessibilityViewIsModal style={styles.stage}>
      <StatusBar style="light" hidden={isHidingControls} />
      {!call.failure && (
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={isVideoCall && remoteMembers.length > 0}
          accessibilityRole="button"
          accessibilityLabel={isHidingControls ? t.calls.showControls : t.calls.hideControls}
          disabled={!isVideoCall || remoteMembers.length === 0}
          onPress={() => setControlsHidden(!areControlsHidden)}
        />
      )}
      {!call.failure && (
        <View pointerEvents="none" style={[styles.tiles, stage]}>
          {stageMembers.map((member, index) => {
            const tile = tiles[index];
            return (
              tile && (
                <View key={member.id} style={[styles.tile, { left: tile.x, top: tile.y }]}>
                  {renderTile(member, tile.width, tile.height, {
                    isUnboxed: !isVideoCall,
                    labelInset: isFullBleed ? bars : undefined,
                  })}
                </View>
              )
            );
          })}
        </View>
      )}
      {!call.failure && isOneToOne && (
        <FloatingWindow key={`${selfWidth}`} width={selfWidth} height={selfHeight} insets={bars}>
          {renderTile(localMember, selfWidth, selfHeight, { isOnTop: true, isNameHidden: true })}
        </FloatingWindow>
      )}

      {!isHidingControls && (
        <View
          pointerEvents="box-none"
          onLayout={measureBar('top')}
          style={[styles.header, sidePadding, { paddingTop: insets.top + 8 }]}
        >
          <View pointerEvents="none" style={styles.headerText}>
            <Text style={[styles.title, isFullBleed && styles.onVideo]} numberOfLines={1}>
              {session.circle?.name || t.calls.defaultCircleName}
            </Text>
            <Text style={[styles.summary, isFullBleed && styles.onVideo]} numberOfLines={1}>
              {summary}
            </Text>
            {hint && !call.failure && (
              <Text
                style={[styles.summary, isFullBleed && styles.onVideo]}
                numberOfLines={2}
                accessibilityLiveRegion="polite"
              >
                {hint}
              </Text>
            )}
          </View>
          {!call.failure && (
            <CallButton label={t.calls.minimize} isCompact onPress={() => setMinimized(true)}>
              <Minimize2 size={16} color={colors.text} />
            </CallButton>
          )}
        </View>
      )}

      {call.failure ? (
        <View style={styles.failure} accessibilityRole="alert">
          <Text style={styles.failureText}>{failureText[call.failure]}</Text>
          <View style={styles.failureActions}>
            {call.failure !== 'forbidden' && call.failure !== 'unsupported' && (
              <TouchableOpacity accessibilityRole="button" onPress={call.retry} style={styles.failureButton}>
                <Text style={[styles.failureButtonText, { color: colors.primary }]}>{t.common.retry}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity accessibilityRole="button" onPress={onLeave} style={styles.failureButton}>
              <Text style={styles.failureButtonText}>{t.common.close}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        !isHidingControls && (
          <View
            pointerEvents="box-none"
            onLayout={measureBar('bottom')}
            style={[styles.controls, sidePadding, { paddingBottom: insets.bottom + 14 }]}
          >
            {renderControls(false)}
          </View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.canvas,
  },
  tiles: {
    position: 'absolute',
  },
  tile: {
    position: 'absolute',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingBottom: 10,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  summary: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.subtle,
  },
  onVideo: {
    color: colors.text,
    textShadowColor: colors.canvas,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 14,
  },
  button: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.elevated,
  },
  buttonCompact: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  failure: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 32,
  },
  failureText: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    color: colors.text,
  },
  failureActions: {
    flexDirection: 'row',
    gap: 12,
  },
  failureButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  failureButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  floating: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  miniControls: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
