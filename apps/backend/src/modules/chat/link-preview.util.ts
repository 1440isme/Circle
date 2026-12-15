import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export interface LinkPreviewData {
  url: string;
  domain: string;
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_SIZE = 300;
const MAX_HTML_BYTES = 256 * 1024;
const previewCache = new Map<string, { data: LinkPreviewData | null; expiresAt: number }>();

function isPrivateOrLoopbackIp(ip: string): boolean {
  if (!ip) return true;
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true;
  }
  const v4Match = lower.startsWith('::ffff:') ? lower.slice(7) : lower;
  const parts = v4Match.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b !== undefined && b >= 64 && b <= 127) return true;
  return false;
}

async function isSafePublicUrl(rawUrl: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return null;
  }
  if (isIP(hostname)) {
    return isPrivateOrLoopbackIp(hostname) ? null : parsed;
  }
  try {
    const resolved = await lookup(hostname);
    if (isPrivateOrLoopbackIp(resolved.address)) {
      return null;
    }
  } catch {
    return null;
  }
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .trim();
}

function extractMetaContent(html: string, keys: string[]): string | undefined {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex1 = new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`,
      'i',
    );
    const match1 = html.match(regex1);
    if (match1?.[1]?.trim()) return decodeHtmlEntities(match1[1]);

    const regex2 = new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
      'i',
    );
    const match2 = html.match(regex2);
    if (match2?.[1]?.trim()) return decodeHtmlEntities(match2[1]);
  }
  return undefined;
}

function extractTitleTag(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match?.[1]) return undefined;
  const cleaned = decodeHtmlEntities(match[1].replace(/\s+/g, ' '));
  return cleaned || undefined;
}

export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreviewData | null> {
  const now = Date.now();
  const cached = previewCache.get(rawUrl);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const parsed = await isSafePublicUrl(rawUrl);
  if (!parsed) {
    return null;
  }

  let data: LinkPreviewData | null = null;
  try {
    const response = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(3500),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CircleLinkPreview/1.0)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    });

    if (response.ok) {
      const finalUrl = response.url || parsed.toString();
      const finalSafe = await isSafePublicUrl(finalUrl);
      const contentType = response.headers.get('content-type') || '';
      if (finalSafe && /text\/html|application\/xhtml\+xml/i.test(contentType)) {
        const reader = response.body?.getReader();
        let html = '';
        if (reader) {
          const decoder = new TextDecoder('utf-8', { fatal: false });
          let totalBytes = 0;
          while (totalBytes < MAX_HTML_BYTES) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              totalBytes += value.byteLength;
              html += decoder.decode(value, { stream: true });
              if (html.includes('</head>')) break;
            }
          }
          await reader.cancel().catch(() => {});
        } else {
          html = (await response.text()).slice(0, MAX_HTML_BYTES);
        }

        const title =
          extractMetaContent(html, ['og:title', 'twitter:title']) ||
          extractTitleTag(html);
        const description = extractMetaContent(html, [
          'og:description',
          'twitter:description',
          'description',
        ]);
        const rawImage = extractMetaContent(html, ['og:image', 'twitter:image', 'twitter:image:src']);
        const siteName = extractMetaContent(html, ['og:site_name']);

        let image: string | undefined;
        if (rawImage) {
          try {
            const resolvedImg = new URL(rawImage, finalSafe).toString();
            if (resolvedImg.startsWith('http://') || resolvedImg.startsWith('https://')) {
              image = resolvedImg;
            }
          } catch {
            // Ignore malformed og:image URLs
          }
        }

        if (title || description || image) {
          data = {
            url: parsed.toString(),
            domain: parsed.hostname.replace(/^www\./, ''),
            title: title?.slice(0, 160),
            description: description?.slice(0, 260),
            image,
            siteName: siteName?.slice(0, 80),
          };
        }
      } else {
        await response.body?.cancel().catch(() => {});
      }
    } else {
      await response.body?.cancel().catch(() => {});
    }
  } catch {
    data = null;
  }

  if (previewCache.size >= MAX_CACHE_SIZE) {
    const firstKey = previewCache.keys().next().value;
    if (firstKey) previewCache.delete(firstKey);
  }
  previewCache.set(rawUrl, { data, expiresAt: now + CACHE_TTL_MS });

  return data;
}
