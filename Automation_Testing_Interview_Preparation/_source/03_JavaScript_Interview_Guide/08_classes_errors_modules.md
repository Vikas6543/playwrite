# Classes and Inheritance

Page Object Model (POM) classes, API clients, fixtures and custom reporters are all built with JavaScript classes. You need to read and write them confidently.

## Class Anatomy

```js
class BasePage {
  static instances = 0;            // static field: belongs to the class
  #visits = 0;                     // private field: only accessible inside the class

  constructor(name, url) {
    this.name = name;              // public instance field
    this.url = url;
    BasePage.instances++;
  }

  open() {                         // method (lives on BasePage.prototype)
    this.#visits++;
    return `Opening ${this.url}`;
  }

  get visits() { return this.#visits; }   // getter

  static describe() { return `BasePage created ${BasePage.instances} time(s)`; }
}

class LoginPage extends BasePage {
  constructor() {
    super('Login', '/login');      // must call super before using `this`
  }

  open() {                         // override
    return super.open() + ' and waiting for the form';
  }

  login(user) { return `${this.name}: logging in as ${user}`; }
}

const lp = new LoginPage();
console.log(lp.open());
console.log(lp.login('qa_user'));
console.log(lp.visits, lp instanceof BasePage, BasePage.describe());
console.log(typeof LoginPage, Object.keys(lp));
```

> [!OUTPUT]
> ```text
> Opening /login and waiting for the form
> Login: logging in as qa_user
> 1 true BasePage created 1 time(s)
> function [ 'name', 'url' ]
> ```

| Feature | Syntax | Notes |
|---------|--------|-------|
| Constructor | `constructor(...)` | Only one per class |
| Inheritance | `class B extends A` | Single inheritance only |
| Parent call | `super(...)`, `super.method()` | `super()` is required before `this` in a subclass constructor |
| Static members | `static x`, `static m()` | Called on the class: `Cls.m()` |
| Private fields | `#field`, `#method()` | Real runtime privacy (ES2022), unlike TypeScript's `private` (compile-time only) |
| Getter/setter | `get x()`, `set x(v)` | Accessed like a property |
| Class fields | `name = 'x';` | Initialised per instance before the constructor body runs |

> [!INTERVIEW] Classes are "syntactic sugar" over prototypes: `typeof` a class is `'function'` and methods live on `Class.prototype`. But classes differ from plain functions in several ways: they aren't hoisted for use before definition (TDZ), calling one without `new` throws, and their bodies are always in strict mode.

## A Playwright Page Object in TypeScript

```ts
import { type Page, type Locator, expect } from '@playwright/test';

export class LoginPage {
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.username = page.getByLabel('Username');
    this.password = page.getByLabel('Password');
    this.submit = page.getByRole('button', { name: 'Sign in' });
    this.error = page.getByRole('alert');
  }

  async goto() {
    await this.page.goto('/login');
  }

  async login(user: string, pass: string) {
    await this.username.fill(user);
    await this.password.fill(pass);
    await this.submit.click();
  }

  async expectError(text: string | RegExp) {
    await expect(this.error).toHaveText(text);
  }
}
```

Locators are lazy, so it's safe to create them in the constructor; nothing is queried until an action or assertion runs. Constructors can't be `async`, so navigation goes in a method like `goto()`.

## Composition vs Inheritance

Deep hierarchies (`BasePage → AuthenticatedPage → DashboardPage → ...`) become fragile. Prefer **composition**: a page *has* a `Header` component and a `Table` component object, rather than *being* a subclass of everything.

```ts
class Header {
  constructor(private page: Page) {}
  readonly cartBadge = () => this.page.getByTestId('cart-count');
  async logout() { await this.page.getByRole('button', { name: 'Logout' }).click(); }
}

class ProductsPage {
  readonly header: Header;
  constructor(private page: Page) { this.header = new Header(page); }
}
```

# Prototypes and the Prototype Chain

Every object has an internal link (`[[Prototype]]`) to another object. When a property isn't found on the object, JavaScript looks it up along this chain until it reaches `null`.

```mermaid
flowchart TB
  lp["lp (instance): name, url"] --> LP["LoginPage.prototype: open, login"]
  LP --> BP["BasePage.prototype: open, visits"]
  BP --> OP["Object.prototype: toString, hasOwnProperty"]
  OP --> N["null"]
```

