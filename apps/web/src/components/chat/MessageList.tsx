'use client';

import React, { useRef, useEffect } from 'react';
import { Hash, ArrowUpCircle } from 'lucide-react';
import { MessageEntity, MemberRole } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { MessageBubble } from './MessageBubble';

interface MessageListProps {
  messages: MessageEntity[];
  hasPinnedBar?: boolean;
  targetMessageId?: string | null;
  isHistoryContext?: boolean;
  currentUserId?: string;
  isLoading: boolean;
  hasMore?: boolean;
  isFetchingNextPage?: boolean;
  onLoadEarlier?: () => void;
  onReply: (message: MessageEntity) => void;
  onReact: (messageId: string, emoji: string) => void;
  onTogglePin: (messageId: string, isPinned: boolean) => void;
  onEdit?: (message: MessageEntity) => void;
  onRecall?: (messageId: string) => void;
  onDeleteForMe?: (messageId: string) => void;
  onRetry?: (message: MessageEntity) => void;
  onJumpToMessage?: (messageId: string) => void;
  onStartCall?: (callType: 'AUDIO' | 'VIDEO') => void;
  circleName?: string;
  circleDescription?: string | null;
  onSendIcebreaker?: (text: string) => void;
}

interface MessageCluster {
  senderUserId: string;
  senderName: string;
  senderAvatarUrl?: string | null;
  senderRole?: MemberRole;
  isSenderMe: boolean;
  messages: MessageEntity[];
}

