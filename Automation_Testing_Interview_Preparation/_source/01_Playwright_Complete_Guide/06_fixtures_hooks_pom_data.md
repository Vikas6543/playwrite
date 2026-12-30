# Fixtures

## What a fixture is

A **fixture** is a piece of setup (and teardown) that a test asks for by name. Playwright creates it only if the test uses it, passes it in, and cleans it up afterwards, even if the test fails.

```ts
test('add to cart', async ({ page, context, request, browserName, baseURL }) => {
  // page, context, request... are built-in fixtures
});
```

| Built-in fixture | Scope | What you get |
|---|---|---|
| `page` | test | A fresh page in a fresh context |
| `context` | test | A fresh, isolated `BrowserContext` (cookies, storage) |
| `browser` | worker | The shared browser instance |
| `browserName` | worker | `'chromium'`, `'firefox'` or `'webkit'` |
| `request` | test | An `APIRequestContext` that uses `baseURL` and `extraHTTPHeaders` |
| Options: `baseURL`, `storageState`, `viewport`, `locale`, ... | | Values from `use` in the config, also readable as fixtures |

## Fixtures vs hooks

| | Fixtures | `beforeEach`/`afterEach` hooks |
|---|---|---|
| Created | Only when a test requests them | For every test in the scope |
| Reuse | Across files (import your `test`) | Only within the file or `describe` |
| Setup + teardown | In one place, around `use()` | Split across two hooks |
| Composition | Fixtures can depend on fixtures | Hooks share state through outer `let` variables |
| Type safety | Fully typed | `let page: LoginPage` variables that may be undefined |

> [!INTERVIEW] "I keep hooks for small file-specific setup and move anything reusable — logged-in pages, page objects, test data that must be cleaned up — into fixtures. Fixtures are lazy, typed, composable, and teardown always runs."

## Writing custom fixtures

```ts
// fixtures.ts
import { test as base, expect } from '@playwright/test';
import { LoginPage } from './pages/login-page';
import { CartPage } from './pages/cart-page';

type TestFixtures = {
  loginPage: LoginPage;
  cartPage: CartPage;
  testUser: { id: number; email: string; password: string };
};

export const test = base.extend<TestFixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },

  // setup -> use -> teardown: create a user through the API, delete it afterwards
  testUser: async ({ request }, use) => {
    const email = `user_${Date.now()}@test.com`;
    const res = await request.post('/api/users', { data: { email, password: 'Secret#123' } });
    expect(res.ok()).toBeTruthy();
    const user = await res.json();

    await use({ id: user.id, email, password: 'Secret#123' });   // the test runs here

    await request.delete(`/api/users/${user.id}`);                 // teardown, always runs
  },
});

export { expect };
```

```ts
// cart.spec.ts
import { test, expect } from './fixtures';

test('new user sees an empty cart', async ({ loginPage, cartPage, testUser }) => {
  await loginPage.goto();
  await loginPage.login(testUser.email, testUser.password);
  await cartPage.goto();
  await expect(cartPage.emptyMessage).toBeVisible();
});
```

## Worker-scoped, automatic and option fixtures

```ts
type WorkerFixtures = { dbConnection: DbClient };
type Options = { defaultCurrency: string };

export const test = base.extend<Options & { failOnConsoleError: void }, WorkerFixtures>({
  // option fixture: default value, overridable in config or with test.use()
  defaultCurrency: ['USD', { option: true }],

  // worker scope: created once per worker process and shared by its tests
  dbConnection: [async ({}, use) => {
    const db = await DbClient.connect(process.env.DB_URL!);
    await use(db);
    await db.close();
  }, { scope: 'worker' }],

  // auto fixture: runs for every test even if not requested
  failOnConsoleError: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await use();
    expect(errors, 'browser console errors').toEqual([]);
  }, { auto: true }],
});
```

```ts
// playwright.config.ts (projects can set option fixtures)
projects: [
  { name: 'us', use: { defaultCurrency: 'USD' } },
  { name: 'india', use: { defaultCurrency: 'INR', locale: 'en-IN' } },
],

// in a spec file
test.use({ defaultCurrency: 'EUR' });
```

