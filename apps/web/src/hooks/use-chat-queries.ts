import { useEffect, useState, useRef, useCallback } from 'react';
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  InfiniteData,
} from '@tanstack/react-query';
import { markMessageRecalled, removeRecalledMedia, isHiddenChatEmbedMessage } from '@circle/shared';
import { apiRequest } from '../lib/api';
import {
  getSocket,
  joinChannelRoom,
  leaveChannelRoom,
  sendTypingStatus,
} from '../lib/socket';
import {
  CursorPaginatedMessages,
  MessageEntity,
  MediaHubPage,
  MessageType,
  SearchMessagesResult,
  ClearChatResult,
} from '@circle/types';
import {
  SendMessageInput,
  ReactMessageInput,
  ClearChatInput,
} from '@circle/shared';
import { playMessageReceivedSound } from '../utils/sound-effects';
import { useLanguageStore } from '../stores/language.store';

import { TOOLS_KEYS } from './use-circle-tools';

export const CHAT_KEYS = {
  all: ['chat'] as const,
  messages: (channelId: string) => [...CHAT_KEYS.all, 'messages', channelId] as const,
  pins: (channelId: string) => [...CHAT_KEYS.all, 'pins', channelId] as const,
  search: (channelId: string, q: string) => [...CHAT_KEYS.all, 'search', channelId, q] as const,
};

/**
 * Hook to fetch messages for a channel with infinite scrolling and realtime updates.
 */
function updateRecallCache(
  queryClient: QueryClient,
  channelId: string,
  messageId: string,
  circleId?: string,
  deletedAt = new Date().toISOString(),
) {
  queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
    CHAT_KEYS.messages(channelId),
    (previous) => previous && ({
      ...previous,
      pages: previous.pages.map((page) => ({
        ...page,
        messages: page.messages.map((message) => markMessageRecalled(message, messageId, deletedAt)),
      })),
    }),
  );
  queryClient.setQueryData<MessageEntity[]>(
    CHAT_KEYS.pins(channelId),
    (previous) => previous?.filter((message) => message.id !== messageId),
  );
  void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.pins(channelId) });
  void queryClient.invalidateQueries({ queryKey: ['chat', 'message-context', channelId] });
  if (circleId) {
    queryClient.setQueriesData<InfiniteData<MediaHubPage>>(
      { queryKey: TOOLS_KEYS.mediaHub(circleId) },
      (data) => data && ({ ...data, pages: data.pages.map((page) => ({ ...page, ...removeRecalledMedia(page, messageId) })) }),
    );
    void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.mediaHub(circleId) });
  }
}

