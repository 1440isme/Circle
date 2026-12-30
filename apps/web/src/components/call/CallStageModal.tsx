'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Maximize, Minimize, Minimize2, Maximize2, PictureInPicture2 } from 'lucide-react';
import { formatCallDuration, type CallPeerStatus } from '@circle/shared';
import { CallType, type CallSessionDetailEntity } from '@circle/types';
import { useAuth } from '../../context/AuthContext';
import { useCallPopout } from '../../hooks/use-call-popout';
import { CALL_KEYS, useActiveCallQuery, useIceServersQuery } from '../../hooks/use-call-queries';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
import { useWebRTCCall, type CallFailure, type WebCallPeer } from '../../hooks/use-webrtc-call';
import { useCircleStore } from '../../stores/circle.store';
import { useLanguageStore } from '../../stores/language.store';
import { Avatar } from '../ui/Avatar';
import { CallButton, CallControls } from './CallControls';
import { CallGrid, type CallMember } from './CallGrid';
import { CallMiniWindow } from './CallMiniWindow';
import { CallSelfView } from './CallSelfView';
import { CallAudio } from './CallTile';

interface CallStageModalProps {
  callSession: CallSessionDetailEntity;
  onClose: () => void;
}

const LOCAL_ID = 'local';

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

function useFullscreen(ref: React.RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    const update = () => setIsFullscreen(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  const exit = async () => {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
  };
  const toggle = async () => {
    if (document.fullscreenElement) await exit();
    else await ref.current?.requestFullscreen().catch(() => undefined);
  };
  return { isFullscreen, isSupported: typeof document !== 'undefined' && document.fullscreenEnabled, toggle, exit };
}

/** Height of a bar that lies over the stage, so tiles and labels can stay clear of it. */
function useHeight() {
  const [height, setHeight] = useState(0);
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, height };
}

