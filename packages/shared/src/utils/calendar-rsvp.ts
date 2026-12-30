import { EventRsvpStatus } from '@circle/types';
import { sortCollabActivityNewestFirst, type CollabActivityEntryLike } from '../planning/activity-log';

export interface CalendarRsvpLike {
  userId?: string | null;
  status: EventRsvpStatus | string;
  occurrenceDate?: string | null;
  updatedAt?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  user?: {
    id?: string | null;
    email?: string | null;
    profile?: {
      displayName?: string | null;
      avatarUrl?: string | null;
    } | null;
  } | null;
  member?: {
    userId?: string | null;
    user?: {
      id?: string | null;
      email?: string | null;
      profile?: {
        displayName?: string | null;
        avatarUrl?: string | null;
      } | null;
    } | null;
  } | null;
}

export interface CalendarRsvpSummaryUser {
  userId: string;
  status: EventRsvpStatus;
  displayName?: string;
  avatarUrl?: string | null;
}

export interface CalendarRsvpSummary {
  yesCount: number;
  noCount: number;
  maybeCount: number;
  userRsvps: CalendarRsvpSummaryUser[];
}

function resolveUserId(entry: CalendarRsvpLike): string {
  return (
    (typeof entry.userId === 'string' && entry.userId) ||
    (typeof entry.user?.id === 'string' && entry.user.id) ||
    (typeof entry.member?.userId === 'string' && entry.member.userId) ||
    (typeof entry.member?.user?.id === 'string' && entry.member.user.id) ||
    ''
  );
}

function resolveDisplayName(entry: CalendarRsvpLike, fallback?: string): string | undefined {
  const user = entry.user ?? entry.member?.user;
  return (
    (typeof user?.profile?.displayName === 'string' && user.profile.displayName) ||
    (typeof entry.displayName === 'string' && entry.displayName) ||
    (typeof user?.email === 'string' && user.email.split('@')[0]) ||
    fallback
  );
}

function resolveAvatarUrl(entry: CalendarRsvpLike): string | null {
  const user = entry.user ?? entry.member?.user;
  return (
    (typeof user?.profile?.avatarUrl === 'string' && user.profile.avatarUrl) ||
    (typeof entry.avatarUrl === 'string' && entry.avatarUrl) ||
    null
  );
}

function toTimestampMs(iso?: string | null): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Summarizes an event's RSVP rows for a single occurrence, deduplicating by user
 * (preferring an exact occurrenceDate match, then the newest updatedAt).
 */
export function summarizeCalendarEventRsvps(
  rsvps: readonly CalendarRsvpLike[] | null | undefined,
  occurrenceDate?: string | null,
  fallbackMemberLabel?: string,
): CalendarRsvpSummary {
  if (!Array.isArray(rsvps) || rsvps.length === 0) {
    return { yesCount: 0, noCount: 0, maybeCount: 0, userRsvps: [] };
  }

  const filtered = occurrenceDate
    ? rsvps.filter((entry) => !entry.occurrenceDate || entry.occurrenceDate === occurrenceDate)
    : rsvps;

  const byUser = new Map<string, { entry: CalendarRsvpLike; exact: boolean; timeMs: number }>();
  const anonymous: CalendarRsvpLike[] = [];

  for (const entry of filtered) {
    if (!entry || typeof entry !== 'object') continue;
    const userId = resolveUserId(entry);
    if (!userId) {
      anonymous.push(entry);
      continue;
    }
    const exact = Boolean(occurrenceDate && entry.occurrenceDate === occurrenceDate);
    const timeMs = toTimestampMs(entry.updatedAt);
    const prev = byUser.get(userId);
    if (
      !prev ||
      (exact && !prev.exact) ||
      (exact === prev.exact && timeMs >= prev.timeMs)
    ) {
      byUser.set(userId, { entry, exact, timeMs });
    }
  }

  let yesCount = 0;
  let noCount = 0;
  let maybeCount = 0;
  const userRsvps: CalendarRsvpSummaryUser[] = [];

  const allEntries = [
    ...Array.from(byUser.values(), ({ entry }) => entry),
    ...anonymous,
  ];

  for (const entry of allEntries) {
    const status = entry.status as EventRsvpStatus;
    if (status === EventRsvpStatus.YES) yesCount += 1;
    else if (status === EventRsvpStatus.NO) noCount += 1;
    else if (status === EventRsvpStatus.MAYBE) maybeCount += 1;
    else continue;

    userRsvps.push({
      userId: resolveUserId(entry),
      status,
      displayName: resolveDisplayName(entry, fallbackMemberLabel),
      avatarUrl: resolveAvatarUrl(entry),
    });
  }

  return { yesCount, noCount, maybeCount, userRsvps };
}

