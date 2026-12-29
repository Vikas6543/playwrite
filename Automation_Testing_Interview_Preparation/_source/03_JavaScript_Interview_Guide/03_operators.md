# Operators

## Why Operators Matter for Testers

Modern test code is full of short operators: `?.` to read a field from an API response that may be missing, `??` to pick a default timeout, `...` to merge configuration, `? :` to choose a URL per environment. Interviewers ask about them because they look simple but hide real traps: `||` versus `??` with the value `0`, short-circuit evaluation that skips a function call, and optional chaining that silently returns `undefined` instead of failing a test.

| Operator group | Operators | Typical test-code use |
|---|---|---|
| Arithmetic | `+ - * / % **` | Cart totals, percentage discounts |
| Assignment | `= += -= *= ??= ||= &&=` | Counters, lazy defaults |
| Comparison | `=== !== < > <= >=` | Sort-order checks |
| Logical | `&& || !` | Conditions, short-circuit defaults |
| Nullish | `??` | Defaults that must keep `0` and `''` |
| Optional chaining | `?.` `?.[]` `?.()` | Reading nested API JSON safely |
| Conditional | `cond ? a : b` | Environment-specific values |
| Spread | `...obj`, `...arr` | Merging config, cloning test data |
| Type | `typeof`, `instanceof`, `in` | Guards in helpers |
| Other | `,` `void` `delete` | Rare, but asked in tricky questions |

## Arithmetic and the Exponent Operator

```js
console.log(7 % 3);        // remainder
console.log(-7 % 3);       // sign follows the left operand
console.log(2 ** 10);      // exponent (ES2016)
console.log(10 / 4);       // always floating point division
console.log(Math.trunc(10 / 4));
let qty = 5;
console.log(qty++, qty);   // postfix: returns old value, then increments
console.log(++qty, qty);   // prefix: increments, then returns new value
```

> [!OUTPUT]
> ```text
> 1
> -1
> 1024
> 2.5
> 2
> 5 6
> 7 7
> ```

> [!NOTE]
> `%` is a remainder, not a mathematical modulo: `-7 % 3` is `-1`, not `2`. If you rotate through a list of test users by index, use `((i % n) + n) % n` for a safe positive index.

## Logical Operators Return Values, Not Booleans

`&&` and `||` do not return `true`/`false`. They return **one of their operands**, and they **short-circuit**: the right side is not evaluated if the left side already decides the result.

| Expression | Rule | Returns |
|---|---|---|
| `a || b` | If `a` is truthy return `a`, else return `b` | First truthy value, or the last value |
| `a && b` | If `a` is falsy return `a`, else return `b` | First falsy value, or the last value |
| `a ?? b` | If `a` is `null`/`undefined` return `b`, else `a` | First "defined" value |
| `!a` | Convert to boolean and negate | Always a boolean |

```js
console.log('admin' || 'guest');
console.log('' || 'guest');
console.log(0 || 30000);
console.log(null && 'never evaluated');
console.log('token' && 'Bearer token');
console.log(1 && 2 && 3);
console.log(0 || null || '');
console.log(!!'false');

function log(msg) { console.log('called:', msg); return msg; }
false && log('A');      // skipped
true || log('B');       // skipped
true && log('C');       // runs
```

> [!OUTPUT]
> ```text
> admin
> guest
> 30000
> null
> Bearer token
> 3
>
> true
> called: C
> ```

(The blank line is the empty string `''` returned by `0 || null || ''`.)

### Short-circuit in automation code

```js esm noexec
// Only log in when the test is not already authenticated
isLoggedIn || (await loginPage.login(user));

// Only call the cleanup API when an id was created
createdOrderId && (await api.deleteOrder(createdOrderId));
```

> [!TIP]
> Short-circuit side effects are legal but harder to read than an `if`. In a framework, prefer `if (!isLoggedIn) await login()`; reviewers and interviewers both value readability over cleverness.

## Nullish Coalescing ??

`??` (ES2020) returns the right side **only when the left side is `null` or `undefined`**. It keeps legitimate "falsy" values such as `0`, `''` and `false`. This is exactly what you want for configuration defaults.

```js
const config = { retries: 0, headless: false, baseURL: '' };

console.log(config.retries || 2);     // bug: 0 is falsy, so 2 wins
console.log(config.retries ?? 2);     // correct: keeps 0
console.log(config.headless || true); // bug: false is replaced
console.log(config.headless ?? true); // correct: keeps false
console.log(config.timeout ?? 30000); // missing -> default
console.log(config.baseURL ?? 'http://localhost:3000'); // '' is kept
```

> [!OUTPUT]
> ```text
> 2
> 0
> true
> false
> 30000
>
> ```

