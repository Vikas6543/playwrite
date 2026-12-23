// Demo application for the framework sample.
// A tiny, dependency-free Node.js server that mimics two public practice targets:
//   * UI  -> https://www.saucedemo.com  (same pages, same data-test attributes)
//   * API -> https://restful-booker.herokuapp.com  (same endpoints under /api)
// It lets the whole framework run offline:  node demo-app/server.js
'use strict';

const http = require('node:http');
const { URL } = require('node:url');

const PORT = Number(process.env.DEMO_PORT || 3210);

// ---------------------------------------------------------------- data
const PASSWORD = 'secret_sauce';
const users = new Map([
  ['standard_user', { password: PASSWORD, locked: false, role: 'customer' }],
  ['locked_out_user', { password: PASSWORD, locked: true, role: 'customer' }],
  ['admin_user', { password: PASSWORD, locked: false, role: 'admin' }],
]);

const products = [
  { id: 4, name: 'Sauce Labs Backpack', price: 29.99, desc: 'Carry all the things with a sleek backpack.' },
  { id: 0, name: 'Sauce Labs Bike Light', price: 9.99, desc: 'A red light that keeps you visible at night.' },
  { id: 1, name: 'Sauce Labs Bolt T-Shirt', price: 15.99, desc: 'Get your testing superhero on.' },
  { id: 5, name: 'Sauce Labs Fleece Jacket', price: 49.99, desc: 'A warm mid-layer for cold mornings.' },
  { id: 2, name: 'Sauce Labs Onesie', price: 7.99, desc: 'Rib snap infant onesie for the junior automation engineer.' },
  { id: 3, name: 'Test.allTheThings() T-Shirt (Red)', price: 15.99, desc: 'This classic t-shirt is perfect for testers.' },
];

const API_ADMIN = { username: 'admin', password: 'password123' };
const tokens = new Set();
const bookings = new Map();
let nextBookingId = 1;
const orders = new Map(); // username -> [{ id, items, total, customer }]

function seedBookings() {
  const seed = [
    ['Sally', 'Brown', 152, true, '2026-01-10', '2026-01-14', 'Breakfast'],
    ['Jim', 'Wilson', 345, false, '2026-02-01', '2026-02-05', 'Late checkout'],
    ['Mary', 'Jones', 98, true, '2026-03-15', '2026-03-16', 'Airport pickup'],
  ];
  for (const [firstname, lastname, totalprice, depositpaid, checkin, checkout, additionalneeds] of seed) {
    bookings.set(nextBookingId++, { firstname, lastname, totalprice, depositpaid, bookingdates: { checkin, checkout }, additionalneeds });
  }
}
seedBookings();

// ---------------------------------------------------------------- helpers
const slug = (name) => name.toLowerCase().replace(/\s+/g, '-');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function currentUser(req) {
  const name = parseCookies(req)['session-username'];
  const user = name ? users.get(name) : undefined;
  return user && !user.locked ? { name, ...user } : undefined;
}

function send(res, status, body, type = 'text/html; charset=utf-8', headers = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
const json = (res, status, data) => send(res, status, JSON.stringify(data), 'application/json; charset=utf-8');

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { resolve({ __invalid: true }); }
    });
  });
}

function isAuthorised(req) {
  const token = parseCookies(req).token;
  if (token && tokens.has(token)) return true;
  const basic = 'Basic ' + Buffer.from(`${API_ADMIN.username}:${API_ADMIN.password}`).toString('base64');
  return req.headers.authorization === basic;
}

function isValidBooking(b) {
  return b && typeof b.firstname === 'string' && typeof b.lastname === 'string' &&
    typeof b.totalprice === 'number' && typeof b.depositpaid === 'boolean' &&
    b.bookingdates && typeof b.bookingdates.checkin === 'string' && typeof b.bookingdates.checkout === 'string';
}

// ---------------------------------------------------------------- html
const css = `
body{font-family:Arial,sans-serif;margin:0;background:#fafafa;color:#132322}
.header{background:#fff;border-bottom:1px solid #ddd;padding:12px 20px;display:flex;justify-content:space-between;align-items:center}
.app_logo{font-size:24px;font-weight:bold}
main{padding:20px;max-width:960px;margin:auto}
.inventory_item,.cart_item{background:#fff;border:1px solid #ddd;border-radius:6px;padding:12px;margin:8px 0;display:flex;justify-content:space-between}
button,.btn{background:#3ddc91;border:0;border-radius:4px;padding:8px 14px;cursor:pointer;font-size:14px}
.error{background:#e2231a;color:#fff;padding:10px;border-radius:4px}
.bm-menu-wrap{position:fixed;left:0;top:0;bottom:0;width:240px;background:#302f2f;padding:40px 16px}
.bm-menu-wrap a{display:block;color:#fff;margin:8px 0}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:6px}
`;

