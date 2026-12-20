import { isMediaHubAccessError } from '@circle/shared';
import { AppState } from 'react-native';
import { useAuthStore } from '../stores/auth.store';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useMutation, useQuery, useInfiniteQuery, InfiniteData, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { markMessageRecalled, removeRecalledMedia } from '@circle/shared';
import { mobileApiRequest } from '../services/api';
import { uploadMobileMedia } from '../services/storage-upload.service';
import { recallMessageApi } from '../services/chat.service';
import {
  getCalendarEventDetailApi,
  getMediaHubApi,
  getPlanningSheetDetailApi,
} from '../services/circle-tools.service';
import {
  getNotificationsApi,
  getUnreadCountApi,
} from '../services/notifications.service';
import {
  getBootstrapSnapshotSync,
  saveBootstrapSnapshot,
} from '../services/storage';
import {
  enqueueOfflineMutation,
  initOfflineOutboxAutoFlush,
  isNetworkOrOfflineError,
} from '../services/offline-outbox';
import { ensureReactQueryFocusManager } from './use-app-state-focus';
import {
  flattenMomentPages,
  getNextMomentCursor,
  updateMomentReaction,
  type MomentPage,
  CreateCircleInput,
  UpdateCircleInput,
  JoinCircleInput,
  CreateInviteInput,
  ReviewJoinRequestInput,
  AddMembersInput,
  createMomentApi,
  MOMENT_KEYS,
} from '@circle/shared';
import {
  CalendarEventEntity,
  CallSessionDetailEntity,
  CircleDetailResponse,
  CircleEntity,
  CircleInvitePreview,
  CircleMemberEntity,
  CircleJoinRequestEntity,
  GroupPollEntity,
  LiveWheelSession,
  MemberRole,
  NotificationEntity,
  SelectableFriendItem,
  MessageEntity,
  MediaHubChange,
  MediaHubPage,
  MediaHubQuery,
  MomentEntity,
  MessageType,
  CursorPaginatedMessages,
} from '@circle/types';
import { useCircleStore } from '../stores/circle.store';
import { useLanguageStore } from '../stores/language.store';
import {
  getMobileSocket,
  joinMobileChannelRoom,
  leaveMobileChannelRoom,
  sendMobileTypingStatus,
} from '../services/socket';

// J3 + J4: Wire React Query focusManager to React Native AppState and enable offline outbox auto-flush once on boot
ensureReactQueryFocusManager();
initOfflineOutboxAutoFlush();

export const CIRCLE_KEYS = {
  all: ['circles'] as const,
  lists: () => [...CIRCLE_KEYS.all, 'list'] as const,
  homeSummary: () => [...CIRCLE_KEYS.all, 'home-summary'] as const,
  detail: (idOrHandle: string) => [...CIRCLE_KEYS.all, 'detail', idOrHandle] as const,
  friends: () => [...CIRCLE_KEYS.all, 'friends', 'selectable'] as const,
  members: (circleId: string) => [...CIRCLE_KEYS.all, circleId, 'members'] as const,
  invites: (circleId: string) => [...CIRCLE_KEYS.all, circleId, 'invites'] as const,
  mediaHub: (circleId: string) => [...CIRCLE_KEYS.all, circleId, 'media-hub'] as const,
  joinRequests: (circleId: string) => [...CIRCLE_KEYS.all, circleId, 'join-requests'] as const,
};

export const NOTIFICATION_KEYS = {
  all: ['notifications'] as const,
  unreadCount: () => [...NOTIFICATION_KEYS.all, 'unread-count'] as const,
  list: (unreadOnly: boolean) => [...NOTIFICATION_KEYS.all, 'list', unreadOnly ? 'unread' : 'all'] as const,
};

function updateRecallCache(
  queryClient: QueryClient,
  channelId: string,
  messageId: string,
  circleId?: string,
  deletedAt = new Date().toISOString(),
) {
  queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
    ['messages', 'channel', channelId],
    (previous) => previous && ({
      ...previous,
      pages: previous.pages.map((page) => ({
        ...page,
        messages: page.messages.map((message) => markMessageRecalled(message, messageId, deletedAt)),
      })),
    }),
  );
  queryClient.setQueryData<MessageEntity[]>(
    ['messages', 'channel', channelId, 'pins'],
    (previous) => previous?.filter((message) => message.id !== messageId),
  );
  void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', channelId, 'pins'] });
  void queryClient.invalidateQueries({ queryKey: ['chat', 'message-context', channelId] });
  if (circleId) {
    queryClient.setQueriesData<InfiniteData<MediaHubPage>>(
      { queryKey: CIRCLE_KEYS.mediaHub(circleId) },
      (data) => data && ({ ...data, pages: data.pages.map((page) => ({ ...page, ...removeRecalledMedia(page, messageId) })) }),
    );
    void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.mediaHub(circleId) });
  }
}

export function useMediaHubQuery(
  circleId: string,
  query: MediaHubQuery,
  onAlbumChange?: (albumId: string, photoId?: string) => void,
  enabled = true,
) {
  const accountId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const onAlbumChangeRef = useRef(onAlbumChange);
  onAlbumChangeRef.current = onAlbumChange;
  useEffect(() => {
    if (!circleId || !accountId) return;
    let socket: Awaited<ReturnType<typeof getMobileSocket>> = null;
    let active = true;
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.mediaHub(circleId) }); };
    const onChange = (change: MediaHubChange) => {
      if (change.circleId !== circleId) return;
      if ('albumId' in change) {
        onAlbumChangeRef.current?.(change.albumId, change.photoId);
        return;
      }
      queryClient.setQueriesData<InfiniteData<MediaHubPage>>(
        { queryKey: CIRCLE_KEYS.mediaHub(circleId) },
        (data) => data && ({
          ...data, pages: data.pages.map((page) => ({ ...page, ...removeRecalledMedia(page, change.messageId, change.channelId) })),
        }),
      );
      refresh();
    };
    void getMobileSocket().then((connection) => {
      if (!active || !connection) return;
      socket = connection;
      socket.on('circle:media-hub-changed', onChange);
      socket.on('connect', refresh);
    });
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      active = false;
      foreground.remove();
      socket?.off('circle:media-hub-changed', onChange);
      socket?.off('connect', refresh);
    };
  }, [circleId, accountId, queryClient]);

  return useInfiniteQuery({
    queryKey: [...CIRCLE_KEYS.mediaHub(circleId), accountId, query],
    queryFn: ({ pageParam }) => getMediaHubApi(circleId, query, pageParam),
    retry: (count, error) => !isMediaHubAccessError(error) && count < 3,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: enabled && Boolean(circleId && accountId),
  });
}

