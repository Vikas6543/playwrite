# Typing Functions

## Parameters, return types, optional and default values

```ts
function buildUrl(base: string, path: string, query?: Record<string, string>): string {
  const qs = query ? '?' + new URLSearchParams(query).toString() : '';
  return `${base}${path}${qs}`;
}

function retryCount(isCi: boolean = false): number {
  return isCi ? 2 : 0;
}

function logSteps(prefix: string, ...steps: string[]): void {
  steps.forEach((s, i) => console.log(`${prefix} ${i + 1}. ${s}`));
}

buildUrl('https://qa.example.com', '/search', { q: 'laptop' });
buildUrl('https://qa.example.com');   // error TS2554: Expected 2-3 arguments, but got 1.
logSteps('Checkout', 'add item', 'pay', 'confirm');
```

## Async functions return Promise<T>

```ts
import { type Page } from '@playwright/test';

async function getCartCount(page: Page): Promise<number> {
  const text = await page.getByTestId('cart-count').textContent();
  return Number(text ?? 0);
}

async function wrong(page: Page): Promise<number> {
  return page.getByTestId('cart-count').textContent(); // error TS2322: Type 'string | null' is not assignable to type 'number'.
}
```

> [!TIP] Declaring `Promise<T>` return types on framework helpers documents the contract and catches mistakes inside the function, instead of letting a wrong inferred type leak into hundreds of tests.

## Function types and callbacks

```ts
type Validator = (value: string) => boolean;
type StepHandler = (name: string, action: () => Promise<void>) => Promise<void>;

const isEmail: Validator = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
const notEmpty: Validator = (v) => v.trim().length > 0;

function validateAll(value: string, validators: Validator[]): boolean {
  return validators.every((fn) => fn(value));
}

const runStep: StepHandler = async (name, action) => {
  console.log(`> ${name}`);
  await action();
};

validateAll('qa@test.com', [isEmail, notEmpty]);
```

## Overloads

```ts
function getRow(table: string[][], key: number): string[];
function getRow(table: string[][], key: string): string[] | undefined;
function getRow(table: string[][], key: number | string): string[] | undefined {
  return typeof key === 'number' ? table[key] : table.find((r) => r[0] === key);
}

const table = [['Asha', 'QA'], ['Ravi', 'Dev']];
const byIndex = getRow(table, 0);       // string[]
const byName = getRow(table, 'Ravi');   // string[] | undefined
```

Overloads give different return types for different argument types. They're often replaceable by a union parameter or generics, so use them sparingly.

# Generics

Generics let a function, class or type work with **many types** while keeping type information, like a type parameter.

## Generic functions

```ts
function first<T>(items: T[]): T | undefined {
  return items[0];
}

const n = first([1, 2, 3]);              // number | undefined
const s = first(['a', 'b']);             // string | undefined

function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}

const users = [{ id: 1, name: 'Asha' }, { id: 2, name: 'Ravi' }];
const names = pluck(users, 'name');      // string[]
const ids = pluck(users, 'id');          // number[]
pluck(users, 'email');                   // error TS2345: Argument of type '"email"' is not assignable to parameter of type '"id" | "name"'.
```

## Constraints and defaults

```ts
interface HasId { id: number }

function findById<T extends HasId>(items: T[], id: number): T | undefined {
  return items.find((i) => i.id === id);       // OK: T is guaranteed to have id
}

findById([{ id: 1, sku: 'PEN-1' }], 1);         // T = { id: number; sku: string }
findById([{ sku: 'PEN-1' }], 1);                // error TS2353: Object literal may only specify known properties, and 'sku' does not exist in type 'HasId'.

interface ApiResponse<TData = unknown> {       // default type argument
  status: number;
  data: TData;
}
const raw: ApiResponse = { status: 200, data: 'anything' };       // data: unknown
const typed: ApiResponse<{ token: string }> = { status: 200, data: { token: 'abc' } };
```

## A generic, typed API client

