# JavaScript for Automation Testers

## Why JavaScript Matters in an SDET Interview

Playwright tests are written in TypeScript, but TypeScript is only JavaScript with types on top. When the test runs, the types are removed and **plain JavaScript runs inside Node.js**. Every bug you meet in a Playwright suite (a missing `await`, a wrong `this`, a shared array mutated by two tests, a `forEach` that does not wait) is a JavaScript bug, not a TypeScript bug.

Interviewers for Automation QA / SDET roles therefore test JavaScript in three ways:

| Interview round | What they ask | What they want to see |
|---|---|---|
| Concept round | "Explain closures", "What is the event loop?" | You can explain WHY, not only define |
| Output round | "What does this snippet print?" | You can trace hoisting, `this`, async order |
| Coding round | "Write a retry helper", "Implement debounce" | You can write clean, async-safe utilities |
| Framework round | "How do you share data between tests?" | You apply JS knowledge to real test code |

## Where Each Topic Appears in Playwright Code

| JavaScript topic | Where you meet it in a Playwright project |
|---|---|
| `let` / `const` | Every test file; `const` for locators and page objects |
| Promises, async/await | Every Playwright action returns a Promise |
| Event loop | Understanding why a missing `await` makes a test flaky |
| Closures | Fixtures, factory helpers, counters for unique test data |
| Arrow functions and `this` | Page Object methods passed as callbacks |
| Array methods | Reading table rows: `allTextContents()` then `map` / `filter` / `sort` |
| Objects, destructuring | `async ({ page, request }) => {}` is destructuring |
| Spread / rest | Merging config objects, building request payloads |
| Classes and inheritance | Page Object Model, `BasePage` |
| Exceptions | Custom errors in helpers, `try/finally` cleanup |
| Modules | `import { test, expect } from '@playwright/test'` |
| JSON | Test data files, API payloads, `storageState` files |
| Strings and regex | Extracting prices, order IDs and emails from page text |
| Dates | Booking dates, "today + 7 days", timestamps in file names |
| Node.js `fs`, `path`, `process.env` | Reading test data, environment configuration |

> [!INTERVIEW]
> A strong one-line answer: "Playwright is asynchronous JavaScript running on Node.js, so I need to understand promises, the event loop and closures to write stable tests. Most flaky tests I have fixed were caused by JavaScript mistakes such as a missing `await` or an `async` callback inside `forEach`."

## How to Use This Guide

Each chapter follows the same pattern: concept (what, why, when, where, how), runnable code with the **real output** produced by Node.js 24, a diagram where it helps, comparison tables, and a question bank with answers. All snippets marked with an "Expected Output" box were executed with Node.js and the output was copied from the real run.

To run any snippet yourself:

```bash
# save the snippet as demo.js, then:
node demo.js
```

Snippets that use `import` / `export` should be saved as `demo.mjs`.

> [!TIP]
> When practising "predict the output" questions, write your answer on paper **before** running the code. The interview does not let you run it.

# Variables: var, let and const

## What and Why

A variable is a named reference to a value. JavaScript has three keywords to declare one. `var` is the original (1995); `let` and `const` arrived in ES2015 (ES6) to fix the problems of `var`: function scope, silent redeclaration and confusing hoisting.

| Feature | `var` | `let` | `const` |
|---|---|---|---|
| Scope | Function | Block `{ }` | Block `{ }` |
| Hoisted | Yes, initialised to `undefined` | Yes, but uninitialised (TDZ) | Yes, but uninitialised (TDZ) |
| Access before declaration | Returns `undefined` | `ReferenceError` | `ReferenceError` |
| Redeclare in same scope | Allowed | `SyntaxError` | `SyntaxError` |
| Reassign | Allowed | Allowed | `TypeError` |
| Must be initialised | No | No | Yes |
| Creates property on global object (scripts) | Yes (`window.x`) | No | No |
| New binding per loop iteration | No | Yes | Yes (for `for...of`) |

> [!INTERVIEW]
> "In my framework I use `const` by default, `let` only when a value really changes (a counter, a retry attempt), and never `var`. `const` prevents accidental reassignment, and block scope prevents variables leaking out of loops and `if` blocks."

## Block Scope vs Function Scope

A **block** is any code between `{` and `}`: an `if`, a `for`, a `try`, or a bare block. `let` and `const` live only inside the block. `var` ignores blocks and belongs to the nearest function.

```js
function checkCart() {
  if (true) {
    var itemsVar = 3;
    let itemsLet = 5;
    const itemsConst = 7;
  }
  console.log(itemsVar);              // var leaked out of the if-block
  console.log(typeof itemsLet);       // not visible here
  console.log(typeof itemsConst);     // not visible here
}
checkCart();
```