export function useRecallCircleMessage(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: recallMessageApi,
    onSuccess: (message, messageId) => {
      if (message?.channelId) {
        updateRecallCache(queryClient, message.channelId, messageId, circleId, message.deletedAt ?? undefined);
      } else {
        void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.mediaHub(circleId) });
      }
    },
  });
}

export interface CircleListItem extends CircleEntity {
  role: MemberRole;
  nickname: string | null;
  memberCount: number;
  channels: Array<{ id: string; name: string; type: string; topic: string | null }>;
}

export function useSelectableFriendsQuery() {
  return useQuery({
    queryKey: CIRCLE_KEYS.friends(),
    queryFn: async () => {
      const res = await mobileApiRequest<SelectableFriendItem[]>('/circles/friends/selectable');
      return res.data || [];
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useMyCirclesQuery(options?: { enabled?: boolean }) {
  const snapshot = getBootstrapSnapshotSync();
  const initialCircles = Array.isArray(snapshot?.circles)
    ? (snapshot.circles as CircleListItem[])
    : undefined;

  return useQuery({
    queryKey: CIRCLE_KEYS.lists(),
    queryFn: async () => {
      const res = await mobileApiRequest<CircleListItem[]>('/circles');
      const list = res.data || [];
      void saveBootstrapSnapshot({ circles: list }).catch(() => {});
      return list;
    },
    placeholderData: initialCircles,
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

export interface MobileHomeSummaryData {
  upcomingEvents: Array<
    CalendarEventEntity & {
      circleId: string;
      circleName?: string;
      circleAvatarUrl?: string | null;
    }
  >;
  openPolls: Array<
    GroupPollEntity & {
      circleId: string;
      circleName?: string;
      circleAvatarUrl?: string | null;
    }
  >;
  activeCalls: Array<
    CallSessionDetailEntity & {
      circleId: string;
      circleName?: string;
      circleAvatarUrl?: string | null;
    }
  >;
  activeWheels: Array<
    LiveWheelSession & {
      circleId: string;
      circleName?: string;
      circleAvatarUrl?: string | null;
    }
  >;
  activeLocations: Array<{
    id: string;
    circleId: string;
    circleName?: string;
    circleAvatarUrl?: string | null;
    activeCount: number;
    updatedAt: string;
  }>;
  unreadNotificationCount?: number;
}

const EMPTY_HOME_SUMMARY: MobileHomeSummaryData = {
  upcomingEvents: [],
  openPolls: [],
  activeCalls: [],
  activeWheels: [],
  activeLocations: [],
};

/**
 * J2 — Mobile Home BFF: replaces the 4 x N per-circle fan-out with a single
 * React Query call to GET /circles/home-summary, falling back gracefully to
 * cached/empty data if the endpoint is unavailable.
 */
export function useHomeSummaryQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();

  return useQuery<MobileHomeSummaryData>({
    queryKey: CIRCLE_KEYS.homeSummary(),
    queryFn: async () => {
      try {
        const res = await mobileApiRequest<any>('/circles/home-summary', {
          method: 'GET',
        });
        const payload = res.data ?? {};
        const payloadCircles = Array.isArray(payload.circles) ? payload.circles : [];

        const upcomingEvents = Array.isArray(payload.upcomingEvents)
          ? payload.upcomingEvents
          : Array.isArray(payload.events)
            ? payload.events
            : payloadCircles.flatMap((c: any) =>
                (Array.isArray(c.upcomingEvents) ? c.upcomingEvents : []).map((ev: any) => ({
                  ...ev,
                  circleId: ev.circleId ?? c.circleId,
                  circleName: ev.circleName ?? c.name,
                  circleAvatarUrl: ev.circleAvatarUrl ?? c.avatarUrl,
                })),
              );

        const openPolls = Array.isArray(payload.openPolls)
          ? payload.openPolls
          : Array.isArray(payload.polls)
            ? payload.polls
            : payloadCircles.flatMap((c: any) =>
                (Array.isArray(c.activePolls)
                  ? c.activePolls
                  : Array.isArray(c.openPolls)
                    ? c.openPolls
                    : []
                ).map((poll: any) => ({
                  ...poll,
                  circleId: poll.circleId ?? c.circleId,
                  circleName: poll.circleName ?? c.name,
                  circleAvatarUrl: poll.circleAvatarUrl ?? c.avatarUrl,
                })),
              );

        const activeCalls = Array.isArray(payload.activeCalls)
          ? payload.activeCalls
          : Array.isArray(payload.calls)
            ? payload.calls
            : payloadCircles
                .filter((c: any) => Boolean(c.activeCall))
                .map((c: any) => ({
                  ...c.activeCall,
                  circleId: c.activeCall.circleId ?? c.circleId,
                  circleName: c.activeCall.circleName ?? c.name,
                  circleAvatarUrl: c.activeCall.circleAvatarUrl ?? c.avatarUrl,
                }));

        const activeWheels = Array.isArray(payload.activeWheels)
          ? payload.activeWheels
          : Array.isArray(payload.wheels)
            ? payload.wheels
            : payloadCircles.flatMap((c: any) => {
                const list = Array.isArray(c.activeWheels)
                  ? c.activeWheels
                  : c.activeWheel
                    ? [c.activeWheel]
                    : [];
                return list.map((w: any) => ({
                  ...w,
                  circleId: w.circleId ?? c.circleId,
                  circleName: w.circleName ?? c.name,
                  circleAvatarUrl: w.circleAvatarUrl ?? c.avatarUrl,
                }));
              });

        const activeLocations = Array.isArray(payload.activeLocations)
          ? payload.activeLocations
          : payloadCircles
              .filter((c: any) => Boolean(c.activeLocationShare))
              .map((c: any) => ({
                ...c.activeLocationShare,
                circleId: c.activeLocationShare.circleId ?? c.circleId,
                circleName: c.activeLocationShare.circleName ?? c.name,
                circleAvatarUrl: c.activeLocationShare.circleAvatarUrl ?? c.avatarUrl,
              }));

        const unreadNotificationCount =
          typeof payload.unreadNotificationCount === 'number'
            ? payload.unreadNotificationCount
            : typeof payload.totalUnreadCount === 'number'
              ? payload.totalUnreadCount
              : typeof payload.unreadCount === 'number'
                ? payload.unreadCount
                : undefined;

        if (typeof unreadNotificationCount === 'number') {
          queryClient.setQueryData<number>(
            NOTIFICATION_KEYS.unreadCount(),
            unreadNotificationCount,
          );
        }

        return {
          upcomingEvents,
          openPolls,
          activeCalls,
          activeWheels,
          activeLocations,
          unreadNotificationCount,
        };
      } catch (err) {
        console.warn('[useHomeSummaryQuery] error:', err);
        const cached = queryClient.getQueryData<MobileHomeSummaryData>(
          CIRCLE_KEYS.homeSummary(),
        );
        return cached ?? EMPTY_HOME_SUMMARY;
      }
    },
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}

/**
 * J2 — Deduplicated unread notification count query synced with Socket.IO events.
 */
export function useUnreadNotificationsCountQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const enabled = options?.enabled ?? true;

  useEffect(() => {
    if (!enabled) return;
    let isMounted = true;
    let detach: (() => void) | undefined;

    void getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;

      const handleUnread = (payload: { unreadCount?: number }) => {
        if (isMounted && typeof payload?.unreadCount === 'number') {
          queryClient.setQueryData<number>(
            NOTIFICATION_KEYS.unreadCount(),
            payload.unreadCount,
          );
        }
      };

      const handleReconnect = () => {
        if (isMounted) {
          void queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.unreadCount() });
        }
      };

      socket.on('notification:unread_count', handleUnread);
      socket.on('notification:new', handleUnread);
      socket.on('connect', handleReconnect);

      detach = () => {
        socket.off('notification:unread_count', handleUnread);
        socket.off('notification:new', handleUnread);
        socket.off('connect', handleReconnect);
      };
    });

    return () => {
      isMounted = false;
      detach?.();
    };
  }, [enabled, queryClient]);

  return useQuery<number>({
    queryKey: NOTIFICATION_KEYS.unreadCount(),
    queryFn: async () => {
      const res = await getUnreadCountApi();
      return res.data?.unreadCount ?? 0;
    },
    enabled,
    staleTime: 30_000,
  });
}

export interface NotificationPage {
  items: NotificationEntity[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * J5 — React Query backed infinite notification feed so opening the notification
 * center reuses cached data instead of refetching from scratch on every open.
 */
export function useNotificationsInfiniteQuery(unreadOnly: boolean, enabled: boolean) {
  return useInfiniteQuery<NotificationPage>({
    queryKey: NOTIFICATION_KEYS.list(unreadOnly),
    queryFn: async ({ pageParam }) => {
      const res = await getNotificationsApi(
        (pageParam as string | null) ?? null,
        unreadOnly,
      );
      const items = Array.isArray(res.data) ? res.data : [];
      return {
        items,
        nextCursor: (res as any).nextCursor || null,
        hasMore: Boolean((res as any).hasMore),
      };
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
    enabled,
    staleTime: 60_000,
  });
}

export function useCircleDetailQuery(idOrHandle: string | null) {
  return useQuery({
    queryKey: CIRCLE_KEYS.detail(idOrHandle || ''),
    queryFn: async () => {
      if (!idOrHandle) return null;
      const res = await mobileApiRequest<CircleDetailResponse>(`/circles/${idOrHandle}`);
      return res.data || null;
    },
    enabled: Boolean(idOrHandle),
  });
}

export function useCreateCircleMutation() {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);

  return useMutation({
    mutationFn: async (input: CreateCircleInput) => {
      const res = await mobileApiRequest<CircleEntity>('/circles', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: (newCircle) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.all });
      if (newCircle) {
        setActiveCircle(newCircle);
      }
      setCreateModalVisible(false);
    },
  });
}

export function useUpdateCircleMutation(circleId: string) {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);

  return useMutation({
    mutationFn: async (input: UpdateCircleInput) => {
      const res = await mobileApiRequest<CircleEntity>(`/circles/${circleId}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: (updatedCircle) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      if (updatedCircle) {
        setActiveCircle(updatedCircle);
      }
    },
  });
}

export function useJoinCircleMutation() {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);

  return useMutation({
    mutationFn: async (input: JoinCircleInput) => {
      const res = await mobileApiRequest<CircleEntity & { isPending?: boolean }>('/circles/join', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: (joinedCircle) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.all });
      if (joinedCircle && !joinedCircle.isPending) {
        setActiveCircle(joinedCircle);
        setJoinModalVisible(false);
      }
    },
  });
}

export function useCircleMembersQuery(circleId: string | null) {
  return useQuery({
    queryKey: CIRCLE_KEYS.members(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await mobileApiRequest<CircleMemberEntity[]>(`/circles/${circleId}/members`);
      return res.data || [];
    },
    enabled: Boolean(circleId),
  });
}

export function usePlanningSheetDetailQuery(
  circleId: string | null,
  sheetId: string | null,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!circleId || !sheetId) return;
    let isMounted = true;
    let activeSocket: Awaited<ReturnType<typeof getMobileSocket>> = null;

    const handleSheetUpdated = (payload: { circleId?: string; sheetId?: string }) => {
      if (
        (!payload.circleId || payload.circleId === circleId) &&
        (!payload.sheetId || payload.sheetId === sheetId)
      ) {
        void queryClient.invalidateQueries({
          queryKey: [...CIRCLE_KEYS.all, circleId, 'planning-sheets', sheetId],
        });
      }
    };

    void getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;
      activeSocket = socket;
      socket.on('circle:sheet-cell-updated', handleSheetUpdated);
      socket.on('circle:sheet-structure-updated', handleSheetUpdated);
    });

    return () => {
      isMounted = false;
      activeSocket?.off('circle:sheet-cell-updated', handleSheetUpdated);
      activeSocket?.off('circle:sheet-structure-updated', handleSheetUpdated);
    };
  }, [circleId, sheetId, queryClient]);

  return useQuery({
    queryKey: [...CIRCLE_KEYS.all, circleId || '', 'planning-sheets', sheetId || ''] as const,
    queryFn: async () => {
      if (!circleId || !sheetId) return null;
      return getPlanningSheetDetailApi(circleId, sheetId);
    },
    enabled: Boolean(circleId && sheetId),
  });
}

export function useCalendarEventDetailQuery(
  circleId: string | null,
  eventId: string | null,
  enabled = true,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!circleId || !eventId || !enabled) return;
    let isMounted = true;
    let activeSocket: Awaited<ReturnType<typeof getMobileSocket>> = null;

    const handleRsvpUpdated = (payload: { circleId?: string; eventId?: string }) => {
      if (
        (!payload.circleId || payload.circleId === circleId) &&
        (!payload.eventId || payload.eventId === eventId)
      ) {
        void queryClient.invalidateQueries({
          queryKey: [...CIRCLE_KEYS.all, circleId, 'calendar-events', eventId],
        });
      }
    };

    void getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;
      activeSocket = socket;
      socket.on('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
    });

    return () => {
      isMounted = false;
      activeSocket?.off('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
    };
  }, [circleId, eventId, enabled, queryClient]);

  return useQuery({
    queryKey: [...CIRCLE_KEYS.all, circleId || '', 'calendar-events', eventId || ''] as const,
    queryFn: async () => {
      if (!circleId || !eventId) return null;
      return getCalendarEventDetailApi(circleId, eventId);
    },
    enabled: Boolean(circleId && eventId && enabled),
  });
}

export function useCircleInvitePreviewQuery(code: string | null, viewerKey: string = 'anon') {
  return useQuery({
    queryKey: [...CIRCLE_KEYS.all, 'invite-preview', code || '', viewerKey] as const,
    queryFn: async () => {
      if (!code) return null;
      const res = await mobileApiRequest<CircleInvitePreview>(
        `/circles/invite-preview/${encodeURIComponent(code)}`,
      );
      return res.data;
    },
    enabled: Boolean(code),
    retry: false,
  });
}

export function useCircleJoinRequestsQuery(circleId: string | null, isOwner = false) {
  return useQuery({
    queryKey: CIRCLE_KEYS.joinRequests(circleId || ''),
    queryFn: async () => {
      if (!circleId || !isOwner) return [];
      const res = await mobileApiRequest<CircleJoinRequestEntity[]>(
        `/circles/${circleId}/join-requests`,
      );
      return res.data || [];
    },
    enabled: Boolean(circleId) && isOwner,
  });
}

export function useAddMembersMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: AddMembersInput) => {
      const res = await mobileApiRequest<string[]>(`/circles/${circleId}/members`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
    },
  });
}

export function useRemoveMemberMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memberId: string) => {
      const res = await mobileApiRequest<{ success: boolean }>(
        `/circles/${circleId}/members/${memberId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
    },
  });
}

export function useUpdateNicknameMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      memberId,
      nickname,
    }: {
      memberId: string;
      nickname: string | null;
    }) => {
      const res = await mobileApiRequest<CircleMemberEntity>(
        `/circles/${circleId}/members/${memberId}/nickname`,
        {
          method: 'PATCH',
          body: JSON.stringify({ nickname }),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
    },
  });
}

export function useReviewJoinRequestMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      requestId,
      input,
    }: {
      requestId: string;
      input: ReviewJoinRequestInput;
    }) => {
      const res = await mobileApiRequest<CircleJoinRequestEntity>(
        `/circles/${circleId}/join-requests/${requestId}`,
        {
          method: 'PATCH',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.joinRequests(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
    },
  });
}