| Fixture option | Effect |
|---|---|
| `{ scope: 'worker' }` | One instance per worker, for expensive shared resources (DB connection, auth token, server) |
| `{ auto: true }` | Runs for every test automatically (logging, console checks, global mocks) |
| `{ option: true }` | Configurable value, settable via `use` in the config or `test.use()` |
| `{ timeout: ms }` | Separate timeout for a slow fixture |
| `{ box: true }` | Hides the fixture's steps from the report to reduce noise |
| `{ title: '...' }` | A custom name shown in reports |

> [!NOTE] Combine fixtures from separate modules with `mergeTests(apiTest, uiTest)`, and custom matchers with `mergeExpects`. Guide 02 builds a complete fixture layer for an enterprise framework.

## Fixture execution order

```mermaid
flowchart TB
  A["Worker fixtures setup"] --> B["beforeAll hooks"]
  B --> C["Test fixtures setup"]
  C --> D["beforeEach hooks"]
  D --> E["Test body"]
  E --> F["afterEach hooks"]
  F --> G["Test fixtures teardown"]
  G --> H["afterAll hooks"]
  H --> I["Worker fixtures teardown"]
```

Fixtures are set up in dependency order and torn down in reverse order. If a fixture's setup fails, the test doesn't run but the teardown of fixtures that were already set up still runs.

# Hooks, Annotations and Tags

## Hooks

```ts
test.describe('Orders', () => {
  test.beforeAll(async ({ browser }) => { /* once per worker; only worker fixtures (browser) — page/request aren't available here */ });
  test.beforeEach(async ({ page }) => { await page.goto('/orders'); });
  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach('url-at-failure', { body: page.url(), contentType: 'text/plain' });
    }
  });
  test.afterAll(async () => { /* cleanup */ });

  test('lists orders', async ({ page }) => { /* ... */ });
});
```

> [!WARNING] `beforeAll` runs **once per worker**, not once per run. With 4 workers, or after a test failure (which restarts the worker), it runs again. Never put "create the one shared admin user" logic there unless it's idempotent. Use a **setup project** (chapter 15) or `globalSetup` for run-once work.

## Skipping, failing, fixme and only

| Annotation | Effect |
|---|---|
| `test.skip(title, fn)` / `test.skip(condition, reason)` | Don't run (conditionally, e.g. `test.skip(browserName === 'webkit', 'Not supported')`) |
| `test.fixme()` | Don't run; marks a known-broken test to fix later |
| `test.fail()` | Run it, and **expect it to fail**. It reports an error if it passes (a known bug guard) |
| `test.slow()` | Triple the timeout |
| `test.only()` | Run only this test (blocked in CI by `forbidOnly`) |
| `test.describe.skip / .fixme / .only` | Same, for a whole group |

## Tags and custom annotations

```ts
test('checkout with saved card', {
  tag: ['@smoke', '@payments'],
  annotation: { type: 'issue', description: 'https://jira.example.com/PAY-123' },
}, async ({ page }) => { /* ... */ });

test.describe('Admin reports', { tag: '@regression' }, () => { /* ... */ });
```

```bash
npx playwright test --grep @smoke
npx playwright test --grep "@smoke|@payments"        # either tag
npx playwright test --grep-invert @slow              # exclude
npx playwright test --grep "(?=.*@smoke)(?=.*@payments)"  # both tags (regex lookaheads)
```

> [!OUTDATED] Older suites put tags in the title: `test('login @smoke', ...)`. That still works with `--grep`, but the `tag` option (Playwright 1.42+) keeps titles clean and shows tags as badges in the HTML report.

## Serial vs parallel inside a file

```ts
test.describe.configure({ mode: 'parallel' });   // tests in this file run in parallel
test.describe.configure({ mode: 'serial' });     // run in order; if one fails, the rest are skipped
test.describe.configure({ retries: 2, timeout: 60_000 });
```

> [!WARNING] `serial` mode creates dependencies between tests. It's sometimes justified for a long user journey, but independent tests are easier to debug, retry and parallelise. Prefer one longer test with `test.step` over five dependent serial tests.

## testInfo: information about the running test

