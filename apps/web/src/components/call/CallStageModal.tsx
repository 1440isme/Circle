'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Users,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Volume2,
  Smartphone,
  Monitor,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
import { useIceServersQuery, useLeaveCallMutation } from '../../hooks/use-call-queries';
import { useWebRTCCall } from '../../hooks/use-webrtc-call';
import { getSocket } from '../../lib/socket';
import { CallType, CallSessionDetailEntity } from '@circle/types';
import { Avatar } from '../ui/Avatar';

interface CallStageModalProps {
  callSession: CallSessionDetailEntity;
  isOpen: boolean;
  onClose: () => void;
}

export const CallStageModal: React.FC<CallStageModalProps> = ({
  callSession,
  isOpen,
  onClose,
}) => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const { data: iceServers = [] } = useIceServersQuery();
  const { data: circleMembers = [] } = useCircleMembersQuery(callSession.circleId || null);
  const leaveCallMutation = useLeaveCallMutation();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [popoutWindow, setPopoutWindow] = useState<Window | null>(null);
  const stageContentRef = useRef<HTMLDivElement>(null);
  const pipPlaceholderRef = useRef<Comment | null>(null);

  useEffect(() => {
    return () => {
      const node = stageContentRef.current;
      const placeholder = pipPlaceholderRef.current;
      if (node && placeholder?.parentNode) {
        placeholder.parentNode.insertBefore(node, placeholder);
        placeholder.remove();
        pipPlaceholderRef.current = null;
      }
      if (popoutWindow && !popoutWindow.closed) {
        popoutWindow.close();
      }
    };
  }, [popoutWindow]);

  const handleTogglePopout = async () => {
    if (popoutWindow && !popoutWindow.closed) {
      popoutWindow.close();
      setPopoutWindow(null);
      return;
    }

    const docPiP = (window as unknown as {
      documentPictureInPicture?: {
        requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
      };
    }).documentPictureInPicture;

    if (docPiP && stageContentRef.current) {
      try {
        const pipWin = await docPiP.requestWindow({ width: 380, height: 560 });
        // Copy stylesheets so the pop-out window matches CIRCLE theme/layout.
        Array.from(document.styleSheets).forEach((sheet) => {
          try {
            if (sheet.href) {
              const link = pipWin.document.createElement('link');
              link.rel = 'stylesheet';
              link.href = sheet.href;
              pipWin.document.head.appendChild(link);
            } else {
              const css = Array.from(sheet.cssRules).map((r) => r.cssText).join('\n');
              const style = pipWin.document.createElement('style');
              style.textContent = css;
              pipWin.document.head.appendChild(style);
            }
          } catch {
            // Skip cross-origin stylesheets safely
          }
        });
        pipWin.document.title = callSession.circle?.name || 'CIRCLE Call';
        pipWin.document.body.style.margin = '0';
        pipWin.document.body.style.background = '#0B0C0E';

        const node = stageContentRef.current;
        const placeholder = document.createComment('circle-call-stage-placeholder');
        pipPlaceholderRef.current = placeholder;
        node.parentNode?.insertBefore(placeholder, node);
        pipWin.document.body.appendChild(node);
        setPopoutWindow(pipWin);

        pipWin.addEventListener('pagehide', () => {
          if (placeholder.parentNode) {
            placeholder.parentNode.insertBefore(node, placeholder);
            placeholder.remove();
          }
          pipPlaceholderRef.current = null;
          setPopoutWindow(null);
        });
        return;
      } catch {
        // Fallback to standard popup window below
      }
    }

    const fallbackWin = window.open(
      window.location.href,
      'circle-call-popup',
      'popup=yes,width=400,height=600',
    );
    if (fallbackWin) {
      fallbackWin.focus();
      setPopoutWindow(fallbackWin);
    }
  };
  const [isLocalPortrait, setIsLocalPortrait] = useState(false);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  const localDisplayName =
    user?.profile?.displayName ||
    user?.email?.split('@')[0] ||
    t.auth.guest;
  const localAvatarUrl = user?.profile?.avatarUrl;

  const resolvePeerInfo = (peerUserId: string) => {
    const member = circleMembers.find((m) => m.userId === peerUserId);
    const participant = callSession.participants?.find(
      (p: any) => p.member?.userId === peerUserId || p.memberId === member?.id,
    );

    const displayName =
      member?.user?.profile?.displayName ||
      participant?.member?.user?.profile?.displayName ||
      member?.nickname ||
      member?.user?.email?.split('@')[0] ||
      participant?.member?.user?.email?.split('@')[0] ||
      t.calls.memberDefault;

    const avatarUrl =
      member?.user?.profile?.avatarUrl ||
      participant?.member?.user?.profile?.avatarUrl ||
      null;

    return { displayName, avatarUrl };
  };

  const {
    localStream,
    remoteStreams,
    isAudioMuted,
    isVideoDisabled,
    isConnected,
    reconnectingSince,
    error,
    toggleAudio,
    toggleVideo,
  } = useWebRTCCall({
    callSessionId: isOpen ? callSession.id : null,
    callType: callSession.callType,
    currentUserId: user?.id || '',
    iceServers,
    onCallEnded: onClose,
  });

  // Attach local stream to video element
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isVideoDisabled]);

  // Determine local camera orientation dynamically (mobile portrait vs landscape / PC)
  const updateLocalOrientation = () => {
    if (localVideoRef.current) {
      const { videoWidth, videoHeight } = localVideoRef.current;
      if (videoWidth && videoHeight) {
        setIsLocalPortrait(videoHeight > videoWidth);
        return;
      }
    }
    if (typeof window !== 'undefined') {
      setIsLocalPortrait(window.innerHeight > window.innerWidth);
    }
  };

  useEffect(() => {
    window.addEventListener('resize', updateLocalOrientation);
    window.addEventListener('orientationchange', updateLocalOrientation);
    return () => {
      window.removeEventListener('resize', updateLocalOrientation);
      window.removeEventListener('orientationchange', updateLocalOrientation);
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFullscreen]);

  if (!isOpen) return null;

  const handleLeave = () => {
    try {
      getSocket()?.emit('call:leave', { callSessionId: callSession.id });
    } catch {}
    leaveCallMutation.mutate({ callSessionId: callSession.id });
    onClose();
  };

  const isVideo = callSession.callType === CallType.VIDEO;
  const totalParticipants = remoteStreams.length + 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isVideo ? t.calls.videoCallTitle : t.calls.voiceRoomTitle}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 w-full h-[100dvh] flex flex-col bg-circle-dark-canvas text-white animate-fadeIn'
          : 'fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-3 md:p-4 bg-black/85 backdrop-blur-md animate-fadeIn'
      }
    >
      <div
        className={
          isFullscreen
            ? 'relative w-full h-full flex flex-col bg-circle-dark-canvas text-white'
            : 'relative w-full h-full max-w-[98vw] max-h-[96vh] flex flex-col rounded-2xl sm:rounded-3xl overflow-hidden border border-white/10 bg-circle-dark-canvas text-white shadow-2xl transition-all duration-300'
        }
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-white/10 bg-white/5 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3">
            <Avatar
              name={callSession.circle?.name || t.common.appName}
              src={(callSession.circle as { avatarUrl?: string | null } | undefined)?.avatarUrl}
              size={40}
              variant="circle"
              className="shadow-sm"
            />
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-2">
                <span>{callSession.circle?.name || t.common.appName}</span>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${
                    isVideo
                      ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                      : 'bg-circle-success/20 text-circle-success border border-circle-success/30'
                  }`}
                >
                  {isVideo ? t.calls.videoCallTitle : t.calls.voiceRoomTitle}
                </span>
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-white/60">
                <Users className="h-3.5 w-3.5" />
                <span>{t.calls.participantsActiveCount.replace('{count}', String(totalParticipants))}</span>
              </div>
            </div>
          </div>

          {reconnectingSince && <span role="status" className="text-xs font-semibold text-circle-primary">{t.calls.reconnectingMedia}</span>}
          {/* Header Action: Pop-out Window & Fullscreen Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTogglePopout()}
              className={`p-2 rounded-xl transition-colors ${
                popoutWindow && !popoutWindow.closed
                  ? 'bg-circle-primary text-circle-charcoal'
                  : 'bg-white/10 hover:bg-white/20 text-white/80 hover:text-white'
              }`}
              title={t.calls.minimizeWindow}
              aria-label={t.calls.minimizeWindow}
            >
              <PictureInPicture2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
              title={isFullscreen ? t.calls.minimizeWindow : t.calls.fullscreen}
              aria-label={isFullscreen ? t.calls.minimizeWindow : t.calls.fullscreen}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Media Stage Area */}
        <div ref={stageContentRef} className="flex-1 p-2 sm:p-4 overflow-hidden flex items-center justify-center bg-circle-dark-surface">
          {error ? (
            <div className="text-center p-6 bg-circle-danger/10 border border-circle-danger/20 rounded-2xl max-w-md">
              <p className="text-circle-danger font-semibold mb-2">{t.calls.connectionError}</p>
              <p className="text-xs text-white/70">{error}</p>
            </div>
          ) : isVideo ? (
            /* Video Call Stage (Discord/Messenger Responsive Canvas) */
            <div className="w-full h-full flex flex-col items-center justify-center overflow-y-auto">
              {remoteStreams.length === 0 ? (
                /* Single Participant (Local Only) */
                <div className="w-full h-full flex flex-col items-center justify-center gap-4">
                  <div
                    className={`relative rounded-2xl sm:rounded-3xl overflow-hidden bg-black/60 border border-white/10 flex items-center justify-center shadow-xl transition-all duration-300 ${
                      isLocalPortrait
                        ? 'aspect-[9/16] h-full max-h-[78vh] max-w-[440px] w-auto'
                        : 'aspect-video w-full max-w-5xl max-h-[78vh] h-auto'
                    }`}
                  >
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      onLoadedMetadata={updateLocalOrientation}
                      onResize={updateLocalOrientation}
                      className={`w-full h-full object-cover -scale-x-100 ${
                        isVideoDisabled ? 'hidden' : 'block'
                      }`}
                    />
                    {isVideoDisabled && (
                      <div className="flex flex-col items-center gap-3">
                        <Avatar
                          name={localDisplayName}
                          src={localAvatarUrl}
                          size={96}
                          variant="user"
                          className="border border-circle-primary/30 shadow-inner"
                        />
                        <span className="text-xs text-white/60 font-medium">{t.calls.cameraOff}</span>
                      </div>
                    )}
                    <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-xs font-semibold text-white flex items-center gap-2 max-w-[90%]">
                      <span className="truncate">{localDisplayName} {t.calls.meSuffix}</span>
                      {isLocalPortrait ? (
                        <span title={t.calls.mobileDevice}>
                          <Smartphone className="h-3.5 w-3.5 text-circle-primary" />
                        </span>
                      ) : (
                        <span title={t.calls.pcDevice}>
                          <Monitor className="h-3.5 w-3.5 text-circle-primary" />
                        </span>
                      )}
                      {isAudioMuted && <MicOff className="h-3.5 w-3.5 text-circle-danger ml-1" />}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-xs text-white/60">
                    <Users className="h-3.5 w-3.5 text-circle-primary animate-pulse" />
                    <span>{t.calls.waitingForPeers}</span>
                  </div>
                </div>
              ) : remoteStreams.length === 1 ? (
                /* Two Participants Side-by-Side (1-on-1 Messenger/Discord layout) */
                <div className="w-full h-full grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 p-2 items-center justify-center">
                  {/* Local Video Card */}
                  <div
                    className={`relative rounded-2xl sm:rounded-3xl overflow-hidden bg-black/60 border border-white/10 flex items-center justify-center shadow-xl transition-all duration-300 w-full h-full max-h-[78vh] ${
                      isLocalPortrait
                        ? 'aspect-[9/16] mx-auto'
                        : 'aspect-video'
                    }`}
                  >
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      onLoadedMetadata={updateLocalOrientation}
                      onResize={updateLocalOrientation}
                      className={`w-full h-full object-cover -scale-x-100 ${
                        isVideoDisabled ? 'hidden' : 'block'
                      }`}
                    />
                    {isVideoDisabled && (
                      <div className="flex flex-col items-center gap-2">
                        <Avatar
                          name={localDisplayName}
                          src={localAvatarUrl}
                          size={80}
                          variant="user"
                          className="border border-circle-primary/30"
                        />
                        <span className="text-xs text-white/60 font-medium">{t.calls.cameraOff}</span>
                      </div>
                    )}
                    <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-xs font-semibold text-white flex items-center gap-2 max-w-[90%]">
                      <span className="truncate">{localDisplayName} {t.calls.meSuffix}</span>
                      {isLocalPortrait ? (
                        <span title={t.calls.mobileDevice}>
                          <Smartphone className="h-3.5 w-3.5 text-circle-primary" />
                        </span>
                      ) : (
                        <span title={t.calls.pcDevice}>
                          <Monitor className="h-3.5 w-3.5 text-circle-primary" />
                        </span>
                      )}
                      {isAudioMuted && <MicOff className="h-3.5 w-3.5 text-circle-danger ml-1" />}
                    </div>
                  </div>

                  {/* Remote Peer Video Card */}
                  <RemoteVideoCard
                    peer={remoteStreams[0]}
                    peerInfo={resolvePeerInfo(remoteStreams[0].userId)}
                  />
                </div>
              ) : (
                /* 3+ Participants Multi-Peer Grid Layout */
                <div className="w-full h-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 items-center justify-center p-2 overflow-y-auto">
                  {/* Local Video Card */}
                  <div
                    className={`relative rounded-2xl overflow-hidden bg-black/60 border border-white/10 flex items-center justify-center shadow-lg transition-all duration-300 ${
                      isLocalPortrait ? 'aspect-[9/16] max-h-[60vh] mx-auto' : 'aspect-video w-full'
                    }`}
                  >
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      onLoadedMetadata={updateLocalOrientation}
                      onResize={updateLocalOrientation}
                      className={`w-full h-full object-cover -scale-x-100 ${
                        isVideoDisabled ? 'hidden' : 'block'
                      }`}
                    />
                    {isVideoDisabled && (
                      <div className="flex flex-col items-center gap-2">
                        <Avatar
                          name={localDisplayName}
                          src={localAvatarUrl}
                          size={64}
                          variant="user"
                          className="border border-circle-primary/30"
                        />
                        <span className="text-[11px] text-white/60 font-medium">{t.calls.cameraOffShort}</span>
                      </div>
                    )}
                    <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-semibold text-white flex items-center gap-1.5 max-w-[90%]">
                      <span className="truncate">{localDisplayName} {t.calls.meSuffix}</span>
                      {isLocalPortrait ? (
                        <Smartphone className="h-3 w-3 text-circle-primary" />
                      ) : (
                        <Monitor className="h-3 w-3 text-circle-primary" />
                      )}
                      {isAudioMuted && <MicOff className="h-3 w-3 text-circle-danger" />}
                    </div>
                  </div>

                  {/* Remote Peers Cards */}
                  {remoteStreams.map((peer) => (
                    <RemoteVideoCard
                      key={peer.userId}
                      peer={peer}
                      peerInfo={resolvePeerInfo(peer.userId)}
                      isMultiGrid
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Voice Audio Room Layout (Avatar Cards with Pulse Wave) */
            <div className="w-full max-w-3xl flex flex-wrap items-center justify-center gap-8 p-6">
              {/* Local Participant Card */}
              <div className="flex flex-col items-center gap-3">
                <div className="relative flex items-center justify-center">
                  <Avatar
                    name={localDisplayName}
                    src={localAvatarUrl}
                    size={112}
                    variant="user"
                    className={`border-2 transition-all shadow-lg ${
                      isAudioMuted
                        ? 'border-white/20 opacity-80'
                        : 'border-circle-primary ring-8 ring-circle-primary/10 animate-pulse'
                    }`}
                  />
                  {isAudioMuted && (
                    <div className="absolute bottom-0 right-0 p-1.5 rounded-full bg-circle-danger text-white shadow-md">
                      <MicOff className="h-4 w-4" />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-white max-w-[160px]">
                  <span className="truncate">{localDisplayName} {t.calls.meSuffix}</span>
                  <Volume2 className="h-3.5 w-3.5 text-circle-primary shrink-0" />
                </div>
              </div>

              {/* Remote Participants Cards */}
              {remoteStreams.map((peer) => (
                <RemoteAudioCard
                  key={peer.userId}
                  peer={peer}
                  peerInfo={resolvePeerInfo(peer.userId)}
                />
              ))}

              {remoteStreams.length === 0 && (
                <div className="w-full text-center text-white/50 text-xs py-4">
                  {t.calls.callingBroadcastNotice}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Floating Control Action Bar */}
        <div className="flex items-center justify-center gap-4 px-6 py-4 border-t border-white/10 bg-circle-dark-canvas backdrop-blur-md shrink-0">
          {/* Mic Button */}
          <button
            type="button"
            onClick={toggleAudio}
            className={`flex h-12 w-12 items-center justify-center rounded-full transition-all active:scale-95 shadow-md ${
              isAudioMuted
                ? 'bg-circle-danger/80 hover:bg-circle-danger text-white'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={isAudioMuted ? t.calls.micTurnOn : t.calls.micTurnOff}
          >
            {isAudioMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          {/* Camera Button (Video mode only) */}
          {isVideo && (
            <button
              type="button"
              onClick={toggleVideo}
              className={`flex h-12 w-12 items-center justify-center rounded-full transition-all active:scale-95 shadow-md ${
                isVideoDisabled
                  ? 'bg-circle-danger/80 hover:bg-circle-danger text-white'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
              title={isVideoDisabled ? t.calls.cameraTurnOn : t.calls.cameraTurnOff}
            >
              {isVideoDisabled ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
            </button>
          )}

          {/* Fullscreen Button */}
          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="hidden sm:flex h-12 w-12 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-all active:scale-95 shadow-md"
            title={isFullscreen ? t.calls.minimize : t.calls.fullscreen}
          >
            {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>

          {/* Leave / Hang Up Button */}
          <button
            type="button"
            onClick={handleLeave}
            className="flex h-12 px-6 items-center justify-center gap-2 rounded-full bg-circle-danger hover:bg-circle-danger text-white font-semibold transition-all active:scale-95 shadow-lg shadow-circle-danger/30"
          >
            <PhoneOff className="h-5 w-5" />
            <span className="text-sm">{t.calls.leaveRoom}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const RemoteVideoCard: React.FC<{
  peer: { userId: string; stream: MediaStream };
  peerInfo: { displayName: string; avatarUrl: string | null };
  isMultiGrid?: boolean;
}> = ({ peer, peerInfo, isMultiGrid = false }) => {
  const t = useLanguageStore((s) => s.t);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPortrait, setIsPortrait] = useState<boolean>(false);

  useEffect(() => {
    if (videoRef.current && peer.stream) {
      videoRef.current.srcObject = peer.stream;
    }
  }, [peer.stream]);

  const updateOrientation = () => {
    if (videoRef.current) {
      const { videoWidth, videoHeight } = videoRef.current;
      if (videoWidth && videoHeight) {
        setIsPortrait(videoHeight > videoWidth);
      }
    }
  };

  useEffect(() => {
    window.addEventListener('resize', updateOrientation);
    return () => window.removeEventListener('resize', updateOrientation);
  }, []);

  return (
    <div
      className={`relative rounded-2xl sm:rounded-3xl overflow-hidden bg-black/60 border border-white/10 flex items-center justify-center shadow-xl transition-all duration-300 w-full h-full max-h-[78vh] ${
        isMultiGrid
          ? isPortrait
            ? 'aspect-[9/16] max-h-[60vh] mx-auto'
            : 'aspect-video w-full'
          : isPortrait
          ? 'aspect-[9/16] mx-auto'
          : 'aspect-video'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        onLoadedMetadata={updateOrientation}
        onResize={updateOrientation}
        className="w-full h-full object-cover"
      />
      <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-xs font-semibold text-white flex items-center gap-2 max-w-[90%]">
        <Avatar
          name={peerInfo.displayName}
          src={peerInfo.avatarUrl}
          size={16}
          variant="user"
        />
        <span className="truncate">{peerInfo.displayName}</span>
        {isPortrait ? (
          <span title={t.calls.mobileDevice} className="shrink-0">
            <Smartphone className="h-3.5 w-3.5 text-circle-primary" />
          </span>
        ) : (
          <span title={t.calls.pcDevice} className="shrink-0">
            <Monitor className="h-3.5 w-3.5 text-circle-primary" />
          </span>
        )}
        <Volume2 className="h-3.5 w-3.5 text-circle-primary shrink-0" />
      </div>
    </div>
  );
};

const RemoteAudioCard: React.FC<{
  peer: { userId: string; stream: MediaStream };
  peerInfo: { displayName: string; avatarUrl: string | null };
}> = ({ peer, peerInfo }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (audioRef.current && peer.stream) {
      audioRef.current.srcObject = peer.stream;
    }
  }, [peer.stream]);

  return (
    <div className="flex flex-col items-center gap-3">
      <audio ref={audioRef} autoPlay playsInline />
      <Avatar
        name={peerInfo.displayName}
        src={peerInfo.avatarUrl}
        size={112}
        variant="user"
        className="border-2 border-circle-primary ring-8 ring-circle-primary/10 shadow-lg animate-pulse"
      />
      <div className="flex items-center gap-1.5 text-sm font-semibold text-white max-w-[160px]">
        <span className="truncate">{peerInfo.displayName}</span>
        <Volume2 className="h-3.5 w-3.5 text-circle-primary shrink-0" />
      </div>
    </div>
  );
};