export function useTransferOwnershipMutation(circleId: string) {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);

  return useMutation({
    mutationFn: async (newOwnerMemberId: string) => {
      const res = await mobileApiRequest<CircleEntity>(
        `/circles/${circleId}/transfer-ownership`,
        {
          method: 'POST',
          body: JSON.stringify({ newOwnerMemberId }),
        },
      );
      return res.data;
    },
    onSuccess: (updatedCircle) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      if (updatedCircle) {
        setActiveCircle(updatedCircle);
      }
    },
  });
}

export function useLeaveCircleMutation(circleId: string) {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setManageModalVisible = useCircleStore((s) => s.setManageModalVisible);

  return useMutation({
    mutationFn: async () => {
      const res = await mobileApiRequest<{ success: boolean }>(`/circles/${circleId}/leave`, {
        method: 'POST',
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.all });
      setActiveCircle(null);
      setManageModalVisible(false);
    },
  });
}

export function useDeleteCircleMutation(circleId: string | null) {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setManageModalVisible = useCircleStore((s) => s.setManageModalVisible);

  return useMutation({
    mutationFn: async () => {
      if (!circleId) throw new Error('No circle ID');
      const res = await mobileApiRequest<{ success: boolean; message?: string }>(`/circles/${circleId}`, {
        method: 'DELETE',
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ['circles'] });
      setActiveCircle(null);
      setManageModalVisible(false);
    },
  });
}

