/**
 * Collab activity log formatting (issue #148).
 *
 * Converts one append-only, per-action activity entry (poll vote, event
 * RSVP, planning sheet change) into the single-line text shown in the
 * shared chat activity-card footer on web and mobile. Keeping the
 * formatter here guarantees both platforms render identical lines.
 */

export interface CollabActivityEntryLike {
  id: string;
  actorUserId?: string | null;
  actorName?: string | null;
  action: string;
  detail?: Record<string, unknown> | null;
  createdAt: string;
}

/**
 * Normalise an activity list to newest-first (issue #245, review of PR
 * #253). Server responses are already sorted, but chat cards can carry an
 * embedded payload written before the ordering change (or by an older
 * client), so every read site that takes the first entry or dedupes by
 * first match must sort defensively instead of trusting the source
 * order. Returns a new array; equal timestamps keep their input order.
 */
export function sortCollabActivityNewestFirst<T extends CollabActivityEntryLike>(
  entries: readonly T[],
): T[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => {
      const byTime = Date.parse(b.entry.createdAt) - Date.parse(a.entry.createdAt);
      return byTime !== 0 ? byTime : a.index - b.index;
    })
    .map(({ entry }) => entry);
}

interface CollabActivityStrings {
  memberDefault?: string;
  meLabel?: string;
  pollVotedLog?: string;
  pollVotedLogMe?: string;
  pollDeadlineChangedLog?: string;
  pollDeadlineRemovedLog?: string;
  eventRsvpLog?: string;
  eventRsvpLogMe?: string;
  eventRsvpYes?: string;
  eventRsvpMaybe?: string;
  eventRsvpNo?: string;
  sheetSharedLog?: string;
  sheetSharedLogMe?: string;
  sheetCellUpdatedLog?: string;
  sheetCellUpdatedLogMe?: string;
  sheetRowAddedLog?: string;
  sheetRowAddedLogMe?: string;
  sheetRowDeletedLog?: string;
  sheetRowDeletedLogMe?: string;
  sheetRenamedLog?: string;
  sheetRenamedLogMe?: string;
  sheetColumnsReorderedLog?: string;
  sheetColumnsReorderedLogMe?: string;
}

export interface FormatCollabActivityOptions {
  /** Full translations object (only the `collab` section is read). */
  t: { collab?: CollabActivityStrings };
  /** Current user's id, used to pick the "You ..." template variants. */
  currentUserId?: string | null;
  /** App locale ('vi' | 'en' | ...), used to format deadline timestamps. */
  locale?: string;
  /** Event title, required to render EVENT_RSVP lines. */
  eventTitle?: string;
}

function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.split(`{${key}}`).join(value),
    template,
  );
}

export function formatCollabActivityText(
  entry: CollabActivityEntryLike,
  options: FormatCollabActivityOptions,
): string | null {
  const collab = options.t.collab ?? {};
  const detail = (entry.detail ?? {}) as Record<string, unknown>;
  const isMe = Boolean(
    entry.actorUserId && options.currentUserId && entry.actorUserId === options.currentUserId,
  );
  const actor = isMe
    ? collab.meLabel ?? ''
    : entry.actorName || collab.memberDefault || '';
  const pick = (other?: string, me?: string) =>
    (isMe ? me || other : other) || undefined;

  switch (entry.action) {
    case 'POLL_VOTED': {
      const template = pick(collab.pollVotedLog, collab.pollVotedLogMe);
      if (!template) return null;
      return fill(template, { actor, option: String(detail.optionText ?? '') });
    }
    case 'POLL_DEADLINE_CHANGED': {
      const deadline = typeof detail.deadline === 'string' ? detail.deadline : null;
      if (!deadline) return collab.pollDeadlineRemovedLog ?? null;
      if (!collab.pollDeadlineChangedLog) return null;
      const formatted = new Intl.DateTimeFormat(options.locale || 'vi', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(deadline));
      return fill(collab.pollDeadlineChangedLog, { deadline: formatted });
    }
    case 'EVENT_RSVP': {
      const template = pick(collab.eventRsvpLog, collab.eventRsvpLogMe);
      if (!template) return null;
      const status = String(detail.status ?? 'YES');
      const statusText =
        status === 'MAYBE'
          ? collab.eventRsvpMaybe ?? ''
          : status === 'NO'
            ? collab.eventRsvpNo ?? ''
            : collab.eventRsvpYes ?? '';
      return fill(template, {
        actor,
        status: statusText,
        title: options.eventTitle ?? '',
      });
    }
    case 'SHEET_SHARED': {
      const template = pick(collab.sheetSharedLog, collab.sheetSharedLogMe);
      if (!template) return null;
      return fill(template, { actor, title: String(detail.title ?? '') });
    }
    case 'SHEET_CELL_UPDATED': {
      const template = pick(collab.sheetCellUpdatedLog, collab.sheetCellUpdatedLogMe);
      if (!template) return null;
      return fill(template, { actor, column: String(detail.columnTitle ?? '') });
    }
    case 'SHEET_ROW_ADDED': {
      const template = pick(collab.sheetRowAddedLog, collab.sheetRowAddedLogMe);
      if (!template) return null;
      return fill(template, { actor });
    }
    case 'SHEET_ROW_DELETED': {
      const template = pick(collab.sheetRowDeletedLog, collab.sheetRowDeletedLogMe);
      if (!template) return null;
      return fill(template, { actor });
    }
    case 'SHEET_RENAMED': {
      const template = pick(collab.sheetRenamedLog, collab.sheetRenamedLogMe);
      if (!template) return null;
      return fill(template, { actor, title: String(detail.title ?? '') });
    }
    case 'SHEET_COLUMNS_REORDERED': {
      const template = pick(collab.sheetColumnsReorderedLog, collab.sheetColumnsReorderedLogMe);
      if (!template) return null;
      return fill(template, { actor });
    }
    default:
      return null;
  }
}

/** Map a list of activity entries to footer lines, dropping unknown actions. */
export function formatCollabActivityLog(
  entries: CollabActivityEntryLike[] | undefined | null,
  options: FormatCollabActivityOptions,
): Array<{ id: string; text: string }> {
  if (!entries?.length) return [];
  const lines: Array<{ id: string; text: string }> = [];
  for (const entry of entries) {
    const text = formatCollabActivityText(entry, options);
    if (text) lines.push({ id: entry.id, text });
  }
  return lines;
}
