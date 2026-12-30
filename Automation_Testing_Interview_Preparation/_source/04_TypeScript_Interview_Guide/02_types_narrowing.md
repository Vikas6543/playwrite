# Core Types and Type Inference

## Primitive and basic types

```ts
const baseUrl: string = 'https://qa.example.com';
const retries: number = 2;
const headless: boolean = true;
const nothing: null = null;
let notSet: undefined = undefined;
const big: bigint = 9007199254740993n;
const id: symbol = Symbol('id');

const browsers: string[] = ['chromium', 'firefox'];
const ports: Array<number> = [3000, 8080];
const point: [number, number] = [10, 20];                  // tuple: fixed length and types
const row: [name: string, age: number, active?: boolean] = ['Asha', 29]; // labelled, optional element

let pageTitle = 'Dashboard';     // inferred as string
pageTitle = 42;                  // error TS2322: Type 'number' is not assignable to type 'string'.
```

| Type | Meaning | Typical automation use |
|---|---|---|
| `string`, `number`, `boolean` | Primitives | Test data, config values |
| `string[]` / `Array<string>` | Arrays (both forms are identical) | Expected lists of items |
| `[string, number]` | Tuple: fixed positions | A row returned from a helper, `[status, body]` |
| `null`, `undefined` | Absence of a value | `textContent()` returns `string \| null` |
| `any` | Turns type checking **off** | Avoid; legacy migration only |
| `unknown` | "Some value — check it before use" | Parsed JSON, caught errors |
| `void` | A function returns nothing useful | Helper methods: `async login(): Promise<void>` |
| `never` | A value that can't exist | Exhaustiveness checks, functions that always throw |
| `object` | Any non-primitive | Rarely useful; prefer a specific shape |

## Type inference: let TypeScript work

TypeScript infers types from values, so you don't need to annotate everything.

```ts
import { test, expect } from '@playwright/test';

const user = { name: 'Asha', role: 'admin', age: 29 };   // inferred: { name: string; role: string; age: number }
const total = [10, 20, 30].reduce((a, b) => a + b, 0);   // number

test('inference with Playwright', async ({ page }) => {
  const title = await page.title();                       // string
  const text = await page.getByRole('heading').textContent(); // string | null
  const items = await page.getByRole('listitem').allTextContents(); // string[]
  expect(title.length + items.length).toBeGreaterThan(0);
  expect(text?.trim()).toBe('Orders');
});
```

