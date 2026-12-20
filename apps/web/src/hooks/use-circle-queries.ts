import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { getSocket, subscribeSocketConnection } from '../lib/socket';
import {
  CreateCircleInput,
  UpdateCircleInput,
  JoinCircleInput,
  CreateInviteInput,
  ReviewJoinRequestInput,
  AddMembersInput,
} from '@circle/shared';
import {
  CircleDetailResponse,
  CircleEntity,
  CircleInvitePreview,
  CircleMemberEntity,
  CircleJoinRequestEntity,
  SelectableFriendItem,
  MemberRole,
} from '@circle/types';
import { useCircleStore } from '../stores/circle.store';

export const CIRCLE_KEYS = {
  all: ['circles'] as const,
  lists: () => [...CIRCLE_KEYS.all, 'list'] as const,
  detail: (idOrHandle: string) => [...CIRCLE_KEYS.all, 'detail', idOrHandle] as const,
  friends: () => [...CIRCLE_KEYS.all, 'friends', 'selectable'] as const,
  members: (circleId: string) => [...CIRCLE_KEYS.all, circleId, 'members'] as const,
  joinRequests: (circleId: string) => [...CIRCLE_KEYS.all, circleId, 'join-requests'] as const,
};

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
      const res = await apiRequest<SelectableFriendItem[]>('/circles/friends/selectable');
      return res.data;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}


export function useMyCirclesQuery() {
  return useQuery({
    queryKey: CIRCLE_KEYS.lists(),
    queryFn: async () => {
      const res = await apiRequest<CircleListItem[]>('/circles');
      return res.data;
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

export function useCircleDetailQuery(idOrHandle: string | null) {
  return useQuery({
    queryKey: CIRCLE_KEYS.detail(idOrHandle || ''),
    queryFn: async () => {
      if (!idOrHandle) return null;
      const res = await apiRequest<CircleDetailResponse>(`/circles/${idOrHandle}`);
      return res.data;
    },
    enabled: Boolean(idOrHandle),
  });
}

export function useCreateCircleMutation() {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setCreateModalOpen = useCircleStore((s) => s.setCreateModalOpen);

  return useMutation({
    mutationFn: async (input: CreateCircleInput) => {
      const res = await apiRequest<CircleEntity>('/circles', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: (newCircle) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      setActiveCircle(newCircle);
      setCreateModalOpen(false);
    },
  });
}

export function useUpdateCircleMutation(circleId: string) {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);

  return useMutation({
    mutationFn: async (input: UpdateCircleInput) => {
      const res = await apiRequest<CircleEntity>(`/circles/${circleId}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: (updatedCircle) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      setActiveCircle(updatedCircle);
    },
  });
}

export function useJoinCircleMutation() {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setJoinModalOpen = useCircleStore((s) => s.setJoinModalOpen);

  return useMutation({
    mutationFn: async (input: JoinCircleInput) => {
      const res = await apiRequest<CircleEntity & { isPending?: boolean }>('/circles/join', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    },
    onSuccess: (joinedCircle) => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      if (joinedCircle?.id) {
        void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(joinedCircle.id) });
      }
      if (!joinedCircle?.isPending) {
        setActiveCircle(joinedCircle);
        setJoinModalOpen(false);
      }
    },
  });
}

export function useCircleMembersQuery(circleId: string | null, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: CIRCLE_KEYS.members(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<CircleMemberEntity[]>(`/circles/${circleId}/members`);
      return res.data;
    },
    enabled: Boolean(circleId) && (options?.enabled ?? true),
  });
}

export function useCircleInvitePreviewQuery(code: string | null, viewerKey: string = 'anon') {
  return useQuery({
    queryKey: [...CIRCLE_KEYS.all, 'invite-preview', code || '', viewerKey] as const,
    queryFn: async () => {
      if (!code) return null;
      const res = await apiRequest<CircleInvitePreview>(
        `/circles/invite-preview/${encodeURIComponent(code)}`,
      );
      return res.data;
    },
    enabled: Boolean(code),
    retry: false,
  });
}

export function useCircleJoinRequestsQuery(circleId: string | null, enabled: boolean = true) {
  return useQuery({
    queryKey: CIRCLE_KEYS.joinRequests(circleId || ''),
    queryFn: async () => {
      if (!circleId) return [];
      const res = await apiRequest<CircleJoinRequestEntity[]>(`/circles/${circleId}/join-requests`);
      return res.data;
    },
    enabled: Boolean(circleId) && enabled,
  });
}

export function useRemoveMemberMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memberId: string) => {
      const res = await apiRequest<{ success: boolean }>(`/circles/${circleId}/members/${memberId}`, {
        method: 'DELETE',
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

export function useLeaveCircleMutation(circleId: string) {
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);

  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest<{ success: boolean }>(`/circles/${circleId}/leave`, {
        method: 'POST',
      });
      return res.data;
    },
    onSuccess: () => {
      setActiveCircle(null);
      queryClient.removeQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      queryClient.removeQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
    },
  });
}

export function useTransferOwnershipMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (newOwnerMemberId: string) => {
      const res = await apiRequest<{ success: boolean }>(`/circles/${circleId}/transfer-ownership`, {
        method: 'POST',
        body: JSON.stringify({ newOwnerMemberId }),
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      const current = useCircleStore.getState().activeCircle;
      if (current && current.id === circleId) {
        useCircleStore.getState().setActiveCircle({ ...current, role: MemberRole.MEMBER });
      }
    },
  });
}

export function useReviewJoinRequestMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ requestId, status }: { requestId: string; status: 'APPROVED' | 'REJECTED' }) => {
      const res = await apiRequest<{ success: boolean }>(`/circles/${circleId}/join-requests/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.joinRequests(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
    },
  });
}

export function useUpdateMemberNicknameMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ memberId, nickname }: { memberId: string; nickname?: string | null }) => {
      const res = await apiRequest<CircleMemberEntity>(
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
    },
  });
}

export function useAddCircleMembersMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memberIds: string[]) => {
      const res = await apiRequest<string[]>(
        `/circles/${circleId}/members`,
        {
          method: 'POST',
          body: JSON.stringify({ memberIds }),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.friends() });
    },
  });
}

