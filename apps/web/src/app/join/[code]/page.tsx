import type { Metadata } from 'next';
import { extractInviteCode, locales } from '@circle/shared';
import type { CircleInvitePreview } from '@circle/types';
import { JoinCircleByLinkClient } from './JoinCircleByLinkClient';

const API_INTERNAL_URL =
  process.env.CIRCLE_API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000/api/v1';

function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return value.slice(0, end);
}

const APP_ORIGIN = stripTrailingSlashes(process.env.NEXT_PUBLIC_APP_URL || 'https://joincircle.live');

async function fetchInvitePreview(code: string): Promise<CircleInvitePreview | null> {
  if (!code) return null;
  try {
    const res = await fetch(
      `${API_INTERNAL_URL}/circles/invite-preview/${encodeURIComponent(code)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { success?: boolean; data?: CircleInvitePreview };
    return body?.success && body.data ? body.data : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const cleanCode = extractInviteCode(code || '');
  const preview = await fetchInvitePreview(cleanCode);
  const t = locales.vi;

  const title = preview?.name
    ? `${preview.name} · CIRCLE`
    : `${t.circle.joinCircleBtn} · CIRCLE`;
  const description = preview
    ? t.circle.inviteMetaDescription
        .replace('{count}', String(preview.memberCount))
        .replace('{max}', String(preview.maxMembers))
    : t.circle.joinCircleDesc;
  const url = `${APP_ORIGIN}/join/${encodeURIComponent(cleanCode || code || '')}`;
  const images = preview?.avatarUrl ? [{ url: preview.avatarUrl }] : [];

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      siteName: 'CIRCLE',
      ...(images.length > 0 ? { images } : {}),
    },
    twitter: {
      card: images.length > 0 ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(images.length > 0 ? { images: images.map((i) => i.url) } : {}),
    },
  };
}

export default function JoinCircleByLinkPage() {
  return <JoinCircleByLinkClient />;
}
