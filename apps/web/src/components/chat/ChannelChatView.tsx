'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useQuery, useQueryClient, InfiniteData } from '@tanstack/react-query';
import { MessageSquare, Pin, Users, Hash, WifiOff, Phone, Video, Radio, PhoneCall, PhoneOff, Calendar, Search, X, Loader2, MoreVertical, Trash2, Volume2, VolumeX, ChevronRight } from 'lucide-react';
import { MessageEntity, CursorPaginatedMessages, CallType, CallSessionDetailEntity, ClearChatMode, MessageType, CircleNotificationSettings } from '@circle/types';
import { useAuth } from '../../context/AuthContext';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { useSoundStore } from '../../stores/sound.store';
import { getPinnedMessagePreview, isSpecialSystemMessage, isHiddenChatEmbedMessage } from '@circle/shared';
import {
  playMessageSentSound,
  playReactionPopSound,
  playIncomingCallChime,
  stopIncomingCallChime,
  playRoomJoinSound,
} from '../../utils/sound-effects';
import {
  CHAT_KEYS,
  useChannelMessagesQuery,
  useSendMessageMutation,
  useReactMessageMutation,
  usePinMessageMutation,
  usePinnedMessagesQuery,
  useChannelTyping,
  useEditMessageMutation,
  useRecallMessageMutation,
  useSearchMessagesQuery,
  useClearChatMutation,
} from '../../hooks/use-chat-queries';
import { useCircleMembersQuery, useCircleDetailQuery } from '../../hooks/use-circle-queries';
import { useInitiateCallMutation, useJoinCallMutation } from '../../hooks/use-call-queries';
import { subscribeSocketConnection, subscribeSocketReconnect, sendMessageRead, getSocket } from '../../lib/socket';
import { MessageList } from './MessageList';
import { apiRequest } from '../../lib/api';
import { ChatComposer } from './ChatComposer';

const PinnedMessagesModal = dynamic(
  () => import('./PinnedMessagesModal').then((m) => m.PinnedMessagesModal),
  { ssr: false, loading: () => null },
);
const ClearChatModal = dynamic(
  () => import('./ClearChatModal').then((m) => m.ClearChatModal),
  { ssr: false, loading: () => null },
);

const LiveWheelOverlay = dynamic(
  () => import('./LiveWheelOverlay').then((m) => m.LiveWheelOverlay),
  { ssr: false, loading: () => null },
);

import { hiddenMessagesStorageKey, useLocallyHiddenItems } from '../../hooks/use-locally-hidden-items';

interface ChannelChatViewProps {
  channelId: string;
  channelName: string;
  channelTopic?: string | null;
  circleId: string;
  initialTargetMessageId?: string | null;
}

interface PaginatedSearchPayload {
  items?: MessageEntity[];
  messages?: MessageEntity[];
  nextCursor?: string | null;
  hasMore?: boolean;
  total?: number;
}

const SEARCH_DEBOUNCE_MS = 280;
const TYPING_EMIT_THROTTLE_MS = 3000;

