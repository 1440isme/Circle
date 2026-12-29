'use client';

import { useEffect, useState } from 'react';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { CallStatus, CallType, type CallEndedPayload, type CallIncomingEventPayload } from '@circle/types';
import { useAuth } from '../../context/AuthContext';
import { getSocket } from '../../lib/socket';
import { useCircleStore } from '../../stores/circle.store';
import { useLanguageStore } from '../../stores/language.store';
import { playIncomingCallChime, stopIncomingCallChime } from '../../utils/sound-effects';
import { Avatar } from '../ui/Avatar';

const RING_TIMEOUT_MS = 45_000;

/** Rings on every workspace page. The server already leaves out members who muted calls for the Circle. */
export function IncomingCallDialog() {
  const { user } = useAuth();
  const userId = user?.id;
  const t = useLanguageStore((s) => s.t);
  const openCall = useCircleStore((s) => s.setActiveCallStageSession);
  const currentCallId = useCircleStore((s) => s.activeCallStageSession?.id);
  const [incoming, setIncoming] = useState<CallIncomingEventPayload | null>(null);

  useEffect(() => {
    const socket = userId ? getSocket() : null;
    if (!socket) return;
    const onIncoming = (payload: CallIncomingEventPayload) => {
      const isCurrentCall = useCircleStore.getState().activeCallStageSession?.id === payload.callSessionId;
      if (payload.caller.userId !== userId && !isCurrentCall) setIncoming(payload);
    };
    const onEnded = ({ callSessionId }: CallEndedPayload) =>
      setIncoming((current) => (current?.callSessionId === callSessionId ? null : current));
    socket.on('call:incoming', onIncoming);
    socket.on('call:ended', onEnded);
    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:ended', onEnded);
    };
  }, [userId]);

  const ringing = incoming && incoming.callSessionId !== currentCallId ? incoming : null;
  const ringingId = ringing?.callSessionId;
  useEffect(() => {
    if (!ringingId) return;
    const dismiss = () => setIncoming(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    playIncomingCallChime();
    const timeout = setTimeout(dismiss, RING_TIMEOUT_MS);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      stopIncomingCallChime();
      clearTimeout(timeout);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [ringingId]);

  if (!ringing) return null;
  const isVideo = ringing.callType === CallType.VIDEO;
  const title = isVideo ? t.calls.incomingVideoCall : t.calls.incomingAudioCall;
  const callerName = ringing.caller.displayName || t.calls.circleMemberDefault;

  const accept = () => {
    setIncoming(null);
    openCall({
      id: ringing.callSessionId,
      circleId: ringing.circleId,
      callType: ringing.callType,
      status: CallStatus.ACTIVE,
      startedAt: ringing.startedAt,
      participants: [],
      circle: { id: ringing.circleId, name: ringing.circleName },
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeIn"
    >
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-circle-dark-surface p-6 text-center text-white shadow-2xl">
        <Avatar name={callerName} src={ringing.caller.avatarUrl} size={80} variant="user" className="animate-pulse motion-reduce:animate-none" />
        <h3 className="mt-4 truncate text-xl font-bold">{callerName}</h3>
        <p className="mt-1 text-xs text-white/70">
          {title} · {ringing.circleName}
        </p>
        <div className="mt-8 flex justify-center gap-10">
          <button type="button" onClick={() => setIncoming(null)} className="flex flex-col items-center gap-2 text-xs font-medium text-white/80">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-circle-danger text-white transition active:scale-95">
              <PhoneOff className="h-6 w-6" />
            </span>
            {t.calls.ignoreCall}
          </button>
          <button
            type="button"
            data-testid="accept-incoming-call-btn"
            onClick={accept}
            className="flex flex-col items-center gap-2 text-xs font-semibold"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-circle-dark-primary text-circle-charcoal transition active:scale-95">
              {isVideo ? <Video className="h-6 w-6" /> : <Phone className="h-6 w-6" />}
            </span>
            {t.calls.joinCallAction}
          </button>
        </div>
      </div>
    </div>
  );
}
