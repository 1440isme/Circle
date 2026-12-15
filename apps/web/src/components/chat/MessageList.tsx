'use client';

import React, { useRef, useEffect, useLayoutEffect, useMemo, useState, useCallback } from 'react';
import { Hash, ArrowUpCircle, ArrowDown } from 'lucide-react';
import { MessageEntity, MemberRole } from '@circle/types';
import { isHiddenChatEmbedMessage } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { MessageBubble } from './MessageBubble';
import { Avatar } from '../ui/Avatar';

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

type VirtualListItem =
  | {
      kind: 'date';
      key: string;
      date: string;
      estimatedHeight: number;
    }
  | {
      kind: 'cluster';
      key: string;
      date: string;
      cluster: MessageCluster;
      isCalendarCluster: boolean;
      estimatedHeight: number;
    };

const OVERSCAN_PX = 600;
const INITIAL_WINDOW_SIZE = 30;
const VIRTUALIZATION_THRESHOLD = 40;
const DATE_DIVIDER_ESTIMATED_HEIGHT = 52;
const CLUSTER_BASE_HEIGHT = 36;
const MESSAGE_ESTIMATED_HEIGHT = 54;
const STANDALONE_CARD_ESTIMATED_HEIGHT = 220;

const isStandaloneCardContent = (content?: string | null): boolean =>
  Boolean(
    content?.startsWith('[CALENDAR_EVENT]:') ||
      content?.startsWith('[LIVE_WHEEL]:') ||
      content?.startsWith('[GROUP_POLL]:') ||
      content?.startsWith('[PLANNING_SHEET]:'),
  );

const isMessageByCurrentUser = (msg: MessageEntity, currentUserId?: string): boolean => {
  const senderUserId = msg.sender?.user?.id || msg.sender?.userId || msg.memberId || '';
  return Boolean(
    (currentUserId &&
      (senderUserId === currentUserId ||
        msg.memberId === currentUserId ||
        msg.sender?.user?.id === currentUserId)) ||
      msg.memberId === 'optimistic_me' ||
      msg.status === 'SENDING' ||
      msg.tempId,
  );
};

interface MeasuredRowProps {
  itemKey: string;
  onMeasure: (key: string, height: number) => void;
  children: React.ReactNode;
}

const MeasuredRow: React.FC<MeasuredRowProps> = React.memo(({ itemKey, onMeasure, children }) => {
  const rowRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return;

    const report = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 0) onMeasure(itemKey, h);
    };

    report();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => observer.disconnect();
  }, [itemKey, onMeasure]);

  return (
    <div ref={rowRef} className="pb-3">
      {children}
    </div>
  );
});

MeasuredRow.displayName = 'MeasuredRow';

