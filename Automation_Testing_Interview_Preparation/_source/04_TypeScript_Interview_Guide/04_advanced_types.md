# Type Operators and Utility Types

## keyof, typeof and indexed access

```ts
const ENVIRONMENTS = {
  qa: { baseUrl: 'https://qa.example.com', apiUrl: 'https://api.qa.example.com' },
  staging: { baseUrl: 'https://staging.example.com', apiUrl: 'https://api.staging.example.com' },
} as const;

type Environments = typeof ENVIRONMENTS;         // the type of a VALUE
type EnvName = keyof Environments;               // 'qa' | 'staging'
type EnvConfig = Environments[EnvName];          // indexed access: union of both configs
type BaseUrl = Environments['qa']['baseUrl'];    // 'https://qa.example.com'

function getEnv(name: EnvName): EnvConfig {
  return ENVIRONMENTS[name];
}

getEnv('qa');
getEnv('prod');   // error TS2345: Argument of type '"prod"' is not assignable to parameter of type '"qa" | "staging"'.
```

| Operator | Works on | Produces |
|---|---|---|
| `typeof value` (in a type position) | A runtime value | Its type |
| `keyof T` | A type | A union of its property names |
| `T['prop']`, `T[K]` | A type + key(s) | The property's type |
| `T[number]` | An array or tuple type | Its element type |

> [!TIP] The pattern "define the data once as a `const` object, derive the types with `typeof` and `keyof`" keeps config and types from drifting apart. Adding a new environment automatically extends `EnvName`.

## Built-in utility types

```ts
interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'viewer';
  password?: string;
}

type UserUpdate = Partial<User>;                    // all optional: PATCH bodies
type FullUser = Required<User>;                     // all required
type FrozenUser = Readonly<User>;                   // all readonly
type UserSummary = Pick<User, 'id' | 'name'>;       // only these keys
type NewUser = Omit<User, 'id'>;                    // everything except id: POST bodies
type PublicUser = Omit<User, 'password'>;           // safe to log
type UsersByRole = Record<User['role'], User[]>;    // { admin: User[]; viewer: User[] }

type Status = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
type Done = Extract<Status, 'PAID' | 'REFUNDED'>;   // 'PAID' | 'REFUNDED'
type Open = Exclude<Status, Done>;                  // 'PENDING' | 'FAILED'
type MaybeText = string | null | undefined;
type Text = NonNullable<MaybeText>;                 // string

async function createUser(data: NewUser): Promise<User> {
  return { id: 1, ...data };
}
type CreateResult = Awaited<ReturnType<typeof createUser>>;   // User
type CreateArgs = Parameters<typeof createUser>;              // [data: NewUser]

const patch: UserUpdate = { name: 'Asha R' };
const summary: UserSummary = { id: 1, name: 'Asha', email: 'x' }; // error TS2353: Object literal may only specify known properties, and 'email' does not exist in type 'UserSummary'.
```

| Utility | Result | Automation use |
|---|---|---|
| `Partial<T>` | All properties optional | PATCH payloads, test-data overrides |
| `Required<T>` | All properties required | Fully resolved config |
| `Readonly<T>` | All properties readonly | Shared constants and test data |
| `Pick<T, K>` | Only keys K | Table rows that show a subset of a model |
| `Omit<T, K>` | All keys except K | POST bodies without server-generated `id`/`createdAt` |
| `Record<K, V>` | An object with keys K and values V | Maps: role → credentials, env → URL |
| `Extract<U, X>` / `Exclude<U, X>` | Filter a union | Subsets of statuses |
| `NonNullable<T>` | Removes `null` and `undefined` | After a check |
| `ReturnType<F>` / `Parameters<F>` | A function's return or parameter types | Reuse types from helpers you don't own |
| `Awaited<T>` | Unwraps promises | `Awaited<ReturnType<typeof asyncFn>>` |

## A test-data factory with Partial overrides

```ts
interface Employee {
  id: number;
  name: string;
  email: string;
  department: 'QA' | 'Dev' | 'HR';
  salary: number;
  active: boolean;
}

let seq = 0;
function buildEmployee(overrides: Partial<Employee> = {}): Employee {
  seq++;
  return {
    id: seq,
    name: `Employee ${seq}`,
    email: `employee${seq}@test.com`,
    department: 'QA',
    salary: 50000,
    active: true,
    ...overrides,
  };
}

const manager = buildEmployee({ department: 'HR', salary: 90000 });
const inactive = buildEmployee({ active: false });
const wrong = buildEmployee({ department: 'Sales' }); // error TS2322: Type '"Sales"' is not assignable to type '"Dev" | "HR" | "QA" | undefined'.
```

