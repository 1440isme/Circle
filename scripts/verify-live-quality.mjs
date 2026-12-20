#!/usr/bin/env node
/**
 * Platform-Wide Live Quality Gate — CIRCLE (Modules 01–09 + Web SSR)
 *
 * Zero-mock integration verification against the live running stack:
 * - Real NestJS HTTP pipeline (Guards, Interceptors, Pipes, Filters)
 * - Real PostgreSQL database (read-only queries, zero mutations left behind)
 * - Real Redis session revocation store (cleans up keys in finally)
 * - Real Next.js SSR routes & security headers
 *
 * Usage:
 *   node scripts/verify-live-quality.mjs
 */
import path from 'node:path';
import { createRequire } from 'node:module';

const backendRequire = createRequire(path.resolve('apps/backend/package.json'));
const jwt = backendRequire('jsonwebtoken');
const Redis = backendRequire('ioredis');
const { PrismaClient } = backendRequire('@prisma/client');
backendRequire('dotenv').config({ path: path.resolve('apps/backend/.env') });

const API_BASE = process.env.QA_API_URL || 'http://localhost:4000/api/v1';
const WEB_BASE = process.env.QA_WEB_URL || 'http://localhost:3000';

const results = [];
let currentSection = '';

function section(title) {
  currentSection = title;
  console.log(`\n=== ${title} ===`);
}