/** The current call. It stays mounted while minimized or popped out, so the call itself never restarts. */
export const CallStageModal: React.FC<CallStageModalProps> = ({ callSession, onClose }) => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const queryClient = useQueryClient();
  const isMinimized = useCircleStore((s) => s.isCallMinimized);
  const setMinimized = useCircleStore((s) => s.setCallMinimized);
  const { data: iceServers, isPending: isLoadingIceServers } = useIceServersQuery();
  const { data: members = [] } = useCircleMembersQuery(callSession.circleId);
  const { data: activeCall } = useActiveCallQuery(callSession.circleId);
  const stageRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(stageRef);
  const header = useHeight();
  const footer = useHeight();
  const [areControlsHidden, setControlsHidden] = useState(false);
  const { popout, isSupported: canPopOut, open: openPopout, close: closePopout } = useCallPopout();

  const isVideoCall = callSession.callType === CallType.VIDEO;
  const onCallEnded = () => {
    void queryClient.invalidateQueries({ queryKey: CALL_KEYS.active(callSession.circleId) });
    onClose();
  };
  const call = useWebRTCCall({
    callSessionId: callSession.id,
    callType: callSession.callType,
    currentUserId: user?.id ?? '',
    iceServers: isLoadingIceServers ? undefined : (iceServers ?? []),
    onCallEnded,
  });
  const close = () => {
    call.leave();
    onCallEnded();
  };
  const duration = useDuration(call.connectedAt);
  const isFloating = !call.failure && isMinimized;

  useEffect(() => {
    if (isFloating) return;
    closePopout();
    stageRef.current?.focus();
  }, [isFloating, closePopout]);

  const minimize = async () => {
    await fullscreen.exit();
    setMinimized(true);
  };
  const popOut = async () => {
    if (await openPopout()) await minimize();
  };
  const expand = () => setMinimized(false);

  const failureText: Record<CallFailure, string> = {
    full: t.calls.callFull,
    forbidden: t.calls.callForbidden,
    replaced: t.calls.callReplaced,
    failed: t.calls.connectionError,
    'media-denied': t.calls.mediaAccessDenied,
    'media-unsupported': t.calls.mediaDevicesUnsupported,
  };
  const peerStatusText: Record<CallPeerStatus, string | null> = {
    connected: null,
    connecting: t.calls.callConnecting,
    reconnecting: t.calls.reconnectingMedia,
    unreachable: t.calls.peerUnreachable,
  };

  const describePeer = (peer: WebCallPeer): CallMember => {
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
  const localMember: CallMember = {
    id: LOCAL_ID,
    name: `${user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest} ${t.calls.meSuffix}`,
    avatarUrl: user?.profile?.avatarUrl,
    video: call.isScreenSharing || !call.isVideoMuted ? call.localVideo : null,
    isMirrored: !call.isScreenSharing,
    isScreen: call.isScreenSharing,
    isAudioMuted: call.isAudioMuted,
    isSpeaking: call.localSpeaking,
  };
  const remoteMembers = call.peers.map(describePeer);
  const featured =
    remoteMembers.find(({ isScreen, video }) => isScreen && video) ??
    remoteMembers.find(({ isSpeaking }) => isSpeaking) ??
    remoteMembers.find(({ video }) => video) ??
    remoteMembers[0] ??
    localMember;

  const title = isVideoCall ? t.calls.videoCallTitle : t.calls.voiceRoomTitle;
  const circleName = callSession.circle?.name || t.common.appName;
  const summary = [t.calls.participantsActiveCount.replace('{count}', String(call.peers.length + 1)), duration]
    .filter(Boolean)
    .join(' · ');
  const hint =
    call.status === 'offline'
      ? t.calls.reconnectingMedia
      : call.status === 'joining'
        ? t.calls.callConnecting
        : isVideoCall && call.cameraUnavailable && !call.isScreenSharing
          ? t.calls.cameraUnavailable
          : call.peers.length === 0
            ? t.calls.waitingForPeers
            : null;

  const controls = {
    isVideoCall,
    isAudioMuted: call.isAudioMuted,
    isVideoMuted: call.isVideoMuted,
    isScreenSharing: call.isScreenSharing,
    onToggleAudio: call.toggleAudio,
    onToggleVideo: () => void call.toggleVideo(),
    onToggleScreenShare: () => void call.toggleScreenShare(),
    onLeave: close,
  };
  const canShareScreen =
    isVideoCall && typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  // With one other member the video fills the screen and the own camera floats above it.
  const isOneToOne = isVideoCall && remoteMembers.length === 1;
  const stageMembers = isOneToOne ? remoteMembers : [...remoteMembers, localMember];
  const isFullBleed = isVideoCall && stageMembers.length === 1;
  const canHideControls = isVideoCall && remoteMembers.length > 0;
  const isHidingControls = areControlsHidden && canHideControls;
  const bars = isHidingControls ? { top: 0, bottom: 0 } : { top: header.height, bottom: footer.height };
  const barVisibility = isHidingControls ? 'pointer-events-none opacity-0' : '';

  return (
    <>
      {call.peers.map((peer) => peer.stream && <CallAudio key={peer.userId} stream={peer.stream} />)}

      {isFloating &&
        popout &&
        createPortal(
          <div className="fixed inset-0 flex flex-col bg-circle-dark-canvas text-white antialiased">
            <div className="min-h-0 flex-1">
              <CallGrid members={remoteMembers.length > 0 ? remoteMembers : [localMember]} isUnboxed={!isVideoCall} />
            </div>
            <div className="p-2">
              <CallControls {...controls} canShareScreen={false} isCompact>
                <CallButton label={t.calls.expandCall} isCompact onClick={expand}>
                  <Maximize2 className="h-4 w-4" />
                </CallButton>
              </CallControls>
            </div>
          </div>,
          popout.document.body,
        )}

      {isFloating && !popout && (
        <CallMiniWindow label={title} member={featured} status={duration ?? hint ?? ''} onExpand={expand}>
          <CallControls {...controls} canShareScreen={false} isCompact>
            {canPopOut && (
              <CallButton label={t.calls.popOut} isCompact onClick={() => void popOut()}>
                <PictureInPicture2 className="h-4 w-4" />
              </CallButton>
            )}
            <CallButton label={t.calls.expandCall} isCompact onClick={expand}>
              <Maximize2 className="h-4 w-4" />
            </CallButton>
          </CallControls>
        </CallMiniWindow>
      )}

      {!isFloating && (
        <div
          ref={stageRef}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          className="fixed inset-0 z-[80] flex h-[100dvh] flex-col bg-circle-dark-canvas text-white outline-none animate-fadeIn"
        >
          {!call.failure && (
            <div className="absolute inset-0">
              <div className="absolute inset-x-0" style={isFullBleed ? { top: 0, bottom: 0 } : bars}>
                <CallGrid
                  members={stageMembers}
                  isUnboxed={!isVideoCall}
                  labelInset={isFullBleed ? bars : undefined}
                />
              </div>
              {canHideControls && (
                <button
                  type="button"
                  aria-label={isHidingControls ? t.calls.showControls : t.calls.hideControls}
                  onClick={() => setControlsHidden(!areControlsHidden)}
                  className="absolute inset-0 cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-circle-dark-primary"
                />
              )}
              {isOneToOne && <CallSelfView member={localMember} top={header.height} />}
            </div>
          )}
          <div
            ref={header.ref}
            onFocus={() => setControlsHidden(false)}
            className={`relative flex shrink-0 items-center justify-between gap-3 px-3 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] transition-opacity sm:px-5 ${
              isFullBleed ? 'bg-gradient-to-b from-black/60 to-transparent' : ''
            } ${barVisibility}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={circleName} src={callSession.circle?.avatarUrl} size={36} variant="circle" />
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold sm:text-base">{circleName}</h2>
                <p className="truncate text-xs tabular-nums text-white/80">{summary}</p>
                {hint && !call.failure && (
                  <p role="status" className="text-xs text-white/80">
                    {hint}
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {canPopOut && !call.failure && (
                <CallButton label={t.calls.popOut} isCompact onClick={() => void popOut()}>
                  <PictureInPicture2 className="h-4 w-4" />
                </CallButton>
              )}
              {fullscreen.isSupported && (
                <CallButton
                  label={fullscreen.isFullscreen ? t.calls.exitFullscreen : t.calls.fullscreen}
                  isCompact
                  onClick={() => void fullscreen.toggle()}
                >
                  {fullscreen.isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                </CallButton>
              )}
              {!call.failure && (
                <CallButton label={t.calls.minimize} isCompact onClick={() => void minimize()}>
                  <Minimize2 className="h-4 w-4" />
                </CallButton>
              )}
            </div>
          </div>

          {call.failure ? (
            <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
              <p className="max-w-sm text-sm font-medium text-white/80">{failureText[call.failure]}</p>
              <div className="flex gap-3">
                {call.failure !== 'forbidden' && call.failure !== 'media-unsupported' && (
                  <CallButton label={t.common.retry} isActive onClick={call.retry} className="px-5 text-sm font-semibold">
                    {t.common.retry}
                  </CallButton>
                )}
                <CallButton label={t.common.close} onClick={close} className="px-5 text-sm font-semibold">
                  {t.common.close}
                </CallButton>
              </div>
            </div>
          ) : (
            <div
              ref={footer.ref}
              onFocus={() => setControlsHidden(false)}
              className={`relative mt-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4 transition-opacity ${
                isFullBleed ? 'bg-gradient-to-t from-black/60 to-transparent' : ''
              } ${barVisibility}`}
            >
              <CallControls {...controls} canShareScreen={canShareScreen} />
            </div>
          )}
        </div>
      )}
    </>
  );
};