const momentApi = createMomentApi<MomentEntity>(mobileApiRequest);

export function useCircleMomentsQuery(circleId: string | null, poll = false) {
  const queryClient = useQueryClient();

  // J3: Rely on Socket.IO moment events instead of aggressive 3s polling
  useEffect(() => {
    if (!circleId) return;
    let isMounted = true;
    let detach: (() => void) | undefined;

    const handleMomentChange = (payload?: { circleId?: string }) => {
      if (!isMounted) return;
      if (payload?.circleId && payload.circleId !== circleId) return;
      void queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.circle(circleId) });
    };

    void getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;
      const events = [
        'circle:moment-created',
        'circle:moment-updated',
        'circle:moment-deleted',
        'moment:new',
      ];
      events.forEach((ev) => socket.on(ev, handleMomentChange));
      detach = () => {
        events.forEach((ev) => socket.off(ev, handleMomentChange));
      };
    });

    return () => {
      isMounted = false;
      detach?.();
    };
  }, [circleId, queryClient]);

  return useInfiniteQuery({
    initialPageParam: undefined as string | undefined,
    select: flattenMomentPages<MomentEntity>,
    getNextPageParam: getNextMomentCursor,
    queryKey: MOMENT_KEYS.circle(circleId),
    queryFn: ({ pageParam }) => circleId ? momentApi.circle(circleId, pageParam) : Promise.resolve({ items: [] }),
    enabled: Boolean(circleId),
    // J3: Gentle 30s fallback only when explicitly enabled on a focused screen; pauses automatically when backgrounded via focusManager
    refetchInterval: poll ? 30_000 : false,
    refetchIntervalInBackground: false,
    staleTime: 20_000,
  });
}

