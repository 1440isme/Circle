import { AppState } from 'react-native';
import { ApiError, mobileApiRequest } from './api';
import { getJsonCache, setJsonCache } from './storage';
import { getMobileSocket } from './socket';

const OFFLINE_OUTBOX_KEY = 'circle_offline_outbox_v1';
const MAX_OUTBOX_ITEMS = 50;
const MAX_OUTBOX_ATTEMPTS = 5;

export type OfflineOutboxMutation =
  | {
      id: string;
      kind: 'chat_message';
      channelId: string;
      payload: Record<string, unknown>;
      createdAt: number;
      attempts: number;
    }
  | {
      id: string;
      kind: 'event_rsvp';
      circleId: string;
      eventId: string;
      payload: Record<string, unknown>;
      createdAt: number;
      attempts: number;
    }
  | {
      id: string;
      kind: 'poll_vote';
      circleId: string;
      pollId: string;
      payload: Record<string, unknown>;
      createdAt: number;
      attempts: number;
    };

export type NewOfflineOutboxMutation =
  | {
      kind: 'chat_message';
      channelId: string;
      payload: Record<string, unknown>;
    }
  | {
      kind: 'event_rsvp';
      circleId: string;
      eventId: string;
      payload: Record<string, unknown>;
    }
  | {
      kind: 'poll_vote';
      circleId: string;
      pollId: string;
      payload: Record<string, unknown>;
    };

let inMemoryOutbox: OfflineOutboxMutation[] | null = null;
let isFlushing = false;
let autoFlushInitialized = false;
const flushListeners = new Set<(flushed: OfflineOutboxMutation[]) => void>();

export function isNetworkOrOfflineError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.statusCode === 0 || error.statusCode === 408;
  }
  if (error && typeof error === 'object' && 'statusCode' in error) {
    const code = (error as { statusCode?: number }).statusCode;
    return code === 0 || code === 408;
  }
  if (error instanceof TypeError) {
    return true;
  }
  return false;
}

async function loadOutbox(): Promise<OfflineOutboxMutation[]> {
  if (inMemoryOutbox !== null) {
    return inMemoryOutbox;
  }
  const stored = await getJsonCache<OfflineOutboxMutation[]>(OFFLINE_OUTBOX_KEY);
  inMemoryOutbox = Array.isArray(stored) ? stored : [];
  return inMemoryOutbox;
}

async function saveOutbox(items: OfflineOutboxMutation[]): Promise<void> {
  const trimmed = items.slice(-MAX_OUTBOX_ITEMS);
  inMemoryOutbox = trimmed;
  await setJsonCache(OFFLINE_OUTBOX_KEY, trimmed);
}

export async function getOfflineOutbox(): Promise<OfflineOutboxMutation[]> {
  const list = await loadOutbox();
  return [...list];
}

export async function enqueueOfflineMutation(
  mutation: NewOfflineOutboxMutation,
): Promise<OfflineOutboxMutation> {
  const current = await loadOutbox();
  const entry: OfflineOutboxMutation = {
    ...mutation,
    id: `outbox_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    attempts: 0,
  };

  // Deduplicate idempotent mutations (latest RSVP for an event, latest vote for a poll)
  const filtered = current.filter((item) => {
    if (entry.kind === 'event_rsvp' && item.kind === 'event_rsvp') {
      return !(item.circleId === entry.circleId && item.eventId === entry.eventId);
    }
    if (entry.kind === 'poll_vote' && item.kind === 'poll_vote') {
      return !(item.circleId === entry.circleId && item.pollId === entry.pollId);
    }
    return true;
  });

  await saveOutbox([...filtered, entry]);
  return entry;
}

async function executeOutboxItem(item: OfflineOutboxMutation): Promise<void> {
  if (item.kind === 'chat_message') {
    await mobileApiRequest(`/channels/${item.channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify(item.payload),
    });
    return;
  }
  if (item.kind === 'event_rsvp') {
    await mobileApiRequest(`/circles/${item.circleId}/calendar-events/${item.eventId}/rsvp`, {
      method: 'POST',
      body: JSON.stringify(item.payload),
    });
    return;
  }
  if (item.kind === 'poll_vote') {
    await mobileApiRequest(`/circles/${item.circleId}/polls/${item.pollId}/vote`, {
      method: 'POST',
      body: JSON.stringify(item.payload),
    });
  }
}

export async function flushOfflineOutbox(): Promise<OfflineOutboxMutation[]> {
  if (isFlushing) return [];
  isFlushing = true;

  const flushed: OfflineOutboxMutation[] = [];
  try {
    const queue = await loadOutbox();
    if (queue.length === 0) return [];

    const remaining: OfflineOutboxMutation[] = [];

    for (let i = 0; i < queue.length; i += 1) {
      const item = queue[i];
      try {
        await executeOutboxItem(item);
        flushed.push(item);
      } catch (err) {
        if (isNetworkOrOfflineError(err)) {
          // Stop flushing further items while offline; preserve order for remaining items
          remaining.push({ ...item, attempts: item.attempts + 1 }, ...queue.slice(i + 1));
          break;
        }
        const status = err instanceof ApiError ? err.statusCode : 0;
        const isRetryableServerError = status === 429 || status >= 500;
        if (isRetryableServerError && item.attempts + 1 < MAX_OUTBOX_ATTEMPTS) {
          remaining.push({ ...item, attempts: item.attempts + 1 });
        }
        // Permanent 4xx errors (other than 408/429) are dropped to avoid poisoning the queue
      }
    }

    await saveOutbox(remaining);

    if (flushed.length > 0) {
      flushListeners.forEach((listener) => {
        try {
          listener(flushed);
        } catch (err) {
          console.warn('Offline outbox flush listener failed:', err);
        }
      });
    }

    return flushed;
  } finally {
    isFlushing = false;
  }
}

export function onOfflineOutboxFlushed(
  listener: (flushed: OfflineOutboxMutation[]) => void,
): () => void {
  flushListeners.add(listener);
  return () => {
    flushListeners.delete(listener);
  };
}

/**
 * Automatically flushes persisted offline mutations when the app returns to foreground
 * or when the Socket.IO connection reconnects. Idempotent.
 */
export function initOfflineOutboxAutoFlush(): void {
  if (autoFlushInitialized) return;
  autoFlushInitialized = true;

  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void flushOfflineOutbox();
    }
  });

  void getMobileSocket()
    .then((socket) => {
      if (!socket) return;
      socket.on('connect', () => {
        void flushOfflineOutbox();
      });
    })
    .catch(() => {});
}
