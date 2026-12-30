# JavaScript Concept Challenges

SDET interviews often include "implement this utility" questions. They test closures, `this`, async code and higher-order functions all at once. Classic algorithm problems (strings, arrays, searching, sorting) are in the **Coding Interview Questions** guide. This chapter covers the JavaScript-specific utilities.

For each challenge: write it, explain it, and know where it's useful in automation.

## sleep

```js
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  const t = Date.now();
  await sleep(50);
  console.log('waited at least 50ms:', Date.now() - t >= 49);
})();
```

> [!OUTPUT]
> ```text
> waited at least 50ms: true
> ```

> [!WARNING] Know how to write it, but say in the interview that you **avoid fixed sleeps in tests**. Wait for a condition instead.

## retry with Exponential Backoff

```js
async function retry(fn, { retries = 3, baseDelay = 10, onRetry = () => {} } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt > retries) break;
      const delay = baseDelay * 2 ** (attempt - 1);       // 10, 20, 40 ...
      onRetry(attempt, delay, err);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error(`Failed after ${retries + 1} attempts`, { cause: lastError });
}

let calls = 0;
retry(async () => {
  calls++;
  if (calls < 3) throw new Error(`503 on call ${calls}`);
  return 'token-abc';
}, { onRetry: (a, d, e) => console.log(`attempt ${a} failed (${e.message}), retrying in ${d}ms`) })
  .then((v) => console.log('got', v, 'after', calls, 'calls'));
```

> [!OUTPUT]
> ```text
> attempt 1 failed (503 on call 1), retrying in 10ms
> attempt 2 failed (503 on call 2), retrying in 20ms
> got token-abc after 3 calls
> ```

Use: getting a token from a flaky auth service during **setup**. Never use it to retry assertions; Playwright's auto-retrying assertions and test `retries` cover that.

## waitUntil (Polling) vs Playwright Built-ins

```js
async function waitUntil(condition, { timeout = 1000, interval = 20, message = 'condition' } = {}) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await condition()) return true;
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error(`Timed out after ${timeout}ms waiting for ${message}`);
}

let status = 'PENDING';
setTimeout(() => { status = 'COMPLETED'; }, 100);

waitUntil(() => status === 'COMPLETED', { message: 'job completion' })
  .then(() => console.log('job done:', status));
waitUntil(() => false, { timeout: 50, message: 'impossible' })
  .catch((e) => console.log(e.message));
```

> [!OUTPUT]
> ```text
> Timed out after 50ms waiting for impossible
> job done: COMPLETED
> ```

In Playwright you rarely need your own poller:

```ts
// Poll an API until the job finishes
await expect.poll(async () => {
  const res = await request.get(`/api/jobs/${jobId}`);
  return (await res.json()).status;
}, { timeout: 30_000, intervals: [1_000, 2_000, 5_000] }).toBe('COMPLETED');

// Retry a whole block of actions and assertions until it passes
await expect(async () => {
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByTestId('status')).toHaveText('Ready', { timeout: 1_000 });
}).toPass({ timeout: 15_000 });
```

## debounce and throttle

**Debounce**: run only after the calls have **stopped** for `ms` (e.g. search-as-you-type). **Throttle**: run at most once per `ms` (e.g. scroll handlers).

```js
function debounce(fn, ms) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

function throttle(fn, ms) {
  let last = 0;
  return function (...args) {
    const now = Date.now();
    if (now - last >= ms) {
      last = now;
      fn.apply(this, args);
    }
  };
}

const search = debounce((q) => console.log('API search for', q), 30);
search('p'); search('pl'); search('pla'); search('play');   // only the last one fires

const onScroll = throttle((n) => console.log('scroll handled', n), 1000);
for (let i = 1; i <= 5; i++) onScroll(i);                     // only the first one fires
```

> [!OUTPUT]
> ```text
> scroll handled 1
> API search for play
> ```

> [!INTERVIEW] Testing angle: if a search box is debounced, typing with `pressSequentially` and immediately asserting the results can be flaky. Assert the final results with a web-first assertion, or wait for the specific API response: `page.waitForResponse(r => r.url().includes('q=play'))`.

## Promise.all Polyfill