| Annotate explicitly | Let inference work |
|---|---|
| Function parameters (they can't be inferred) | Local variables with an initial value |
| Public function and method return types in a framework (stable contract) | Callback parameters (`items.map(i => ...)`) |
| Empty collections: `const ids: number[] = []` | Values returned by Playwright APIs |
| Object literals that must match an interface | Simple constants |

## `const` vs `let` and literal types

```ts
let env = 'qa';                  // type: string (can change)
const fixedEnv = 'qa';           // type: 'qa'   (a literal type)

type Browser = 'chromium' | 'firefox' | 'webkit';         // union of literal types
let browser: Browser = 'chromium';
browser = 'safari';              // error TS2322: Type '"safari"' is not assignable to type 'Browser'.

const config = { env: 'qa', retries: 2 } as const;       // deeply readonly, literal types
config.retries = 3;              // error TS2540: Cannot assign to 'retries' because it is a read-only property.
```

## any vs unknown vs never

```ts
function parseAny(json: string): any {
  return JSON.parse(json);
}
const a = parseAny('{"id":1}');
a.foo.bar.baz();                 // compiles! crashes at runtime: any disables checking

function parseUnknown(json: string): unknown {
  return JSON.parse(json);
}
const u = parseUnknown('{"id":1}');
u.id;                            // error TS18046: 'u' is of type 'unknown'.

if (typeof u === 'object' && u !== null && 'id' in u) {
  console.log(u.id);             // OK after narrowing
}

try {
  throw new Error('boom');
} catch (err) {                  // err is 'unknown' in strict mode
  const message = err instanceof Error ? err.message : String(err);
  console.log(message);
}
```

> [!INTERVIEW] "`any` switches the type checker off and spreads silently: anything you read from an `any` is also `any`. `unknown` is the safe alternative: you can store anything, but you must narrow it before using it. I use `unknown` for parsed JSON and caught errors, then validate it."

## null and undefined under strictNullChecks

```ts
import { test } from '@playwright/test';

test('null handling', async ({ page }) => {
  const text = await page.getByTestId('order-id').textContent();   // string | null

  text.trim();                   // error TS18047: 'text' is possibly 'null'.
  text?.trim();                  // optional chaining: string | undefined
  const safe = text ?? '';       // nullish coalescing: string
  if (text) text.trim();         // narrowing: string inside the if
  text!.trim();                  // non-null assertion: you promise it's not null (risky)
});
```

| Operator | Meaning | Advice |
|---|---|---|
| `a?.b` | Stop and return `undefined` if `a` is null/undefined | Safe reading |
| `a ?? b` | Use `b` if `a` is null/undefined | Defaults that keep `0` and `''` |
| `a!` | "Trust me, it's not null" (compile time only) | Avoid; prefer a check or an assertion that fails clearly |

# Unions, Intersections and Narrowing

## Union types

A union `A | B` means "a value of **one** of these types".

```ts
type Id = string | number;

function formatId(id: Id): string {
  return typeof id === 'number' ? id.toFixed(0).padStart(6, '0') : id.toUpperCase();
}

type Status = 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED';
const finished: Status[] = ['SHIPPED', 'CANCELLED'];
```

## Narrowing techniques

```ts
class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Payment =
  | { method: 'card'; cardNumber: string; cvv: string }
  | { method: 'upi'; upiId: string }
  | { method: 'cod' };

function describe(value: string | number | string[] | Date | ApiError | null): string {
  if (value === null) return 'nothing';                  // equality narrowing
  if (typeof value === 'string') return value.trim();    // typeof
  if (typeof value === 'number') return value.toFixed(2);
  if (Array.isArray(value)) return value.join(',');      // Array.isArray
  if (value instanceof Date) return value.toISOString(); // instanceof
  return `${value.status}: ${value.message}`;            // only ApiError is left
}

function paymentLabel(p: Payment): string {
  switch (p.method) {                                     // discriminated union
    case 'card': return `Card ending ${p.cardNumber.slice(-4)}`;
    case 'upi': return `UPI ${p.upiId}`;
    case 'cod': return 'Cash on delivery';
  }
}

function hasUpi(p: Payment): boolean {
  return 'upiId' in p;                                   // the `in` operator narrows too
}
```

| Technique | Narrows by | Example |
|---|---|---|
| `typeof x === 'string'` | Primitive type | strings vs numbers |
| `x instanceof Cls` | Class instance | `err instanceof ApiError` |
| `Array.isArray(x)` | Array or not | single value vs list |
| `'prop' in x` | Property existence | different object shapes |
| `x.kind === 'a'` | A shared literal **discriminant** property | API response variants |
| `x === null`, truthiness | Null checks | `if (text)` |
| Type predicate `x is T` | Your own check function | Validating parsed JSON |
| Assertion function `asserts x is T` | A function that throws if not | Test helpers |

## Discriminated unions for API responses

```ts
type ApiResult<T> =
  | { ok: true; status: 200 | 201; data: T }
  | { ok: false; status: 400 | 401 | 404 | 500; error: string };

type Order = { id: number; total: number };

function handle(result: ApiResult<Order>): string {
  if (result.ok) {
    return `Order ${result.data.id} total ${result.data.total}`;   // data is available
  }
  return `Failed with ${result.status}: ${result.error}`;           // error is available
}

function badHandle(result: ApiResult<Order>) {
  return result.data.id;         // error TS2339: Property 'data' does not exist on type 'ApiResult<Order>'.
}
```

## Exhaustiveness checking with never

```ts
type Role = 'admin' | 'manager' | 'viewer' | 'auditor';

function homePage(role: Role): string {
  switch (role) {
    case 'admin': return '/admin';
    case 'manager': return '/team';
    case 'viewer': return '/home';
    default: {
      const unhandled: never = role;  // error TS2322: Type '"auditor"' is not assignable to type 'never'.
      throw new Error(`Unhandled role: ${unhandled}`);
    }
  }
}
```

When someone adds `'auditor'` to `Role`, every switch that forgot it fails to compile. This is extremely useful in frameworks that branch on environments, roles or user types.

## Type predicates and assertion functions

```ts
type User = { id: number; email: string };

function isUser(value: unknown): value is User {
  return typeof value === 'object' && value !== null
    && typeof (value as Record<string, unknown>).id === 'number'
    && typeof (value as Record<string, unknown>).email === 'string';
}

function assertDefined<T>(value: T, name: string): asserts value is NonNullable<T> {
  if (value === null || value === undefined) throw new Error(`${name} is ${value}`);
}

const body: unknown = JSON.parse('{"id":7,"email":"qa@test.com"}');
if (isUser(body)) {
  console.log(body.email.toUpperCase());      // body is User here
}

const orderId: string | null = '58213';
assertDefined(orderId, 'orderId');
console.log(orderId.length);                  // orderId is string from here on
```

> [!TIP] Hand-written predicates are fine for small shapes. For real API payloads, teams use a schema library (Zod, Valibot, Ajv with JSON Schema) that validates at runtime **and** produces the TypeScript type from one definition. Guide 06 covers schema validation.

## Intersection types

```ts
type Timestamps = { createdAt: string; updatedAt: string };
type Employee = { id: number; name: string; department: string };

type EmployeeRecord = Employee & Timestamps;   // must have ALL properties

const rec: EmployeeRecord = {
  id: 1, name: 'Asha', department: 'QA',
  createdAt: '2026-01-01', updatedAt: '2026-01-02',
};
```

A union (`|`) is "either", an intersection (`&`) is "both". Intersecting incompatible primitives gives `never`: `string & number` is `never`.

# Type Aliases, Interfaces and Enums

## type vs interface

```ts
interface LoginData {
  username: string;
  password: string;
  rememberMe?: boolean;                       // optional
  readonly tenant: string;                    // can't be reassigned
}

interface AdminLoginData extends LoginData {  // extension
  otp: string;
}

type Credentials = { username: string; password: string };
type Role = 'admin' | 'viewer';               // only `type` can do unions...
type Pair = [string, number];                 // ...tuples
type WithRole = Credentials & { role: Role }; // ...and intersections of anything

interface LoginData {                         // declaration merging (interfaces only)
  captcha?: string;
}

const data: LoginData = { username: 'qa', password: 'x', tenant: 'acme' };
data.tenant = 'other';  // error TS2540: Cannot assign to 'tenant' because it is a read-only property.
```

| | `interface` | `type` |
|---|---|---|
| Object shapes | ✓ | ✓ |
| Unions, tuples, primitives, mapped/conditional types | ✗ | ✓ |
| `extends` | ✓ (and reports conflicts clearly) | Use `&` |
| Declaration merging | ✓ (re-declaring adds members) | ✗ (duplicate identifier error) |
| `implements` in classes | ✓ | ✓ (if it's an object type) |
| Common team convention | Public object contracts, page-object interfaces | Unions, utility compositions, everything else |

> [!INTERVIEW] "Both work for object shapes. I use `interface` for object contracts that might be extended, and `type` for unions, tuples and computed types. The real differences are that only `type` can express unions and mapped types, and only `interface` supports declaration merging — which is how libraries let you augment their types."

## Excess property checks

```ts
interface NewUser { name: string; email: string }

const u1: NewUser = { name: 'Asha', email: 'a@test.com', emial: 'typo' }; // error TS2561: Object literal may only specify known properties, but 'emial' does not exist in type 'NewUser'. Did you mean to write 'email'?

const extra = { name: 'Asha', email: 'a@test.com', role: 'qa' };
const u2: NewUser = extra;     // OK: not a fresh literal, extra properties allowed (structural typing)
```

TypeScript is **structurally typed**: a value fits a type if it has the required properties, whatever it's called. Excess property errors only apply to *fresh object literals*, where they catch typos in test data.

## Enums vs union literal types

```ts
enum OrderStatus {
  Pending = 'PENDING',
  Paid = 'PAID',
  Shipped = 'SHIPPED',
}

type OrderStatusLiteral = 'PENDING' | 'PAID' | 'SHIPPED';

const STATUSES = ['PENDING', 'PAID', 'SHIPPED'] as const;
type OrderStatusFromArray = (typeof STATUSES)[number];   // 'PENDING' | 'PAID' | 'SHIPPED'

function check(s: OrderStatus) { return s; }
check(OrderStatus.Paid);
check('PAID');           // error TS2345: Argument of type '"PAID"' is not assignable to parameter of type 'OrderStatus'.

function check2(s: OrderStatusLiteral) { return s; }
check2('PAID');          // plain strings work, e.g. straight from JSON
```

| | `enum` | Union of literals / `as const` array |
|---|---|---|
| Exists at runtime | Yes (generates a JavaScript object) | The `as const` array does; the type alone doesn't |
| Accepts plain strings from JSON | No (needs the enum member) | Yes |
| Works with Node's type stripping (`--erasableSyntaxOnly`) | **No** (it isn't erasable syntax) | Yes |
| Iterate over the values | `Object.values(Enum)` (numeric enums add reverse mappings) | Iterate the `as const` array |

> [!OUTDATED] Numeric enums (`enum Color { Red, Green }`) and `const enum` are increasingly avoided in modern TypeScript. Prefer string-literal unions or an `as const` object, which works with Node's native type stripping and with JSON data.

## Question bank: core types and narrowing

### Beginner

#### Q1. What is the difference between `any` and `unknown`?
Both accept any value. `any` disables type checking for everything it touches. `unknown` forces you to narrow (with `typeof`, `instanceof`, a predicate or a schema) before using the value. Prefer `unknown`.

#### Q2. What is type inference?
The compiler works out types from values and usage, e.g. `const n = 5` is a `number`, and `page.title()` returns `Promise<string>`. You annotate where inference can't help: parameters, empty arrays, public API contracts.

#### Q3. What is a union type?
A type that can be one of several types: `string | number`, or `'chromium' | 'firefox'`. You narrow it before using members specific to one type.

#### Q4. Why does `locator.textContent()` return `string | null`, and how do you handle it?
The element might have no text node (e.g. it's a document or doctype node). Handle it with `?? ''`, an `if` check, or better, assert with `toHaveText` instead of reading the value.

### Intermediate

#### Q5. `type` vs `interface`?
See the table above: both describe objects; only `type` handles unions, tuples, mapped and conditional types; only `interface` merges declarations. Pick a team convention and be consistent.

#### Q6. What is a discriminated union?
A union of object types sharing a literal property (the discriminant, e.g. `ok: true | false` or `type: 'card' | 'upi'`). Checking that property narrows to the exact variant, so the right fields become available.

#### Q7. What does `as const` do?
It makes literal values as narrow as possible (`'qa'` instead of `string`) and marks everything `readonly`, deeply. It's useful for config objects and for deriving union types from arrays.

#### Q8. What is structural typing?
Compatibility is based on shape, not name. Any object with the required properties is assignable, even if it was never declared as that interface.

### Advanced

#### Q9. How does `never` help with exhaustiveness?
In the `default` branch, assign the narrowed value to a `never` variable. If a new union member is added and not handled, the value's type isn't `never` any more and the compiler reports an error at that line.

#### Q10. What is a type predicate, and when is it dangerous?
A function returning `value is T` tells the compiler to narrow when it returns true. It's dangerous because the compiler **trusts** it: a buggy predicate gives wrong types with no error. Keep predicates small, or generate validation from a schema.

### Scenario

#### Q11. An API sometimes returns `{ error: string }` instead of the data. How do you model and handle it safely?
Model it as a discriminated union (or a union plus an `in` check). Parse the body as `unknown`, validate it, then branch. In tests, assert on the status first so the type narrows to the success shape, and fail with a clear message otherwise.

#### Q12. A teammate "fixes" a compile error with `as any`. What do you suggest in review?
Find the real type: fix the data or model, use `unknown` with narrowing, add a correct interface, or use a targeted `as` with a comment explaining why. `as any` hides future breakages. ESLint's `no-explicit-any` rule helps enforce this.

### Tricky

#### Q13. Is `const user = { role: 'admin' }` typed as `{ role: 'admin' }`?
No — it's `{ role: string }`, because object properties are mutable so TypeScript widens them. Use `as const` or a type annotation to keep the literal.

#### Q14. Does TypeScript check types at runtime?
No. Types are erased. `JSON.parse` result typed as `User` is just a promise you made. Runtime validation needs real code or a schema library.

> [!FOLLOWUP] "What does `strictNullChecks` change?" (null and undefined are no longer assignable to every type, so you must handle them explicitly) - "What's the difference between `void` and `undefined` as a return type?" (`void` means "ignore the return value"; a `() => void` callback may still return something) - "What is type widening?" (`let x = 'a'` widens the literal to `string`).
