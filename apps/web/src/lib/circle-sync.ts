export interface SyncableCircle {
  id: string;
  role?: unknown;
  name?: unknown;
  avatarUrl?: unknown;
  memberCount?: unknown;
  maxMembers?: unknown;
  isPrivate?: unknown;
  themeColor?: unknown;
}

/**
 * Returns true only when `latest` carries a defined field whose value differs
 * from `activeCircle`. Prevents infinite sync loops when list endpoints omit
 * optional fields such as `maxMembers` that detail/PATCH responses include.
 */
export function hasCircleSyncChanges(
  activeCircle: SyncableCircle,
  latest: SyncableCircle,
): boolean {
  return (
    (latest.role !== undefined && latest.role !== activeCircle.role) ||
    (latest.name !== undefined && latest.name !== activeCircle.name) ||
    (latest.avatarUrl !== undefined && latest.avatarUrl !== activeCircle.avatarUrl) ||
    (latest.memberCount !== undefined && latest.memberCount !== activeCircle.memberCount) ||
    (latest.maxMembers !== undefined && latest.maxMembers !== activeCircle.maxMembers) ||
    (latest.isPrivate !== undefined && latest.isPrivate !== activeCircle.isPrivate) ||
    (latest.themeColor !== undefined && latest.themeColor !== activeCircle.themeColor)
  );
}

/**
 * Merges incoming circle fields into the current active circle while preserving
 * referential equality when no defined field actually changed.
 */
export function mergeActiveCircle<T extends { id: string }>(
  current: T | null,
  incoming: T,
): T {
  if (!current || current.id !== incoming.id) {
    return incoming;
  }
  const currentRecord = current as unknown as Record<string, unknown>;
  const hasChange = Object.entries(incoming).some(
    ([key, value]) => value !== undefined && currentRecord[key] !== value,
  );
  if (!hasChange) {
    return current;
  }
  return { ...current, ...incoming };
}
