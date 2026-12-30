import { AppState } from 'react-native';
import { ApiError, mobileApiRequest } from './api';
import { getJsonCache, setJsonCache } from './storage';
import { subscribeSocketConnection } from './socket';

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

async function replaceOutboxItem(id: string, next: OfflineOutboxMutation | null): Promise<void> {
  // Read again on every change: the member can queue something new while earlier items are sent.
  const current = await loadOutbox();
  await saveOutbox(current.flatMap((item) => (item.id !== id ? [item] : next ? [next] : [])));
}

async function flushOfflineOutbox(): Promise<void> {
  if (isFlushing) return;
  isFlushing = true;
  try {
    for (const item of [...(await loadOutbox())]) {
      try {
        await executeOutboxItem(item);
        await replaceOutboxItem(item.id, null);
      } catch (error) {
        const attempted = { ...item, attempts: item.attempts + 1 };
        if (isNetworkOrOfflineError(error)) {
          await replaceOutboxItem(item.id, attempted);
          return;
        }
        const status = error instanceof ApiError ? error.statusCode : 0;
        const canRetry = (status === 429 || status >= 500) && attempted.attempts < MAX_OUTBOX_ATTEMPTS;
        // A change that the server rejects for good is dropped, so it cannot block the ones behind it.
        await replaceOutboxItem(item.id, canRetry ? attempted : null);
      }
    }
  } finally {
    isFlushing = false;
  }
}

/** Pending changes belong to the account that made them and must never be sent by the next one. */
export async function clearOfflineOutbox(): Promise<void> {
  await saveOutbox([]);
}

/**
 * Automatically flushes persisted offline mutations when the app returns to foreground
 * or when the Socket.IO connection reconnects. Idempotent.
 */
export function initOfflineOutboxAutoFlush(): void {
  if (autoFlushInitialized) return;
  autoFlushInitialized = true;

  AppState.addEventListener('change', (state) => {
    if (state === 'active') void flushOfflineOutbox();
  });
  // Follows every connection, including the first one after a later sign-in.
  subscribeSocketConnection((isConnected) => {
    if (isConnected) void flushOfflineOutbox();
  });
}
