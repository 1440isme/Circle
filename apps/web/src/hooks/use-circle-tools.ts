import { isMediaHubAccessError } from '@circle/shared';
import { useAuth } from '../context/AuthContext';
import { useEffect } from 'react';
import { getSocket } from '../lib/socket';
import {
  removeRecalledMedia,
  mediaHubSearchParams,
  updateWordsUnsaidPages,
  toggleWordsUnsaidReactionInPages,
} from '@circle/shared';
import { useMutation, useInfiniteQuery, useQuery, useQueryClient, keepPreviousData, type InfiniteData } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import {
  SharedAlbumEntity,
  PhotoEntity,
  CreateSharedAlbumInput,
  UpdateSharedAlbumInput,
  AddPhotosInput,
  DecisionWheelEntity,
  CreateWheelInput,
  UpdateWheelInput,
  LiveWheelSession,
  LiveSpinWheelInput,
  UpdateLiveWheelSettingsInput,
  WheelFolderEntity,
  CreateWheelFolderInput,
  UpdateWheelFolderInput,
  SpinWheelResult,
  AnonymousPostEntity,
  AnonymousPostReactionResult,
  AnonymousPostPage,
  CreateAnonymousPostInput,
  CalendarEventEntity,
  CreateCalendarEventInput,
  UpdateCalendarEventInput,
  CalendarEventRsvpEntity,
  EventRsvpStatus,
  PlanningSheetEntity,
  CreatePlanningSheetInput,
  UpdatePlanningSheetInput,
  AddSheetColumnInput,
  UpdateSheetColumnInput,
  ReorderSheetColumnsInput,
  AddSheetRowInput,
  UpdateSheetCellInput,
  LiveLocationEntity,
  StartLiveLocationInput,
  UpdateLiveLocationInput,
  CircleMeetingPointEntity,
  SetMeetingPointInput,
  GroupPollEntity,
  CreatePollInput,
  UpdatePollInput,
  VotePollInput,
  AddPollOptionInput,
  MediaHubChange,
  MediaHubPage,
  MediaHubQuery,
} from '@circle/types';

export const TOOLS_KEYS = {
  all: ['circle-tools'] as const,
  mediaHub: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'media-hub'] as const,
  albums: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'albums'] as const,
  albumDetail: (circleId: string, albumId: string) =>
    [...TOOLS_KEYS.all, circleId, 'albums', albumId] as const,
  wheels: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'wheels'] as const,
  wheelFolders: (circleId: string) =>
    [...TOOLS_KEYS.all, circleId, 'wheels', 'folders'] as const,
  anonymous: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'anonymous-posts'] as const,
  calendarAll: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'calendar'] as const,
  calendar: (circleId: string, month?: number, year?: number) =>
    [...TOOLS_KEYS.all, circleId, 'calendar', month, year] as const,
  upcomingCalendar: (circleId: string) =>
    [...TOOLS_KEYS.all, circleId, 'calendar', 'upcoming'] as const,
  calendarEventDetail: (circleId: string, eventId: string) =>
    [...TOOLS_KEYS.all, circleId, 'calendar', eventId] as const,
  planningSheets: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'planning-sheets'] as const,
  planningSheetDetail: (circleId: string, sheetId: string) =>
    [...TOOLS_KEYS.all, circleId, 'planning-sheets', sheetId] as const,
  liveLocations: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'live-locations'] as const,
  meetingPoint: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'meeting-point'] as const,
  polls: (circleId: string) => [...TOOLS_KEYS.all, circleId, 'polls'] as const,
  pollDetail: (circleId: string, pollId: string) =>
    [...TOOLS_KEYS.all, circleId, 'polls', pollId] as const,
};

// =============================================================================
// 1. SHARED ALBUMS HOOKS (UC14)
// =============================================================================

export function useMediaHubQuery(circleId: string, query: MediaHubQuery, enabled = true) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!circleId || !user?.id) return;
    const socket = getSocket();
    if (!socket) return;
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.mediaHub(circleId) }); };
    const onChange = (change: MediaHubChange) => {
      if (change.circleId !== circleId) return;
      if ('albumId' in change) {
        queryClient.setQueryData<SharedAlbumEntity>(
          TOOLS_KEYS.albumDetail(circleId, change.albumId),
          (album) => album && ({
            ...album,
            photos: change.photoId ? album.photos?.filter((photo) => photo.id !== change.photoId) : [],
          }),
        );
        void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.albums(circleId) });
        return;
      }
      queryClient.setQueriesData<InfiniteData<MediaHubPage>>(
        { queryKey: TOOLS_KEYS.mediaHub(circleId) },
        (data) => data && ({
          ...data, pages: data.pages.map((page) => ({ ...page, ...removeRecalledMedia(page, change.messageId, change.channelId) })),
        }),
      );
      refresh();
    };
    socket.on('circle:media-hub-changed', onChange);
    socket.on('connect', refresh);
    return () => {
      socket.off('circle:media-hub-changed', onChange);
      socket.off('connect', refresh);
    };
  }, [circleId, user?.id, queryClient]);

  return useInfiniteQuery({
    queryKey: [...TOOLS_KEYS.mediaHub(circleId), user?.id, query],
    queryFn: async ({ pageParam }) => {
      const params = mediaHubSearchParams({ ...query, cursor: pageParam });
      const res = await apiRequest<MediaHubPage>(`/circles/${circleId}/media-hub?${params}`);
      return res.data;
    },
    retry: (count, error) => !isMediaHubAccessError(error) && count < 3,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: enabled && Boolean(circleId && user?.id),
  });
}

