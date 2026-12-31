# Framework Architecture

A **test automation framework** is the set of rules, structure, shared code and tooling that makes writing, running and
maintaining tests cheap. A test runner (Playwright Test) is not a framework by itself; it is the engine. The framework is
what *your team* builds around it: page objects, data handling, configuration, reporting and conventions.

> [!NOTE]
> Guide 02 builds a complete Playwright + TypeScript framework (folders, BasePage, fixtures, config, CI). This chapter
> explains the **architecture ideas** behind it so you can describe and defend any framework in an interview.

## Why Architecture Matters

Without architecture, a suite grows like this: the first 20 tests are fast to write, the next 200 copy-paste locators
and login steps, and by test 500 a single UI change breaks 80 files. Architecture is about **controlling the cost of
change**.

| Goal | What good architecture gives | Symptom when missing |
|---|---|---|
| Maintainability | A UI change is fixed in one place | Same locator in 40 files |
| Readability | Tests read like business scenarios | Tests full of CSS selectors and waits |
| Reusability | Flows and helpers shared across tests | Every test logs in through the UI by hand |
| Scalability | 50 or 5,000 tests run the same way | Suite collapses when run in parallel |
| Configurability | Same tests on dev, QA, staging | Hard-coded URLs and passwords |
| Debuggability | Clear reports, traces, logs | "It failed somewhere, re-run it" |

## The Layered Model

Most professional frameworks split code into **layers**. Each layer only talks to the layer below it. This is the same
idea as layered architecture in application code: changes are contained.

```mermaid
flowchart TB
  T["Tests layer: specs, assertions, tags"] --> B["Business flow layer: checkout, onboarding"]
  B --> P["Page and component layer: page objects, components"]
  P --> C["Core layer: fixtures, base classes, browser handling"]
  C --> U["Utilities layer: waits, dates, random data, file helpers"]
  T --> D["Test data layer: builders, factories, JSON, API seeding"]
  C --> G["Config layer: env, baseURL, credentials, timeouts"]
  T --> R["Reporting layer: HTML, JUnit, traces, custom reporters"]
```

| Layer | Responsibility | Typical content (Playwright + TS) | Must NOT contain |
|---|---|---|---|
| Tests | Describe *what* is verified | `*.spec.ts`, `test.describe`, tags, assertions | Raw selectors, sleeps, env URLs |
| Business flows | Multi-page journeys reused by many tests | `CheckoutFlow.placeOrder(user, cart)` | Assertions about unrelated pages |
| Page / component | *How* to interact with one screen or widget | `LoginPage`, `HeaderComponent`, locators | Test data decisions, test logic |
| Core | Plumbing shared by all | Custom fixtures, `BasePage`, API client, auth setup | Business rules |
| Utilities | Pure helpers | Date formatting, random strings, CSV parsing | Knowledge of pages |
| Test data | Producing input data | Builders, factories, JSON/CSV files, API seeding | UI interaction |
| Config | Environment-specific values | `playwright.config.ts`, `.env`, env profiles | Test steps |
| Reporting | Output and evidence | Reporters, screenshots, traces, logs | Assertions |

### Where Does an Assertion Belong?

A frequent debate. A practical rule:

- **Tests** own the assertions that express the *purpose* of the test ("order total is 59.97").
- **Page objects** may expose *state* (`cartTotal` locator, `getTotal()`) and may contain small *readiness* checks
  ("page is loaded") but should not decide whether the business result is right.

```ts
import { test, expect, type Page, type Locator } from '@playwright/test';

class CartPage {
  readonly total: Locator;
  constructor(private readonly page: Page) {
    this.total = page.getByTestId('cart-total');
  }
  async removeItem(name: string): Promise<void> {
    await this.page.getByRole('listitem').filter({ hasText: name })
      .getByRole('button', { name: 'Remove' }).click();
  }
}

test('removing an item updates the total', async ({ page }) => {
  const cart = new CartPage(page);
  await cart.removeItem('USB cable');
  await expect(cart.total).toHaveText('$49.99'); // business assertion stays in the test
});
```

### Request Flow Through the Layers

```mermaid
sequenceDiagram
  participant Spec as checkout.spec.ts
  participant Flow as CheckoutFlow
  participant Page as PaymentPage
  participant Core as Fixtures and ApiClient
  participant App as Application
  Spec->>Core: request fixtures (user, page)
  Core->>App: create user via API
  Spec->>Flow: placeOrder(user, cart)
  Flow->>Page: payWithCard(card)
  Page->>App: fill, click (auto-waiting)
  Spec->>App: expect order confirmation
```

