# Browser, BrowserContext and Page

These three objects are the foundation of everything in Playwright. Interviewers ask about them in almost every Playwright round because they explain **isolation**, **speed** and **multi-user testing**.

## The object hierarchy

```mermaid
flowchart TB
  BT["BrowserType: chromium / firefox / webkit"] --> B["Browser (one OS process)"]
  B --> C1["BrowserContext A (user: admin)"]
  B --> C2["BrowserContext B (user: customer)"]
  C1 --> P1["Page 1 (tab)"]
  C1 --> P2["Page 2 (popup)"]
  C2 --> P3["Page 3 (tab)"]
  P1 --> F1["Main frame"]
  F1 --> F2["Child iframe"]
```

| Object | Real-world analogy | Created by | Shares | Cost |
|---|---|---|---|---|
| `BrowserType` | The browser "brand" | `import { chromium } from 'playwright'` | – | – |
| `Browser` | The browser application process | `chromium.launch()` | Nothing with other browsers | Expensive (hundreds of ms – seconds) |
| `BrowserContext` | An incognito window / separate user profile | `browser.newContext()` | Nothing with other contexts (cookies, storage, cache, permissions are separate) | Cheap (a few ms) |
| `Page` | A tab inside that window | `context.newPage()` | Cookies and storage with other pages in the **same** context | Cheap |
| `Frame` | The main document or an iframe | Automatic | – | – |

### Browser

A `Browser` is a launched browser process. In the test runner it is created **once per worker** and reused by all tests in that worker (the built-in `browser` fixture is worker-scoped).

### BrowserContext

A `BrowserContext` is an isolated browser session – like a fresh incognito profile. Each context has its **own cookies, localStorage, sessionStorage, IndexedDB, cache, permissions, geolocation, viewport, locale, timezone and HTTP credentials**.

Why it matters:

- **Test isolation** – each test gets a new context, so a login cookie from test A cannot leak into test B.
- **Speed** – creating a context is about a thousand times cheaper than launching a browser.
- **Multi-user scenarios** – one test can open an "admin" context and a "customer" context at the same time in the same browser (for example a chat app or an approval workflow).
- **Per-context emulation** – each context can emulate a different device, locale or geolocation.

### Page

A `Page` is a single tab (or popup window) inside a context. It has a main frame and maybe child frames. Most of your API calls (`goto`, `getByRole`, `screenshot`, `route`) start from a page.

### Isolation demonstrated

This test proves that pages in the same context share storage while different contexts do not. It runs against a fake page served by `page.route()`, so it needs no internet:

```ts
import { test, expect } from '@playwright/test';

const APP = 'https://bank.example.com/';

test('contexts are isolated, pages in one context share storage', async ({ browser }) => {
  const admin = await browser.newContext();
  const customer = await browser.newContext();
  for (const ctx of [admin, customer]) {
    await ctx.route(APP, route => route.fulfill({ contentType: 'text/html', body: '<h1>Bank</h1>' }));
  }

  const adminTab1 = await admin.newPage();
  await adminTab1.goto(APP);
  await adminTab1.evaluate(() => localStorage.setItem('role', 'admin'));

  // Second tab in the SAME context sees the value
  const adminTab2 = await admin.newPage();
  await adminTab2.goto(APP);
  expect(await adminTab2.evaluate(() => localStorage.getItem('role'))).toBe('admin');

  // A DIFFERENT context does not
  const customerTab = await customer.newPage();
  await customerTab.goto(APP);
  expect(await customerTab.evaluate(() => localStorage.getItem('role'))).toBeNull();

  await admin.close();
  await customer.close();
});
```

> [!OUTPUT] The test passes: `adminTab2` reads `"admin"`, `customerTab` reads `null`.

### Using the library without the runner

Sometimes you write a script (data seeding, PDF export, scraping). Then you manage the lifecycle yourself:

