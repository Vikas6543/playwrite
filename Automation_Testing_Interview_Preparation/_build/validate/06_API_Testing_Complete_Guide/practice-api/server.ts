// Tiny local practice API used to validate every example in guide 06.
// Started on a random port by fixtures/server.ts (one server per worker).
import http from 'node:http';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';

type Json = Record<string, unknown>;
interface BookingDates { checkin: string; checkout: string }
export interface Booking {
  id: number; firstname: string; lastname: string; totalprice: number;
  depositpaid: boolean; bookingdates: BookingDates; additionalneeds?: string; ownerId: number;
}
interface User { id: number; username: string; password: string; role: 'user' | 'admin'; email: string }

const SECRET = 'practice-secret';
const users: User[] = [
  { id: 1, username: 'alice', password: 'alice123', role: 'user', email: 'alice@example.com' },
  { id: 2, username: 'bob', password: 'bob123', role: 'user', email: 'bob@example.com' },
  { id: 3, username: 'admin', password: 'admin123', role: 'admin', email: 'admin@example.com' },
];
const clients = [{ clientId: 'reporting-job', clientSecret: 's3cr3t', scope: 'reports:read' }];

const b64url = (s: string | Buffer) => Buffer.from(s).toString('base64url');
function signJwt(payload: Json): string {
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}
function verifyJwt(token: string): Json | null {
  const [head, body, sig] = token.split('.');
  if (!head || !body || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url');
  if (expected !== sig) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Json;
  if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) return null;
  return payload;
}