export const MessageList: React.FC<MessageListProps> = ({
  messages,
  hasPinnedBar,
  targetMessageId,
  isHistoryContext,
  currentUserId,
  isLoading,
  hasMore,
  isFetchingNextPage,
  onLoadEarlier,
  onReply,
  onReact,
  onTogglePin,
  onEdit,
  onRecall,
  onDeleteForMe,
  onRetry,
  onJumpToMessage,
  onStartCall,
  circleName,
  circleDescription,
  onSendIcebreaker,
}) => {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [highlightedMessageId, setHighlightedMessageId] = React.useState<string | null>(null);
  const targetPollId = useCircleStore((s) => s.targetPollId);
  const setTargetPollId = useCircleStore((s) => s.setTargetPollId);

  // Auto-follow and smooth scroll to target poll from Column 3
  useEffect(() => {
    if (!targetPollId) return;

    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      const el = document.getElementById(`message-poll-${targetPollId}`);
      if (el) {
        clearInterval(interval);
        const container = containerRef.current || (el.closest('.overflow-y-auto') as HTMLElement);
        if (container) {
          let offset = 0;
          let curr: HTMLElement | null = el;
          while (curr && curr !== container) {
            offset += curr.offsetTop;
            curr = curr.offsetParent as HTMLElement;
          }
          const targetScrollTop = offset - (container.clientHeight / 2) + (el.clientHeight / 2);
          container.scrollTo({ top: Math.max(0, targetScrollTop), behavior: 'smooth' });
        } else {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        el.classList.add('ring-2', 'ring-circle-primary', 'shadow-lg', 'transition-all');
        setTimeout(() => {
          el.classList.remove('ring-2', 'ring-circle-primary', 'shadow-lg');
          setTargetPollId(null);
        }, 2500);
      } else if (attempts >= 15) {
        clearInterval(interval);
        setTargetPollId(null);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [targetPollId, messages, setTargetPollId]);

  const scrollToTargetElement = (el: HTMLElement, targetId: string) => {
    const container = containerRef.current || (el.closest('.overflow-y-auto') as HTMLElement);
    if (container) {
      let offset = 0;
      let curr: HTMLElement | null = el;
      while (curr && curr !== container) {
        offset += curr.offsetTop;
        curr = curr.offsetParent as HTMLElement;
      }
      const targetScrollTop = offset - (container.clientHeight / 2) + (el.clientHeight / 2);
      container.scrollTo({ top: Math.max(0, targetScrollTop), behavior: 'smooth' });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setHighlightedMessageId(targetId);
    setTimeout(() => {
      setHighlightedMessageId((curr) => (curr === targetId ? null : curr));
    }, 2500);
  };

  const handleJumpToMessage = (targetId: string) => {
    if (!targetId) return;
    const element = document.getElementById(`message-${targetId}`);
    if (element) {
      scrollToTargetElement(element, targetId);
    } else if (onJumpToMessage) {
      onJumpToMessage(targetId);
    }
  };

  const hasTarget = messages.some((message) => message.id === targetMessageId);
  useEffect(() => {
    if (!targetMessageId) return;

    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      const el = document.getElementById(`message-${targetMessageId}`);
      if (el) {
        clearInterval(interval);
        scrollToTargetElement(el, targetMessageId);
      } else if (attempts >= 30) {
        clearInterval(interval);
      }
    }, 80);

    return () => clearInterval(interval);
  }, [targetMessageId, messages]);

  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
  const lastMessageId = lastMessage ? lastMessage.id : null;
  const lastMessageByMeId = [...messages]
    .reverse()
    .find((m) =>
      Boolean(
        (currentUserId &&
          (m.sender?.user?.id === currentUserId ||
            m.sender?.userId === currentUserId ||
            m.memberId === currentUserId)) ||
          m.memberId === 'optimistic_me' ||
          m.status === 'SENDING' ||
          m.tempId,
      ),
    )?.id;
  const prevLastMessageIdRef = useRef<string | null>(null);
  const isFirstRenderRef = useRef<boolean>(true);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior,
      });
    }
  };

  // Auto-scroll to bottom on first render or when a new message is appended at the bottom
  useEffect(() => {
    if (messages.length === 0 || isHistoryContext || hasTarget || Boolean(targetMessageId)) return;

    const lastMsg = messages[messages.length - 1];
    const isSenderMe = Boolean(
      (currentUserId &&
        (lastMsg.sender?.user?.id === currentUserId ||
          lastMsg.sender?.userId === currentUserId ||
          lastMsg.memberId === currentUserId)) ||
        lastMsg.memberId === 'optimistic_me' ||
        lastMsg.status === 'SENDING' ||
        lastMsg.tempId,
    );

    if (isFirstRenderRef.current) {
      setTimeout(() => scrollToBottom('auto'), 60);
      isFirstRenderRef.current = false;
      prevLastMessageIdRef.current = lastMessageId;
      return;
    }

    // Only scroll to bottom if a new message was added at the bottom
    if (lastMessageId && lastMessageId !== prevLastMessageIdRef.current) {
      prevLastMessageIdRef.current = lastMessageId;
      const container = containerRef.current;
      if (container) {
        const isNearBottom =
          container.scrollHeight - container.scrollTop - container.clientHeight < 300;
        // If sender is ME (user sent message) or user is already near bottom, scroll down
        if (isSenderMe || isNearBottom) {
          setTimeout(() => scrollToBottom('smooth'), 50);
        }
      }
    }
  }, [messages.length, lastMessageId, currentUserId, isHistoryContext, hasTarget]);

  // Format date separator label
  const getDateLabel = (dateStr: string) => {
    const msgDate = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (msgDate.toDateString() === today.toDateString()) {
      return t.chat.today;
    }
    if (msgDate.toDateString() === yesterday.toDateString()) {
      return t.chat.yesterday;
    }

    return msgDate.toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Group messages by date
  const groupedMessages: { date: string; items: MessageEntity[] }[] = [];
  messages.forEach((msg) => {
    const dateLabel = getDateLabel(msg.sentAt);
    const existingGroup = groupedMessages.find((g) => g.date === dateLabel);
    if (existingGroup) {
      existingGroup.items.push(msg);
    } else {
      groupedMessages.push({ date: dateLabel, items: [msg] });
    }
  });

  // Helper to build consecutive clusters
  const buildClusters = (items: MessageEntity[]): MessageCluster[] => {
    const clusters: MessageCluster[] = [];
    let currentCluster: MessageCluster | null = null;

    items.forEach((msg) => {
      const senderUserId = msg.sender?.user?.id || msg.sender?.userId || msg.memberId || '';
      const isSenderMe = Boolean(
        (currentUserId &&
          (senderUserId === currentUserId ||
            msg.memberId === currentUserId ||
            msg.sender?.user?.id === currentUserId)) ||
          msg.memberId === 'optimistic_me' ||
          msg.status === 'SENDING' ||
          msg.tempId,
      );
      const senderName =
        msg.sender?.nickname ||
        msg.sender?.user?.profile?.displayName ||
        msg.sender?.user?.email?.split('@')[0] ||
        t.auth.guest;
      const senderAvatarUrl = msg.sender?.user?.profile?.avatarUrl;
      const senderRole = msg.sender?.role;

      const msgTime = new Date(msg.sentAt).getTime();
      const lastMsg = currentCluster?.messages[currentCluster.messages.length - 1];
      const lastMsgTime = lastMsg ? new Date(lastMsg.sentAt).getTime() : 0;
      const isWithin3Min = msgTime - lastMsgTime < 3 * 60 * 1000;
      const isStandaloneCard = (content?: string | null) =>
        Boolean(
          content?.startsWith('[CALENDAR_EVENT]:') ||
            content?.startsWith('[LIVE_WHEEL]:') ||
            content?.startsWith('[GROUP_POLL]:') ||
            content?.startsWith('[PLANNING_SHEET]:'),
        );
      const isCalendarMsg = isStandaloneCard(msg.content);
      const lastIsCalendar = isStandaloneCard(lastMsg?.content);

      if (
        !isCalendarMsg &&
        !lastIsCalendar &&
        currentCluster &&
        currentCluster.senderUserId === senderUserId &&
        currentCluster.isSenderMe === isSenderMe &&
        isWithin3Min
      ) {
        currentCluster.messages.push(msg);
      } else {
        if (currentCluster) {
          clusters.push(currentCluster);
        }
        currentCluster = {
          senderUserId,
          senderName,
          senderAvatarUrl,
          senderRole,
          isSenderMe,
          messages: [msg],
        };
      }
    });

    if (currentCluster) {
      clusters.push(currentCluster);
    }

    return clusters;
  };

  return (
    <div
      ref={containerRef}
      className={`flex-1 min-h-0 overflow-y-auto px-4 pb-28 space-y-4 ${
        hasPinnedBar ? 'pt-40 lg:pt-28' : 'pt-28 lg:pt-16'
      }`}
    >
      {/* Load earlier messages button */}
      {hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={onLoadEarlier}
            disabled={isFetchingNextPage}
            className="flex items-center gap-1.5 rounded-full border border-circle-hairline dark:border-circle-dark-hairline bg-white/80 dark:bg-circle-dark-surface/80 px-4 py-1 text-xs font-semibold text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-primary hover:bg-circle-canvas transition-all shadow-sm"
          >
            <ArrowUpCircle className="h-3.5 w-3.5" />
            <span>
              {isFetchingNextPage ? '...' : t.chat.loadEarlierMessages}
            </span>
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && messages.length === 0 ? (
        <div className="space-y-4 py-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-circle-canvas dark:bg-circle-dark-canvas animate-pulse shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-3 w-28 bg-circle-canvas dark:bg-circle-dark-canvas rounded animate-pulse" />
                <div className="h-10 w-2/3 bg-circle-canvas dark:bg-circle-dark-canvas rounded-2xl animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : messages.length === 0 ? (
        /* Minimalist & Elegant Channel Welcome (Bare Icon Invariant) */
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center select-none max-w-md mx-auto">
          <Hash className="h-8 w-8 mb-3.5 text-circle-sage dark:text-circle-primary opacity-80" />

          <h3 className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text tracking-tight">
            {circleName
              ? t.chat.welcomeTitle.replace('{name}', circleName)
              : t.chat.noMessagesYet}
          </h3>

          {onSendIcebreaker && (
            <button
              type="button"
              onClick={() => onSendIcebreaker(t.chat.helloMessage)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium bg-circle-charcoal dark:bg-circle-primary text-white dark:text-circle-charcoal hover:opacity-90 active:scale-95 transition-all shadow-xs cursor-pointer"
            >
              <span>{t.chat.sayHelloAction}</span>
            </button>
          )}
        </div>
      ) : (
        /* Message Date Groups */
        groupedMessages.map((group) => {
          const clusters = buildClusters(group.items);

          return (
            <div key={group.date} className="space-y-2">
              {/* Date Divider */}
              <div className="relative flex items-center justify-center my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-circle-hairline dark:border-circle-dark-hairline" />
                </div>
                <span className="relative rounded-full bg-circle-canvas dark:bg-circle-dark-canvas px-3 py-0.5 text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted border border-circle-hairline dark:border-circle-dark-hairline shadow-sm">
                  {group.date}
                </span>
              </div>

              {/* Message Clusters */}
              <div className="space-y-3">
                {clusters.map((cluster, clusterIdx) => {
                  const isCalendarCluster =
                    cluster.messages.length === 1 &&
                    Boolean(
                      cluster.messages[0].content?.startsWith('[CALENDAR_EVENT]:') ||
                        cluster.messages[0].content?.startsWith('[LIVE_WHEEL]:') ||
                        cluster.messages[0].content?.startsWith('[GROUP_POLL]:') ||
                        cluster.messages[0].content?.startsWith('[PLANNING_SHEET]:'),
                    );

                  if (isCalendarCluster) {
                    const msg = cluster.messages[0];
                    return (
                      <div key={`cluster-cal-${clusterIdx}`} className="w-full flex justify-center my-3 px-2">
                        <MessageBubble
                          key={msg.id}
                          message={msg}
                          allMessages={messages}
                          currentUserId={currentUserId}
                          isFirstInCluster={true}
                          isLastInCluster={true}
                          isSingleInCluster={true}
                          isLatestSentByMe={Boolean(lastMessageByMeId && msg.id === lastMessageByMeId)}
                          isLatestMessage={Boolean(lastMessageId && msg.id === lastMessageId)}
                          isHighlighted={highlightedMessageId === msg.id}
                          onReply={onReply}
                          onReact={onReact}
                          onTogglePin={onTogglePin}
                          onRetry={onRetry}
                          onJumpToMessage={handleJumpToMessage}
                        />
                      </div>
                    );
                  }

                  const isSenderMe = cluster.isSenderMe;

                  if (isSenderMe) {
                    return (
                      <div
                        key={`cluster-me-${clusterIdx}`}
                        className="flex flex-col items-end gap-1 ml-auto max-w-[82%]"
                      >
                        {cluster.messages.map((msg, msgIdx) => (
                          <MessageBubble
                            key={msg.id}
                            message={msg}
                            allMessages={messages}
                            currentUserId={currentUserId}
                            isFirstInCluster={msgIdx === 0}
                            isLastInCluster={msgIdx === cluster.messages.length - 1}
                            isSingleInCluster={cluster.messages.length === 1}
                            isLatestSentByMe={Boolean(lastMessageByMeId && msg.id === lastMessageByMeId)}
                            isLatestMessage={Boolean(lastMessageId && msg.id === lastMessageId)}
                            isHighlighted={highlightedMessageId === msg.id}
                            onReply={onReply}
                            onReact={onReact}
                            onTogglePin={onTogglePin}
                            onEdit={onEdit}
                            onRecall={onRecall}
                            onDeleteForMe={onDeleteForMe}
                            onRetry={onRetry}
                            onJumpToMessage={handleJumpToMessage}
                            onStartCall={onStartCall}
                          />
                        ))}
                      </div>
                    );
                  }

                  const isLatestCluster = Boolean(
                    lastMessageId && cluster.messages.some((m) => m.id === lastMessageId),
                  );

                  return (
                    <div
                      key={`cluster-other-${clusterIdx}`}
                      className="flex flex-col w-full"
                    >
                      <div className="flex items-end gap-2.5 mr-auto max-w-[82%]">
                        {/* Avatar aligned with bottom edge of last message in cluster */}
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-circle-primary/10 text-circle-sage dark:text-circle-primary font-bold text-xs uppercase shadow-sm overflow-hidden select-none mb-0.5">
                          {cluster.senderAvatarUrl ? (
                            <img
                              src={cluster.senderAvatarUrl}
                              alt={cluster.senderName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span>{cluster.senderName.slice(0, 2)}</span>
                          )}
                        </div>

                        {/* Cluster Messages Column */}
                        <div className="flex flex-col items-start min-w-0 flex-1">
                          {/* Header: Sender Name (Once at top of cluster) */}
                          <div className="flex items-center gap-1.5 mb-1 px-1">
                            <span className="text-[12px] font-bold text-circle-charcoal dark:text-circle-dark-text truncate">
                              {cluster.senderName}
                            </span>
                          </div>

                          {/* Consecutive Message Bubbles Stacked */}
                          <div className="flex flex-col gap-1 items-start w-full">
                            {cluster.messages.map((msg, msgIdx) => (
                              <MessageBubble
                                key={msg.id}
                                message={msg}
                                allMessages={messages}
                                currentUserId={currentUserId}
                                isFirstInCluster={msgIdx === 0}
                                isLastInCluster={msgIdx === cluster.messages.length - 1}
                                isSingleInCluster={cluster.messages.length === 1}
                                isLatestMessage={Boolean(lastMessageId && msg.id === lastMessageId)}
                                isHighlighted={highlightedMessageId === msg.id}
                                onReply={onReply}
                                onReact={onReact}
                                onTogglePin={onTogglePin}
                                onEdit={onEdit}
                                onRecall={onRecall}
                                onDeleteForMe={onDeleteForMe}
                                onRetry={onRetry}
                                onJumpToMessage={handleJumpToMessage}
                                onStartCall={onStartCall}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Latest message read receipts for other's message: ALWAYS aligned to bottom right corner of chat */}
                      {isLatestCluster && lastMessage && lastMessage.readers && lastMessage.readers.length > 0 && (
                        <div className="w-full flex items-center justify-end mt-1 px-1 select-none animate-in fade-in">
                          <div
                            className="flex items-center -space-x-1"
                            title={lastMessage.readers.map((r: any) => r.displayName || r.nickname || 'Member').join(', ')}
                          >
                            {lastMessage.readers.slice(0, 5).map((reader: any) => (
                              <span
                                key={reader.userId}
                                className="w-4 h-4 rounded-full overflow-hidden border border-white dark:border-circle-dark-surface bg-circle-wash dark:bg-circle-dark-wash inline-flex items-center justify-center shrink-0 shadow-xs"
                                title={reader.displayName || (reader as any).nickname || 'Member'}
                              >
                                {reader.avatarUrl ? (
                                  <img
                                    src={reader.avatarUrl}
                                    alt={reader.displayName || 'Member'}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="w-full h-full flex items-center justify-center text-[8px] font-bold text-circle-charcoal dark:text-circle-dark-text bg-circle-primary/20">
                                    {((reader.displayName || (reader as any).nickname || 'U')).charAt(0).toUpperCase()}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}

      {/* Invisible anchor for scrolling */}
      <div ref={bottomRef} className="h-1" />
    </div>
  );
};