```js
function promiseAll(items) {
  return new Promise((resolve, reject) => {
    const results = new Array(items.length);
    let done = 0;
    if (items.length === 0) return resolve([]);
    items.forEach((item, i) => {
      Promise.resolve(item).then((value) => {
        results[i] = value;                 // keep the ORIGINAL order
        if (++done === items.length) resolve(results);
      }, reject);                           // first rejection wins
    });
  });
}

const later = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
promiseAll([later(30, 'slow'), 42, later(10, 'fast')]).then(console.log);
promiseAll([later(10, 'x'), Promise.reject(new Error('boom'))]).catch((e) => console.log(e.message));
promiseAll([]).then((r) => console.log('empty ->', r));
```

> [!OUTPUT]
> ```text
> empty -> []
> boom
> [ 'slow', 42, 'fast' ]
> ```

Key points interviewers check: results stay in input order (not finish order), non-promise values are accepted (`Promise.resolve(item)`), the empty input resolves immediately, and the first rejection rejects the whole thing.

## memoize, once, curry, compose/pipe

```js
function memoize(fn) {
  const cache = new Map();
  return (...args) => {
    const key = JSON.stringify(args);
    if (!cache.has(key)) cache.set(key, fn(...args));
    return cache.get(key);
  };
}

function once(fn) {
  let called = false, result;
  return (...args) => {
    if (!called) { called = true; result = fn(...args); }
    return result;
  };
}

const curry = (fn) => function curried(...args) {
  return args.length >= fn.length ? fn(...args) : (...more) => curried(...args, ...more);
};

const pipe = (...fns) => (x) => fns.reduce((v, f) => f(v), x);
const compose = (...fns) => (x) => fns.reduceRight((v, f) => f(v), x);

let computeCount = 0;
const slowSquare = memoize((n) => { computeCount++; return n * n; });
slowSquare(9); slowSquare(9); slowSquare(3);
console.log('computed', computeCount, 'times');

const init = once(() => { console.log('creating test DB...'); return 'db-1'; });
console.log(init(), init());

const buildUrl = curry((base, path, id) => `${base}/${path}/${id}`);
const qaUsers = buildUrl('https://qa.example.com')('users');
console.log(qaUsers(7));

const normalisePrice = pipe((s) => s.trim(), (s) => s.replace(/[^0-9.]/g, ''), Number);
console.log(normalisePrice('  $1,299.50 '));
console.log(compose((x) => x + 1, (x) => x * 10)(2), pipe((x) => x + 1, (x) => x * 10)(2));
```

> [!OUTPUT]
> ```text
> computed 2 times
> creating test DB...
> db-1 db-1
> https://qa.example.com/users/7
> 1299.5
> 21 30
> ```

Automation uses: `memoize` an expensive auth-token fetch per role; `once` for one-time global setup; `pipe` to compose data-normalising steps for UI text before comparing it.

## Deep Clone and Deep Equal

```js
function deepClone(value, seen = new WeakMap()) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value);
  if (seen.has(value)) return seen.get(value);          // circular references
  const copy = Array.isArray(value) ? [] : {};
  seen.set(value, copy);
  for (const key of Object.keys(value)) copy[key] = deepClone(value[key], seen);
  return copy;
}

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
}

const src = { user: { name: 'Asha', roles: ['qa'] }, created: new Date(0) };
src.self = src;
const cl = deepClone(src);
cl.user.roles.push('admin');
console.log(src.user.roles, cl.self === cl, cl.created instanceof Date);

console.log(deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }));
console.log(deepEqual({ a: 1, b: 2 }, { b: 2, a: 1 }));
console.log(deepEqual([1, 2], { 0: 1, 1: 2 }), deepEqual(NaN, NaN));
```

> [!OUTPUT]
> ```text
> [ 'qa' ] true true
> true
> true
> false true
> ```

In real code, use `structuredClone` and the `toEqual` matcher. Interviewers ask for these to see recursion, type checks and edge cases (null, arrays vs objects, NaN, circular references).

## flatten, chunk, groupBy (no built-ins)