```ts
test('upload invoice', async ({ page }, testInfo) => {
  console.log(testInfo.title, testInfo.project.name, testInfo.retry, testInfo.workerIndex);
  const file = testInfo.outputPath('invoice.pdf');          // unique per test and retry
  await testInfo.attach('request-body', { body: JSON.stringify({ id: 1 }), contentType: 'application/json' });
  if (testInfo.retry > 0) { /* e.g. clear server-side state before retrying */ }
});
```

`test.info()` returns the same object from anywhere, such as inside page-object helpers.

# Page Object Model and Data-driven Tests

## POM in Playwright: the essentials

A page object wraps **locators** and **user-level actions** for one page or component. Tests then read like the test case.

```ts
// pages/cart-page.ts
import { type Page, type Locator, expect } from '@playwright/test';

export class CartPage {
  readonly items: Locator;
  readonly total: Locator;
  readonly emptyMessage: Locator;

  constructor(private readonly page: Page) {
    this.items = page.getByTestId('cart-item');
    this.total = page.getByTestId('cart-total');
    this.emptyMessage = page.getByText('Your cart is empty');
  }

  async goto() {
    await this.page.goto('/cart');
  }

  item(name: string): Locator {
    return this.items.filter({ hasText: name });
  }

  async removeItem(name: string) {
    await this.item(name).getByRole('button', { name: 'Remove' }).click();
  }

  async setQuantity(name: string, qty: number) {
    await this.item(name).getByLabel('Quantity').fill(String(qty));
  }

  async expectTotal(amount: string) {
    await expect(this.total).toHaveText(amount);
  }
}
```

| Do | Don't |
|---|---|
| Expose locators as `readonly` properties or methods that return locators | Return `ElementHandle`s or raw strings for tests to wrap again |
| Name methods after user intent: `login`, `removeItem` | Name methods after mechanics: `clickButton3` |
| Keep most assertions in tests; allow small `expect...` helpers for repeated checks | Hide all assertions inside page objects, so tests read like they assert nothing |
| Create page objects in fixtures | `new LoginPage(page)` duplicated at the top of every test |
| Use components (header, table, modal) for shared parts | Copy the same header locators into 30 pages |

> [!NOTE] Advanced framework structure — base pages, component objects, API clients, environment handling, test-data builders — is covered in **Guide 02**. Design patterns (Factory, Builder, Singleton, Screenplay) are in **Guide 09**.

## Data-driven (parameterised) tests

Playwright has no special `@DataProvider`. You generate tests with a normal loop, and each iteration becomes its own test with its own report entry.

```ts
const loginCases = [
  { name: 'wrong password', user: 'asha@test.com', pass: 'bad', error: 'Invalid credentials' },
  { name: 'empty email', user: '', pass: 'Secret#123', error: 'Email is required' },
  { name: 'locked account', user: 'locked@test.com', pass: 'Secret#123', error: 'Account locked' },
];

for (const tc of loginCases) {
  test(`login fails: ${tc.name}`, async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.login(tc.user, tc.pass);
    await loginPage.expectError(tc.error);
  });
}
```

> [!WARNING] Test titles must be **unique** in a file. Include the case name in the title, or you'll get a "duplicate test title" error.

### Reading data from JSON or CSV

```ts
import fs from 'node:fs';
import path from 'node:path';
import users from '../data/users.json';            // needs "resolveJsonModule" in tsconfig

// CSV without extra libraries (simple files: no quoted commas)
const csv = fs.readFileSync(path.join(__dirname, '../data/products.csv'), 'utf-8').trim();
const [header, ...lines] = csv.split(/\r?\n/);
const keys = header.split(',');
const products = lines.map((line) =>
  Object.fromEntries(line.split(',').map((v, i) => [keys[i], v.trim()])));

for (const p of products) {
  test(`search finds ${p.name}`, async ({ page }) => {
    await page.goto(`/search?q=${encodeURIComponent(p.name)}`);
    await expect(page.getByTestId('result').first()).toContainText(p.name);
  });
}
```

For real CSVs with quotes and commas, use a parser such as `csv-parse`. Large Excel sheets are better converted to JSON once than read in every run.