export function useMyMomentsQuery(userId?: string, circleId?: string) {
  return useInfiniteQuery({
    initialPageParam: undefined as string | undefined,
    select: flattenMomentPages<MomentEntity>,
    getNextPageParam: getNextMomentCursor,
    queryKey: MOMENT_KEYS.me(userId, circleId),
    enabled: Boolean(userId),
    refetchOnMount: 'always',
    queryFn: ({ pageParam }) => momentApi.mine(pageParam, circleId),
    refetchInterval: (query) => query.state.data?.pages.some((page) =>
      page.items.some((moment) => moment.processingStatus === 'PROCESSING'),
    ) ? 3000 : false,
    staleTime: 30000,
  });
}

function deduplicateMessages(list: MessageEntity[]): MessageEntity[] {
  const seen = new Set<string>();
  const result: MessageEntity[] = [];
  for (const m of list) {
    const key = m.id || m.tempId;
    if (key) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    result.push(m);
  }
  return result;
}

export function useChannelMessagesQuery(channelId: string | null, circleId?: string) {
  const queryClient = useQueryClient();

  const query = useInfiniteQuery<CursorPaginatedMessages>({
    queryKey: ['messages', 'channel', channelId],
    queryFn: async ({ pageParam }) => {
      if (!channelId) return { messages: [], nextCursor: null, hasMore: false };
      const cursorParam = pageParam ? `&cursor=${encodeURIComponent(pageParam as string)}` : '';
      const res = await mobileApiRequest<CursorPaginatedMessages>(
        `/channels/${channelId}/messages?limit=50${cursorParam}`,
      );
      const data = res.data;
      const list = data?.messages || (data as any)?.items || (Array.isArray(data) ? data : []);
      return {
        messages: deduplicateMessages(list),
        nextCursor: data?.nextCursor || null,
        hasMore: Boolean(data?.hasMore),
      };
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => (lastPage?.hasMore ? lastPage.nextCursor : undefined),
    enabled: Boolean(channelId),
    staleTime: 1000 * 30,
  });

  useEffect(() => {
    if (!channelId) return;
    let isCancelled = false;
    let activeSocket: any = null;

    void joinMobileChannelRoom(channelId);

    const handleNewMessage = (newMsg: MessageEntity) => {
      if (newMsg.channelId !== channelId) return;

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        ['messages', 'channel', channelId],
        (oldData) => {
          if (!oldData || oldData.pages.length === 0) {
            return {
              pageParams: [null],
              pages: [{ messages: [{ ...newMsg, status: 'SENT' as const }], nextCursor: null, hasMore: false }],
            };
          }

          const incomingTempId = newMsg.tempId;
          let replaced = false;
          const updatedPages = oldData.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) => {
              if (
                (Boolean(incomingTempId) && (m.tempId === incomingTempId || m.id === incomingTempId)) ||
                (m.status === 'SENDING' &&
                  ((m.content && m.content === newMsg.content) || (m.fileUrl && m.fileUrl === newMsg.fileUrl)) &&
                  Math.abs(new Date(m.sentAt).getTime() - new Date(newMsg.sentAt).getTime()) < 20000)
              ) {
                replaced = true;
                return { ...newMsg, status: 'SENT' as const };
              }
              return m;
            }),
          }));

          if (replaced) {
            return { ...oldData, pages: updatedPages };
          }

          // Check if message already exists
          const exists = updatedPages.some((page) =>
            page.messages.some((m) => m.id === newMsg.id && !m.tempId),
          );
          if (exists) return oldData;

          // Append to latest page (pages[0])
          const firstPage = updatedPages[0];
          updatedPages[0] = {
            ...firstPage,
            messages: deduplicateMessages([...firstPage.messages, { ...newMsg, status: 'SENT' as const }]),
          };

          return { ...oldData, pages: updatedPages };
        },
      );
    };

    const handleReaction = (payload: {
      messageId: string;
      memberId: string;
      emoji: string;
      reactionCounts: Record<string, number>;
      userReactions: string[];
      reactions?: any[];
    }) => {
      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        ['messages', 'channel', channelId],
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) =>
                m.id === payload.messageId
                  ? {
                      ...m,
                      reactionCounts: payload.reactionCounts,
                      userReactions: payload.userReactions,
                      reactions: payload.reactions || m.reactions,
                    }
                  : m,
              ),
            })),
          };
        },
      );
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
        ['messages', 'channel', channelId],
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

    const handlePin = () => {
      void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', channelId] });
      void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', channelId, 'pins'] });
    };

    const handleUnpin = () => {
      void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', channelId] });
      void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', channelId, 'pins'] });
    };

    const handleThemeUpdated = (payload: { circleId: string; themeColor: string }) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(payload.circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      const currentCircle = useCircleStore.getState().activeCircle;
      if (currentCircle && currentCircle.id === payload.circleId) {
        useCircleStore.getState().setActiveCircle({
          ...currentCircle,
          themeColor: payload.themeColor as any,
        });
      }
    };

    const handleMessageUpdated = (updatedMsg: MessageEntity) => {
      if (updatedMsg.channelId !== channelId) return;
      if (updatedMsg.isPinned) {
        void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', channelId, 'pins'] });
      }

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        ['messages', 'channel', channelId],
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) =>
                m.id === updatedMsg.id
                  ? {
                      ...m,
                      ...updatedMsg,
                      previousContent:
                        updatedMsg.previousContent ??
                        (m.content !== updatedMsg.content ? m.content : m.previousContent) ??
                        m.previousContent ??
                        null,
                    }
                  : m,
              ),
            })),
          };
        },
      );
    };

    const handleMessageRecalled = (payload: {
      channelId: string;
      messageId: string;
      message?: MessageEntity;
    }) => {
      if (payload.channelId !== channelId) return;
      updateRecallCache(queryClient, channelId, payload.messageId, circleId, payload.message?.deletedAt ?? undefined);
    };

    void getMobileSocket().then((socket) => {
      if (!socket || isCancelled) return;
      activeSocket = socket;
      socket.on('chat:message', handleNewMessage);
      socket.on('chat:message-updated', handleMessageUpdated);
      socket.on('chat:message-recalled', handleMessageRecalled);
      socket.on('chat:reaction', handleReaction);
      socket.on('chat:user-read', handleUserRead);
      socket.on('chat:pin', handlePin);
      socket.on('chat:unpin', handleUnpin);
      socket.on('circle:theme_updated', handleThemeUpdated);
    });

    return () => {
      isCancelled = true;
      if (activeSocket) {
        activeSocket.off('chat:message', handleNewMessage);
        activeSocket.off('chat:message-updated', handleMessageUpdated);
        activeSocket.off('chat:message-recalled', handleMessageRecalled);
        activeSocket.off('chat:reaction', handleReaction);
        activeSocket.off('chat:user-read', handleUserRead);
        activeSocket.off('chat:pin', handlePin);
        activeSocket.off('chat:unpin', handleUnpin);
        activeSocket.off('circle:theme_updated', handleThemeUpdated);
      }
      void leaveMobileChannelRoom(channelId);
    };
  }, [channelId, circleId, queryClient]);

  // Flatten and deduplicate all messages across pages, sorted chronologically (oldest to newest)
  const rawList = query.data?.pages.flatMap((page) => page.messages) || [];
  const deduplicated = deduplicateMessages(rawList);
  deduplicated.sort(
    (a, b) => new Date(a.sentAt || 0).getTime() - new Date(b.sentAt || 0).getTime(),
  );

  return {
    ...query,
    messages: deduplicated,
  };
}