(The last line is an empty string: `??` kept `''` because it is not null or undefined.)

| Left value | `left || 'D'` | `left ?? 'D'` |
|---|---|---|
| `undefined` | `'D'` | `'D'` |
| `null` | `'D'` | `'D'` |
| `0` | `'D'` | `0` |
| `''` | `'D'` | `''` |
| `false` | `'D'` | `false` |
| `NaN` | `'D'` | `NaN` |
| `'abc'` | `'abc'` | `'abc'` |

> [!INTERVIEW]
> "I use `??` for defaults that come from environment variables or config, because `||` would replace a valid `0` retries or `false` headless setting. For example `const workers = Number(process.env.WORKERS ?? 4)`."

> [!WARNING]
> You cannot mix `??` with `||` or `&&` without parentheses: `a || b ?? c` is a `SyntaxError`. Write `(a || b) ?? c`.

## Optional Chaining ?.

`?.` (ES2020) stops and returns `undefined` if the value on its left is `null` or `undefined`, instead of throwing `TypeError: Cannot read properties of undefined`. It has three forms: property `a?.b`, computed `a?.[key]`, and call `a.method?.()`.

```js
const response = {
  data: { user: { name: 'Asha', addresses: [{ city: 'Pune' }] } },
};
const empty = { data: null };

console.log(response.data?.user?.name);
console.log(empty.data?.user?.name);
console.log(response.data.user.addresses?.[0]?.city);
console.log(response.data.user.addresses?.[5]?.city);
console.log(response.data.user.getAge?.());
console.log(empty.data?.user.name.first.deep); // short-circuits the whole chain
try {
  console.log(empty.data.user);
} catch (e) {
  console.log(e.constructor.name + ': ' + e.message);
}
console.log(empty.data?.user?.name ?? 'Unknown user');
```

> [!OUTPUT]
> ```text
> Asha
> undefined
> Pune
> undefined
> undefined
> undefined
> TypeError: Cannot read properties of null (reading 'user')
> Unknown user
> ```

Note line 6: once `empty.data?.` short-circuits, the **rest of the chain** (`.user.name.first.deep`) is skipped, so no error occurs even without more `?.`.

> [!WARNING]
> **Do not hide bugs with `?.` in assertions.** `expect(body.data?.user?.name).toBe('Asha')` is fine because the assertion still fails with a clear message. But `if (body.data?.user?.name) { ... }` inside a test can silently skip the check when the API is broken. A test should fail loudly when required data is missing.

### Optional chaining rules

| Rule | Example | Result |
|---|---|---|
| Only guards the left side | `obj?.a.b` when `obj.a` is undefined | Throws on `.b` |
| Cannot be assigned to | `obj?.a = 1` | `SyntaxError` |
| Works with `delete` | `delete obj?.a` | Safe |
| Works with calls | `callback?.()` | Calls only if defined |
| Not for undeclared variables | `undeclaredVar?.x` | `ReferenceError` |

## Logical Assignment Operators

ES2021 added three short forms that **assign only when needed**:

| Operator | Same as | Assigns when |
|---|---|---|
| `a ||= b` | `a || (a = b)` | `a` is falsy |
| `a &&= b` | `a && (a = b)` | `a` is truthy |
| `a ??= b` | `a ?? (a = b)` | `a` is `null` or `undefined` |

```js
const options = { timeout: 0, retries: undefined, token: 'abc' };

options.timeout ||= 5000;   // 0 is falsy -> replaced
options.retries ??= 2;      // undefined -> assigned
options.token &&= 'Bearer ' + options.token;  // truthy -> transformed
options.headers ??= {};
options.headers['x-test'] ??= 'yes';

console.log(options);
```

> [!OUTPUT]
> ```text
> {
>   timeout: 5000,
>   retries: 2,
>   token: 'Bearer abc',
>   headers: { 'x-test': 'yes' }
> }
> ```

A useful automation pattern is a **lazy cache**: compute a value only the first time it is needed.

```js
const cache = {};
function getAuthToken() {
  console.log('logging in...');
  return 'tkn-123';
}
cache.token ??= getAuthToken();
cache.token ??= getAuthToken();   // not called again
console.log(cache.token);
```

> [!OUTPUT]
> ```text
> logging in...
> tkn-123
> ```

## The Conditional (Ternary) Operator

`condition ? valueIfTrue : valueIfFalse` is an **expression**, so it can be used inside template literals, arguments and `const` declarations where an `if` statement cannot.

```js
const env = 'staging';
const baseURL = env === 'prod' ? 'https://shop.example.com' : `https://${env}.shop.example.com`;
console.log(baseURL);