export function useAlbumsQuery(circleId: string | null) {
  return useQuery({
    queryKey: TOOLS_KEYS.albums(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<SharedAlbumEntity[]>(`/circles/${circleId}/albums`);
      return res.data;
    },
    enabled: !!circleId,
  });
}

export function useAlbumDetailQuery(circleId: string | null, albumId: string | null) {
  return useQuery({
    queryKey: TOOLS_KEYS.albumDetail(circleId || '', albumId || ''),
    queryFn: async () => {
      if (!circleId || !albumId) return null;
      const res = await apiRequest<SharedAlbumEntity>(
        `/circles/${circleId}/albums/${albumId}`,
      );
      return res.data;
    },
    enabled: !!circleId && !!albumId,
  });
}

export function useCreateAlbumMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateSharedAlbumInput) => {
      const res = await apiRequest<SharedAlbumEntity>(`/circles/${circleId}/albums`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.albums(circleId) });
    },
  });
}

export function useUpdateAlbumMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      albumId,
      input,
    }: {
      albumId: string;
      input: UpdateSharedAlbumInput;
    }) => {
      const res = await apiRequest<SharedAlbumEntity>(
        `/circles/${circleId}/albums/${albumId}`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.albums(circleId) });
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.albumDetail(circleId, variables.albumId),
      });
    },
  });
}

export function useDeleteAlbumMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (albumId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/albums/${albumId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.albums(circleId) });
    },
  });
}

export function useAddPhotosMutation(circleId: string, albumId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddPhotosInput) => {
      const res = await apiRequest<PhotoEntity[]>(
        `/circles/${circleId}/albums/${albumId}/photos`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.albums(circleId) });
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.albumDetail(circleId, albumId),
      });
    },
  });
}

export function useDeletePhotoMutation(circleId: string, albumId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (photoId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/photos/${photoId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.albums(circleId) });
      if (albumId) {
        void queryClient.invalidateQueries({
          queryKey: TOOLS_KEYS.albumDetail(circleId, albumId),
        });
      }
    },
  });
}

// =============================================================================
// 2. DECISION WHEEL HOOKS (UC16)
// =============================================================================

export function useWheelsQuery(circleId: string | null) {
  return useQuery({
    queryKey: TOOLS_KEYS.wheels(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<DecisionWheelEntity[]>(`/circles/${circleId}/wheels`);
      return res.data;
    },
    enabled: !!circleId,
  });
}

export function useCreateWheelMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateWheelInput) => {
      const res = await apiRequest<DecisionWheelEntity>(`/circles/${circleId}/wheels`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheels(circleId) });
    },
  });
}

export function useSpinWheelMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (wheelId: string) => {
      const res = await apiRequest<SpinWheelResult>(
        `/circles/${circleId}/wheels/${wheelId}/spin`,
        {
          method: 'POST',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheels(circleId) });
    },
  });
}

export function useDeleteWheelMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (wheelId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/wheels/${wheelId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheels(circleId) });
    },
  });
}

export function useUpdateWheelMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      wheelId,
      input,
    }: {
      wheelId: string;
      input: UpdateWheelInput;
    }) => {
      const res = await apiRequest<DecisionWheelEntity>(
        `/circles/${circleId}/wheels/${wheelId}`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheels(circleId) });
    },
  });
}

export function useSpinAllWheelsMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest<SpinWheelResult[]>(
        `/circles/${circleId}/wheels/spin-all`,
        {
          method: 'POST',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheels(circleId) });
    },
  });
}

export function useDeleteAllWheelsMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (defaultTitle?: string) => {
      const url = defaultTitle
        ? `/circles/${circleId}/wheels?title=${encodeURIComponent(defaultTitle)}`
        : `/circles/${circleId}/wheels`;
      const res = await apiRequest<{ success: boolean; defaultWheel?: DecisionWheelEntity }>(
        url,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheels(circleId) });
    },
  });
}

export function useWheelFoldersQuery(circleId: string | null) {
  return useQuery({
    queryKey: TOOLS_KEYS.wheelFolders(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<WheelFolderEntity[]>(
        `/circles/${circleId}/wheels/folders`,
      );
      return res.data;
    },
    enabled: !!circleId,
  });
}

export function useCreateWheelFolderMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateWheelFolderInput) => {
      const res = await apiRequest<WheelFolderEntity>(
        `/circles/${circleId}/wheels/folders`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheelFolders(circleId) });
    },
  });
}

export function useRestoreWheelFolderMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (folderId: string) => {
      const res = await apiRequest<DecisionWheelEntity[]>(
        `/circles/${circleId}/wheels/folders/${folderId}/restore`,
        {
          method: 'POST',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheels(circleId) });
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheelFolders(circleId) });
    },
  });
}

