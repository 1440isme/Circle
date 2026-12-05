'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChannelChatView } from '@/components/chat/ChannelChatView';
import { useCircleStore } from '@/stores/circle.store';
import { useCircleDetailQuery, useMyCirclesQuery } from '@/hooks/use-circle-queries';
import { useLanguageStore } from '@/stores/language.store';

function ChatPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const activeChannelId = useCircleStore((s) => s.activeChannelId);
  const notificationChannelId = useCircleStore((s) => s.notificationChannelId);
  const { data: circles = [], isLoading } = useMyCirclesQuery();
  const currentCircle = activeCircle;
  const { data: circleDetail } = useCircleDetailQuery(currentCircle?.id || null);
  const t = useLanguageStore((s) => s.t);

  const queryChannelId = searchParams.get('channelId');
  const queryMessageId = searchParams.get('messageId');

  useEffect(() => {
    if (!isLoading && !currentCircle && circles.length === 0) {
      router.replace('/');
    }
  }, [isLoading, currentCircle, circles.length, router]);

  if (isLoading || !currentCircle) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-circle-primary border-t-transparent" />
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
