# this, call, apply and bind

## What is `this`?

`this` is a special keyword whose value is decided **when a regular function is called**, not where it is written. Arrow functions are the exception: they don't have their own `this` and use the `this` of the surrounding code (lexical `this`).

In automation code, `this` appears in every Page Object class: `this.page`, `this.loginButton`. Most `this` bugs happen when a method is passed as a callback and loses its object.

## The Four Binding Rules (plus Arrows)

| Rule | How the function is called | `this` is | Example |
|------|---------------------------|-----------|---------|
| 1. `new` binding | `new Fn()` | The newly created object | `new LoginPage(page)` |
| 2. Explicit binding | `fn.call(obj)`, `fn.apply(obj)`, `fn.bind(obj)()` | `obj` | `greet.call(user)` |
| 3. Implicit binding | `obj.fn()` | `obj` (the object before the dot) | `loginPage.open()` |
| 4. Default binding | `fn()` plain call | `undefined` in strict mode / modules; the global object in sloppy mode | a detached method call |
| Arrow function | any | `this` of the enclosing scope, fixed forever | `() => this.page` |

Priority: `new` > explicit > implicit > default. Arrows ignore all four.

```js
'use strict';
const cart = {
  items: 3,
  count() { return this.items; },
};

console.log(cart.count());          // implicit: this = cart

const detached = cart.count;
try {
  console.log(detached());          // default: this = undefined in strict mode
} catch (e) {
  console.log('TypeError:', e.message);
}

const other = { items: 10 };
console.log(cart.count.call(other)); // explicit: this = other
```

> [!OUTPUT]
> ```text
> 3
> TypeError: Cannot read properties of undefined (reading 'items')
> 10
> ```

## Losing `this` in Callbacks — the Classic Bug

```js
class Reporter {
  constructor() { this.lines = []; }
  log(msg) { this.lines.push(msg); }
}

const r = new Reporter();
const messages = ['start', 'done'];

try {
  messages.forEach(r.log);          // passes the function only, not the object
} catch (e) {
  console.log('Bug:', e.message);
}

messages.forEach((m) => r.log(m));   // fix 1: wrap in an arrow
messages.forEach(r.log.bind(r));     // fix 2: bind
console.log(r.lines);
```

> [!OUTPUT]
> ```text
> Bug: Cannot read properties of undefined (reading 'lines')
> [ 'start', 'done', 'start', 'done' ]
> ```

Class bodies are always in strict mode, so `this` is `undefined` inside the detached `log`. The same bug appears in Playwright when you write `page.on('response', this.handleResponse)` inside a class: use `page.on('response', (r) => this.handleResponse(r))` or define `handleResponse` as an arrow-function class field.

## call vs apply vs bind

| Method | Invokes immediately? | Arguments | Returns |
|--------|---------------------|-----------|---------|
| `call(thisArg, a, b)` | Yes | Listed one by one | The function's result |
| `apply(thisArg, [a, b])` | Yes | As an array | The function's result |
| `bind(thisArg, a)` | No | Can pre-fill (partial application) | A new function with `this` fixed |

```js
function describe(env, browser) {
  return `${this.name} on ${env}/${browser}`;
}
const suite = { name: 'Checkout suite' };

console.log(describe.call(suite, 'qa', 'chromium'));
console.log(describe.apply(suite, ['staging', 'firefox']));

const onProd = describe.bind(suite, 'prod');   // this and env fixed
console.log(onProd('webkit'));
```

> [!OUTPUT]
> ```text
> Checkout suite on qa/chromium
> Checkout suite on staging/firefox
> Checkout suite on prod/webkit
> ```

> [!NOTE] A bound function can't be re-bound: `onProd.call(otherObj, 'x')` still uses `suite`. Only `new` can override a bind.

## `this` Inside Nested Functions

```js
const timerDemo = {
  name: 'poller',
  startRegular() {
    setTimeout(function () {
      console.log('regular:', this === timerDemo); // this is not timerDemo
    }, 0);
  },
  startArrow() {
    setTimeout(() => {
      console.log('arrow:', this.name);            // inherits this from startArrow
    }, 0);
  },
};
timerDemo.startRegular();
timerDemo.startArrow();
```

> [!OUTPUT]
> ```text
> regular: false
> arrow: poller
> ```

In Node, `this` inside a `setTimeout` regular callback is the `Timeout` object; in browsers it's `window`. Either way it isn't your object. Arrows solve this.

# Scope and the Scope Chain

**Scope** decides where a variable is visible. JavaScript uses **lexical scope**: visibility is decided by where code is *written*, not where it's called.

| Scope type | Created by | Variables |
|------------|-----------|-----------|
| Global | Top level of a script | Visible everywhere (avoid) |
| Module | Each ES module or CommonJS file | Top-level variables are private to the file |
| Function | Each function | `var`, `let`, `const`, parameters |
| Block | `{ }` of if/for/while/try | `let`, `const`, `class` (not `var`) |