function findStartIndex(offsets: number[], targetOffset: number): number {
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (offsets[mid + 1] <= targetOffset) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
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
  onSendIcebreaker,
}) => {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const containerRef = useRef<HTMLDivElement>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetPollId = useCircleStore((s) => s.targetPollId);
  const setTargetPollId = useCircleStore((s) => s.setTargetPollId);

  // Virtualizer measurement & viewport state
  const heightsRef = useRef<Map<string, number>>(new Map());
  const [measureVersion, setMeasureVersion] = useState(0);
  const measureRafRef = useRef<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const scrollRafRef = useRef<number | null>(null);
  const isNearBottomRef = useRef(true);

  const handleMeasure = useCallback((key: string, height: number) => {
    const prev = heightsRef.current.get(key);
    if (prev !== undefined && Math.abs(prev - height) < 1) return;
    heightsRef.current.set(key, height);
    if (measureRafRef.current === null) {
      measureRafRef.current = requestAnimationFrame(() => {
        measureRafRef.current = null;
        setMeasureVersion((v) => v + 1);
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (measureRafRef.current !== null) cancelAnimationFrame(measureRafRef.current);
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  // Track viewport size with ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => setViewportHeight(el.clientHeight);
    updateSize();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const renderableMessages = useMemo(
    () => messages.filter((m) => !isHiddenChatEmbedMessage(m)),
    [messages],
  );

  // O(n) grouped messages, clusters, flat virtual items, and lookup maps (D2)
  const {
    flatItems,
    messageById,
    messageIndexMap,
    pollIndexMap,
    pollMessageIdMap,
    lastMessage,
    lastMessageId,
    lastMessageByMeId,
  } = useMemo(() => {
    const today = new Date();
    const todayStr = today.toDateString();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();
    const localeCode = locale === 'vi' ? 'vi-VN' : 'en-US';

    const getDateLabel = (dateStr: string): string => {
      const msgDate = new Date(dateStr);
      const ds = msgDate.toDateString();
      if (ds === todayStr) return t.chat.today;
      if (ds === yesterdayStr) return t.chat.yesterday;
      return msgDate.toLocaleDateString(localeCode, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    };

    const byId = new Map<string, MessageEntity>();
    const groupMap = new Map<string, MessageEntity[]>();
    let latestByMeId: string | null = null;

    for (let i = 0; i < renderableMessages.length; i++) {
      const msg = renderableMessages[i];
      byId.set(msg.id, msg);
      if (isMessageByCurrentUser(msg, currentUserId)) {
        latestByMeId = msg.id;
      }
      const dateLabel = getDateLabel(msg.sentAt);
      const bucket = groupMap.get(dateLabel);
      if (bucket) {
        bucket.push(msg);
      } else {
        groupMap.set(dateLabel, [msg]);
      }
    }

    const items: VirtualListItem[] = [];
    const msgIdxMap = new Map<string, number>();
    const pIdxMap = new Map<string, number>();
    const pMsgIdMap = new Map<string, string>();

    groupMap.forEach((groupItems, dateLabel) => {
      items.push({
        kind: 'date',
        key: `date-${dateLabel}`,
        date: dateLabel,
        estimatedHeight: DATE_DIVIDER_ESTIMATED_HEIGHT,
      });

      let currentCluster: MessageCluster | null = null;

      const pushCluster = (cluster: MessageCluster) => {
        const isCalendarCluster =
          cluster.messages.length === 1 && isStandaloneCardContent(cluster.messages[0].content);
        const firstMsgId = cluster.messages[0].id;
        const itemIndex = items.length;

        const estimatedHeight = isCalendarCluster
          ? STANDALONE_CARD_ESTIMATED_HEIGHT
          : CLUSTER_BASE_HEIGHT + cluster.messages.length * MESSAGE_ESTIMATED_HEIGHT;

        items.push({
          kind: 'cluster',
          key: `cluster-${dateLabel}-${firstMsgId}`,
          date: dateLabel,
          cluster,
          isCalendarCluster,
          estimatedHeight,
        });

        for (let j = 0; j < cluster.messages.length; j++) {
          const m = cluster.messages[j];
          msgIdxMap.set(m.id, itemIndex);
          if (m.content?.startsWith('[GROUP_POLL]:')) {
            try {
              const parsed = JSON.parse(m.content.slice('[GROUP_POLL]:'.length));
              if (parsed?.pollId) {
                pIdxMap.set(parsed.pollId, itemIndex);
                pMsgIdMap.set(parsed.pollId, m.id);
              }
            } catch {
              // ignore malformed poll payload
            }
          }
        }
      };

      for (let i = 0; i < groupItems.length; i++) {
        const msg = groupItems[i];
        const senderUserId = msg.sender?.user?.id || msg.sender?.userId || msg.memberId || '';
        const isSenderMe = isMessageByCurrentUser(msg, currentUserId);
        const senderName =
          msg.sender?.nickname ||
          msg.sender?.user?.profile?.displayName ||
          msg.sender?.user?.email?.split('@')[0] ||
          t.auth.guest;
        const senderAvatarUrl = msg.sender?.user?.profile?.avatarUrl;
        const senderRole = msg.sender?.role;

        const msgTime = new Date(msg.sentAt).getTime();
        const prevMsg = currentCluster?.messages[currentCluster.messages.length - 1];
        const prevMsgTime = prevMsg ? new Date(prevMsg.sentAt).getTime() : 0;
        const isWithin3Min = msgTime - prevMsgTime < 3 * 60 * 1000;
        const isCard = isStandaloneCardContent(msg.content);
        const prevIsCard = isStandaloneCardContent(prevMsg?.content);

        if (
          !isCard &&
          !prevIsCard &&
          currentCluster &&
          currentCluster.senderUserId === senderUserId &&
          currentCluster.isSenderMe === isSenderMe &&
          isWithin3Min
        ) {
          currentCluster.messages.push(msg);
        } else {
          if (currentCluster) {
            pushCluster(currentCluster);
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
      }

      if (currentCluster) {
        pushCluster(currentCluster);
      }
    });

    const lastMsg = renderableMessages.length > 0 ? renderableMessages[renderableMessages.length - 1] : null;
    return {
      flatItems: items,
      messageById: byId,
      messageIndexMap: msgIdxMap,
      pollIndexMap: pIdxMap,
      pollMessageIdMap: pMsgIdMap,
      lastMessage: lastMsg,
      lastMessageId: lastMsg ? lastMsg.id : null,
      lastMessageByMeId: latestByMeId,
    };
  }, [renderableMessages, currentUserId, locale, t.chat.today, t.chat.yesterday, t.auth.guest]);

  // Prefix-sum offsets for virtualized windowing
  const { offsets, totalHeight } = useMemo(() => {
    void measureVersion;
    const out = new Array<number>(flatItems.length + 1);
    out[0] = 0;
    const heights = heightsRef.current;
    for (let i = 0; i < flatItems.length; i++) {
      const item = flatItems[i];
      const h = heights.get(item.key) ?? item.estimatedHeight;
      out[i + 1] = out[i] + h;
    }
    return { offsets: out, totalHeight: out[flatItems.length] };
    // measureVersion triggers recomputation when ResizeObserver records actual heights
  }, [flatItems, measureVersion]);

  const shouldVirtualize = flatItems.length > VIRTUALIZATION_THRESHOLD;

  const { startIndex, endIndex } = useMemo(() => {
    if (!shouldVirtualize || flatItems.length === 0) {
      return { startIndex: 0, endIndex: Math.max(0, flatItems.length - 1) };
    }
    if (viewportHeight <= 0) {
      if (targetMessageId) {
        const targetIdx = messageIndexMap.get(targetMessageId);
        if (targetIdx !== undefined) {
          return {
            startIndex: Math.max(0, targetIdx - 12),
            endIndex: Math.min(flatItems.length - 1, targetIdx + 12),
          };
        }
      }
      return {
        startIndex: Math.max(0, flatItems.length - INITIAL_WINDOW_SIZE),
        endIndex: flatItems.length - 1,
      };
    }

    const minOffset = Math.max(0, scrollTop - OVERSCAN_PX);
    const maxOffset = scrollTop + viewportHeight + OVERSCAN_PX;
    const start = findStartIndex(offsets, minOffset);
    let end = start;
    while (end < flatItems.length - 1 && offsets[end + 1] < maxOffset) {
      end++;
    }
    return { startIndex: start, endIndex: end };
  }, [shouldVirtualize, flatItems.length, viewportHeight, scrollTop, offsets, targetMessageId, messageIndexMap]);

  const topSpacerHeight = shouldVirtualize && flatItems.length > 0 ? offsets[startIndex] : 0;
  const bottomSpacerHeight =
    shouldVirtualize && flatItems.length > 0
      ? Math.max(0, totalHeight - offsets[endIndex + 1])
      : 0;

  const triggerHighlight = useCallback((messageId: string) => {
    setHighlightedMessageId(messageId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedMessageId((curr) => (curr === messageId ? null : curr));
      highlightTimerRef.current = null;
    }, 2500);
  }, []);

  const scrollToIndex = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth', elementId?: string) => {
      const container = containerRef.current;
      if (!container || index < 0 || index >= flatItems.length) return;

      const itemTop = offsets[index] ?? 0;
      const itemHeight = (offsets[index + 1] ?? itemTop) - itemTop;
      const targetScrollTop = Math.max(0, itemTop - container.clientHeight / 2 + itemHeight / 2);

      setScrollTop(targetScrollTop);
      container.scrollTo({ top: targetScrollTop, behavior });

      if (elementId) {
        requestAnimationFrame(() => {
          const el = document.getElementById(elementId);
          if (el) {
            el.scrollIntoView({ behavior, block: 'center' });
          }
        });
      }
    },
    [flatItems.length, offsets],
  );

  // L3: Clean useLayoutEffect + virtualized scrollToIndex for targetMessageId (zero setInterval)
  const lastScrolledTargetRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!targetMessageId) {
      lastScrolledTargetRef.current = null;
      return;
    }
    const idx = messageIndexMap.get(targetMessageId);
    if (idx === undefined) return;
    if (lastScrolledTargetRef.current === targetMessageId) return;

    lastScrolledTargetRef.current = targetMessageId;
    scrollToIndex(idx, 'smooth', `message-${targetMessageId}`);
    triggerHighlight(targetMessageId);
  }, [targetMessageId, messageIndexMap, scrollToIndex, triggerHighlight]);

  // L3: Clean useLayoutEffect + virtualized scrollToIndex for targetPollId (zero setInterval)
  useLayoutEffect(() => {
    if (!targetPollId) return;
    const idx = pollIndexMap.get(targetPollId);
    if (idx === undefined) return;

    const pollMsgId = pollMessageIdMap.get(targetPollId);
    scrollToIndex(idx, 'smooth', pollMsgId ? `message-${pollMsgId}` : `message-poll-${targetPollId}`);
    if (pollMsgId) {
      triggerHighlight(pollMsgId);
    }
    const timer = setTimeout(() => {
      setTargetPollId(null);
    }, 2500);
    return () => clearTimeout(timer);
  }, [targetPollId, pollIndexMap, pollMessageIdMap, scrollToIndex, triggerHighlight, setTargetPollId]);

  const handleJumpToMessage = useCallback(
    (targetId: string) => {
      if (!targetId) return;
      const idx = messageIndexMap.get(targetId);
      if (idx !== undefined) {
        scrollToIndex(idx, 'smooth', `message-${targetId}`);
        triggerHighlight(targetId);
      } else if (onJumpToMessage) {
        onJumpToMessage(targetId);
      }
    },
    [messageIndexMap, scrollToIndex, triggerHighlight, onJumpToMessage],
  );

  // Preserve scroll position on prepend & auto-scroll to bottom on initial load / new message
  const prevFirstMessageIdRef = useRef<string | null>(null);
  const prevLastMessageIdRef = useRef<string | null>(null);
  const prevScrollHeightRef = useRef<number>(0);
  const isFirstRenderRef = useRef<boolean>(true);
  const loadTriggeredForFirstIdRef = useRef<string | null>(null);

  const firstMessageId = renderableMessages.length > 0 ? renderableMessages[0].id : null;
  const hasTarget = Boolean(targetMessageId && messageIndexMap.has(targetMessageId));

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || renderableMessages.length === 0) return;

    // Case 1: Older messages were prepended at top — preserve scroll anchor
    if (
      prevFirstMessageIdRef.current &&
      firstMessageId &&
      firstMessageId !== prevFirstMessageIdRef.current &&
      lastMessageId === prevLastMessageIdRef.current
    ) {
      const delta = container.scrollHeight - prevScrollHeightRef.current;
      if (delta > 0) {
        container.scrollTop += delta;
        setScrollTop(container.scrollTop);
      }
      prevFirstMessageIdRef.current = firstMessageId;
      prevScrollHeightRef.current = container.scrollHeight;
      return;
    }

    prevFirstMessageIdRef.current = firstMessageId;
    prevScrollHeightRef.current = container.scrollHeight;

    if (isHistoryContext || hasTarget || Boolean(targetMessageId)) {
      prevLastMessageIdRef.current = lastMessageId;
      return;
    }

    // Case 2: Initial render — jump directly to bottom
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      prevLastMessageIdRef.current = lastMessageId;
      container.scrollTop = container.scrollHeight;
      setScrollTop(container.scrollTop);
      return;
    }

    // Case 3: New message appended at bottom
    if (lastMessageId && lastMessageId !== prevLastMessageIdRef.current) {
      prevLastMessageIdRef.current = lastMessageId;
      const lastMsg = renderableMessages[renderableMessages.length - 1];
      const isSenderMe = isMessageByCurrentUser(lastMsg, currentUserId);
      if (isSenderMe || isNearBottomRef.current) {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      }
    }
  }, [
    renderableMessages,
    firstMessageId,
    lastMessageId,
    currentUserId,
    isHistoryContext,
    hasTarget,
    targetMessageId,
  ]);

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const currentScrollTop = container.scrollTop;
    const distanceFromBottom =
      container.scrollHeight - currentScrollTop - container.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 300;
    const shouldShowFab = distanceFromBottom > 420;
    setShowScrollToBottom((prev) => (prev === shouldShowFab ? prev : shouldShowFab));
    prevScrollHeightRef.current = container.scrollHeight;

    if (
      currentScrollTop < 120 &&
      hasMore &&
      !isFetchingNextPage &&
      onLoadEarlier &&
      firstMessageId &&
      loadTriggeredForFirstIdRef.current !== firstMessageId
    ) {
      loadTriggeredForFirstIdRef.current = firstMessageId;
      onLoadEarlier();
    }

    if (scrollRafRef.current === null) {
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        if (containerRef.current) {
          setScrollTop(containerRef.current.scrollTop);
        }
      });
    }
  }, [hasMore, isFetchingNextPage, onLoadEarlier, firstMessageId]);

  const resolveReplyTarget = useCallback(
    (msg: MessageEntity): MessageEntity | null => {
      const replyTargetId =
        typeof msg.replyTo === 'string'
          ? msg.replyTo
          : msg.replyTo?.id || msg.replyToId;
      if (!replyTargetId) return null;
      return messageById.get(replyTargetId) ?? null;
    },
    [messageById],
  );

  const handleScrollToBottom = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, []);

  const visibleItems =
    flatItems.length === 0 ? [] : flatItems.slice(startIndex, endIndex + 1);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className={`flex-1 min-h-0 overflow-y-auto px-4 pb-28 ${
        hasPinnedBar ? 'pt-40 lg:pt-28' : 'pt-28 lg:pt-16'
      }`}
    >
      {/* Load earlier messages button */}
      {hasMore && (
        <div className="flex justify-center pt-2 pb-3">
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
      {isLoading && renderableMessages.length === 0 ? (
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
      ) : renderableMessages.length === 0 ? (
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
              className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium bg-circle-charcoal dark:bg-circle-primary text-white dark:text-circle-dark-canvas hover:opacity-90 active:scale-95 transition-all shadow-xs cursor-pointer"
            >
              <span>{t.chat.sayHelloAction}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="relative">
          {topSpacerHeight > 0 && (
            <div style={{ height: topSpacerHeight }} aria-hidden="true" />
          )}

          {visibleItems.map((item) => {
            if (item.kind === 'date') {
              return (
                <MeasuredRow key={item.key} itemKey={item.key} onMeasure={handleMeasure}>
                  <div className="relative flex items-center justify-center my-2">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-circle-hairline dark:border-circle-dark-hairline" />
                    </div>
                    <span className="relative rounded-full bg-circle-canvas dark:bg-circle-dark-canvas px-3 py-0.5 text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted border border-circle-hairline dark:border-circle-dark-hairline shadow-sm">
                      {item.date}
                    </span>
                  </div>
                </MeasuredRow>
              );
            }

            const { cluster, isCalendarCluster } = item;

            if (isCalendarCluster) {
              const msg = cluster.messages[0];
              return (
                <MeasuredRow key={item.key} itemKey={item.key} onMeasure={handleMeasure}>
                  <div className="w-full flex justify-center my-1 px-2">
                    <MessageBubble
                      message={msg}
                      resolvedReplyTarget={resolveReplyTarget(msg)}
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
                </MeasuredRow>
              );
            }

            if (cluster.isSenderMe) {
              return (
                <MeasuredRow key={item.key} itemKey={item.key} onMeasure={handleMeasure}>
                  <div className="flex flex-col items-end gap-1 ml-auto max-w-[82%]">
                    {cluster.messages.map((msg, msgIdx) => (
                      <MessageBubble
                        key={msg.id}
                        message={msg}
                        resolvedReplyTarget={resolveReplyTarget(msg)}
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
                </MeasuredRow>
              );
            }

            const isLatestCluster = Boolean(
              lastMessageId && cluster.messages.some((m) => m.id === lastMessageId),
            );

            return (
              <MeasuredRow key={item.key} itemKey={item.key} onMeasure={handleMeasure}>
                <div className="flex flex-col w-full">
                  <div className="flex items-end gap-2.5 mr-auto max-w-[82%]">
                    <Avatar
                      name={cluster.senderName}
                      src={cluster.senderAvatarUrl}
                      size={32}
                      variant="user"
                      className="shadow-sm mb-0.5"
                    />

                    <div className="flex flex-col items-start min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-1 px-1">
                        <span className="text-[12px] font-bold text-circle-charcoal dark:text-circle-dark-text truncate">
                          {cluster.senderName}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1 items-start w-full">
                        {cluster.messages.map((msg, msgIdx) => (
                          <MessageBubble
                            key={msg.id}
                            message={msg}
                            resolvedReplyTarget={resolveReplyTarget(msg)}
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

                  {isLatestCluster &&
                    lastMessage &&
                    lastMessage.readers &&
                    lastMessage.readers.length > 0 && (
                      <div className="w-full flex items-center justify-end mt-1 px-1 select-none animate-in fade-in">
                        <div
                          className="flex items-center -space-x-1"
                          title={lastMessage.readers
                            .map((r: any) => r.displayName || r.nickname || 'Member')
                            .join(', ')}
                        >
                          {lastMessage.readers.slice(0, 5).map((reader: any) => (
                            <Avatar
                              key={reader.userId}
                              name={reader.displayName || reader.nickname}
                              src={reader.avatarUrl}
                              size={16}
                              variant="user"
                              className="border border-white dark:border-circle-dark-surface shadow-xs"
                            />
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              </MeasuredRow>
            );
          })}

          {bottomSpacerHeight > 0 && (
            <div style={{ height: bottomSpacerHeight }} aria-hidden="true" />
          )}
        </div>
      )}
    </div>
    {showScrollToBottom && (
      <button
        type="button"
        onClick={handleScrollToBottom}
        aria-label={t.chat.backToLatestMessages}
        title={t.chat.backToLatestMessages}
        className="absolute bottom-24 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full glass shadow-md border border-circle-hairline dark:border-circle-dark-hairline text-circle-charcoal dark:text-circle-dark-text hover:scale-105 active:scale-95 transition-all"
      >
        <ArrowDown className="h-4 w-4" />
      </button>
    )}
    </div>
  );
};