> [!INTERVIEW] "Our test-data builders take a `Partial<Model>` of overrides. Each test states only what matters for it — 'an inactive employee' — and the factory fills in valid defaults. TypeScript stops anyone passing a field or value the model doesn't have."

# Mapped, Conditional and Template Literal Types

## Mapped types

A mapped type builds a new type by transforming every key of another one. The built-in utilities are mapped types themselves.

```ts
type MyPartial<T> = { [K in keyof T]?: T[K] };
type Mutable<T> = { -readonly [K in keyof T]: T[K] };      // remove readonly
type Nullable<T> = { [K in keyof T]: T[K] | null };

interface LoginForm { email: string; password: string; remember: boolean }

// one Locator per form field, derived from the data type
import { type Locator } from '@playwright/test';
type FormLocators<T> = { [K in keyof T]: Locator };
type LoginLocators = FormLocators<LoginForm>;               // { email: Locator; password: Locator; remember: Locator }

// key remapping with `as` and template literals
type Getters<T> = { [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K] };
type LoginGetters = Getters<LoginForm>;  // { getEmail: () => string; getPassword: () => string; getRemember: () => boolean }
```

## Conditional types and infer

```ts
type IsString<T> = T extends string ? true : false;
type A = IsString<'qa'>;      // true
type B = IsString<42>;        // false

// unwrap an array's element type
type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
type Row = ElementOf<{ id: number }[]>;      // { id: number }

// the data type of an API response wrapper
type ApiEnvelope<T> = { status: number; data: T };
type DataOf<R> = R extends ApiEnvelope<infer D> ? D : never;
type Orders = DataOf<ApiEnvelope<{ orderId: string }[]>>;   // { orderId: string }[]

// distributive over unions
type ToArray<T> = T extends unknown ? T[] : never;
type Arrs = ToArray<string | number>;        // string[] | number[]
```

`infer` declares a type variable inside the `extends` check, which TypeScript fills in when the pattern matches. This is how `ReturnType`, `Parameters` and `Awaited` work.

## Template literal types

```ts
type Env = 'qa' | 'staging' | 'prod';
type Region = 'eu' | 'us';
type Host = `${Env}-${Region}.example.com`;    // 6 combinations

type TestId = `btn-${string}`;
const ok: TestId = 'btn-submit';
const bad: TestId = 'submit';                  // error TS2322: Type '"submit"' is not assignable to type '`btn-${string}`'.

type Tag = `@${'smoke' | 'regression' | 'api'}`;
function tagged(title: string, tags: Tag[]) { return { title, tags }; }
tagged('checkout', ['@smoke']);
tagged('checkout', ['smoke']);                 // error TS2820: Type '"smoke"' is not assignable to type '"@api" | "@regression" | "@smoke"'. Did you mean '"@smoke"'?

type Route = '/api/users' | '/api/orders';
type RouteWithId = `${Route}/${number}`;
const r: RouteWithId = '/api/users/42';
```

Built-in string helpers: `Uppercase<S>`, `Lowercase<S>`, `Capitalize<S>`, `Uncapitalize<S>`.

## satisfies

```ts
type BrowserName = 'chromium' | 'firefox' | 'webkit';

const timeouts = {
  chromium: 30_000,
  firefox: 45_000,
  webkit: 60_000,
} satisfies Record<BrowserName, number>;

timeouts.firefox.toFixed();      // OK: the specific keys are kept

const annotated: Record<string, number> = { chromium: 30_000 };
annotated.chromiun;              // no error: any string key is allowed (typo not caught)

const missing = { chromium: 1 } satisfies Record<BrowserName, number>; // error TS2739: Type '{ chromium: number; }' is missing the following properties from type 'Record<BrowserName, number>': firefox, webkit
```

| `const x: T = value` | `const x = value satisfies T` |
|---|---|
| The variable's type **becomes** T (wider) | The value is **checked** against T, but keeps its own, narrower inferred type |
| Specific keys and literals are lost | Keys and literal types are kept for autocomplete |

`satisfies` (TypeScript 4.9+) is ideal for config objects: you get validation *and* precise types. Playwright's own `defineConfig` does a similar job for the config file.

# Modules, Declarations and Type Assertions

## Type-only imports and exports

```ts
import { test, expect, type Page, type Locator } from '@playwright/test';  // `type` = erased at runtime
import type { TestInfo } from '@playwright/test';

export type { Page };            // re-export a type only
```