```mermaid
flowchart BT
  A["Block scope: inside the for loop"] --> B["Function scope: runSuite()"]
  B --> C["Module scope: suite.js"]
  C --> D["Global scope"]
```

When a variable is used, the engine looks in the current scope, then the parent, and so on up the **scope chain** to the global scope. If it's not found, you get a `ReferenceError`.

```js
const env = 'qa';                       // module scope
function runSuite() {
  const browser = 'chromium';           // function scope
  for (let i = 0; i < 1; i++) {
    const testName = 'login';           // block scope
    console.log(env, browser, testName); // found by walking up the chain
  }
  try {
    console.log(testName);
  } catch (e) {
    console.log(e.name + ':', e.message);
  }
}
runSuite();
```

> [!OUTPUT]
> ```text
> qa chromium login
> ReferenceError: testName is not defined
> ```

### Shadowing

An inner variable with the same name hides the outer one inside its scope:

```js
const timeout = 30000;
function quickCheck() {
  const timeout = 5000;     // shadows the outer timeout
  return timeout;
}
console.log(quickCheck(), timeout);
```

> [!OUTPUT]
> ```text
> 5000 30000
> ```

## Function Hoisting Recap

Hoisting was introduced in the Variables chapter. For functions:

| Declaration | Hoisted? | Callable before the line? |
|-------------|----------|---------------------------|
| `function f() {}` | Yes, fully (name and body) | Yes |
| `var f = function () {}` | Only `var f` (as `undefined`) | No: `TypeError: f is not a function` |
| `const f = () => {}` | Name in the TDZ | No: `ReferenceError` |
| `class C {}` | Name in the TDZ | No: `ReferenceError` |

```js
console.log(typeof declared, typeof expressed);
function declared() {}
var expressed = function () {};
```

> [!OUTPUT]
> ```text
> function undefined
> ```

# Closures

## What is a Closure?

A **closure** is a function that remembers the variables of the scope where it was created, even after that outer function has finished running.

Every function in JavaScript forms a closure. It becomes *interesting* when an inner function outlives its outer function: returned, stored, or passed as a callback.

```js
function makeCounter() {
  let count = 0;                 // private state
  return function increment() {
    count += 1;
    return count;
  };
}

const next = makeCounter();
console.log(next(), next(), next());
const another = makeCounter();   // a separate closure with its own count
console.log(another());
```

> [!OUTPUT]
> ```text
> 1 2 3
> 1
> ```

```mermaid
flowchart LR
  A["makeCounter() runs"] --> B["creates count = 0"]
  B --> C["returns increment"]
  C --> D["makeCounter finishes"]
  D --> E["increment still holds a reference to count"]
```

## Why Closures Matter for Testers

| Use | Example in automation |
|-----|----------------------|
| Private state | A unique ID generator for test data: `user_1`, `user_2` |
| Factories | `makeUser('admin')` returns a function that builds admin users |
| Callbacks remembering data | `page.on('response', r => { if (r.url().includes(endpoint)) hits++; })` — `endpoint` and `hits` are captured |
| Once / memoize helpers | Log in once and reuse the token |
| Fixtures | Playwright fixtures close over setup values and use them in teardown |

### Example: a unique test-data generator

```js
function createIdGenerator(prefix) {
  let n = 0;
  return () => `${prefix}_${Date.now().toString(36)}_${++n}`;
}

const nextEmailId = createIdGenerator('qa');
const a = nextEmailId();
const b = nextEmailId();
console.log(a !== b, /^qa_[a-z0-9]+_1$/.test(a), b.endsWith('_2'));
```

> [!OUTPUT]
> ```text
> true true true
> ```

### Example: counting network calls in a Playwright test

```ts
test('search triggers exactly one API call', async ({ page }) => {
  let searchCalls = 0;                                   // captured by the closure below
  page.on('request', (req) => {
    if (req.url().includes('/api/search')) searchCalls++;
  });
  await page.goto('/products');
  await page.getByPlaceholder('Search').fill('shoes');
  await page.getByPlaceholder('Search').press('Enter');
  await expect.poll(() => searchCalls).toBe(1);           // a closure again
});
```

## The Loop + Closure Classic

```js
for (var i = 1; i <= 3; i++) {
  setTimeout(() => console.log('var:', i), 0);
}
for (let j = 1; j <= 3; j++) {
  setTimeout(() => console.log('let:', j), 0);
}
```

> [!OUTPUT]
> ```text
> var: 4
> var: 4
> var: 4
> let: 1
> let: 2
> let: 3
> ```

`var` creates **one** `i` shared by all callbacks; when the timers run, the loop has finished and `i` is 4. `let` creates a **new binding per iteration**, so each callback closes over its own `j`. The pre-ES6 fix was an IIFE: `(function (k) { setTimeout(() => console.log(k)); })(i);`.

## Closure Pitfalls