```js
const flatten = (arr) =>
  arr.reduce((acc, x) => (Array.isArray(x) ? acc.concat(flatten(x)) : acc.concat([x])), []);

const chunk = (arr, size) =>
  Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));

const groupBy = (arr, keyFn) =>
  arr.reduce((acc, x) => {
    const k = keyFn(x);
    (acc[k] ||= []).push(x);
    return acc;
  }, {});

console.log(flatten([1, [2, [3, [4]], 5]]));
console.log(chunk(['t1', 't2', 't3', 't4', 't5'], 2));
console.log(groupBy(['login.spec', 'cart.spec', 'login.api'], (f) => f.split('.')[0]));
```

> [!OUTPUT]
> ```text
> [ 1, 2, 3, 4, 5 ]
> [ [ 't1', 't2' ], [ 't3', 't4' ], [ 't5' ] ]
> { login: [ 'login.spec', 'login.api' ], cart: [ 'cart.spec' ] }
> ```

`chunk` is useful for batching API calls, e.g. creating 100 users in batches of 10 with `Promise.all` per batch so you don't overload the test environment.

## A Tiny Event Emitter

```js
class Emitter {
  #handlers = new Map();
  on(event, fn) {
    if (!this.#handlers.has(event)) this.#handlers.set(event, []);
    this.#handlers.get(event).push(fn);
    return () => this.off(event, fn);            // return an unsubscribe function
  }
  off(event, fn) {
    this.#handlers.set(event, (this.#handlers.get(event) ?? []).filter((h) => h !== fn));
  }
  once(event, fn) {
    const off = this.on(event, (...args) => { off(); fn(...args); });
  }
  emit(event, ...args) {
    for (const h of [...(this.#handlers.get(event) ?? [])]) h(...args);
  }
}

const bus = new Emitter();
const stop = bus.on('request', (url) => console.log('logged', url));
bus.once('request', (url) => console.log('first request only:', url));
bus.emit('request', '/api/login');
bus.emit('request', '/api/cart');
stop();
bus.emit('request', '/api/ignored');
console.log('done');
```

> [!OUTPUT]
> ```text
> logged /api/login
> first request only: /api/login
> logged /api/cart
> done
> ```

This is the same model as Playwright's `page.on('request', ...)`, `page.once('dialog', ...)` and `page.off(...)`. Node's built-in `EventEmitter` (from `node:events`) provides it ready-made.

# Predict the Output

Try each one before reading the answer. They cover the topics from all earlier chapters. Every output was produced by running the code in Node.js.

#### P1. Hoisting

```js
console.log(a);
var a = 5;
console.log(typeof b);
function b() {}
```

> [!OUTPUT]
> ```text
> undefined
> function
> ```

`var a` is hoisted and initialised with `undefined`; function declarations are hoisted completely.

#### P2. TDZ

```js
try { console.log(x); let x = 1; } catch (e) { console.log(e.name); }
```

> [!OUTPUT]
> ```text
> ReferenceError
> ```

#### P3. Coercion mix

```js
console.log(1 + '2', '3' - 1, '5' * '2', true + 1, [] + [], [] + {}, null + 1, undefined + 1);
```

> [!OUTPUT]
> ```text
> 12 2 10 2  [object Object] 1 NaN
> ```

`+` with a string concatenates; other arithmetic operators convert to numbers. `[] + []` is the empty string, which is why there's a double space in the output.

#### P4. Equality

```js
console.log(0 == '', 0 == '0', '' == '0', null == undefined, null == 0, NaN == NaN, [1] == 1);
```

> [!OUTPUT]
> ```text
> true true false true false false true
> ```

`==` isn't transitive: `0 == ''` and `0 == '0'`, but `'' != '0'`. Use `===`.

#### P5. Closures in loops

```js
var fns = [];
for (var i = 0; i < 3; i++) fns.push(() => i);
const lets = [];
for (let j = 0; j < 3; j++) lets.push(() => j);
console.log(fns.map((f) => f()), lets.map((f) => f()));
```

> [!OUTPUT]
> ```text
> [ 3, 3, 3 ] [ 0, 1, 2 ]
> ```

#### P6. `this` in an arrow function inside an object

```js
const page = {
  name: 'Cart',
  regular() { return this.name; },
  arrow: () => typeof this,
  nested() { return [1].map(() => this.name)[0]; },
};
console.log(page.regular(), page.arrow(), page.nested());
```

> [!OUTPUT]
> ```text
> Cart object Cart
> ```