export function useDeleteCircleMutation(circleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/circles/${circleId}`,
        {
          method: 'DELETE',
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: CIRCLE_KEYS.detail(circleId) });
      queryClient.removeQueries({ queryKey: CIRCLE_KEYS.members(circleId) });
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      useCircleStore.getState().setActiveCircle(null);
      useCircleStore.getState().setManageModalOpen(false);
    },
  });
}

export function useCreateReportMutation(circleId: string) {
  return useMutation({
    mutationFn: async (payload: { targetType?: 'CIRCLE' | 'USER'; targetUserId?: string | null; reason: string; details?: string | null }) => {
      const res = await apiRequest<{ success: boolean; message?: string; data?: { id: string } }>(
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

export function useCircleMembershipRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let attachedSocket: ReturnType<typeof getSocket> = null;

    const handleMembersUpdated = (payload: { circleId?: string; reason?: string }) => {
      if (!payload?.circleId) {
        void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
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
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
      if (payload?.circleId) {
        queryClient.removeQueries({ queryKey: CIRCLE_KEYS.detail(payload.circleId) });
        queryClient.removeQueries({ queryKey: CIRCLE_KEYS.members(payload.circleId) });
      }
      const store = useCircleStore.getState();
      if (!payload?.circleId) return;

      const isCurrentlyInCircle = store.activeCircle?.id === payload.circleId;
      const circleName =
        payload.circleName || (isCurrentlyInCircle ? store.activeCircle?.name : undefined);

      // Always eject immediately if currently inside the revoked circle
      if (isCurrentlyInCircle) {
        store.setManageModalOpen(false);
        store.setActiveCircle(null);
      }

      // Only show kicked modal if the user was actively inside that Circle
      if (payload.reason !== 'LEFT' && isCurrentlyInCircle) {
        store.setRevokedCircleNotice({ circleId: payload.circleId, circleName });
      }
    };

    const handleMembershipGranted = () => {
      void queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.lists() });
    };

    const attach = () => {
      const socket = getSocket();
      if (!socket || socket === attachedSocket) return;
      if (attachedSocket) {
        attachedSocket.off('circle:members-updated', handleMembersUpdated);
        attachedSocket.off('circle:membership-revoked', handleMembershipRevoked);
        attachedSocket.off('circle:membership-granted', handleMembershipGranted);
      }
      attachedSocket = socket;
      socket.on('circle:members-updated', handleMembersUpdated);
      socket.on('circle:membership-revoked', handleMembershipRevoked);
      socket.on('circle:membership-granted', handleMembershipGranted);
    };

    attach();
    const unsub = subscribeSocketConnection((connected) => {
      if (connected) attach();
    });

    return () => {
      unsub();
      if (attachedSocket) {
        attachedSocket.off('circle:members-updated', handleMembersUpdated);
        attachedSocket.off('circle:membership-revoked', handleMembershipRevoked);
        attachedSocket.off('circle:membership-granted', handleMembershipGranted);
      }
    };
  }, [queryClient]);
}

