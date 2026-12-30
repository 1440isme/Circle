'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MicOff } from 'lucide-react';
import { canCropVideo } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';
import { Avatar } from '../ui/Avatar';

export interface CallTileProps {
  name: string;
  avatarUrl?: string | null;
  /** Null shows the avatar instead, for voice calls and members whose camera is off. */
  video: MediaStream | null;
  isMirrored?: boolean;
  isScreen?: boolean;
  isAudioMuted?: boolean;
  isSpeaking?: boolean;
  statusLabel?: string | null;
  width: number;
  height: number;
  /** The own preview is too small for a name. */
  isNameHidden?: boolean;
  /** Voice calls show avatars directly on the stage, without a box around each. */
  isUnboxed?: boolean;
  /** Space taken by the header and the buttons that lie over a full-screen video. */
  labelInset?: { top: number; bottom: number };
}

/** One member. Sound is played by CallAudio, so this element is always silent. */
export function CallTile({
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
}: CallTileProps) {
  const t = useLanguageStore((s) => s.t);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoRatio, setVideoRatio] = useState(16 / 9);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !video) return;
    element.srcObject = video;
    void element.play().catch(() => undefined);
    return () => {
      element.srcObject = null;
    };
  }, [video]);

  const isCropped = !isScreen && canCropVideo(videoRatio, width / height);
  const readSize = ({ currentTarget: { videoWidth, videoHeight } }: React.SyntheticEvent<HTMLVideoElement>) => {
    if (videoWidth && videoHeight) setVideoRatio(videoWidth / videoHeight);
  };
  const avatarSize = Math.round(Math.min(112, Math.max(28, Math.min(width, height) * 0.42)));

  return (
    <div
      style={{ width, height }}
      className={`relative flex items-center justify-center overflow-hidden ${isUnboxed ? '' : 'bg-circle-dark-surface'}`}
    >
      {video ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={readSize}
          onResize={readSize}
          className={`h-full w-full ${isCropped ? 'object-cover' : 'object-contain'} ${isMirrored ? '-scale-x-100' : ''}`}
        />
      ) : (
        <Avatar name={name} src={avatarUrl} size={avatarSize} variant="user" />
      )}
      {statusLabel && (
        <span
          role="status"
          style={{ top: (labelInset?.top ?? 0) + 8 }}
          className="absolute inset-x-2 truncate text-center text-[11px] font-medium text-white/80"
        >
          {statusLabel}
        </span>
      )}
      {(isAudioMuted || !isNameHidden) && (
        <div
          style={{ bottom: (labelInset?.bottom ?? 0) + 8 }}
          className="absolute left-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white"
        >
          {isAudioMuted && <MicOff className="h-3 w-3 shrink-0 text-circle-dark-danger" aria-label={t.calls.micMuted} />}
          {!isNameHidden && <span className="truncate">{name}</span>}
        </div>
      )}
      {isSpeaking && !labelInset && <div className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-circle-dark-primary" />}
    </div>
  );
}

/** Plays one member's sound from the main page, whether the call is full size, minimized or popped out. */
export function CallAudio({ stream }: { stream: MediaStream }) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const element = audioRef.current;
    if (!element) return;
    element.srcObject = stream;
    const play = () => {
      element.play().then(
        () => document.removeEventListener('pointerdown', play),
        () => undefined,
      );
    };
    // Browsers that block sound before a gesture allow it on the next click.
    document.addEventListener('pointerdown', play);
    play();
    return () => {
      document.removeEventListener('pointerdown', play);
      element.srcObject = null;
    };
  }, [stream]);

  return <audio ref={audioRef} autoPlay />;
}
