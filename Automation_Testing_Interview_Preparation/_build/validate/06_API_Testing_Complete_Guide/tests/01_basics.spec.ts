import { test, expect } from '../fixtures/server';
import { request as playwrightRequest } from '@playwright/test';

test('GET a single booking and read the response', async ({ request }) => {
  const response = await request.get('/api/bookings/1');
  expect(response.status()).toBe(200);
  expect(response.ok()).toBeTruthy();
  await expect(response).toBeOK();
  expect(response.headers()['content-type']).toContain('application/json');
  const booking = await response.json();
  expect(booking).toMatchObject({ id: 1, firstname: 'Asha' });
  expect(typeof booking.totalprice).toBe('number');
  console.log(response.status(), response.statusText(), booking.firstname);
});

test('typed response with generic', async ({ request }) => {
  interface Booking { id: number; firstname: string; totalprice: number }
  const response = await request.get<Booking>('/api/bookings/2');
  const booking: Booking = await response.json();
  expect(booking.id).toBe(2);
});

test('query params: object, URLSearchParams and string', async ({ request }) => {
  const r1 = await request.get('/api/echo', { params: { page: 2, limit: 5, active: true } });
  expect((await r1.json()).query).toEqual({ page: '2', limit: '5', active: 'true' });
  const sp = new URLSearchParams();
  sp.append('tag', 'a'); sp.append('tag', 'b');
  const r2 = await request.get('/api/echo', { params: sp });
  expect((await r2.json()).query).toEqual({ tag: 'b' }); // Object.fromEntries keeps the last value
  const r3 = await request.get('/api/echo', { params: 'q=red%20shoes&size=9' });
  expect((await r3.json()).query).toEqual({ q: 'red shoes', size: '9' });
});

test('data vs form vs multipart serialization', async ({ request }) => {
  const json = await (await request.post('/api/echo', { data: { name: 'Asha', qty: 2 } })).json();
  expect(json.contentType).toBe('application/json');
  expect(JSON.parse(json.body)).toEqual({ name: 'Asha', qty: 2 });

  const form = await (await request.post('/api/echo', { form: { username: 'alice', remember: true } })).json();
  expect(form.contentType).toBe('application/x-www-form-urlencoded');
  expect(form.body).toBe('username=alice&remember=true');

  const multi = await (await request.post('/api/echo', {
    multipart: { note: 'hello', file: { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') } },
  })).json();
  expect(multi.contentType).toContain('multipart/form-data; boundary=');
  expect(multi.body).toContain('filename="a.txt"');
});

test('HEAD and OPTIONS', async ({ request }) => {
  const head = await request.head('/api/bookings');
  expect(head.status()).toBe(200);
  expect(head.headers()['x-total-count']).toBe('25');
  expect((await head.body()).length).toBe(0);

  const options = await request.fetch('/api/bookings', { method: 'OPTIONS' });
  expect(options.status()).toBe(204);
  expect(options.headers()['allow']).toContain('POST');
  expect(options.headers()['access-control-allow-origin']).toBe('https://shop.example.com');
});

test('conditional GET with ETag returns 304', async ({ request }) => {
  const first = await request.get('/api/products/1');
  const etag = first.headers()['etag'];
  expect(etag).toBeTruthy();
  expect(first.headers()['cache-control']).toBe('max-age=60');
  const second = await request.get('/api/products/1', { headers: { 'If-None-Match': etag! } });
  expect(second.status()).toBe(304);
  expect(await second.text()).toBe('');
});

test('failOnStatusCode throws on 4xx/5xx', async ({ request }) => {
  const r = await request.get('/api/bookings/9999');
  expect(r.status()).toBe(404); // no throw by default
  await expect(request.get('/api/bookings/9999', { failOnStatusCode: true })).rejects.toThrow(/404/);
});

test('request.newContext with baseURL and extraHTTPHeaders', async ({ serverURL }) => {
  const api = await playwrightRequest.newContext({
    baseURL: serverURL,
    extraHTTPHeaders: { 'x-api-key': 'test-key-123', Accept: 'application/json' },
    timeout: 10_000,
  });
  const r = await api.get('/api/reports');
  await expect(r).toBeOK();
  expect(await r.json()).toEqual({ reports: ['daily-sales', 'refunds'] });
  await api.dispose();
});

test('response time: wall clock and timing()', async ({ request }) => {
  const start = Date.now();
  const r = await request.get('/api/slow', { params: { ms: 150 } });
  const elapsed = Date.now() - start;
  await expect(r).toBeOK();
  expect(elapsed).toBeGreaterThanOrEqual(140);
  expect(elapsed).toBeLessThan(2000);
  const t = r.timing();
  expect(typeof t.responseEnd).toBe('number');
  console.log(`elapsed=${elapsed}ms responseEnd=${t.responseEnd}`);
});

test('request timeout option fails slow calls', async ({ request }) => {
  await expect(request.get('/api/slow', { params: { ms: 1500 }, timeout: 300 })).rejects.toThrow(/Timeout|timed out|exceeded/i);
});

test('versioning: v1 deprecated, v2 new shape', async ({ request }) => {
  const v1 = await request.get('/v1/users/1');
  expect(v1.headers()['deprecation']).toBe('true');
  expect(await v1.json()).toHaveProperty('name');
  const v2 = await request.get('/v2/users/1');
  expect(await v2.json()).toEqual({ id: 1, firstName: 'Alice', lastName: 'Sharma' });
});
