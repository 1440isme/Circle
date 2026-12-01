import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { CreateMomentInput, ReactMomentInput } from '@circle/shared';
import { MomentEntity } from '@circle/types';

export const MOMENT_KEYS = {
  all: ['moments'] as const,
  feed: () => [...MOMENT_KEYS.all, 'feed'] as const,
  me: () => [...MOMENT_KEYS.all, 'me'] as const,
  circle: (circleId: string) => [...MOMENT_KEYS.all, 'circle', circleId] as const,
};

function unwrapMomentList(res: unknown): MomentEntity[] {
  if (Array.isArray(res)) return res as MomentEntity[];
  if (res && typeof res === 'object' && Array.isArray((res as { data?: unknown }).data)) {
    return (res as { data: MomentEntity[] }).data;
  }
  return [];
}

function unwrapPayload<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in res) {
    return (res as { data: T }).data;
  }
  return res as T;
}

export function useMyMomentsQuery() {
  return useQuery({
    queryKey: MOMENT_KEYS.me(),
    queryFn: async () => unwrapMomentList(await apiRequest<MomentEntity[]>('/moments/me')),
    staleTime: 1000 * 30,
  });
}

export function useMomentsFeedQuery(enabled: boolean = true) {
  return useQuery({
    queryKey: MOMENT_KEYS.feed(),
    queryFn: async () => unwrapMomentList(await apiRequest<MomentEntity[]>('/moments/feed')),
    enabled,
    staleTime: 1000 * 30,
  });
}

export function useCircleMomentsQuery(circleId: string | null) {
  return useQuery({
    queryKey: MOMENT_KEYS.circle(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      return unwrapMomentList(await apiRequest<MomentEntity[]>(`/moments/circle/${circleId}`));
    },
    enabled: Boolean(circleId),
    staleTime: 1000 * 30,
  });
}

export function useCreateMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateMomentInput) => {
      const res = await apiRequest<MomentEntity>('/moments', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return unwrapPayload<MomentEntity>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    },
  });
}

export function useReactMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ momentId, emoji }: { momentId: string; emoji: string }) => {
      const res = await apiRequest<{ reacted: boolean; emoji: string }>(
        `/moments/${momentId}/react`,
        {
          method: 'POST',
          body: JSON.stringify({ emoji } as ReactMomentInput),
        },
      );
      return unwrapPayload<{ reacted: boolean; emoji: string }>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    },
  });
}

export function useDeleteMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (momentId: string) => {
      const res = await apiRequest<{ success: boolean }>(`/moments/${momentId}`, {
        method: 'DELETE',
      });
      return unwrapPayload<{ success: boolean }>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    },
  });
}

export function useReplyMomentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      momentId,
      message,
      circleId,
    }: {
      momentId: string;
      message: string;
      circleId: string;
    }) => {
      const res = await apiRequest<unknown>(`/moments/${momentId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message, circleId }),
      });
      return unwrapPayload(res);
    },
    onSuccess: () => {
      // Invalidate chat messages cache so if user navigates to chat, it displays immediately
      queryClient.invalidateQueries({ queryKey: ['chat'] });
      queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
  });
}