## A Typical Folder Structure

```text
tests/
  e2e/checkout.spec.ts          <- tests layer
  api/orders.api.spec.ts
src/
  flows/CheckoutFlow.ts         <- business flow layer
  pages/LoginPage.ts            <- page layer
  components/HeaderComponent.ts <- component layer
  fixtures/test.ts              <- core: custom fixtures (DI container)
  api/ApiClient.ts              <- core: API access
  data/builders/UserBuilder.ts  <- test data layer
  data/files/coupons.json
  utils/dates.ts                <- utilities
config/
  env.ts                        <- config layer (reads process.env)
playwright.config.ts            <- runner config, projects, reporters
```

> [!TIP]
> In an interview, draw the layers first, then name one real file per layer from your project. "Tests call flows,
> flows call page objects, page objects use locators; fixtures inject everything; data comes from builders; config
> comes from env files." That sentence alone shows structure.

## Design Principles Behind the Layers

| Principle | In framework terms |
|---|---|
| Separation of concerns | Locators in pages, data in data layer, config in config |
| Single source of truth | One place for each locator, URL, credential |
| Dependency direction | Upper layers depend on lower ones, never the reverse |
| Test independence | Each test creates its own state; any order, any worker |
| Fail fast, fail clearly | Good error messages, traces, screenshots |
| Convention over configuration | Naming rules (`*.spec.ts`, `XxxPage`) so people find things |

## Framework Types Overview

Interviewers love "what type of framework do you use?" The honest modern answer is almost always **hybrid**: a
modular, page-object-based framework with data-driven tests, sometimes with a BDD layer. But you must be able to explain
each type.

```mermaid
flowchart TB
  L["Linear (record and play)"] --> M["Modular"]
  M --> LA["Library architecture"]
  LA --> DD["Data-driven"]
  LA --> KD["Keyword-driven"]
  DD --> H["Hybrid"]
  KD --> H
  H --> BDD["BDD layer on top (optional)"]
```

## Linear Framework

**What:** test steps written (or recorded) one after another in a single script, with no reuse. Codegen output is
linear.

**When:** proof of concept, a one-off check, learning the tool, generating a first draft with `npx playwright codegen`.

```ts
import { test, expect } from '@playwright/test';

// Linear: everything inline, nothing reusable.
test('login and see dashboard', async ({ page }) => {
  await page.goto('https://bank.example.com/login');
  await page.getByLabel('Username').fill('alice');
  await page.getByLabel('Password').fill('S3cret!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Accounts overview' })).toBeVisible();
});
```

| Pros | Cons |
|---|---|
| Fastest to start; no design needed | Duplication everywhere |
| Easy for beginners to read | A UI change breaks many scripts |
| Good output from codegen | Data and credentials hard-coded |

## Modular Framework

**What:** the application is split into **modules** (login, search, cart), and each module gets reusable functions or
classes. Tests compose modules.

**Why:** a change to the login screen is fixed in the login module only.

```ts
import { test, expect, type Page } from '@playwright/test';

// Modules: small reusable functions per application area.
async function login(page: Page, user: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Username').fill(user);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function openTransfers(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Transfers' }).click();
}

test('user can open transfers', async ({ page }) => {
  await login(page, 'alice', 'S3cret!');
  await openTransfers(page);
  await expect(page.getByRole('heading', { name: 'New transfer' })).toBeVisible();
});
```

## Library Architecture Framework

**What:** a step beyond modular. Common functions are grouped into **libraries** (shared packages or folders)
with a clear API: `pages/`, `api/`, `utils/`, often published as an internal npm package used by several test repos.

**When:** several teams or several products share login, navigation, API clients and test data tools.

| Modular | Library architecture |
|---|---|
| Functions per app module, inside one project | Shared, versioned libraries used by many tests/projects |
| Reuse inside a suite | Reuse across suites, teams, repos |
| Often plain functions | Usually classes and typed interfaces with documentation |

> [!NOTE]
> Page Object Model is the most common way to implement modular / library architecture for UI tests. "Modular" is the
> idea; POM is the implementation pattern.

## Question Bank: Framework Architecture

### Beginner