```ts
import { type APIRequestContext, expect } from '@playwright/test';

interface Product { id: number; name: string; price: number }
interface Paged<T> { items: T[]; total: number; page: number }

export class ApiClient {
  constructor(private readonly request: APIRequestContext) {}

  async get<T>(url: string): Promise<T> {
    const res = await this.request.get(url);
    expect(res.status(), `GET ${url}`).toBe(200);
    return (await res.json()) as T;              // a cast: TypeScript can't verify JSON
  }

  async post<TBody extends object, TResult>(url: string, body: TBody): Promise<TResult> {
    const res = await this.request.post(url, { data: body });
    expect(res.ok(), `POST ${url} -> ${res.status()}`).toBeTruthy();
    return (await res.json()) as TResult;
  }
}

async function demo(api: ApiClient) {
  const page1 = await api.get<Paged<Product>>('/api/products?page=1');
  const cheapest = page1.items.toSorted((a, b) => a.price - b.price)[0];
  const created = await api.post<{ name: string; price: number }, Product>('/api/products', { name: 'Pen', price: 10 });
  return [cheapest?.name, created.id];
}
```

> [!WARNING] `as T` on `res.json()` isn't validation: if the API changes, the types lie silently. For critical contracts, validate the body with a schema (Zod, Ajv) that returns a typed value. Guide 06 shows this.

## Generic classes

```ts
class TestDataPool<T> {
  private items: T[] = [];
  private used = new Set<number>();

  add(...items: T[]): this {
    this.items.push(...items);
    return this;                                  // fluent API: returns the instance
  }

  take(): T {
    const index = this.items.findIndex((_, i) => !this.used.has(i));
    if (index === -1) throw new Error('Test data pool exhausted');
    this.used.add(index);
    return this.items[index]!;
  }
}

const accounts = new TestDataPool<{ user: string; pass: string }>()
  .add({ user: 'qa1', pass: 'p1' }, { user: 'qa2', pass: 'p2' });
const account = accounts.take();                  // { user: string; pass: string }
```

# Classes in TypeScript

## Access modifiers, readonly and parameter properties

```ts
import { type Page, type Locator } from '@playwright/test';

export abstract class BasePage {
  protected abstract readonly path: string;            // every page must define its path

  constructor(protected readonly page: Page) {}        // parameter property

  async goto(): Promise<void> {
    await this.page.goto(this.path);
  }
}

export class LoginPage extends BasePage {
  protected readonly path = '/login';
  readonly email: Locator;
  private readonly submit: Locator;

  constructor(page: Page) {
    super(page);
    this.email = page.getByLabel('Email');
    this.submit = page.getByRole('button', { name: 'Sign in' });
  }

  async login(email: string, password: string): Promise<void> {
    await this.email.fill(email);
    await this.page.getByLabel('Password').fill(password);
    await this.submit.click();
  }
}

function useIt(page: Page) {
  const lp = new LoginPage(page);
  lp.submit.click();     // error TS2341: Property 'submit' is private and only accessible within class 'LoginPage'.
  lp.email = page.getByLabel('Mail');  // error TS2540: Cannot assign to 'email' because it is a read-only property.
  new BasePage(page);    // error TS2511: Cannot create an instance of an abstract class.
}
```

| Modifier | Accessible from | Typical use in page objects |
|---|---|---|
| `public` (default) | Anywhere | Actions and locators that tests use |
| `protected` | The class and its subclasses | `page` in a base page; shared helpers |
| `private` | Only the class itself | Internal locators and helpers |
| `#field` | Only the class, **enforced at runtime** | Real privacy (JavaScript feature) |
| `readonly` | Can be assigned only in the declaration or constructor | Locators, `page` |
| `abstract` | Must be implemented by subclasses; the class can't be instantiated | `BasePage` with an abstract `path` |
| `static` | On the class, not instances | Factories, shared constants |

> [!NOTE] TypeScript's `private` is a **compile-time** check only. At runtime it's a normal property, and `(obj as any).submit` still works. JavaScript's `#private` is enforced at runtime.

## implements: classes that follow a contract

