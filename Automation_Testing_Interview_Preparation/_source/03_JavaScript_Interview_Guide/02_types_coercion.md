# Data Types

## The Eight Types

JavaScript has **seven primitive types** and **one reference type** (object). Functions and arrays are special kinds of objects.

| Type | Example | `typeof` result | Primitive? |
|---|---|---|---|
| String | `'Login'` | `"string"` | Yes |
| Number | `42`, `3.14`, `NaN`, `Infinity` | `"number"` | Yes |
| BigInt | `9007199254740993n` | `"bigint"` | Yes |
| Boolean | `true` | `"boolean"` | Yes |
| Undefined | `undefined` | `"undefined"` | Yes |
| Null | `null` | `"object"` (historic bug) | Yes |
| Symbol | `Symbol('id')` | `"symbol"` | Yes |
| Object | `{}`, `[]`, `new Date()` | `"object"` | No |
| Function (an object) | `() => {}` | `"function"` | No |

**Primitives** are immutable values compared by value. **Objects** are mutable and are handled by reference: a variable holds a pointer to the object, not the object itself.

## Primitives vs References

```mermaid
flowchart LR
  subgraph Stack["Variables"]
    a["a = 10"]
    b["b = 10 (a copy)"]
    o1["cart1 (pointer)"]
    o2["cart2 (pointer)"]
  end
  subgraph Heap["Heap"]
    obj["object: items = 2"]
  end
  o1 --> obj
  o2 --> obj
```

```js
let a = 10;
let b = a;       // copy of the value
b = 20;
console.log(a, b);

const cart1 = { items: 1 };
const cart2 = cart1;   // copy of the reference
cart2.items = 2;
console.log(cart1.items);

console.log({ x: 1 } === { x: 1 });   // two different objects
console.log('abc' === 'abc');         // primitives compared by value
```

> [!OUTPUT]
> ```text
> 10 20
> 2
> false
> true
> ```

> [!WARNING]
> **Real automation bug:** a shared test data object is imported by several tests. One test does `user.email = 'changed@x.com'`. Every later test that imports the same module object now sees the changed email. Always copy (`{ ...user }` or `structuredClone(user)`) before modifying shared test data.

### Passing to functions

JavaScript is always **pass by value**. For objects, the value that is passed is the reference. So a function can mutate the caller's object, but cannot make the caller's variable point to a new object.

```js
function update(obj) {
  obj.status = 'PAID';      // mutates the shared object
  obj = { status: 'NEW' };  // only rebinds the local parameter
}
const order = { status: 'PENDING' };
update(order);
console.log(order.status);
```

> [!OUTPUT]
> ```text
> PAID
> ```

## typeof Quirks

```js
console.log(typeof null);
console.log(typeof []);
console.log(typeof function () {});
console.log(typeof NaN);
console.log(typeof undeclaredVariable);
console.log(typeof 10n);
console.log(typeof Symbol());
console.log(Array.isArray([]));
console.log(Object.prototype.toString.call(null));
console.log(Object.prototype.toString.call(new Date(0)));
```

> [!OUTPUT]
> ```text
> object
> object
> function
> number
> undefined
> bigint
> symbol
> true
> [object Null]
> [object Date]
> ```

| Check you need | Reliable way |
|---|---|
| Is it an array? | `Array.isArray(x)` |
| Is it null? | `x === null` |
| Is it null or undefined? | `x == null` (the one accepted use of `==`) or `x ?? fallback` |
| Is it a real number? | `Number.isFinite(x)` |
| Is it NaN? | `Number.isNaN(x)` |
| Is it a plain object? | `x !== null && typeof x === 'object' && !Array.isArray(x)` |
| Exact built-in type | `Object.prototype.toString.call(x)` |

## null vs undefined

| | `undefined` | `null` |
|---|---|---|
| Meaning | "No value has been assigned" | "Intentionally empty" |
| Who sets it | The engine (missing variable value, missing property, missing argument, function without `return`) | The developer |
| `typeof` | `"undefined"` | `"object"` |
| In JSON | Property is dropped | Kept as `null` |
| Default parameters | Trigger the default | Do NOT trigger the default |
| `Number(x)` | `NaN` | `0` |