/**
 * Deterministic signature covering every RSVP's user, occurrence and status.
 * Used to detect in-place status flips (e.g. NO -> YES) where array length is unchanged.
 */
export function getCalendarRsvpSignature(
  rsvps: readonly CalendarRsvpLike[] | null | undefined,
): string {
  if (!Array.isArray(rsvps) || rsvps.length === 0) return '';
  return rsvps
    .map((entry) => `${resolveUserId(entry)}|${entry.occurrenceDate ?? ''}|${entry.status}`)
    .sort((a, b) => a.localeCompare(b))
    .join(';');
}

export type CalendarEventActionType =
  | 'CREATED'
  | 'UPDATED'
  | 'CANCELLED'
  | 'DELETED'
  | 'RSVP_UPDATED';

export interface CalendarEventActionState {
  type: CalendarEventActionType;
  actorName?: string;
  actorUserId?: string;
  rsvpStatus?: EventRsvpStatus;
}

export interface CalendarEventPayloadLike {
  action?: string;
  latestAction?: string;
  isCancelled?: boolean;
  creatorName?: string;
  lastActorName?: string;
  lastActorUserId?: string;
  lastRsvpStatus?: EventRsvpStatus;
}

export function getCalendarEventActionType(
  raw: CalendarEventPayloadLike | null | undefined,
): CalendarEventActionType {
  if (raw?.action === 'DELETED' || raw?.latestAction === 'DELETED') return 'DELETED';
  if (raw?.isCancelled || raw?.action === 'CANCELLED' || raw?.latestAction === 'CANCELLED') {
    return 'CANCELLED';
  }
  const act = raw?.latestAction || raw?.action;
  if (act === 'UPDATED') return 'UPDATED';
  if (act === 'RSVP_UPDATED') return 'RSVP_UPDATED';
  return 'CREATED';
}

export function resolveCalendarEventLastAction(options: {
  payload: CalendarEventPayloadLike | null | undefined;
  liveAction?: CalendarEventActionState;
  activity?: readonly CollabActivityEntryLike[] | null;
  senderDisplayName?: string;
  isSenderMe?: boolean;
  currentUserId?: string;
  fallbackMemberLabel?: string;
}): CalendarEventActionState {
  const {
    payload,
    liveAction,
    activity,
    senderDisplayName,
    isSenderMe,
    currentUserId,
    fallbackMemberLabel,
  } = options;
  const baseType = getCalendarEventActionType(payload);
  const fallbackActor = payload?.lastActorName || senderDisplayName || payload?.creatorName;

  if (baseType === 'DELETED' || baseType === 'CANCELLED') {
    return {
      type: baseType,
      actorName: fallbackActor,
      actorUserId: payload?.lastActorUserId,
      rsvpStatus: payload?.lastRsvpStatus,
    };
  }
  if (liveAction) return liveAction;

  if (activity?.length) {
    const latest = sortCollabActivityNewestFirst(activity)[0];
    const status = (latest?.detail as { status?: EventRsvpStatus } | null)?.status;
    if (latest?.action === 'EVENT_RSVP' && status) {
      return {
        type: 'RSVP_UPDATED',
        actorName: latest.actorName || fallbackMemberLabel,
        actorUserId: latest.actorUserId ?? undefined,
        rsvpStatus: status,
      };
    }
  }

  return {
    type: baseType,
    actorName: fallbackActor,
    actorUserId:
      payload?.lastActorUserId || (isSenderMe && baseType === 'CREATED' ? currentUserId : undefined),
    rsvpStatus: payload?.lastRsvpStatus,
  };
}

/**
 * Applies an optimistic RSVP selection for the current user and recomputes counts.
 */
export function applyOptimisticCalendarRsvp(
  prevUsers: readonly CalendarRsvpSummaryUser[] | null | undefined,
  nextEntry: CalendarRsvpSummaryUser,
): CalendarRsvpSummary {
  const filtered = (prevUsers ?? []).filter(
    (entry) => !nextEntry.userId || entry.userId !== nextEntry.userId,
  );
  const userRsvps = [...filtered, nextEntry];
  let yesCount = 0;
  let maybeCount = 0;
  let noCount = 0;
  for (const entry of userRsvps) {
    if (entry.status === EventRsvpStatus.YES) yesCount += 1;
    else if (entry.status === EventRsvpStatus.MAYBE) maybeCount += 1;
    else if (entry.status === EventRsvpStatus.NO) noCount += 1;
  }
  return { yesCount, maybeCount, noCount, userRsvps };
}
