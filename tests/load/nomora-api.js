import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

const failures = new Rate('nomora_request_failures');
const apiLatency = new Trend('nomora_api_latency', true);
const statusCodes = new Counter('nomora_http_status_codes');
const base = (__ENV.BASE_URL || '').replace(/\/$/, '');
const maxVUs = Math.min(Math.max(parseInt(__ENV.MAX_VUS || '1000', 10), 1), 1000);

export const options = {
  scenarios: {
    nomora_api_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: Math.min(25, maxVUs) },
        { duration: '1m', target: Math.min(100, maxVUs) },
        { duration: '2m', target: Math.min(500, maxVUs) },
        { duration: '2m', target: maxVUs },
        { duration: '1m', target: maxVUs },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<2500'],
    nomora_request_failures: ['rate<0.10'],
  },
};

const endpoints = [
  '/api/health',
  '/api/config/progression',
  '/api/leaderboards/weekly?category=overall',
];

export default function () {
  if (!base) throw new Error('BASE_URL is required');
  const path = endpoints[(__VU + __ITER) % endpoints.length];
  // Each virtual user gets a distinct test IP so the app's per-IP rate limiter
  // models separate real players rather than treating the whole load generator as one player.
  const testIp = `10.20.${Math.floor(__VU / 254)}.${(__VU % 254) + 1}`;
  const response = http.get(base + path, {
    headers: { 'X-Forwarded-For': testIp },
    tags: { endpoint: path.split('?')[0] },
    timeout: '15s',
  });
  statusCodes.add(1, { status: String(response.status), endpoint: path.split('?')[0] });
  apiLatency.add(response.timings.duration);
  const ok = check(response, {
    'HTTP 200': (r) => r.status === 200,
    'response is JSON': (r) => (r.headers['Content-Type'] || '').includes('application/json'),
  });
  failures.add(!ok);
  sleep(3 + Math.random() * 4);
}
