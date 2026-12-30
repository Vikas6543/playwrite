# Arrays

In automation you constantly turn lists of things into checks: all product prices on a page, rows of a table, items in an API response. Array methods are how you do that cleanly.

## Array Methods Cheat Sheet

| Method | Returns | Mutates? | Typical use in tests |
|--------|---------|----------|----------------------|
| `map(fn)` | New array, same length | No | Convert `"$1,299.00"` strings to numbers |
| `filter(fn)` | New array, ≤ length | No | Keep only rows with status "Failed" |
| `reduce(fn, init)` | Any single value | No | Sum a cart total, group or count items |
| `find(fn)` | First matching element or `undefined` | No | Find the user with role "admin" in an API response |
| `findIndex(fn)` | Index or `-1` | No | Position of a column header |
| `findLast(fn)` / `findLastIndex(fn)` | Last match | No | Latest log entry of a kind |
| `some(fn)` | `true` if **any** match | No | "Is there any error toast?" |
| `every(fn)` | `true` if **all** match | No | "Are all prices positive?" |
| `includes(v)` | Boolean | No | Is "Electronics" in the category list? |
| `indexOf(v)` | Index or `-1` | No | Older alternative to `includes` (fails for `NaN`) |
| `flat(depth)` | New flattened array | No | Merge nested table rows |
| `flatMap(fn)` | Map, then flatten one level | No | Expand each order into its line items |
| `sort(cmp)` | **Same** array, sorted | **Yes** | Verify sorting of a table |
| `toSorted(cmp)` | New sorted array | No | Modern non-mutating sort (ES2023) |
| `reverse()` / `toReversed()` | Same / new array | Yes / No | Check descending order |
| `splice()` / `toSpliced()` | Removed items / new array | Yes / No | Remove items |
| `slice(a, b)` | New sub-array | No | First 5 results |
| `at(i)` | Element (negative indices allowed) | No | `arr.at(-1)` = last element |
| `push/pop/shift/unshift` | Length / removed element | Yes | Build lists |
| `join(sep)` | String | No | Build a CSV row |
| `Array.from(x, fn)` | New array | No | Create from a Set, NodeList or `{length: n}` |

## map, filter, reduce in Practice

```js
const priceTexts = ['$1,299.00', '$49.99', '$5.00', '$249.50'];

const prices = priceTexts.map((t) => Number(t.replace(/[$,]/g, '')));
console.log(prices);

const expensive = prices.filter((p) => p > 100);
console.log(expensive);

const total = prices.reduce((sum, p) => sum + p, 0);
console.log(total.toFixed(2));

const orders = [
  { id: 1, status: 'PAID' }, { id: 2, status: 'FAILED' },
  { id: 3, status: 'PAID' }, { id: 4, status: 'PENDING' },
];
const countByStatus = orders.reduce((acc, o) => {
  acc[o.status] = (acc[o.status] ?? 0) + 1;
  return acc;
}, {});
console.log(countByStatus);
```

> [!OUTPUT]
> ```text
> [ 1299, 49.99, 5, 249.5 ]
> [ 1299, 249.5 ]
> 1603.49
> { PAID: 2, FAILED: 1, PENDING: 1 }
> ```

### The same idea in Playwright

```ts
test('cart total equals the sum of item prices', async ({ page }) => {
  await page.goto('/cart');
  const texts = await page.getByTestId('item-price').allTextContents();
  const sum = texts
    .map((t) => Number(t.replace(/[^0-9.]/g, '')))
    .reduce((a, b) => a + b, 0);

  await expect(page.getByTestId('cart-total')).toHaveText(`$${sum.toFixed(2)}`);
});
```

> [!TIP] `allTextContents()` doesn't wait for elements to appear. Make sure the list has loaded first, e.g. `await expect(page.getByTestId('item-price')).toHaveCount(4)` or wait for a known first item.

## Sorting: the Classic Trap

```js
const nums = [10, 9, 100, 1, 25];
console.log([...nums].sort());               // default: compares as STRINGS
console.log([...nums].sort((a, b) => a - b)); // numeric ascending
console.log([...nums].sort((a, b) => b - a)); // numeric descending

const names = ['bob', 'Alice', 'émile', 'Zoe'];
console.log([...names].sort());
console.log([...names].sort((a, b) => a.localeCompare(b)));
```