export function useChannelMessagesQuery(channelId: string | null, circleId?: string) {
  const queryClient = useQueryClient();

  const query = useInfiniteQuery<CursorPaginatedMessages>({
    queryKey: CHAT_KEYS.messages(channelId || ''),
    queryFn: async ({ pageParam }) => {
      if (!channelId) {
        return { messages: [], nextCursor: null, hasMore: false };
      }
      const cursorParam = pageParam ? `&cursor=${encodeURIComponent(pageParam as string)}` : '';
      const res = await apiRequest<CursorPaginatedMessages>(
        `/channels/${channelId}/messages?limit=50${cursorParam}`,
      );
      return res.data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.nextCursor : undefined),
    enabled: Boolean(channelId),
    staleTime: 1000 * 30, // 30 seconds
  });

  // Socket.IO realtime listeners for this channel
  useEffect(() => {
    if (!channelId) return;

    joinChannelRoom(channelId);
    const socket = getSocket();

    const handleNewMessage = (newMessage: MessageEntity) => {
      if (newMessage.channelId !== channelId) return;
      if (isHiddenChatEmbedMessage(newMessage)) return;

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData || oldData.pages.length === 0) {
            return {
              pageParams: [null],
              pages: [{ messages: [{ ...newMessage, status: 'SENT' as const }], nextCursor: null, hasMore: false }],
            };
          }

          const incomingTempId = newMessage.tempId;
          let replaced = false;
          const updatedPages = oldData.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) => {
              if (
                (Boolean(incomingTempId) && (m.tempId === incomingTempId || m.id === incomingTempId)) ||
                (m.status === 'SENDING' &&
                  m.content === newMessage.content &&
                  Math.abs(new Date(m.sentAt).getTime() - new Date(newMessage.sentAt).getTime()) < 15000)
              ) {
                replaced = true;
                return { ...newMessage, status: 'SENT' as const };
              }
              return m;
            }),
          }));

          if (replaced) {
            return { ...oldData, pages: updatedPages };
          }

          // Check if message already exists in any page (prevent duplicates)
          const exists = updatedPages.some((page) =>
            page.messages.some((m) => m.id === newMessage.id),
          );
          if (exists) return oldData;

          // Append to latest page (pages[0])
          const firstPage = updatedPages[0];
          updatedPages[0] = {
            ...firstPage,
            messages: [...firstPage.messages, { ...newMessage, status: 'SENT' as const }],
          };

          // Play subtle audio chime for incoming messages from other members
          try {
            playMessageReceivedSound();
          } catch {}

          return {
            ...oldData,
            pages: updatedPages,
          };
        },
      );
    };

    const handleReaction = (payload: {
      messageId: string;
      memberId: string;
      emoji: string;
      added?: boolean;
      action?: 'added' | 'removed';
      userReactions: string[];
      reactionCounts: Record<string, number>;
      reactions?: any[];
    }) => {
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) => {
                if (m.id !== payload.messageId) return m;
                return {
                  ...m,
                  reactionCounts: payload.reactionCounts,
                  userReactions: payload.userReactions,
                  reactions: payload.reactions || m.reactions,
                };
              }),
            })),
          };
        },
      );
    };

    const handlePin = (payload: { messageId: string }) => {
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) =>
                m.id === payload.messageId ? { ...m, isPinned: true } : m,
              ),
            })),
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.pins(channelId) });
    };

    const handleUnpin = (payload: { messageId: string }) => {
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) =>
                m.id === payload.messageId ? { ...m, isPinned: false } : m,
              ),
            })),
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.pins(channelId) });
    };

    const handleUserRead = (payload: {
      channelId: string;
      messageId: string;
      reader: {
        userId: string;
        displayName: string;
        avatarUrl: string | null;
        readAt: string;
      };
    }) => {
      if (payload.channelId !== channelId) return;

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) => {
                if (m.id !== payload.messageId) return m;
                const existing = m.readers || [];
                if (existing.some((r) => r.userId === payload.reader.userId)) return m;
                return {
                  ...m,
                  readers: [...existing, payload.reader],
                };
              }),
            })),
          };
        },
      );
    };

    const handleMessageUpdated = (updatedMessage: MessageEntity) => {
      if (updatedMessage.channelId !== channelId) return;
      if (updatedMessage.isPinned) {
        void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.pins(channelId) });
      }

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) =>
                m.id === updatedMessage.id
                  ? {
                      ...m,
                      ...updatedMessage,
                      previousContent:
                        updatedMessage.previousContent ?? m.content ?? m.previousContent ?? null,
                    }
                  : m,
              ),
            })),
          };
        },
      );
    };

    const handleMessageRecalled = (payload: { channelId: string; messageId: string; message?: MessageEntity }) => {
      if (payload.channelId !== channelId) return;
      updateRecallCache(queryClient, channelId, payload.messageId, circleId, payload.message?.deletedAt ?? undefined);
    };

    if (socket) {
      socket.on('chat:message', handleNewMessage);
      socket.on('chat:message-updated', handleMessageUpdated);
      socket.on('chat:message-recalled', handleMessageRecalled);
      socket.on('chat:reaction', handleReaction);
      socket.on('chat:pin', handlePin);
      socket.on('chat:unpin', handleUnpin);
      socket.on('chat:user-read', handleUserRead);
    }

    return () => {
      if (socket) {
        socket.off('chat:message', handleNewMessage);
        socket.off('chat:message-updated', handleMessageUpdated);
        socket.off('chat:message-recalled', handleMessageRecalled);
        socket.off('chat:reaction', handleReaction);
        socket.off('chat:pin', handlePin);
        socket.off('chat:unpin', handleUnpin);
        socket.off('chat:user-read', handleUserRead);
      }
      leaveChannelRoom(channelId);
    };
  }, [channelId, circleId, queryClient]);

  // Flatten and deduplicate all messages across pages
  const rawMessages = query.data?.pages.flatMap((page) => page.messages) || [];
  const seenWebKeys = new Set<string>();
  const messages: MessageEntity[] = [];
  for (const m of rawMessages) {
    const k = m.id || m.tempId;
    if (k) {
      if (seenWebKeys.has(k)) continue;
      seenWebKeys.add(k);
    }
    messages.push(m);
  }
  messages.sort(
    (a, b) => new Date(a.sentAt || 0).getTime() - new Date(b.sentAt || 0).getTime(),
  );

  return {
    ...query,
    messages,
  };
}

