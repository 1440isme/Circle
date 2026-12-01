import React, { useEffect } from 'react';
import { VideoView, useVideoPlayer } from 'expo-video';

export interface MomentVideoPlayerProps {
  uri: string;
  isMuted?: boolean;
  style?: any;
}

export const MomentVideoPlayer: React.FC<MomentVideoPlayerProps> = React.memo(({ uri, isMuted = true, style }) => {
  const player = useVideoPlayer(uri, (p: any) => {
    p.loop = true;
    p.muted = isMuted;
    p.play();
  });

  useEffect(() => {
    player.muted = isMuted;
  }, [player, isMuted]);

  return (
    <VideoView
      player={player}
      style={style}
      contentFit="cover"
      nativeControls={false}
    />
  );
});
MomentVideoPlayer.displayName = 'MomentVideoPlayer';
