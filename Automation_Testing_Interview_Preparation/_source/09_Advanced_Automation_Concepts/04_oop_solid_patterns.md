# OOP in Test Automation

Interviewers ask "Where have you used OOP in your framework?" to check whether you understand the concepts or only the definitions. Answer each pillar with a concrete example from test code.

## The four pillars, with framework examples

| Pillar | Definition | Where it appears in a Playwright framework |
|---|---|---|
| **Encapsulation** | Hide internal details; expose a small, meaningful interface | A page object keeps locators private and exposes `login(user, pass)`; tests never touch selectors |
| **Abstraction** | Show *what* something does, not *how* | Tests call `cart.checkout()`; whether it clicks 3 buttons or calls an API is hidden |
| **Inheritance** | Reuse behaviour from a parent class | `BasePage` with `goto()` and `waitForReady()`, extended by `LoginPage`, `DashboardPage` |
| **Polymorphism** | One interface, many implementations | A `PaymentMethod` interface with `CardPayment`, `UpiPayment` and `WalletPayment`, chosen at runtime |

```ts
import { type Page, type Locator, expect } from '@playwright/test';

// Abstraction + polymorphism: one contract, several implementations
interface PaymentMethod {
  readonly name: string;
  pay(page: Page, amount: number): Promise<void>;
}

class CardPayment implements PaymentMethod {
  readonly name = 'card';
  constructor(private readonly cardNumber: string) {}
  async pay(page: Page, amount: number): Promise<void> {
    await page.getByLabel('Card number').fill(this.cardNumber);   // encapsulated detail
    await page.getByRole('button', { name: `Pay ₹${amount}` }).click();
  }
}

class UpiPayment implements PaymentMethod {
  readonly name = 'upi';
  constructor(private readonly upiId: string) {}
  async pay(page: Page, amount: number): Promise<void> {
    await page.getByLabel('UPI ID').fill(this.upiId);
    await page.getByRole('button', { name: `Pay ₹${amount}` }).click();
  }
}

// Inheritance: shared behaviour in a base class
abstract class BasePage {
  constructor(protected readonly page: Page) {}
  protected abstract readonly url: string;
  async open(): Promise<void> {
    await this.page.goto(this.url);
  }
}

class CheckoutPage extends BasePage {
  protected readonly url = '/checkout';
  private readonly confirmation: Locator;

  constructor(page: Page) {
    super(page);
    this.confirmation = page.getByRole('heading', { name: 'Order confirmed' });
  }

  async payWith(method: PaymentMethod, amount: number): Promise<void> {
    await this.page.getByRole('radio', { name: method.name, exact: false }).check();
    await method.pay(this.page, amount);                 // polymorphic call
    await expect(this.confirmation).toBeVisible();
  }
}
```

> [!INTERVIEW] A strong answer: "Our page objects encapsulate locators and expose user actions, which is encapsulation and abstraction. `BasePage` gives every page `open()` and common waits through inheritance. For payments we have a `PaymentMethod` interface with card, UPI and wallet implementations, so one checkout test runs with any of them. That's polymorphism, and adding a new payment type doesn't touch existing tests."

## Composition over inheritance

| Inheritance ("is a") | Composition ("has a") |
|---|---|
| `AdminDashboardPage extends DashboardPage extends AuthenticatedPage extends BasePage` | `DashboardPage` *has* a `Header`, a `Sidebar` and a `DataTable` |
| A change in a base class ripples into every subclass | Components change independently |
| Only one parent | Combine as many components as you need |
| Good for a thin, truly shared base | Good for UI parts that appear on many pages |

Rule of thumb: keep inheritance **shallow** (one base page), and build pages from **components**.

# SOLID Principles in Test Code

| Principle | Meaning | Test-automation example | Violation smell |
|---|---|---|---|
| **S**ingle Responsibility | One class, one reason to change | `LoginPage` handles the login UI; `ApiClient` handles HTTP; `UserFactory` builds data | A "utils" class with 60 unrelated methods |
| **O**pen/Closed | Open for extension, closed for modification | Add `WalletPayment` without editing `CheckoutPage` | A growing `if (type === 'card') ... else if ...` chain |
| **L**iskov Substitution | Subtypes must work wherever the parent is expected | Any `PaymentMethod` can be passed to `payWith()` | A subclass that throws "not supported" for a base method |
| **I**nterface Segregation | Many small interfaces beat one big one | `Searchable`, `Paginated`, `Sortable` | An `IPage` interface forcing every page to implement `search()` |
| **D**ependency Inversion | Depend on abstractions, not concrete classes | Tests depend on a `UserRepository` interface; the implementation (API or DB) is injected by a fixture | Page objects that create their own DB connection inside |

