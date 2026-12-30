# Asynchronous JavaScript

Almost every line of a Playwright test is asynchronous: `await page.goto()`, `await locator.click()`, `await expect(...)`. Browsers, networks and file systems are slow, and JavaScript runs on **one thread**, so it can't block and wait. Async programming lets JavaScript start an operation, continue with other work, and handle the result later.

If you understand this chapter, you'll understand the most common automation bug of all: **a missing `await`**.

# Callbacks

A **callback** is a function passed to another function to be called later, for example when an operation finishes.

```js
function fetchUser(id, callback) {
  setTimeout(() => callback(null, { id, name: 'QA User' }), 10);
}

fetchUser(7, (err, user) => {
  if (err) return console.error(err);
  console.log('Got', user.name);
});
console.log('Request sent');
```

> [!OUTPUT]
> ```text
> Request sent
> Got QA User
> ```

The node-style convention is `callback(error, result)`.

## Callback Hell

Dependent steps nest deeper and deeper (the "pyramid of doom"), and error handling repeats at every level:

```js
login(user, (err, session) => {
  if (err) return done(err);
  createOrder(session, (err, order) => {
    if (err) return done(err);
    pay(order, (err, receipt) => {
      if (err) return done(err);
      sendEmail(receipt, (err) => { /* ...and so on */ });
    });
  });
});
```

Problems: hard to read, error handling is duplicated, no `try/catch`, and parallelism is hard. **Promises** and **async/await** solve this.

# Promises

A **Promise** is an object representing a value that will be available later: the eventual result (or failure) of an async operation.

## States

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Fulfilled: resolve(value)
  Pending --> Rejected: reject(error)
  Fulfilled --> [*]
  Rejected --> [*]
```

A promise settles **once**. Later calls to `resolve`/`reject` are ignored.

## Creating and Consuming

```js
function delay(ms, value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function failAfter(ms, message) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms));
}

delay(10, 'page loaded')
  .then((v) => { console.log(v); return v.length; }) // the return value goes to the next then
  .then((len) => console.log('length', len))
  .then(() => failAfter(5, 'API 500'))
  .then(() => console.log('never runs'))
  .catch((e) => console.log('caught:', e.message))
  .finally(() => console.log('cleanup'));
```

> [!OUTPUT]
> ```text
> page loaded
> length 11
> caught: API 500
> cleanup
> ```

Key rules of chaining:
- Each `.then` returns a **new** promise.
- Returning a value passes it on; returning a promise makes the chain wait for it.
- A thrown error or a rejection skips to the next `.catch`.
- `.finally` runs either way and doesn't receive the value.

## Promise Combinators

| Method | Resolves when | Rejects when | Use in automation |
|--------|---------------|--------------|-------------------|
| `Promise.all([...])` | **All** fulfil → array of values (in order) | **Any** rejects (fail-fast) | Wait for a click AND a response together; create test data in parallel |
| `Promise.allSettled([...])` | All settle → array of `{status, value/reason}` | Never | Clean up many resources, report each result |
| `Promise.race([...])` | The **first** to settle (fulfil or reject) | The first settles with a rejection | Implement a timeout around an operation |
| `Promise.any([...])` | The **first** to fulfil | **All** reject → `AggregateError` | Try several mirrors or endpoints, take the first success |

```js
const ok = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const bad = (ms, m) => new Promise((_, j) => setTimeout(() => j(new Error(m)), ms));

(async () => {
  console.log(await Promise.all([ok(20, 'A'), ok(10, 'B')]));
  try { await Promise.all([ok(20, 'A'), bad(10, 'B failed')]); }
  catch (e) { console.log('all ->', e.message); }

  const settled = await Promise.allSettled([ok(5, 'A'), bad(5, 'B failed')]);
  console.log(settled.map((s) => s.status));

  console.log('race ->', await Promise.race([ok(30, 'slow'), ok(10, 'fast')]));
  console.log('any ->', await Promise.any([bad(5, 'x'), ok(15, 'first success')]));
  try { await Promise.any([bad(5, 'x'), bad(5, 'y')]); }
  catch (e) { console.log('any all failed ->', e.constructor.name, e.errors.length); }
})();
```

> [!OUTPUT]
> ```text
> [ 'A', 'B' ]
> all -> B failed
> [ 'fulfilled', 'rejected' ]
> race -> fast
> any -> first success
> any all failed -> AggregateError 2
> ```

### The most important Playwright use of `Promise.all`

When an action **triggers** an event, start waiting *before* the action, otherwise you might miss the event:

```ts
// Wait for the popup and click at the same time
const [popup] = await Promise.all([
  page.waitForEvent('popup'),
  page.getByRole('link', { name: 'Open invoice' }).click(),
]);