### Other ways to parameterise

| Technique | Use for |
|---|---|
| `for` loop over an array | Different input data, same flow |
| `projects` with different `use` options | Same tests across browsers, devices, locales, environments |
| Option fixtures + `test.use()` | A file or `describe` that needs a different value |
| Environment variables (`process.env.ENV`) | Choosing the environment/base URL at run time |
| Faker/random data | Unique data per run (e.g. emails); log the seed for reproducibility |

## Question bank: fixtures, hooks, POM and data

### Beginner

### Q1. What is a fixture in Playwright?
A named, reusable piece of setup and teardown that tests request by destructuring (`async ({ page }) => ...`). It's created lazily and cleaned up automatically.

### Q2. How do you tag a test as smoke and run only smoke tests?
`test('title', { tag: '@smoke' }, async ...)`, then run `npx playwright test --grep @smoke`.

### Q3. How do you run the same test with 5 sets of data?
Loop over an array of data objects and call `test()` inside the loop with a unique title per item.

### Intermediate

### Q4. Difference between test-scoped and worker-scoped fixtures?
Test-scoped fixtures are created for each test. Worker-scoped fixtures are created once per worker process and shared by all the tests that worker runs — use them for expensive resources such as DB connections. Worker fixtures can't depend on test fixtures.

### Q5. `test.skip` vs `test.fixme` vs `test.fail`?
`skip`: don't run (often conditional). `fixme`: don't run, marked as needing a fix. `fail`: run it and expect a failure — the test is reported as failing if it unexpectedly passes, which is useful to guard a known bug.

### Q6. Where should assertions live: in page objects or in tests?
Mostly in tests, so a test shows what it verifies. Small reusable assertion helpers in page objects (`expectTotal`) are fine for repeated checks. The rule to follow is readability: the test should still read like the test case.

### Q7. Why might `beforeAll` run more than once?
It runs once per worker. Multiple workers, or a worker restart after a failure, run it again. For true once-per-run setup, use a setup project or `globalSetup`.

### Advanced

### Q8. How do you guarantee cleanup of test data created during a test, even when the test fails?
Create the data in a fixture and delete it after `await use(...)`. Teardown code runs whether the test passed or failed. Track created IDs in the fixture to clean up items created inside the test too.

### Q9. What is an auto fixture? Give a practical example.
A fixture with `{ auto: true }` runs for every test without being requested. Examples: failing tests when the browser console logs errors, attaching extra logs on failure, mocking a third-party analytics endpoint for all tests.

### Q10. How do two teams share fixtures without one huge fixture file?
Each team exports its own `test.extend(...)`. A combined test is created with `mergeTests(teamATest, teamBTest)`, and custom matchers with `mergeExpects`.

### Scenario

### Q11. Your login test data must differ per environment (QA, staging). How do you structure it?
Keep the data in per-environment JSON files (`data/qa/users.json`, `data/staging/users.json`). Choose with `process.env.TEST_ENV` (loaded from `.env` locally and injected by CI), or with an option fixture set per project. Secrets come from environment variables, never from committed files.

### Q12. A data-driven suite has 200 cases and takes 40 minutes. How do you speed it up?
- Make the file `fullyParallel`, or use `describe.configure({ mode: 'parallel' })`.
- Push validation-only cases down to API tests.
- Use equivalence partitioning to reduce redundant cases.
- Reuse login state.
- Shard across CI machines.

### Tricky

### Q13. If a test requests the `page` fixture, does it also get a new `context`?
Yes. `page` depends on `context`, so every test gets its own context and page, isolated from other tests.

### Q14. Can a fixture skip a test?
Yes. Call `test.skip(condition, reason)` inside the fixture before `use()`, e.g. skip tests that need a feature flag that's off in this environment.

> [!FOLLOWUP] "What's the difference between `globalSetup` and a setup project?" (a setup project is a normal test with traces, reports and fixtures; `globalSetup` is a plain function — chapter 15) - "How do you override `baseURL` for one file?" (`test.use({ baseURL: '...' })`) - "Can page objects hold state?" (keep them lightweight; state belongs in fixtures or test data).