/**
 * Mutation to send a message in a channel.
 */
export type PendingWebUpload = {
  uploadFn: () => Promise<string>;
  previewUrl?: string;
  appendAsFileFragment?: boolean;
};

export function useSendMessageMutation(channelId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      input: SendMessageInput & { tempId?: string; pendingUpload?: PendingWebUpload },
    ) => {
      if (!channelId) throw new Error('Channel ID is required');
      const { tempId, pendingUpload, ...cleanInput } = input;
      if (pendingUpload && !cleanInput.fileUrl) {
        const uploadedUrl = await pendingUpload.uploadFn();
        cleanInput.fileUrl = pendingUpload.appendAsFileFragment
          ? `${uploadedUrl}#circle-file`
          : uploadedUrl;
      }
      const res = await apiRequest<MessageEntity>(`/channels/${channelId}/messages`, {
        method: 'POST',
        body: JSON.stringify(cleanInput),
      });
      return { message: res.data, tempId };
    },
    onMutate: async (input) => {
      if (!channelId) return;

      const tempId =
        input.tempId || `temp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      const optimisticMessage: MessageEntity & { pendingUpload?: PendingWebUpload } = {
        id: tempId,
        tempId,
        channelId,
        memberId: 'optimistic_me',
        type: (input.type as MessageType) || MessageType.TEXT,
        content: input.content || null,
        fileUrl: input.fileUrl || input.pendingUpload?.previewUrl || null,
        fileName: input.fileName || null,
        fileSize: input.fileSize || null,
        audioDuration: input.audioDuration ?? null,
        replyToId: input.replyToId || null,
        sentAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'SENDING',
        ...(input.pendingUpload ? { pendingUpload: input.pendingUpload } : {}),
      };

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData || oldData.pages.length === 0) {
            return {
              pageParams: [null],
              pages: [{ messages: [optimisticMessage], nextCursor: null, hasMore: false }],
            };
          }
          const alreadyExists = oldData.pages.some((p) =>
            p.messages.some((m) => m.tempId === tempId || m.id === tempId),
          );
          if (alreadyExists) {
            return {
              ...oldData,
              pages: oldData.pages.map((p) => ({
                ...p,
                messages: p.messages.map((m) =>
                  m.tempId === tempId || m.id === tempId ? { ...m, status: 'SENDING' as const } : m,
                ),
              })),
            };
          }
          const updatedPages = [...oldData.pages];
          updatedPages[0] = {
            ...updatedPages[0],
            messages: [...updatedPages[0].messages, optimisticMessage],
          };
          return { ...oldData, pages: updatedPages };
        },
      );

      return { tempId };
    },
    onSuccess: (data, variables, context) => {
      if (!channelId) return;

      const message = data.message;
      const activeTempId = data.tempId || variables?.tempId || context?.tempId;

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;

          // Check if socket already delivered this real message ID
          const alreadyHasRealId =
            Boolean(message?.id) &&
            oldData.pages.some((page) =>
              page.messages.some(
                (m) =>
                  m.id === message.id &&
                  (!activeTempId || (m.id !== activeTempId && m.tempId !== activeTempId)),
              ),
            );

          if (alreadyHasRealId) {
            // Remove the temporary optimistic placeholder if one exists
            if (activeTempId) {
              return {
                ...oldData,
                pages: oldData.pages.map((page) => ({
                  ...page,
                  messages: page.messages.filter(
                    (m) => m.tempId !== activeTempId && m.id !== activeTempId,
                  ),
                })),
              };
            }
            return oldData;
          }

          let replaced = false;
          const updatedPages = oldData.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) => {
              if (
                Boolean(activeTempId) &&
                (m.tempId === activeTempId || m.id === activeTempId)
              ) {
                replaced = true;
                return { ...message, status: 'SENT' as const };
              }
              return m;
            }),
          }));

          const alreadyExists = updatedPages.some((page) =>
            page.messages.some((m) => m.id === message.id),
          );

          if (!replaced && !alreadyExists) {
            updatedPages[0] = {
              ...updatedPages[0],
              messages: [
                ...updatedPages[0].messages,
                { ...message, status: 'SENT' as const },
              ],
            };
          }

          return { ...oldData, pages: updatedPages };
        },
      );
    },
    onError: (_err, _input, context) => {
      const activeTempId = context?.tempId;
      if (!channelId || !activeTempId) return;
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) => {
                if (m.tempId === activeTempId || m.id === activeTempId) {
                  return { ...m, status: 'FAILED' as const };
                }
                return m;
              }),
            })),
          };
        },
      );
    },
  });
}

/**
 * Mutation to react to a message with an emoji.
 */
export function useReactMessageMutation(channelId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      const res = await apiRequest<{
        messageId: string;
        memberId: string;
        emoji: string;
        added: boolean;
        userReactions: string[];
        reactionCounts: Record<string, number>;
      }>(`/messages/${messageId}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji } as ReactMessageInput),
      });
      return res.data;
    },
    onMutate: async ({ messageId, emoji }) => {
      if (!channelId) return {};
      const key = CHAT_KEYS.messages(channelId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<InfiniteData<CursorPaginatedMessages>>(key);

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(key, (oldData) => {
        if (!oldData) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) => {
              if (m.id !== messageId) return m;
              const prevUserReactions = m.userReactions || [];
              const alreadyReacted = prevUserReactions.includes(emoji);
              const nextUserReactions = alreadyReacted
                ? prevUserReactions.filter((e) => e !== emoji)
                : [...prevUserReactions, emoji];
              const nextCounts: Record<string, number> = { ...(m.reactionCounts || {}) };
              const nextCount = (nextCounts[emoji] || 0) + (alreadyReacted ? -1 : 1);
              if (nextCount <= 0) {
                delete nextCounts[emoji];
              } else {
                nextCounts[emoji] = nextCount;
              }
              return {
                ...m,
                userReactions: nextUserReactions,
                reactionCounts: nextCounts,
              };
            }),
          })),
        };
      });

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (!channelId || !context?.previous) return;
      queryClient.setQueryData(CHAT_KEYS.messages(channelId), context.previous);
    },
    onSuccess: (data) => {
      if (!channelId) return;
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) => {
                if (m.id !== data.messageId) return m;
                return {
                  ...m,
                  reactionCounts: data.reactionCounts,
                  userReactions: data.userReactions,
                  reactions: (data as any).reactions || m.reactions,
                };
              }),
            })),
          };
        },
      );
    },
  });
}