```ts
// Dependency inversion with a fixture: tests depend on the interface
import { test as base } from '@playwright/test';

interface User { id: number; email: string }

interface UserRepository {
  create(role: 'admin' | 'viewer'): Promise<User>;
  remove(id: number): Promise<void>;
}

class ApiUserRepository implements UserRepository {
  async create(role: 'admin' | 'viewer'): Promise<User> {
    return { id: Date.now(), email: `${role}_${Date.now()}@test.com` };   // a real version calls the API
  }
  async remove(id: number): Promise<void> { void id; }
}

export const test = base.extend<{ users: UserRepository }>({
  users: async ({}, use) => {
    await use(new ApiUserRepository());   // swap for a DbUserRepository without touching tests
  },
});
```

# Design Patterns in Automation Frameworks

| Pattern | Problem it solves | Automation use |
|---|---|---|
| **Page Object / Component Object** | Locators and actions scattered through tests | One class per page or component |
| **Factory** | Choosing which object to create at runtime | `PageFactory.for(role)`, browser or environment client creation |
| **Builder** | Constructing complex objects with many optional fields | Test-data builders: `new OrderBuilder().withCoupon('SAVE10').build()` |
| **Singleton** | Exactly one shared instance | Config loader, DB connection pool (use with care in parallel runs) |
| **Strategy** | Interchangeable algorithms | Payment methods, login strategies (UI vs API vs SSO) |
| **Facade** | A simple interface over a complex subsystem | `ShopFacade.placeOrder(user, items)` doing API login + cart + checkout |
| **Fluent interface** | Readable chained calls | `await cart.add('Pen').add('Book').checkout()` |
| **Decorator** | Adding behaviour without changing a class | Wrapping methods with logging or `test.step` reporting |
| **Observer** | Reacting to events | Playwright's `page.on('response')` listeners, custom reporters |
| **Screenplay** | Actor-centric tests (Actors, Tasks, Questions) | An alternative to POM for large, behaviour-focused suites |

## Factory

```ts
import { type Page } from '@playwright/test';

class AdminHome { constructor(readonly page: Page) {} readonly title = 'Admin Console'; }
class ManagerHome { constructor(readonly page: Page) {} readonly title = 'Team Overview'; }
class EmployeeHome { constructor(readonly page: Page) {} readonly title = 'My Dashboard'; }

type Role = 'admin' | 'manager' | 'employee';
type HomePage = AdminHome | ManagerHome | EmployeeHome;

export function homePageFor(role: Role, page: Page): HomePage {
  switch (role) {
    case 'admin': return new AdminHome(page);
    case 'manager': return new ManagerHome(page);
    case 'employee': return new EmployeeHome(page);
  }
}
```

## Builder

```ts
interface Order {
  items: { sku: string; qty: number }[];
  coupon?: string;
  shipping: 'standard' | 'express';
  giftWrap: boolean;
}

export class OrderBuilder {
  private order: Order = { items: [{ sku: 'PEN-001', qty: 1 }], shipping: 'standard', giftWrap: false };

  withItem(sku: string, qty = 1): this {
    this.order.items.push({ sku, qty });
    return this;
  }
  withCoupon(code: string): this { this.order.coupon = code; return this; }
  express(): this { this.order.shipping = 'express'; return this; }
  giftWrapped(): this { this.order.giftWrap = true; return this; }
  build(): Order { return structuredClone(this.order); }
}

const order = new OrderBuilder().withItem('BOOK-042', 2).withCoupon('SAVE10').express().build();
```

## Singleton, and why to be careful

```ts
interface AppConfig { baseUrl: string; apiUrl: string }

export class Config {
  private static instance: AppConfig | undefined;

  static get(): AppConfig {
    if (!Config.instance) {
      Config.instance = {
        baseUrl: process.env.BASE_URL ?? 'http://localhost:3000',
        apiUrl: process.env.API_URL ?? 'http://localhost:4000',
      };
    }
    return Config.instance;
  }
}
```

> [!WARNING] In Playwright each **worker is a separate process**, so a "singleton" is one instance **per worker**, not per run. It's fine for read-only configuration. It's dangerous for shared mutable state (a "current user" singleton) — use fixtures instead, whose lifetime Playwright manages per test or per worker.

## Facade and Strategy combined

```ts
import { type APIRequestContext, type Page } from '@playwright/test';

interface LoginStrategy { login(page: Page): Promise<void> }

class UiLogin implements LoginStrategy {
  constructor(private user: string, private pass: string) {}
  async login(page: Page) {
    await page.goto('/login');
    await page.getByLabel('Email').fill(this.user);
    await page.getByLabel('Password').fill(this.pass);
    await page.getByRole('button', { name: 'Sign in' }).click();
  }
}

class ApiTokenLogin implements LoginStrategy {
  constructor(private request: APIRequestContext, private user: string, private pass: string) {}
  async login(page: Page) {
    const res = await this.request.post('/api/login', { data: { user: this.user, pass: this.pass } });
    const { token } = (await res.json()) as { token: string };
    await page.addInitScript((t) => window.localStorage.setItem('token', t), token);
    await page.goto('/');
  }
}

export class ShopFacade {
  constructor(private page: Page, private loginStrategy: LoginStrategy) {}
  async placeOrder(sku: string) {
    await this.loginStrategy.login(this.page);
    await this.page.goto(`/products/${sku}`);
    await this.page.getByRole('button', { name: 'Add to cart' }).click();
    await this.page.goto('/checkout');
    await this.page.getByRole('button', { name: 'Place order' }).click();
  }
}
```

