import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { MediaStream, RTCView as RTCViewType } from 'react-native-webrtc';
import { MicOff } from 'lucide-react-native';
import { CircleColors, canCropVideo } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';
import { Avatar } from '../ui/Avatar';
import { Text } from '../ui/UserTypography';

const colors = CircleColors.dark;

export interface MobileCallMember {
  id: string;
  name: string;
  avatarUrl?: string | null;
  /** Null shows the avatar instead, for voice calls and members whose camera is off. */
  video: MediaStream | null;
  isMirrored?: boolean;
  isScreen?: boolean;
  isAudioMuted?: boolean;
  isSpeaking?: boolean;
  statusLabel?: string | null;
}

interface MobileCallTileProps extends Omit<MobileCallMember, 'id'> {
  RTCView?: typeof RTCViewType;
  width: number;
  height: number;
  /** The own preview and the mini window are too small for a name. */
  isNameHidden?: boolean;
  /** Voice calls show avatars directly on the stage, without a box around each. */
  isUnboxed?: boolean;
  /** Space taken by the header and the buttons that lie over a full-screen video. */
  labelInset?: { top: number; bottom: number };
  /** iOS continues this video in a system window when the member leaves the app. */
  isPictureInPictureSource?: boolean;
  /** Android draws videos in layers. The mini window must sit above a video of the screen below it. */
  isOnTop?: boolean;
}

export function MobileCallTile({
  RTCView,
  name,
  avatarUrl,
  video,
  isMirrored = false,
  isScreen = false,
  isAudioMuted = false,
  isSpeaking = false,
  statusLabel,
  width,
  height,
  isNameHidden = false,
  isUnboxed = false,
  labelInset,
  isPictureInPictureSource = false,
  isOnTop = false,
}: MobileCallTileProps) {
  const t = useLanguageStore((s) => s.t);
  const [videoRatio, setVideoRatio] = useState(3 / 4);
  const isCropped = !isScreen && canCropVideo(videoRatio, width / height);
  const avatarSize = Math.round(Math.min(104, Math.max(28, Math.min(width, height) * 0.42)));

  return (
    <View
      accessible
      accessibilityLabel={[name, isAudioMuted && t.calls.micMuted, statusLabel].filter(Boolean).join(', ')}
      style={[styles.tile, { width, height }, isUnboxed && styles.unboxed]}
    >
      {RTCView && video ? (
        <RTCView
          style={StyleSheet.absoluteFill}
          streamURL={video.toURL()}
          objectFit={isCropped ? 'cover' : 'contain'}
          mirror={isMirrored}
          zOrder={isOnTop ? 1 : 0}
          onDimensionsChange={({ nativeEvent }) => {
            if (nativeEvent.width && nativeEvent.height) setVideoRatio(nativeEvent.width / nativeEvent.height);
          }}
          iosPIP={isPictureInPictureSource ? { enabled: true, startAutomatically: true, stopAutomatically: true } : undefined}
        />
      ) : (
        <Avatar name={name} src={avatarUrl} size={avatarSize} />
      )}
      {statusLabel ? (
        <Text style={[styles.status, labelInset && { top: labelInset.top + 8 }]} numberOfLines={1}>
          {statusLabel}
        </Text>
      ) : null}
      {(isAudioMuted || !isNameHidden) && (
        <View style={[styles.footer, labelInset && { bottom: labelInset.bottom + 8 }]}>
          {isAudioMuted && <MicOff size={12} color={colors.danger} />}
          {!isNameHidden && (
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
          )}
        </View>
      )}
      {isSpeaking && !labelInset && <View pointerEvents="none" style={styles.speaking} />}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  unboxed: {
    backgroundColor: colors.canvas,
  },
  speaking: {
    ...StyleSheet.absoluteFill,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  status: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    color: colors.text,
  },
  footer: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    maxWidth: '90%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: colors.glass,
  },
  name: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
  },
});