function layout(title, body, { user } = {}) {
  const header = user ? `
  <div class="header" data-test="primary-header">
    <button id="react-burger-menu-btn" aria-label="Open Menu">Open Menu</button>
    <div class="app_logo">Swag Labs</div>
    <a href="/cart.html" class="shopping_cart_link" data-test="shopping-cart-link" aria-label="Cart">Cart
      <span class="shopping_cart_badge" data-test="shopping-cart-badge" hidden></span></a>
  </div>
  <nav class="bm-menu-wrap" hidden aria-label="Side menu">
    <button id="react-burger-cross-btn" aria-label="Close Menu">Close Menu</button>
    <a id="inventory_sidebar_link" data-test="inventory-sidebar-link" href="/inventory.html">All Items</a>
    <a id="orders_sidebar_link" data-test="orders-sidebar-link" href="/orders.html">My Orders</a>
    ${user.role === 'admin' ? '<a data-test="bookings-sidebar-link" href="/bookings.html">Bookings Admin</a>' : ''}
    <a id="logout_sidebar_link" data-test="logout-sidebar-link" href="#">Logout</a>
  </nav>` : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Swag Labs</title><style>${css}</style></head>
<body>${header}<main><span class="title" data-test="title">${esc(title)}</span>${body}</main>
<script>
  const cart = () => JSON.parse(localStorage.getItem('cart-contents') || '[]');
  const saveCart = (c) => { localStorage.setItem('cart-contents', JSON.stringify(c)); renderBadge(); };
  function renderBadge() {
    const b = document.querySelector('[data-test="shopping-cart-badge"]');
    if (!b) return;
    const n = cart().length; b.textContent = String(n); b.hidden = n === 0;
  }
  renderBadge();
  const menuBtn = document.getElementById('react-burger-menu-btn');
  if (menuBtn) {
    const nav = document.querySelector('.bm-menu-wrap');
    menuBtn.onclick = () => { nav.hidden = false; };
    document.getElementById('react-burger-cross-btn').onclick = () => { nav.hidden = true; };
    document.getElementById('logout_sidebar_link').onclick = (e) => {
      e.preventDefault();
      document.cookie = 'session-username=; path=/; max-age=0';
      localStorage.removeItem('cart-contents');
      location.href = '/';
    };
  }
</script></body></html>`;
}

function loginPage(error) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Swag Labs</title><style>${css}</style></head>
<body><main>
  <div class="login_logo">Swag Labs</div>
  <form id="login" onsubmit="return false">
    <input id="user-name" data-test="username" name="user-name" placeholder="Username" autocomplete="off"><br>
    <input id="password" data-test="password" name="password" type="password" placeholder="Password"><br>
    <div class="error-message-container">${error ? `<h3 data-test="error" class="error">${esc(error)}</h3>` : ''}</div>
    <input type="submit" id="login-button" data-test="login-button" class="btn" value="Login">
  </form>
  <h4>Accepted usernames: standard_user, locked_out_user, admin_user</h4><h4>Password: secret_sauce</h4>
</main>
<script>
  document.getElementById('login-button').addEventListener('click', async () => {
    const username = document.getElementById('user-name').value;
    const password = document.getElementById('password').value;
    const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
    const data = await res.json();
    if (res.ok) {
      document.cookie = 'session-username=' + encodeURIComponent(data.username) + '; path=/';
      location.href = '/inventory.html';
    } else {
      document.querySelector('.error-message-container').innerHTML = '<h3 data-test="error" class="error"></h3>';
      document.querySelector('[data-test="error"]').textContent = data.error;
    }
  });
</script></body></html>`;
}