export type PendingMobileUpload = {
  folder: 'attachments' | 'moments' | 'avatars';
  circleId: string;
  uri: string;
  fileName: string;
  contentType: string;
  fileSize?: number;
};

export type SendMobileMessageInput =
  | string
  | {
      content?: string;
      type?: MessageType;
      fileUrl?: string;
      fileName?: string;
      fileSize?: number;
      audioDuration?: number;
      replyToId?: string;
      tempId?: string;
      pendingUpload?: PendingMobileUpload;
    };

export function useSendMessageMutation(channelId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SendMobileMessageInput) => {
      if (!channelId) throw new Error('No channel ID');
      const payload = typeof input === 'string' ? { content: input.trim() } : input;
      const { tempId, pendingUpload, ...cleanPayload } = payload as any;
      if (pendingUpload && !cleanPayload.fileUrl) {
        const uploaded = await uploadMobileMedia({
          folder: pendingUpload.folder,
          circleId: pendingUpload.circleId,
          uri: pendingUpload.uri,
          fileName: pendingUpload.fileName,
          contentType: pendingUpload.contentType,
        });
        cleanPayload.fileUrl = uploaded.publicUrl;
      }
      const res = await mobileApiRequest<any>(`/channels/${channelId}/messages`, {
        method: 'POST',
        body: JSON.stringify(cleanPayload),
      });
      return { message: res.data, tempId };
    },
    onMutate: async (input) => {
      if (!channelId) return;

      const tempId =
        typeof input === 'object' && input.tempId
          ? input.tempId
          : `temp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      const optimisticMsg: MessageEntity & { pendingUpload?: PendingMobileUpload } = {
        id: tempId,
        tempId,
        channelId,
        memberId: 'optimistic_me',
        type: typeof input === 'object' && input.type ? input.type : MessageType.TEXT,
        content: typeof input === 'string' ? input.trim() : input.content?.trim() || null,
        fileUrl:
          typeof input === 'object'
            ? (input.fileUrl ?? input.pendingUpload?.uri ?? null)
            : null,
        fileName: typeof input === 'object' ? (input.fileName ?? input.pendingUpload?.fileName ?? null) : null,
        fileSize: typeof input === 'object' ? (input.fileSize ?? input.pendingUpload?.fileSize ?? null) : null,
        audioDuration: typeof input === 'object' ? (input.audioDuration ?? null) : null,
        replyToId: typeof input === 'object' ? input.replyToId : null,
        sentAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'SENDING',
        ...(typeof input === 'object' && input.pendingUpload ? { pendingUpload: input.pendingUpload } : {}),
      };

      queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
        ['messages', 'channel', channelId],
        (oldData) => {
          if (!oldData || oldData.pages.length === 0) {
            return {
              pageParams: [null],
              pages: [{ messages: [optimisticMsg], nextCursor: null, hasMore: false }],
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
            messages: deduplicateMessages([...updatedPages[0].messages, optimisticMsg]),
          };
          return { ...oldData, pages: updatedPages };
        },
      );

      return { tempId };
    },
    onSuccess: (data: any, variables: any, context: any) => {
      if (channelId) {
        const message = data?.message || data;
        const activeTempId =
          data?.tempId ||
          (typeof variables === 'object' ? variables?.tempId : undefined) ||
          context?.tempId;

        queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
          ['messages', 'channel', channelId],
          (oldData) => {
            if (!oldData) return oldData;

            // If socket already added this exact message ID, remove the temp placeholder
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

            let matched = false;
            const updatedPages = oldData.pages.map((page) => ({
              ...page,
              messages: page.messages.map((m) => {
                if (
                  Boolean(activeTempId) &&
                  (m.tempId === activeTempId || m.id === activeTempId)
                ) {
                  matched = true;
                  return { ...message, status: 'SENT' as const };
                }
                return m;
              }),
            }));

            if (!matched) {
              updatedPages[0] = {
                ...updatedPages[0],
                messages: deduplicateMessages([
                  ...updatedPages[0].messages,
                  { ...message, status: 'SENT' as const },
                ]),
              };
            }

            return { ...oldData, pages: updatedPages };
          },
        );
      }
    },
    onError: (err, input, context: any) => {
      const activeTempId = context?.tempId;
      if (channelId && isNetworkOrOfflineError(err)) {
        const rawPayload = typeof input === 'string' ? { content: input.trim() } : input;
        const { tempId: _ignored, pendingUpload, ...cleanPayload } = (rawPayload ?? {}) as Record<string, unknown>;
        if (!pendingUpload) {
          void enqueueOfflineMutation({
            kind: 'chat_message',
            channelId,
            payload: cleanPayload,
          }).catch(() => {});
        }
      }
      if (channelId && activeTempId) {
        queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
          ['messages', 'channel', channelId],
          (oldData) => {
            if (!oldData) return oldData;
            return {
              ...oldData,
              pages: oldData.pages.map((page) => ({
                ...page,
                messages: page.messages.map((m) =>
                  m.tempId === activeTempId || m.id === activeTempId
                    ? { ...m, status: 'FAILED' as const }
                    : m,
                ),
              })),
            };
          },
        );
      }
    },
  });
}

export function useReactMessageMutation(channelId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      const res = await mobileApiRequest<any>(`/messages/${messageId}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      return res.data;
    },
    onSuccess: (resData, variables) => {
      if (channelId && resData) {
        queryClient.setQueryData(['messages', 'channel', channelId], (old: any) => {
          if (!old) return old;
          const list = old.messages || old.items || [];
          const updated = list.map((m: any) => {
            if (m.id !== variables.messageId) return m;
            return {
              ...m,
              reactionCounts: resData.reactionCounts,
              userReactions: resData.userReactions,
              reactions: (resData as any).reactions || m.reactions,
            };
          });
          return { ...old, messages: updated };
        });
        void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', channelId] });
      }
    },
  });
}

