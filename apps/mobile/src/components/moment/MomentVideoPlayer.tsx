import React, { useEffect, useMemo, useState } from 'react';
import { Image as RNImage, StyleSheet, View } from 'react-native';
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

/**
 * Derives an instant static poster image URL for supported CDNs (ImageKit, Cloudinary).
 * Returns null for local files or unsupported hosts.
 */
function deriveVideoPosterUrl(uri: string): string | null {
  if (!uri || !/^https?:\/\//i.test(uri)) return null;
  try {
    const clean = uri.split('#')[0];
    const [base, query] = clean.split('?');
    if (/ik\.imagekit\.io/i.test(base)) {
      const posterBase = base.endsWith('/ik-thumbnail.jpg') ? base : `${base}/ik-thumbnail.jpg`;
      return query ? `${posterBase}?${query}` : `${posterBase}?tr=so-0.5`;
    }
    if (/res\.cloudinary\.com/i.test(base) && /\/video\/upload\//i.test(base)) {
      return `${base.replace(/\.(mp4|mov|webm|m4v)$/i, '.jpg')}`;
    }
  } catch {
    return null;
  }
  return null;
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
  const posterUrl = useMemo(() => (firstFrameOnly ? deriveVideoPosterUrl(uri) : null), [firstFrameOnly, uri]);
  const [posterLoaded, setPosterLoaded] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);

  useEffect(() => {
    setPosterLoaded(false);
    setPosterFailed(false);
  }, [posterUrl]);

  const usePosterOnly = Boolean(firstFrameOnly && posterUrl && !posterFailed);

  if (usePosterOnly && posterUrl) {
    return (
      <View style={[styles.container, style]}>
        <RNImage
          source={{ uri: posterUrl, cache: 'force-cache' }}
          style={StyleSheet.absoluteFill}
          resizeMode={contentFit === 'contain' ? 'contain' : 'cover'}
          fadeDuration={0}
          onLoad={() => {
            setPosterLoaded(true);
            onFirstFrame?.();
          }}
          onError={() => {
            setPosterFailed(true);
          }}
        />
      </View>
    );
  }

  return (
    <MomentVideoPlayerNative
      uri={uri}
      isMuted={isMuted}
      style={style}
      surfaceType={surfaceType}
      firstFrameOnly={firstFrameOnly}
      showControls={showControls}
      contentFit={contentFit}
      allowsFullscreen={allowsFullscreen}
      onFirstFrame={onFirstFrame}
      posterLoaded={posterLoaded}
    />
  );
});
MomentVideoPlayer.displayName = 'MomentVideoPlayer';

interface MomentVideoPlayerNativeProps {
  uri: string;
  isMuted: boolean;
  style?: any;
  surfaceType?: 'surfaceView' | 'textureView';
  firstFrameOnly: boolean;
  showControls: boolean;
  contentFit?: 'cover' | 'contain';
  allowsFullscreen: boolean;
  onFirstFrame?: () => void;
  posterLoaded?: boolean;
}

const MomentVideoPlayerNative: React.FC<MomentVideoPlayerNativeProps> = React.memo(({
  uri,
  isMuted,
  style,
  surfaceType,
  firstFrameOnly,
  showControls,
  contentFit,
  allowsFullscreen,
  onFirstFrame,
}) => {
  const player = useVideoPlayer(uri, (p: any) => {
    p.loop = !firstFrameOnly;
    p.muted = isMuted;
    p.play();
  });

  useEffect(() => {
    player.muted = isMuted;
  }, [player, isMuted]);

  useEffect(() => {
    if (!firstFrameOnly) return;
    const sub = player.addListener?.('statusChange', ({ status }: { status?: string }) => {
      if (status === 'readyToPlay') {
        try {
          player.currentTime = 0;
          player.pause();
        } catch {
          // It has already stopped or been released.
        }
        onFirstFrame?.();
      }
    });
    return () => {
      sub?.remove?.();
    };
  }, [player, firstFrameOnly, onFirstFrame]);

  return (
    <VideoView
      player={player}
      surfaceType={surfaceType}
      onFirstFrameRender={firstFrameOnly || onFirstFrame ? () => {
        if (firstFrameOnly) {
          try {
            player.pause();
          } catch {
            // It has already stopped or been released.
          }
        }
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
MomentVideoPlayerNative.displayName = 'MomentVideoPlayerNative';

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
