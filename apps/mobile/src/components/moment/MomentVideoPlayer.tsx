import React, { useEffect } from 'react';
import { VideoView, useVideoPlayer } from 'expo-video';

export interface MomentVideoPlayerProps {
  uri: string;
  isMuted?: boolean;
  style?: any;
  surfaceType?: 'surfaceView' | 'textureView';
  firstFrameOnly?: boolean;
  controls?: boolean;
  nativeControls?: boolean;
  contentFit?: 'cover' | 'contain';
  allowsFullscreen?: boolean;
  onFirstFrame?: () => void;
}

export const MomentVideoPlayer: React.FC<MomentVideoPlayerProps> = React.memo(({
  uri,
  isMuted = true,
  style,
  surfaceType,
  firstFrameOnly = false,
  controls = false,
  nativeControls = false,
  contentFit,
  allowsFullscreen = false,
  onFirstFrame,
}) => {
  const showControls = Boolean(nativeControls || controls);
  const player = useVideoPlayer(uri, (p: any) => {
    p.loop = !firstFrameOnly;
    p.muted = isMuted;
    p.play();
  });

  useEffect(() => {
    player.muted = isMuted;
  }, [player, isMuted]);

  return (
    <VideoView
      player={player}
      surfaceType={surfaceType}
      onFirstFrameRender={firstFrameOnly || onFirstFrame ? () => {
        if (firstFrameOnly) player.pause();
        onFirstFrame?.();
      } : undefined}
      style={style}
      contentFit={contentFit ?? (showControls ? 'contain' : 'cover')}
      nativeControls={showControls}
      fullscreenOptions={{ enable: allowsFullscreen }}
      allowsPictureInPicture={false}
      showsTimecodes={showControls}
      controllerAutoShow={showControls}
    />
  );
});
MomentVideoPlayer.displayName = 'MomentVideoPlayer';
