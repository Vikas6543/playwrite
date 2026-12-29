# Functions

## What, Why and Where

A function is a reusable block of code. In JavaScript, functions are **first-class values**: you can store them in variables, pass them as arguments, return them from other functions and attach properties to them. That single fact explains callbacks, closures, higher-order array methods, Playwright fixtures (`async ({ page }) => {}` is a function you pass to `test`) and hooks.

| Where you see functions in Playwright | Example |
|---|---|
| Test body | `test('login', async ({ page }) => { ... })` |
| Hooks | `test.beforeEach(async ({ page }) => { ... })` |
| Page Object methods | `async login(user) { ... }` |
| Callbacks | `page.on('response', (res) => ...)` |
| Higher-order helpers | `rows.filter((r) => r.status === 'PAID')` |
| Factories | `createUser({ role: 'admin' })` returning test data |
| Polling | `await expect.poll(() => api.getStatus(id)).toBe('DONE')` |

## Ways to Define a Function

```js
// 1. Function declaration: hoisted with its body
function add(a, b) {
  return a + b;
}

// 2. Function expression: value assigned to a variable
const multiply = function (a, b) {
  return a * b;
};

// 3. Named function expression: name visible only inside (useful for recursion and stack traces)
const factorial = function fact(n) {
  return n <= 1 ? 1 : n * fact(n - 1);
};

// 4. Arrow function (ES2015)
const square = (n) => n * n;

// 5. Method shorthand in an object
const cart = {
  items: [10, 20],
  total() {
    return this.items.reduce((s, x) => s + x, 0);
  },
};

// 6. Function constructor (avoid: like eval)
const sub = new Function('a', 'b', 'return a - b');

console.log(add(2, 3), multiply(2, 3), factorial(5), square(4), cart.total(), sub(9, 4));
console.log(typeof fact);
```

> [!OUTPUT]
> ```text
> 5 6 120 16 30 5
> undefined
> ```

| Form | Hoisted? | Own `this`? | `arguments`? | Can be `new`-ed? | Typical use |
|---|---|---|---|---|---|
| Declaration | Yes, fully | Yes (dynamic) | Yes | Yes | Top-level helpers |
| Expression | Variable only | Yes (dynamic) | Yes | Yes | Conditional definitions |
| Arrow | Variable only | No (lexical) | No | No | Callbacks, test bodies |
| Method shorthand | n/a | Yes (dynamic) | Yes | No | Objects, classes |
| `async function` | Same as its form | Same as its form | Same | No | Anything that awaits |

## Declarations vs Expressions: Hoisting

```js
console.log(declared());          // works: declaration is hoisted with body
try {
  console.log(expressed());
} catch (e) {
  console.log(e.constructor.name + ': ' + e.message);
}
function declared() { return 'declared ok'; }
var expressed = function () { return 'expressed ok'; };
```

> [!OUTPUT]
> ```text
> declared ok
> TypeError: expressed is not a function
> ```

`var expressed` is hoisted as `undefined`, so calling it throws `TypeError` ("is not a function"). With `const` it would throw `ReferenceError` (TDZ).

## Parameters and Arguments

**Parameters** are the names in the definition; **arguments** are the values passed at call time. JavaScript never checks the count: missing arguments become `undefined`, extra ones are ignored (but available via rest parameters).

### Default parameters

```js
function login(user, password = 'Secret@123', remember = false) {
  return `${user} / ${password} / remember=${remember}`;
}
console.log(login('asha'));
console.log(login('ravi', undefined, true));   // undefined triggers the default
console.log(login('meena', null));             // null does NOT
```

> [!OUTPUT]
> ```text
> asha / Secret@123 / remember=false
> ravi / Secret@123 / remember=true
> meena / null / remember=false
> ```

Defaults are evaluated **at call time**, left to right, and can refer to earlier parameters:

```js
let counter = 0;
function makeOrder(id = ++counter, label = `ORDER-${id}`) {
  return label;
}
console.log(makeOrder(), makeOrder(), makeOrder(50));
```