export function usePinnedMessagesQuery(channelId: string | null) {
  return useQuery({
    queryKey: ['messages', 'channel', channelId, 'pins'],
    queryFn: async () => {
      if (!channelId) return [];
      const res = await mobileApiRequest<MessageEntity[]>(`/channels/${channelId}/pins`);
      return res.data;
    },
    enabled: !!channelId,
  });
}

export function usePinMessageMutation(channelId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ messageId, isPinned }: { messageId: string; isPinned: boolean }) => {
      // isPinned is the CURRENT pin state of the message
      const method = isPinned ? 'DELETE' : 'POST';
      const res = await mobileApiRequest<any>(`/messages/${messageId}/pin`, {
        method,
      });
      return { messageId, isPinned: !isPinned, data: res.data };
    },
    onSuccess: ({ messageId, isPinned }) => {
      if (channelId) {
        void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', channelId, 'pins'] });
        queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
          ['messages', 'channel', channelId],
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
      }
    },
  });
}

export function useReactMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.react,
    onSuccess: ({ reacted, emoji }, { momentId }) => {
      queryClient.setQueriesData<InfiniteData<MomentPage<MomentEntity>>>({ queryKey: MOMENT_KEYS.all }, (data) =>
        updateMomentReaction(data, momentId, reacted ? emoji : null),
      );
    },
  });
}


export function useRetryMomentProcessingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: momentApi.retryProcessing,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all }),
  });
}

export function useCreateMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.create,
    onSuccess: (moment, input) => {
      if (moment.processingStatus && moment.processingStatus !== 'READY') {
        void queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
        return;
      }
      for (const circleId of input.circleIds) {
        queryClient.setQueryData<InfiniteData<MomentPage<MomentEntity>>>(MOMENT_KEYS.circle(circleId), (data) => {
          if (!data?.pages.length || data.pages.some((page) => page.items.some(({ id }) => id === moment.id))) return data;
          const [firstPage, ...laterPages] = data.pages;
          return { ...data, pages: [{ ...firstPage, items: [moment, ...firstPage.items] }, ...laterPages] };
        });
      }
      void queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    },
  });
}


export function useDeleteMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.remove,
    onSuccess: (_, momentId) => {
      queryClient.setQueriesData<InfiniteData<MomentPage<MomentEntity>>>({ queryKey: MOMENT_KEYS.all }, (data) =>
        data && { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.filter(({ id }) => id !== momentId) })) },
      );
      void queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    },
  });
}


/**
 * Hook to manage real-time typing indicators in mobile channel chat.
 */