> [!OUTPUT]
> ```text
> 3
> undefined
> undefined
> ```

`typeof` on an undeclared name returns `"undefined"` instead of throwing, which is why it is used here to show that the names do not exist outside the block.

## Hoisting and the Temporal Dead Zone (TDZ)

All declarations are **hoisted**: the engine registers them when it enters the scope, before running any line. The difference is the initial state:

- `var` is created **and initialised to `undefined`**.
- `let` / `const` / `class` are created but **not initialised**. From the start of the block until the declaration line, the variable is in the **Temporal Dead Zone**. Touching it throws `ReferenceError`.

```js
console.log(baseUrl);
var baseUrl = 'https://shop.example.com';

try {
  console.log(timeout);
  let timeout = 5000;
} catch (e) {
  console.log(e.name + ': ' + e.message);
}
```

> [!OUTPUT]
> ```text
> undefined
> ReferenceError: Cannot access 'timeout' before initialization
> ```

```mermaid
flowchart LR
  A["Enter block"] --> B["let x registered, uninitialised"]
  B --> C["TDZ: any access throws ReferenceError"]
  C --> D["let x = 5 executes"]
  D --> E["x is usable"]
```

The TDZ is about **time**, not position in the file. A function declared above the `let` can use the variable as long as it is **called** after the declaration line ran:

```js
function printEnv() {
  return env;       // fine if called after line 'let env' ran
}
let env = 'staging';
console.log(printEnv());
```

> [!OUTPUT]
> ```text
> staging
> ```

### Why does the TDZ exist?

1. It turns "used before assigned" bugs into loud errors instead of silent `undefined`.
2. It makes `const` meaningful: a `const` must never be observed with two different values (`undefined` then the real one).

## Redeclaration and Reassignment

```js
var browser = 'chromium';
var browser = 'firefox';      // allowed, silently overwrites
console.log(browser);

let retries = 1;
retries = 2;                  // reassignment allowed
console.log(retries);

const user = { name: 'Asha' };
user.name = 'Ravi';           // mutation allowed: binding is constant, object is not
console.log(user.name);

try {
  eval('const x = 1; x = 2;');
} catch (e) {
  console.log(e.constructor.name, '-', e.message);
}
```

> [!OUTPUT]
> ```text
> firefox
> 2
> Ravi
> TypeError - Assignment to constant variable.
> ```

Redeclaring with `let` in the same scope is a compile-time `SyntaxError`, so the whole file does not even start:

```js noexec
let page = 1;
// let page = 2;   // SyntaxError: Identifier 'page' has already been declared
```

> [!WARNING]
> `const` does **not** make an object immutable. It only stops the variable from pointing to a different value. Use `Object.freeze()` (shallow) if you need to block mutation. This is one of the most frequently asked tricky questions.

## The Classic Loop Problem

`var` creates **one** variable for the whole loop. `let` creates a **new binding per iteration**. With asynchronous callbacks the difference is visible:

```js
for (var i = 1; i <= 3; i++) {
  setTimeout(() => console.log('var i =', i), 0);
}
for (let j = 1; j <= 3; j++) {
  setTimeout(() => console.log('let j =', j), 0);
}
```

> [!OUTPUT]
> ```text
> var i = 4
> var i = 4
> var i = 4
> let j = 1
> let j = 2
> let j = 3
> ```

All three `var` callbacks share one `i`, which is already `4` when the timers fire. Each `let` callback captures its own `j`. This puzzle is explained again in the Closures chapter.

## Global Scope Differences

In a browser **script**, top-level `var` and function declarations become properties of `window`. `let` / `const` do not. In Node.js CommonJS files and in ES modules, top-level variables are local to the module, so nothing leaks to `globalThis`.

```js
var leaked = 'yes';
let notLeaked = 'no';
console.log(globalThis.leaked, globalThis.notLeaked); // Node CommonJS: module scope
```

> [!OUTPUT]
> ```text
> undefined undefined
> ```

> [!NOTE]
> In a browser `<script>` (not a module) the same code would print `yes undefined`. This matters when you run `page.evaluate()` code in the browser and when an interviewer asks about `window` pollution.

## Playwright Usage

```js noexec
import { test, expect } from '@playwright/test';

test('cart total updates', async ({ page }) => {
  const cartBadge = page.getByTestId('cart-count');   // const: locator never changes
  let expectedCount = 0;                               // let: changes as we add items

  await page.goto('https://shop.example.com');
  for (const name of ['Keyboard', 'Mouse']) {          // const per iteration in for...of
    await page.getByRole('button', { name: `Add ${name}` }).click();
    expectedCount++;
    await expect(cartBadge).toHaveText(String(expectedCount));
  }
});
```