function check(name, ok, detail = '') {
  results.push({ section: currentSection, name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`);
}

async function checkEtagRoundTrip(label, url, token) {
  const r1 = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const etag = r1.headers.get('etag');
  if (r1.status !== 200) {
    check(`${label} (200 + ETag 304)`, false, `initial status=${r1.status}`);
    return r1;
  }
  if (!etag) {
    check(`${label} (200 + ETag 304)`, false, 'missing ETag header');
    return r1;
  }
  const r2 = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, 'If-None-Match': etag },
  });
  check(
    `${label} (200 + ETag 304)`,
    r2.status === 304,
    `r1=${r1.status} r2=${r2.status}`,
  );
  return r1;
}

async function run() {
  // =========================================================================
  // 0. Health & Infrastructure
  // =========================================================================
  section('0. Infrastructure & Health');
  const healthRes = await fetch(`${API_BASE}/health`);
  const healthJson = await healthRes.json();
  check(
    'Backend health reports DB up & Redis up',
    healthRes.status === 200 && healthJson.database === 'up' && healthJson.redis === 'up',
    `status=${healthRes.status} db=${healthJson.database} redis=${healthJson.redis}`,
  );
  check(
    'Security header X-Content-Type-Options: nosniff present',
    healthRes.headers.get('x-content-type-options') === 'nosniff',
  );

  // =========================================================================
  // 1. Auth, Guards & Security (Module 01)
  // =========================================================================
  section('1. Auth, Guards & Security');
  for (const [method, endpoint, body] of [
    ['GET', '/auth/me', undefined],
    ['GET', '/auth/sessions', undefined],
    ['GET', '/circles', undefined],
    ['GET', '/circles/home-summary', undefined],
    ['POST', '/circles/join', { inviteCode: 'DEMOADMIN0' }],
    ['POST', '/circles/fake-id/mark-seen', { scope: 'chat' }],
    ['GET', '/notifications', undefined],
    ['GET', '/notifications/unread-count', undefined],
    ['GET', '/calls/ice-servers', undefined],
    ['GET', '/admin/metrics', undefined],
  ]) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    check(
      `Unauth ${method} ${endpoint} rejected (401)`,
      res.status === 401,
      `status=${res.status}`,
    );
  }

  const tampered = await fetch(`${API_BASE}/auth/me`, {
    headers: { Authorization: 'Bearer invalid.tampered.jwt' },
  });
  check('Tampered JWT rejected (401)', tampered.status === 401, `status=${tampered.status}`);

  const prisma = new PrismaClient();
  const secret = process.env.JWT_ACCESS_SECRET;
  const user = await prisma.user.findFirst({
    where: { suspendedAt: null, deletedAt: null, globalRole: 'USER' },
    select: { id: true, email: true, globalRole: true, sessionsValidAfter: true },
  });

  if (!user || !secret) {
    check('Prerequisites: active USER + JWT_ACCESS_SECRET present', false);
    await prisma.$disconnect();
    process.exit(1);
  }

  const jtiActive = `qa-active-${Date.now()}`;
  const jtiRevoked = `qa-revoked-${Date.now()}`;
  const payload = {
    sub: user.id,
    email: user.email,
    globalRole: user.globalRole,
    sessionRevision: user.sessionsValidAfter?.getTime(),
  };
  const activeToken = jwt.sign(payload, secret, { expiresIn: '5m', jwtid: jtiActive });
  const revokedToken = jwt.sign(payload, secret, { expiresIn: '5m', jwtid: jtiRevoked });

  const meRes = await fetch(`${API_BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${activeToken}` },
  });
  const meJson = await meRes.json();
  const meStr = JSON.stringify(meJson);
  check(
    'GET /auth/me returns 200 without leaking secrets/passwordHash',
    meRes.status === 200 && !meStr.includes('passwordHash') && !meStr.includes('refreshToken'),
    `status=${meRes.status}`,
  );

  const sessionsRes = await fetch(`${API_BASE}/auth/sessions`, {
    headers: { Authorization: `Bearer ${activeToken}` },
  });
  const sessionsJson = await sessionsRes.json();
  const sessionsStr = JSON.stringify(sessionsJson);
  check(
    'GET /auth/sessions returns 200 without leaking tokenHash',
    sessionsRes.status === 200 && !sessionsStr.includes('tokenHash'),
    `status=${sessionsRes.status}`,
  );

  const adminAttempt = await fetch(`${API_BASE}/admin/metrics`, {
    headers: { Authorization: `Bearer ${activeToken}` },
  });
  check(
    'Regular USER JWT denied on admin endpoint (401/403)',
    adminAttempt.status === 401 || adminAttempt.status === 403,
    `status=${adminAttempt.status}`,
  );

  const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
  try {
    const preRevoke = await fetch(`${API_BASE}/circles/home-summary`, {
      headers: { Authorization: `Bearer ${revokedToken}` },
    });
    check('Token accepted before single-session revocation (200)', preRevoke.status === 200, `status=${preRevoke.status}`);

    await redis.set(`session:revocation:${jtiRevoked}`, '1', 'EX', 60);

    const postRevoke = await fetch(`${API_BASE}/circles/home-summary`, {
      headers: { Authorization: `Bearer ${revokedToken}` },
    });
    check('Revoked session rejected IMMEDIATELY via Redis (401)', postRevoke.status === 401, `status=${postRevoke.status}`);

    const sibling = await fetch(`${API_BASE}/circles/home-summary`, {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    check('Sibling active session remains valid (200)', sibling.status === 200, `status=${sibling.status}`);

    // =========================================================================
    // 2. Circles, Invitations & Cross-Tenant RBAC (Modules 02 & 03)
    // =========================================================================
    section('2. Circles, Invitations & Cross-Tenant RBAC');
    const pubPreview = await fetch(`${API_BASE}/circles/invite-preview/DEMOADMIN0`);
    const pubPreviewJson = await pubPreview.json();
    check(
      'Anonymous invite preview returns 200 without circleId leak',
      pubPreview.status === 200 && Boolean(pubPreviewJson.data?.name) && !('circleId' in (pubPreviewJson.data || {})),
      `keys=${Object.keys(pubPreviewJson.data || {}).join(',')}`,
    );

    const missingPreview = await fetch(`${API_BASE}/circles/invite-preview/DOESNOTEXIST99`);
    check('Invalid invite preview returns 404 (not 401)', missingPreview.status === 404, `status=${missingPreview.status}`);

    await checkEtagRoundTrip('GET /circles', `${API_BASE}/circles`, activeToken);
    const summaryRes = await checkEtagRoundTrip('GET /circles/home-summary', `${API_BASE}/circles/home-summary`, activeToken);
    const summaryJson = await summaryRes.json();
    const firstCircle = summaryJson.data?.circles?.[0];
    if (firstCircle) {
      check(
        'home-summary exposes numeric unreadChatCount & unreadMomentCount',
        typeof firstCircle.unreadChatCount === 'number' && typeof firstCircle.unreadMomentCount === 'number',
        JSON.stringify({ chat: firstCircle.unreadChatCount, moments: firstCircle.unreadMomentCount }),
      );
    }

    const myMembership = await prisma.circleMember.findFirst({
      where: { userId: user.id, status: 'ACTIVE' },
      select: { circleId: true },
    });
    const foreignCircle = await prisma.circle.findFirst({
      where: {
        deletedAt: null,
        members: { none: { userId: user.id, status: 'ACTIVE' } },
      },
      select: { id: true, inviteCode: true },
    });

    if (foreignCircle) {
      const fDetail = await fetch(`${API_BASE}/circles/${foreignCircle.id}`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      check('Non-member cannot read foreign circle details (403/404)', fDetail.status === 403 || fDetail.status === 404, `status=${fDetail.status}`);

      const fMembers = await fetch(`${API_BASE}/circles/${foreignCircle.id}/members`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      check('Non-member cannot read foreign circle members (403/404)', fMembers.status === 403 || fMembers.status === 404, `status=${fMembers.status}`);

      const fAlbums = await fetch(`${API_BASE}/circles/${foreignCircle.id}/albums`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      check('Non-member cannot read foreign circle albums (403/404)', fAlbums.status === 403 || fAlbums.status === 404, `status=${fAlbums.status}`);

      const fMoments = await fetch(`${API_BASE}/moments/circle/${foreignCircle.id}`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      check('Non-member cannot read foreign circle moments (403/404)', fMoments.status === 403 || fMoments.status === 404, `status=${fMoments.status}`);
    }

    // =========================================================================
    // 3. Moments (Module 04)
    // =========================================================================
    section('3. Moments');
    const myMoments = await fetch(`${API_BASE}/moments/me`, {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    check('GET /moments/me returns 200', myMoments.status === 200, `status=${myMoments.status}`);

    if (myMembership) {
      const cMoments = await fetch(`${API_BASE}/moments/circle/${myMembership.circleId}`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      check('GET /moments/circle/:id returns 200 for active member', cMoments.status === 200, `status=${cMoments.status}`);

      // =========================================================================
      // 4. Chat & Search (Module 05)
      // =========================================================================
      section('4. Group Chat & Search');
      const channel = await prisma.channel.findFirst({
        where: { circleId: myMembership.circleId },
        select: { id: true },
      });
      if (channel) {
        const msgs = await fetch(`${API_BASE}/channels/${channel.id}/messages?limit=10`, {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        check('GET /channels/:id/messages returns 200', msgs.status === 200, `status=${msgs.status}`);

        const pins = await fetch(`${API_BASE}/channels/${channel.id}/pins`, {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        check('GET /channels/:id/pins returns 200', pins.status === 200, `status=${pins.status}`);

        for (const prefix of ['LOCATION_PIN', 'GROUP_POLL', 'LIVE_WHEEL', 'PLANNING_SHEET', 'CALENDAR_EVENT']) {
          const sr = await fetch(`${API_BASE}/channels/${channel.id}/messages/search?q=${prefix}`, {
            headers: { Authorization: `Bearer ${activeToken}` },
          });
          const sj = await sr.json();
          const count = (sj.data?.items || sj.data?.messages || []).length;
          check(`Message search excludes ${prefix} UI cards`, sr.status === 200 && count === 0, `count=${count}`);
        }
      }

      // =========================================================================
      // 5. Voice & Video Calls (Module 06)
      // =========================================================================
      section('5. Voice & Video Calls');
      const iceRes = await fetch(`${API_BASE}/calls/ice-servers`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      check('GET /calls/ice-servers returns 200 for authenticated user', iceRes.status === 200, `status=${iceRes.status}`);

      // =========================================================================
      // 6. Circle Collaboration Tools + ETag 304 (Module 07)
      // =========================================================================
      section('6. Circle Collaboration Tools & ETag Caching');
      const cid = myMembership.circleId;
      await checkEtagRoundTrip('GET /circles/:id/albums', `${API_BASE}/circles/${cid}/albums`, activeToken);
      await checkEtagRoundTrip('GET /circles/:id/media-hub', `${API_BASE}/circles/${cid}/media-hub`, activeToken);
      await checkEtagRoundTrip('GET /circles/:id/calendar-events/upcoming', `${API_BASE}/circles/${cid}/calendar-events/upcoming`, activeToken);
      await checkEtagRoundTrip('GET /circles/:id/planning-sheets', `${API_BASE}/circles/${cid}/planning-sheets`, activeToken);
      await checkEtagRoundTrip('GET /circles/:id/polls', `${API_BASE}/circles/${cid}/polls`, activeToken);
      await checkEtagRoundTrip('GET /circles/:id/wheels', `${API_BASE}/circles/${cid}/wheels`, activeToken);
      await checkEtagRoundTrip('GET /circles/:id/anonymous-posts/page', `${API_BASE}/circles/${cid}/anonymous-posts/page`, activeToken);

      const locRes = await fetch(`${API_BASE}/circles/${cid}/live-locations`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      check('GET /circles/:id/live-locations returns 200', locRes.status === 200, `status=${locRes.status}`);
    }

    // =========================================================================
    // 7. Notifications (Module 08)
    // =========================================================================
    section('7. Notifications');
    const notifRes = await fetch(`${API_BASE}/notifications?limit=50`, {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    const notifJson = await notifRes.json();
    const leakedTypes = (notifJson.data || []).filter((n) => n.type === 'CHAT_MESSAGE' || n.type === 'MOMENT_NEW').length;
    check('System notifications exclude CHAT_MESSAGE & MOMENT_NEW', notifRes.status === 200 && leakedTypes === 0, `leaked=${leakedTypes}`);

    const countRes = await fetch(`${API_BASE}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    const countJson = await countRes.json();
    const unreadNum = countJson.data?.unreadCount ?? countJson.unreadCount;
    check(
      'GET /notifications/unread-count returns numeric count',
      countRes.status === 200 && typeof unreadNum === 'number',
      `unreadCount=${unreadNum}`,
    );
  } finally {
    await redis.del(`session:revocation:${jtiRevoked}`);
    await redis.quit();
    await prisma.$disconnect();
  }

  // =========================================================================
  // 8. Web SSR, Well-Known & Route Protection
  // =========================================================================
  section('8. Web SSR, Well-Known & Routes');
  const aasa = await fetch(`${WEB_BASE}/.well-known/apple-app-site-association`);
  check(
    'Web /.well-known/apple-app-site-association returns 200 JSON',
    aasa.status === 200 && (aasa.headers.get('content-type') || '').includes('application/json'),
    `status=${aasa.status}`,
  );
  const assetlinks = await fetch(`${WEB_BASE}/.well-known/assetlinks.json`);
  check(
    'Web /.well-known/assetlinks.json returns 200 JSON',
    assetlinks.status === 200 && (assetlinks.headers.get('content-type') || '').includes('application/json'),
    `status=${assetlinks.status}`,
  );
  const joinHtml = await (await fetch(`${WEB_BASE}/join/DEMOADMIN0`)).text();
  check(
    'Web /join/DEMOADMIN0 renders SSR Open Graph metadata',
    joinHtml.includes('og:title') && joinHtml.includes('og:description') && joinHtml.includes('twitter:card'),
  );

  for (const route of [
    '/join?code=DEMOADMIN0',
    '/login',
    '/register',
    '/verify-otp',
    '/forgot-password',
    '/chat',
    '/moments',
    '/albums',
    '/calendar',
    '/planning',
    '/location',
    '/polls',
    '/anonymous',
  ]) {
    const wr = await fetch(`${WEB_BASE}${route}`);
    check(`Web GET ${route} returns 200`, wr.status === 200, `status=${wr.status}`);
  }

  const adminWeb = await fetch(`${WEB_BASE}/admin/dashboard`, { redirect: 'manual' });
  check(
    'Web /admin/dashboard redirects unauthenticated visitor (307/302)',
    adminWeb.status === 307 || adminWeb.status === 302 || adminWeb.status === 303,
    `status=${adminWeb.status}`,
  );

  const passed = results.filter((x) => x.ok).length;
  const failed = results.length - passed;
  console.log(`\n========================================`);
  console.log(`PLATFORM QUALITY GATE: ${passed}/${results.length} passed, ${failed} failed.`);
  console.log(`========================================`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