> [!OUTPUT]
> ```text
> ORDER-1 ORDER-2 ORDER-50
> ```

### Rest parameters and the arguments object

```js
function logAll(level, ...messages) {
  console.log(level, messages.length, messages.join(' | '));
}
logAll('INFO', 'start', 'login', 'done');

function legacy() {
  console.log(arguments.length, Array.isArray(arguments), Array.from(arguments));
}
legacy('a', 'b');
```

> [!OUTPUT]
> ```text
> INFO 3 start | login | done
> 2 false [ 'a', 'b' ]
> ```

| | Rest `...args` | `arguments` |
|---|---|---|
| Real array? | Yes | No (array-like) |
| Works in arrow functions? | Yes | No |
| Can pick only "the rest"? | Yes | No, always all |
| Modern code | Use this | Avoid |

### Options object pattern

When a helper has more than two or three parameters, use one destructured object. Call sites become self-documenting, order does not matter and you can add options without breaking callers.

```js
function createUser({ name, role = 'customer', country = 'IN', verified = true } = {}) {
  return { name, role, country, verified };
}
console.log(createUser({ name: 'Asha', role: 'admin' }));
console.log(createUser());
```

> [!OUTPUT]
> ```text
> { name: 'Asha', role: 'admin', country: 'IN', verified: true }
> { name: undefined, role: 'customer', country: 'IN', verified: true }
> ```

The `= {}` default lets the function be called with no argument; without it `createUser()` would throw because you cannot destructure `undefined`.

## Return Values

A function without `return` (or with a bare `return;`) returns `undefined`. Watch out for **automatic semicolon insertion** after `return`:

```js
function getUser() {
  return
  {
    name: 'Asha';
  }
}
console.log(getUser());
```

> [!OUTPUT]
> ```text
> undefined
> ```

JavaScript inserts a semicolon right after `return`, so the object literal below it is never returned (it is parsed as a block with a label). Always start the returned value on the same line as `return`.

## IIFE: Immediately Invoked Function Expression

An IIFE runs once, right where it is defined. Before ES modules and `let`, it was the only way to create a private scope. Today you mostly see it to use `await` in a CommonJS script.

```js
const counterModule = (function () {
  let count = 0;                   // private
  return { next: () => ++count };
})();
console.log(counterModule.next(), counterModule.next());

(async () => {
  const data = await Promise.resolve('async IIFE result');
  console.log(data);
})();
```

> [!OUTPUT]
> ```text
> 1 2
> async IIFE result
> ```

| Era | Why IIFE was used | Modern replacement |
|---|---|---|
| ES5 | Private variables, avoid globals | ES modules, block scope |
| ES5 | Capture loop variable | `let` in loops |
| Node CommonJS | Top-level `await` | `.mjs` / `"type": "module"` (top-level await) |

## Higher-Order Functions

A **higher-order function** either takes a function as an argument, returns a function, or both. `map`, `filter`, `setTimeout`, `test()` and `expect.poll()` are all higher-order.

```js
// Takes a function
function withLogging(name, fn) {
  return (...args) => {
    console.log(`> ${name}(${args.join(', ')})`);
    const result = fn(...args);
    console.log(`< ${name} = ${result}`);
    return result;
  };
}
const applyDiscount = (price, pct) => price - (price * pct) / 100;
const loggedDiscount = withLogging('applyDiscount', applyDiscount);
loggedDiscount(200, 10);

// Returns a function (factory)
const makeValidator = (min, max) => (value) => value >= min && value <= max;
const isValidQty = makeValidator(1, 10);
console.log(isValidQty(5), isValidQty(11));
```

> [!OUTPUT]
> ```text
> > applyDiscount(200, 10)
> < applyDiscount = 180
> true false
> ```

> [!INTERVIEW]
> "A higher-order function takes or returns a function. In my framework I use them for wrappers such as a `step()` helper that logs and times any action, and for factories such as `makeUser(role)` that return customised test data builders. `test`, `expect.poll` and every array method are higher-order functions too."

