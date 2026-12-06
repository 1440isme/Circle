/**
 * Avatar SSOT — one algorithm for default (initials) avatars on Web & Mobile.
 *
 * Rules:
 *  - Uploaded avatar (user or circle) always wins when present.
 *  - Otherwise render initials: single word -> first 2 letters,
 *    multi word -> first letter of first + last word. Always UPPERCASE.
 *  - Empty / missing name -> "?" so the avatar never renders blank.
 */

export const AVATAR_FALLBACK_INITIALS = '?';

export function getAvatarInitials(name?: string | null): string {
  const parts: string[] = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return AVATAR_FALLBACK_INITIALS;
  const chars = (s: string | undefined) => Array.from(s ?? '');
  if (parts.length === 1) {
    return chars(parts[0]).slice(0, 2).join('').toLocaleUpperCase();
  }
  const first = chars(parts[0])[0] ?? '';
  const last = chars(parts[parts.length - 1])[0] ?? '';
  return `${first}${last}`.toLocaleUpperCase() || AVATAR_FALLBACK_INITIALS;
}

/** Returns a trimmed avatar URL or null when the user/circle has no uploaded avatar. */
export function normalizeAvatarUrl(url?: string | null): string | null {
  const trimmed = (url ?? '').trim();
  return trimmed.length > 0 ? trimmed : null;
}