> [!OUTPUT]
> ```text
> [ 1, 10, 100, 25, 9 ]
> [ 1, 9, 10, 25, 100 ]
> [ 100, 25, 10, 9, 1 ]
> [ 'Alice', 'Zoe', 'bob', 'émile' ]
> [ 'Alice', 'bob', 'émile', 'Zoe' ]
> ```

`sort()` without a comparator converts elements to strings and compares UTF-16 code units: "100" < "25" and uppercase comes before lowercase. Use `a - b` for numbers and `localeCompare` for human text.

### Verifying a sorted table in a test

```ts
test('price column sorts ascending', async ({ page }) => {
  await page.goto('/products');
  await page.getByRole('columnheader', { name: 'Price' }).click();

  const prices = (await page.getByTestId('price').allTextContents())
    .map((t) => Number(t.replace(/[^0-9.]/g, '')));

  const expected = prices.toSorted((a, b) => a - b); // copy, don't mutate
  expect(prices).toEqual(expected);
});
```

> [!WARNING] A common bug: `expect(prices).toEqual(prices.sort())`. `sort()` mutates `prices` itself, so you compare the array with itself and the test always passes. Use `toSorted()` or `[...prices].sort(...)`.

## find vs filter, some vs every

```js
const users = [
  { name: 'Asha', role: 'admin', active: true },
  { name: 'Ravi', role: 'viewer', active: false },
  { name: 'Meera', role: 'admin', active: true },
];
console.log(users.find((u) => u.role === 'admin').name);   // first match only
console.log(users.filter((u) => u.role === 'admin').length);
console.log(users.find((u) => u.role === 'owner'));        // no match
console.log(users.some((u) => !u.active));
console.log(users.every((u) => u.name.length > 3));
console.log([].every((x) => x > 100));                     // vacuous truth
console.log([NaN].includes(NaN), [NaN].indexOf(NaN));
```

> [!OUTPUT]
> ```text
> Asha
> 2
> undefined
> true
> true
> true
> true -1
> ```

> [!INTERVIEW] `[].every(...)` is `true`. In a test such as "every row shows status Active", an empty table passes silently. Always assert the count (`> 0` or the exact number) before asserting over elements.

## Removing Duplicates and Comparing Lists

```js
const tags = ['smoke', 'regression', 'smoke', 'api', 'api'];
console.log([...new Set(tags)]);

const expected = ['Home', 'Products', 'Cart'];
const actual = ['Home', 'Cart', 'Offers'];
console.log('missing:', expected.filter((x) => !actual.includes(x)));
console.log('unexpected:', actual.filter((x) => !expected.includes(x)));

const dups = tags.filter((t, i) => tags.indexOf(t) !== i);
console.log('duplicates:', [...new Set(dups)]);
```

> [!OUTPUT]
> ```text
> [ 'smoke', 'regression', 'api' ]
> missing: [ 'Products' ]
> unexpected: [ 'Offers' ]
> duplicates: [ 'smoke', 'api' ]
> ```

## flat and flatMap

```js
const pages = [['row1', 'row2'], ['row3'], [['row4']]];
console.log(pages.flat());          // one level
console.log(pages.flat(Infinity));  // all levels

const orders = [{ id: 1, items: ['pen', 'book'] }, { id: 2, items: ['bag'] }];
console.log(orders.flatMap((o) => o.items));
```

> [!OUTPUT]
> ```text
> [ 'row1', 'row2', 'row3', [ 'row4' ] ]
> [ 'row1', 'row2', 'row3', 'row4' ]
> [ 'pen', 'book', 'bag' ]
> ```

# Objects

## Working with Keys, Values, Entries

```js
const headers = { 'content-type': 'application/json', 'x-request-id': 'abc123' };

console.log(Object.keys(headers));
console.log(Object.values(headers).length);
for (const [key, value] of Object.entries(headers)) console.log(`${key} = ${value}`);

const upper = Object.fromEntries(
  Object.entries(headers).map(([k, v]) => [k.toUpperCase(), v]),
);
console.log(upper);
console.log('x-request-id' in headers, Object.hasOwn(headers, 'cookie'));
```

> [!OUTPUT]
> ```text
> [ 'content-type', 'x-request-id' ]
> 2
> content-type = application/json
> x-request-id = abc123
> { 'CONTENT-TYPE': 'application/json', 'X-REQUEST-ID': 'abc123' }
> true false
> ```