## Pure Functions and Side Effects

A **pure** function returns the same output for the same input and changes nothing outside itself. Pure helpers (formatters, calculators, data builders) are easy to unit test and safe under parallel execution.

```js
// Impure: depends on and mutates outer state
let total = 0;
function addToTotal(x) { total += x; return total; }

// Pure: everything comes from parameters, nothing outside changes
const sum = (items) => items.reduce((s, i) => s + i.price * i.qty, 0);
console.log(sum([{ price: 100, qty: 2 }, { price: 50, qty: 1 }]));
console.log(addToTotal(5), addToTotal(5));  // same input, different output
```

> [!OUTPUT]
> ```text
> 250
> 5 10
> ```

## Recursion

A function that calls itself. Useful for nested data: menu trees, nested JSON, category hierarchies.

```js
const menu = {
  label: 'Root',
  children: [
    { label: 'Electronics', children: [{ label: 'Phones', children: [] }] },
    { label: 'Books', children: [] },
  ],
};
function collectLabels(node, depth = 0) {
  const lines = ['  '.repeat(depth) + node.label];
  for (const child of node.children) lines.push(...collectLabels(child, depth + 1));
  return lines;
}
console.log(collectLabels(menu).join('\n'));
```

> [!OUTPUT]
> ```text
> Root
>   Electronics
>     Phones
>   Books
> ```

> [!WARNING]
> Every recursive call adds a frame to the call stack. Very deep recursion throws `RangeError: Maximum call stack size exceeded`. Always have a base case.

# Arrow Functions

## Syntax

```js
const noParams = () => 'hi';
const oneParam = (x) => x * 2;          // parentheses optional for one param: x => x * 2
const many = (a, b) => a + b;
const block = (a, b) => {
  const s = a + b;
  return s;                              // block body needs explicit return
};
const objectLiteral = (id) => ({ id, status: 'NEW' }); // wrap object in ( )
const wrong = (id) => { id };            // { } is a block body here, so it returns undefined

console.log(noParams(), oneParam(4), many(1, 2), block(3, 4));
console.log(objectLiteral(7), wrong(7));
```

> [!OUTPUT]
> ```text
> hi 8 3 7
> { id: 7, status: 'NEW' } undefined
> ```

## How Arrow Functions Differ

| Feature | Regular function | Arrow function |
|---|---|---|
| `this` | Decided by **how** it is called | Taken from the **surrounding scope** (lexical) |
| `arguments` | Has its own | None (uses outer one) |
| `new` | Allowed (if not method/async) | `TypeError: ... is not a constructor` |
| `prototype` property | Yes | No |
| `super`, `new.target` | Own | Lexical |
| Can be a generator | Yes | No |
| Duplicate parameter names (sloppy mode) | Allowed | Never |

### Lexical this: the main reason arrows exist

```js
class Timer {
  constructor() {
    this.seconds = 0;
  }
  startRegular() {
    return [1, 2].map(function () {
      return this === undefined ? 'this is undefined' : 'has this';
    });
  }
  startArrow() {
    return [1, 2].map(() => ++this.seconds);
  }
}
const t = new Timer();
console.log(t.startRegular());
console.log(t.startArrow());
```

> [!OUTPUT]
> ```text
> [ 'this is undefined', 'this is undefined' ]
> [ 1, 2 ]
> ```

Class bodies are always strict mode, so a plain callback gets `this === undefined`. The arrow callback reuses the `this` of `startArrow`, which is the `Timer` instance.

### No own arguments

```js
function outer() {
  const inner = () => arguments[0];   // outer's arguments
  return inner('ignored');
}
console.log(outer('from outer'));
```

> [!OUTPUT]
> ```text
> from outer
> ```

### Cannot be used with new

```js
const Person = (name) => { this.name = name; };
try {
  new Person('Asha');
} catch (e) {
  console.log(e.constructor.name + ': ' + e.message);
}
console.log(Person.prototype);
```