The checkout-UI test uses `UiLogin`, and dozens of other tests use the fast `ApiTokenLogin`. That's the Strategy pattern. `ShopFacade` hides the multi-step flow from tests that only need "an order exists". That's a Facade.

## Screenplay in one minute

```ts
// Shape of the Screenplay pattern (simplified): Actors perform Tasks and ask Questions.
import { type Page } from '@playwright/test';

interface Task { performAs(actor: Actor): Promise<void> }

class Actor {
  constructor(readonly name: string, readonly page: Page) {}
  async attemptsTo(...tasks: Task[]) { for (const t of tasks) await t.performAs(this); }
}

const Login = {
  withCredentials: (email: string, password: string): Task => ({
    async performAs(actor) {
      await actor.page.getByLabel('Email').fill(email);
      await actor.page.getByLabel('Password').fill(password);
      await actor.page.getByRole('button', { name: 'Sign in' }).click();
    },
  }),
};

async function demo(page: Page) {
  const asha = new Actor('Asha', page);
  await asha.attemptsTo(Login.withCredentials('asha@test.com', 'Secret#123'));
}
```

| | POM | Screenplay |
|---|---|---|
| Organised around | Pages | Users and their goals (Tasks) |
| Learning curve | Low | Higher |
| Best for | Most teams and suites | Very large suites, many roles, BDD-heavy teams |
| Libraries | Plain classes | Serenity/JS supports Playwright |

## Question Bank: OOP, SOLID and Patterns

### Beginner

### Q1. Where have you used encapsulation in your framework?
In page objects: locators are private or readonly and accessed only through methods like `login()` or `addToCart()`. Tests don't know the selectors, so a UI change is fixed in one place.

### Q2. What is the Page Object Model, and why use it?
A pattern where each page or component is a class holding its locators and user actions. It reduces duplication, isolates UI changes, and makes tests read like test cases.

### Q3. What is the Builder pattern used for in tests?
Building test data with many optional fields readably and with valid defaults: `new UserBuilder().admin().withCountry('IN').build()`.

### Intermediate

### Q4. Explain polymorphism with a test-automation example.
Different payment methods implementing one `PaymentMethod` interface. The checkout test calls `method.pay()` without knowing which implementation it has. The same goes for login strategies (UI, API, SSO).

### Q5. Why prefer composition over inheritance for page objects?
Deep hierarchies are fragile and force unrelated pages to share code. Components (header, table, modal) composed into pages change independently and can be reused anywhere.

### Q6. Is the Singleton pattern safe in a parallel Playwright run?
Each worker is a separate process, so you get one instance per worker. That's fine for immutable config. Shared mutable state in singletons causes cross-test leakage within a worker. Use fixtures to scope state.

### Q7. Give an example of the Open/Closed principle in your framework.
Adding a new environment or payment type by adding a new class or config entry, without editing existing switch statements or tests — e.g. a strategy registry keyed by name.

### Advanced

### Q8. How do fixtures relate to Dependency Inversion?
Tests declare what they need (a `UserRepository`, a `loginPage`) and the fixture layer decides the concrete implementation and lifecycle. Tests depend on abstractions; swapping API-based setup for DB-based setup doesn't change them.

### Q9. When would you choose Screenplay over POM?
For large, long-lived suites with many user roles and behaviour-focused (BDD) specs, where reusable Tasks map better to business language than pages. For most teams, POM with components is simpler and sufficient.

### Scenario

### Q10. Your `CommonUtils.ts` has 2,000 lines and every change breaks something. How do you refactor it?
Apply Single Responsibility: split it by domain (date helpers, data factories, API helpers, string utilities), add unit tests for the pure helpers, delete dead code, and introduce fixtures for anything with a lifecycle. Do it incrementally, keeping imports stable with re-exports.

### Q11. The checkout flow differs for 4 countries. How do you design the tests?
A Strategy per country (address form, tax and payment differences) behind one `CheckoutFlow` interface, chosen by a factory from the project or option fixture. Shared steps stay in a common base, and the same test runs per country project.

### Tricky

### Q12. Does adding more design patterns make a framework better?
No. Patterns solve specific problems. Unneeded abstraction makes tests harder to read and debug. Start simple (POM + fixtures + builders), and introduce a pattern when a real problem — duplication, change ripple — appears.

> [!FOLLOWUP]
> - "Difference between abstraction and encapsulation?" Abstraction decides **what** to expose (the concept); encapsulation **hides how** (the mechanism).
> - "Interface vs abstract class in TypeScript?" A contract only (erased at runtime) vs shared implementation (exists at runtime). See the TypeScript guide.
> - "What's an anti-pattern you've removed?" For example, page objects returning other page objects for every action (over-chaining), or assertions hidden inside every page method.
