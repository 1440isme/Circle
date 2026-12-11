import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { createMomentApi, flattenMomentPages, getNextMomentCursor, MOMENT_KEYS, updateMomentReaction, type MomentPage } from '@circle/shared';
import { MomentEntity } from '@circle/types';

export { MOMENT_KEYS };
const momentApi = createMomentApi<MomentEntity>(apiRequest);

export function useMyMomentsQuery(userId?: string, circleId?: string) {
  return useInfiniteQuery({
    initialPageParam: undefined as string | undefined,
    select: flattenMomentPages<MomentEntity>,
    getNextPageParam: getNextMomentCursor,
    queryKey: MOMENT_KEYS.me(userId, circleId),
    enabled: Boolean(userId),
    queryFn: ({ pageParam }) => momentApi.mine(pageParam, circleId),
    refetchInterval: (query) => query.state.data?.pages.some((page) =>
      page.items.some((moment) => moment.processingStatus === 'PROCESSING'),
    ) ? 3000 : false,
    staleTime: 1000 * 30,
  });
}

export function useMomentsFeedQuery(enabled: boolean = true) {
  return useInfiniteQuery({
    initialPageParam: undefined as string | undefined,
    select: flattenMomentPages<MomentEntity>,
    getNextPageParam: getNextMomentCursor,
    queryKey: MOMENT_KEYS.feed(),
    queryFn: ({ pageParam }) => momentApi.feed(pageParam),
    enabled,
    staleTime: 1000 * 30,
  });
}

export function useCircleMomentsQuery(circleId: string | null) {
  return useInfiniteQuery({
    initialPageParam: undefined as string | undefined,
    select: flattenMomentPages<MomentEntity>,
    getNextPageParam: getNextMomentCursor,
    queryKey: MOMENT_KEYS.circle(circleId),
    queryFn: ({ pageParam }) => circleId ? momentApi.circle(circleId, pageParam) : Promise.resolve({ items: [] }),
    enabled: Boolean(circleId),
    staleTime: 1000 * 30,
  });
}

export function useRetryMomentProcessingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: momentApi.retryProcessing,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.feed() });
      void queryClient.invalidateQueries({ queryKey: ['moments', 'me'] });
    },
  });
}

export function useCreateMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.create,
    onSuccess: (moment, input) => {
      if (moment.processingStatus && moment.processingStatus !== 'READY') {
        void queryClient.invalidateQueries({ queryKey: ['moments', 'me'] });
        for (const circleId of input.circleIds) {
          void queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.circle(circleId) });
        }
        return;
      }
      const prependMoment = (data?: InfiniteData<MomentPage<MomentEntity>>) => {
        if (!data?.pages.length || data.pages.some((page) => page.items.some(({ id }) => id === moment.id))) return data;
        const [firstPage, ...laterPages] = data.pages;
        return { ...data, pages: [{ ...firstPage, items: [moment, ...firstPage.items] }, ...laterPages] };
      };
      for (const circleId of input.circleIds) {
        queryClient.setQueryData<InfiniteData<MomentPage<MomentEntity>>>(MOMENT_KEYS.circle(circleId), prependMoment);
      }
      queryClient.setQueryData<InfiniteData<MomentPage<MomentEntity>>>(MOMENT_KEYS.feed(), prependMoment);
      void queryClient.invalidateQueries({ queryKey: ['moments', 'me'] });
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


export function useDeleteMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.remove,
    onSuccess: (_, momentId) => {
      queryClient.setQueriesData<InfiniteData<MomentPage<MomentEntity>>>({ queryKey: MOMENT_KEYS.all }, (data) =>
        data && { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.filter(({ id }) => id !== momentId) })) },
      );
    },
  });
}


export function useReplyMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.reply,
    onSuccess: () => {
      // Invalidate chat messages cache so if user navigates to chat, it displays immediately
      void queryClient.invalidateQueries({ queryKey: ['chat'] });
      void queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
  });
}