```js
function greet(name = 'Guest') { return 'Hi ' + name; }
console.log(greet(undefined));
console.log(greet(null));
console.log(JSON.stringify({ a: undefined, b: null }));
console.log(Number(undefined), Number(null));
console.log(null == undefined, null === undefined);
```

> [!OUTPUT]
> ```text
> Hi Guest
> Hi null
> {"b":null}
> NaN 0
> true false
> ```

> [!TIP]
> In API tests, a field that is `null` in the response and a field that is missing are different contract violations. Assert them separately: `expect(body).toHaveProperty('middleName', null)` vs `expect(body).not.toHaveProperty('middleName')`.

## Numbers, NaN and Floating Point

All numbers (except BigInt) are 64-bit IEEE-754 floating point. This causes the famous rounding issue and limits safe integers to 2^53 - 1.

```js
console.log(0.1 + 0.2);
console.log(0.1 + 0.2 === 0.3);
console.log(Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON);
console.log((0.1 + 0.2).toFixed(2));
console.log(Number.MAX_SAFE_INTEGER);
console.log(9007199254740992 === 9007199254740993);
console.log(1 / 0, -1 / 0);
```

> [!OUTPUT]
> ```text
> 0.30000000000000004
> false
> true
> 0.30
> 9007199254740991
> true
> Infinity -Infinity
> ```

> [!WARNING]
> When you verify a cart total in a test, never compare floating point sums directly: `19.99 + 5.01` might not equal `25` exactly. Work in cents (integers) or round: `Math.round(sum * 100) / 100`, or use `expect(total).toBeCloseTo(25, 2)`.

### NaN

`NaN` ("Not a Number") is the result of a failed numeric operation. It is the only value not equal to itself.

```js
const price = Number('$19.99');   // the $ makes it invalid
console.log(price);
console.log(price === NaN);
console.log(Number.isNaN(price));
console.log(isNaN('hello'), Number.isNaN('hello'));   // global isNaN coerces first
console.log([NaN].includes(NaN), [NaN].indexOf(NaN));
console.log(Object.is(NaN, NaN));
```

> [!OUTPUT]
> ```text
> NaN
> false
> true
> true false
> true -1
> true
> ```

`includes` uses the SameValueZero algorithm (finds `NaN`), `indexOf` uses `===` (does not).

### Parsing numbers from UI text

| Function | `'42px'` | `'3.5'` | `''` | `'1,299'` |
|---|---|---|---|---|
| `Number(x)` | `NaN` | `3.5` | `0` | `NaN` |
| `parseInt(x, 10)` | `42` | `3` | `NaN` | `1` |
| `parseFloat(x)` | `42` | `3.5` | `NaN` | `1` |
| `+x` | `NaN` | `3.5` | `0` | `NaN` |

```js
const label = 'Total: $1,299.50';
const amount = parseFloat(label.replace(/[^0-9.]/g, ''));
console.log(amount);
```

> [!OUTPUT]
> ```text
> 1299.5
> ```

## BigInt

`BigInt` represents integers of any size. Use it for large IDs (for example 64-bit database IDs returned as strings) where `Number` would silently lose precision.

```js
const id = 9007199254740993n;
console.log(id + 1n);
console.log(typeof id);
try { console.log(id + 1); } catch (e) { console.log(e.constructor.name); }
console.log(BigInt('12345678901234567890') * 2n);
console.log(JSON.stringify({ n: String(id) }));
```

> [!OUTPUT]
> ```text
> 9007199254740994n
> bigint
> TypeError
> 24691357802469135780n
> {"n":"9007199254740993"}
> ```

BigInt cannot be mixed with Number in arithmetic and `JSON.stringify` throws on a BigInt value, so convert to a string first.

## Symbol

A `Symbol` is a unique, immutable identifier. Two symbols with the same description are still different. Symbols are used as non-colliding property keys and for well-known hooks like `Symbol.iterator`.