```js
function Car(model) { this.model = model; }          // pre-ES6 "constructor function"
Car.prototype.drive = function () { return `${this.model} drives`; };

const c = new Car('Swift');
console.log(c.drive());
console.log(Object.getPrototypeOf(c) === Car.prototype);
console.log(c.hasOwnProperty('model'), c.hasOwnProperty('drive'));
console.log(Object.getPrototypeOf(Car.prototype) === Object.prototype);

const base = { greet() { return 'hi from base'; } };
const child = Object.create(base);
child.name = 'child';
console.log(child.greet(), Object.keys(child));
```

> [!OUTPUT]
> ```text
> Swift drives
> true
> true false
> true
> hi from base [ 'name' ]
> ```

What `new Car('Swift')` does:
1. It creates an empty object.
2. It links the object's prototype to `Car.prototype`.
3. It calls `Car` with `this` set to the new object.
4. It returns that object (unless the function returns another object).

| Term | Meaning |
|------|---------|
| `obj.__proto__` | Legacy accessor for an object's prototype. Use `Object.getPrototypeOf` instead |
| `Fn.prototype` | The object that will become the prototype of instances made with `new Fn()` |
| `Object.create(proto)` | Makes a new object with the given prototype |
| Own vs inherited property | `Object.hasOwn(obj, k)` vs `k in obj` |

> [!OUTDATED] Modifying built-in prototypes (`Array.prototype.last = ...`) is "monkey patching": it can clash with future language features and other libraries. Don't do it in test frameworks.

# Error Handling

## try / catch / finally and Error Types

```js
function parsePrice(text) {
  if (typeof text !== 'string') throw new TypeError(`Expected string, got ${typeof text}`);
  const n = Number(text.replace(/[^0-9.]/g, ''));
  if (Number.isNaN(n) || text.trim() === '') throw new RangeError(`Not a price: "${text}"`);
  return n;
}

for (const input of ['$12.50', 42, '']) {
  try {
    console.log('parsed', parsePrice(input));
  } catch (e) {
    console.log(e.name, '-', e.message, '-', e instanceof Error);
  } finally {
    console.log('checked', JSON.stringify(input));
  }
}
```

> [!OUTPUT]
> ```text
> parsed 12.5
> checked "$12.50"
> TypeError - Expected string, got number - true
> checked 42
> RangeError - Not a price: "" - true
> checked ""
> ```

| Built-in error | Typical cause |
|----------------|---------------|
| `TypeError` | Calling something that's not a function; reading a property of `undefined`/`null` |
| `ReferenceError` | Using an undeclared variable; TDZ access |
| `SyntaxError` | Bad code, or `JSON.parse` of invalid JSON |
| `RangeError` | Invalid length or number arguments; too much recursion ("Maximum call stack size exceeded") |
| `AggregateError` | `Promise.any` when every promise rejected |

Playwright itself throws `errors.TimeoutError` (import `{ errors } from '@playwright/test'`) when an action or wait times out.

## Custom Errors with Cause

```js
class ApiError extends Error {
  constructor(message, { status, endpoint, cause } = {}) {
    super(message, { cause });
    this.name = 'ApiError';
    this.status = status;
    this.endpoint = endpoint;
  }
}

function createOrder() {
  try {
    JSON.parse('<html>502 Bad Gateway</html>');
  } catch (err) {
    throw new ApiError('Order creation failed', { status: 502, endpoint: '/api/orders', cause: err });
  }
}

try {
  createOrder();
} catch (e) {
  console.log(e.name, e.status, e.endpoint);
  console.log('caused by:', e.cause.name);
  console.log(e instanceof ApiError, e instanceof Error);
}
```

> [!OUTPUT]
> ```text
> ApiError 502 /api/orders
> caused by: SyntaxError
> true true
> ```

The `cause` option (ES2022) keeps the original error chain, which makes debugging a failure report much easier than a re-thrown message string.

## Errors in Async Code

```js
async function step() { throw new Error('element not found'); }

async function run() {
  try {
    await step();                          // awaited: caught here
  } catch (e) {
    console.log('caught:', e.message);
  }

  try {
    step().catch(() => {});                // not awaited: try/catch can't see it
    console.log('try block finished without error');
  } catch {
    console.log('never printed');
  }
}
run();
```

> [!OUTPUT]
> ```text
> caught: element not found
> try block finished without error
> ```

Rules:
- `try/catch` only catches rejections you `await` inside the try block.
- A `catch` that swallows errors (`catch {}`) in a test helper hides real failures. Either re-throw or add context and re-throw.
- In Playwright tests, often the best error handling is **none**: let the action or assertion fail and the report shows the step, error, trace and screenshot. Use `try/catch` for optional UI (a cookie banner that may or may not appear) or to add context.