Note that `for (const name of ...)` is legal: a new `const` binding is created for each iteration. A classic `for (const i = 0; i < 3; i++)` is **not** legal because `i++` reassigns the constant.

## Question Bank: Variables

### Beginner

#### Q1. What is the difference between var, let and const?
`var` is function-scoped, hoisted with value `undefined`, and can be redeclared. `let` and `const` are block-scoped, hoisted but kept in the Temporal Dead Zone until their line runs, and cannot be redeclared in the same scope. `const` additionally cannot be reassigned and must be initialised when declared.

#### Q2. Which one should you use by default?
`const`. Switch to `let` only when the value must change (loop counters, accumulators, retry counters). Avoid `var` in modern code. Linters such as ESLint enforce this with `prefer-const` and `no-var`.

#### Q3. Can you change an object declared with const?
Yes, you can change its properties (`config.timeout = 10000`) or push into a `const` array. You cannot assign a new object to the variable (`config = {}` throws `TypeError`).

#### Q4. What is block scope?
A variable declared with `let` or `const` exists only inside the nearest pair of curly braces. It is created when the block starts and destroyed (if no closure holds it) when the block ends.

### Intermediate

#### Q5. What is the Temporal Dead Zone?
The period between entering a scope and executing the `let`/`const`/`class` declaration. The variable exists (it is hoisted) but is uninitialised; reading or writing it throws `ReferenceError: Cannot access 'x' before initialization`.

#### Q6. Are let and const hoisted?
Yes. Proof: an inner `let x` shadows an outer `x` for the whole block, even above the declaration line, which is why the access throws instead of reading the outer value.

```js
let x = 'outer';
{
  try { console.log(x); } catch (e) { console.log(e.message); }
  let x = 'inner';
}
```

> [!OUTPUT]
> ```text
> Cannot access 'x' before initialization
> ```

#### Q7. Why does typeof not protect you in the TDZ?
`typeof undeclaredName` returns `"undefined"`, but `typeof x` where `x` is a `let` in its TDZ throws `ReferenceError`. The name exists, so the engine tries to read it.

#### Q8. Why is `for (const i = 0; i < 3; i++)` an error but `for (const item of list)` fine?
The classic `for` reuses and increments the variable (`i++` is a reassignment). `for...of` creates a brand-new binding for each element, so nothing is reassigned.

### Advanced

#### Q9. How does let solve the setTimeout loop problem internally?
For `let` in a `for` header, the specification creates a fresh lexical environment for every iteration and copies the current value into it. Each closure created in the body captures a different environment, so each callback sees its own value.

#### Q10. What happens with `var` inside a function that is called many times?
Each call creates a new function scope, so `var` is not shared between calls. It is only shared across blocks inside the same call.

### Scenario-based

#### Q11. A teammate wrote `var page` at the top of a helper file and tests randomly use the wrong page. Why?
In a non-module script or a shared module object, `var` creates one shared variable. Parallel or sequential tests overwriting the same top-level variable leak state between tests. Fix: never store test state at module level; use Playwright fixtures, which give each test its own `page`.

#### Q12. You need a constant base URL that no test may change, including its nested settings. How?
Declare with `const` and deep-freeze the object, or better, read it from `playwright.config` (`use.baseURL`) so tests never hold it at all.

### Tricky

#### Q13. What does this print?

```js
console.log(typeof a, typeof b);
var a = 1;
function b() {}
```

> [!OUTPUT]
> ```text
> undefined function
> ```

`var a` is hoisted as `undefined`; the function declaration is hoisted with its full body.

#### Q14. Is `let x; console.log(x)` an error?
No. Once the declaration line runs, `let x;` initialises `x` to `undefined`. The TDZ ends at the declaration, not at the first assignment.

### Frequently Asked

#### Q15. Is const faster than let?
Not in any meaningful way. Choose `const` for readability and safety, not performance.

#### Q16. What is shadowing?
Declaring a variable with the same name in an inner scope. The inner one hides the outer one inside its block. Legal, but it hurts readability (ESLint rule `no-shadow`).

> [!FOLLOWUP]
> "How would you make an object truly read-only?" (deep freeze, or `Readonly` types in TypeScript at compile time) - "Can a const array be emptied?" (yes: `arr.length = 0`) - "What does `let` at top level do in the browser?" (lives in the script scope, not on `window`).