export function useDeleteWheelFolderMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (folderId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/wheels/folders/${folderId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheelFolders(circleId) });
    },
  });
}

export function useUpdateWheelFolderMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ folderId, input }: { folderId: string; input: UpdateWheelFolderInput }) => {
      const res = await apiRequest<WheelFolderEntity>(
        `/circles/${circleId}/wheels/folders/${folderId}`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheelFolders(circleId) });
    },
  });
}

export function useActiveLiveWheelQuery(circleId: string | null) {
  return useQuery({
    queryKey: ['tools', 'wheels', 'live-active', circleId],
    queryFn: async () => {
      if (!circleId) return null;
      const res = await apiRequest<LiveWheelSession | null>(`/circles/${circleId}/wheels/live-active`);
      return res.data;
    },
    enabled: !!circleId,
    refetchOnWindowFocus: false,
  });
}

export function useCreateLiveWheelStageMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input?: { channelId?: string }) => {
      const res = await apiRequest<LiveWheelSession>(`/circles/${circleId}/wheels/live-stage`, {
        method: 'POST',
        body: JSON.stringify(input || {}),
      });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tools', 'wheels', 'live-active', circleId], data);
      void queryClient.invalidateQueries({ queryKey: ['tools', 'wheels', circleId] });
    },
  });
}

export function useJoinLiveWheelMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input?: { sessionId?: string }) => {
      const res = await apiRequest<LiveWheelSession>(`/circles/${circleId}/wheels/live-join`, {
        method: 'POST',
        body: JSON.stringify(input || {}),
      });
      return res.data;
    },
    onSuccess: (data) => {
      if (data) {
        queryClient.setQueryData(['tools', 'wheels', 'live-active', circleId], data);
      }
    },
  });
}

export function useLiveSpinWheelMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: LiveSpinWheelInput) => {
      const res = await apiRequest<LiveWheelSession>(`/circles/${circleId}/wheels/live-spin`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tools', 'wheels', 'live-active', circleId], data);
    },
  });
}

export function useLiveRemoveResultMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { wheelId?: string; optionLabel?: string; removeAll?: boolean }) => {
      const res = await apiRequest<LiveWheelSession>(`/circles/${circleId}/wheels/live-remove-result`, {
        method: 'POST',
        body: JSON.stringify(input || {}),
      });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tools', 'wheels', 'live-active', circleId], data);
      void queryClient.invalidateQueries({ queryKey: ['tools', 'wheels', circleId] });
    },
  });
}

export function useLiveClearResultsMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest<LiveWheelSession>(`/circles/${circleId}/wheels/live-clear-results`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tools', 'wheels', 'live-active', circleId], data);
    },
  });
}

export function useUpdateLiveWheelSettingsMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateLiveWheelSettingsInput) => {
      const res = await apiRequest<LiveWheelSession>(`/circles/${circleId}/wheels/live-settings`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['tools', 'wheels', 'live-active', circleId], data);
    },
  });
}

export function useCloseLiveWheelMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input?: { results?: { wheelTitle: string; winner: string }[] }) => {
      const res = await apiRequest<{ success: boolean }>(`/circles/${circleId}/wheels/live-close`, {
        method: 'POST',
        body: JSON.stringify(input || {}),
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.setQueryData(['tools', 'wheels', 'live-active', circleId], null);
      void queryClient.invalidateQueries({ queryKey: ['tools', 'wheels', circleId] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages'] });
    },
  });
}

export function useDismissLiveCelebrationMutation(circleId: string) {
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/wheels/live-dismiss-celebration`,
        {
          method: 'POST',
        },
      );
      return res.data;
    },
  });
}

export function useLeaveLiveWheelMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/wheels/live-leave`,
        {
          method: 'POST',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tools', 'wheels', 'live-active', circleId] });
    },
  });
}

// =============================================================================
// 3. ANONYMOUS POSTS / WORDS UNSAID HOOKS (UC21)
// =============================================================================