function inventoryPage(user) {
  const items = products.map((p) => `
  <div class="inventory_item" data-test="inventory-item" data-price="${p.price}" data-name="${esc(p.name)}">
    <div><div class="inventory_item_name" data-test="inventory-item-name">${esc(p.name)}</div>
      <div data-test="inventory-item-desc">${esc(p.desc)}</div></div>
    <div><div class="inventory_item_price" data-test="inventory-item-price">$${p.price.toFixed(2)}</div>
      <button data-test="add-to-cart-${slug(p.name)}" data-id="${p.id}" class="cart-btn">Add to cart</button></div>
  </div>`).join('');
  const body = `
  <select data-test="product-sort-container" aria-label="Sort products">
    <option value="az">Name (A to Z)</option><option value="za">Name (Z to A)</option>
    <option value="lohi">Price (low to high)</option><option value="hilo">Price (high to low)</option>
  </select>
  <div class="inventory_list" data-test="inventory-list">${items}</div>
  <script>
    function paintButtons() {
      for (const btn of document.querySelectorAll('.cart-btn')) {
        const inCart = cart().includes(Number(btn.dataset.id));
        btn.textContent = inCart ? 'Remove' : 'Add to cart';
        btn.setAttribute('data-test', (inCart ? 'remove-' : 'add-to-cart-') + btn.getAttribute('data-test').replace(/^(add-to-cart-|remove-)/, ''));
      }
    }
    document.querySelector('.inventory_list').addEventListener('click', (e) => {
      const btn = e.target.closest('.cart-btn'); if (!btn) return;
      const id = Number(btn.dataset.id); const c = cart();
      saveCart(c.includes(id) ? c.filter((x) => x !== id) : [...c, id]); paintButtons();
    });
    document.querySelector('[data-test="product-sort-container"]').addEventListener('change', (e) => {
      const list = document.querySelector('.inventory_list');
      const items = [...list.children];
      const by = { az: (a, b) => a.dataset.name.localeCompare(b.dataset.name), za: (a, b) => b.dataset.name.localeCompare(a.dataset.name),
        lohi: (a, b) => a.dataset.price - b.dataset.price, hilo: (a, b) => b.dataset.price - a.dataset.price }[e.target.value];
      items.sort(by).forEach((i) => list.appendChild(i));
    });
    paintButtons();
  </script>`;
  return layout('Products', body, { user });
}

const productsJson = JSON.stringify(products);

function cartPage(user) {
  const body = `
  <div class="cart_list" data-test="cart-list"></div>
  <a class="btn" data-test="continue-shopping" href="/inventory.html">Continue Shopping</a>
  <a class="btn" data-test="checkout" id="checkout" href="/checkout-step-one.html">Checkout</a>
  <script>
    const products = ${productsJson};
    function paint() {
      document.querySelector('.cart_list').innerHTML = cart().map((id) => {
        const p = products.find((x) => x.id === id);
        return '<div class="cart_item" data-test="inventory-item"><span data-test="inventory-item-name">' + p.name +
          '</span><span data-test="inventory-item-price">$' + p.price.toFixed(2) + '</span>' +
          '<button data-id="' + id + '">Remove</button></div>';
      }).join('');
    }
    document.querySelector('.cart_list').addEventListener('click', (e) => {
      if (e.target.dataset.id) { saveCart(cart().filter((x) => x !== Number(e.target.dataset.id))); paint(); }
    });
    paint();
  </script>`;
  return layout('Your Cart', body, { user });
}

function checkoutStepOne(user) {
  const body = `
  <form onsubmit="return false">
    <input data-test="firstName" id="first-name" placeholder="First Name">
    <input data-test="lastName" id="last-name" placeholder="Last Name">
    <input data-test="postalCode" id="postal-code" placeholder="Zip/Postal Code">
    <div class="error-message-container"></div>
    <a class="btn" data-test="cancel" href="/cart.html">Cancel</a>
    <input type="submit" class="btn" data-test="continue" id="continue" value="Continue">
  </form>
  <script>
    document.getElementById('continue').addEventListener('click', () => {
      const v = (id) => document.getElementById(id).value.trim();
      const err = !v('first-name') ? 'Error: First Name is required' : !v('last-name') ? 'Error: Last Name is required'
        : !v('postal-code') ? 'Error: Postal Code is required' : '';
      if (err) {
        document.querySelector('.error-message-container').innerHTML = '<h3 data-test="error" class="error"></h3>';
        document.querySelector('[data-test="error"]').textContent = err; return;
      }
      sessionStorage.setItem('customer', JSON.stringify({ firstName: v('first-name'), lastName: v('last-name'), postalCode: v('postal-code') }));
      location.href = '/checkout-step-two.html';
    });
  </script>`;
  return layout('Checkout: Your Information', body, { user });
}

