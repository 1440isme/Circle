'use client';

import React, { useState, useEffect } from 'react';
import { Compass, Users, ArrowRight } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { LiveWheelMessagePayload, LiveWheelSession } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { useJoinLiveWheelMutation } from '../../hooks/use-circle-tools';
import { getSocket } from '../../lib/socket';

export interface LiveWheelChatEmbedProps {
  payload: LiveWheelMessagePayload;
  circleId: string;
  isSenderMe?: boolean;
}

export const LiveWheelChatEmbed: React.FC<LiveWheelChatEmbedProps> = ({
  payload,
  circleId,
  isSenderMe = false,
}) => {
  const { locale } = useLanguageStore();
  const queryClient = useQueryClient();
  const joinMutation = useJoinLiveWheelMutation(circleId);

  const [isSessionClosed, setIsSessionClosed] = useState(payload.stageStatus === 'finished');

  // Lắng nghe sự kiện đóng phòng quay realtime qua Socket.IO
  useEffect(() => {
    if (payload.stageStatus === 'finished') {
      setIsSessionClosed(true);
      return;
    }

    const socket = getSocket();
    if (!socket) return;

    const handleStageClosed = (data?: any) => {
      if (!data || !data.circleId || data.circleId === circleId) {
        setIsSessionClosed(true);
        queryClient.invalidateQueries({ queryKey: ['chat', 'messages'] });
        queryClient.invalidateQueries({ queryKey: ['tools', 'wheels', circleId] });
      }
    };

    socket.on('circle:live-wheel:closed', handleStageClosed);
    socket.on('circle:live-wheel:stage-closed', handleStageClosed);

    return () => {
      socket.off('circle:live-wheel:closed', handleStageClosed);
      socket.off('circle:live-wheel:stage-closed', handleStageClosed);
    };
  }, [circleId, payload.stageStatus, queryClient]);

  const isFinished = payload.stageStatus === 'finished' || isSessionClosed;

  const handleJoin = async () => {
    if (isFinished) return;
    let joinedSession: LiveWheelSession | null = null;
    try {
      joinedSession = await joinMutation.mutateAsync({ sessionId: payload.sessionId });
    } catch {}

    // Dispatch event để mở overlay trực tiếp trên thiết bị của người bấm
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('circle:open-live-wheel', {
          detail: { circleId, sessionId: payload.sessionId, session: joinedSession },
        })
      );
    }
  };

  const participants = payload.participants || [];
  const participantsCount = participants.length;

  return (
    <div className="w-full max-w-sm rounded-3xl border border-teal-500/30 bg-gradient-to-br from-white via-teal-50/30 to-amber-50/20 dark:from-circle-dark-surface dark:via-circle-dark-card dark:to-teal-950/20 p-4 shadow-lg shadow-teal-500/5 transition-all hover:border-teal-500/50">
      {/* Top Header Card */}
      <div className="flex items-center justify-between pb-3 border-b border-circle-hairline/80 dark:border-circle-dark-hairline">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Compass className="w-4.5 h-4.5 animate-spin-slow" />
          </div>
          <h4 className="text-sm font-black text-circle-charcoal dark:text-circle-dark-text tracking-tight">
            {payload.wheelTitle || (locale === 'vi' ? 'Vòng quay ngẫu nhiên' : 'Random Wheel')}
          </h4>
        </div>

        {isFinished ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-circle-wash dark:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted border border-circle-hairline/60">
            {locale === 'vi' ? 'Đã kết thúc' : 'Ended'}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>LIVE</span>
          </span>
        )}
      </div>

      {/* Creator Info */}
      <div className="py-3 flex items-center gap-2.5">
        {payload.creatorAvatar ? (
          <img
            src={payload.creatorAvatar}
            alt={payload.creatorName}
            className="w-9 h-9 rounded-full object-cover border border-circle-hairline dark:border-circle-dark-hairline"
          />
        ) : (
          <div className="w-9 h-9 rounded-full bg-circle-primary/20 text-circle-primary flex items-center justify-center font-bold text-xs">
            {payload.creatorName?.charAt(0) || 'U'}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs text-circle-slate dark:text-circle-dark-muted leading-tight">
            <span className="font-bold text-circle-charcoal dark:text-circle-dark-text">
              {payload.creatorName}
            </span>{' '}
            {locale === 'vi' ? 'đã mở phiên vòng quay ngẫu nhiên' : 'started a random wheel session'}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-circle-slate dark:text-circle-dark-muted font-medium">
            <Users className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>
              {participantsCount > 0
                ? locale === 'vi'
                  ? `${participantsCount} người đang tham gia`
                  : `${participantsCount} participants`
                : locale === 'vi'
                ? 'Chưa có người tham gia'
                : 'No participants yet'}
            </span>
          </div>
        </div>
      </div>

      {/* Stack of Participants Avatars */}
      {participantsCount > 0 && (
        <div className="flex items-center gap-1.5 pb-3">
          <div className="flex -space-x-2 overflow-hidden py-1">
            {participants.slice(0, 5).map((p, idx) => (
              <div
                key={p.userId || idx}
                className="w-7 h-7 rounded-full border-2 border-white dark:border-circle-dark-surface bg-teal-100 dark:bg-teal-900/40 flex items-center justify-center text-[10px] font-bold text-teal-700 dark:text-teal-300 overflow-hidden"
                title={p.displayName}
              >
                {p.avatarUrl ? (
                  <img src={p.avatarUrl} alt={p.displayName} className="w-full h-full object-cover" />
                ) : (
                  p.displayName?.charAt(0) || 'U'
                )}
              </div>
            ))}
          </div>
          {participantsCount > 5 && (
            <span className="text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted">
              +{participantsCount - 5}
            </span>
          )}
        </div>
      )}

      {/* Action Button: Tham gia vòng quay */}
      {isFinished ? (
        <div className="w-full py-2.5 px-4 rounded-2xl bg-circle-wash dark:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-default border border-circle-hairline/80 dark:border-circle-dark-hairline">
          <span>{locale === 'vi' ? 'Phiên quay đã kết thúc' : 'Session ended'}</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleJoin}
          disabled={joinMutation.isPending}
          className="w-full py-2.5 px-4 rounded-2xl bg-circle-primary hover:bg-circle-primary/90 text-circle-charcoal dark:text-circle-dark-canvas font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          <span>{locale === 'vi' ? 'Tham gia vòng quay' : 'Join Wheel'}</span>
          <ArrowRight className="w-4 h-4 ml-0.5" />
        </button>
      )}
    </div>
  );
};