> [!OUTPUT]
> ```text
> TypeError: Person is not a constructor
> undefined
> ```

## When NOT to Use Arrow Functions

| Situation | Why an arrow is wrong | Use instead |
|---|---|---|
| Object method that uses `this` | `this` is the outer scope, not the object | Method shorthand `total() {}` |
| Prototype methods | Same reason | Class method or `function` |
| Constructor | Cannot be called with `new` | `class` or `function` |
| DOM event handler needing `this` = element | `this` is not the element | `function` or use `event.currentTarget` |
| Need `arguments` | No own `arguments` | Rest parameters (works in arrows too) |
| Generator | Not allowed | `function*` |

```js
const account = {
  owner: 'Asha',
  balance: 500,
  describeArrow: () => `owner=${this?.owner}`,      // this = module scope
  describe() { return `owner=${this.owner}`; },
};
console.log(account.describeArrow());
console.log(account.describe());
```

> [!OUTPUT]
> ```text
> owner=undefined
> owner=Asha
> ```

In a Node CommonJS file the top-level `this` is `module.exports` (an empty object), so `this.owner` is `undefined`.

## Arrow Functions as Class Fields

A class field holding an arrow function is bound to the instance forever. This is useful when a Page Object method is passed as a callback.

```js
class LoginPage {
  constructor(name) { this.name = name; }
  submitMethod() { return `${this?.name} submit (method)`; }
  submitField = () => `${this.name} submit (field)`;
}
const lp = new LoginPage('LoginPage');
const { submitMethod, submitField } = lp;          // detached from the object
console.log(submitField());
try {
  console.log(submitMethod());
} catch (e) {
  console.log(e.message);
}
console.log(submitMethod.call(lp));
```

> [!OUTPUT]
> ```text
> LoginPage submit (field)
> undefined submit (method)
> LoginPage submit (method)
> ```

| | Prototype method | Arrow class field |
|---|---|---|
| Memory | One shared function on the prototype | One new function per instance |
| `this` when detached | Lost (`undefined`) | Always the instance |
| Overridable with `super.method()` | Yes | No (fields are not on the prototype) |
| Shows in `Object.keys(instance)` | No | Yes |

## Functions in Playwright Tests

```js noexec
import { test, expect } from '@playwright/test';

// Higher-order helper: wraps any action in a named, timed step
async function timed(name, action) {
  const start = Date.now();
  const result = await test.step(name, action);
  console.log(`${name} took ${Date.now() - start} ms`);
  return result;
}

// Factory with an options object and defaults
const buildAddress = ({ city = 'Pune', zip = '411001', ...rest } = {}) => ({ city, zip, ...rest });

test('checkout with default address', async ({ page }) => {
  await page.goto('/checkout');
  const address = buildAddress({ city: 'Mumbai' });
  await timed('fill address', async () => {
    await page.getByLabel('City').fill(address.city);
    await page.getByLabel('ZIP').fill(address.zip);
  });
  await expect(page.getByTestId('address-summary')).toContainText('Mumbai');
});
```

## Question Bank: Functions and Arrow Functions

### Beginner

#### Q1. What is the difference between a function declaration and a function expression?
A declaration (`function f() {}`) is hoisted with its body, so it can be called before the line where it appears. An expression (`const f = function () {}`) is just a value assigned to a variable; only the variable is hoisted (`undefined` for `var`, TDZ for `let`/`const`), so calling it early throws.

#### Q2. What are default parameters?
Values used when an argument is `undefined` (missing or explicitly `undefined`). `null` does not trigger a default. Defaults are evaluated at call time and may use earlier parameters.

#### Q3. What is an arrow function?
A shorter function syntax (`(a) => a * 2`) with lexical `this` and no own `arguments`, `prototype` or ability to be used with `new`. Ideal for callbacks and Playwright test bodies.

#### Q4. What is a callback?
A function passed to another function to be called later: `page.on('dialog', (d) => d.accept())`. See the Callbacks chapter.

### Intermediate

