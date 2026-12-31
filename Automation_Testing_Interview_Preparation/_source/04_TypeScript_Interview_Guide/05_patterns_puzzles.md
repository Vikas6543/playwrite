# TypeScript Patterns for Test Frameworks

This chapter puts the earlier features together into patterns you'll actually use, and can describe, in an SDET interview. Full framework architecture is in **Guide 02**. Here the focus is on the TypeScript side.

## Typed environment configuration

```ts
const ENVS = ['qa', 'staging', 'prod'] as const;
type EnvName = (typeof ENVS)[number];

interface EnvConfig {
  baseUrl: string;
  apiUrl: string;
  readOnly: boolean;          // prod: no data-changing tests
}

const CONFIGS = {
  qa: { baseUrl: 'https://qa.example.com', apiUrl: 'https://api.qa.example.com', readOnly: false },
  staging: { baseUrl: 'https://stg.example.com', apiUrl: 'https://api.stg.example.com', readOnly: false },
  prod: { baseUrl: 'https://example.com', apiUrl: 'https://api.example.com', readOnly: true },
} satisfies Record<EnvName, EnvConfig>;

function isEnvName(value: string): value is EnvName {
  return (ENVS as readonly string[]).includes(value);
}

export function loadEnv(raw: string | undefined = process.env.TEST_ENV): EnvConfig {
  const name = raw ?? 'qa';
  if (!isEnvName(name)) {
    throw new Error(`TEST_ENV must be one of ${ENVS.join(', ')}, got "${name}"`);
  }
  return CONFIGS[name];
}
```

What makes this pattern good:
- One source of truth (`ENVS`) produces both the runtime list and the type.
- `satisfies` makes the compiler fail if an environment is missing.
- The type predicate validates the raw string at runtime and fails fast with a readable message.

## Typed test data with builders

```ts
interface Address { line1: string; city: string; pin: string }
interface Customer {
  name: string;
  email: string;
  tier: 'basic' | 'gold';
  address: Address;
}

class CustomerBuilder {
  private data: Customer = {
    name: 'Test Customer',
    email: `customer_${Date.now()}@test.com`,
    tier: 'basic',
    address: { line1: '1 MG Road', city: 'Bengaluru', pin: '560001' },
  };

  withTier(tier: Customer['tier']): this {
    this.data.tier = tier;
    return this;
  }

  withAddress(address: Partial<Address>): this {
    this.data.address = { ...this.data.address, ...address };
    return this;
  }

  build(): Readonly<Customer> {
    return structuredClone(this.data);
  }
}

const gold = new CustomerBuilder().withTier('gold').withAddress({ city: 'Pune' }).build();
gold.tier = 'basic';  // error TS2540: Cannot assign to 'tier' because it is a read-only property.
```

## Component objects with generics

```ts
import { type Locator, type Page, expect } from '@playwright/test';

export class DataTable<TRow extends Record<string, string>> {
  constructor(private readonly root: Locator, private readonly columns: readonly (keyof TRow & string)[]) {}

  row(text: string): Locator {
    return this.root.getByRole('row').filter({ hasText: text });
  }

  async readRows(): Promise<TRow[]> {
    const rows = this.root.getByRole('row').filter({ has: this.root.page().getByRole('cell') });
    const result: TRow[] = [];
    for (const row of await rows.all()) {
      const cells = await row.getByRole('cell').allTextContents();
      const entry = Object.fromEntries(this.columns.map((c, i) => [c, cells[i]?.trim() ?? '']));
      result.push(entry as TRow);
    }
    return result;
  }

  async expectRowCount(n: number): Promise<void> {
    await expect(this.root.getByRole('row').filter({ has: this.root.page().getByRole('cell') })).toHaveCount(n);
  }
}

type EmployeeRow = { name: string; department: string; status: string };

async function demo(page: Page) {
  const table = new DataTable<EmployeeRow>(page.getByRole('table'), ['name', 'department', 'status']);
  const rows = await table.readRows();
  const qa = rows.filter((r) => r.department === 'QA');       // r is EmployeeRow: autocomplete works
  new DataTable<EmployeeRow>(page.getByRole('table'), ['name', 'dept']); // error TS2322: Type '"dept"' is not assignable to type '"department" | "name" | "status"'.
  return qa;
}
```

