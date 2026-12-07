import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, BACKEND_URL, adminBackend, isSameOrigin } from '@/lib/admin-server';

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const upstream = await fetch(`${BACKEND_URL}/auth/web-login`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'x-circle-locale': request.headers.get('x-circle-locale') ?? 'vi',
        'user-agent': request.headers.get('user-agent') ?? '',
        // Forward the real client IP chain so the backend (trust proxy)
        // records the user's IP on the session instead of this server's.
        ...(request.headers.get('x-forwarded-for')
          ? { 'x-forwarded-for': request.headers.get('x-forwarded-for')! }
          : {}),
        ...(request.headers.get('x-real-ip')
          ? { 'x-real-ip': request.headers.get('x-real-ip')! }
          : {}),
      },
      body: await request.text(),
    });
    const body = await upstream.json();
    if (!upstream.ok) return NextResponse.json(body, { status: upstream.status, headers });

    const previousToken = request.cookies.get(ADMIN_COOKIE)?.value;
    if (previousToken) {
      const previous = await adminBackend(previousToken, 'session', { method: 'DELETE' });
      if (!previous.ok && ![401, 403].includes(previous.status)) {
        return NextResponse.json({}, { status: 503, headers });
      }
    }
    const admin = body.data?.admin === true;
    const response = NextResponse.json(admin ? { data: { admin: true } } : body, { headers });
    response.cookies.set(ADMIN_COOKIE, admin ? body.data.accessToken : '', {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production' && !/^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$/.test(request.headers.get('host') ?? ''),
      path: '/',
      maxAge: admin ? body.data.expiresIn : 0,
    });
    return response;
  } catch {
    return NextResponse.json({}, { status: 503, headers });
  }
}
