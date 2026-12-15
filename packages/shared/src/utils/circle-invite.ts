const DEFAULT_INVITE_ORIGIN = 'https://joincircle.live';

/**
 * Extracts and normalizes a Circle invite code from either a raw code
 * or a full invite URL (e.g. https://circle.app/join/ABC123,
 * http://localhost:3000/join?code=ABC123, circle://join/ABC123).
 */
export function extractInviteCode(input: string): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';

  // Match ?code=XXX or &code=XXX in a URL/query string
  const queryMatch = trimmed.match(/[?&]code=([^&#\s]+)/i);
  if (queryMatch?.[1]) {
    try {
      return decodeURIComponent(queryMatch[1]).toUpperCase().replace(/[^A-Z0-9]/g, '');
    } catch {
      return queryMatch[1].toUpperCase().replace(/[^A-Z0-9]/g, '');
    }
  }

  // Match /join/XXX path segment (http(s)://.../join/XXX or circle://join/XXX)
  const pathMatch = trimmed.match(/(?:^|\/)join\/([^/?#\s]+)/i);
  if (pathMatch?.[1]) {
    try {
      return decodeURIComponent(pathMatch[1]).toUpperCase().replace(/[^A-Z0-9]/g, '');
    } catch {
      return pathMatch[1].toUpperCase().replace(/[^A-Z0-9]/g, '');
    }
  }

  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Builds the canonical invite link shared across Web and Mobile:
 * `<origin>/join/<CODE>`.
 */
export function buildCircleInviteLink(code: string, origin?: string): string {
  const cleanCode = extractInviteCode(code);
  const cleanOrigin = __stripEdgeChars((origin || '').trim(), '/') || DEFAULT_INVITE_ORIGIN;
  return cleanCode ? `${cleanOrigin}/join/${cleanCode}` : `${cleanOrigin}/join`;
}

function __stripEdgeChars(value: string, chars: string, leading = false): string {
  let s = 0, e = value.length;
  if (leading) while (s < e && chars.includes(value.charAt(s))) s++;
  while (e > s && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(s, e);
}