```ts
import { chromium } from 'playwright';

async function main(): Promise<void> {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-GB' });
  const page = await context.newPage();
  await page.setContent('<h1>Monthly statement</h1>');
  console.log(await page.title() === '' ? 'no title' : await page.title());
  console.log(await page.locator('h1').textContent());
  await browser.close(); // closes all contexts and pages
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
```

> [!OUTPUT] `no title` then `Monthly statement`.

> [!TIP] In `@playwright/test` you rarely call `launch()` or `newContext()` yourself – the fixtures `browser`, `context` and `page` do it, and they clean up automatically. Create extra contexts with `browser.newContext()` only for multi-user tests.

### Persistent context

`chromium.launchPersistentContext(userDataDir)` launches a browser with a **real profile directory** that survives between runs (like a normal user profile). Use it for browser extensions or when a profile is mandatory. For tests, prefer normal contexts + `storageState` (Chapter 15), because persistent profiles break isolation and cannot run in parallel on the same directory.

## Context options you will use

Every option below can be set in `browser.newContext({...})` or globally in `use: {...}` of the config:

| Option | Example | Purpose |
|---|---|---|
| `baseURL` | `'https://staging.shop.com'` | Lets you write `page.goto('/cart')` |
| `viewport` | `{ width: 1366, height: 768 }` | Window size |
| `storageState` | `'playwright/.auth/user.json'` | Start already logged in |
| `locale`, `timezoneId` | `'de-DE'`, `'Europe/Berlin'` | Internationalisation tests |
| `geolocation` + `permissions` | `{ latitude: 51.5, longitude: -0.12 }`, `['geolocation']` | Location-based features |
| `colorScheme` | `'dark'` | Dark mode |
| `httpCredentials` | `{ username, password }` | HTTP basic auth |
| `extraHTTPHeaders` | `{ 'x-test-run': 'nightly' }` | Custom headers on every request |
| `ignoreHTTPSErrors` | `true` | Self-signed certificates on test environments |
| `offline` | `true` | Offline mode |
| `userAgent`, `isMobile`, `hasTouch`, `deviceScaleFactor` | via `devices['iPhone 15']` | Mobile emulation |
| `recordVideo` | `{ dir: 'videos/' }` | Video recording (library usage) |

## Question bank: Browser, Context, Page

### Beginner

### Q1. What is a BrowserContext?
An isolated, incognito-like browser session inside a browser. It has its own cookies, storage, cache and permissions. Each Playwright test gets a fresh context, which is how tests stay independent.

### Q2. What is the difference between Browser, BrowserContext and Page?
Browser = the process; Context = an isolated user session inside it; Page = a tab inside a context. One browser can have many contexts; one context can have many pages.

### Q3. Do two pages in the same context share cookies?
Yes. Pages in the same context share cookies, localStorage and session state – exactly like two tabs of the same browser window. Pages in different contexts do not.

### Intermediate

### Q4. Why does Playwright create a new context per test instead of a new browser?
A context gives the same isolation as a new browser profile but is created in milliseconds, while launching a browser takes much longer. So you get full isolation with almost no time cost.

### Q5. How do you test a chat feature between two users in one test?
Create two contexts from the `browser` fixture, log each in as a different user, open a page in each, send a message from one and assert it in the other. Both run in the same browser process but with separate sessions.

### Q6. What happens to pages when you close a context?
All pages in that context are closed, and its cookies/storage are discarded (unless you saved them with `context.storageState({ path })` first).

### Advanced

### Q7. When would you use `launchPersistentContext`?
When you need a real user-data directory – for example testing a Chrome extension, or reusing a profile with certificates. It is not suitable for parallel tests because two processes cannot share the same profile directory.

### Q8. Which settings are per-context and which are per-browser?
Per browser (launch options): headless, channel, executable path, proxy (also per-context possible), args, slowMo. Per context: viewport, locale, timezone, geolocation, permissions, storage state, user agent, color scheme, offline, HTTP credentials, extra headers.

### Scenario-based

### Q9. An approval workflow needs a maker to submit a request and a checker to approve it. How would you structure the test?
Use two contexts (or two `storageState` files for the two roles), keep both pages open, perform the submit in the maker page, then reload/approve in the checker page, and finally assert the status in the maker page. Chapter 15 shows the code.

