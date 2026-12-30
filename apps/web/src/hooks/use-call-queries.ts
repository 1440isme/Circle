import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CallEndedPayload,
  CallIncomingEventPayload,
  CallSessionDetailEntity,
  CallType,
  IceServersResponse,
  InitiateCallResponse,
} from '@circle/types';
import type { TranslationDictionary } from '@circle/shared';
import { ApiError, apiRequest } from '../lib/api';
import { getSocket } from '../lib/socket';

/** Below the one-hour lifetime of the relay credentials, so a long call never adds a member with expired ones. */
const ICE_SERVERS_REFRESH_MS = 30 * 60 * 1000;

export const CALL_KEYS = {
  active: (circleId: string | null) => ['calls', 'active', circleId] as const,
  iceServers: ['calls', 'iceServers'] as const,
};

/** The call endpoints answer with the bare entity instead of the usual `{ data }` envelope. */
async function callRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
  return (await apiRequest<T>(endpoint, options)) as unknown as T;
}

/**
 * Fetch ICE server configurations (STUN & TURN).
 */
export function useIceServersQuery() {
  return useQuery({
    queryKey: CALL_KEYS.iceServers,
    queryFn: async () => (await callRequest<IceServersResponse>('/calls/ice-servers')).iceServers,
    staleTime: ICE_SERVERS_REFRESH_MS,
    refetchInterval: ICE_SERVERS_REFRESH_MS,
  });
}

/**
 * Queries the active call session in the circle and syncs with realtime socket events.
 */
export function useActiveCallQuery(circleId: string | null, options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const isEnabled = Boolean(circleId) && (options?.enabled ?? true);

  const query = useQuery({
    queryKey: CALL_KEYS.active(circleId),
    queryFn: () => callRequest<CallSessionDetailEntity | null>(`/circles/${circleId}/calls/active`),
    enabled: isEnabled,
    staleTime: 1000 * 5,
  });

  useEffect(() => {
    const socket = isEnabled ? getSocket() : null;
    if (!socket) return;
    const queryKey = CALL_KEYS.active(circleId);
    const refresh = () => void queryClient.invalidateQueries({ queryKey });
    const onIncoming = (payload: CallIncomingEventPayload) => {
      if (payload.circleId === circleId) refresh();
    };
    const onEnded = (payload: CallEndedPayload) => {
      if (payload.circleId !== circleId) return;
      queryClient.setQueryData<CallSessionDetailEntity | null>(queryKey, (current) =>
        current?.id === payload.callSessionId ? null : current,
      );
      refresh();
    };

    socket.on('call:incoming', onIncoming);
    socket.on('call:ended', onEnded);
    socket.on('call:participant-joined', refresh);
    socket.on('call:participant-left', refresh);
    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:ended', onEnded);
      socket.off('call:participant-joined', refresh);
      socket.off('call:participant-left', refresh);
    };
  }, [circleId, isEnabled, queryClient]);

  return query;
}

/**
 * Initiates a new call session or joins existing active call in circle.
 */
export function useInitiateCallMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ circleId, callType }: { circleId: string; callType: CallType }) =>
      callRequest<InitiateCallResponse>(`/circles/${circleId}/calls`, {
        method: 'POST',
        body: JSON.stringify({ callType }),
      }),
    onSuccess: ({ callSession }, { circleId }) => {
      queryClient.setQueryData(CALL_KEYS.active(circleId), callSession);
    },
  });
}

/** The only rejected start is a call that already has the maximum number of members. */
export function getCallStartError(error: unknown, t: TranslationDictionary): string {
  return error instanceof ApiError && error.statusCode === 400 ? t.calls.callFull : t.calls.startCallError;
}
