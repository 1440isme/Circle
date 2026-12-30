'use client';

import React from 'react';
import { Mic, MicOff, MonitorUp, MonitorX, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';

interface CallControlsProps {
  isVideoCall: boolean;
  isAudioMuted: boolean;
  isVideoMuted: boolean;
  isScreenSharing: boolean;
  canShareScreen: boolean;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onToggleScreenShare: () => void;
  onLeave: () => void;
  /** Small round buttons for the mini and pop-out windows. */
  isCompact?: boolean;
  children?: React.ReactNode;
}

export function CallButton({
  label,
  isActive = false,
  isCompact = false,
  tone = 'neutral',
  children,
  ...props
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  label: string;
  isActive?: boolean;
  isCompact?: boolean;
  tone?: 'neutral' | 'danger';
}) {
  const color =
    tone === 'danger'
      ? 'bg-circle-danger text-white hover:brightness-110'
      : isActive
        ? 'bg-white text-circle-charcoal hover:bg-white/90'
        : 'bg-white/15 text-white hover:bg-white/25';
  return (
    <button
      {...props}
      type="button"
      title={label}
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-circle-dark-primary motion-reduce:transform-none ${
        isCompact ? 'h-9 min-w-9' : 'h-12 min-w-12'
      } ${color} ${props.className ?? ''}`}
    >
      {children}
    </button>
  );
}

export function CallControls({
  isVideoCall,
  isAudioMuted,
  isVideoMuted,
  isScreenSharing,
  canShareScreen,
  onToggleAudio,
  onToggleVideo,
  onToggleScreenShare,
  onLeave,
  isCompact = false,
  children,
}: CallControlsProps) {
  const t = useLanguageStore((s) => s.t);
  const icon = isCompact ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <div className={`flex items-center justify-center ${isCompact ? 'gap-1.5' : 'gap-3'}`}>
      <CallButton
        label={isAudioMuted ? t.calls.micTurnOn : t.calls.micTurnOff}
        isActive={isAudioMuted}
        isCompact={isCompact}
        onClick={onToggleAudio}
      >
        {isAudioMuted ? <MicOff className={icon} /> : <Mic className={icon} />}
      </CallButton>
      {isVideoCall && (
        <CallButton
          label={isVideoMuted ? t.calls.cameraTurnOn : t.calls.cameraTurnOff}
          isActive={isVideoMuted}
          isCompact={isCompact}
          onClick={onToggleVideo}
        >
          {isVideoMuted ? <VideoOff className={icon} /> : <Video className={icon} />}
        </CallButton>
      )}
      {canShareScreen && (
        <CallButton
          label={isScreenSharing ? t.calls.stopSharing : t.calls.shareScreen}
          isActive={isScreenSharing}
          isCompact={isCompact}
          onClick={onToggleScreenShare}
        >
          {isScreenSharing ? <MonitorX className={icon} /> : <MonitorUp className={icon} />}
        </CallButton>
      )}
      {children}
      <CallButton
        label={t.calls.leaveRoom}
        tone="danger"
        isCompact={isCompact}
        onClick={onLeave}
        className={isCompact ? '' : 'px-5'}
      >
        <PhoneOff className={icon} />
        {!isCompact && <span className="hidden text-sm font-semibold sm:inline">{t.calls.leaveRoom}</span>}
      </CallButton>
    </div>
  );
}