function checkoutStepTwo(user) {
  const body = `
  <div class="cart_list" data-test="cart-list"></div>
  <div data-test="subtotal-label"></div><div data-test="tax-label"></div><div data-test="total-label"></div>
  <a class="btn" data-test="cancel" href="/inventory.html">Cancel</a>
  <button data-test="finish" id="finish">Finish</button>
  <script>
    const products = ${productsJson};
    const items = cart().map((id) => products.find((x) => x.id === id));
    document.querySelector('.cart_list').innerHTML = items.map((p) => '<div class="cart_item" data-test="inventory-item">' +
      '<span data-test="inventory-item-name">' + p.name + '</span><span data-test="inventory-item-price">$' + p.price.toFixed(2) + '</span></div>').join('');
    const subtotal = items.reduce((s, p) => s + p.price, 0);
    const tax = Math.round(subtotal * 0.08 * 100) / 100;
    document.querySelector('[data-test="subtotal-label"]').textContent = 'Item total: $' + subtotal.toFixed(2);
    document.querySelector('[data-test="tax-label"]').textContent = 'Tax: $' + tax.toFixed(2);
    document.querySelector('[data-test="total-label"]').textContent = 'Total: $' + (subtotal + tax).toFixed(2);
    document.getElementById('finish').addEventListener('click', async () => {
      const customer = JSON.parse(sessionStorage.getItem('customer') || '{}');
      await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: items.map((p) => p.name), total: Math.round((subtotal + tax) * 100) / 100, customer }) });
      localStorage.removeItem('cart-contents');
      location.href = '/checkout-complete.html';
    });
  </script>`;
  return layout('Checkout: Overview', body, { user });
}

function checkoutComplete(user) {
  const body = `
  <h2 class="complete-header" data-test="complete-header">Thank you for your order!</h2>
  <div data-test="complete-text">Your order has been dispatched, and will arrive just as fast as the pony can get there!</div>
  <a class="btn" data-test="back-to-products" href="/inventory.html">Back Home</a>`;
  return layout('Checkout: Complete!', body, { user });
}

function ordersPage(user) {
  const mine = orders.get(user.name) || [];
  const rows = mine.map((o) => `<tr data-test="order-row"><td>${o.id}</td><td>${esc(o.items.join(', '))}</td><td>$${o.total.toFixed(2)}</td></tr>`).join('');
  const body = mine.length
    ? `<table data-test="orders-table"><thead><tr><th>Order</th><th>Items</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>`
    : '<p data-test="orders-empty">You have no orders yet.</p>';
  return layout('My Orders', body, { user });
}

function bookingsPage(user) {
  const body = `
  <form id="search" onsubmit="return false">
    <label>First name <input name="firstname" id="bk-first"></label>
    <label>Last name <input name="lastname" id="bk-last"></label>
    <button id="bk-search" type="submit">Search</button>
  </form>
  <p data-test="bookings-status" role="status">Loading...</p>
  <table data-test="bookings-table"><thead><tr><th>Id</th><th>Guest</th><th>Price</th><th>Check-in</th><th>Check-out</th></tr></thead>
  <tbody></tbody></table>
  <script>
    async function load() {
      const status = document.querySelector('[data-test="bookings-status"]');
      const tbody = document.querySelector('[data-test="bookings-table"] tbody');
      const q = new URLSearchParams();
      const f = document.getElementById('bk-first').value.trim(); const l = document.getElementById('bk-last').value.trim();
      if (f) q.set('firstname', f); if (l) q.set('lastname', l);
      status.textContent = 'Loading...'; tbody.innerHTML = '';
      try {
        const res = await fetch('/api/booking?' + q.toString());
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const ids = await res.json();
        const rows = await Promise.all(ids.map(async ({ bookingid }) => ({ id: bookingid, ...(await (await fetch('/api/booking/' + bookingid)).json()) })));
        tbody.innerHTML = rows.map((b) => '<tr data-test="booking-row" data-id="' + b.id + '"><td>' + b.id + '</td><td>' + b.firstname + ' ' + b.lastname +
          '</td><td>' + b.totalprice + '</td><td>' + b.bookingdates.checkin + '</td><td>' + b.bookingdates.checkout + '</td></tr>').join('');
        status.textContent = rows.length ? rows.length + ' booking(s) found' : 'No bookings found';
      } catch (e) {
        status.textContent = 'Could not load bookings';
      }
    }
    document.getElementById('bk-search').addEventListener('click', load);
    load();
  </script>`;
  return layout('Bookings Admin', body, { user });
}