```ts
// Optional cookie banner: handle it if it appears, ignore it otherwise
const accept = page.getByRole('button', { name: 'Accept cookies' });
try {
  await accept.click({ timeout: 3000 });
} catch {
  // banner not shown in this run: fine
}

// Modern alternative for overlays that appear at random times (Playwright 1.42+):
await page.addLocatorHandler(accept, async () => { await accept.click(); });
```

# Modules

| | ES Modules (ESM) | CommonJS (CJS) |
|--|--|--|
| Syntax | `import x from './a.js'`, `export const y` | `const x = require('./a')`, `module.exports = {...}` |
| Loading | Static, analysed before running; async-capable | Dynamic, synchronous, at runtime |
| Top-level `await` | Yes | No |
| `this` at top level | `undefined` | `module.exports` |
| File markers | `.mjs`, or `"type": "module"` in package.json | `.cjs`, or the default in Node without `"type"` |
| `__dirname` | Not available (use `import.meta.dirname`, Node 20.11+) | Available |
| Status | The standard; use for new code | Legacy but still common |

```ts
// named exports: import with braces, names must match
export const BASE_URL = 'https://qa.example.com';
export function buildUser() { /* ... */ }

// default export: one per module, importer picks any name
export default class CartPage { /* ... */ }

// importing
import CartPage, { BASE_URL, buildUser as makeUser } from './cart-page';
import * as data from './test-data';

// dynamic import: loads on demand, returns a promise (works in both ESM and CJS)
const { faker } = await import('@faker-js/faker');
```

> [!TIP] Playwright test files written in TypeScript can use `import`/`export` syntax regardless of module type; Playwright transpiles them. Many teams prefer **named exports** for page objects and helpers: they're easier to refactor, auto-import works better, and there's no naming mismatch between files.

# Strings and Regular Expressions

## Everyday String Methods

| Method | Example | Result |
|--------|---------|--------|
| `trim()` | `'  OK  '.trim()` | `'OK'` |
| `includes / startsWith / endsWith` | `'Order #123'.startsWith('Order')` | `true` |
| `split / join` | `'a,b'.split(',')` | `['a','b']` |
| `replace / replaceAll` | `'1,299'.replaceAll(',', '')` | `'1299'` |
| `slice(a, b)` | `'Welcome, Asha'.slice(9)` | `'Asha'` |
| `padStart` | `'7'.padStart(3, '0')` | `'007'` |
| `toLowerCase / toUpperCase` | for case-insensitive comparisons | |
| `at(-1)` | `'abc'.at(-1)` | `'c'` |
| `repeat` | `'ab'.repeat(3)` | `'ababab'` |
| Template literal | `` `Hello ${name}` `` | interpolation, multi-line |

Strings are **immutable**: every method returns a new string.

## Regex for Testers

```js
const text = 'Order #A-1029 placed on 2026-03-14. Total: $1,249.99 (3 items). Contact: help@shop.test';

console.log(text.match(/#([A-Z]-\d+)/)[1]);                       // capture group
console.log(text.match(/\d{4}-\d{2}-\d{2}/)[0]);                   // date
console.log(Number(text.match(/\$([\d,]+\.\d{2})/)[1].replace(/,/g, ''))); // price
console.log(text.match(/\d+/g).join(' '));                          // all numbers (g flag)

const { groups } = text.match(/Total: \$(?<amount>[\d,.]+) \((?<count>\d+) items\)/);
console.log(groups.amount, groups.count);                           // named groups

console.log(/^[\w.+-]+@[\w-]+\.[\w.]+$/.test('help@shop.test'));     // simple email check
console.log([...'id=1;id=22;id=333'.matchAll(/id=(\d+)/g)].map((m) => m[1]));
console.log('Hello   World  '.replace(/\s+/g, ' ').trim());
```

> [!OUTPUT]
> ```text
> A-1029
> 2026-03-14
> 1249.99
> 1029 2026 03 14 1 249 99 3
> 1,249.99 3
> true
> [ '1', '22', '333' ]
> Hello World
> ```

| Token | Meaning |
|-------|---------|
| `\d` `\w` `\s` | Digit, word char `[A-Za-z0-9_]`, whitespace |
| `.` | Any char except newline (escape with `\.` to match a dot) |
| `*` `+` `?` `{n,m}` | 0+, 1+, 0 or 1, between n and m |
| `^` `$` | Start, end of the string (or of a line with the `m` flag) |
| `(...)` `(?<name>...)` `(?:...)` | Capture group, named group, non-capturing group |
| `[abc]` `[^abc]` | Character set, negated set |
| Flags `g i m s u` | Global, ignore case, multiline, dotAll, unicode |