```js
const id1 = Symbol('id');
const id2 = Symbol('id');
console.log(id1 === id2);
const user = { name: 'Asha', [id1]: 101 };
console.log(Object.keys(user));
console.log(JSON.stringify(user));
console.log(user[id1]);
console.log(Symbol.for('app') === Symbol.for('app'));  // global registry
```

> [!OUTPUT]
> ```text
> false
> [ 'name' ]
> {"name":"Asha"}
> 101
> true
> ```

## Question Bank: Data Types

### Beginner

#### Q1. Name the primitive types.
String, Number, BigInt, Boolean, Undefined, Null, Symbol. Everything else is an Object (including arrays, functions, dates, maps).

#### Q2. Why does typeof null return "object"?
A bug from the first JavaScript implementation: values carried a type tag and `null` used the same tag as objects. It can never be fixed because it would break existing websites.

#### Q3. Difference between null and undefined?
`undefined` means a value was never assigned (set by the engine). `null` means "intentionally empty" (set by the programmer). `null == undefined` is true, `null === undefined` is false.

### Intermediate

#### Q4. How do you check if a value is an array?
`Array.isArray(value)`. `typeof` returns `"object"` for arrays, and `instanceof Array` fails for arrays created in another realm (for example inside `page.evaluate` in another frame).

#### Q5. What is the difference between isNaN and Number.isNaN?
Global `isNaN` first converts its argument to a number, so `isNaN('hello')` is `true`. `Number.isNaN` returns `true` only for the actual `NaN` value. Prefer `Number.isNaN`.

#### Q6. Is JavaScript pass by value or by reference?
Always pass by value. For objects the value is a reference, so mutations are visible to the caller but reassigning the parameter is not.

### Advanced

#### Q7. Why is 0.1 + 0.2 not 0.3, and how do you compare money in tests?
Binary floating point cannot represent 0.1 exactly. Compare with a tolerance (`Number.EPSILON` or `toBeCloseTo`), work in integer cents, or round to 2 decimals before comparing.

#### Q8. What is the difference between `Object.is` and `===`?
They differ in two cases: `Object.is(NaN, NaN)` is true (=== says false), and `Object.is(0, -0)` is false (=== says true).

### Scenario-based

#### Q9. An API returns `"orderId": 1234567890123456789` and your assertion against the database value fails by a few digits. Why?
The number exceeds `Number.MAX_SAFE_INTEGER`, so `JSON.parse` rounds it. Ask for the ID as a string in the API, or parse the raw text with a reviver that has access to the source text (Node 21+ `context.source`), or compare as strings.

#### Q10. A price extracted from the page gives NaN. How do you debug?
Log the raw text with `JSON.stringify(text)` to see hidden characters (currency symbols, thousands separators, non-breaking spaces `\u00a0`). Strip non-numeric characters with a regex before `parseFloat`.

### Tricky

#### Q11. What is `typeof typeof 1`?
`"string"`. The inner `typeof 1` returns the string `"number"`, and `typeof` of any string is `"string"`.

#### Q12. What is `[] instanceof Object`?
`true`. Arrays inherit from `Array.prototype`, which inherits from `Object.prototype`.

### Frequently Asked

#### Q13. When would you use Symbol in a test framework?
Rarely directly. It is useful for hidden metadata keys on objects that must not collide with real data or appear in JSON output, and for making custom classes iterable with `Symbol.iterator`.

> [!FOLLOWUP]
> "What is -0?" (a signed zero; `Object.is(-0, 0)` is false) - "How do you deep-copy test data?" (`structuredClone`) - "Why does `JSON.stringify` drop `undefined`?" (JSON has no undefined type).

# Type Coercion and Equality

## What is Coercion?

**Type coercion** is the automatic conversion of a value from one type to another. It is **implicit** when an operator does it for you (`'5' * 2`) and **explicit** when you call `Number()`, `String()` or `Boolean()` yourself. Interviewers love coercion because it produces surprising results and reveals whether you know the rules or just memorised answers.

