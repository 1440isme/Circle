import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, adminBackend, isSameOrigin } from '@/lib/admin-server';

async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const [resource, id, action] = path;
  const size = path.length;
  const method = request.method;
  const validId = Boolean(id && /^[a-z\d_-]{1,80}$/i.test(id));
  const allowed =
    (method === 'GET' && size === 1 && ['session', 'metrics', 'users', 'circles', 'growth', 'support', 'moderation', 'audit-logs'].includes(resource)) ||
    (method === 'POST' && size === 1 && resource === 'users') ||
    (method === 'GET' && size === 2 && ['users', 'circles', 'support', 'moderation'].includes(resource) && validId) ||
    (method === 'PATCH' && size === 3 && resource === 'users' && validId && ['status', 'role'].includes(action)) ||
    (method === 'PATCH' && size === 3 && resource === 'circles' && validId && action === 'status') ||
    (method === 'POST' && size === 3 && resource === 'users' && validId && ['warn', 'revoke-sessions'].includes(action)) ||
    (method === 'POST' && size === 3 && resource === 'support' && validId && ['replies', 'actions'].includes(action)) ||
    (method === 'POST' && size === 3 && resource === 'moderation' && validId && action === 'decisions') ||
    (['GET', 'POST'].includes(method) && size === 2 && resource === 'growth' && id === 'campaigns') ||
    (method === 'PATCH' && size === 3 && resource === 'growth' && id === 'campaigns' && /^[a-z\d_-]{1,80}$/i.test(action)) ||
    (method === 'DELETE' && size === 1 && resource === 'session');
  if (!allowed) return new NextResponse(null, { status: 404 });
  if (method !== 'GET' && !isSameOrigin(request)) return new NextResponse(null, { status: 403 });

  const token = request.cookies.get(ADMIN_COOKIE)?.value;
  if (!token) return new NextResponse(null, { status: 401 });

  try {
    const upstream = await adminBackend(token, path.join('/') + request.nextUrl.search, {
      method,
      body: ['PATCH', 'POST'].includes(method) ? await request.text() : undefined,
    });
    const response = new NextResponse(upstream.body, {
      status: upstream.status,
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
      },
    });
    if ([401, 403].includes(upstream.status) || (method === 'DELETE' && upstream.ok)) {
      response.cookies.delete(ADMIN_COOKIE);
    }
    return response;
  } catch {
    return new NextResponse(null, { status: 503 });
  }
}

export const GET = forward;
export const PATCH = forward;
export const DELETE = forward;

export const POST = forward;