Regex in Playwright:

```ts
await expect(page).toHaveURL(/\/orders\/\d+$/);
await expect(page.getByRole('status')).toHaveText(/order placed/i);
await page.getByRole('button', { name: /^submit$/i }).click();
const orderId = (await page.getByTestId('order-id').textContent())?.match(/\d+/)?.[0];
```

> [!WARNING] A regex with the `g` flag is **stateful** with `.test()` and `.exec()`, because they track `lastIndex`. Reusing `const re = /a/g` in a loop gives alternating `true`/`false`. Don't use `g` with `test()`.

# Dates

```js
const d = new Date('2026-03-14T10:30:00Z');
console.log(d.toISOString());
console.log(d.getUTCMonth());            // 0-based month: March is 2
const plus7 = new Date(d);
plus7.setUTCDate(plus7.getUTCDate() + 7);
console.log(plus7.toISOString().slice(0, 10));
console.log(new Date('2026-02-30').toISOString().slice(0, 10)); // no error: rolls over!
console.log(String(new Date('2026-02-32')));
console.log(new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', dateStyle: 'medium' }).format(d));
```

> [!OUTPUT]
> ```text
> 2026-03-14T10:30:00.000Z
> 2
> 2026-03-21
> 2026-03-02
> Invalid Date
> 14 Mar 2026
> ```

Date pitfalls that break tests:
- V8 (Chrome, Node) silently rolls `2026-02-30` over to 2 March instead of rejecting it, while day 32 or month 13 give `Invalid Date`. Never trust `new Date()` to validate user input — test date-field validation against the app's rules.
- Months are 0-based in `new Date(y, m, d)` and `getMonth()`.
- `new Date('2026-03-14')` (date only) is parsed as **UTC**, but `new Date('2026-03-14T10:00')` (no zone) as **local time**.
- Tests that compute "today" fail on CI in a different time zone or around midnight. Pin the zone in Playwright (`use: { timezoneId: 'Asia/Kolkata', locale: 'en-IN' }`), or control time with `page.clock` (Playwright 1.45+), e.g. `await page.clock.setFixedTime(new Date('2026-03-14T10:00:00'))`.

# ES6+ Features at a Glance

| Version | Feature | One-line example |
|---------|---------|------------------|
| ES2015 (ES6) | `let`/`const`, arrow functions, classes, template literals, destructuring, default params, spread/rest, Promise, modules, Map/Set, `for...of`, Symbol | `const f = (a = 1) => a * 2;` |
| ES2016 | `Array.prototype.includes`, `**` | `2 ** 10` |
| ES2017 | `async/await`, `Object.entries/values`, `padStart` | `await fetchUser()` |
| ES2018 | Object spread/rest, `Promise.finally`, `for await`, named regex groups | `{...a, ...b}` |
| ES2019 | `flat/flatMap`, `Object.fromEntries`, optional `catch` binding | `try {} catch {}` |
| ES2020 | `?.`, `??`, `BigInt`, `Promise.allSettled`, `globalThis`, dynamic `import()` | `a?.b ?? 'x'` |
| ES2021 | `replaceAll`, `Promise.any`, `??=` `||=` `&&=`, numeric separators | `1_000_000` |
| ES2022 | Class fields, `#private`, top-level await, `.at()`, `Object.hasOwn`, error `cause` | `arr.at(-1)` |
| ES2023 | `toSorted/toReversed/toSpliced/with`, `findLast` | `arr.toSorted()` |
| ES2024 | `Object.groupBy`, `Map.groupBy`, `Promise.withResolvers` | `Object.groupBy(xs, f)` |
| ES2025 | Set methods (`union`, `intersection`, `difference`), iterator helpers, `RegExp.escape`, JSON modules | `a.union(b)` |

# Node.js Essentials for Automation

Your tests run in **Node.js**, not the browser. Code inside `page.evaluate(() => ...)` runs in the browser; everything else runs in Node.

```js
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-'));
const file = path.join(dir, 'users.json');

fs.writeFileSync(file, JSON.stringify([{ name: 'asha' }, { name: 'ravi' }]));
const users = JSON.parse(fs.readFileSync(file, 'utf-8'));
console.log(users.map((u) => u.name).join(','));
console.log(path.basename(file), path.extname(file));
console.log(fs.existsSync(file));

const env = process.env.TEST_ENV ?? 'qa';
console.log(`env=${env}`);
fs.rmSync(dir, { recursive: true, force: true });
```

