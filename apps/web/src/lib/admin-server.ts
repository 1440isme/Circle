import 'server-only';

import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextRequest } from 'next/server';

export const ADMIN_COOKIE = 'circle_admin_session';
export const BACKEND_URL = process.env.CIRCLE_API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function isSameOrigin(request: NextRequest) {
  try {
    const origin = new URL(request.headers.get('origin') ?? '');
    const site = request.headers.get('sec-fetch-site');
    return origin.host === request.headers.get('host') && (!site || site === 'same-origin');
  } catch {
    return false;
  }
}

export function adminBackend(token: string, path: string, options: RequestInit = {}) {
  return fetch(`${BACKEND_URL}/admin/${path}`, {
    ...options,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
}

export const getAdminSession = cache(async (): Promise<{ email: string; id: string } | null> => {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  try {
    const response = await adminBackend(token, 'session');
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
});

export async function requireAdmin(path: string) {
  const session = await getAdminSession();
  if (!session) redirect(`/login?redirect=${encodeURIComponent(path)}`);
  return session;
}