### Tricky

### Q10. If I store data in `sessionStorage` in tab 1, will tab 2 of the same context see it?
No. `sessionStorage` is per tab (per top-level browsing context), even within one BrowserContext. `localStorage` and cookies are shared across tabs of the same context. Also note that `storageState` saves cookies, localStorage and (optionally) IndexedDB, but **not** sessionStorage.

### Q11. Is a BrowserContext the same as a browser "profile"?
Conceptually similar (separate cookies and storage), but a normal context is ephemeral and in-memory. A persistent context is backed by an actual profile directory on disk.

# Setting Up and Running Playwright

## Installation

Prerequisite: **Node.js** (current LTS). Then in an empty folder:

```bash
npm init playwright@latest
```

The wizard asks:

1. TypeScript or JavaScript → choose **TypeScript**.
2. Name of the tests folder → `tests` (or `e2e`).
3. Add a GitHub Actions workflow? → yes if you use GitHub (Guide 08).
4. Install Playwright browsers? → yes.

To add Playwright to an existing project instead:

```bash
npm install -D @playwright/test
npx playwright install --with-deps
```

## Project layout

```text
my-shop-tests/
├── tests/
│   └── example.spec.ts          # test files: *.spec.ts or *.test.ts
├── tests-examples/
│   └── demo-todo-app.spec.ts    # sample tests from the wizard
├── playwright.config.ts         # central configuration
├── package.json
├── package-lock.json
├── playwright-report/           # HTML report (generated)
├── test-results/                # traces, screenshots, videos (generated)
└── .github/workflows/playwright.yml   # optional CI workflow
```

> [!TIP] Add `playwright-report/`, `test-results/`, `blob-report/` and `playwright/.auth/` to `.gitignore`. The auth folder contains session cookies.

A real project grows into `pages/`, `fixtures/`, `test-data/`, `utils/` folders – that full framework structure is covered in **Guide 02**.

## playwright.config.ts basics

The generated config looks like this (trimmed). Chapter 13 shows a fully annotated version.

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',                // where to look for tests
  fullyParallel: true,               // run tests inside files in parallel too
  forbidOnly: !!process.env.CI,      // fail CI if someone left test.only
  retries: process.env.CI ? 2 : 0,   // retry only in CI
  workers: process.env.CI ? 1 : undefined, // undefined = half of CPU cores
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',         // record a trace when a test is retried
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
```

| Setting | Why it exists |
|---|---|
| `defineConfig` | Gives type checking and autocompletion for the config |
| `testDir` | Folder scanned for `*.spec.ts` / `*.test.ts` |
| `fullyParallel` | Without it, files run in parallel but tests inside one file run in order |
| `forbidOnly` | Prevents an accidental `test.only` from silently skipping the whole suite in CI |
| `retries` | Re-runs failed tests; a test that passes on retry is marked **flaky** |
| `workers` | Number of parallel worker processes |
| `reporter` | Output format (list, html, junit...) |
| `use` | Options passed to fixtures (browser/context/page) for all tests |
| `projects` | Run the same tests with different settings (browsers, devices, environments) |

## Writing and structuring tests

```ts
import { test, expect } from '@playwright/test';

