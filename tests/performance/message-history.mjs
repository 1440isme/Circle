#!/usr/bin/env node
/**
 * Latency of `GET /channels/:id/messages` with BENCH_CONCURRENCY readers.
 * BENCH_PAGES=distinct (default): every request reads another page of the history.
 * BENCH_PAGES=same: every request reads the newest page.
 *
 * Run it only with a disposable local stack: it creates one user, one Circle and 3,000 messages,
 * and removes them at the end. DATABASE_URL and REDIS_URL must point to 127.0.0.1.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

assert.equal(process.env.CIRCLE_E2E_ISOLATED, '1', 'Set CIRCLE_E2E_ISOLATED=1 for a disposable stack.');
assert.equal(new URL(process.env.DATABASE_URL).hostname, '127.0.0.1');

const api = process.env.API_BASE_URL || 'http://127.0.0.1:4000/api/v1';
const password = process.env.CIRCLE_E2E_PASSWORD;
const concurrency = Number(process.env.BENCH_CONCURRENCY || 20);
const total = Number(process.env.BENCH_REQUESTS || 400); // The API allows 600 requests a minute per address.
const distinct = process.env.BENCH_PAGES !== 'same';
const MESSAGES = 3000;
const LIMIT = 30;
const tag = Date.now().toString(36);
const db = new PrismaClient();

const user = await db.user.create({
  data: {
    email: `bench-${tag}@circle.local`,
    passwordHash: await bcrypt.hash(password, 10),
    isActivated: true,
    profile: { create: { displayName: 'Bench' } },
  },
});
const circle = await db.circle.create({
  data: {
    name: `Bench ${tag}`,
    inviteCode: tag.toUpperCase(),
    members: { create: { userId: user.id, role: 'OWNER' } },
    channels: { create: { name: 'general', type: 'TEXT' } },
  },
  include: { members: true, channels: true },
});

try {
  const memberId = circle.members[0].id;
  const channelId = circle.channels[0].id;
  const start = Date.now() - MESSAGES * 60_000;
  const ids = Array.from({ length: MESSAGES }, (_, i) => `bench${tag}${String(i).padStart(6, '0')}`);
  await db.message.createMany({
    data: ids.map((id, i) => ({ id, channelId, memberId, content: `Message ${i}`, sentAt: new Date(start + i * 60_000) })),
  });
  await db.messageReceipt.createMany({ data: ids.map((messageId) => ({ messageId, userId: user.id })) });
  await db.reaction.createMany({
    data: ids.filter((_, i) => i % 3 === 0).map((messageId) => ({ messageId, memberId, emoji: '👍' })),
  });

  const login = await (
    await fetch(`${api}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: user.email, password }),
    })
  ).json();
  const token = login.data?.tokens?.accessToken;
  assert(token, 'login failed');

  const url = (n) => {
    const cursor = ids[LIMIT + ((n * 7) % (MESSAGES - LIMIT))];
    return `${api}/channels/${channelId}/messages?limit=${LIMIT}${distinct ? `&cursor=${cursor}` : ''}`;
  };
  const read = async (n) => {
    const begin = performance.now();
    const res = await fetch(url(n), { headers: { authorization: `Bearer ${token}` } });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.messages.length, LIMIT);
    return performance.now() - begin;
  };

  for (let n = 0; n < 40; n++) await read(n + total); // warm-up
  const times = [];
  let next = 0;
  const begin = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < total) times.push(await read(next++));
    }),
  );
  const seconds = (performance.now() - begin) / 1000;
  times.sort((a, b) => a - b);
  const at = (p) => Number(times[Math.min(times.length - 1, Math.floor(times.length * p))].toFixed(1));
  const average = Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(1));
  console.log(
    JSON.stringify({ pages: distinct ? 'distinct' : 'same', concurrency, requests: total, average, p50: at(0.5), p95: at(0.95), p99: at(0.99), rps: Math.round(total / seconds) }),
  );
  if (average > 80) process.exitCode = 1;
} finally {
  await db.circle.delete({ where: { id: circle.id } });
  await db.user.delete({ where: { id: user.id } });
  await db.$disconnect();
}
