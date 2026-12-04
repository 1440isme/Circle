import React, { useEffect } from 'react';
import { VideoView, useVideoPlayer } from 'expo-video';

export interface MomentVideoPlayerProps {
  uri: string;
  isMuted?: boolean;
  style?: any;
  surfaceType?: 'surfaceView' | 'textureView';
  firstFrameOnly?: boolean;
  controls?: boolean;
}

export const MomentVideoPlayer: React.FC<MomentVideoPlayerProps> = React.memo(({ uri, isMuted = true, style, surfaceType, firstFrameOnly = false, controls = false }) => {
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
      onFirstFrameRender={firstFrameOnly ? () => player.pause() : undefined}
      style={style}
      contentFit={controls ? "contain" : "cover"}
      nativeControls={controls}
      fullscreenOptions={{ enable: false }}
      allowsPictureInPicture={false}
      showsTimecodes={false}
      controllerAutoShow={false}
    />
  );
});
MomentVideoPlayer.displayName = 'MomentVideoPlayer';