## Typed custom fixtures across files

```ts
import { test as base, mergeTests } from '@playwright/test';

interface ApiFixtures { apiToken: string }
interface UiFixtures { theme: 'light' | 'dark' }

const apiTest = base.extend<ApiFixtures>({
  apiToken: async ({}, use) => { await use('token-123'); },
});

const uiTest = base.extend<UiFixtures>({
  theme: ['light', { option: true }],
});

export const test = mergeTests(apiTest, uiTest);

test('both fixtures are typed', async ({ apiToken, theme }) => {
  const upper: string = apiToken.toUpperCase();
  const t: 'light' | 'dark' = theme;
  return [upper, t];
});
```

## Strictness settings that catch real bugs

| Option | What it catches | Example bug |
|---|---|---|
| `strict` | Turns on the whole strict family | — |
| `strictNullChecks` (in strict) | Using possibly-null values | `textContent().trim()` crash |
| `noImplicitAny` (in strict) | Untyped parameters | Helpers that silently accept anything |
| `noUncheckedIndexedAccess` | `arr[i]` and `obj[key]` may be undefined | Reading `rows[5]` from a 3-row table |
| `exactOptionalPropertyTypes` | Assigning `undefined` explicitly to optional properties | Config spreading `undefined` over defaults |
| `noImplicitOverride` | Overriding a base method without `override` | A renamed base-page method silently stops being called |
| `noFallthroughCasesInSwitch` | Forgotten `break` | Wrong branch for a role or environment |
| `verbatimModuleSyntax` | Type imports without `type` | Import side-effects and stripping problems |

```ts
class Base {
  async waitForReady(): Promise<void> {}
}
class Child extends Base {
  override async waitForReady(): Promise<void> {}        // explicit: OK
  override async waitForReadyy(): Promise<void> {}       // error TS4117: This member cannot have an 'override' modifier because it is not declared in the base class 'Base'. Did you mean 'waitForReady'?
}
```

## Linting rules worth enabling

| typescript-eslint rule | Why it matters in tests |
|---|---|
| `@typescript-eslint/no-floating-promises` | Catches a missing `await` on Playwright actions and assertions |
| `@typescript-eslint/no-misused-promises` | Async callbacks passed where a sync callback is expected (`forEach(async ...)`) |
| `@typescript-eslint/await-thenable` | Awaiting something that isn't a promise |
| `@typescript-eslint/no-explicit-any` | Stops `any` from spreading |
| `@typescript-eslint/no-non-null-assertion` | Discourages `!` |
| `eslint-plugin-playwright`: `missing-playwright-await`, `no-wait-for-timeout`, `no-force-option`, `prefer-web-first-assertions` | Playwright-specific mistakes |

> [!INTERVIEW] "The single most valuable rule for a Playwright TypeScript project is `no-floating-promises`. It turns the classic missing-`await` flakiness into a lint error before the code is even merged."

## Migrating a JavaScript test suite to TypeScript

```mermaid
flowchart TB
  A["Add tsconfig with allowJs, checkJs off"] --> B["Rename shared helpers and page objects to .ts first"]
  B --> C["Type test data and API models"]
  C --> D["Rename specs gradually"]
  D --> E["Turn on strict per folder, then globally"]
  E --> F["Add tsc --noEmit and lint to CI"]
```

1. Add a `tsconfig.json` with `allowJs: true`, so `.js` and `.ts` coexist. Playwright runs both.
2. Convert **shared code first** (page objects, helpers, fixtures): every test benefits from their types immediately.
3. Add interfaces for test data and API responses.
4. Convert spec files gradually; each converted file gets type checking.
5. Enable `strict` (start with `noImplicitAny` and `strictNullChecks` if a big bang is too much).
6. Add `tsc --noEmit` and lint as required CI checks, so the codebase doesn't regress.