#### Q5. What is a higher-order function? Give a testing example.
A function that takes or returns a function. Examples: `Array.prototype.filter`, `test.step(name, fn)`, a `retry(fn, attempts)` helper, or a `makeValidator(min, max)` factory.

#### Q6. Why use rest parameters instead of `arguments`?
Rest gives a real array (with `map`, `filter`), works in arrow functions, can collect only the trailing arguments and makes the signature self-documenting.

#### Q7. What is an IIFE and is it still useful?
A function expression called immediately: `(function () { ... })()`. It created private scope in ES5. Today block scope and modules cover that; the remaining common use is an async IIFE to use `await` in a CommonJS script.

#### Q8. What is a pure function and why does it matter in tests?
Same output for the same input with no side effects. Pure data builders and formatters cannot leak state between parallel tests and can be unit tested without a browser.

### Advanced

#### Q9. Why does `const f = (id) => { id: 1 }` return undefined?
The `{` after `=>` starts a function **block**, not an object literal. `id: 1` is parsed as a label followed by an expression. Wrap the object in parentheses: `(id) => ({ id: 1 })`.

#### Q10. When should you not use an arrow function?
For object or prototype methods that rely on `this`, constructors, generators, and DOM handlers that need `this` to be the element. Arrows take `this` from where they are written, not from how they are called.

#### Q11. What is the function `length` property?
The number of parameters before the first one with a default or rest: `((a, b = 1, ...c) => {}).length` is `1`. Some libraries use it to detect a callback's signature (for example, legacy test runners detecting a `done` callback).

### Scenario-based

#### Q12. A Page Object method passed as `page.on('dialog', loginPage.handleDialog)` crashes with "Cannot read properties of undefined". Why?
The method is detached from its object, so inside it `this` is `undefined`. Fix with `loginPage.handleDialog.bind(loginPage)`, a wrapper `(d) => loginPage.handleDialog(d)`, or define `handleDialog` as an arrow class field.

#### Q13. A helper `createUser(name, email, role, country, active)` has caused several test bugs. How would you refactor?
Use a single options object with defaults: `createUser({ name, email, role = 'customer', country = 'IN', active = true } = {})`. Call sites name their arguments, order no longer matters and new options do not break callers.

#### Q14. You need a unique order reference per call without global variables. How?
Use a closure factory: `const nextRef = ((n = 0) => () => 'ORD-' + ++n)();` or combine `Date.now()` with the Playwright `testInfo.workerIndex` so parallel workers never collide.

### Tricky

#### Q15. What does this print?

```js
var f = function g() { return typeof g; };
console.log(f(), typeof g);
```

> [!OUTPUT]
> ```text
> function undefined
> ```

The name of a named function expression exists only inside its own body.

#### Q16. What does this print?

```js
function sum(a, b = a * 2, c = a + b) { return [a, b, c]; }
console.log(sum(1), sum(1, 1), sum(1, undefined, 0));
```

> [!OUTPUT]
> ```text
> [ 1, 2, 3 ] [ 1, 1, 2 ] [ 1, 2, 0 ]
> ```

#### Q17. What is `typeof (() => {})` and does it have a prototype?
`'function'`, and `(() => {}).prototype` is `undefined`.

### Frequently Asked

#### Q18. Are Playwright test bodies arrow functions or regular functions?
Usually arrow functions: `async ({ page }) => { ... }`. Playwright passes fixtures as an object, and the arrow does not need its own `this`. Regular `async function ({ page }) {}` also works.

#### Q19. What is the difference between parameters and arguments?
Parameters are the names in the definition (`function f(a, b)`); arguments are the actual values given in the call (`f(1, 2)`).

> [!FOLLOWUP]
> "What is currying?" (see Concept Challenges) - "What is a first-class function?" (a function treated as any value) - "Can an async arrow function be a constructor?" (no) - "What is the difference between `fn` and `fn()` when passing a callback?" (`fn` passes the function; `fn()` calls it immediately and passes its return value - a very common bug in `page.on` handlers).
