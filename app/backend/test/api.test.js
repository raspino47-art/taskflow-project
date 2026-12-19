// Unit tests that run without a database (CI-friendly).
// Integration tests against a real Postgres are a stretch goal in README.md (section 14).
const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../src/index');

test('GET /healthz returns ok', async () => {
  const res = await request(app).get('/healthz');
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body, { status: 'ok' });
});

test('GET /api/info returns service metadata', async () => {
  const res = await request(app).get('/api/info');
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.service, 'taskflow-backend');
  assert.ok(res.body.hostname);
});

test('GET /metrics exposes Prometheus metrics', async () => {
  await request(app).get('/healthz');
  const res = await request(app).get('/metrics');
  assert.strictEqual(res.status, 200);
  assert.match(res.text, /http_request_duration_seconds/);
  assert.match(res.text, /process_cpu_user_seconds_total/);
});

test('POST /api/tasks rejects a missing title', async () => {
  const res = await request(app).post('/api/tasks').send({ description: 'no title' });
  assert.strictEqual(res.status, 400);
  assert.ok(res.body.errors.includes('title is required'));
});

test('POST /api/tasks rejects an invalid priority', async () => {
  const res = await request(app).post('/api/tasks').send({ title: 'x', priority: 'urgent' });
  assert.strictEqual(res.status, 400);
});

test('unknown route returns 404', async () => {
  const res = await request(app).get('/nope');
  assert.strictEqual(res.status, 404);
});
