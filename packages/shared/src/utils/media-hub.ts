export const MEDIA_HUB_FILE_TYPES = ['ALL', 'PDF', 'WORD', 'EXCEL', 'CANVA', 'ARCHIVES', 'OTHER'] as const;
export type MediaHubFileType = typeof MEDIA_HUB_FILE_TYPES[number];

export function mediaHubExtension(name?: string | null, url?: string | null) {
  const extension = (value?: string | null) => /\.([a-z0-9]{1,12})$/i.exec(value?.split(/[?#]/)[0] ?? '')?.[1];
  return (extension(name) || extension(url) || 'FILE').toUpperCase();
}

export function mediaHubKind(name?: string | null, url?: string | null): 'image' | 'video' | 'file' {
  if (url?.includes('#asFile=1')) return 'file';
  const ext = mediaHubExtension(name, url);
  if (['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'SVG', 'AVIF', 'HEIC', 'HEIF', 'BMP'].includes(ext)) return 'image';
  if (['MP4', 'WEBM', 'MOV', 'M4V'].includes(ext)) return 'video';
  return 'file';
}

export function matchesMediaHubFileType(type: string, extension: string, name?: string | null, url?: string | null) {
  if (type === 'ALL') return true;
  const isCanva = extension === 'CANVA' || [name, url?.split(/[?#]/)[0]].some((value) => value?.toLowerCase().includes('canva'));
  if (type === 'CANVA') return isCanva;
  const standardType = extension === 'PDF' ? 'PDF'
    : ['DOC', 'DOCX'].includes(extension) ? 'WORD'
    : ['XLS', 'XLSX', 'CSV'].includes(extension) ? 'EXCEL'
    : ['ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(extension) ? 'ARCHIVES'
    : 'OTHER';
  return standardType === type && (type !== 'OTHER' || !isCanva);
}

export function findMediaHubPreview<T extends { id: string }>(items: readonly T[], id: string | null, available = true) {
  return available && id ? items.find((item) => item.id === id) : undefined;
}

export function mediaHubSearchParams(params: {
  tab: string;
  q?: string;
  senderId?: string;
  from?: string;
  to?: string;
  fileType?: string;
  cursor?: string;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  return query.toString();
}

export function mediaHubDateBounds(from?: string, to?: string) {
  const start = from ? new Date(`${from}T00:00:00`) : undefined;
  const end = to ? new Date(`${to}T00:00:00`) : undefined;
  if (end) end.setDate(end.getDate() + 1);
  return {
    from: start && Number.isFinite(start.getTime()) ? start.toISOString() : undefined,
    to: end && Number.isFinite(end.getTime()) ? end.toISOString() : undefined,
  };
}

export function isMediaHubDateWithinRange(dateInput?: string | Date | null, from?: string, to?: string) {
  if (!from && !to) return true;
  if (!dateInput) return false;

  const timestamp = new Date(dateInput).getTime();
  if (!Number.isFinite(timestamp)) return false;

  const bounds = mediaHubDateBounds(from, to);
  if ((from && !bounds.from) || (to && !bounds.to)) return false;
  const lowerBound = bounds.from ? Date.parse(bounds.from) : undefined;
  const upperBound = bounds.to ? Date.parse(bounds.to) : undefined;
  return (lowerBound === undefined || timestamp >= lowerBound)
    && (upperBound === undefined || timestamp < upperBound);
}

export function isMediaHubAccessError(error: unknown) {
  return typeof error === 'object' && error !== null && 'statusCode' in error
    && (error.statusCode === 401 || error.statusCode === 403);
}

export function evictMediaHubAfterAccessError(
  cache: { removeQueries(filters: { queryKey: readonly unknown[] }): void },
  queryKey: readonly unknown[],
  error: unknown,
) {
  if (isMediaHubAccessError(error)) cache.removeQueries({ queryKey });
}

export async function loadVisibleMediaHubPages(
  firstCursor: string,
  load: (cursor: string) => Promise<{ nextCursor: string | null; addedVisibleItem: boolean } | null>,
  maxRequests = 3,
) {
  const requested = new Set<string>();
  let cursor: string | null = firstCursor;
  while (cursor && !requested.has(cursor) && requested.size < maxRequests) {
    requested.add(cursor);
    const page = await load(cursor);
    if (!page || page.addedVisibleItem) return null;
    cursor = page.nextCursor;
  }

  // A repeated cursor cannot make progress, even after a manual retry.
  return cursor && !requested.has(cursor) ? cursor : null;
}