## Shallow vs Deep Copy

```js
const original = { user: 'qa', settings: { theme: 'dark' }, tags: ['a'] };

const shallow = { ...original };
shallow.user = 'dev';                 // top level: independent
shallow.settings.theme = 'light';     // nested: SHARED with the original!

const deep = structuredClone(original);
deep.tags.push('b');

console.log(original.user, original.settings.theme, original.tags);
console.log(deep.tags);
```

> [!OUTPUT]
> ```text
> qa light [ 'a' ]
> [ 'a', 'b' ]
> ```

| Technique | Depth | Notes |
|-----------|-------|-------|
| `{...obj}`, `Object.assign({}, obj)`, `[...arr]` | Shallow | Nested objects are shared |
| `JSON.parse(JSON.stringify(obj))` | Deep | Loses `undefined`, functions, `Date` (becomes a string), `Map`/`Set`, `Infinity`/`NaN` (become `null`); throws on circular references |
| `structuredClone(obj)` | Deep | Modern (Node 17+, all browsers). Keeps `Date`, `Map`, `Set`, circular references; throws on functions and DOM nodes |

> [!OUTDATED] `JSON.parse(JSON.stringify(x))` as a general deep copy is a legacy trick. Prefer `structuredClone`. It still has a valid use: deliberately normalising data the way an API would serialise it.

> [!INTERVIEW] Why it matters in tests: a shared test-data object (`const baseUser = {...}`) mutated by one test leaks into another. Build fresh data per test with a factory function (`makeUser({ role: 'admin' })`) or clone it.

## freeze, seal, and const

```js
'use strict';
const config = Object.freeze({ baseURL: 'https://qa.example.com', retry: { count: 2 } });
try { config.baseURL = 'https://prod.example.com'; } catch (e) { console.log(e.constructor.name); }
config.retry.count = 5;          // freeze is SHALLOW
console.log(config.baseURL, config.retry.count);
console.log(Object.isFrozen(config), Object.isFrozen(config.retry));
```

> [!OUTPUT]
> ```text
> TypeError
> https://qa.example.com 5
> true false
> ```

| | Add properties | Delete | Change values | Reassign the variable |
|--|--|--|--|--|
| `const` | Yes | Yes | Yes | **No** |
| `Object.seal` | No | No | Yes | depends on declaration |
| `Object.freeze` | No | No | No (shallow) | depends on declaration |

Outside strict mode, writes to a frozen object fail **silently**. ES modules and classes are always strict, so they throw.

## Getters, Setters and Computed Keys

```js
const field = 'email';
const user = {
  first: 'Asha',
  last: 'Rao',
  [field]: 'asha@test.com',                    // computed key
  get fullName() { return `${this.first} ${this.last}`; },
  set fullName(v) { [this.first, this.last] = v.split(' '); },
};
user.fullName = 'Meera Iyer';
console.log(user.fullName, user.first, user.email);
```

> [!OUTPUT]
> ```text
> Meera Iyer Meera asha@test.com
> ```

## Optional Chaining and Nullish Coalescing with Objects

```js
const res = { data: { user: { profile: null } } };
console.log(res.data?.user?.profile?.city);          // stops safely at null
console.log(res.data?.orders?.[0]?.id ?? 'no orders');
console.log(res.meta?.page ?? 1);
```

> [!OUTPUT]
> ```text
> undefined
> no orders
> 1
> ```

# Destructuring, Spread and Rest

## Destructuring

```js
const response = { status: 201, body: { id: 42, name: 'Pen', tags: ['new'] } };

const { status, body: { id, name: productName, price = 0 } } = response;
console.log(status, id, productName, price);

const [first, , third = 'none', ...others] = ['a', 'b'];
console.log(first, third, others);

let a = 1, b = 2;
[a, b] = [b, a];                     // swap
console.log(a, b);

function createUser({ name, role = 'viewer', ...rest } = {}) {
  return `${name}:${role}:${Object.keys(rest).join(',')}`;
}
console.log(createUser({ name: 'Ravi', active: true, team: 'QA' }));
```

> [!OUTPUT]
> ```text
> 201 42 Pen 0
> a none []
> 2 1
> Ravi:viewer:active,team
> ```

Playwright fixtures use object destructuring everywhere: `async ({ page, request, browserName }) => {}`. Only the fixtures you destructure get set up.

