/** Removes the listed characters from the end of a text, and from its start when `leading` is set. */
export function stripEdgeChars(value: string, chars: string, leading = false): string {
  let start = 0;
  let end = value.length;
  while (leading && start < end && chars.includes(value.charAt(start))) start += 1;
  while (end > start && chars.includes(value.charAt(end - 1))) end -= 1;
  return value.slice(start, end);
}