1. **Stale values:** a closure sees the *current* value of the variable when it runs, not the value at creation time (unless each iteration has its own binding, as with `let`).
2. **Memory:** closures keep their captured variables alive. A long-lived event listener capturing a large array keeps it in memory. Remove listeners you no longer need (`page.off`).
3. **Shared mutable state between tests:** a module-level counter captured by helpers is shared across tests *in the same worker*. Don't rely on it for test isolation.

## Question Bank: this, Scope and Closures

### Beginner

#### Q1. What is `this` in a method call like `loginPage.open()`?
The object before the dot: `loginPage`. This is implicit binding.

#### Q2. What is lexical scope?
Variable visibility is determined by where the code is written in the source. An inner function can access the variables of the outer functions it's written inside, regardless of where it's called from.

#### Q3. What is a closure, in one sentence?
A function bundled with references to the variables of the scope it was created in, so it can still use them after that scope has finished.

#### Q4. What is the difference between call, apply and bind?
`call` and `apply` invoke immediately with a given `this`. `call` takes arguments individually, `apply` takes them as an array. `bind` returns a new function with `this` (and optionally the first arguments) fixed, to call later.

### Intermediate

#### Q5. Why does `array.forEach(obj.method)` fail when `method` uses `this`?
Because only the function reference is passed. `forEach` calls it as a plain function, so `this` is `undefined` in strict code. Fix it with `forEach(x => obj.method(x))`, `forEach(obj.method.bind(obj))`, or pass the `thisArg`: `forEach(obj.method, obj)`.

#### Q6. Do arrow functions have their own `this`? Can you change it with bind?
No. Arrows capture `this` from the enclosing scope at creation time. `call`, `apply` and `bind` can't change it (any `thisArg` is ignored).

#### Q7. What does this print and why?

```js
const user = {
  name: 'Asha',
  greetLater() { return () => `Hi ${this.name}`; },
};
const fn = user.greetLater();
console.log(fn());
```

> [!OUTPUT]
> ```text
> Hi Asha
> ```

The arrow was created while `greetLater` ran with `this = user`, so it permanently uses that `this`.

#### Q8. How would you create private variables without classes?
With a closure: keep the variable inside a factory function and return only the functions that read or update it. External code can't access it directly.

```js
function createSession() {
  let token = null;
  return {
    set(t) { token = t; },
    isLoggedIn: () => token !== null,
  };
}
const s = createSession();
s.set('abc');
console.log(s.isLoggedIn(), s.token);
```

> [!OUTPUT]
> ```text
> true undefined
> ```

### Advanced

#### Q9. Explain the output.

```js
var name = 'global';
const obj = {
  name: 'obj',
  regular: function () { return this.name; },
  arrow: () => typeof this,
};
console.log(obj.regular(), obj.arrow());
```

> [!OUTPUT]
> ```text
> obj object
> ```

`regular` uses implicit binding (`obj`). The arrow takes `this` from the module scope. In a Node CommonJS file the top-level `this` is `module.exports` (an empty object), so `typeof this` is `'object'`. In an ES module it would be `undefined`.

#### Q10. What is the difference between closure and scope?
Scope is the set of rules for where a variable is visible, decided at write time. A closure is the runtime result of those rules: a function object that keeps a live link to its outer variables after the outer function returns.

#### Q11. How can closures cause memory leaks in long test runs?
A listener or interval that captures large objects (pages, big arrays) and is never removed keeps them reachable, so they're never garbage-collected. Over thousands of tests in one worker, memory grows. Remove listeners, clear intervals, and avoid storing pages in module-level variables.

### Scenario

#### Q12. A Page Object method works when called directly but fails with "Cannot read properties of undefined (reading 'page')" when passed to a helper. Why, and how do you fix it?
It's passed as a detached reference (e.g. `retry(this.loginPage.submit)`), so `this` is lost. Fix it by passing an arrow `retry(() => this.loginPage.submit())`, binding it, or defining the method as an arrow class field.

### Tricky

#### Q13. What does this print?

```js
function outer() {
  const fns = [];
  for (var i = 0; i < 3; i++) fns.push(() => i);
  return fns.map((f) => f());
}
console.log(outer());
```

> [!OUTPUT]
> ```text
> [ 3, 3, 3 ]
> ```

All arrows share the single function-scoped `i`, which is 3 when they're called. Change `var` to `let` to get `[0, 1, 2]`.

#### Q14. Can a closure modify an outer variable?
Yes. It captures a reference to the variable, not a copy, so assignments inside the closure change the outer variable, and every closure sharing it sees the change.

> [!FOLLOWUP] "Where do you use closures in your framework?" (ID generators, cached auth tokens, event counters, fixture setup/teardown) - "What is the global `this` in a browser vs Node?" (browser script: `window`; Node CommonJS: `module.exports`; ES module: `undefined`) - "What is `globalThis`?" (a standard way to reach the global object in any environment).
