'use client';

import React, { useState, useEffect } from 'react';
import { Compass, Users, ArrowRight, Trophy } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { ChatActivityCard } from './ChatActivityCard';
import { Avatar } from '../ui/Avatar';
import { LiveWheelMessagePayload, LiveWheelSession } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { useJoinLiveWheelMutation } from '../../hooks/use-circle-tools';
import { getSocket } from '../../lib/socket';

import { getUiExt } from '@circle/shared';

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
        void queryClient.invalidateQueries({ queryKey: ['chat', 'messages'] });
        void queryClient.invalidateQueries({ queryKey: ['tools', 'wheels', circleId] });
      }
    };

    socket.on('circle:live-wheel:closed', handleStageClosed);
    socket.on('circle:live-wheel:stage-closed', handleStageClosed);

    return () => {
      socket.off('circle:live-wheel:closed', handleStageClosed);
      socket.off('circle:live-wheel:stage-closed', handleStageClosed);
    };
  }, [circleId, payload.stageStatus, queryClient]);

  const results = payload.results || [];
  const hasResults = results.length > 0;
  const isSharedBatch = payload.stageStatus === 'shared';
  const isFinished = !isSharedBatch && (payload.stageStatus === 'finished' || isSessionClosed || hasResults);

  const handleJoin = async () => {
    if (isFinished || isSharedBatch) return;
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
  const title = payload.wheelTitle || (getUiExt(locale).randomWheel);
  const status = (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
      isFinished
        ? 'bg-circle-wash text-circle-slate dark:bg-circle-dark-wash dark:text-circle-dark-muted'
        : 'bg-circle-primary/15 text-circle-sage dark:text-circle-primary'
    }`}>
      {isFinished ? t.collab.pollClosedBadge : t.collab.liveBadge}
    </span>
  );
  const activityLog = (
    <div className="flex items-center justify-center gap-2 text-[11px] leading-snug text-circle-slate dark:text-circle-dark-muted">
      <Avatar
        name={payload.creatorName}
        src={payload.creatorAvatar}
        size={24}
        variant="user"
      />
      <span>
        <strong className="font-semibold text-circle-charcoal dark:text-circle-dark-text">
          {payload.creatorName}
        </strong>{' '}
        {hasResults
          ? isSharedBatch
            ? getUiExt(locale).wheelResults
            : getUiExt(locale).completedTheRandomWheel
          : getUiExt(locale).startedARandomWheelSession}
      </span>
    </div>
  );

  return (
    <ChatActivityCard title={title} status={status} footer={activityLog}>
      {hasResults ? (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-circle-slate dark:text-circle-dark-muted">
            <Trophy className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary" />
            <span>{getUiExt(locale).wheelResults}</span>
          </div>
          <ul className="space-y-1.5">
            {results.map((item, idx) => (
              <li
                key={`${item.wheelTitle}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-circle-hairline bg-circle-canvas/70 px-3 py-2 text-xs dark:border-circle-dark-hairline dark:bg-circle-dark-canvas/70"
              >
                <span className="truncate font-medium text-circle-slate dark:text-circle-dark-muted">
                  {item.wheelTitle || (locale === 'vi' ? `Vòng ${idx + 1}` : `Wheel ${idx + 1}`)}
                </span>
                <span className="shrink-0 font-semibold text-circle-charcoal dark:text-circle-dark-text">
                  {item.winner}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 text-xs text-circle-slate dark:text-circle-dark-muted">
            <Users className="h-4 w-4 text-circle-sage dark:text-circle-primary" />
            <span>
              {participantsCount > 0
                ? locale === 'vi'
                  ? `${participantsCount} người đang tham gia`
                  : `${participantsCount} participants`
                : getUiExt(locale).noParticipantsYet}
            </span>
          </div>
          {participantsCount > 0 && (
            <div className="flex items-center gap-1.5">
              <div className="flex -space-x-2 overflow-hidden py-1">
                {participants.slice(0, 5).map((p, idx) => (
                  <Avatar
                    key={p.userId || idx}
                    name={p.displayName}
                    src={p.avatarUrl}
                    size={28}
                    variant="user"
                    className="border-2 border-white dark:border-circle-dark-surface"
                  />
                ))}
              </div>
              {participantsCount > 5 && (
                <span className="text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted">
                  +{participantsCount - 5}
                </span>
              )}
            </div>
          )}

          {isFinished ? (
            <div className="flex min-h-10 w-full items-center justify-center rounded-full bg-circle-wash px-4 py-2 text-xs font-semibold text-circle-slate dark:bg-circle-dark-wash dark:text-circle-dark-muted">
              <span>{getUiExt(locale).sessionEnded}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleJoin}
              disabled={joinMutation.isPending}
              className="flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-circle-primary px-4 py-2 text-xs font-semibold text-circle-charcoal transition-colors hover:bg-circle-sage hover:text-circle-charcoal active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              <Compass className="h-4 w-4" />
              <span>{getUiExt(locale).joinWheel}</span>
              <ArrowRight className="ml-0.5 h-4 w-4" />
            </button>
          )}
        </>
      )}
    </ChatActivityCard>
  );
};