# Will It Compile? TypeScript Puzzles

For each snippet, decide whether it compiles and why. Errors are shown as the real `tsc` output.

#### T1. Widening in objects

```ts
const settings = { browser: 'chromium' };
const b: 'chromium' | 'firefox' = settings.browser; // error TS2322: Type 'string' is not assignable to type '"chromium" | "firefox"'.
```

The property is widened to `string`. Fix it with `as const` or a type annotation on `settings`.

#### T2. Optional property access

```ts
interface Opts { timeout?: number }
function wait(o: Opts) {
  return o.timeout * 1000;      // error TS18048: 'o.timeout' is possibly 'undefined'.
}
```

#### T3. Array methods keep types

```ts
const prices = ['10', '20'].map(Number);   // number[]
const total: number = prices.reduce((a, b) => a + b, 0);
const firstUpper = ['a', 'b'].find((x) => x === 'z').toUpperCase(); // error TS2532: Object is possibly 'undefined'.
```

`find` returns `string | undefined`, so calling a method on its result directly fails. Use `?.` or check the result first.

#### T4. Function parameter bivariance? No: strict function types

```ts
type Handler = (value: string | number) => void;
const onlyStrings = (value: string) => console.log(value.trim());
const h: Handler = onlyStrings; // error TS2322: Type '(value: string) => void' is not assignable to type 'Handler'.
```

A handler that only accepts strings can't be used where numbers may be passed.

#### T5. Excess properties through a variable

```ts
interface Point { x: number; y: number }
const p3 = { x: 1, y: 2, z: 3 };
const p: Point = p3;            // compiles: structural typing, not a fresh literal
```

#### T6. Readonly arrays

```ts
const browsers: readonly string[] = ['chromium', 'webkit'];
browsers.push('firefox');       // error TS2339: Property 'push' does not exist on type 'readonly string[]'.
```

#### T7. Literal unions and string variables

```ts
type Method = 'GET' | 'POST';
function call(method: Method) { return method; }
let m = 'GET';
call(m);                        // error TS2345: Argument of type 'string' is not assignable to parameter of type 'Method'.
const m2 = 'GET';
call(m2);                       // compiles: const keeps the literal type 'GET'
```

#### T8. never from impossible intersections

```ts
type Impossible = string & number;   // never
const x: Impossible = 'a';           // error TS2322: Type '"a"' is not assignable to type 'never'.
```

#### T9. Promise not awaited

```ts
async function getTitle(): Promise<string> { return 'Home'; }
async function check() {
  const title = getTitle();
  return title.toUpperCase();    // error TS2339: Property 'toUpperCase' does not exist on type 'Promise<string>'.
}
```

TypeScript catches many missing `await`s like this one, but not those where the result is unused. That's what `no-floating-promises` is for.

#### T10. Index signatures

```ts
const headers: Record<string, string> = { accept: 'application/json' };
const auth: string = headers['authorization'];   // compiles: but it's undefined at runtime!
```

With `noUncheckedIndexedAccess: true`, the type becomes `string | undefined` and this line fails to compile. That's why the option is worth enabling.

#### T11. Class property initialisation

```ts
import { type Locator } from '@playwright/test';
class SearchPage {
  searchBox: Locator;            // error TS2564: Property 'searchBox' has no initializer and is not definitely assigned in the constructor.
}
```

#### T12. `this` in callbacks

```ts
class Counter {
  count = 0;
  inc() { this.count++; }
}
const c = new Counter();
const fn = c.inc;
fn();                            // compiles, but crashes at runtime: `this` is undefined
```

TypeScript doesn't track `this` for detached methods unless the method declares a `this:` parameter. Arrow-function class fields (`inc = () => { this.count++; }`) avoid the problem.

#### T13. Enum vs string

```ts
enum Level { Low = 'LOW', High = 'HIGH' }
const l: Level = 'LOW';          // error TS2322: Type '"LOW"' is not assignable to type 'Level'.
```

#### T14. keyof on a union