const status = (code) => (code >= 500 ? 'server error' : code >= 400 ? 'client error' : 'ok');
console.log(status(200), '|', status(404), '|', status(503));
```

> [!OUTPUT]
> ```text
> https://staging.shop.example.com
> ok | client error | server error
> ```

> [!TIP]
> One level of ternary is readable. Nested ternaries quickly become hard to review; use a lookup object or `if/else` instead. Many teams enable the ESLint rule `no-nested-ternary`.

## Spread Operator Preview

The spread syntax `...` expands an array or object into individual elements or properties. It is covered fully in the Objects and Destructuring chapters, but the operator-level rules are worth knowing now.

```js
const defaults = { browser: 'chromium', headless: true, retries: 1 };
const overrides = { headless: false };
console.log({ ...defaults, ...overrides });   // later keys win

const smoke = ['login', 'search'];
const regression = [...smoke, 'checkout', 'refund'];
console.log(regression);
console.log(Math.max(...[12, 99, 45]));
console.log([...'OTP']);
```

> [!OUTPUT]
> ```text
> { browser: 'chromium', headless: false, retries: 1 }
> [ 'login', 'search', 'checkout', 'refund' ]
> 99
> [ 'O', 'T', 'P' ]
> ```

## typeof, instanceof and in

```js
class ApiError extends Error {}
const err = new ApiError('boom');
const user = { name: 'Ravi', role: undefined };

console.log(typeof err);
console.log(err instanceof ApiError, err instanceof Error);
console.log('role' in user, user.role !== undefined);
console.log('toString' in user);            // inherited properties count
console.log(Object.hasOwn(user, 'toString'));
```

> [!OUTPUT]
> ```text
> object
> true true
> true false
> true
> false
> ```

| Check | Answers | Includes inherited? |
|---|---|---|
| `'key' in obj` | Does the property exist? | Yes |
| `Object.hasOwn(obj, 'key')` | Is it an own property? | No |
| `obj.key !== undefined` | Is the value defined? | Yes, but fails when value is `undefined` |
| `x instanceof C` | Is `C.prototype` in the prototype chain? | Yes |

## Comma, void and delete

```js
let a = (1, 2, 3);           // comma returns the last operand
console.log(a);
console.log(void 0);         // always undefined
const order = { id: 7, temp: true };
console.log(delete order.temp, order);
```

> [!OUTPUT]
> ```text
> 3
> undefined
> true { id: 7 }
> ```

## Operator Precedence Essentials

You do not need to memorise the full table. Remember these and use parentheses for everything else.

| Higher binds tighter | Operators |
|---|---|
| 1 | Grouping `( )`, member `.`, `?.`, call `()`, `new` |
| 2 | Postfix `++ --`, then prefix `! ++ -- typeof await` |
| 3 | `**` (right-associative) |
| 4 | `* / %` |
| 5 | `+ -` |
| 6 | `< > <= >= in instanceof` |
| 7 | `== != === !==` |
| 8 | `&&` |
| 9 | `|| ??` |
| 10 | `? :` then assignment `= += ??=` etc. |

```js
console.log(2 + 3 * 4);
console.log(2 ** 3 ** 2);          // right-associative: 2 ** 9
console.log(true || false && false); // && first
console.log(!'' + 1);              // (!'') + 1 = true + 1
```

> [!OUTPUT]
> ```text
> 14
> 512
> true
> 2
> ```

## Operators in Playwright Code

```js noexec
import { test, expect } from '@playwright/test';