/**
 * Mutation to pin or unpin a message.
 */
export function usePinMessageMutation(channelId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ messageId, isPinned }: { messageId: string; isPinned: boolean }) => {
      if (isPinned) {
        const res = await apiRequest(`/messages/${messageId}/pin`, { method: 'DELETE' });
        return { messageId, isPinned: false, data: res.data };
      } else {
        const res = await apiRequest(`/messages/${messageId}/pin`, { method: 'POST' });
        return { messageId, isPinned: true, data: res.data };
      }
    },
    onMutate: async ({ messageId, isPinned }) => {
      if (!channelId) return {};
      const messagesKey = CHAT_KEYS.messages(channelId);
      const pinsKey = CHAT_KEYS.pins(channelId);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: messagesKey }),
        queryClient.cancelQueries({ queryKey: pinsKey }),
      ]);
      const previousMessages = queryClient.getQueryData<InfiniteData<CursorPaginatedMessages>>(messagesKey);
      const previousPins = queryClient.getQueryData<MessageEntity[]>(pinsKey);
      const nextPinned = !isPinned;

      let targetMessage: MessageEntity | undefined;
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(messagesKey, (oldData) => {
        if (!oldData) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) => {
              if (m.id !== messageId) return m;
              targetMessage = { ...m, isPinned: nextPinned };
              return targetMessage;
            }),
          })),
        };
      });

      queryClient.setQueryData<MessageEntity[]>(pinsKey, (prev) => {
        if (!prev) return prev;
        if (!nextPinned) return prev.filter((m) => m.id !== messageId);
        if (targetMessage && !prev.some((m) => m.id === messageId)) {
          return [targetMessage, ...prev];
        }
        return prev;
      });

      return { previousMessages, previousPins };
    },
    onError: (_err, _vars, context) => {
      if (!channelId) return;
      if (context?.previousMessages) {
        queryClient.setQueryData(CHAT_KEYS.messages(channelId), context.previousMessages);
      }
      if (context?.previousPins) {
        queryClient.setQueryData(CHAT_KEYS.pins(channelId), context.previousPins);
      }
    },
    onSuccess: ({ messageId, isPinned }) => {
      if (!channelId) return;
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) =>
                m.id === messageId ? { ...m, isPinned } : m,
              ),
            })),
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.pins(channelId) });
    },
  });
}