There are only three target conversions: **to string**, **to number** and **to boolean**.

## Truthy and Falsy

Exactly eight values are **falsy**. Everything else is truthy, including `'0'`, `'false'`, `[]` and `{}`.

| Falsy value | Type |
|---|---|
| `false` | Boolean |
| `0`, `-0` | Number |
| `0n` | BigInt |
| `''` (empty string) | String |
| `null` | Null |
| `undefined` | Undefined |
| `NaN` | Number |

```js
const values = [0, '0', '', ' ', [], {}, null, 'false', NaN];
for (const v of values) console.log(JSON.stringify(v), '->', Boolean(v));
```

> [!OUTPUT]
> ```text
> 0 -> false
> "0" -> true
> "" -> false
> " " -> true
> [] -> true
> {} -> true
> null -> false
> "false" -> true
> null -> false
> ```

(The last line is `NaN`; `JSON.stringify(NaN)` prints `null` because JSON has no NaN.)

> [!WARNING]
> `if (count)` is false when `count` is `0`. If a cart can legally have 0 items, check `count !== undefined` or use `??` instead of a truthiness check.

## The + Operator

`+` is overloaded. If **either** operand (after converting objects to primitives) is a string, it concatenates. Otherwise it adds numbers. All other arithmetic operators (`-`, `*`, `/`, `%`) always convert to numbers.

```js
console.log(1 + '2');
console.log('3' - 1);
console.log('3' * '4');
console.log(1 + 2 + '3');
console.log('1' + 2 + 3);
console.log(true + 1);
console.log([] + []);
console.log([] + {});
console.log([1, 2] + [3]);
console.log(+'');
console.log(+'  42  ');
console.log(null + 1, undefined + 1);
```

> [!OUTPUT]
> ```text
> 12
> 2
> 12
> 33
> 123
> 2
>
> [object Object]
> 1,23
> 0
> 42
> 1 NaN
> ```

Objects become primitives through `valueOf()` then `toString()`: `[]` becomes `''`, `[1,2]` becomes `'1,2'`, `{}` becomes `'[object Object]'`.

## == vs ===

`===` (strict equality) compares type and value with **no conversion**. `==` (loose equality) converts the operands first using the Abstract Equality algorithm:

```mermaid
flowchart TD
  A["x == y"] --> B{"Same type?"}
  B -- yes --> C["Compare like ==="]
  B -- no --> D{"null and undefined?"}
  D -- yes --> E["true"]
  D -- no --> F{"number and string?"}
  F -- yes --> G["Convert string to number"]
  F -- no --> H{"One is boolean?"}
  H -- yes --> I["Convert boolean to number"]
  H -- no --> J{"Object vs primitive?"}
  J -- yes --> K["Convert object to primitive"]
  J -- no --> L["false"]
```

```js
console.log(0 == '');
console.log(0 == '0');
console.log('' == '0');
console.log(false == 'false');
console.log(false == '0');
console.log(null == 0);
console.log(null == undefined);
console.log(NaN == NaN);
console.log([] == false);
console.log([] == ![]);
console.log([0] == false);
console.log('1' === 1);
```

> [!OUTPUT]
> ```text
> true
> true
> false
> false
> true
> false
> true
> false
> true
> true
> true
> false
> ```

Walkthrough of `[] == ![]`: `![]` is `false` (an array is truthy). Now `[] == false`: boolean becomes `0`, array becomes `''`, `''` becomes `0`, and `0 == 0` is `true`.

> [!INTERVIEW]
> "I always use `===`. The only time I accept `==` is `value == null`, which is a short way to check for both `null` and `undefined`. In assertions, Playwright's `toBe` uses `Object.is` and `toEqual` does a deep structural comparison, so coercion never sneaks into my tests."

| Comparison | Algorithm | `NaN` equals `NaN`? | `0` equals `-0`? | Converts types? |
|---|---|---|---|---|
| `==` | Abstract equality | No | Yes | Yes |
| `===` | Strict equality | No | Yes | No |
| `Object.is` | SameValue | Yes | No | No |
| `includes`, `Map` keys | SameValueZero | Yes | Yes | No |

