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
import { ApiError, mobileApiRequest } from '../services/api';
import { getMobileSocket } from '../services/socket';

/** Below the one-hour lifetime of the relay credentials, so a long call never adds a member with expired ones. */
const ICE_SERVERS_REFRESH_MS = 30 * 60 * 1000;

export const CALL_KEYS = {
  active: (circleId: string | null) => ['calls', 'active', circleId] as const,
  iceServers: ['calls', 'iceServers'] as const,
};

/** The call endpoints answer with the bare entity. Only an empty answer comes back in the `{ data }` envelope. */
async function callRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await mobileApiRequest<T>(endpoint, options);
  return 'data' in response ? response.data : (response as T);
}

/**
 * Fetch ICE server configurations (STUN & TURN).
 */
export function useIceServersQuery(enabled: boolean) {
  return useQuery({
    queryKey: CALL_KEYS.iceServers,
    enabled,
    queryFn: async () => (await callRequest<IceServersResponse>('/calls/ice-servers')).iceServers,
    staleTime: ICE_SERVERS_REFRESH_MS,
    refetchInterval: ICE_SERVERS_REFRESH_MS,
  });
}

/**
 * Queries the active call session in the circle and syncs with realtime socket events.
 */
export function useActiveCallQuery(circleId: string | null) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: CALL_KEYS.active(circleId),
    queryFn: () => callRequest<CallSessionDetailEntity | null>(`/circles/${circleId}/calls/active`),
    enabled: Boolean(circleId),
    staleTime: 1000 * 5,
  });

  useEffect(() => {
    if (!circleId) return;
    let isMounted = true;
    let unsubscribe: (() => void) | undefined;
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

    void getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;
      socket.on('call:incoming', onIncoming);
      socket.on('call:ended', onEnded);
      socket.on('call:participant-joined', refresh);
      socket.on('call:participant-left', refresh);
      unsubscribe = () => {
        socket.off('call:incoming', onIncoming);
        socket.off('call:ended', onEnded);
        socket.off('call:participant-joined', refresh);
        socket.off('call:participant-left', refresh);
      };
    });

    return () => {
      isMounted = false;
      unsubscribe?.();
    };
  }, [circleId, queryClient]);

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
