# Configuration in Depth

## A fully annotated playwright.config.ts

```ts
import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'node:path';

// load .env.qa / .env.staging depending on TEST_ENV (dotenv is a separate package)
dotenv.config({ path: path.resolve(__dirname, `.env.${process.env.TEST_ENV ?? 'qa'}`) });

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  outputDir: './test-results',                 // traces, screenshots, videos per test
  timeout: 30_000,
  globalTimeout: process.env.CI ? 60 * 60_000 : undefined,
  expect: {
    timeout: 7_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' },
  },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 4 : undefined,
  maxFailures: process.env.CI ? 20 : undefined,   // stop a hopeless run early
  reporter: process.env.CI
    ? [['blob'], ['github'], ['junit', { outputFile: 'results/junit.xml' }]]
    : [['list'], ['html', { open: 'on-failure' }]],

  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    testIdAttribute: 'data-qa',                   // getByTestId uses data-qa
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    locale: 'en-US',
    timezoneId: 'UTC',
    extraHTTPHeaders: { 'x-test-run': 'playwright' },
    // headless: true is the default
  },

  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: 'playwright/.auth/user.json' },
      dependencies: ['setup'],
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], storageState: 'playwright/.auth/user.json' },
      dependencies: ['setup'],
    },
    {
      name: 'mobile-safari',
      use: { ...devices['iPhone 15'], storageState: 'playwright/.auth/user.json' },
      dependencies: ['setup'],
    },
    { name: 'api', testDir: './tests/api', use: { baseURL: process.env.API_URL } },
  ],

  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000/health',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
```

| Option | Values | Interview note |
|---|---|---|
| `trace` | `'off' \| 'on' \| 'retain-on-failure' \| 'on-first-retry' \| 'on-all-retries' \| 'retain-on-first-failure'` | `on-first-retry` is the usual CI choice: cheap, and you get a trace exactly when something failed |
| `screenshot` | `'off' \| 'on' \| 'only-on-failure'` | Also `{ mode, fullPage }` |
| `video` | `'off' \| 'on' \| 'retain-on-failure' \| 'on-first-retry'` | Videos are heavy; traces are usually more useful |
| `testIdAttribute` | any attribute name | Lets `getByTestId` work with `data-qa`, `data-cy` ... |
| `webServer` | command + url/port | Starts the app before the tests; can be an array for frontend + backend |
| `projects[].dependencies` | project names | The setup project runs first; its traces and reports appear like normal tests |
| `projects[].teardown` | project name | A project that runs after all dependents finish (cleanup) |
| `grep` / `grepInvert` (also per project) | RegExp | e.g. a `smoke` project that runs only `@smoke` tests |
| `snapshotPathTemplate` | template string | Controls where visual baselines are stored |

> [!TIP] Option precedence (highest first): `test.use()` in a file or describe block → the project's `use` → the top-level `use` → Playwright's defaults. CLI flags such as `--workers`, `--retries` and `--timeout` override the config.

## Multiple environments

| Approach | How |
|---|---|
| Environment variables + `.env` files | `TEST_ENV=staging npx playwright test`; the config reads `process.env` |
| A project per environment | `{ name: 'staging', use: { baseURL: 'https://staging...' } }`, run with `--project=staging` |
| A config file per environment | `npx playwright test --config=playwright.staging.config.ts` (it can import and extend a base config) |

Node 20.6+ can also load `.env` files without the `dotenv` package via `node --env-file`, but Playwright's CLI is usually run through `npx`, so `dotenv` in the config remains the common pattern.

# Parallelism, Retries and Sharding

## How Playwright runs tests in parallel

```mermaid
flowchart TB
  R["Test runner (main process)"] --> W1["Worker 1: own browser"]
  R --> W2["Worker 2: own browser"]
  R --> W3["Worker 3: own browser"]
  W1 --> T1["test A: new context"]
  W1 --> T2["test D: new context"]
  W2 --> T3["test B: new context"]
  W3 --> T4["test C: new context"]
```

- **Workers** are separate OS processes. Each starts its own browser. Tests share nothing in memory.
- By default, **files** run in parallel, and tests **inside one file** run in order in the same worker.
- `fullyParallel: true` (or `describe.configure({ mode: 'parallel' })`) also spreads the tests of one file across workers.
- `workers` defaults to half the CPU cores. On CI, set it explicitly based on the machine size.
- `testInfo.workerIndex` and `testInfo.parallelIndex` are useful for giving each worker its own test user or DB schema.

```ts
// one pre-created account per parallel slot, to avoid tests fighting over the same user
const user = `qa_user_${test.info().parallelIndex}@test.com`;
```

> [!INTERVIEW] "The prerequisite for parallel tests is **independence**. Each test creates or owns its data, doesn't depend on order, and doesn't share mutable accounts. Most 'parallel-only' failures I've seen were two tests editing the same user or cart."

## Retries and flaky tests

```ts
export default defineConfig({ retries: process.env.CI ? 2 : 0 });
test.describe.configure({ retries: 3 });   // per group
```

| Outcome | Meaning |
|---|---|
| **passed** | Passed on the first attempt |
| **flaky** | Failed at least once, then passed on a retry |
| **failed** | Failed on every attempt |

- After a failure, the worker is thrown away and a fresh one is started, so a retry has a clean browser. `beforeAll` runs again.
- `testInfo.retry` tells you which attempt this is.
- `--fail-on-flaky-tests` makes the run fail when anything was flaky, so flakiness can't hide behind retries.
- `--repeat-each=20` and `--workers=1` vs `--workers=8` help reproduce flakiness locally.

