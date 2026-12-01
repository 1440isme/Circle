'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, Link2, ChevronRight } from 'lucide-react';
import { ChannelChatView } from '@/components/chat/ChannelChatView';
import { useCircleStore } from '@/stores/circle.store';
import { useCircleDetailQuery, useMyCirclesQuery } from '@/hooks/use-circle-queries';
import { useLanguageStore } from '@/stores/language.store';
import { useAuth } from '@/context/AuthContext';

function ChatPageContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const activeChannelId = useCircleStore((s) => s.activeChannelId);
  const notificationChannelId = useCircleStore((s) => s.notificationChannelId);
  const setCreateModalOpen = useCircleStore((s) => s.setCreateModalOpen);
  const setJoinModalOpen = useCircleStore((s) => s.setJoinModalOpen);
  const { data: circles = [], isLoading } = useMyCirclesQuery();
  const currentCircle = activeCircle;
  const { data: circleDetail } = useCircleDetailQuery(currentCircle?.id || null);
  const t = useLanguageStore((s) => s.t);

  const queryChannelId = searchParams.get('channelId');
  const queryMessageId = searchParams.get('messageId');

  const displayName =
    user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest;

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-circle-primary border-t-transparent" />
      </div>
    );
  }

  // If user has NO active circle selected -> Warm Onboarding to create/join/select circle
  if (!currentCircle) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center animate-fadeIn select-none overflow-y-auto">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-circle-primary text-circle-charcoal shadow-md mb-6">
          <span className="text-2xl font-black">C</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-circle-charcoal dark:text-circle-dark-text mb-3">
          {t.home.welcomeTitle.replace('{name}', displayName)}
        </h2>
        <p className="text-sm sm:text-base text-circle-slate dark:text-circle-dark-muted mb-8 leading-relaxed max-w-md">
          {t.home.emptyCirclesDesc || t.home.welcomeSubtitle}
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-sm">
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-circle-primary py-3 px-4 text-sm font-bold text-circle-charcoal shadow-sm hover:brightness-105 active:scale-98 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>{t.home.createCircleBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setJoinModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface py-3 px-4 text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text shadow-xs hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas active:scale-98 transition-all"
          >
            <Link2 className="h-4 w-4 text-circle-slate dark:text-circle-dark-muted" />
            <span>{t.home.joinWithCodeBtn}</span>
          </button>
        </div>

        {/* If user already belongs to circles, show clean circle cards list so they can easily enter one */}
        {circles.length > 0 && (
          <div className="w-full max-w-sm mt-8 pt-6 border-t border-circle-hairline dark:border-circle-dark-hairline text-left">
            <h3 className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-circle-dark-muted mb-3">
              {t.nav.yourCircles} ({circles.length})
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {circles.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCircle(c)}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash/70 dark:hover:bg-circle-dark-wash/70 hover:border-circle-primary/50 transition-all text-left shadow-2xs group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-circle-primary/10 text-circle-sage dark:text-circle-primary font-bold text-xs uppercase">
                      {c.name.slice(0, 2)}
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-sage dark:group-hover:text-circle-primary truncate">
                        {c.name}
                      </div>
                      <div className="text-[10px] text-circle-slate dark:text-circle-dark-muted font-mono truncate">
                        @{c.handle}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-circle-slate dark:text-circle-dark-muted group-hover:text-circle-sage dark:group-hover:text-circle-primary shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const targetChannelId = queryChannelId || notificationChannelId || activeChannelId;
  const channels = circleDetail?.channels || (currentCircle as any)?.channels || [];
  const currentChannel =
    channels.find((c: any) => c.id === targetChannelId) ||
    channels[0];

  const circleName = currentCircle.name || circleDetail?.name || '';

  if (!currentChannel) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-circle-slate dark:text-circle-dark-muted">
        <p className="text-sm font-semibold">{t.chat.channelNotFound || 'Chưa có kênh trò chuyện'}</p>
      </div>
    );
  }

  return (
    <ChannelChatView
      key={currentChannel.id}
      channelId={currentChannel.id}
      channelName={circleName}
      channelTopic={t.home.circleFeedSubtitle}
      circleId={currentCircle.id}
      initialTargetMessageId={queryMessageId}
    />
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-circle-primary border-t-transparent" />
        </div>
      }
    >
      <ChatPageContent />
    </Suspense>
  );
}
