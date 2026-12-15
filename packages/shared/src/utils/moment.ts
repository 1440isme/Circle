/**
 * Shared Moment media parsing & detection helpers for Web, Mobile, and Backend.
 */

export interface ParsedMomentPhotoParts {
  mainPart: string;
  pipPart: string | null;
  cornerIndex: number;
}

export function getMomentDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getCurrentMomentStreak(activeDays: ReadonlySet<string>, todayKey: string): Set<string> {
  const [year, month, day] = todayKey.split('-').map(Number);
  const date = new Date(year!, month! - 1, day!);
  const streak = new Set<string>();
  for (let key = todayKey; activeDays.has(key); key = getMomentDayKey(date)) {
    streak.add(key);
    date.setDate(date.getDate() - 1);
  }
  return streak;
}

/**
 * Parses a raw Moment `photoUrl` containing optional `#pip=` and `#corner=` hash metadata,
 * stripping trailing metadata tags (`#lat=`, `#lng=`, `#loc=`, `#addr=`) from both URLs.
 */
export function parseMomentPhotoParts(rawUrl?: string | null): ParsedMomentPhotoParts {
  if (!rawUrl) {
    return { mainPart: '', pipPart: null, cornerIndex: 0 };
  }

  let mainRaw = rawUrl;
  let pipRaw: string | null = null;
  let cornerIndex = 0;

  if (rawUrl.includes('#pip=')) {
    const parts = rawUrl.split('#pip=');
    mainRaw = parts[0] || '';
    const rawPipSection = parts[1] || '';
    let pipSection = rawPipSection;
    try {
      pipSection = decodeURIComponent(rawPipSection);
    } catch {
      pipSection = rawPipSection;
    }
    if (pipSection.includes('#corner=')) {
      const pipSplit = pipSection.split('#corner=');
      pipRaw = pipSplit[0] || '';
      cornerIndex = Number.parseInt(pipSplit[1] || '0', 10) || 0;
    } else {
      pipRaw = pipSection;
    }
  }

  mainRaw = mainRaw.split('#')[0] || '';
  if (pipRaw) {
    pipRaw = pipRaw.split('#')[0] || '';
  }

  return {
    mainPart: mainRaw,
    pipPart: pipRaw || null,
    cornerIndex,
  };
}

/**
 * Determines whether a Moment media item should be rendered as a video.
 */
export function isMomentVideoUrl(url?: string | null, mediaType?: string | null): boolean {
  if (mediaType === 'VIDEO') return true;
  if (!url) return false;
  const normalized = url.toLowerCase();
  return (
    /\.(webm|mp4|mov|m4v)([?#]|$)/.test(normalized) ||
    normalized.startsWith('data:video/') ||
    normalized.includes('/video/')
  );
}

export function getMomentOsmTileUrl(
  lat: number,
  lng: number,
  zoom: number = 15,
  isDark: boolean = false,
  mapboxToken: string = '',
): string {
  if (mapboxToken) {
    const style = isDark ? 'dark-v11' : 'streets-v12';
    return `https://api.mapbox.com/styles/v1/mapbox/${style}/static/pin-s-camera+3b82f6(${lng},${lat})/${lng},${lat},${zoom},0/400x200@2x?access_token=${mapboxToken}`;
  }
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n);
  const cartoStyle = isDark ? 'dark_all' : 'light_all';
  return `https://a.basemaps.cartocdn.com/${cartoStyle}/${zoom}/${x}/${y}@2x.png`;
}

export interface ResolvedMomentLocation {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  staticMapUrl: string;
}

/**
 * Resolves real location metadata for a Moment.
 * Returns `null` when the Moment has no valid GPS coordinates — never fabricates fallback locations.
 */
export function resolveMomentLocationData(
  m: any,
  isDark: boolean = false,
  fallbackCapturedLabel: string = '',
  mapboxToken: string = '',
): ResolvedMomentLocation | null {
  if (!m) return null;

  if (
    m.latitude != null &&
    m.longitude != null &&
    !Number.isNaN(Number(m.latitude)) &&
    !Number.isNaN(Number(m.longitude))
  ) {
    const lat = Number(m.latitude);
    const lng = Number(m.longitude);
    const coordsLabel = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    const name = m.locationName?.trim() || m.address?.trim() || fallbackCapturedLabel || coordsLabel;
    const address = m.address?.trim() || m.locationName?.trim() || coordsLabel;
    return {
      id: m.id || 'loc',
      name,
      address,
      lat,
      lng,
      staticMapUrl: getMomentOsmTileUrl(lat, lng, 15, isDark, mapboxToken),
    };
  }

  const rawUrl = m.photoUrl || m.imageUrl || m.mediaUrl || '';
  const latMatch = rawUrl.match(/#lat=([\d.-]+)/);
  const lngMatch = rawUrl.match(/#lng=([\d.-]+)/);
  const locMatch = rawUrl.match(/#loc=([^#]+)/);
  const addrMatch = rawUrl.match(/#addr=([^#]+)/);

  if (latMatch && lngMatch) {
    const lat = Number.parseFloat(latMatch[1]!);
    const lng = Number.parseFloat(lngMatch[1]!);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      const coordsLabel = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      const name = locMatch ? decodeURIComponent(locMatch[1]!) : fallbackCapturedLabel || coordsLabel;
      const address = addrMatch ? decodeURIComponent(addrMatch[1]!) : coordsLabel;
      return {
        id: m.id || 'loc',
        name,
        address,
        lat,
        lng,
        staticMapUrl: getMomentOsmTileUrl(lat, lng, 15, isDark, mapboxToken),
      };
    }
  }

  return null;
}

export function buildMomentCaption(
  caption: string,
  author: string | null | undefined,
  labels: { photoReplyPrefix: string; replyToAuthorPrefix: string },
): string | undefined {
  const text = caption.trim();
  if (!author) return text || undefined;
  if (!text) return labels.replyToAuthorPrefix.replace('{author}', () => author);
  return labels.photoReplyPrefix.replace(/\{(author|caption)\}/g, (_, field) =>
    field === 'author' ? author : text,
  );
}