function renderHighlightedSnippet(text: string | null | undefined, query: string): React.ReactNode {
  if (!text) return '';
  const trimmed = query.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;
  const lowerQuery = trimmed.toLowerCase();
  return parts.map((part, idx) =>
    part.toLowerCase() === lowerQuery ? (
      <mark
        key={idx}
        className="rounded bg-circle-primary/25 dark:bg-circle-dark-primary/30 px-0.5 text-inherit font-semibold"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export const ChannelChatView: React.FC<ChannelChatViewProps> = ({
  channelId,
  channelName,
  channelTopic,
  circleId,
  initialTargetMessageId,
}) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setActiveCallStageSession = useCircleStore((s) => s.setActiveCallStageSession);
  const setActiveCircleView = useCircleStore((s) => s.setActiveCircleView);

  const { data: circleDetail } = useCircleDetailQuery(circleId);
  const circleTheme = activeCircle?.themeColor || circleDetail?.themeColor || 'sage';

  const [replyingMessage, setReplyingMessage] = useState<MessageEntity | null>(null);
  const [editingMessage, setEditingMessage] = useState<MessageEntity | null>(null);
  const [pendingRecallId, setPendingRecallId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isPinnedModalOpen, setIsPinnedModalOpen] = useState(false);
  const [isClearChatModalOpen, setIsClearChatModalOpen] = useState(false);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [extraSearchPages, setExtraSearchPages] = useState<MessageEntity[]>([]);
  const [extraSearchCursor, setExtraSearchCursor] = useState<string | null>(null);
  const [extraSearchHasMore, setExtraSearchHasMore] = useState<boolean | null>(null);
  const [isLoadingMoreSearch, setIsLoadingMoreSearch] = useState(false);
  const [isSocketConnected, setIsSocketConnected] = useState(true);
  const lastMarkedReadRef = useRef<{ channelId: string; messageId: string } | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  // L2: Debounce message search input (280ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset extra paginated search results whenever query or channel changes
  useEffect(() => {
    setExtraSearchPages([]);
    setExtraSearchCursor(null);
    setExtraSearchHasMore(null);
  }, [debouncedSearchQuery, channelId]);
  const [jumpTarget, setJumpTarget] = useState<{ channelId: string; messageId: string } | null>(null);
  const notificationMessageId = useCircleStore((state) => state.notificationMessageId);
  const notificationChannelId = useCircleStore((state) => state.notificationChannelId);
  const targetMessageId = jumpTarget?.channelId === channelId ? jumpTarget.messageId : null;

  // Single Source of Truth: URL Route Param target message
  const processedRouteMessageIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialTargetMessageId) return;
    if (processedRouteMessageIdRef.current === initialTargetMessageId) return;

    processedRouteMessageIdRef.current = initialTargetMessageId;
    setJumpTarget({ channelId, messageId: initialTargetMessageId });
  }, [channelId, initialTargetMessageId]);

  // Fallback: Global store notification message
  useEffect(() => {
    if (!notificationMessageId) return;
    if (notificationChannelId && notificationChannelId !== channelId) return;

    setJumpTarget({ channelId, messageId: notificationMessageId });
    useCircleStore.getState().setNotificationMessageId(null);
    useCircleStore.getState().setNotificationChannelId(null);
  }, [channelId, notificationMessageId, notificationChannelId]);

  const [incomingCallAlert, setIncomingCallAlert] = useState<{
    callSessionId: string;
    circleId: string;
    circleName: string;
    callType: CallType;
    caller: {
      userId: string;
      displayName: string;
      avatarUrl: string | null;
    };
  } | null>(null);
  const dismissedCallSessionIdsRef = useRef<Set<string>>(new Set());

  const dismissIncomingCall = useCallback(() => {
    stopIncomingCallChime();
    setIncomingCallAlert((prev) => {
      if (prev?.callSessionId) {
        dismissedCallSessionIdsRef.current.add(prev.callSessionId);
      }
      return null;
    });
  }, []);

  const { data: circleNotifSettings } = useQuery({
    queryKey: ['notifications', 'circle-settings', circleId],
    queryFn: async () =>
      (await apiRequest<CircleNotificationSettings>(`/notifications/circles/${circleId}/settings`)).data,
    enabled: Boolean(circleId && user?.id),
    staleTime: 60_000,
  });
  const callsMutedRef = useRef(false);
  useEffect(() => {
    let muted = Boolean(circleNotifSettings?.muteCalls);
    try {
      if (circleNotifSettings !== undefined) {
        localStorage.setItem(`circle_${circleId}_calls_muted`, String(muted));
      } else {
        const stored = localStorage.getItem(`circle_${circleId}_calls_muted`);
        if (stored !== null) muted = stored === 'true';
      }
    } catch {}
    callsMutedRef.current = muted;
  }, [circleId, circleNotifSettings]);

  useEffect(() => {
    if (!isHeaderMenuOpen && !isSearchOpen && !pendingRecallId && !incomingCallAlert) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsHeaderMenuOpen(false);
        setIsSearchOpen(false);
        setPendingRecallId(null);
        dismissIncomingCall();
      }
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (isHeaderMenuOpen && headerMenuRef.current && !headerMenuRef.current.contains(e.target as Node)) {
        setIsHeaderMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [isHeaderMenuOpen, isSearchOpen, pendingRecallId, incomingCallAlert, dismissIncomingCall]);

  useEffect(() => {
    if (!chatError) return;
    const timer = setTimeout(() => setChatError(null), 5000);
    return () => clearTimeout(timer);
  }, [chatError]);

  const initiateCallMutation = useInitiateCallMutation();
  const joinCallMutation = useJoinCallMutation();
  const { data: circleMembers = [] } = useCircleMembersQuery(circleId);
  const soundEnabled = useSoundStore((s) => s.soundEnabled);
  const toggleSound = useSoundStore((s) => s.toggleSound);

  const handleStartCall = useCallback(async (callType: CallType) => {
    try {
      stopIncomingCallChime();
      playRoomJoinSound();
      const res: any = await initiateCallMutation.mutateAsync({ circleId, callType });
      const session = res?.callSession || res;
      if (session && session.id) {
        setActiveCallStageSession(session);
      }
    } catch (err: any) {
      console.error('Error starting call:', err);
    }
  }, [circleId, initiateCallMutation, setActiveCallStageSession]);

  useEffect(() => {
    const unsub = subscribeSocketConnection((connected) => {
      setIsSocketConnected(connected);
    });

    // C2: Backfill missed messages & pins on successful socket reconnect
    const unsubReconnect = subscribeSocketReconnect(() => {
      if (!channelId) return;
      void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.messages(channelId) });
      void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.pins(channelId) });
    });

    const socket = getSocket();
    if (socket) {
      const handleIncomingCall = (payload: any) => {
        // Only show incoming call popup if it is for the current circle, not initiated by current user, not dismissed, and calls are not muted
        if (payload.circleId === circleId && payload.caller?.userId !== user?.id) {
          if (payload.callSessionId && dismissedCallSessionIdsRef.current.has(payload.callSessionId)) {
            return;
          }
          let isCallsMuted = callsMutedRef.current;
          try {
            const storedMuted = localStorage.getItem(`circle_${circleId}_calls_muted`);
            if (storedMuted !== null) isCallsMuted = storedMuted === 'true';
          } catch {}
          if (isCallsMuted) {
            return;
          }
          playIncomingCallChime();
          setIncomingCallAlert(payload);
        }
      };

      const handleCallEnded = (payload: any) => {
        if (payload.circleId === circleId) {
          stopIncomingCallChime();
          setIncomingCallAlert(null);
        }
      };

      const handleThemeUpdated = (payload: { circleId: string; themeColor: string }) => {
        if (payload.circleId === circleId) {
          const current = useCircleStore.getState().activeCircle;
          if (current && current.id === circleId && current.themeColor !== payload.themeColor) {
            setActiveCircle({ ...current, themeColor: payload.themeColor as any });
          }
        }
      };

      const handleChannelCleared = (payload: any) => {
        if (payload.channelId === channelId) {
          queryClient.setQueryData(CHAT_KEYS.messages(channelId), () => ({
            pages: [{ messages: [], nextCursor: null }],
            pageParams: [undefined],
          }));
          void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.messages(channelId) });
        }
      };

      // D3: Targeted patch for poll-voted / poll-closed without full-cache page mapping or repeated JSON.parse
      const handlePollVoted = (poll: any) => {
        const pollId = poll?.id;
        if (!pollId || !channelId) return;
        queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
          CHAT_KEYS.messages(channelId),
          (oldData) => {
            if (!oldData?.pages?.length) return oldData;

            let foundPageIdx = -1;
            let foundMsgIdx = -1;
            for (let p = 0; p < oldData.pages.length; p++) {
              const pageMessages = oldData.pages[p].messages;
              for (let mIdx = 0; mIdx < pageMessages.length; mIdx++) {
                const content = pageMessages[mIdx].content;
                if (!content || !content.startsWith('[GROUP_POLL]:') || !content.includes(pollId)) {
                  continue;
                }
                try {
                  const parsed = JSON.parse(content.slice('[GROUP_POLL]:'.length));
                  if (parsed?.pollId === pollId) {
                    foundPageIdx = p;
                    foundMsgIdx = mIdx;
                    break;
                  }
                } catch {
                  // ignore malformed poll payload
                }
              }
              if (foundPageIdx !== -1) break;
            }

            if (foundPageIdx === -1 || foundMsgIdx === -1) return oldData;

            const nowIso = new Date().toISOString();
            const sourcePage = oldData.pages[foundPageIdx];
            const updatedMsg: MessageEntity = {
              ...sourcePage.messages[foundMsgIdx],
              sentAt: nowIso,
              updatedAt: nowIso,
            };

            const nextPages = oldData.pages.slice();
            const destPageIdx = nextPages.length - 1;

            if (foundPageIdx === destPageIdx) {
              const nextMessages = sourcePage.messages.slice();
              nextMessages.splice(foundMsgIdx, 1);
              nextMessages.push(updatedMsg);
              nextPages[foundPageIdx] = { ...sourcePage, messages: nextMessages };
            } else {
              const nextSourceMessages = sourcePage.messages.slice();
              nextSourceMessages.splice(foundMsgIdx, 1);
              nextPages[foundPageIdx] = { ...sourcePage, messages: nextSourceMessages };

              const destPage = nextPages[destPageIdx];
              nextPages[destPageIdx] = {
                ...destPage,
                messages: [...destPage.messages, updatedMsg],
              };
            }

            return { ...oldData, pages: nextPages };
          },
        );
      };

      socket.on('call:incoming', handleIncomingCall);
      socket.on('call:ended', handleCallEnded);
      socket.on('circle:theme_updated', handleThemeUpdated);
      socket.on('chat:channel-cleared', handleChannelCleared);
      socket.on('circle:poll-voted', handlePollVoted);
      socket.on('circle:poll-closed', handlePollVoted);

      return () => {
        stopIncomingCallChime();
        unsub();
        unsubReconnect();
        socket.off('call:incoming', handleIncomingCall);
        socket.off('call:ended', handleCallEnded);
        socket.off('circle:theme_updated', handleThemeUpdated);
        socket.off('chat:channel-cleared', handleChannelCleared);
        socket.off('circle:poll-voted', handlePollVoted);
        socket.off('circle:poll-closed', handlePollVoted);
      };
    }

    return () => {
      stopIncomingCallChime();
      unsub();
      unsubReconnect();
    };
  }, [circleId, user?.id, setActiveCircle, channelId, queryClient]);

  // Queries & Mutations
  const {
    messages,
    isLoading: isLoadingMessages,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useChannelMessagesQuery(channelId, circleId);
  const needsHistory = Boolean(targetMessageId && !messages.some((message) => message.id === targetMessageId));
  const history = useQuery({
    queryKey: ['chat', 'message-context', channelId, targetMessageId],
    enabled: needsHistory,
    retry: false,
    queryFn: async ({ signal }) => (await apiRequest<CursorPaginatedMessages>(
      `/channels/${channelId}/messages?limit=15&around=${encodeURIComponent(targetMessageId!)}`,
      { signal },
    )).data,
  });
  const displayedMessages = needsHistory && history.data ? history.data.messages : messages;

  // D3: Mark latest unread message as read with O(1)-amortized reverse scan & targeted single-page patch
  useEffect(() => {
    if (!channelId || !circleId || messages.length === 0 || !user?.id) return;

    try {
      const stored = localStorage.getItem(`circle_${circleId}_read_receipts`);
      if (stored === 'false') return;
    } catch {}

    let latestUnread: MessageEntity | null = null;
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (isHiddenChatEmbedMessage(m)) continue;
      const senderUserId = m.sender?.user?.id || m.sender?.userId;
      if (senderUserId === user.id || m.memberId === 'optimistic_me') continue;
      const alreadyRead = (m.readers || []).some((r) => r.userId === user.id);
      if (!alreadyRead) {
        latestUnread = m;
      }
      break;
    }

    if (!latestUnread) return;
    if (
      lastMarkedReadRef.current?.channelId === channelId &&
      lastMarkedReadRef.current?.messageId === latestUnread.id
    ) {
      return;
    }

    const targetId = latestUnread.id;
    lastMarkedReadRef.current = { channelId, messageId: targetId };
    sendMessageRead(channelId, targetId);

    const currentReader = {
      userId: user.id,
      displayName: user.profile?.displayName || (user as any).displayName || user.email?.split('@')[0] || 'Me',
      avatarUrl: user.profile?.avatarUrl || (user as any).avatarUrl || null,
      readAt: new Date().toISOString(),
    };

    queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
      CHAT_KEYS.messages(channelId),
      (oldData) => {
        if (!oldData?.pages?.length) return oldData;

        let targetPageIdx = -1;
        let targetMsgIdx = -1;
        for (let p = 0; p < oldData.pages.length; p++) {
          const idx = oldData.pages[p].messages.findIndex((m) => m.id === targetId);
          if (idx !== -1) {
            targetPageIdx = p;
            targetMsgIdx = idx;
            break;
          }
        }
        if (targetPageIdx === -1 || targetMsgIdx === -1) return oldData;

        const targetPage = oldData.pages[targetPageIdx];
        const targetMsg = targetPage.messages[targetMsgIdx];
        const existing = targetMsg.readers || [];
        if (existing.some((r) => r.userId === user.id)) return oldData;

        const nextMessages = targetPage.messages.slice();
        nextMessages[targetMsgIdx] = {
          ...targetMsg,
          readers: [...existing, currentReader],
        };
        const nextPages = oldData.pages.slice();
        nextPages[targetPageIdx] = { ...targetPage, messages: nextMessages };
        return { ...oldData, pages: nextPages };
      },
    );
  }, [channelId, circleId, messages, user, queryClient]);

  const sendMessageMutation = useSendMessageMutation(channelId);
  const editMessageMutation = useEditMessageMutation(channelId);
  const recallMessageMutation = useRecallMessageMutation(channelId, circleId);
  const clearChatMutation = useClearChatMutation(channelId);
  const reactMessageMutation = useReactMessageMutation(channelId);
  const pinMessageMutation = usePinMessageMutation(channelId);
  const { data: pinnedMessages = [], isLoading: isLoadingPins } = usePinnedMessagesQuery(channelId);
  const { typingUsers, reportTyping } = useChannelTyping(channelId);
  const { data: searchResults, isLoading: isSearching } = useSearchMessagesQuery(
    isSearchOpen ? channelId : null,
    debouncedSearchQuery,
  );

  const normalizedSearch = useMemo(() => {
    const payload = searchResults as PaginatedSearchPayload | undefined;
    const baseItems = payload?.items ?? payload?.messages ?? [];
    const seen = new Set<string>();
    const combined: MessageEntity[] = [];
    for (const m of [...baseItems, ...extraSearchPages]) {
      if (isSpecialSystemMessage(m)) continue;
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      combined.push(m);
    }
    const nextCursor = extraSearchHasMore !== null ? extraSearchCursor : (payload?.nextCursor ?? null);
    const hasMore =
      extraSearchHasMore !== null
        ? extraSearchHasMore
        : Boolean(payload?.hasMore && payload?.nextCursor);
    return {
      items: combined,
      nextCursor,
      hasMore,
      total: payload?.total ?? combined.length,
    };
  }, [searchResults, extraSearchPages, extraSearchCursor, extraSearchHasMore]);

  const handleLoadMoreSearch = useCallback(async () => {
    if (!channelId || !debouncedSearchQuery || !normalizedSearch.nextCursor || isLoadingMoreSearch) {
      return;
    }
    setIsLoadingMoreSearch(true);
    try {
      const res = await apiRequest<PaginatedSearchPayload>(
        `/channels/${channelId}/messages/search?q=${encodeURIComponent(debouncedSearchQuery)}&cursor=${encodeURIComponent(normalizedSearch.nextCursor)}`,
      );
      const data = res.data;
      const nextItems = data?.items ?? data?.messages ?? [];
      setExtraSearchPages((prev) => [...prev, ...nextItems]);
      const nextCur = data?.nextCursor ?? null;
      setExtraSearchCursor(nextCur);
      setExtraSearchHasMore(Boolean(data?.hasMore && nextCur));
    } catch {
      setExtraSearchHasMore(false);
    } finally {
      setIsLoadingMoreSearch(false);
    }
  }, [channelId, debouncedSearchQuery, normalizedSearch.nextCursor, isLoadingMoreSearch]);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const handleReply = useCallback((message: MessageEntity) => {
    if (isSpecialSystemMessage(message)) return;
    setReplyingMessage(message);
    setEditingMessage(null);
  }, []);

  const handleEdit = useCallback((message: MessageEntity) => {
    setEditingMessage(message);
    setReplyingMessage(null);
  }, []);

  const handleRecall = useCallback((messageId: string) => {
    setPendingRecallId(messageId);
  }, []);

  const handleConfirmRecall = async () => {
    if (!pendingRecallId) return;
    try {
      await recallMessageMutation.mutateAsync(pendingRecallId);
      setPendingRecallId(null);
    } catch (err: any) {
      setChatError(err.message || t.chat.recallError);
    }
  };

  const handleClearChat = async (mode: ClearChatMode) => {
    try {
      await clearChatMutation.mutateAsync({ mode });
      setIsClearChatModalOpen(false);
    } catch (err: any) {
      setChatError(err.message || t.chat.clearChatError);
    }
  };

  const handleSaveEdit = async (messageId: string, content: string) => {
    await editMessageMutation.mutateAsync({ messageId, content });
    setEditingMessage(null);
  };

  const handleReact = useCallback((messageId: string, emoji: string) => {
    playReactionPopSound();
    reactMessageMutation.mutate({ messageId, emoji });
  }, [reactMessageMutation]);

  const handleTogglePin = useCallback((messageId: string, isPinned: boolean) => {
    const targetMsg = messagesRef.current.find((m) => m.id === messageId);
    if (targetMsg?.content?.startsWith('[CALL_SUMMARY]:')) return;
    pinMessageMutation.mutate({ messageId, isPinned });
  }, [pinMessageMutation]);

  const handleRetry = useCallback((msg: MessageEntity) => {
    const pendingUpload = (msg as any).pendingUpload;
    (sendMessageMutation.mutate as any)({
      content: msg.content || undefined,
      type: msg.type,
      fileUrl: pendingUpload ? undefined : (msg.fileUrl || undefined),
      fileName: msg.fileName || undefined,
      fileSize: msg.fileSize || undefined,
      audioDuration: msg.audioDuration ?? undefined,
      replyToId: msg.replyToId || undefined,
      tempId: msg.tempId || msg.id,
      pendingUpload,
    });
  }, [sendMessageMutation]);

  const handleSendIcebreaker = useCallback(async (text: string) => {
    try {
      await sendMessageMutation.mutateAsync({
        content: text,
        type: MessageType.TEXT,
      });
    } catch (err) {
      console.error('Failed to send icebreaker:', err);
    }
  }, [sendMessageMutation]);

  const handleJumpToMessage = useCallback((messageId: string) => {
    setJumpTarget({ channelId, messageId });
  }, [channelId]);

  const handleLoadEarlier = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);

  const handleStartCallFromBubble = useCallback((type: 'AUDIO' | 'VIDEO') => {
    void handleStartCall(type as CallType);
  }, [handleStartCall]);

  // Locally hidden messages ("Xóa phía tôi" - CHT-11)
  const hiddenMessagesKey = user?.id ? hiddenMessagesStorageKey(channelId, user.id) : null;
  const { ids: hiddenIds, hide: hideLocally } = useLocallyHiddenItems(hiddenMessagesKey ? [
    hiddenMessagesKey,
    hiddenMessagesStorageKey(channelId),
    `circle_mediahub_hidden_${circleId}`,
    `circle_mediahub_hidden_${user?.id}_${circleId}`,
  ] : []);
  const hiddenMessageIds = React.useMemo(() => new Set(hiddenIds), [hiddenIds]);
  const latestPinnedMessage = pinnedMessages[0];
  const pinnedCount = pinnedMessages.length.toLocaleString(locale);
  const pinnedPreview = latestPinnedMessage
    ? getPinnedMessagePreview(latestPinnedMessage, t, hiddenMessageIds.has(latestPinnedMessage.id))
    : '';

  const handleDeleteForMe = useCallback((messageId: string) => {
    if (!hiddenMessagesKey) return;
    try {
      hideLocally(hiddenMessagesKey, messageId);
    } catch {
      setChatError(t.common.error);
    }
  }, [hiddenMessagesKey, hideLocally, t.common.error]);

  const visibleMessages = React.useMemo(() => {
    const unhidden = displayedMessages.filter(
      (m) => !hiddenMessageIds.has(m.id) && !isHiddenChatEmbedMessage(m),
    );
    const seenPollIds = new Set<string>();
    const result: typeof messages = [];

    // Traverse newest to oldest to preserve only the most recent instance of any poll
    for (let i = unhidden.length - 1; i >= 0; i--) {
      const msg = unhidden[i];
      if (msg.content?.startsWith('[GROUP_POLL]:')) {
        try {
          const data = JSON.parse(msg.content.replace('[GROUP_POLL]:', ''));
          if (data?.pollId) {
            if (seenPollIds.has(data.pollId)) {
              continue; // Drop older occurrence so poll only appears once at latest position
            }
            seenPollIds.add(data.pollId);
          }
        } catch {}
      }
      result.unshift(msg);
    }

    return result;
  }, [displayedMessages, hiddenMessageIds]);

  return (
    <div
      data-circle-theme={circleTheme}
      className="relative flex-1 flex flex-col h-full min-h-0 bg-white dark:bg-circle-dark-surface overflow-hidden transition-colors"
    >
      {/* Top Scroll Edge Fade (Apple Liquid Glass scroll edge effect) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-24 lg:h-16 bg-gradient-to-b from-white via-white/85 dark:from-circle-dark-surface dark:via-circle-dark-surface/85 to-transparent z-10" />

      {/* Floating Channel Header Toolbar (Floating glass capsule with scroll-under content) */}
      <div className="pointer-events-none absolute top-14 lg:top-3 left-0 right-0 z-30 flex flex-col items-center px-3 sm:px-4 gap-2">
        <div className="pointer-events-auto relative z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full glass shadow-sm max-w-2xl w-full transition-all">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Hash className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-circle-slate dark:text-circle-dark-muted" />
            <h3 className="text-xs sm:text-sm font-bold text-circle-charcoal dark:text-circle-dark-text truncate">
              {channelName}
            </h3>
          </div>

          {/* Channel Action Controls: Mobile Call icons & Pinned */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            <div className="flex xl:hidden items-center gap-0.5 sm:gap-1">
              <button
                type="button"
                onClick={() => handleStartCall(CallType.AUDIO)}
                disabled={initiateCallMutation.isPending}
                className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-circle-canvas/80 dark:hover:bg-circle-dark-canvas/80 transition-colors active:scale-95"
                title={t.calls.startAudioCallTooltip}
                aria-label={t.calls.startAudioCallTooltip}
              >
                <Phone className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStartCall(CallType.VIDEO)}
                disabled={initiateCallMutation.isPending}
                className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-circle-canvas/80 dark:hover:bg-circle-dark-canvas/80 transition-colors active:scale-95"
                title={t.calls.startVideoCallTooltip}
                aria-label={t.calls.startVideoCallTooltip}
              >
                <Video className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(!isSearchOpen);
                if (isSearchOpen) setSearchQuery('');
              }}
              className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-colors active:scale-95 ${
                isSearchOpen
                  ? 'bg-circle-primary/15 text-circle-sage dark:text-circle-dark-primary'
                  : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-circle-canvas/80 dark:hover:bg-circle-dark-canvas/80'
              }`}
              title={t.chat.searchPlaceholder}
              aria-label={t.chat.searchPlaceholder}
              aria-expanded={isSearchOpen}
            >
              <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsPinnedModalOpen(true)}
              className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-colors active:scale-95 ${
                pinnedMessages.length > 0
                  ? 'text-circle-sage dark:text-circle-dark-primary bg-circle-primary/15 hover:bg-circle-primary/25'
                  : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-circle-canvas/80 dark:hover:bg-circle-dark-canvas/80'
              }`}
              title={pinnedMessages.length > 0 ? `${pinnedMessages.length} ${t.chat.pinnedBadge}` : t.chat.pinnedBadge}
              aria-label={pinnedMessages.length > 0 ? `${pinnedMessages.length} ${t.chat.pinnedBadge}` : t.chat.pinnedBadge}
            >
              <Pin className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${pinnedMessages.length > 0 ? 'fill-current' : ''}`} />
            </button>

            {/* Header Options Menu (More options: Clear Chat, etc.) */}
            <div ref={headerMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsHeaderMenuOpen(!isHeaderMenuOpen)}
                className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-colors active:scale-95 ${
                  isHeaderMenuOpen
                    ? 'bg-circle-primary/15 text-circle-sage dark:text-circle-dark-primary'
                    : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-circle-canvas/80 dark:hover:bg-circle-dark-canvas/80'
                }`}
                title={t.chat.moreChatOptions}
                aria-label={t.chat.moreChatOptions}
                aria-expanded={isHeaderMenuOpen}
                aria-haspopup="menu"
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {isHeaderMenuOpen && (
                <>
                  <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                    className="fixed inset-0 z-20"
                    onClick={() => setIsHeaderMenuOpen(false)}
                  />
                  <div role="menu" className="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-white/95 dark:bg-circle-dark-elevated/95 backdrop-blur-xl border border-circle-hairline dark:border-circle-dark-hairline p-1.5 shadow-xl z-40 animate-scaleUp">
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        setIsClearChatModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-circle-danger hover:bg-circle-danger/10 transition-colors text-left"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-circle-danger" />
                      <span>{t.chat.clearChatAction}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {latestPinnedMessage && (
          <button
            type="button"
            onClick={() => setIsPinnedModalOpen(true)}
            aria-haspopup="dialog"
            aria-label={`${t.chat.pinnedMessagesTitle.replace('{count}', pinnedCount)}. ${pinnedPreview}`}
            className="pointer-events-auto relative z-20 flex min-h-11 w-full max-w-2xl items-center gap-2 rounded-full glass px-3.5 text-left shadow-sm transition-shadow hover:shadow focus-visible:outline-2 focus-visible:outline-circle-primary"
          >
            <Pin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-circle-sage dark:text-circle-dark-primary" />
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-circle-charcoal dark:text-circle-dark-text">
              {pinnedPreview}
            </span>
            {pinnedMessages.length > 1 && (
              <span className="shrink-0 text-xs font-semibold text-circle-slate dark:text-circle-dark-muted">
                {pinnedCount}
              </span>
            )}
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-circle-slate dark:text-circle-dark-muted" />
          </button>
        )}

        {/* Floating Channel Message Search Bar (CHT-17) */}
        {isSearchOpen && (
          <div className="pointer-events-auto relative z-10 w-full max-w-xl rounded-2xl glass p-2 shadow-lg animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="relative flex items-center">
              <Search className="absolute left-3 h-4 w-4 text-circle-slate dark:text-circle-dark-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.chat.searchPlaceholder}
                className="w-full rounded-xl bg-circle-canvas dark:bg-circle-dark-canvas pl-9 pr-9 py-1.5 text-xs text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted border border-circle-hairline dark:border-circle-dark-hairline focus:outline-none focus:ring-1 focus:ring-circle-primary"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Search Results Dropdown */}
            {searchQuery.trim() && (
              <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface shadow-lg p-1.5">
                {isSearching || searchQuery.trim() !== debouncedSearchQuery ? (
                  <div className="flex items-center justify-center py-4 text-xs text-circle-slate dark:text-circle-dark-muted gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-circle-primary" />
                    <span>{t.chat.searchingMessage}</span>
                  </div>
                ) : normalizedSearch.items.length > 0 ? (
                  <div className="flex flex-col gap-1">
                    {normalizedSearch.items.map((msg) => (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => {
                          setIsSearchOpen(false);
                          setSearchQuery('');
                          setJumpTarget({ channelId, messageId: msg.id });
                        }}
                        className="w-full flex flex-col items-start gap-1 p-2 rounded-lg hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left"
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="text-[11px] font-bold text-circle-charcoal dark:text-white truncate">
                            {msg.sender?.nickname || msg.sender?.user?.profile?.displayName || (msg.sender as any)?.email || t.chat.defaultMemberName}
                          </span>
                          <span className="text-[10px] text-circle-slate dark:text-circle-dark-muted shrink-0">
                            {new Date(msg.sentAt).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-circle-charcoal dark:text-circle-dark-text line-clamp-2">
                          {renderHighlightedSnippet(msg.content, debouncedSearchQuery)}
                        </p>
                      </button>
                    ))}
                    {normalizedSearch.hasMore && (
                      <button
                        type="button"
                        onClick={handleLoadMoreSearch}
                        disabled={isLoadingMoreSearch}
                        className="mt-1 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold text-circle-sage dark:text-circle-primary hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors disabled:opacity-60"
                      >
                        {isLoadingMoreSearch && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{t.notificationsCenter.loadMore}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="py-4 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
                    {t.chat.noSearchResults}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Centered Chat Column: Synchronized responsive proportion matching moments feed (max-w-4xl) */}
      <div className="flex-1 flex flex-col min-h-0 w-full max-w-4xl mx-auto px-2 sm:px-4">
        {/* Network Reconnection Banner */}
        {!isSocketConnected && (
          <div className="flex items-center justify-center gap-2 bg-circle-warning/10 dark:bg-circle-dark-warning/20 text-circle-warning dark:text-circle-dark-warning py-1.5 px-4 text-xs font-medium animate-pulse transition-all">
            <WifiOff className="h-3.5 w-3.5" />
            <span>{t.chat.reconnecting}</span>
          </div>
        )}

        {targetMessageId && (needsHistory || hiddenMessageIds.has(targetMessageId)) && (
          <div className="flex items-center justify-between gap-2 border-b border-circle-hairline px-3 text-xs dark:border-circle-dark-hairline">
            <span role="status">{history.isError || hiddenMessageIds.has(targetMessageId) ? t.chat.messageNotFound : null}</span>
            <button type="button" onClick={() => setJumpTarget(null)} className="min-h-11 font-semibold text-circle-sage dark:text-circle-primary">
              {t.chat.backToLatestMessages}
            </button>
          </div>
        )}
        {/* Messages Scroll Area */}
        <MessageList
          messages={visibleMessages}
          hasPinnedBar={Boolean(latestPinnedMessage)}
          currentUserId={user?.id}
          isLoading={isLoadingMessages || (needsHistory && history.isLoading)}
          targetMessageId={targetMessageId}
          isHistoryContext={needsHistory && Boolean(history.data)}
          onJumpToMessage={handleJumpToMessage}
          hasMore={hasNextPage && !needsHistory}
          isFetchingNextPage={isFetchingNextPage}
          onLoadEarlier={handleLoadEarlier}
          onReply={handleReply}
          onEdit={handleEdit}
          onRecall={handleRecall}
          onDeleteForMe={handleDeleteForMe}
          onReact={handleReact}
          onTogglePin={handleTogglePin}
          onRetry={handleRetry}
          onStartCall={handleStartCallFromBubble}
          circleName={circleDetail?.name || activeCircle?.name}
          circleDescription={(circleDetail as any)?.description || (activeCircle as any)?.description}
          onSendIcebreaker={handleSendIcebreaker}
        />

        {/* Chat Composer (with stacked inline typing, error & confirm bars) */}
        <ChatComposer
          circleId={circleId}
          channelId={channelId}
          channelName={channelName}
          members={circleMembers}
          typingUsers={typingUsers}
          externalError={chatError}
          onDismissExternalError={() => setChatError(null)}
          pendingRecallId={pendingRecallId}
          isRecalling={recallMessageMutation.isPending}
          onConfirmRecall={handleConfirmRecall}
          onCancelRecall={() => setPendingRecallId(null)}
          replyingMessage={replyingMessage}
          onCancelReply={() => setReplyingMessage(null)}
          editingMessage={editingMessage}
          onCancelEdit={() => setEditingMessage(null)}
          onSaveEdit={handleSaveEdit}
          onSendMessage={async (data) => {
            playMessageSentSound();
            await sendMessageMutation.mutateAsync(data);
          }}
          reportTyping={(isTyping) => {
            try {
              const stored = localStorage.getItem(`circle_${circleId}_typing_indicator`);
              if (stored === 'false') return;
            } catch {}
            if (isTyping) {
              const now = Date.now();
              if (now - lastTypingEmitRef.current < TYPING_EMIT_THROTTLE_MS) return;
              lastTypingEmitRef.current = now;
            } else {
              lastTypingEmitRef.current = 0;
            }
            reportTyping(isTyping, user?.profile?.displayName || user?.email);
          }}
        />
      </div>

      {/* Pinned Messages Modal */}
      {isPinnedModalOpen && (
        <PinnedMessagesModal
          isOpen={isPinnedModalOpen}
          onClose={() => setIsPinnedModalOpen(false)}
          pinnedMessages={pinnedMessages}
          isLoading={isLoadingPins}
          onUnpin={(messageId) => handleTogglePin(messageId, true)}
          onJumpToMessage={(messageId) => {
            setIsPinnedModalOpen(false);
            setJumpTarget({ channelId, messageId });
          }}
        />
      )}

      {/* Clear Chat History Modal */}
      {isClearChatModalOpen && (
        <ClearChatModal
          isOpen={isClearChatModalOpen}
          onClose={() => setIsClearChatModalOpen(false)}
          onConfirm={handleClearChat}
          isLoading={clearChatMutation.isPending}
        />
      )}

      {/* Live Spin Wheel Group Activity Overlay */}
      <LiveWheelOverlay circleId={circleId} />

      {/* Realtime Incoming Call Ringing Dialog */}
      {incomingCallAlert && (
        <div role="dialog" aria-modal="true" aria-label={incomingCallAlert.callType === CallType.VIDEO ? t.calls.incomingVideoCall : t.calls.incomingAudioCall} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-circle-charcoal/95 p-6 text-white shadow-2xl animate-scaleUp">
            {/* Header with pulsating icon */}
            <div className="flex flex-col items-center text-center">
              <div className="relative mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-white">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/20 opacity-75"></span>
                {incomingCallAlert.callType === CallType.VIDEO ? (
                  <Video className="relative h-10 w-10 text-white animate-bounce" />
                ) : (
                  <PhoneCall className="relative h-10 w-10 text-white animate-bounce" />
                )}
              </div>

              <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                {incomingCallAlert.callType === CallType.VIDEO ? t.calls.incomingVideoCall : t.calls.incomingAudioCall}
              </span>

              <h3 className="mt-1 text-xl font-bold text-white">
                {incomingCallAlert.caller?.displayName || t.calls.circleMemberDefault}
              </h3>

              <p className="mt-1 text-xs text-white/70">
                {t.calls.callingInGroup} <span className="font-semibold text-white">{incomingCallAlert.circleName}</span>
              </p>
            </div>

            {/* Action Buttons: Decline & Accept */}
            <div className="mt-8 flex items-center justify-center gap-6">
              {/* Decline button */}
              <button
                type="button"
                onClick={dismissIncomingCall}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-circle-danger/20 group-hover:bg-circle-danger/30 text-circle-danger border border-circle-danger/30 transition-all active:scale-95 shadow-lg shadow-circle-danger/10">
                  <PhoneOff className="h-6 w-6" />
                </div>
                <span className="text-xs font-medium text-white/70 group-hover:text-white">{t.calls.ignoreCall}</span>
              </button>

              {/* Accept button */}
              <button
                type="button"
                data-testid="accept-incoming-call-btn"
                onClick={async () => {
                  stopIncomingCallChime();
                  try {
                    await joinCallMutation.mutateAsync({
                      callSessionId: incomingCallAlert.callSessionId,
                    });
                  } catch (e) {
                    console.error('Error joining call session in backend:', e);
                  }
                  const targetCallSession: CallSessionDetailEntity = {
                    id: incomingCallAlert.callSessionId,
                    circleId: incomingCallAlert.circleId,
                    callType: incomingCallAlert.callType,
                    status: 'ACTIVE' as any,
                    startedAt: new Date().toISOString(),
                    participants: [],
                    circle: {
                      id: incomingCallAlert.circleId,
                      name: incomingCallAlert.circleName,
                    } as any,
                  };
                  setIncomingCallAlert(null);
                  setActiveCallStageSession(targetCallSession);
                }}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-circle-primary text-circle-charcoal hover:bg-circle-success transition-all active:scale-95 shadow-lg shadow-circle-success/25">
                  <Phone className="h-6 w-6" />
                </div>
                <span className="text-xs font-semibold text-white group-hover:text-circle-success">{t.calls.joinCallAction}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