```ts
interface Searchable {
  search(term: string): Promise<void>;
  resultCount(): Promise<number>;
}

class ProductsPage implements Searchable {
  async search(term: string) { console.log('searching', term); }
  async resultCount() { return 3; }
}

class BrokenPage implements Searchable {     // error TS2420: Class 'BrokenPage' incorrectly implements interface 'Searchable'.
  async search(term: string) { console.log(term); }
}
```

## Abstract class vs interface

| | `abstract class` | `interface` |
|---|---|---|
| Contains implementation | Yes (shared methods, fields, constructor) | No (shape only) |
| Exists at runtime | Yes | No (erased) |
| A class can use | Only one (`extends`) | Many (`implements A, B`) |
| Use when | You share real code: a `BasePage` with `goto`, `waitForReady` | You define a contract: `Searchable`, `Paginated` |

## Getters, setters and static factories

```ts
import { type Page } from '@playwright/test';

class DashboardPage {
  private constructor(private readonly page: Page) {}

  static async open(page: Page): Promise<DashboardPage> {   // async factory: constructors can't be async
    await page.goto('/dashboard');
    return new DashboardPage(page);
  }

  get heading() {                                            // getter: used like a property
    return this.page.getByRole('heading', { level: 1 });
  }
}

async function demo(page: Page) {
  const dash = await DashboardPage.open(page);
  await dash.heading.click();
}
```

## Question bank: functions, generics and classes

### Beginner

#### Q1. How do you type an async function that returns a number?
`async function f(): Promise<number> { ... }`. An `async` function always returns a `Promise` of the returned value's type.

#### Q2. What is a generic, in one sentence?
A type parameter (`<T>`) that lets one function, class or type work with many types while preserving the specific type for each use.

#### Q3. Difference between `private` and `protected`?
`private` members are accessible only inside the declaring class. `protected` members are also accessible in subclasses. Neither is accessible from outside.

### Intermediate

#### Q4. What is a parameter property?
A constructor parameter with a modifier (`constructor(private readonly page: Page)`). It declares the property and assigns it in one step. It's common in page objects.

#### Q5. What does `K extends keyof T` mean?
`K` must be one of the property names of `T`. Combined with `T[K]` (indexed access), it lets functions such as `pluck(users, 'name')` return exactly the right property type.

#### Q6. Abstract class or interface for a base page?
An abstract class when it holds shared implementation (navigation, waits, common components). An interface when you only need a contract. You can combine them: `class LoginPage extends BasePage implements Searchable`.

#### Q7. Why can't a constructor be async, and what's the alternative?
Constructors must return the instance synchronously. Use a static async factory (`static async open(page)`) or a separate `init()` / `goto()` method.

### Advanced

#### Q8. How do you type a generic API helper so that tests get typed responses?
A method like `get<T>(url): Promise<T>` that casts or, better, validates the JSON. Callers write `api.get<Paged<Product>>('/api/products')`. Validation with a schema gives a runtime guarantee instead of a cast.

#### Q9. What does returning `this` from a method enable?
Fluent chaining (`builder.withName('x').withRole('admin').build()`), and correct typing in subclasses: the return type is the subclass, not the base class.

### Scenario

#### Q10. Your page objects have grown to 800 lines with many `any` types. How do you refactor them?
- Split them into component objects (header, table, filters).
- Enable `strict` and `noImplicitAny`, and fix the types per file.
- Add interfaces for test data.
- Give helpers explicit return types.
- Make locators `readonly`.
- Replace `any` with real types or `unknown` + narrowing.
- Lock the gains in with lint rules (`no-explicit-any`) in CI.

### Tricky

#### Q11. Is TypeScript's `private` really private?
Only at compile time. The emitted JavaScript property is public, so `obj['secret']` and `as any` can access it. Use `#secret` for runtime privacy.

#### Q12. Can a generic type be inferred without writing `<T>` at the call site?
Yes, usually. `first([1, 2])` infers `T = number`. You must write it explicitly when there are no arguments to infer from, e.g. `api.get<User>('/me')`.

> [!FOLLOWUP] "What's the difference between `function f<T>(x: T)` and `function f(x: unknown)`?" (generics keep the relationship between input and output types) - "What are generic constraints for?" (to call members on T safely) - "When are overloads better than unions?" (when the return type depends on the argument type).