/**
 * Hook to fetch all pinned messages in a channel.
 */
export function usePinnedMessagesQuery(channelId: string | null) {
  return useQuery({
    queryKey: CHAT_KEYS.pins(channelId || ''),
    queryFn: async () => {
      if (!channelId) return [];
      const res = await apiRequest<MessageEntity[]>(`/channels/${channelId}/pins`);
      return res.data;
    },
    enabled: Boolean(channelId),
    staleTime: 1000 * 60, // 1 minute
  });
}

/**
 * Hook to manage typing indicators in a channel.
 */
export interface TypingUser {
  userId: string;
  userName: string;
}

export function useChannelTyping(channelId: string | null) {
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const typingTimeoutsRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const myTypingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastTypingSentAtRef = useRef<number>(0);

  useEffect(() => {
    if (!channelId) return;

    const socket = getSocket();
    if (!socket) return;

    const handleUserTyping = (data: {
      channelId: string;
      userId: string;
      userName?: string;
      isTyping: boolean;
    }) => {
      if (data.channelId !== channelId) return;

      const { userId, isTyping, userName } = data;
      const timeouts = typingTimeoutsRef.current;
      const resolvedName = userName || useLanguageStore.getState().t.circle.memberFallback;

      if (isTyping) {
        if (timeouts.has(userId)) {
          clearTimeout(timeouts.get(userId)!);
        }

        setTypingUsers((prev) => {
          const filtered = prev.filter((u) => u.userId !== userId);
          return [...filtered, { userId, userName: resolvedName }];
        });

        const timeout = setTimeout(() => {
          setTypingUsers((prev) => prev.filter((u) => u.userId !== userId));
          timeouts.delete(userId);
        }, 3000);

        timeouts.set(userId, timeout);
      } else {
        if (timeouts.has(userId)) {
          clearTimeout(timeouts.get(userId)!);
          timeouts.delete(userId);
        }
        setTypingUsers((prev) => prev.filter((u) => u.userId !== userId));
      }
    };

    const timeoutsMap = typingTimeoutsRef.current;
    socket.on('chat:user-typing', handleUserTyping);

    return () => {
      socket.off('chat:user-typing', handleUserTyping);
      timeoutsMap.forEach((t) => clearTimeout(t));
      timeoutsMap.clear();
      if (myTypingTimerRef.current) {
        clearTimeout(myTypingTimerRef.current);
        myTypingTimerRef.current = null;
      }
      lastTypingSentAtRef.current = 0;
    };
  }, [channelId]);

  const reportTyping = useCallback(
    (isTyping: boolean, userName?: string) => {
      if (!channelId) return;

      if (myTypingTimerRef.current) {
        clearTimeout(myTypingTimerRef.current);
        myTypingTimerRef.current = null;
      }

      if (isTyping) {
        const now = Date.now();
        if (now - lastTypingSentAtRef.current >= 1500) {
          sendTypingStatus(channelId, true, userName);
          lastTypingSentAtRef.current = now;
        }
        myTypingTimerRef.current = setTimeout(() => {
          sendTypingStatus(channelId, false, userName);
          lastTypingSentAtRef.current = 0;
          myTypingTimerRef.current = null;
        }, 2500);
      } else {
        if (lastTypingSentAtRef.current > 0) {
          sendTypingStatus(channelId, false, userName);
          lastTypingSentAtRef.current = 0;
        }
      }
    },
    [channelId],
  );

  return {
    typingUsers,
    reportTyping,
  };
}

/**
 * Mutation to edit message (CHT-09)
 */
