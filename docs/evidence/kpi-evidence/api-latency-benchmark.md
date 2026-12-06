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