> [!OUTPUT]
> ```text
> asha,ravi
> users.json .json
> true
> env=qa
> ```

| Need | Node API |
|------|----------|
| Read/write test data | `fs.readFileSync` / `fs.promises.readFile` |
| Build OS-independent paths | `path.join`, `path.resolve` (never concatenate with `'/'`) |
| Environment config | `process.env.BASE_URL` (often loaded from a `.env` file via `dotenv`, or Node 20.6+ `--env-file`) |
| CLI arguments | `process.argv` |
| Exit codes | `process.exit(1)` signals failure to CI |
| Run a shell command | `child_process.execSync` (e.g. for DB seed scripts) |

> [!WARNING] Never commit secrets in test data or config. Read them from environment variables that CI injects, and mask them in logs.

## Question Bank: Classes, Errors, Modules, Strings

### Beginner

#### Q1. What does `super()` do?
It calls the parent class's constructor. In a subclass constructor, you must call it before accessing `this`. `super.method()` calls the parent's version of an overridden method.

#### Q2. Difference between `throw new Error('x')` and `throw 'x'`?
Throwing a string loses the stack trace and the `name`/`message` structure, and `instanceof Error` checks fail. Always throw `Error` objects (or subclasses).

#### Q3. Named vs default export?
A module can have many named exports, imported by their exact names in braces. It can have one default export, which the importer can name anything. Named exports are safer for refactoring.

### Intermediate

#### Q4. What is the prototype chain?
The linked list of objects that JavaScript searches when a property isn't found on the object itself. It ends at `Object.prototype` and then `null`. Class inheritance is built on it.

#### Q5. `#private` vs TypeScript `private`?
`#field` is enforced by JavaScript at runtime: it can't be read from outside, not even with `obj['#field']`. TypeScript's `private` is only checked at compile time and still exists as a normal property in the emitted JavaScript.

#### Q6. How would you extract the order number from "Your order ORD-58213 is confirmed"?
`text.match(/ORD-(\d+)/)?.[1]` gives `'58213'`. Optional chaining avoids a crash if there's no match. Then assert that it's defined.

#### Q7. Why do date-based tests fail on CI but pass locally?
Time zone differences (CI often runs in UTC), locale formatting, tests running around midnight, and daylight-saving changes. Fix the time zone and locale in the config, use UTC in calculations, or freeze time with `page.clock`.

### Advanced

#### Q8. When is it right to use try/catch inside a Playwright test?
For genuinely optional UI (cookie banners, random promos), to add context to an error and re-throw it, or for guaranteed cleanup (better: fixtures or `afterEach`). It's wrong when it swallows assertion failures, because the test then passes while the feature is broken.

#### Q9. ESM vs CommonJS: what breaks when you switch a project to `"type": "module"`?
`require`, `module.exports` and `__dirname` stop working in `.js` files. Relative imports need file extensions in plain Node ESM. JSON imports need `with { type: 'json' }`. Some older packages may only be importable as a default import.

### Scenario

#### Q10. Your API helper logs "Error: [object Object]". What's wrong, and how do you fix it?
Someone did `throw new Error(responseBody)` or concatenated an object into a string. Use `JSON.stringify(body)` in the message, or better, create a custom `ApiError` carrying `status`, `endpoint` and `body` fields, with the original error as `cause`.

#### Q11. You have 30 page objects that all repeat the same header and footer code. How do you restructure them?
Extract `Header` and `Footer` component classes and compose them into pages (`this.header = new Header(page)`). Optionally, use a thin `BasePage` for truly shared basics such as `goto`. Avoid deep inheritance chains.

### Tricky

#### Q12. What does `typeof class {}` return?
`'function'`. Classes are special functions.

#### Q13. Why does `/a/g.test('a')` return true the first time and false the second time with the same regex object?
The `g` flag makes the regex remember `lastIndex`. After the first match, the search starts at index 1, finds nothing, then resets to 0.

#### Q14. Can a constructor be `async`?
No — it's a syntax error. Use a static async factory instead: `static async create(page) { const p = new X(page); await p.init(); return p; }`.

> [!FOLLOWUP] "What does `instanceof` actually check?" (whether `Cls.prototype` appears in the object's prototype chain) - "What is a mixin?" (a function that adds methods to a class, as a workaround for single inheritance) - "What's the difference between `Error.captureStackTrace` and `error.stack`?" (V8-specific helper vs the standard-ish string property).
