import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '20s', target: 25 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<80'], // KPI-03: API p95 latency <= 80ms
  },
};

const BASE_URL = __ENV.API_BASE_URL || 'http://127.0.0.1:4000/api/v1';
const BEARER_TOKEN = __ENV.BENCH_BEARER_TOKEN || '';

export default function () {
  const url = BEARER_TOKEN ? `${BASE_URL}/auth/me` : `${BASE_URL}/health`;
  const headers = {
    Accept: 'application/json',
    ...(BEARER_TOKEN ? { Authorization: `Bearer ${BEARER_TOKEN}` } : {}),
  };
  const res = http.get(url, { headers });
  check(res, {
    'status is 200': (r) => r.status === 200,
    'latency under 80ms': (r) => r.timings.duration < 80,
  });
  sleep(0.1);
}
