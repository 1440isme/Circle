import type { CreateMomentInput, ReplyMomentInput } from '../validators/moment.validator';

type MomentRequest = <T>(
  endpoint: string,
  options?: { method: 'POST' | 'DELETE'; body?: string },
) => Promise<T | { data: T }>;

export const MOMENT_KEYS = {
  all: ['moments'] as const,
  feed: () => [...MOMENT_KEYS.all, 'feed'] as const,
  me: (userId?: string) => [...MOMENT_KEYS.all, 'me', userId] as const,
  circle: (circleId: string | null) => [...MOMENT_KEYS.all, 'circle', circleId] as const,
};

export function createMomentApi<Moment>(request: MomentRequest) {
  async function send<T>(endpoint: string, options?: { method: 'POST' | 'DELETE'; body?: string }): Promise<T> {
    const response = await request<T>(endpoint, options);
    return response && typeof response === 'object' && 'data' in response ? response.data : response;
  }

  async function list(endpoint: string): Promise<Moment[]> {
    const data = await send<Moment[]>(endpoint);
    return Array.isArray(data) ? data : [];
  }

  return {
    feed: () => list('/moments/feed'),
    mine: () => list('/moments/me'),
    circle: (circleId: string) => list(`/moments/circle/${circleId}`),
    create: (input: CreateMomentInput) =>
      send<Moment>('/moments', { method: 'POST', body: JSON.stringify(input) }),
    react: ({ momentId, emoji }: { momentId: string; emoji: string }) =>
      send<{ reacted: boolean; emoji: string }>(`/moments/${momentId}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      }),
    remove: (momentId: string) =>
      send<{ success: boolean }>(`/moments/${momentId}`, { method: 'DELETE' }),
    reply: ({ momentId, message, circleId }: ReplyMomentInput & { momentId: string }) =>
      send<unknown>(`/moments/${momentId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message: message.trim(), circleId }),
      }),
  };
}