## Relational Comparison

`<` and `>` with two strings compare **character codes** (lexicographic), not numeric value. Mixed types convert to numbers.

```js
console.log('10' < '9');
console.log('10' < 9);
console.log('apple' < 'banana');
console.log('Zebra' < 'apple');
console.log(null >= 0, null > 0, null == 0);
```

> [!OUTPUT]
> ```text
> true
> false
> true
> true
> true false false
> ```

> [!WARNING]
> Sorting checks: if you read prices as strings from a table and compare them with `<`, `'100' < '20'` is `true`. Convert with `Number()` before checking sort order.

## Explicit Conversion

| Value | `String(v)` | `Number(v)` | `Boolean(v)` |
|---|---|---|---|
| `undefined` | `'undefined'` | `NaN` | `false` |
| `null` | `'null'` | `0` | `false` |
| `true` | `'true'` | `1` | `true` |
| `''` | `''` | `0` | `false` |
| `'12abc'` | `'12abc'` | `NaN` | `true` |
| `[]` | `''` | `0` | `true` |
| `[5]` | `'5'` | `5` | `true` |
| `{}` | `'[object Object]'` | `NaN` | `true` |

## Question Bank: Coercion and Equality

### Beginner

#### Q1. What is the difference between == and ===?
`===` checks value and type without conversion. `==` converts the operands to a common type first, which produces surprising results such as `0 == ''` being `true`.

#### Q2. List the falsy values.
`false`, `0`, `-0`, `0n`, `''`, `null`, `undefined`, `NaN`.

#### Q3. Is an empty array truthy?
Yes. All objects are truthy, including `[]` and `{}`. But `[] == false` is `true` because `==` converts the array to a number, not to a boolean.

### Intermediate

#### Q4. What does `'5' + 3` and `'5' - 3` return?
`'53'` (string concatenation, because one operand is a string) and `2` (subtraction always converts to numbers).

#### Q5. How do you convert a string to a number safely?
`Number(str)` for a whole string that must be numeric (returns `NaN` if not), `parseInt(str, 10)` / `parseFloat(str)` when the string starts with a number and has trailing text. Always pass radix 10 to `parseInt`. Check the result with `Number.isNaN`.

### Advanced

#### Q6. Explain how `{} + []` and `[] + {}` differ.
In an expression context both produce strings: `[] + {}` is `'[object Object]'`. At the start of a statement in a REPL, `{}` can be parsed as an empty block, so `{} + []` becomes `+[]`, which is `0`. Inside `console.log({} + [])` it is `'[object Object]'`.

#### Q7. How does an object convert to a primitive?
Via `Symbol.toPrimitive` if defined, otherwise `valueOf()` and then `toString()` (order depends on the hint: number hint tries `valueOf` first, string hint tries `toString` first).

### Scenario-based

#### Q8. A test reads `'0'` items from the cart badge and `if (count)` treats the cart as non-empty. Fix?
The string `'0'` is truthy. Convert first: `const count = Number(await badge.textContent())`, then compare explicitly: `if (count > 0)`. Even better, assert directly: `await expect(badge).toHaveText('0')`.

### Tricky

#### Q9. What is `true + true + '1'`?
`'21'`: `true + true` is `2`, then `2 + '1'` concatenates.

#### Q10. Why is `null >= 0` true while `null == 0` is false?
Relational operators convert `null` to `0`, so `0 >= 0` is true. Equality has a special rule: `null` only loosely equals `undefined`, it is never converted to a number.

### Frequently Asked

#### Q11. When is `==` acceptable?
`x == null` to catch both `null` and `undefined` in one check. Many style guides (and ESLint `eqeqeq` with the `null: ignore` option) allow exactly this one case.

> [!FOLLOWUP]
> "What does `!!value` do?" (converts to boolean) - "What is `+new Date()`?" (current timestamp in milliseconds) - "How does `toEqual` differ from `toBe` in Playwright?" (deep equality vs `Object.is`).
