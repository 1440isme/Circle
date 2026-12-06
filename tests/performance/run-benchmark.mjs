#!/usr/bin/env node
/**
 * Lightweight Node.js HTTP latency benchmark mirroring tests/performance/api-latency.k6.js
 * when k6 is not installed in the local environment.
 */
import { performance } from 'node:perf_hooks';

const targetUrl = process.env.BENCH_URL || 'http://127.0.0.1:4000/api/v1/auth/me';
const concurrency = Number(process.env.BENCH_CONCURRENCY || 20);
const totalRequests = Number(process.env.BENCH_REQUESTS || 400);

const latencies = [];
const statusCounts = new Map();
let completed = 0;
let errors = 0;

async function worker() {
  while (true) {
    const idx = completed++;
    if (idx >= totalRequests) break;
    const t0 = performance.now();
    try {
      const res = await fetch(targetUrl, { headers: { Accept: 'application/json' } });
      await res.arrayBuffer();
      const dur = performance.now() - t0;
      latencies.push(dur);
      statusCounts.set(res.status, (statusCounts.get(res.status) || 0) + 1);
    } catch {
      errors++;
    }
  }
}

const started = performance.now();
await Promise.all(Array.from({ length: concurrency }, () => worker()));
const elapsedMs = performance.now() - started;

latencies.sort((a, b) => a - b);
const pct = (p) => latencies[Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length))] ?? 0;
const avg = latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1);

const summary = {
  targetUrl,
  concurrency,
  totalRequests,
  succeeded: latencies.length,
  errors,
  elapsedMs: Number(elapsedMs.toFixed(1)),
  rps: Number(((latencies.length / elapsedMs) * 1000).toFixed(1)),
  latencyMs: {
    min: Number((latencies[0] ?? 0).toFixed(2)),
    avg: Number(avg.toFixed(2)),
    p50: Number(pct(50).toFixed(2)),
    p95: Number(pct(95).toFixed(2)),
    p99: Number(pct(99).toFixed(2)),
    max: Number((latencies[latencies.length - 1] ?? 0).toFixed(2)),
  },
  statuses: Object.fromEntries(statusCounts),
  kpi03Pass: pct(95) <= 80,
};

console.log(JSON.stringify(summary, null, 2));
if (!summary.kpi03Pass || errors > 0) process.exit(1);