The arrow in `arrow` takes `this` from the module scope. In a CommonJS file, that's `module.exports` (an object). The arrow inside `nested` inherits `nested`'s `this`.

#### P7. Typeof oddities

```js
console.log(typeof null, typeof NaN, typeof [], typeof function () {}, typeof undefined, typeof 10n);
```

> [!OUTPUT]
> ```text
> object number object function undefined bigint
> ```

#### P8. Floating point

```js
console.log(0.1 + 0.2 === 0.3, (0.1 + 0.2).toFixed(2), Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON);
```

> [!OUTPUT]
> ```text
> false 0.30 true
> ```

When comparing calculated prices in tests, round both sides (or compare in cents) instead of using exact float equality. `toBeCloseTo` exists for this.

#### P9. Event loop basics

```js
setTimeout(() => console.log('timeout'), 0);
(async () => {
  console.log('async start');
  await undefined;
  console.log('after await');
})();
Promise.resolve().then(() => console.log('then'));
console.log('sync');
```

> [!OUTPUT]
> ```text
> async start
> sync
> after await
> then
> timeout
> ```

#### P10. Promise executor is synchronous

```js
const p = new Promise((resolve) => {
  console.log('executor');
  resolve('value');
  resolve('ignored');
  console.log('still runs');
});
p.then((v) => console.log(v));
console.log('end');
```

> [!OUTPUT]
> ```text
> executor
> still runs
> end
> value
> ```

#### P11. Returning from `.then` vs not returning

```js
Promise.resolve(1)
  .then((x) => { x + 1; })
  .then((x) => console.log('A', x));
Promise.resolve(1)
  .then((x) => x + 1)
  .then((x) => console.log('B', x));
```

> [!OUTPUT]
> ```text
> A undefined
> B 2
> ```

Braces without `return` give `undefined`. The same bug in helper functions makes tests assert on `undefined`.

#### P12. Error in `.then` skips to `.catch`

```js
Promise.resolve()
  .then(() => { throw new Error('step 1 failed'); })
  .then(() => console.log('step 2'))
  .catch((e) => { console.log('caught', e.message); return 'recovered'; })
  .then((v) => console.log('after catch:', v));
```

> [!OUTPUT]
> ```text
> caught step 1 failed
> after catch: recovered
> ```

#### P13. Array mutation through a reference

```js
const a = [1, 2, 3];
const b = a;
b.push(4);
const c = [...a];
c.push(5);
console.log(a, b === a, c.length);
```

> [!OUTPUT]
> ```text
> [ 1, 2, 3, 4 ] true 5
> ```

#### P14. `const` with objects

```js
const config = { retries: 0 };
config.retries = 2;
console.log(config.retries);
try { config = {}; } catch (e) { console.log(e.name); }
```

> [!OUTPUT]
> ```text
> 2
> TypeError
> ```

#### P15. `map` with `parseInt`

```js
console.log(['10', '10', '10'].map(parseInt));
```

> [!OUTPUT]
> ```text
> [ 10, NaN, 2 ]
> ```

The calls are `parseInt('10', 0)`, `parseInt('10', 1)` and `parseInt('10', 2)`.

#### P16. Default parameters and `undefined`

```js
function greet(name = 'Guest') { return `Hi ${name}`; }
console.log(greet(), greet(undefined), greet(null), greet(''));
```

> [!OUTPUT]
> ```text
> Hi Guest Hi Guest Hi null Hi 
> ```

The default applies only for `undefined`.

#### P17. `||` vs `??`

```js
const timeout = 0;
console.log(timeout || 30000, timeout ?? 30000, '' || 'default', '' ?? 'default');
```

> [!OUTPUT]
> ```text
> 30000 0 default 
> ```

`||` treats `0` and `''` as missing. `??` only treats `null`/`undefined` as missing. This matters for config values like `retries: 0`.

#### P18. Object keys are strings

```js
const obj = {};
obj[1] = 'number key';
obj['1'] = 'string key';
obj[{}] = 'object key';
console.log(Object.keys(obj), obj['[object Object]']);
```

> [!OUTPUT]
> ```text
> [ '1', '[object Object]' ] object key
> ```

Use a `Map` when you need non-string keys.

#### P19. `delete` on an array

