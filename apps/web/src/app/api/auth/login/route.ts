import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, BACKEND_URL, adminBackend, isSameOrigin } from '@/lib/admin-server';

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const headers = { 'Cache-Control': 'no-store' };
  // The platform edge (Vercel) sets X-Forwarded-For itself and strips
  // client-supplied values, so its first entry is the client IP as observed
  // by the edge. It is asserted to the backend together with the shared
  // proxy secret; without the secret the backend ignores the assertion and
  // records req.ip instead.
  const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const proxySecret = process.env.WEB_LOGIN_PROXY_SECRET;
  try {
    const upstream = await fetch(`${BACKEND_URL}/auth/web-login`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'x-circle-locale': request.headers.get('x-circle-locale') ?? 'vi',
        'user-agent': request.headers.get('user-agent') ?? '',
        ...(clientIp && proxySecret
          ? { 'x-circle-client-ip': clientIp, 'x-circle-proxy-secret': proxySecret }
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