test.describe('Shopping cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.setContent(`
      <h1>Cart</h1>
      <p id="count">0 items</p>
      <button onclick="document.getElementById('count').textContent='1 items'">Add to cart</button>`);
  });

  test('adds an item', async ({ page }) => {
    await page.getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.locator('#count')).toHaveText('1 items');
  });

  test('starts empty', async ({ page }) => {
    await expect(page.locator('#count')).toHaveText('0 items');
  });
});
```

- `test.describe` groups tests and scopes hooks/options.
- `test.beforeEach` runs before every test in the group.
- Each `test` receives fixtures (`page`, `context`, `request`...) by destructuring.

### test.step for readable reports

```ts
import { test, expect } from '@playwright/test';

test('checkout as guest', async ({ page }) => {
  await page.setContent(`<button onclick="this.textContent='Paid'">Pay</button>`);

  await test.step('pay for the order', async () => {
    await page.getByRole('button', { name: 'Pay' }).click();
  });

  const status = await test.step('read payment status', async () => {
    return page.getByRole('button').textContent();
  });

  expect(status).toBe('Paid');
});
```

Steps appear as collapsible blocks in the HTML report and Trace Viewer. `test.step` returns the callback's value, and accepts options such as `{ box: true }` (report errors at the step call site, useful inside page-object helpers) and `{ timeout }`. `test.step.skip()` skips a step.

## Running tests – the CLI

| Command | What it does |
|---|---|
| `npx playwright test` | Run all tests in all projects |
| `npx playwright test tests/cart.spec.ts` | Run one file |
| `npx playwright test cart login` | Run files whose path matches "cart" or "login" |
| `npx playwright test tests/cart.spec.ts:42` | Run the test at line 42 |
| `npx playwright test -g "adds an item"` | Filter by title (`--grep`) |
| `npx playwright test --grep-invert @slow` | Exclude tests matching a pattern |
| `npx playwright test --project=chromium` | Run one project |
| `npx playwright test --headed` | Show the browser |
| `npx playwright test --ui` | Open UI mode |
| `npx playwright test --debug` | Run with Playwright Inspector, headed, no timeout |
| `npx playwright test --workers=4` | Set number of workers (`-j 4`) |
| `npx playwright test --retries=2` | Override retries |
| `npx playwright test --repeat-each=10` | Run each test 10 times (find flaky tests) |
| `npx playwright test --reporter=line` | Choose reporter |
| `npx playwright test --trace on` | Force trace recording |
| `npx playwright test --last-failed` | Re-run only tests that failed last time |
| `npx playwright test --only-changed` | Run tests affected by files changed vs git HEAD (or a ref) |
| `npx playwright test --shard=1/4` | Run the first quarter of the suite |
| `npx playwright test --update-snapshots` | Accept new visual baselines (`-u`) |
| `npx playwright test -x` / `--max-failures=5` | Stop after first / N failures |
| `npx playwright test --list` | List tests without running |
| `npx playwright test --fail-on-flaky-tests` | Fail the run if any test was flaky |
| `npx playwright test --forbid-only` | Fail if `test.only` is present |
| `npx playwright test --timeout=60000` | Override per-test timeout |
| `npx playwright show-report` | Open the last HTML report |
| `npx playwright show-trace trace.zip` | Open a trace file |
| `npx playwright codegen <url>` | Record a test |

> [!TIP] Add scripts to `package.json`: `"test": "playwright test"`, `"test:ui": "playwright test --ui"`, `"test:smoke": "playwright test --grep @smoke"`. Then teammates run `npm run test:smoke`.

## UI mode

`npx playwright test --ui` opens an interactive app that is the best place to **write and debug** tests:

- Tree of all tests with filters by project, status and tags.
- **Watch mode** – re-runs a test when you save the file.
- **Timeline and DOM snapshots** for every action (time travel), like Trace Viewer but live.
- **Pick locator** tool to generate a locator by clicking an element.
- Network, console, errors, attachments and source tabs.

| Tool | Best for |
|---|---|
| UI mode (`--ui`) | Day-to-day authoring, watching, exploring failures locally |
| `--debug` / Inspector | Stepping through a test line by line |
| Trace Viewer | Post-mortem analysis of CI failures |
| VS Code extension | Running/debugging from the editor with breakpoints |

## Codegen – recording tests

```bash
npx playwright codegen https://demo.playwright.dev/todomvc
npx playwright codegen --device="iPhone 15" https://shop.example.com
npx playwright codegen --save-storage=auth.json https://bank.example.com/login
npx playwright codegen --load-storage=auth.json https://bank.example.com/dashboard
npx playwright codegen --target=python -o test_login.py https://bank.example.com
```

Codegen opens a browser and the Inspector. As you click and type, it writes code using **resilient locators** (role, label, text, test id). You can also record assertions (visible, text, value) from the toolbar.

When to use codegen:

- Quickly discover a good locator for a tricky element.
- Bootstrapping a new test or reproducing a bug.
- Saving a logged-in state (`--save-storage`).

When **not** to rely on it: as a framework. Recorded code has no page objects, no reuse, no data handling, and often extra steps. Always refactor.

> [!INTERVIEW] "I use codegen and the UI-mode locator picker to find robust locators quickly, but I never commit recorded code as-is; I move the locators into page objects and add meaningful assertions."

## Question bank: setup and running

### Beginner

### Q1. How do you install Playwright?
`npm init playwright@latest` for a new project (creates config, example tests, optional CI workflow, installs browsers), or `npm i -D @playwright/test` and `npx playwright install` for an existing project.

### Q2. How do you run a single test?
By file (`npx playwright test tests/login.spec.ts`), by line (`...spec.ts:25`), by title (`-g "valid login"`), or temporarily with `test.only` (never commit it – `forbidOnly` protects CI).

### Q3. What are the default test file patterns?
Files matching `*.spec.ts`, `*.test.ts` (and js/mjs variants) inside `testDir`. You can change it with `testMatch` / `testIgnore`.

### Q4. How do you run tests in headed mode?
`npx playwright test --headed`, or `use: { headless: false }` in the config or a project.

### Intermediate

### Q5. What is UI mode and how is it different from `--debug`?
UI mode is an interactive runner with watch mode, timeline, DOM snapshots, locator picker and filtering – great for authoring and exploring. `--debug` opens the Playwright Inspector and pauses before each action so you can step through one test.

### Q6. What does `--repeat-each` help with?
It runs every selected test N times. Use it to prove a fix for a flaky test (`--repeat-each=20 --workers=4`) or to detect flakiness before merging.

### Q7. What is `--last-failed` and `--only-changed`?
`--last-failed` re-runs only tests that failed in the previous run (information stored in the output folder). `--only-changed` runs test files affected by changes compared to git (uncommitted changes, or a given ref like `--only-changed=main`) – useful as a fast pre-push check.

### Q8. Why use `test.step`?
Steps make reports and traces readable ("Login", "Add product", "Pay") and pinpoint which business step failed. They can return values and accept `box` and `timeout` options.

### Advanced

### Q9. How does Playwright decide the number of workers by default?
Locally, half of the logical CPU cores. You can set a number or a percentage (`workers: '50%'`). In CI teams often pin a number that matches the agent size.

### Q10. Can you run TypeScript tests without compiling them first?
Yes. The runner transpiles TypeScript on the fly (it strips types; it does not type-check). Run `npx tsc --noEmit` separately (for example in CI) to catch type errors.

### Tricky

### Q11. You ran `npx playwright test login` and it ran tests from `admin-login.spec.ts` too. Why?
Positional arguments are regular-expression filters on the file path, so "login" matches any path containing it. Use a more specific path or `-g` with a title.

### Q12. Codegen generated `page.locator('#mat-input-3')`. Would you keep it?
No. Auto-generated numeric IDs change between builds. Codegen falls back to CSS when no role/label/text/test id is available – that is a signal to ask developers for a `data-testid` or an accessible name, then use `getByTestId`/`getByLabel`.

### Frequently asked

### Q13. What files does Playwright generate after a run?
`test-results/` (per-test artifacts: traces, screenshots, videos, error context) and `playwright-report/` (HTML report). With the blob reporter, `blob-report/`. All should be git-ignored.

### Q14. What is `baseURL` and why should you use it?
A config option that prefixes relative URLs in `page.goto('/cart')`, `page.waitForURL('/orders')` and API calls. It lets the same tests run against dev, QA and staging by changing one value (often from an environment variable).

> [!FOLLOWUP] "How do you switch environments?" – via `baseURL` from `process.env`, `.env` files or separate projects (Guide 02 shows a full environment-config setup).