Mark type-only imports with `type`. With `verbatimModuleSyntax` (recommended in modern configs), TypeScript requires it, so the import disappears cleanly from the emitted JavaScript and Node's type stripping works.

## Declaration files (.d.ts) and module augmentation

```ts
// types/env.d.ts: type process.env for your project
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      BASE_URL: string;
      TEST_ENV?: 'qa' | 'staging';
      ADMIN_PASSWORD: string;
    }
  }
}
export {};

// now: process.env.TEST_ENV is 'qa' | 'staging' | undefined
```

| File | Purpose |
|---|---|
| `*.d.ts` | Type declarations only, with no runtime code (libraries ship them; you write them for globals and env) |
| `@types/xyz` packages | Community types for JavaScript libraries (`@types/node`) |
| `declare module 'pkg' { ... }` | Types for an untyped package, or augmenting an existing module |
| `declare global { ... }` | Adding to global types such as `Window` or `ProcessEnv` |

> [!WARNING] Typing `process.env` this way only tells the compiler what you *expect*. A missing variable is still `undefined` at runtime. Validate required variables at startup (in the config) and fail fast with a clear message.

## Type assertions: as, !, and their risks

```ts
import { test } from '@playwright/test';

test('assertions demo', async ({ page }) => {
  const input = document.createElement('input') as HTMLInputElement;   // DOM types example
  const data = JSON.parse('{"id":1}') as { id: number };               // a promise, not a check
  const n = 'hello' as number;   // error TS2352: Conversion of type 'string' to type 'number' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
  const forced = 'hello' as unknown as number;                         // compiles: double assertion (a red flag)

  const handle = await page.evaluate(() => (window as unknown as { appVersion: string }).appVersion);
  return [input, data, n, forced, handle];
});
```

| Construct | Checked at runtime? | Use |
|---|---|---|
| `value as T` | No | When you know more than the compiler (DOM element types, test fixtures) |
| `value!` | No | After a check the compiler can't follow; prefer a real check |
| `as unknown as T` | No | Almost never; it means the types are wrong |
| Type predicate / schema validation | **Yes** (your code runs) | External data: API bodies, files, env |

## Typing Playwright code: a reference

```ts
import { test as base, expect, type Page, type Locator, type APIRequestContext,
  type BrowserContext, type TestInfo, type Response, type Route } from '@playwright/test';

type Role = 'admin' | 'viewer';

type MyFixtures = {
  role: Role;
  loggedInPage: Page;
};

export const test = base.extend<MyFixtures>({
  role: ['viewer', { option: true }],
  loggedInPage: async ({ browser, role }, use) => {
    const ctx: BrowserContext = await browser.newContext({ storageState: `playwright/.auth/${role}.json` });
    const page = await ctx.newPage();
    await use(page);
    await ctx.close();
  },
});

async function mockOrders(page: Page, orders: { id: number }[]): Promise<void> {
  await page.route('**/api/orders', async (route: Route) => {
    await route.fulfill({ json: orders });
  });
}

async function waitForOrderApi(page: Page): Promise<Response> {
  return page.waitForResponse((r) => r.url().includes('/api/orders'));
}

function rowFor(table: Locator, text: string): Locator {
  return table.getByRole('row').filter({ hasText: text });
}

async function attachJson(testInfo: TestInfo, name: string, data: unknown): Promise<void> {
  await testInfo.attach(name, { body: JSON.stringify(data, null, 2), contentType: 'application/json' });
}

test('admin sees all orders', async ({ loggedInPage, request }: { loggedInPage: Page; request: APIRequestContext }, testInfo) => {
  await mockOrders(loggedInPage, [{ id: 1 }]);
  const resp = waitForOrderApi(loggedInPage);
  await loggedInPage.goto('/orders');
  await attachJson(testInfo, 'orders', await (await resp).json());
  await expect(rowFor(loggedInPage.getByRole('table'), '1')).toBeVisible();
  void request;
});
```

| Playwright type | What it is |
|---|---|
| `Page`, `BrowserContext`, `Browser` | The browser object hierarchy |
| `Locator`, `FrameLocator` | Lazy element queries |
| `APIRequestContext`, `APIResponse` | API testing |
| `Response`, `Request`, `Route` | Browser network traffic and interception |
| `TestInfo` | Information about the running test |
| `PlaywrightTestConfig`, `Project` | Config types (usually through `defineConfig`) |
| `test.extend<TestFixtures, WorkerFixtures>()` | Typed custom fixtures |

## Common compiler errors and what they mean