```ts
type A = { id: number; name: string };
type B = { id: number; price: number };
type K = keyof (A | B);          // only 'id': keys common to all members
const k: K = 'name';             // error TS2322: Type '"name"' is not assignable to type '"id"'.
```

#### T15. Generic constraint

```ts
function len<T extends { length: number }>(x: T) { return x.length; }
len('abc');
len([1, 2]);
len(42);                         // error TS2345: Argument of type 'number' is not assignable to parameter of type '{ length: number; }'.
```

#### T16. Discriminant must be a literal

```ts
type Shape = { kind: string; radius?: number };
function area(s: Shape) {
  if (s.kind === 'circle') return s.radius * 3.14; // error TS18048: 's.radius' is possibly 'undefined'.
  return 0;
}
```

`kind: string` isn't a discriminant, so checking it narrows nothing. Model it as a union of variants with literal `kind`s.

#### T17. Unknown in catch

```ts
try {
  JSON.parse('{');
} catch (e) {
  console.log(e.message);        // error TS18046: 'e' is of type 'unknown'.
}
```

#### T18. Tuple length

```ts
const pair: [string, number] = ['a', 1, true]; // error TS2322: Type '[string, number, boolean]' is not assignable to type '[string, number]'.
```

#### T19. Return type inference with multiple branches

```ts
function status(code: number) {
  if (code < 300) return 'ok';
  if (code < 500) return 'client-error';
  return 500;
}
const s: string = status(200);   // error TS2322: Type 'string | number' is not assignable to type 'string'.
```

The inferred return type is `string | number`: literal return values are widened when the return type is inferred. Annotate the return type (`: 'ok' | 'client-error' | number`) to keep the literals, and handle the number case.

#### T20. Object.keys typing

```ts
const limits = { cart: 10, wishlist: 50 };
for (const key of Object.keys(limits)) {
  console.log(limits[key]);      // error TS7053: Element implicitly has an 'any' type because expression of type 'string' can't be used to index type '{ cart: number; wishlist: number; }'.
}
```

`Object.keys` returns `string[]`, not `(keyof T)[]`, because objects may have extra properties at runtime (structural typing). Use `Object.entries(limits)` or cast deliberately: `(Object.keys(limits) as (keyof typeof limits)[])`.

## Question bank: patterns

### Intermediate

#### Q1. How do you make test data type-safe but still flexible?
Define interfaces for the models, then write factories or builders that take `Partial<Model>` overrides and return complete valid objects. Use literal unions for enum-like fields so invalid values fail to compile.

#### Q2. Why does `Object.keys(obj)` return `string[]`?
Because, with structural typing, an object can have more properties at runtime than its type lists. Returning `(keyof T)[]` would be unsound.

### Advanced

#### Q3. How would you migrate a 500-test JavaScript suite to TypeScript without stopping feature work?
Do it incrementally:
- Set `allowJs`.
- Convert shared page objects, helpers and fixtures first.
- Type the data models.
- Convert specs as they're touched.
- Tighten strictness per folder.
- Enforce `tsc --noEmit` and lint in CI, so converted code stays converted.

#### Q4. Which compiler options would you turn on beyond `strict`, and why?
- `noUncheckedIndexedAccess`: catches out-of-range table rows and missing map keys.
- `noImplicitOverride`: catches broken page-object inheritance.
- `exactOptionalPropertyTypes`: config correctness.
- `verbatimModuleSyntax`: clean type imports.

### Scenario

#### Q5. The team keeps forgetting `await` before `expect(...)`. TypeScript doesn't complain. What do you do?
Enable typescript-eslint's `no-floating-promises` (type-aware) and `eslint-plugin-playwright`'s `missing-playwright-await`. Run lint in CI as a required check and in the editor.

> [!FOLLOWUP] "Does TypeScript slow down test runs?" (no: Playwright strips types; type checking is a separate CI step) - "Would you use decorators in a test framework?" (possible for steps and logging, e.g. a `@step` decorator wrapping `test.step`, but keep it simple and standard) - "How do you share types between the frontend app and the tests?" (import them from a shared package or generate them from an OpenAPI spec).
