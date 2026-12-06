import type { CreateMomentInput, ReplyMomentInput } from '../validators/moment.validator';

type MomentRequest = <T>(
  endpoint: string,
  options?: { method: 'POST' | 'DELETE'; body?: string },
) => Promise<T | { data: T }>;

export const MOMENT_KEYS = {
  all: ['moments'] as const,
  feed: () => [...MOMENT_KEYS.all, 'feed'] as const,
  me: (userId?: string, circleId?: string) => [...MOMENT_KEYS.all, 'me', userId, circleId] as const,
  circle: (circleId: string | null) => [...MOMENT_KEYS.all, 'circle', circleId] as const,
};

const MOMENT_PAGE_SIZE = 50;

export type MomentPage<Moment> = { items: Moment[]; nextCursor?: string };

export function getNextMomentCursor<Moment>(page: MomentPage<Moment>): string | undefined {
  return page.nextCursor;
}

export function flattenMomentPages<Moment extends { id: string }>({ pages }: { pages: MomentPage<Moment>[] }): Moment[] {
  const byId = new Map<string, Moment>();
  for (const page of pages) {
    for (const moment of page.items) {
      if (!byId.has(moment.id)) byId.set(moment.id, moment);
    }
  }
  return Array.from(byId.values());
}

export function updateMomentReaction<
  Moment extends { id: string; userReaction?: string | null },
  Cache extends { pages: MomentPage<Moment>[] },
>(data: Cache | undefined, momentId: string, reaction: string | null): Cache | undefined {
  if (!data?.pages.some((page) => page.items.some((item) => item.id === momentId))) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) => item.id === momentId ? { ...item, userReaction: reaction } : item),
    })),
  };
}

export function createMomentApi<Moment extends { id: string }>(request: MomentRequest) {
  async function send<T>(endpoint: string, options?: { method: 'POST' | 'DELETE'; body?: string }): Promise<T> {
    const response = await request<T>(endpoint, options);
    return response && typeof response === 'object' && 'data' in response ? response.data : response;
  }

  async function list(endpoint: string, cursor?: string, circleId?: string): Promise<MomentPage<Moment>> {
    const params = new URLSearchParams({ limit: String(MOMENT_PAGE_SIZE) });
    if (cursor) params.set('cursor', cursor);
    if (circleId) params.set('circleId', circleId);
    const data = await send<Moment[]>(endpoint + '?' + params.toString());
    const items = Array.isArray(data) ? data : [];
    return {
      items,
      nextCursor: items.length === MOMENT_PAGE_SIZE ? items[items.length - 1]?.id : undefined,
    };
  }

  return {
    feed: (cursor?: string) => list('/moments/feed', cursor),
    mine: (cursor?: string, circleId?: string) => list('/moments/me', cursor, circleId),
    circle: (circleId: string, cursor?: string) => list(`/moments/circle/${circleId}`, cursor),
    create: (input: CreateMomentInput) =>
      send<Moment>('/moments', { method: 'POST', body: JSON.stringify(input) }),
    retryProcessing: (momentId: string) =>
      send<Moment>('/moments/' + encodeURIComponent(momentId) + '/retry-processing', { method: 'POST' }),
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