```js
const arr = ['a', 'b', 'c'];
delete arr[1];
console.log(arr.length, arr[1], 1 in arr);
```

> [!OUTPUT]
> ```text
> 3 undefined false
> ```

#### P20. String immutability

```js
let s = 'test';
s[0] = 'b';
s.toUpperCase();
console.log(s);
```

> [!OUTPUT]
> ```text
> test
> ```

#### P21. Closure counter shared vs separate

```js
function makeCounter() { let n = 0; return () => ++n; }
const c1 = makeCounter();
const c2 = makeCounter();
c1(); c1();
console.log(c1(), c2());
```

> [!OUTPUT]
> ```text
> 3 1
> ```

#### P22. Sorting mutates

```js
const scores = [3, 1, 2];
const sorted = scores.sort();
console.log(scores, sorted === scores);
```

> [!OUTPUT]
> ```text
> [ 1, 2, 3 ] true
> ```

#### P23. Spread order

```js
const defaults = { headless: true, retries: 1 };
console.log({ ...defaults, retries: 3 }, { retries: 3, ...defaults });
```

> [!OUTPUT]
> ```text
> { headless: true, retries: 3 } { retries: 1, headless: true }
> ```

The last value for a key wins: in the second object, `...defaults` comes after `retries: 3` and overwrites it with 1. The key still keeps its **first** position. Put overrides last.

#### P24. async function return value

```js
async function getCount() { return 5; }
const r = getCount();
console.log(r instanceof Promise, r == 5);
r.then((v) => console.log(v === 5));
```

> [!OUTPUT]
> ```text
> true false
> true
> ```

A missing `await` gives you the promise, not the value, so `expect(getCount()).toBe(5)` fails.

#### P25. `finally` doesn't change the result (unless it throws)

```js
Promise.resolve('order-1')
  .finally(() => 'ignored')
  .then((v) => console.log('value:', v));
Promise.reject(new Error('fail'))
  .finally(() => console.log('cleanup ran'))
  .catch((e) => console.log('still rejected:', e.message));
```

> [!OUTPUT]
> ```text
> cleanup ran
> value: order-1
> still rejected: fail
> ```

The return value of `finally` is ignored, so the original result passes through. `cleanup ran` prints first because the rejected chain reaches its `finally` handler earlier in the microtask queue than the first chain reaches its `then`.

## Question Bank: Utilities and Puzzles

### Intermediate

#### Q1. Explain debounce vs throttle with an example from a web app you tested.
Debounce waits until activity stops (a search box calls the API 300 ms after the last keystroke). Throttle limits the rate (an infinite-scroll handler runs at most every 200 ms). In tests, a debounced input means intermediate keystrokes produce no request, so wait for the final response or result.

#### Q2. Why should the `retry` helper not be used around assertions in Playwright?
Web-first assertions already retry until their timeout, and `expect.poll`/`toPass` cover custom checks. Wrapping assertions in your own retry multiplies the timeouts, hides real flakiness, and loses Playwright's clear error messages. Use retry for unstable **setup** dependencies (auth tokens, test-data APIs) only.

### Advanced

#### Q3. What edge cases must a `Promise.all` polyfill handle?
An empty array, non-promise values, preserving input order, rejecting on the first failure, and resolving only once.

#### Q4. How would you memoize an async function, such as fetching a login token per role, so that parallel calls share one request?
Cache the **promise**, not the resolved value: `if (!cache.has(role)) cache.set(role, fetchToken(role)); return cache.get(role);`. Parallel callers get the same in-flight promise. Delete the entry on rejection so later calls can retry.

### Tricky

#### Q5. In the debounce implementation, why use `function (...args)` and `fn.apply(this, args)` instead of an arrow function?
So the debounced wrapper keeps the `this` of the call site when it's used as a method (`obj.search = debounce(obj.search, 300)`). An arrow function wrapper would lose the caller's `this`.

> [!FOLLOWUP] "Implement `Promise.race`." (resolve or reject with the first item to settle: `items.forEach(p => Promise.resolve(p).then(resolve, reject))`) - "Make `retry` add random jitter — why?" (to avoid many clients retrying at exactly the same moment) - "How would you test your `debounce` function?" (with fake timers: Jest/Vitest `useFakeTimers`, or Playwright's `page.clock` for browser code).
