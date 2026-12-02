import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { createMomentApi, MOMENT_KEYS } from '@circle/shared';
import { MomentEntity } from '@circle/types';

export { MOMENT_KEYS };
const momentApi = createMomentApi<MomentEntity>(apiRequest);

export function useMyMomentsQuery(userId?: string) {
  return useQuery({
    queryKey: MOMENT_KEYS.me(userId),
    enabled: Boolean(userId),
    queryFn: momentApi.mine,
    staleTime: 1000 * 30,
  });
}

export function useMomentsFeedQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: MOMENT_KEYS.feed(),
    queryFn: momentApi.feed,
    enabled,
    staleTime: 1000 * 30,
  });
}

export function useCircleMomentsQuery(circleId: string | null) {
  return useQuery({
    queryKey: MOMENT_KEYS.circle(circleId),
    queryFn: async () => {
      if (!circleId) return [];
      return momentApi.circle(circleId);
    },
    enabled: Boolean(circleId),
    staleTime: 1000 * 30,
  });
}

export function useCreateMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.create,
    onSuccess: (moment, input) => {
      for (const circleId of input.circleIds) {
        queryClient.setQueryData<MomentEntity[]>(MOMENT_KEYS.circle(circleId), (list) =>
          list?.some(({ id }) => id === moment.id) ? list : [moment, ...(list ?? [])],
        );
      }
      queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    },
  });
}


export function useReactMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.react,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    },
  });
}


export function useDeleteMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.remove,
    onSuccess: (_, momentId) => {
      queryClient.setQueriesData<MomentEntity[]>({ queryKey: MOMENT_KEYS.all }, (list) =>
        list?.filter(({ id }) => id !== momentId),
      );
      queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    },
  });
}


export function useReplyMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: momentApi.reply,
    onSuccess: () => {
      // Invalidate chat messages cache so if user navigates to chat, it displays immediately
      queryClient.invalidateQueries({ queryKey: ['chat'] });
      queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
  });
}