> [!WARNING] Retries are a safety net for **infrastructure noise**, not a fix. Track flaky tests (the HTML report marks them, and CI dashboards trend them) and fix the root cause. Guide 09 covers flaky-test strategy in depth.

## Sharding across machines

Sharding splits the suite across several **machines** (CI jobs). Each runs a part, with its own workers inside.

```bash
# on 4 CI machines (matrix jobs):
npx playwright test --shard=1/4
npx playwright test --shard=2/4
npx playwright test --shard=3/4
npx playwright test --shard=4/4

# each job uses the blob reporter; afterwards, one job downloads all blob reports and merges them:
npx playwright merge-reports --reporter=html ./all-blob-reports
```

| | Workers | Shards |
|---|---|---|
| What runs in parallel | Processes on **one** machine | **Several** machines or CI jobs |
| Configured by | `workers` / `-j` | `--shard=x/n` |
| Reports | One report | One blob per shard → `merge-reports` |
| Balancing | Dynamic (free workers take the next test) | Static split. With `fullyParallel: true` it splits by tests; otherwise by files, so one huge file can make a shard slow |

The CI pipeline YAML for a sharding matrix is in **Guide 08**.

## Ordering and dependencies between tests

- Tests should never depend on each other. If B needs the state created by A, create that state in B's setup (preferably via API).
- When there's a true prerequisite for the *whole suite* (log in once, seed a database), use **project dependencies**, not test ordering.
- `serial` mode and `test.describe.configure({ mode: 'default' })` exist for rare exceptions.

## Question bank: configuration, parallelism and sharding

### Beginner

### Q1. What is the difference between a worker and a project?
A worker is a parallel OS process running tests. A project is a named configuration (browser, device, environment, test subset) that the same tests run under. Each test runs once per project, and any worker can run it.

### Q2. What does `retries: 2` mean?
A failing test is retried up to 2 more times (3 attempts in total). If it passes on a retry, it's reported as flaky.

### Q3. How do you run tests only on Firefox?
`npx playwright test --project=firefox`, assuming a project with that name exists.

### Intermediate

### Q4. What does `fullyParallel` change?
Without it, tests in the same file run sequentially in one worker. With it, individual tests from the same file are distributed across workers. It also makes sharding split by tests instead of by whole files.

### Q5. Why use `trace: 'on-first-retry'` instead of `'on'`?
Recording traces for every test costs time and disk space. `on-first-retry` records only when a test failed once and is retried, which is exactly when you need the trace for debugging.

### Q6. How do you make tests run against different environments without code changes?
Read the base URL and credentials from environment variables (loaded from `.env.<env>` files or injected by CI), or define one project per environment. Tests use relative URLs: `page.goto('/login')`.

### Q7. What does `webServer` do?
It starts your application (or mock server) before the tests, waits until the URL or port responds, and stops it afterwards. `reuseExistingServer` lets developers reuse an already running local server.

### Advanced

### Q8. Explain sharding and how you merge reports.
`--shard=i/n` splits the test list into n parts and runs part i. Each CI job runs one shard with the `blob` reporter. A final job collects the blob folders and runs `npx playwright merge-reports --reporter=html <dir>` to produce one combined report.

### Q9. Tests pass with `--workers=1` but fail with 4 workers. What do you investigate?
Shared state:
- the same test account used by parallel tests;
- data created by one test and modified or deleted by another;
- order dependencies;
- server-side rate limiting;
- shared files on disk;
- `beforeAll` assumptions.

Reproduce with `--repeat-each` and multiple workers, then give each worker its own data (`parallelIndex`) or create unique data per test.

### Q10. What is a teardown project?
A project listed in another project's `teardown` property. It runs after all projects that depend on the setup have finished — e.g. deleting the seeded data. Its output appears in the report like other tests.

### Scenario

### Q11. Your 1,200-test suite takes 90 minutes on CI. Outline how you'd reduce it to 15 minutes.
- Measure first: the slowest tests and files, idle waits, and setup repetition.
- Then:
  - Reuse authentication via `storageState`.
  - Create test data via API instead of UI.
  - Remove fixed sleeps.
  - Enable `fullyParallel`.
  - Tune workers to the CI machine.
  - Shard across 4–6 machines.
  - Run a smoke subset on each PR and the full regression nightly.
  - Move pure validation checks to API or component tests.

### Q12. Two shards finish in 5 minutes, but one takes 25. Why, and how do you fix it?
Shards are split statically. Without `fullyParallel`, they're split by file, so one large or slow file dominates its shard. Split big files, enable `fullyParallel`, and check whether slow tests cluster in one folder.

### Tricky

### Q13. Does `retries` restart the browser?
Yes: after a failure the worker process is replaced, so the retry runs in a fresh worker with a fresh browser. Worker fixtures and `beforeAll` run again.

### Q14. Do projects run in parallel with each other?
Yes. Unless there are dependencies, tests from all projects are scheduled across the same pool of workers. Dependencies (`setup` → `chromium`) make the dependent project wait.

> [!FOLLOWUP] "How would you run tests against a production-like environment safely?" (read-only smoke tests, a feature-flagged test account, no destructive actions) - "How do you choose the number of workers?" (CPU and memory of the agent, app/server capacity; measure — more isn't always faster) - "What's `maxFailures` for?" (stop early when the environment is clearly broken, saving CI minutes).