export function useEditMessageMutation(channelId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ messageId, content }: { messageId: string; content: string }) => {
      const res = await apiRequest<MessageEntity>(`/messages/${messageId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content }),
      });
      return res.data;
    },
    onMutate: async ({ messageId, content }) => {
      const key = CHAT_KEYS.messages(channelId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<InfiniteData<CursorPaginatedMessages>>(key);
      const nowIso = new Date().toISOString();

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(key, (oldData) => {
        if (!oldData) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) =>
              m.id === messageId
                ? {
                    ...m,
                    content,
                    previousContent: m.previousContent ?? m.content ?? null,
                    isEdited: true,
                    updatedAt: nowIso,
                  }
                : m,
            ),
          })),
        };
      });

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(CHAT_KEYS.messages(channelId), context.previous);
      }
    },
    onSuccess: (updatedMessage) => {
      if (updatedMessage.isPinned) {
        void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.pins(channelId) });
      }
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        CHAT_KEYS.messages(channelId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) =>
                m.id === updatedMessage.id
                  ? {
                      ...m,
                      ...updatedMessage,
                      previousContent:
                        updatedMessage.previousContent ??
                        (m.content !== updatedMessage.content ? m.content : m.previousContent) ??
                        null,
                    }
                  : m,
              ),
            })),
          };
        },
      );
    },
  });
}

/**
 * Mutation to recall message (CHT-10)
 */
export function useRecallMessageMutation(channelId?: string, circleId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (messageId: string) => {
      const res = await apiRequest<MessageEntity>(`/messages/${messageId}`, {
        method: 'DELETE',
      });
      return res.data;
    },
    onMutate: async (messageId) => {
      if (!channelId) return {};
      const messagesKey = CHAT_KEYS.messages(channelId);
      const pinsKey = CHAT_KEYS.pins(channelId);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: messagesKey }),
        queryClient.cancelQueries({ queryKey: pinsKey }),
      ]);
      const previousMessages = queryClient.getQueryData<InfiniteData<CursorPaginatedMessages>>(messagesKey);
      const previousPins = queryClient.getQueryData<MessageEntity[]>(pinsKey);
      const deletedAt = new Date().toISOString();

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        messagesKey,
        (previous) =>
          previous && {
            ...previous,
            pages: previous.pages.map((page) => ({
              ...page,
              messages: page.messages.map((message) =>
                markMessageRecalled(message, messageId, deletedAt),
              ),
            })),
          },
      );
      queryClient.setQueryData<MessageEntity[]>(pinsKey, (previous) =>
        previous?.filter((message) => message.id !== messageId),
      );

      return { previousMessages, previousPins };
    },
    onError: (_err, _messageId, context) => {
      if (!channelId) return;
      if (context?.previousMessages) {
        queryClient.setQueryData(CHAT_KEYS.messages(channelId), context.previousMessages);
      }
      if (context?.previousPins) {
        queryClient.setQueryData(CHAT_KEYS.pins(channelId), context.previousPins);
      }
    },
    onSuccess: (message, messageId) => {
      const recalledChannelId = message?.channelId || channelId;
      if (recalledChannelId) {
        updateRecallCache(queryClient, recalledChannelId, messageId, circleId, message?.deletedAt ?? undefined);
      } else if (circleId) {
        void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.mediaHub(circleId) });
      }
    },
  });
}

/**
 * Hook to search messages in a channel (CHT-17)
 */
export function useSearchMessagesQuery(channelId: string | null, query: string) {
  const trimmed = query.trim();
  return useQuery<SearchMessagesResult>({
    queryKey: CHAT_KEYS.search(channelId || '', trimmed),
    queryFn: async ({ signal }) => {
      if (!channelId || !trimmed) {
        return { messages: [], total: 0 };
      }
      const res = await apiRequest<SearchMessagesResult>(
        `/channels/${channelId}/messages/search?q=${encodeURIComponent(trimmed)}`,
        { signal },
      );
      return res.data;
    },
    enabled: Boolean(channelId && trimmed.length > 0),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 10,
  });
}

/**
 * Hook to clear channel chat history (FOR_ME or EVERYONE)
 */
export function useClearChatMutation(channelId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dto: ClearChatInput) => {
      const res = await apiRequest<ClearChatResult>(
        `/channels/${channelId}/clear-history`,
        {
          method: 'POST',
          body: JSON.stringify(dto),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.setQueryData(
        CHAT_KEYS.messages(channelId),
        () => ({
          pages: [{ messages: [], nextCursor: null }],
          pageParams: [undefined],
        }),
      );
      void queryClient.invalidateQueries({ queryKey: CHAT_KEYS.messages(channelId) });
    },
  });
}