| Error | Typical cause | Fix |
|---|---|---|
| TS2322 `Type 'X' is not assignable to type 'Y'` | Wrong value for a declared type | Fix the value or the type |
| TS2345 `Argument of type ... is not assignable to parameter` | Wrong argument | Check the function signature |
| TS2339 `Property 'x' does not exist on type` | Typo, or a union not narrowed | Narrow first, or fix the name |
| TS18047 / TS18048 `'x' is possibly 'null' / 'undefined'` | `strictNullChecks` | Check, `?.`, `??`, or assert |
| TS18046 `'x' is of type 'unknown'` | Using `unknown` without narrowing | Narrow or validate |
| TS7006 `Parameter 'x' implicitly has an 'any' type` | Missing parameter annotation | Add the type |
| TS2554 `Expected N arguments, but got M` | Wrong number of arguments | Check optional parameters |
| TS2307 `Cannot find module` | Wrong path, missing types, alias misconfigured | Check `paths`, install `@types` |
| TS1308 / TS1378 `'await' ... only allowed within async functions` / top-level | `await` outside an async function | Make the function `async` |
| TS2741 / TS2739 `Property ... is missing` | Required fields not provided | Add them, or make them optional |

## Question bank: advanced types

### Beginner

#### Q1. What do `Partial`, `Pick` and `Omit` do?
- `Partial<T>` makes every property optional.
- `Pick<T, 'a' | 'b'>` keeps only those properties.
- `Omit<T, 'id'>` removes those properties.

They're common for update payloads, summaries and create payloads.

#### Q2. What does `keyof` return?
A union of a type's property names: `keyof { a: 1; b: 2 }` is `'a' | 'b'`.

#### Q3. What is `Record<K, V>`?
An object type whose keys are K and values are V, e.g. `Record<'admin' | 'viewer', Credentials>`.

### Intermediate

#### Q4. Difference between `typeof` in JavaScript and `typeof` in a TypeScript type?
In expressions, `typeof x` returns a runtime string (`'object'`). In a type position (`type T = typeof config`), it gives the compile-time type of the value.

#### Q5. When do you use `satisfies` instead of a type annotation?
When you want the object checked against a type but still want its precise inferred type (specific keys, literal values) — typically config and lookup objects.

#### Q6. How do you get the resolved return type of an async function?
`Awaited<ReturnType<typeof fn>>`.

#### Q7. What does `as` do at runtime?
Nothing. It's erased. It only changes what the compiler believes. That's why using `as` on API responses is a risk.

### Advanced

#### Q8. Explain a mapped type with an example from test automation.
`type FormLocators<T> = { [K in keyof T]: Locator }` takes a form data type and produces a type with one `Locator` per field. Change the data model, and the page object's type changes with it.

#### Q9. What is `infer`?
A way to capture part of a type inside a conditional type: `T extends Promise<infer U> ? U : T` unwraps a promise. It's the basis of `ReturnType`, `Parameters` and `Awaited`.

#### Q10. How would you strongly type `process.env` and still be safe at runtime?
Augment `NodeJS.ProcessEnv` in a `.d.ts` for editor support, and validate the variables at startup (a schema or explicit checks in `playwright.config.ts`) so a missing value fails fast with a clear message.

### Scenario

#### Q11. A POST body must contain everything from `User` except server-generated fields, and tests should only specify what they care about. How do you type the builder?
`type NewUser = Omit<User, 'id' | 'createdAt'>` for the payload, and a builder `buildUser(overrides: Partial<NewUser> = {}): NewUser` that spreads the overrides over valid defaults.

#### Q12. Tests use string test IDs such as `'btn-save'` and keep breaking on typos. What TypeScript technique helps?
Centralise IDs in an `as const` object and derive a union type (`(typeof TEST_IDS)[keyof typeof TEST_IDS]`). Or use a template literal type such as `` `btn-${string}` `` for a naming convention. Page objects accept only that type.

### Tricky

#### Q13. Does `Readonly<T>` make nested objects readonly?
No — it's shallow. Nested objects are still mutable. Use `as const` on literals or a recursive `DeepReadonly` type.

#### Q14. Is `Omit<T, 'typo'>` a compile error if `'typo'` isn't a key of T?
No. `Omit`'s key parameter accepts any string, so typos pass silently. A stricter custom version would be `type StrictOmit<T, K extends keyof T> = Omit<T, K>`.

> [!FOLLOWUP] "What's the difference between `unknown[]` and `any[]`?" (elements must be narrowed vs unchecked) - "How do you make one property required in an otherwise partial type?" (`Partial<T> & Pick<T, 'id'>`) - "What is a branded type?" (`type UserId = number & { __brand: 'UserId' }` to stop mixing up different kinds of IDs).
