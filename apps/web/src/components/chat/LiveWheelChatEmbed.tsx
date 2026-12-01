'use client';

import React, { useState, useEffect } from 'react';
import { Compass, Users, ArrowRight } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { ChatActivityCard } from './ChatActivityCard';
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
}) => {
  const { locale, t } = useLanguageStore();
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
  const title = payload.wheelTitle || (locale === 'vi' ? 'Vòng quay ngẫu nhiên' : 'Random Wheel');
  const status = (
    <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${
      isFinished
        ? 'bg-circle-wash text-circle-slate dark:bg-circle-dark-wash dark:text-circle-dark-muted'
        : 'bg-circle-primary/10 text-circle-primary dark:text-circle-dark-primary'
    }`}>
      {isFinished ? t.collab.pollClosedBadge : t.collab.liveBadge}
    </span>
  );
  const activityLog = (
    <div className="flex items-center justify-center gap-2 text-[11px] leading-snug text-circle-slate dark:text-circle-dark-muted">
      {payload.creatorAvatar ? (
        <img
          src={payload.creatorAvatar}
          alt={payload.creatorName}
          className="h-6 w-6 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-circle-primary/10 text-[10px] font-semibold text-circle-primary dark:text-circle-dark-primary">
          {payload.creatorName?.charAt(0) || 'U'}
        </span>
      )}
      <span>
        <strong className="font-semibold text-circle-charcoal dark:text-circle-dark-text">
          {payload.creatorName}
        </strong>{' '}
        {locale === 'vi' ? 'đã mở phiên vòng quay ngẫu nhiên' : 'started a random wheel session'}
      </span>
    </div>
  );

  return (
    <ChatActivityCard title={title} status={status} footer={activityLog}>
      <div className="flex items-center gap-2 text-xs text-circle-slate dark:text-circle-dark-muted">
        <Users className="h-4 w-4 text-circle-primary dark:text-circle-dark-primary" />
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
      {participantsCount > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="flex -space-x-2 overflow-hidden py-1">
            {participants.slice(0, 5).map((p, idx) => (
              <div
                key={p.userId || idx}
                className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-circle-primary/10 text-[10px] font-semibold text-circle-primary dark:border-circle-dark-surface dark:text-circle-dark-primary"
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
        <div className="flex min-h-11 w-full items-center justify-center rounded-xl bg-circle-wash px-4 py-2.5 text-xs font-semibold text-circle-slate dark:bg-circle-dark-wash dark:text-circle-dark-muted">
          <span>{locale === 'vi' ? 'Phiên quay đã kết thúc' : 'Session ended'}</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleJoin}
          disabled={joinMutation.isPending}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-circle-primary px-4 py-2.5 text-xs font-semibold text-circle-charcoal transition-colors hover:bg-circle-primary/90 active:scale-[0.99] disabled:opacity-60 dark:text-circle-dark-canvas"
        >
          <Compass className="h-4 w-4" />
          <span>{locale === 'vi' ? 'Tham gia vòng quay' : 'Join Wheel'}</span>
          <ArrowRight className="ml-0.5 h-4 w-4" />
        </button>
      )}
    </ChatActivityCard>
  );
};