> [!WARNING] Destructuring defaults apply only for `undefined`, not `null`: `const { role = 'viewer' } = { role: null }` gives `role === null`.

## Spread vs Rest

The same `...` syntax does opposite jobs depending on where it appears:

| Where | Name | Does |
|-------|------|------|
| In a function call or array/object literal | **Spread** | Expands items out: `Math.max(...nums)`, `{...defaults, ...overrides}` |
| In parameters or a destructuring pattern | **Rest** | Collects the remaining items in: `function log(level, ...msgs)` |

```js
const defaults = { browser: 'chromium', headless: true, retries: 0 };
const ci = { ...defaults, retries: 2, headless: undefined };  // later keys win
console.log(ci);

function logStep(level, ...parts) { return `[${level}] ${parts.join(' ')}`; }
console.log(logStep('INFO', 'Login', 'as', 'admin'));
console.log(Math.max(...[3, 9, 4]));
```

> [!OUTPUT]
> ```text
> { browser: 'chromium', headless: undefined, retries: 2 }
> [INFO] Login as admin
> 9
> ```

Notice that spreading `headless: undefined` **overwrites** the default with `undefined`. This is a real bug source in config merging.

# JSON

JSON is the language of API tests. JavaScript gives you `JSON.stringify` (object → string) and `JSON.parse` (string → object).

```js
const payload = {
  name: 'Test Product',
  price: 10.5,
  createdAt: new Date('2026-01-15T10:00:00Z'),
  discount: undefined,      // dropped
  validate() {},            // dropped
  ratio: NaN,               // becomes null
  tags: ['a', undefined],   // undefined in an array becomes null
};
console.log(JSON.stringify(payload));
console.log(JSON.stringify({ a: 1, b: { c: 2 } }, null, 2));
console.log(JSON.stringify({ user: 'qa', password: 'secret' }, ['user']));
console.log(JSON.stringify({ user: 'qa', password: 'secret' },
  (k, v) => (k === 'password' ? '***' : v)));
```

> [!OUTPUT]
> ```text
> {"name":"Test Product","price":10.5,"createdAt":"2026-01-15T10:00:00.000Z","ratio":null,"tags":["a",null]}
> {
>   "a": 1,
>   "b": {
>     "c": 2
>   }
> }
> {"user":"qa"}
> {"user":"qa","password":"***"}
> ```

The replacer function is a handy way to **mask secrets** before logging request bodies or attaching them to the report.

## Parsing Safely

```js
const raw = '{"id":7,"created":"2026-01-15T10:00:00.000Z"}';
const obj = JSON.parse(raw, (k, v) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v) : v);
console.log(obj.created instanceof Date, obj.created.getUTCFullYear());

try {
  JSON.parse("{'id': 7}");            // single quotes aren't valid JSON
} catch (e) {
  console.log(e.name);
}
console.log(JSON.parse('null'), JSON.parse('"text"'), JSON.parse('5'));
```

> [!OUTPUT]
> ```text
> true 2026
> SyntaxError
> null text 5
> ```

In Playwright API tests you rarely call `JSON.parse` yourself: `await response.json()` parses the body for you, and the `data` option of `request.post()` serialises objects automatically. If a response may be HTML (e.g. a 502 page from a gateway), `response.json()` throws. Check `response.ok()` or log `await response.text()` first.

> [!TIP] Reading a test-data file: in TypeScript with `resolveJsonModule` you can `import users from './users.json'`. At runtime, use `JSON.parse(fs.readFileSync(path, 'utf-8'))`. A `.json` file can't contain comments or trailing commas.

## Comparing Objects

```js
const a = { id: 1, tags: ['x'] };
const b = { id: 1, tags: ['x'] };
console.log(a === b);                                    // reference comparison
console.log(JSON.stringify(a) === JSON.stringify(b));    // fragile: key order matters
console.log(JSON.stringify({ x: 1, y: 2 }) === JSON.stringify({ y: 2, x: 1 }));
```

> [!OUTPUT]
> ```text
> false
> true
> false
> ```

In tests, use the matchers built for this:
- `expect(a).toEqual(b)` compares deeply and ignores `undefined` properties.
- `toStrictEqual` also checks `undefined` properties, sparseness and class types.
- `expect(body).toMatchObject({ id: 1 })` checks a subset.
- `expect.objectContaining` / `expect.arrayContaining` / `expect.any(Number)` handle dynamic fields such as ids and timestamps.