export function createApp() {
  const bookings = new Map<number, Booking>();
  let nextId = 1;
  const names = ['Asha', 'Ravi', 'John', 'Meera', 'Karan'];
  for (let i = 0; i < 25; i++) {
    const id = nextId++;
    bookings.set(id, {
      id, firstname: names[i % 5]!, lastname: `Guest${id}`, totalprice: 100 + ((i * 37) % 400),
      depositpaid: i % 2 === 0, bookingdates: { checkin: '2027-01-10', checkout: '2027-01-12' }, ownerId: 1,
    });
  }
  const refreshTokens = new Map<string, number>();
  const sessions = new Map<string, number>();
  const payments = new Map<string, Json>();
  const rateHits = new Map<string, number[]>();
  const unstableHits = new Map<string, number>();

  function issueTokens(user: User, ttl = 900) {
    const now = Math.floor(Date.now() / 1000);
    const token = signJwt({ sub: String(user.id), username: user.username, role: user.role, iat: now, exp: now + ttl });
    const refreshToken = crypto.randomUUID();
    refreshTokens.set(refreshToken, user.id);
    return { token, refreshToken, expiresIn: ttl, tokenType: 'Bearer' };
  }

  function validateBooking(b: Json, partial: boolean): { field: string; message: string }[] {
    const errors: { field: string; message: string }[] = [];
    const need = (f: string) => !partial || f in b;
    if (need('firstname') && (typeof b.firstname !== 'string' || b.firstname.trim() === '' || b.firstname.length > 50))
      errors.push({ field: 'firstname', message: 'firstname must be a non-empty string (max 50)' });
    if (need('lastname') && (typeof b.lastname !== 'string' || b.lastname.trim() === ''))
      errors.push({ field: 'lastname', message: 'lastname must be a non-empty string' });
    if (need('totalprice') && (typeof b.totalprice !== 'number' || b.totalprice < 0 || b.totalprice > 100000))
      errors.push({ field: 'totalprice', message: 'totalprice must be a number between 0 and 100000' });
    if (need('depositpaid') && typeof b.depositpaid !== 'boolean')
      errors.push({ field: 'depositpaid', message: 'depositpaid must be a boolean' });
    if (need('bookingdates')) {
      const d = b.bookingdates as Json | undefined;
      const iso = /^\d{4}-\d{2}-\d{2}$/;
      if (!d || typeof d.checkin !== 'string' || typeof d.checkout !== 'string' || !iso.test(d.checkin) || !iso.test(d.checkout))
        errors.push({ field: 'bookingdates', message: 'checkin and checkout must be YYYY-MM-DD' });
      else if (d.checkout < d.checkin)
        errors.push({ field: 'bookingdates', message: 'checkout must not be before checkin' });
    }
    return errors;
  }

  const send = (res: http.ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) => {
    const isJson = body !== undefined && typeof body !== 'string';
    res.writeHead(status, { ...(isJson ? { 'Content-Type': 'application/json; charset=utf-8' } : {}), ...headers });
    res.end(body === undefined ? undefined : isJson ? JSON.stringify(body) : body);
  };

  const page = (title: string, inner: string) =>
    `<!doctype html><html><head><title>${title}</title></head><body>${inner}</body></html>`;

  return http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks);
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;
    const method = req.method === 'HEAD' ? 'GET' : req.method ?? 'GET';
    const ctype = req.headers['content-type'] ?? '';
    let body: Json = {};
    if (raw.length && ctype.includes('application/json')) {
      try { body = JSON.parse(raw.toString('utf8')) as Json; } catch { return send(res, 400, { error: 'Malformed JSON' }); }
    } else if (raw.length && ctype.includes('application/x-www-form-urlencoded')) {
      body = Object.fromEntries(new URLSearchParams(raw.toString('utf8')));
    }
    const auth = req.headers.authorization ?? '';
    const bearer = auth.startsWith('Bearer ') ? verifyJwt(auth.slice(7)) : null;
    const currentUser = bearer ? users.find(u => String(u.id) === bearer.sub) : undefined;
    const requireUser = () => {
      if (!currentUser) { send(res, 401, { error: 'Unauthorized' }, { 'WWW-Authenticate': 'Bearer' }); return false; }
      return true;
    };

    // ---------- UI pages (for hybrid API + UI tests) ----------
    if (path === '/' && method === 'GET') {
      return send(res, 200, page('Bookings', `<h1>Bookings</h1><p id="status">Loading...</p><ul id="list"></ul>
<script>
fetch('/api/bookings?limit=100').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
 .then(j => { document.getElementById('status').textContent = j.total + ' bookings';
   for (const b of j.data) { const li = document.createElement('li'); li.textContent = b.firstname + ' ' + b.lastname; document.getElementById('list').appendChild(li); } })
 .catch(e => { document.getElementById('status').textContent = 'Could not load bookings'; });
</script>`), { 'Content-Type': 'text/html' });
    }
    if (path === '/account' && method === 'GET') {
      const sid = /sid=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
      const user = users.find(u => u.id === sessions.get(sid ?? ''));
      return send(res, 200, page('Account', user ? `<h1>Welcome, ${user.username}</h1>` : '<h1>Please log in</h1>'), { 'Content-Type': 'text/html' });
    }

    // ---------- Authentication ----------
    if (path === '/auth/login' && method === 'POST') {
      const user = users.find(u => u.username === body.username && u.password === body.password);
      if (!user) return send(res, 401, { error: 'Invalid username or password' });
      return send(res, 200, issueTokens(user, typeof body.ttlSeconds === 'number' ? body.ttlSeconds : 900));
    }
    if (path === '/auth/refresh' && method === 'POST') {
      const userId = refreshTokens.get(String(body.refreshToken));
      if (!userId) return send(res, 401, { error: 'Invalid refresh token' });
      refreshTokens.delete(String(body.refreshToken)); // rotation: a refresh token works once
      return send(res, 200, issueTokens(users.find(u => u.id === userId)!));
    }
    if (path === '/oauth/token' && method === 'POST') {
      if (!ctype.includes('application/x-www-form-urlencoded')) return send(res, 415, { error: 'unsupported_media_type' });
      if (body.grant_type !== 'client_credentials') return send(res, 400, { error: 'unsupported_grant_type' });
      const c = clients.find(x => x.clientId === body.client_id && x.clientSecret === body.client_secret);
      if (!c) return send(res, 401, { error: 'invalid_client' });
      const now = Math.floor(Date.now() / 1000);
      return send(res, 200, { access_token: signJwt({ sub: c.clientId, scope: c.scope, iat: now, exp: now + 3600 }),
        token_type: 'Bearer', expires_in: 3600, scope: c.scope });
    }
    if (path === '/api/basic' && method === 'GET') {
      const expected = 'Basic ' + Buffer.from('admin:admin123').toString('base64');
      if (auth !== expected) return send(res, 401, { error: 'Unauthorized' }, { 'WWW-Authenticate': 'Basic realm="practice"' });
      return send(res, 200, { message: 'Hello admin' });
    }
    if (path === '/api/reports' && method === 'GET') {
      const key = req.headers['x-api-key'];
      if (!key) return send(res, 401, { error: 'Missing API key' });
      if (key !== 'test-key-123') return send(res, 403, { error: 'Invalid API key' });
      return send(res, 200, { reports: ['daily-sales', 'refunds'] });
    }
    if (path === '/session/login' && method === 'POST') {
      const user = users.find(u => u.username === body.username && u.password === body.password);
      if (!user) return send(res, 401, { error: 'Invalid credentials' });
      const sid = crypto.randomUUID();
      sessions.set(sid, user.id);
      return send(res, 200, { username: user.username }, { 'Set-Cookie': `sid=${sid}; Path=/; HttpOnly; SameSite=Lax` });
    }
    if (path === '/session/me' && method === 'GET') {
      const sid = /sid=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
      const user = users.find(u => u.id === sessions.get(sid ?? ''));
      return user ? send(res, 200, { id: user.id, username: user.username }) : send(res, 401, { error: 'No session' });
    }

    // ---------- Users (authorization / IDOR / roles) ----------
    const userMatch = /^\/api\/users\/(\d+)$/.exec(path);
    if (userMatch && method === 'GET') {
      if (!requireUser()) return;
      const id = Number(userMatch[1]);
      if (currentUser!.id !== id && currentUser!.role !== 'admin') return send(res, 403, { error: 'Forbidden' });
      const u = users.find(x => x.id === id);
      return u ? send(res, 200, { id: u.id, username: u.username, email: u.email, role: u.role }) : send(res, 404, { error: 'Not found' });
    }
    if (path === '/api/admin/users' && method === 'GET') {
      if (!requireUser()) return;
      if (currentUser!.role !== 'admin') return send(res, 403, { error: 'Admin role required' });
      return send(res, 200, users.map(u => ({ id: u.id, username: u.username, role: u.role })));
    }

    // ---------- Bookings CRUD ----------
    if (path === '/api/bookings' && method === 'OPTIONS') {
      return send(res, 204, undefined, { Allow: 'GET, HEAD, POST, OPTIONS', 'Access-Control-Allow-Origin': 'https://shop.example.com',
        'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type' });
    }
    if (path === '/api/bookings' && method === 'GET') {
      const pageNo = Number(url.searchParams.get('page') ?? '1');
      const limit = Number(url.searchParams.get('limit') ?? '10');
      if (!Number.isInteger(pageNo) || pageNo < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100)
        return send(res, 400, { error: 'page must be >= 1 and limit between 1 and 100' });
      let list = [...bookings.values()];
      const fn = url.searchParams.get('firstname');
      if (fn) list = list.filter(b => b.firstname.toLowerCase() === fn.toLowerCase());
      const dp = url.searchParams.get('depositpaid');
      if (dp !== null) list = list.filter(b => String(b.depositpaid) === dp);
      const sort = url.searchParams.get('sort');
      if (sort) {
        if (!['id', 'totalprice', 'firstname'].includes(sort)) return send(res, 400, { error: `Cannot sort by ${sort}` });
        const dir = url.searchParams.get('order') === 'desc' ? -1 : 1;
        const key = sort as 'id' | 'totalprice' | 'firstname';
        list.sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : a.id - b.id) * dir);
      }
      const total = list.length;
      const data = list.slice((pageNo - 1) * limit, pageNo * limit);
      return send(res, 200, { data, page: pageNo, limit, total, totalPages: Math.ceil(total / limit) },
        { 'X-Total-Count': String(total), 'Cache-Control': 'no-store' });
    }
    if (path === '/api/bookings' && method === 'POST') {
      if (!requireUser()) return;
      if (!ctype.includes('application/json')) return send(res, 415, { error: 'Content-Type must be application/json' });
      const errors = validateBooking(body, false);
      if (errors.length) return send(res, 400, { errors });
      const id = nextId++;
      const b: Booking = { id, firstname: String(body.firstname), lastname: String(body.lastname), totalprice: body.totalprice as number,
        depositpaid: body.depositpaid as boolean, bookingdates: body.bookingdates as BookingDates, ownerId: currentUser!.id };
      if (typeof body.additionalneeds === 'string') b.additionalneeds = body.additionalneeds;
      bookings.set(id, b);
      return send(res, 201, b, { Location: `/api/bookings/${id}` });
    }
    const bm = /^\/api\/bookings\/([^/]+)$/.exec(path);
    if (bm) {
      if (!/^\d+$/.test(bm[1]!)) return send(res, 400, { error: 'id must be a positive integer' });
      const id = Number(bm[1]);
      const existing = bookings.get(id);
      if (method === 'GET') return existing ? send(res, 200, existing) : send(res, 404, { error: `Booking ${id} not found` });
      if (!requireUser()) return;
      if (!existing) return send(res, 404, { error: `Booking ${id} not found` });
      if (existing.ownerId !== currentUser!.id && currentUser!.role !== 'admin') return send(res, 403, { error: 'Not your booking' });
      if (method === 'DELETE') { bookings.delete(id); return send(res, 204); }
      if (method === 'PUT' || method === 'PATCH') {
        const errors = validateBooking(body, method === 'PATCH');
        if (errors.length) return send(res, 400, { errors });
        const allowed = ['firstname', 'lastname', 'totalprice', 'depositpaid', 'bookingdates', 'additionalneeds'];
        const clean = Object.fromEntries(Object.entries(body).filter(([k]) => allowed.includes(k))); // blocks mass assignment
        const updated: Booking = method === 'PUT'
          ? { ...(clean as unknown as Booking), id, ownerId: existing.ownerId }
          : { ...existing, ...(clean as Partial<Booking>), id, ownerId: existing.ownerId };
        bookings.set(id, updated);
        return send(res, 200, updated);
      }
      return send(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, PUT, PATCH, DELETE' });
    }

    // ---------- Misc endpoints ----------
    if (path === '/api/echo') {
      return send(res, 200, { method: req.method, query: Object.fromEntries(url.searchParams), headers: req.headers,
        contentType: ctype, body: raw.toString('utf8') });
    }
    if (path === '/api/products/1' && method === 'GET') {
      const etag = '"v42"';
      if (req.headers['if-none-match'] === etag) return send(res, 304, undefined, { ETag: etag });
      return send(res, 200, { id: 1, name: 'Wireless Mouse', price: 799 }, { ETag: etag, 'Cache-Control': 'max-age=60' });
    }
    if (path === '/api/slow' && method === 'GET') {
      await new Promise(r => setTimeout(r, Number(url.searchParams.get('ms') ?? '0')));
      return send(res, 200, { ok: true });
    }
    if (path === '/api/limited' && method === 'GET') {
      const key = String(req.headers['x-client-id'] ?? 'anonymous');
      const now = Date.now();
      const hits = (rateHits.get(key) ?? []).filter(t => now - t < 1000);
      if (hits.length >= 5) { rateHits.set(key, hits); return send(res, 429, { error: 'Too many requests' }, { 'Retry-After': '1' }); }
      hits.push(now); rateHits.set(key, hits);
      return send(res, 200, { ok: true }, { 'X-RateLimit-Limit': '5', 'X-RateLimit-Remaining': String(5 - hits.length) });
    }
    if (path === '/api/unstable' && method === 'GET') {
      const key = url.searchParams.get('key') ?? 'x';
      const n = (unstableHits.get(key) ?? 0) + 1;
      unstableHits.set(key, n);
      return n <= 2 ? send(res, 503, { error: 'Service unavailable' }) : send(res, 200, { ok: true, attempts: n });
    }
    if (path === '/api/payments' && method === 'POST') {
      if (!requireUser()) return;
      const key = req.headers['idempotency-key'];
      if (typeof key !== 'string' || !key) return send(res, 400, { error: 'Idempotency-Key header is required' });
      const previous = payments.get(key);
      if (previous) return send(res, 200, previous, { 'Idempotent-Replayed': 'true' });
      const payment = { paymentId: crypto.randomUUID(), amount: body.amount, status: 'CAPTURED' };
      payments.set(key, payment);
      return send(res, 201, payment);
    }
    if (path === '/api/files' && method === 'POST') {
      const m = /boundary=(.+)$/.exec(ctype);
      if (!m) return send(res, 415, { error: 'multipart/form-data expected' });
      const parts = raw.toString('latin1').split(`--${m[1]}`).slice(1, -1);
      const fields: Record<string, string> = {};
      let file: { filename: string; mimeType: string; size: number } | undefined;
      for (const p of parts) {
        const [head = '', ...rest] = p.split('\r\n\r\n');
        const content = rest.join('\r\n\r\n').replace(/\r\n$/, '');
        const name = /name="([^"]+)"/.exec(head)?.[1] ?? '';
        const filename = /filename="([^"]*)"/.exec(head)?.[1];
        if (filename !== undefined)
          file = { filename, mimeType: /Content-Type: (.+)/i.exec(head)?.[1]?.trim() ?? '', size: Buffer.byteLength(content, 'latin1') };
        else fields[name] = content;
      }
      if (!file) return send(res, 400, { error: 'file part is required' });
      if (file.filename.endsWith('.exe')) return send(res, 415, { error: 'File type not allowed' });
      if (file.size > 1024 * 1024) return send(res, 413, { error: 'File too large' });
      return send(res, 201, { ...file, fields });
    }
    if (path === '/graphql' && method === 'POST') {
      const q = String(body.query ?? '');
      const vars = (body.variables ?? {}) as Json;
      if (!q.includes('{')) return send(res, 400, { errors: [{ message: 'Syntax Error: Expected {' }] });
      const pick = (b: Booking) => Object.fromEntries(Object.entries(b).filter(([k]) => new RegExp(`\\b${k}\\b`).test(q.split('{').slice(2).join('{'))));
      if (q.includes('createBooking')) {
        if (!requireUser()) return;
        const input = (vars.input ?? {}) as Json;
        const errors = validateBooking(input, false);
        if (errors.length) return send(res, 200, { data: null, errors: errors.map(e => ({ message: e.message, path: ['createBooking'] })) });
        const id = nextId++;
        const b = { ...(input as unknown as Booking), id, ownerId: currentUser!.id };
        bookings.set(id, b);
        return send(res, 200, { data: { createBooking: pick(b) } });
      }
      if (q.includes('booking(')) {
        const b = bookings.get(Number(vars.id));
        if (!b) return send(res, 200, { data: { booking: null }, errors: [{ message: `Booking ${String(vars.id)} not found`, path: ['booking'] }] });
        return send(res, 200, { data: { booking: pick(b) } });
      }
      return send(res, 200, { errors: [{ message: 'Unknown operation' }] });
    }
    const vm = /^\/(v1|v2)\/users\/1$/.exec(path);
    if (vm && method === 'GET') {
      return vm[1] === 'v1'
        ? send(res, 200, { id: 1, name: 'Alice Sharma' }, { Deprecation: 'true', Sunset: 'Wed, 30 Jun 2027 00:00:00 GMT' })
        : send(res, 200, { id: 1, firstName: 'Alice', lastName: 'Sharma' });
    }
    if (path === '/api/search' && method === 'GET') {
      const q = url.searchParams.get('q') ?? '';
      if (q.length > 100) return send(res, 400, { error: 'q too long' });
      // Safe implementation: input is treated as data, never concatenated into SQL.
      return send(res, 200, { query: q, results: [...bookings.values()].filter(b => b.firstname.includes(q)).map(b => b.id) });
    }
    return send(res, 404, { error: 'Route not found' });
  });
}

export async function startServer(): Promise<{ baseURL: string; close: () => Promise<void> }> {
  const server = createApp();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseURL: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve, reject) => { server.closeAllConnections(); server.close(e => (e ? reject(e) : resolve())); }),
  };
}