// Modern alternative: create the wait promise first, then act, then await it
const responsePromise = page.waitForResponse('**/api/orders');
await page.getByRole('button', { name: 'Place order' }).click();
const response = await responsePromise;
```

> [!OUTDATED] `await page.click(...)` followed by `await page.waitForResponse(...)` is a race-condition bug: the response may arrive before you start waiting. Always start the wait first.

# async / await

`async`/`await` is syntax on top of promises that makes async code read like synchronous code.

- An `async` function **always returns a promise**. A returned value becomes a fulfilled promise; a thrown error becomes a rejected one.
- `await` pauses *that function* until the promise settles, then gives you the value (or throws the error). Other code keeps running in the meantime.

```js
async function getStatus() {
  return 200;
}
console.log(getStatus() instanceof Promise);
getStatus().then((s) => console.log('status', s));

async function checkout() {
  try {
    await Promise.reject(new Error('Payment declined'));
  } catch (e) {
    console.log('Handled:', e.message);
    return 'retry';
  } finally {
    console.log('Close dialog');
  }
}
checkout().then((r) => console.log('Result:', r));
```

> [!OUTPUT]
> ```text
> true
> status 200
> Handled: Payment declined
> Close dialog
> Result: retry
> ```

## Sequential vs Parallel

```js
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));

(async () => {
  let t = Date.now();
  const a = await wait(100, 'user');
  const b = await wait(100, 'product');      // starts only after a finishes
  console.log('sequential ~', Math.round((Date.now() - t) / 100) * 100, 'ms');

  t = Date.now();
  const [c, d] = await Promise.all([wait(100, 'user'), wait(100, 'product')]);
  console.log('parallel ~', Math.round((Date.now() - t) / 100) * 100, 'ms');
})();
```

> [!OUTPUT]
> ```text
> sequential ~ 200 ms
> parallel ~ 100 ms
> ```

Use sequential when step 2 needs step 1's result (log in → use the token). Use parallel for independent work, such as creating 5 test users through the API.

> [!WARNING] Don't run **UI actions** on the same page in parallel with `Promise.all` (two `fill()` calls at once). The page is one user; actions must be ordered. Parallelise API calls and independent setup, not clicks.

## The `forEach` + `async` Pitfall

`forEach` ignores the promises returned by an async callback, so it doesn't wait:

```js
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ids = [1, 2, 3];

(async () => {
  ids.forEach(async (id) => { await wait(10); console.log('forEach deleted', id); });
  console.log('forEach finished?');            // prints first: nothing was awaited

  await wait(50);
  for (const id of ids) { await wait(10); console.log('for-of deleted', id); }
  console.log('for-of finished');               // prints after all deletes

  await Promise.all(ids.map(async (id) => { await wait(10); return id; }));
  console.log('parallel map finished');
})();
```

> [!OUTPUT]
> ```text
> forEach finished?
> forEach deleted 1
> forEach deleted 2
> forEach deleted 3
> for-of deleted 1
> for-of deleted 2
> for-of deleted 3
> for-of finished
> parallel map finished
> ```

In Playwright, `rows.forEach(async r => await r.click())` lets the test finish before the clicks happen. You'll see errors like "Target page, context or browser has been closed". Use `for...of` for sequential actions, or `Promise.all(arr.map(...))` for parallel non-UI work.

## The Missing `await` Bug

```ts
test('buggy', async ({ page }) => {
  await page.goto('/cart');
  page.getByRole('button', { name: 'Checkout' }).click();  // missing await!
  expect(page).toHaveURL(/checkout/);                       // missing await: the assertion never really runs
});
```

Symptoms: the test passes while it should fail, random "page closed" errors, steps running out of order. Prevention: always `await` Playwright actions and web-first assertions, and enable the ESLint rules `@typescript-eslint/no-floating-promises` and `playwright/missing-playwright-await`.

## Top-level await

In ES modules (`.mjs` or `"type": "module"`), `await` works at the top level of the file without an async function. In CommonJS it doesn't. Playwright test bodies are already async functions, so you rarely need this in tests. It's useful in setup scripts.

# The Event Loop

## The Pieces

| Piece | What it is |
|-------|-----------|
| Call stack | Where the currently running functions sit. JavaScript runs one frame at a time. |
| Web APIs / Node APIs | Timers, network and file I/O run *outside* the JavaScript thread |
| Macrotask queue (task queue) | Callbacks of `setTimeout`, `setInterval`, I/O, UI events, `setImmediate` (Node) |
| Microtask queue | Promise callbacks (`then/catch/finally`, the code after `await`), `queueMicrotask`, `MutationObserver` |
| `process.nextTick` queue (Node only) | Runs even before promise microtasks |

```mermaid
flowchart LR
  S["Call stack runs sync code"] --> E{"Stack empty?"}
  E -- yes --> M["Run ALL microtasks: promises, queueMicrotask"]
  M --> R["Browser may render"]
  R --> T["Take ONE macrotask: timer, I/O"]
  T --> S