### Q1. What is a test automation framework?

A framework is the structure, rules, shared code and tools that make tests easy to write, run, maintain and report.
Playwright Test is the runner; my framework adds page objects, fixtures, data handling, environment config, utilities
and reporting on top, plus conventions everybody follows.

### Q2. Name the layers of a typical automation framework.

Tests, business flows, page/component objects, core (fixtures, base classes, API client), utilities, test data,
configuration and reporting. Upper layers depend on lower ones: tests call flows and page objects, never the other way.

### Q3. What is a linear framework and when is it acceptable?

A script with steps written one after another, without reuse, like codegen output. It is acceptable for a proof of
concept, a quick experiment or learning, not for a long-lived regression suite.

### Q4. What is the difference between modular and linear frameworks?

Linear repeats steps in every script. Modular extracts repeated parts (login, search, checkout) into reusable functions
or classes, so a UI change is fixed once.

### Intermediate

### Q5. Why should tests not contain raw selectors?

Selectors are implementation details that change often. If they live in tests, one UI change breaks many files and
the tests become hard to read. Keeping them in page objects gives a single source of truth and keeps tests focused on
business behaviour.

### Q6. Should assertions live in page objects?

Mostly no. Business assertions belong in tests because they express the test's purpose. Page objects expose locators
or state and may contain small readiness checks. Putting all assertions in pages hides what a test verifies and makes
page methods less reusable (a method that asserts success cannot be used in a negative test).

### Q7. What is a business flow layer and why add it?

A layer above page objects for journeys that span several pages, such as `CheckoutFlow.placeOrder()` (cart, address,
payment, confirmation). It removes repeated multi-page sequences from tests and gives one place to change the journey
when a step is added.

### Q8. What does library architecture add compared to modular?

Shared, versioned libraries with a stable API that several suites or teams use, for example an internal
`@company/test-kit` package with login, API client and data builders. It adds reuse across repositories, but also
needs versioning and ownership.

### Advanced

### Q9. How do you keep layers from leaking into each other?

Code reviews with clear rules (no `page.locator` in specs, no `expect` of business data in page objects), lint rules
such as restricted imports, and folder-level path aliases so flows import pages but pages never import flows or tests.
TypeScript interfaces at layer boundaries make dependencies explicit.

### Q10. How do you design a framework that supports both UI and API tests?

Share the core: one config, one API client, one set of data builders and fixtures. UI tests use page objects plus the
API client for setup; API tests use the API client directly. Playwright supports this well because the `request`
fixture and `page` live in the same runner, reports and CI job.

### Scenario-Based

### Q11. You join a team whose 400 tests are all linear scripts. What do you do first?

Do not rewrite everything. First add a page object for the most-changed screens (usually login and navigation) and
a fixture for authentication via storageState; migrate tests that break most often. Introduce coding rules and review
new tests against them. Measure progress by "files touched per UI change" going down.

### Q12. Two product teams duplicate the same login and API helpers in separate repos. What would you propose?

Extract a shared library (internal npm package) with login, auth fixtures, API client and data builders. Version it
semantically, document it, and give it an owner. Each team keeps its own page objects for its product.

### Tricky

### Q13. "Our framework is POM-based." Is POM a framework type?

Not exactly. POM is a design pattern used to implement the page layer. The framework type is usually hybrid:
modular architecture with POM, plus data-driven tests and maybe a BDD layer. Saying it this way shows you know the
difference between a pattern and a framework.

### Q14. Is codegen output a framework?

No. Codegen produces linear scripts. It is useful for discovering locators and drafting steps, which you then move
into page objects and clean tests.

### Frequently Asked

### Q15. Explain your framework architecture in two minutes.

Structure your answer by layers: "Playwright Test with TypeScript. Tests in `tests/`, tagged smoke and regression.
Page objects and components in `src/pages`, multi-page journeys in `src/flows`. Custom fixtures inject page objects,
an API client and authenticated state. Test data from builders and API seeding, environment config from `.env` files
per environment. Reports: HTML and JUnit, traces on first retry. Runs in parallel in CI with sharding." Then offer one
design decision you made and why.

### Follow-ups

> [!FOLLOWUP]
> - "Why did you choose that folder structure?" - relate it to layers and ownership.
> - "What would you change in your framework today?" - always have one honest improvement ready.
> - "How do new team members learn it?" - README, examples, conventions, code review.