// ---------------------------------------------------------------- API (restful-booker compatible)
async function handleApi(req, res, url) {
  const p = url.pathname.replace(/^\/api/, '') || '/';
  const m = req.method;

  if (p === '/ping' && m === 'GET') return send(res, 201, 'Created', 'text/plain');

  if (p === '/auth' && m === 'POST') {
    const b = await readBody(req);
    if (b.username === API_ADMIN.username && b.password === API_ADMIN.password) {
      const token = Math.random().toString(16).slice(2, 17);
      tokens.add(token);
      return json(res, 200, { token });
    }
    return json(res, 200, { reason: 'Bad credentials' }); // restful-booker returns 200 here too
  }

  if (p === '/booking' && m === 'GET') {
    const fn = url.searchParams.get('firstname');
    const ln = url.searchParams.get('lastname');
    const ids = [...bookings.entries()]
      .filter(([, b]) => (!fn || b.firstname === fn) && (!ln || b.lastname === ln))
      .map(([bookingid]) => ({ bookingid }));
    return json(res, 200, ids);
  }

  if (p === '/booking' && m === 'POST') {
    const b = await readBody(req);
    if (!isValidBooking(b)) return send(res, 400, 'Bad Request', 'text/plain');
    const id = nextBookingId++;
    bookings.set(id, b);
    return json(res, 200, { bookingid: id, booking: b });
  }

  const match = p.match(/^\/booking\/(\d+)$/);
  if (match) {
    const id = Number(match[1]);
    if (m === 'GET') return bookings.has(id) ? json(res, 200, bookings.get(id)) : send(res, 404, 'Not Found', 'text/plain');
    if (!isAuthorised(req)) return send(res, 403, 'Forbidden', 'text/plain');
    if (m === 'DELETE') {
      if (!bookings.delete(id)) return send(res, 405, 'Method Not Allowed', 'text/plain');
      return send(res, 201, 'Created', 'text/plain'); // restful-booker quirk: DELETE returns 201
    }
    if (!bookings.has(id)) return send(res, 405, 'Method Not Allowed', 'text/plain');
    const b = await readBody(req);
    if (m === 'PUT') {
      if (!isValidBooking(b)) return send(res, 400, 'Bad Request', 'text/plain');
      bookings.set(id, b);
      return json(res, 200, b);
    }
    if (m === 'PATCH') {
      const merged = { ...bookings.get(id), ...b };
      bookings.set(id, merged);
      return json(res, 200, merged);
    }
  }

  // ---- demo-only endpoints used by the UI
  if (p === '/login' && m === 'POST') {
    const b = await readBody(req);
    if (!b.username) return json(res, 401, { error: 'Epic sadface: Username is required' });
    if (!b.password) return json(res, 401, { error: 'Epic sadface: Password is required' });
    const u = users.get(b.username);
    if (!u || u.password !== b.password) return json(res, 401, { error: 'Epic sadface: Username and password do not match any user in this service' });
    if (u.locked) return json(res, 401, { error: 'Epic sadface: Sorry, this user has been locked out.' });
    return json(res, 200, { username: b.username });
  }

  if (p === '/users' && m === 'POST') { // register a throw-away account (used for per-worker users)
    const b = await readBody(req);
    if (!b.username || !b.password) return json(res, 400, { error: 'username and password are required' });
    users.set(b.username, { password: b.password, locked: false, role: 'customer' });
    orders.set(b.username, []);
    return json(res, 201, { username: b.username });
  }

  if (p === '/orders') {
    const user = currentUser(req);
    if (!user) return json(res, 401, { error: 'not logged in' });
    const list = orders.get(user.name) || [];
    if (m === 'GET') return json(res, 200, list);
    if (m === 'POST') {
      const b = await readBody(req);
      const order = { id: `ORD-${Date.now().toString(36).toUpperCase()}`, items: b.items || [], total: Number(b.total) || 0, customer: b.customer || {} };
      orders.set(user.name, [...list, order]);
      return json(res, 201, order);
    }
  }

  return json(res, 404, { error: `No route for ${m} ${url.pathname}` });
}

// ---------------------------------------------------------------- router
const protectedPages = {
  '/inventory.html': inventoryPage,
  '/cart.html': cartPage,
  '/checkout-step-one.html': checkoutStepOne,
  '/checkout-step-two.html': checkoutStepTwo,
  '/checkout-complete.html': checkoutComplete,
  '/orders.html': ordersPage,
  '/bookings.html': bookingsPage,
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/health') return send(res, 200, 'ok', 'text/plain');
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (url.pathname === '/' || url.pathname === '/index.html') return send(res, 200, loginPage());
    const render = protectedPages[url.pathname];
    if (!render) return send(res, 404, layout('Not Found', '<p>Page not found</p>'));
    const user = currentUser(req);
    if (!user) return send(res, 200, loginPage(`Epic sadface: You can only access '${url.pathname}' when you are logged in.`));
    if (url.pathname === '/bookings.html' && user.role !== 'admin') {
      return send(res, 403, layout('Access denied', '<p data-test="access-denied">Admins only.</p>', { user }));
    }
    return send(res, 200, render(user));
  } catch (err) {
    send(res, 500, `Internal error: ${esc(err.message)}`, 'text/plain');
  }
});

server.listen(PORT, () => console.log(`demo-app listening on http://localhost:${PORT}`));