```

**The algorithm:**
1. Run the synchronous code until the call stack is empty.
2. Run **all** microtasks (including any new ones added meanwhile).
3. Take **one** macrotask and run it.
4. Repeat from step 2.

## The Classic Ordering Puzzle

```js
console.log('1 sync start');
setTimeout(() => console.log('6 timeout'), 0);
Promise.resolve()
  .then(() => console.log('3 micro 1'))
  .then(() => console.log('5 micro 2'));
queueMicrotask(() => console.log('4 queueMicrotask'));
console.log('2 sync end');
```

> [!OUTPUT]
> ```text
> 1 sync start
> 2 sync end
> 3 micro 1
> 4 queueMicrotask
> 5 micro 2
> 6 timeout
> ```

Why: sync code first (1, 2). Then microtasks in queue order: `micro 1` and `queueMicrotask` were queued during the sync run. `micro 2` is queued only when `micro 1` finishes, so it comes third. The timeout is a macrotask and waits until all microtasks are done, even with a delay of 0.

## await and the Microtask Queue

Code after an `await` runs as a microtask:

```js
async function task() {
  console.log('B inside task, before await');
  await null;
  console.log('E after await (microtask)');
}
console.log('A start');
setTimeout(() => console.log('F timeout'), 0);
task();
Promise.resolve().then(() => console.log('D promise then'));
console.log('C end');
```

> [!OUTPUT]
> ```text
> A start
> B inside task, before await
> C end
> E after await (microtask)
> D promise then
> F timeout
> ```

The part of `task` before `await` runs synchronously. The continuation after `await` is queued before the `.then` callback (because `task()` was called first), so E prints before D.

## Node-specific: nextTick and setImmediate

```js
setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));
Promise.resolve().then(() => console.log('promise'));
process.nextTick(() => console.log('nextTick'));
console.log('sync');
```

> [!OUTPUT]
> ```text
> sync
> nextTick
> promise
> timeout     <- these last two can swap
> immediate   <- between runs (see below)
> ```

`nextTick` runs before promise microtasks. Between the `timeout` and `immediate` callbacks, the order is **not guaranteed** when they're scheduled from the main module (it depends on process timing). Inside an I/O callback, `setImmediate` always runs first. Interviewers like to ask about this non-determinism.

## Why Testers Should Care

- **Blocking the loop:** a long synchronous loop (e.g. parsing a 200 MB file with `readFileSync` + `JSON.parse`) freezes everything, including Playwright's communication with the browser. Prefer streaming or async APIs.
- **`setTimeout(0)` isn't immediate:** it waits for all microtasks.
- **Fixed sleeps:** `await new Promise(r => setTimeout(r, 5000))` and `page.waitForTimeout(5000)` make tests slow and flaky. Wait for a *condition* instead (`expect(...).toBeVisible()`, `expect.poll`).
- **Unhandled rejections:** a promise rejected without a `catch` triggers an `unhandledRejection` event. In Node 15+, the process crashes by default, which shows up as a mysterious worker crash in a test run.

## Question Bank: Async and Event Loop

### Beginner

#### Q1. What is a Promise?
An object representing the eventual result of an async operation. It's in one of three states — pending, fulfilled or rejected — and it settles only once. You consume it with `.then/.catch/.finally` or `await`.

#### Q2. What does `async` do to a function?
It makes the function always return a promise and allows `await` inside it. A returned value becomes a resolved promise; a thrown error becomes a rejected promise.

#### Q3. Why do we write `await` before Playwright actions?
Every Playwright action returns a promise (it talks to the browser asynchronously). Without `await`, the test continues immediately, so steps run out of order, assertions may never be checked, and errors appear later or not at all.

#### Q4. Is JavaScript single-threaded?
Its execution of your code is single-threaded: one call stack. Concurrency comes from the event loop plus the host environment (browser or Node), which runs timers, network and I/O in the background and queues callbacks.

### Intermediate

#### Q5. Difference between `Promise.all` and `Promise.allSettled`?
`all` rejects as soon as any promise rejects (fail-fast) and gives you only the values on success. `allSettled` always waits for every promise and gives the status of each. Use `allSettled` when you need every outcome, for example in cleanup.

#### Q6. Microtask vs macrotask?
Microtasks (promise callbacks, the code after `await`, `queueMicrotask`) run right after the current synchronous code, and **all** of them run before the next macrotask. Macrotasks (`setTimeout`, `setInterval`, I/O, events) run one per loop iteration.

#### Q7. How do you run 3 API setup calls in parallel and wait for all of them?
`const [user, product, coupon] = await Promise.all([createUser(), createProduct(), createCoupon()]);`. If any fails, the whole `await` throws. Use `allSettled` if partial success is acceptable.

#### Q8. What is wrong with `items.forEach(async (i) => await deleteItem(i))`?
`forEach` doesn't wait for the async callbacks, so the code after it runs before any deletes finish, and errors become unhandled rejections. Use `for...of` with `await`, or `await Promise.all(items.map(deleteItem))`.

### Advanced

#### Q9. Implement a timeout wrapper for any promise.

```js
function withTimeout(promise, ms, label = 'operation') {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

withTimeout(new Promise((r) => setTimeout(() => r('ok'), 50)), 10, 'login')
  .catch((e) => console.log(e.message));
```

> [!OUTPUT]
> ```text
> login timed out after 10ms
> ```

Clearing the timer in `finally` prevents a dangling timer from keeping the process alive.

#### Q10. Predict the output.

```js
console.log('a');
setTimeout(() => console.log('b'), 0);
Promise.resolve().then(() => {
  console.log('c');
  setTimeout(() => console.log('d'), 0);
  Promise.resolve().then(() => console.log('e'));
});
console.log('f');
```

> [!OUTPUT]
> ```text
> a
> f
> c
> e
> b
> d
> ```

Sync: a, f. Microtasks: c, which queues the microtask e (it runs before any timer) and the timer d. Macrotasks in order: b, then d.

#### Q11. What happens to an unhandled promise rejection in Node?
Node emits `unhandledRejection`. Since Node 15 the default mode is `throw`, which crashes the process. In a Playwright run this appears as a worker error. Always `await` or `.catch` promises.

### Scenario

#### Q12. A test intermittently fails with "Target page, context or browser has been closed". What JavaScript cause do you suspect first?
A floating promise: an action without `await`, an async callback inside `forEach`, or an event handler doing async work after the test ended. The test finished, the fixtures closed the page, then the un-awaited action tried to run. Search for missing awaits (and enable the lint rules).

#### Q13. You need to click a button that opens a new tab and then work in the new tab. How do you write it, and why?
Start waiting for the new page before clicking: `const pagePromise = context.waitForEvent('page'); await button.click(); const newPage = await pagePromise;`. If you click first and then wait, the event can fire before the listener exists and the wait times out.

### Tricky

#### Q14. Does `await` block the whole program?
No. It suspends only the current async function. The event loop keeps running other callbacks, timers and other async functions.

#### Q15. What does `await` do with a non-promise value?
It wraps it in a resolved promise. `await 5` gives 5, but the rest of the function still continues asynchronously, as a microtask.

#### Q16. What does `new Promise(r => { console.log('x'); r(); })` print, and when?
It prints `x` immediately and synchronously: the executor function runs right away during construction. Only the `.then` callbacks are asynchronous.

> [!FOLLOWUP] "What is the difference between `return await` and `return` in an async function?" (they behave the same, except inside try/catch, where `return await` lets the local catch handle a rejection) - "Why is `waitForTimeout` discouraged?" (fixed waits are slow when the app is fast and flaky when it's slow — wait for conditions) - "What are async iterators?" (`for await (const chunk of stream)` consumes async sequences such as file streams).