test('order summary', async ({ page, request }) => {
  const env = process.env.TEST_ENV ?? 'qa';                     // ?? default
  const timeout = Number(process.env.UI_TIMEOUT ?? 10000);
  const res = await request.get(`/api/orders/latest?env=${env}`);
  const body = await res.json();

  const city = body.order?.shipping?.address?.city;            // ?. on API JSON
  expect(city, 'shipping city must be present').toBeTruthy();   // fail loudly

  const payload = { ...body.order, status: 'CANCELLED' };        // spread copy
  const isPrime = body.customer?.tier === 'PRIME';
  await page.goto(isPrime ? '/prime/orders' : '/orders', { timeout });
  await expect(page.getByText(payload.id)).toBeVisible();
});
```

## Question Bank: Operators

### Beginner

#### Q1. What is the difference between || and ??
`||` returns the right side when the left side is any **falsy** value (`0`, `''`, `false`, `NaN`, `null`, `undefined`). `??` returns the right side only when the left side is `null` or `undefined`. Use `??` for defaults so that valid values like `0` retries or `false` headless are kept.

#### Q2. What does optional chaining do?
`a?.b` returns `undefined` instead of throwing when `a` is `null` or `undefined`. It also works for computed keys (`a?.[0]`) and calls (`fn?.()`). It is useful for reading optional fields of an API response.

#### Q3. What does the ternary operator return?
It is an expression that returns one of two values depending on the condition: `cond ? x : y`. Because it is an expression, it can be used in `const` declarations and template literals.

#### Q4. What is the difference between `i++` and `++i`?
Both add 1. `i++` returns the **old** value, `++i` returns the **new** value. It only matters when the result is used in the same expression.

### Intermediate

#### Q5. What do && and || return?
They return one of the operands, not necessarily a boolean. `a || b` returns the first truthy operand (or the last one); `a && b` returns the first falsy operand (or the last one). Example: `'' || 'guest'` is `'guest'` and `'x' && 5` is `5`.

#### Q6. What is short-circuit evaluation?
The right operand is evaluated only if needed. In `false && f()` and `true || f()` the function `f` is never called. This is why `user && user.name` was the old pattern for safe access before `?.` existed.

#### Q7. Explain `??=`, `||=` and `&&=` with an example.
They assign conditionally: `a ??= b` assigns only when `a` is nullish, `a ||= b` only when `a` is falsy, `a &&= b` only when `a` is truthy. `headers['x-trace'] ??= crypto.randomUUID()` adds a header only when the caller did not supply one.

#### Q8. What is the difference between `in` and `Object.hasOwn`?
`in` checks the whole prototype chain (`'toString' in {}` is `true`). `Object.hasOwn(obj, key)` checks only the object's own properties. `Object.hasOwn` (ES2022) replaces `obj.hasOwnProperty(key)`, which breaks for objects created with `Object.create(null)`.

### Advanced

#### Q9. Why can't you write `a || b ?? c`?
The language designers made mixing `??` with `||`/`&&` without parentheses a `SyntaxError` because the intended precedence is ambiguous to readers. You must write `(a || b) ?? c` or `a || (b ?? c)`.

#### Q10. Does optional chaining protect the whole expression?
It short-circuits the **rest of the chain** when the guarded value is nullish (`a?.b.c.d` returns `undefined` if `a` is nullish). But if `a` exists and `a.b` is `undefined`, then `.c` still throws, because only `a` was guarded.

#### Q11. What is `2 ** 3 ** 2` and why?
`512`. `**` is right-associative, so it is `2 ** (3 ** 2)` = `2 ** 9`. Also, `-2 ** 2` is a `SyntaxError`; you must write `(-2) ** 2`.

### Scenario-based

#### Q12. A config uses `const retries = process.env.RETRIES || 2`. With `RETRIES=0` the suite still retries twice. Why, and fix it?
Environment variables are strings, so `'0'` is truthy and `retries` becomes the string `'0'` (not 2). But if the variable is converted first, `Number('0') || 2` gives `2` because `0` is falsy. Fix: `const retries = Number(process.env.RETRIES ?? 2)`. Also validate the result with `Number.isInteger`.

#### Q13. An API sometimes returns `discount: null`. How do you display the price safely?
`const discount = body.discount ?? 0; const finalPrice = price - discount;`. Do not use `||` if a discount of `0` must be kept; here both give the same result, but `??` states the intent.

#### Q14. Your test uses `if (row?.querySelector) ...` and passes even when the table is empty. What is wrong?
Optional chaining turned a missing element into `undefined`, so the `if` silently skipped the check. Tests must assert presence first (`await expect(rows).toHaveCount(3)`) and fail with a clear message, instead of guarding everything with `?.`.

### Tricky

#### Q15. What is printed?

```js
console.log(null ?? 'a', 0 ?? 'b', '' || 'c', NaN ?? 'd', false && 'e');
```

> [!OUTPUT]
> ```text
> a 0 c NaN false
> ```

#### Q16. What is `typeof null ?? 'x'`?
`'object'`. `typeof` has higher precedence, so it is `(typeof null) ?? 'x'`, and `'object'` is not nullish.

#### Q17. What does `[] || 'empty'` return?
`[]`. An empty array is an object, and every object is truthy. To check for an empty list use `arr.length === 0`.

### Frequently Asked

#### Q18. When would you still use || instead of ??
When **any** falsy value should be replaced, such as an empty string from a form field that should fall back to a display default: `name.trim() || 'Anonymous'`.

#### Q19. Is optional chaining slower?
Negligibly. Use it where a value is genuinely optional. Overusing it hides missing data, which is a correctness problem, not a performance one.

> [!FOLLOWUP]
> "What is the output of `0 || null ?? 'x'`?" (SyntaxError without parentheses) - "How do you safely call an optional callback?" (`onDone?.()`) - "What does `!!` do?" (converts to a boolean) - "Difference between `delete obj.key` and `obj.key = undefined`?" (`delete` removes the key, assignment keeps the key with value `undefined`, so `'key' in obj` differs).