## Question Bank: Arrays, Objects and JSON

### Beginner

#### Q1. Difference between `map` and `forEach`?
`map` returns a new array of transformed values; `forEach` returns `undefined` and is used for side effects. Neither waits for async callbacks.

#### Q2. How do you get the last element of an array?
`arr.at(-1)` (modern) or `arr[arr.length - 1]`. `arr[-1]` is `undefined` because it looks up a property named "-1".

#### Q3. How do you remove duplicates from an array?
`[...new Set(arr)]` for primitives. For objects, deduplicate by a key: `[...new Map(arr.map(o => [o.id, o])).values()]` (the last item with each key wins).

#### Q4. What does `JSON.stringify` do with `undefined` and functions?
In objects, the properties are omitted. In arrays, they become `null`. On their own, `JSON.stringify(undefined)` returns `undefined`, not a string.

### Intermediate

#### Q5. Why does `[10, 9, 1].sort()` give `[1, 10, 9]`?
The default sort compares string representations. Pass `(a, b) => a - b`.

#### Q6. Shallow vs deep copy — how do you deep copy?
A shallow copy duplicates only the top level, so nested objects stay shared. For a deep copy, use `structuredClone(obj)`. `JSON.parse(JSON.stringify())` works only for plain JSON-safe data.

#### Q7. `find` vs `filter`?
`find` returns the first matching element (or `undefined`) and stops early; `filter` returns all matches as an array (possibly empty).

#### Q8. Write a `groupBy` that groups test results by status.

```js
const results = [
  { title: 'login', status: 'passed' }, { title: 'cart', status: 'failed' },
  { title: 'search', status: 'passed' },
];
const grouped = results.reduce((acc, r) => {
  (acc[r.status] ??= []).push(r.title);
  return acc;
}, {});
console.log(grouped);
console.log(Object.groupBy(results, (r) => r.status).failed.length); // Node 21+
```

> [!OUTPUT]
> ```text
> { passed: [ 'login', 'search' ], failed: [ 'cart' ] }
> 1
> ```

### Advanced

#### Q9. What does `Object.freeze` not protect against?
Nested objects (it's shallow), and reassigning a `let` variable that holds the object. Freezing a nested config needs a recursive "deep freeze".

#### Q10. How do you assert an API response that contains a generated id and timestamp?

```ts
expect(await response.json()).toEqual({
  id: expect.any(Number),
  name: 'Pen',
  createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
  tags: expect.arrayContaining(['new']),
});
```

### Scenario

#### Q11. A "verify all rows are Active" test passed, but the table was actually empty. What went wrong, and how do you fix it?
`every` on an empty array returns `true`, and a loop over zero rows asserts nothing. Assert the count first: `await expect(rows).toHaveCount(5)` (or `expect(count).toBeGreaterThan(0)`), then check the values. Using `await expect(rows).toHaveText([...])` with the full expected list also catches an empty table.

#### Q12. Tests fail randomly when run together but pass alone. You find a shared `testData` object at the top of the spec. What's happening?
Tests mutate the shared object (e.g. `testData.user.email = ...`), and the changes leak into tests that run later in the same worker. Fix: create fresh data per test with a factory function or `structuredClone`, or use a fixture that provides new data each time.

### Tricky

#### Q13. Output of `[1, 2, 3].map(parseInt)`?
`[1, NaN, NaN]`. `map` passes `(value, index)`, so the calls are `parseInt('1', 0)` (radix 0 means auto → 1), `parseInt('2', 1)` (invalid radix → NaN), and `parseInt('3', 2)` (3 isn't a binary digit → NaN). Use `.map(Number)` or `.map((s) => parseInt(s, 10))`.

#### Q14. Output of `const arr = [1, 2, 3]; arr.length = 1; console.log(arr);`?
`[ 1 ]`. Setting `length` truncates the array, and the removed elements are gone.

#### Q15. Is `typeof []` "array"?
No, it's `"object"`. Use `Array.isArray(x)`.

> [!FOLLOWUP] "Map vs plain object?" (a Map allows any key type, keeps insertion order, has `size`, and has no prototype keys) - "Set vs array for lookups?" (`set.has` is O(1) on average, `array.includes` is O(n)) - "Why can `delete arr[i]` be a bug?" (it leaves a hole and doesn't shift the other items — use `splice`/`toSpliced`).