export function useMobileChannelTyping(channelId: string | null) {
  const [typingUsers, setTypingUsers] = useState<Array<{ userId: string; userName: string }>>([]);
  const typingTimeoutsRef = useRef<Map<string, any>>(new Map());
  const myTypingTimerRef = useRef<any>(null);

  useEffect(() => {
    if (!channelId) return;
    let unsubscribed = false;
    let attachedSocket: Awaited<ReturnType<typeof getMobileSocket>> = null;
    let attachedHandler: ((data: any) => void) | null = null;

    void getMobileSocket().then((socket) => {
      if (!socket || unsubscribed) return;

      const handleUserTyping = (data: {
        channelId: string;
        userId: string;
        userName?: string;
        isTyping: boolean;
      }) => {
        if (data.channelId !== channelId) return;

        const { userId, isTyping, userName } = data;
        const resolvedName =
          userName || useLanguageStore.getState().t.chat.defaultMemberName;
        const timeouts = typingTimeoutsRef.current;

        if (isTyping) {
          if (timeouts.has(userId)) {
            clearTimeout(timeouts.get(userId));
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
            clearTimeout(timeouts.get(userId));
            timeouts.delete(userId);
          }
          setTypingUsers((prev) => prev.filter((u) => u.userId !== userId));
        }
      };

      attachedSocket = socket;
      attachedHandler = handleUserTyping;
      socket.on('chat:user-typing', handleUserTyping);
    });

    return () => {
      unsubscribed = true;
      if (attachedSocket && attachedHandler) {
        attachedSocket.off('chat:user-typing', attachedHandler);
      }
      typingTimeoutsRef.current.forEach((t) => clearTimeout(t));
      typingTimeoutsRef.current.clear();
    };
  }, [channelId]);

  const reportTyping = useCallback(
    (isTyping: boolean, userName?: string) => {
      if (!channelId) return;
      void sendMobileTypingStatus(channelId, isTyping, userName);

      if (myTypingTimerRef.current) {
        clearTimeout(myTypingTimerRef.current);
      }

      if (isTyping) {
        myTypingTimerRef.current = setTimeout(() => {
          void sendMobileTypingStatus(channelId, false, userName);
          myTypingTimerRef.current = null;
        }, 2500);
      }
    },
    [channelId],
  );

  return { typingUsers, reportTyping };
}

export function useReplyMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.reply,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });
}

export function useCreateReportMutation(circleId: string | null) {
  return useMutation({
    mutationFn: async (payload: {
      targetType?: 'CIRCLE' | 'USER';
      targetUserId?: string | null;
      reason: string;
      details?: string | null;
    }) => {
      if (!circleId) throw new Error('No circle ID');
      const res = await mobileApiRequest<{ success: boolean; message?: string; data?: { id: string } }>(
        `/circles/${circleId}/reports`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      return res.data;
    },
  });
}

export function useCircleMembershipRealtime(options?: {
  isInCircleScreen?: () => boolean;
  onEject?: () => void;
}) {
  const queryClient = useQueryClient();
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    let active = true;
    let attachedSocket: any = null;
    let unsubscribeConn: (() => void) | null = null;

    const handleMembersUpdated = (payload: { circleId?: string; reason?: string }) => {
      if (!payload?.circleId) {
        void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.all });
        return;
      }
      if (
        payload.reason === 'JOIN_REQUEST_CREATED' ||
        payload.reason === 'JOIN_REQUEST_REJECTED'
      ) {
        void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.joinRequests(payload.circleId) });
        return;
      }
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(payload.circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(payload.circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      if (payload.reason === 'JOIN_REQUEST_APPROVED') {
        void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.joinRequests(payload.circleId) });
      }
    };

    const handleMembershipRevoked = (payload: {
      circleId?: string;
      reason?: 'REMOVED' | 'LEFT';
      circleName?: string;
    }) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.all });
      const store = useCircleStore.getState();
      if (!payload?.circleId) return;

      const isActiveCircle = store.activeCircle?.id === payload.circleId;
      const inCircleScreen = optionsRef.current?.isInCircleScreen
        ? optionsRef.current.isInCircleScreen()
        : true;
      const isOperatingInCircle = isActiveCircle && inCircleScreen;
      const circleName =
        payload.circleName || (isActiveCircle ? store.activeCircle?.name : undefined);

      // Push out immediately if currently in the revoked Circle
      if (isActiveCircle) {
        store.setManageModalVisible(false);
        store.setActiveCircle(null);
        if (inCircleScreen) {
          optionsRef.current?.onEject?.();
        }
      }

      // Only show kicked modal when the user was actively operating inside that Circle
      if (payload.reason !== 'LEFT' && isOperatingInCircle) {
        store.setRevokedCircleNotice({ circleId: payload.circleId, circleName });
      }
    };

    const handleMembershipGranted = () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.all });
    };

    const detach = () => {
      if (attachedSocket) {
        attachedSocket.off('circle:members-updated', handleMembersUpdated);
        attachedSocket.off('circle:membership-revoked', handleMembershipRevoked);
        attachedSocket.off('circle:membership-granted', handleMembershipGranted);
        attachedSocket = null;
      }
    };

    const attach = async () => {
      try {
        const { getMobileSocket } = await import('../services/socket');
        const socket = await getMobileSocket();
        if (!active || !socket || socket === attachedSocket) return;
        detach();
        attachedSocket = socket;
        socket.on('circle:members-updated', handleMembersUpdated);
        socket.on('circle:membership-revoked', handleMembershipRevoked);
        socket.on('circle:membership-granted', handleMembershipGranted);
      } catch {
        // ignore
      }
    };

    void attach();
    import('../services/socket')
      .then(({ subscribeSocketConnection }) => {
        if (!active) return;
        unsubscribeConn = subscribeSocketConnection((connected) => {
          if (connected) {
            void attach();
          }
        });
      })
      .catch(() => {});

    return () => {
      active = false;
      unsubscribeConn?.();
      detach();
    };
  }, [queryClient]);
}


