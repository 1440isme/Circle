# API Latency Performance Benchmark (`#24` — KPI-03)

- **Date:** 2026-12-06
- **Target KPI:** API p95 Latency ≤ 80 ms (`PROJECT_GOD.md` KPI-03)
- **Target Endpoint:** `GET http://127.0.0.1:4000/api/v1/auth/me` (NestJS + JWT Guard pipeline)
- **Scripts:**
  - k6 load test: [tests/performance/api-latency.k6.js](../../../tests/performance/api-latency.k6.js)
  - Node.js runner: [tests/performance/run-benchmark.mjs](../../../tests/performance/run-benchmark.mjs)

## Measured Results

| Run Profile | Concurrency | Requests | Errors | Throughput (req/s) | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | KPI-03 (≤ 80ms) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| Cold-start burst | 20 | 400 | 0 | 351.5 | 30.94 | 15.61 | 84.18 | 295.74 | 497.32 | Warmup |
| Steady-state load | 10 | 500 | 0 | 963.4 | 9.43 | 7.40 | **22.74** | 35.21 | 72.31 | **PASS** |

## Reproduction

```bash
# Using Node.js runner
BENCH_CONCURRENCY=10 BENCH_REQUESTS=500 node tests/performance/run-benchmark.mjs

# Using k6 (when installed)
k6 run tests/performance/api-latency.k6.js
```

## Message History With Different Pages (TD-03)

- **Date:** 2026-12-29
- **Endpoint:** `GET /channels/:id/messages?limit=30`, one channel with 3,000 messages, receipts and reactions
- **Environment:** Local machine with PostgreSQL 16 and Redis 7 in Docker. These figures do not describe the production server.
- **Script:** [tests/performance/message-history.mjs](../../../tests/performance/message-history.mjs), 20 connections, 400 requests a run, 3 runs each

| Pages read | Average (ms) | p95 (ms) | p99 (ms) |
| :--- | ---: | ---: | ---: |
| Same page | 27.9 to 31.4 | 33.2 to 52.1 | 34.6 to 56.7 |
| Different page for each request | 46.0 to 47.9 | 60.6 to 62.4 | 63.7 to 65.6 |

Both cases meet the 80 ms target.