export function useAnonymousPostsQuery(circleId: string) {
  return useInfiniteQuery({
    queryKey: TOOLS_KEYS.anonymous(circleId),
    initialPageParam: '',
    queryFn: async ({ pageParam }) => {
      const query = pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : '';
      const { data } = await apiRequest<AnonymousPostPage>(
        `/circles/${circleId}/anonymous-posts/page${query}`,
      );
      return data;
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

export function useCreateAnonymousPostMutation(circleId: string) {
  const queryClient = useQueryClient();
  const queryKey = TOOLS_KEYS.anonymous(circleId);
  return useMutation({
    mutationFn: async (input: CreateAnonymousPostInput) => {
      const res = await apiRequest<AnonymousPostEntity>(
        `/circles/${circleId}/anonymous-posts`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: async (created) => {
      await queryClient.cancelQueries({ queryKey });
      const updated = queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (data) =>
        updateWordsUnsaidPages(data, { created }),
      );
      if (!updated) void queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useReactAnonymousPostMutation(circleId: string) {
  const queryClient = useQueryClient();
  const queryKey = TOOLS_KEYS.anonymous(circleId);
  return useMutation({
    mutationFn: async ({ postId, emoji }: { postId: string; emoji: string }) => {
      const res = await apiRequest<AnonymousPostReactionResult>(`/circles/${circleId}/anonymous-posts/${postId}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      return res.data;
    },
    onMutate: async ({ postId, emoji }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<InfiniteData<AnonymousPostPage>>(queryKey);

      queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (oldData) =>
        toggleWordsUnsaidReactionInPages(oldData, postId, emoji),
      );

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSuccess: (result) => {
      queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (oldData) => {
        if (!oldData) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            items: page.items.map((post) =>
              post.id === result.postId
                ? {
                    ...post,
                    reactions: result.myReactions,
                    reactors: result.reactors,
                  }
                : post,
            ),
          })),
        };
      });
    },
  });
}

export function useDeleteAnonymousPostMutation(circleId: string) {
  const queryClient = useQueryClient();
  const queryKey = TOOLS_KEYS.anonymous(circleId);
  return useMutation({
    mutationFn: async (postId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/anonymous-posts/${postId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: async (_, removedId) => {
      await queryClient.cancelQueries({ queryKey });
      const updated = queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (data) =>
        updateWordsUnsaidPages(data, { removedId }),
      );
      if (!updated) void queryClient.invalidateQueries({ queryKey });
    },
  });
}

// =============================================================================
// 4. GROUP CALENDAR & REMINDERS HOOKS (UC17)
// =============================================================================

export function useCalendarEventsQuery(
  circleId: string | null,
  month?: number,
  year?: number,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: TOOLS_KEYS.calendar(circleId || '', month, year),
    queryFn: async () => {
      if (!circleId) return [];
      const params = new URLSearchParams();
      if (month) params.append('month', month.toString());
      if (year) params.append('year', year.toString());
      const queryStr = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest<CalendarEventEntity[]>(
        `/circles/${circleId}/calendar-events${queryStr}`,
      );
      return res.data;
    },
    enabled: !!circleId && (options?.enabled ?? true),
    placeholderData: keepPreviousData,
  });
}

export function useCreateCalendarEventMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateCalendarEventInput) => {
      const res = await apiRequest<CalendarEventEntity>(
        `/circles/${circleId}/calendar-events`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: (updatedEvent) => {
      queryClient.setQueriesData<CalendarEventEntity[]>(
        { queryKey: TOOLS_KEYS.calendarAll(circleId) },
        (old) =>
          Array.isArray(old)
            ? old.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev))
            : old,
      );
      if (updatedEvent?.id) {
        queryClient.setQueryData(
          TOOLS_KEYS.calendarEventDetail(circleId, updatedEvent.id),
          updatedEvent,
        );
      }
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.calendarAll(circleId) });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages'] });
    },
  });
}

export function useUpdateCalendarEventMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      eventId,
      input,
    }: {
      eventId: string;
      input: UpdateCalendarEventInput;
    }) => {
      const res = await apiRequest<CalendarEventEntity>(
        `/circles/${circleId}/calendar-events/${eventId}`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: (updatedEvent) => {
      queryClient.setQueriesData<CalendarEventEntity[]>(
        { queryKey: TOOLS_KEYS.calendarAll(circleId) },
        (old) =>
          Array.isArray(old)
            ? old.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev))
            : old,
      );
      if (updatedEvent?.id) {
        queryClient.setQueryData(
          TOOLS_KEYS.calendarEventDetail(circleId, updatedEvent.id),
          updatedEvent,
        );
      }
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.calendarAll(circleId) });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages'] });
    },
  });
}

export function useCancelCalendarEventMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (eventId: string) => {
      const res = await apiRequest<CalendarEventEntity>(
        `/circles/${circleId}/calendar-events/${eventId}/cancel`,
        {
          method: 'PUT',
        },
      );
      return res.data;
    },
    onSuccess: (updatedEvent) => {
      queryClient.setQueriesData<CalendarEventEntity[]>(
        { queryKey: TOOLS_KEYS.calendarAll(circleId) },
        (old) =>
          Array.isArray(old)
            ? old.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev))
            : old,
      );
      if (updatedEvent?.id) {
        queryClient.setQueryData(
          TOOLS_KEYS.calendarEventDetail(circleId, updatedEvent.id),
          updatedEvent,
        );
      }
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.calendarAll(circleId) });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages'] });
    },
  });
}

export function useDeleteCalendarEventMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (eventId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/calendar-events/${eventId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: (_result, eventId) => {
      queryClient.setQueriesData<CalendarEventEntity[]>(
        { queryKey: TOOLS_KEYS.calendarAll(circleId) },
        (old) => (Array.isArray(old) ? old.filter((ev) => ev.id !== eventId) : old),
      );
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.calendarAll(circleId) });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages'] });
    },
  });
}
export function useUpcomingCalendarEventsQuery(
  circleId: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: TOOLS_KEYS.upcomingCalendar(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<CalendarEventEntity[]>(
        `/circles/${circleId}/calendar-events/upcoming`,
      );
      return res.data;
    },
    enabled: !!circleId && (options?.enabled ?? true),
    placeholderData: keepPreviousData,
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
    const socket = getSocket();
    if (!socket) return;

    const handleRsvpUpdated = (payload: { circleId?: string; eventId?: string }) => {
      if (
        (!payload.circleId || payload.circleId === circleId) &&
        (!payload.eventId || payload.eventId === eventId)
      ) {
        void queryClient.invalidateQueries({
          queryKey: TOOLS_KEYS.calendarEventDetail(circleId, eventId),
        });
      }
    };

    socket.on('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
    return () => {
      socket.off('circle:calendar-event-rsvp-updated', handleRsvpUpdated);
    };
  }, [circleId, eventId, enabled, queryClient]);

  return useQuery({
    queryKey: TOOLS_KEYS.calendarEventDetail(circleId || '', eventId || ''),
    queryFn: async () => {
      if (!circleId || !eventId) return null;
      const res = await apiRequest<CalendarEventEntity>(
        `/circles/${circleId}/calendar-events/${eventId}`,
      );
      return res.data;
    },
    enabled: Boolean(circleId && eventId && enabled),
  });
}

export function useShareCalendarEventToChatMutation(circleId: string) {
  return useMutation({
    mutationFn: async (eventId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/calendar-events/${eventId}/share-to-chat`,
        {
          method: 'POST',
        },
      );
      return res.data;
    },
  });
}
export function useRespondEventRsvpMutation(circleId: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({
      eventId,
      status,
      occurrenceDate,
    }: {
      eventId: string;
      status: EventRsvpStatus;
      occurrenceDate?: string;
    }) => {
      const res = await apiRequest<CalendarEventRsvpEntity>(
        `/circles/${circleId}/calendar-events/${eventId}/rsvp`,
        {
          method: 'PUT',
          body: JSON.stringify({ status, occurrenceDate }),
        },
      );
      return res.data;
    },
    onMutate: async ({ eventId, status, occurrenceDate }) => {
      const calendarPrefix = TOOLS_KEYS.calendarAll(circleId);
      await queryClient.cancelQueries({ queryKey: calendarPrefix });
      const previousEntries = queryClient.getQueriesData({ queryKey: calendarPrefix });

      const patchEvent = (ev: CalendarEventEntity): CalendarEventEntity => {
        if (ev.id !== eventId || !user?.id) return ev;
        const existingRsvps = ev.rsvps ? [...ev.rsvps] : [];
        const matchIdx = existingRsvps.findIndex(
          (r: any) =>
            (r.member?.userId === user.id || r.userId === user.id) &&
            (occurrenceDate ? r.occurrenceDate === occurrenceDate : !r.occurrenceDate),
        );
        if (matchIdx >= 0) {
          existingRsvps[matchIdx] = { ...existingRsvps[matchIdx], status };
        } else {
          existingRsvps.push({
            id: `optimistic_rsvp_${user.id}`,
            eventId,
            memberId: user.id,
            status,
            ...(occurrenceDate ? { occurrenceDate } : {}),
            member: {
              id: user.id,
              userId: user.id,
              user: {
                id: user.id,
                email: user.email,
                profile: user.profile
                  ? {
                      displayName: user.profile.displayName,
                      avatarUrl: user.profile.avatarUrl,
                    }
                  : null,
              },
            },
          } as unknown as CalendarEventRsvpEntity);
        }
        return { ...ev, rsvps: existingRsvps };
      };

      queryClient.setQueriesData({ queryKey: calendarPrefix }, (oldData: unknown) => {
        if (Array.isArray(oldData)) {
          return (oldData as CalendarEventEntity[]).map(patchEvent);
        }
        if (oldData && typeof oldData === 'object' && 'id' in (oldData as Record<string, unknown>)) {
          return patchEvent(oldData as CalendarEventEntity);
        }
        return oldData;
      });

      return { previousEntries };
    },
    onError: (_err, _vars, context) => {
      if (!context?.previousEntries) return;
      for (const [key, data] of context.previousEntries) {
        queryClient.setQueryData(key, data);
      }
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.calendarAll(circleId) });
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.calendarEventDetail(circleId, variables.eventId),
      });
    },
  });
}

// =============================================================================
// 5. COLLABORATIVE PLANNING SHEET HOOKS (UC18)
// =============================================================================

export function usePlanningSheetsQuery(circleId: string | null) {
  return useQuery({
    queryKey: TOOLS_KEYS.planningSheets(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<PlanningSheetEntity[]>(
        `/circles/${circleId}/planning-sheets`,
      );
      return res.data;
    },
    enabled: !!circleId,
  });
}

export function usePlanningSheetDetailQuery(
  circleId: string | null,
  sheetId: string | null,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!circleId || !sheetId) return;
    const socket = getSocket();
    if (!socket) return;

    const handleSheetUpdated = (payload: { circleId?: string; sheetId?: string }) => {
      if (
        (!payload.circleId || payload.circleId === circleId) &&
        (!payload.sheetId || payload.sheetId === sheetId)
      ) {
        void queryClient.invalidateQueries({
          queryKey: TOOLS_KEYS.planningSheetDetail(circleId, sheetId),
        });
      }
    };

    socket.on('circle:sheet-cell-updated', handleSheetUpdated);
    socket.on('circle:sheet-structure-updated', handleSheetUpdated);
    return () => {
      socket.off('circle:sheet-cell-updated', handleSheetUpdated);
      socket.off('circle:sheet-structure-updated', handleSheetUpdated);
    };
  }, [circleId, sheetId, queryClient]);

  return useQuery({
    queryKey: TOOLS_KEYS.planningSheetDetail(circleId || '', sheetId || ''),
    queryFn: async () => {
      if (!circleId || !sheetId) return null;
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets/${sheetId}`,
      );
      return res.data;
    },
    enabled: !!circleId && !!sheetId,
  });
}

export function useCreatePlanningSheetMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreatePlanningSheetInput) => {
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useAddSheetColumnMutation(circleId: string, sheetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddSheetColumnInput) => {
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets/${sheetId}/columns`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.planningSheetDetail(circleId, sheetId),
      });
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useAddSheetRowMutation(circleId: string, sheetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddSheetRowInput) => {
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets/${sheetId}/rows`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.planningSheetDetail(circleId, sheetId),
      });
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useUpdateSheetCellMutation(circleId: string, sheetId: string) {
  const queryClient = useQueryClient();
  const detailKey = TOOLS_KEYS.planningSheetDetail(circleId, sheetId);
  return useMutation({
    mutationFn: async ({
      cellId,
      input,
    }: {
      cellId: string;
      input: UpdateSheetCellInput;
    }) => {
      const res = await apiRequest<any>(
        `/circles/${circleId}/planning-sheets/${sheetId}/cells/${cellId}`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onMutate: async ({ cellId, input }) => {
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previous = queryClient.getQueryData<PlanningSheetEntity>(detailKey);

      queryClient.setQueryData<PlanningSheetEntity>(detailKey, (oldSheet) => {
        if (!oldSheet?.rows) return oldSheet;
        return {
          ...oldSheet,
          rows: oldSheet.rows.map((row) => ({
            ...row,
            cells: row.cells?.map((cell) =>
              cell.id === cellId
                ? {
                    ...cell,
                    cellValue: input.cellValue ?? cell.cellValue,
                    updatedAt: new Date().toISOString(),
                  }
                : cell,
            ),
          })),
        };
      });

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(detailKey, context.previous);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: detailKey });
    },
  });
}

export function useDeletePlanningSheetMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sheetId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/planning-sheets/${sheetId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useUpdatePlanningSheetMutation(circleId: string, sheetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdatePlanningSheetInput) => {
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets/${sheetId}`,
        {
          method: 'PATCH',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.planningSheetDetail(circleId, sheetId),
      });
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useUpdateSheetColumnMutation(circleId: string, sheetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      columnId,
      input,
    }: {
      columnId: string;
      input: UpdateSheetColumnInput;
    }) => {
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets/${sheetId}/columns/${columnId}`,
        {
          method: 'PATCH',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.planningSheetDetail(circleId, sheetId),
      });
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useReorderSheetColumnsMutation(circleId: string, sheetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ReorderSheetColumnsInput) => {
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets/${sheetId}/columns/reorder`,
        {
          method: 'PATCH',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheetDetail(circleId, sheetId) });
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useDeleteSheetColumnMutation(circleId: string, sheetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (columnId: string) => {
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets/${sheetId}/columns/${columnId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.planningSheetDetail(circleId, sheetId),
      });
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useDeleteSheetRowMutation(circleId: string, sheetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (rowId: string) => {
      const res = await apiRequest<PlanningSheetEntity>(
        `/circles/${circleId}/planning-sheets/${sheetId}/rows/${rowId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.planningSheetDetail(circleId, sheetId),
      });
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.planningSheets(circleId) });
    },
  });
}

export function useSharePlanningSheetMutation(circleId: string, sheetId: string) {
  return useMutation({
    mutationFn: async (channelId?: string) => {
      const res = await apiRequest<{ success: boolean; messageId: string }>(
        `/circles/${circleId}/planning-sheets/${sheetId}/share`,
        {
          method: 'POST',
          body: JSON.stringify({ channelId }),
        },
      );
      return res.data;
    },
  });
}

// =============================================================================
// 6. LIVE LOCATION SHARING HOOKS (UC19)
// =============================================================================

export function useLiveLocationsQuery(
  circleId: string | null,
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  return useQuery({
    queryKey: TOOLS_KEYS.liveLocations(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<LiveLocationEntity[]>(
        `/circles/${circleId}/live-locations`,
      );
      return res.data;
    },
    enabled: !!circleId && (options?.enabled ?? true),
    refetchInterval: options?.refetchInterval ?? false,
  });
}

export function useStartLiveLocationMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: StartLiveLocationInput) => {
      const res = await apiRequest<LiveLocationEntity>(
        `/circles/${circleId}/live-locations/start`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.liveLocations(circleId) });
    },
  });
}

export function useUpdateLiveLocationMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateLiveLocationInput) => {
      const res = await apiRequest<LiveLocationEntity>(
        `/circles/${circleId}/live-locations`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.liveLocations(circleId) });
    },
  });
}

export function useStopLiveLocationMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest<{ success: boolean; stopped: boolean }>(
        `/circles/${circleId}/live-locations/stop`,
        {
          method: 'POST',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.liveLocations(circleId) });
    },
  });
}

export function useMeetingPointQuery(circleId: string | null) {
  return useQuery({
    queryKey: TOOLS_KEYS.meetingPoint(circleId || ''),
    queryFn: async () => {
      if (!circleId) return null;
      const res = await apiRequest<CircleMeetingPointEntity | null>(
        `/circles/${circleId}/meeting-point`,
      );
      return res.data;
    },
    enabled: !!circleId,
  });
}

export function useSetMeetingPointMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SetMeetingPointInput) => {
      const res = await apiRequest<CircleMeetingPointEntity>(
        `/circles/${circleId}/meeting-point`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.meetingPoint(circleId) });
    },
  });
}

export function useDeleteMeetingPointMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/meeting-point`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.meetingPoint(circleId) });
    },
  });
}

// =============================================================================
// 7. GROUP POLL HOOKS (UC15)
// =============================================================================

export function usePollsQuery(
  circleId: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: TOOLS_KEYS.polls(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<GroupPollEntity[]>(`/circles/${circleId}/polls`);
      return res.data;
    },
    enabled: !!circleId && (options?.enabled ?? true),
    placeholderData: keepPreviousData,
  });
}

export function usePollDetailQuery(circleId: string | null, pollId: string | null) {
  return useQuery({
    queryKey: TOOLS_KEYS.pollDetail(circleId || '', pollId || ''),
    queryFn: async () => {
      if (!circleId || !pollId) return null;
      const res = await apiRequest<GroupPollEntity>(
        `/circles/${circleId}/polls/${pollId}`,
      );
      return res.data;
    },
    enabled: !!circleId && !!pollId,
    retry: false,
  });
}

export function useCreatePollMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreatePollInput) => {
      const res = await apiRequest<GroupPollEntity>(`/circles/${circleId}/polls`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.polls(circleId) });
    },
  });
}

export function useUpdatePollMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pollId, input }: { pollId: string; input: UpdatePollInput }) => {
      const res = await apiRequest<GroupPollEntity>(`/circles/${circleId}/polls/${pollId}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      });
      return res.data!;
    },
    onSuccess: (poll) => {
      queryClient.setQueryData(TOOLS_KEYS.pollDetail(circleId, poll.id), poll);
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.polls(circleId) });
    },
  });
}

export function useAddPollOptionMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pollId, input }: { pollId: string; input: AddPollOptionInput }) => {
      const res = await apiRequest<GroupPollEntity>(`/circles/${circleId}/polls/${pollId}/options`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data!;
    },
    onSuccess: (poll) => {
      queryClient.setQueryData(TOOLS_KEYS.pollDetail(circleId, poll.id), poll);
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.polls(circleId) });
    },
  });
}

export function useVotePollMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pollId, input }: { pollId: string; input: VotePollInput }) => {
      const res = await apiRequest<GroupPollEntity>(
        `/circles/${circleId}/polls/${pollId}/vote`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      return res.data;
    },
    onMutate: async ({ pollId, input }) => {
      const listKey = TOOLS_KEYS.polls(circleId);
      const detailKey = TOOLS_KEYS.pollDetail(circleId, pollId);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: listKey }),
        queryClient.cancelQueries({ queryKey: detailKey }),
      ]);
      const previousList = queryClient.getQueryData<GroupPollEntity[]>(listKey);
      const previousDetail = queryClient.getQueryData<GroupPollEntity | null>(detailKey);

      const applyOptimisticVote = (poll: GroupPollEntity): GroupPollEntity => {
        if (poll.id !== pollId) return poll;
        const prevVotedIds = poll.userVotedOptionIds
          ? [...poll.userVotedOptionIds]
          : poll.userVotedOptionId
            ? [poll.userVotedOptionId]
            : [];
        const requestedIds = input.optionIds?.length
          ? input.optionIds
          : input.optionId
            ? [input.optionId]
            : [];

        let nextVotedIds: string[];
        if (poll.isMultipleChoice) {
          if (input.optionIds) {
            nextVotedIds = [...input.optionIds];
          } else if (input.optionId) {
            nextVotedIds = prevVotedIds.includes(input.optionId)
              ? prevVotedIds.filter((id) => id !== input.optionId)
              : [...prevVotedIds, input.optionId];
          } else {
            nextVotedIds = prevVotedIds;
          }
        } else {
          const targetId = requestedIds[0];
          nextVotedIds = targetId
            ? prevVotedIds.includes(targetId)
              ? []
              : [targetId]
            : [];
        }

        const prevSet = new Set(prevVotedIds);
        const nextSet = new Set(nextVotedIds);
        let totalDelta = 0;

        const nextOptions = poll.options.map((opt) => {
          const wasVoted = prevSet.has(opt.id);
          const isNowVoted = nextSet.has(opt.id);
          if (wasVoted === isNowVoted) return opt;
          const delta = isNowVoted ? 1 : -1;
          totalDelta += delta;
          return {
            ...opt,
            voteCount: Math.max(0, (opt.voteCount ?? 0) + delta),
          };
        });

        return {
          ...poll,
          options: nextOptions,
          totalVotes: Math.max(0, (poll.totalVotes ?? 0) + totalDelta),
          userVotedOptionIds: nextVotedIds,
          userVotedOptionId: nextVotedIds[0] ?? null,
        };
      };

      queryClient.setQueryData<GroupPollEntity[]>(listKey, (old) =>
        old ? old.map(applyOptimisticVote) : old,
      );
      queryClient.setQueryData<GroupPollEntity | null>(detailKey, (old) =>
        old ? applyOptimisticVote(old) : old,
      );

      return { previousList, previousDetail };
    },
    onError: (_err, variables, context) => {
      if (context?.previousList !== undefined) {
        queryClient.setQueryData(TOOLS_KEYS.polls(circleId), context.previousList);
      }
      if (context?.previousDetail !== undefined) {
        queryClient.setQueryData(
          TOOLS_KEYS.pollDetail(circleId, variables.pollId),
          context.previousDetail,
        );
      }
    },
    onSuccess: (updatedPoll, variables) => {
      if (updatedPoll) {
        queryClient.setQueryData(TOOLS_KEYS.pollDetail(circleId, variables.pollId), updatedPoll);
        queryClient.setQueryData<GroupPollEntity[]>(TOOLS_KEYS.polls(circleId), (old) =>
          old ? old.map((p) => (p.id === updatedPoll.id ? updatedPoll : p)) : old,
        );
      } else {
        void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.polls(circleId) });
        void queryClient.invalidateQueries({
          queryKey: TOOLS_KEYS.pollDetail(circleId, variables.pollId),
        });
      }
      // Instantly bump active poll card to latest position in open chat streams
      queryClient.setQueriesData({ queryKey: ['chat', 'messages'] }, (oldData: any) => {
        if (!oldData?.pages) return oldData;
        let targetMsg: any = null;
        const newPages = oldData.pages.map((page: any) => {
          const filtered = page.messages.filter((m: any) => {
            if (m.content?.startsWith('[GROUP_POLL]:')) {
              try {
                const data = JSON.parse(m.content.replace('[GROUP_POLL]:', ''));
                if (data?.pollId === variables.pollId) {
                  targetMsg = {
                    ...m,
                    sentAt: new Date().toISOString(),
                    createdAt: new Date().toISOString(),
                  };
                  return false;
                }
              } catch {}
            }
            return true;
          });
          return { ...page, messages: filtered };
        });
        if (targetMsg && newPages.length > 0) {
          newPages[0].messages.push(targetMsg);
        }
        return { ...oldData, pages: newPages };
      });
    },
  });
}

export function useClosePollMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (pollId: string) => {
      const res = await apiRequest<GroupPollEntity>(
        `/circles/${circleId}/polls/${pollId}/close`,
        {
          method: 'PUT',
        },
      );
      return res.data;
    },
    onSuccess: (_data, pollId) => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.polls(circleId) });
      void queryClient.invalidateQueries({
        queryKey: TOOLS_KEYS.pollDetail(circleId, pollId),
      });
      queryClient.setQueriesData({ queryKey: ['chat', 'messages'] }, (oldData: any) => {
        if (!oldData?.pages) return oldData;
        let targetMsg: any = null;
        const newPages = oldData.pages.map((page: any) => {
          const filtered = page.messages.filter((m: any) => {
            if (m.content?.startsWith('[GROUP_POLL]:')) {
              try {
                const data = JSON.parse(m.content.replace('[GROUP_POLL]:', ''));
                if (data?.pollId === pollId) {
                  targetMsg = {
                    ...m,
                    sentAt: new Date().toISOString(),
                    createdAt: new Date().toISOString(),
                  };
                  return false;
                }
              } catch {}
            }
            return true;
          });
          return { ...page, messages: filtered };
        });
        if (targetMsg && newPages.length > 0) {
          newPages[0].messages.push(targetMsg);
        }
        return { ...oldData, pages: newPages };
      });
    },
  });
}

export function useDeletePollMutation(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (pollId: string) => {
      const res = await apiRequest<{ success: boolean }>(
        `/circles/${circleId}/polls/${pollId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: async (_result, pollId) => {
      const detailsKey = TOOLS_KEYS.pollDetail(circleId, pollId);
      await queryClient.cancelQueries({ queryKey: detailsKey, exact: true });
      queryClient.setQueryData(detailsKey, null);
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.polls(circleId) });
    },
  });
}

export function useShareWheelResultsToChatMutation(circleId: string) {
  return useMutation({
    mutationFn: async (results: { wheelTitle: string; winner: string }[]) => {
      const res = await apiRequest<{ success: boolean; messageId: string }>(
        `/circles/${circleId}/wheels/share-results`,
        {
          method: 'POST',
          body: JSON.stringify({ results }),
        },
      );
      return res.data;
    },
  });
}

