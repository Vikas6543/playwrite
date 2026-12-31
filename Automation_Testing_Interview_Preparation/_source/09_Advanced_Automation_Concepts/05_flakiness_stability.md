# Flaky Tests and Stability Engineering

A **flaky test** passes and fails on the same code without any change. Flakiness is the main reason teams stop trusting automation: once people say "just re-run it", real bugs get ignored too.

## Root-cause taxonomy

| Category | Typical causes | How it looks in a trace |
|---|---|---|
| **Timing / synchronisation** | Fixed sleeps, asserting on snapshots (`isVisible()`), acting before the app is ready (hydration), animations | Action on an element that re-rendered; assertion read a value too early |
| **Test data** | Shared accounts, data left over by other tests, order dependency, unique-constraint clashes, date-based data | "Email already exists", wrong item count, passes alone and fails in the suite |
| **Environment** | Slow or unstable test env, third-party services, rate limits, deployments during runs | 502/503 responses, timeouts on `goto` |
| **Test code** | Missing `await`, weak locators (`nth(3)`), `force: true`, global state, hard-coded waits | "Target closed", strict-mode errors on some runs |
| **Application bugs** | Real race conditions, memory leaks, caching bugs | The same flake reproduced by a manual tester |
| **Infrastructure** | CI machine resources, too many workers, browser crashes, network | Random crashes, all tests slower on CI |
| **Time and locale** | Midnight and month boundaries, DST, time-zone differences between CI and local | Fails at 00:00 UTC or on the 31st |

> [!INTERVIEW] Don't assume flaky means "test problem". A real share of flaky tests turn out to be genuine application race conditions that users can hit too. "I always check the trace before deciding — sometimes the flake is the bug."

## Detecting flakiness

```mermaid
flowchart TB
  A["CI marks test as flaky (failed, then passed on retry)"] --> B["Flaky tracking: count per test per week"]
  B --> C{"Above threshold?"}
  C -- yes --> D["Quarantine: tag, run separately, ticket with owner"]
  C -- no --> E["Monitor"]
  D --> F["Root-cause with traces of failing vs passing runs"]
  F --> G["Fix, verify with repeat-each, un-quarantine"]
```

| Technique | How |
|---|---|
| Retries as a signal | `retries: 2` in CI: "flaky" results are listed in the report |
| Stress the test | `npx playwright test my.spec.ts --repeat-each=50 --workers=8` |
| Fail the run on flakiness | `--fail-on-flaky-tests` for critical suites |
| Compare traces | Failing vs passing runs: timing of network calls, DOM state at the failing step |
| Track over time | Dashboards (Allure history, ReportPortal, Currents) or exported JSON results in a DB |
| Run new tests many times before merging | A PR check that runs changed specs with `--repeat-each=10` (`--only-changed` helps) |

## Fixing the common causes

### Timing: replace snapshots and sleeps with web-first waits

```ts
import { test, expect } from '@playwright/test';

test('order status updates', async ({ page }) => {
  await page.goto('/orders/42');

  // FLAKY: reads once, no retry
  // expect(await page.getByTestId('status').textContent()).toBe('Shipped');

  // FLAKY and slow: fixed sleep
  // await page.waitForTimeout(5000);

  // STABLE: retries until the expect timeout
  await expect(page.getByTestId('status')).toHaveText('Shipped');
});
```

### Timing: wait for the request your action triggers

```ts
import { test, expect } from '@playwright/test';

test('saving settings', async ({ page }) => {
  await page.goto('/settings');
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/settings') && r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Save' }).click();
  expect((await saved).status()).toBe(200);
  await page.reload();                                       // now safe: the save has completed
  await expect(page.getByLabel('Dark mode')).toBeChecked();
});
```

### Data: unique, self-owned data per test

```ts
import { test as base } from '@playwright/test';

export const test = base.extend<{ uniqueEmail: string }>({
  uniqueEmail: async ({}, use, testInfo) => {
    await use(`qa+w${testInfo.workerIndex}r${testInfo.retry}_${Date.now()}@test.com`);
  },
});
```

### Environment: isolate third parties

```ts
import { test } from '@playwright/test';

test.beforeEach(async ({ context }) => {
  // analytics, chat widgets and ads add noise and random overlays
  await context.route(/(google-analytics|hotjar|intercom|doubleclick)/, (route) => route.abort());
});
```

### Time: control the clock

```ts
import { test, expect } from '@playwright/test';

test('month-end report button appears on the last day', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-31T10:00:00'));
  await page.goto('/reports');
  await expect(page.getByRole('button', { name: 'Generate month-end report' })).toBeVisible();
});
```

## Quarantine policy

| Rule | Why |
|---|---|
| A flaky test is tagged (e.g. `@quarantine`) and runs in a separate, non-blocking job | Keeps the main pipeline trustworthy without losing the test |
| Every quarantined test has a ticket and an owner | Otherwise quarantine becomes a graveyard |
| A time limit (e.g. 2 sprints): fix it, rewrite it, or delete it | Forces a decision |
| Un-quarantine only after `--repeat-each` passes cleanly | Proves the fix |
| Track the size of the quarantine as a team metric | Makes the debt visible |

```ts
import { test } from '@playwright/test';

test('bulk import of 10k rows', { tag: '@quarantine', annotation: { type: 'issue', description: 'QA-1432' } }, async ({ page }) => {
  await page.goto('/import');
});
// main job:        npx playwright test --grep-invert @quarantine
// quarantine job:  npx playwright test --grep @quarantine   (allowed to fail)
```

## Stability checklist for new tests

- [ ] Uses role, label or test-id locators, not CSS chains or positions.
- [ ] No `waitForTimeout`, no `force: true`, no `networkidle`.
- [ ] Assertions are web-first (`await expect(locator)...`).
- [ ] Creates its own data (API or fixture) and cleans up.
- [ ] Doesn't depend on other tests or on their order.
- [ ] Doesn't depend on the current date or time (or controls it).
- [ ] Waits for the specific network call when the next step depends on it.
- [ ] Passes with `--repeat-each=10` and with several workers.
- [ ] Gives a clear failure message (custom expect messages, `test.step`s).

## Question Bank: Flakiness

### Beginner

### Q1. What is a flaky test?
A test that gives different results on the same code and environment: it sometimes passes and sometimes fails.

### Q2. Name three common causes of flakiness.
Timing issues (sleeps, non-retrying assertions), shared or leftover test data, and unstable environments or third-party dependencies.

### Intermediate

### Q3. Are retries a fix for flakiness?
No. Retries reduce noise from rare infrastructure blips and *identify* flaky tests (they're marked flaky). Relying on them hides real problems, slows pipelines and erodes trust. Track flaky tests and fix the root cause.

### Q4. How do you reproduce a flaky failure locally?
Run the test repeatedly with `--repeat-each=50`, with the same number of workers as CI, headless, ideally in the same Docker image. Compare traces of passing and failing runs. Look at the network timing and DOM state at the failing step.

### Q5. What is test quarantine?
Moving a known-flaky test out of the blocking pipeline into a separate job, with a ticket, an owner and a deadline. The main pipeline stays reliable while the test is fixed.

### Advanced

### Q6. A test fails only when run with the full suite, never alone. What do you suspect?
Test interdependence: shared data modified by another test, leftover state (cookies, DB rows, feature flags), order dependency, or worker-level state (`beforeAll`, singletons). Run it with its neighbours, check what data it shares, and make it create its own state.

### Q7. How do you decide whether a flake is a product bug?
Check the trace: if the app shows a wrong state that a user could also hit (a double submission, a stale cache, a race between two requests), reproduce it manually or with a focused script, and raise a bug with the evidence. If the test acted earlier than any user could, it's a test problem.

### Scenario

### Q8. Your suite has a 12% flaky rate and developers ignore failures. What's your 30-day plan?
- **Week 1**: measure. Turn on traces on retry, export results, rank tests by flakiness, and quarantine the top offenders.
- **Weeks 2–3**: fix by category. Replace sleeps and snapshot assertions, introduce data fixtures, block third parties, fix locators.
- **Week 4**: prevent. Add lint rules (`no-floating-promises`, the Playwright plugin), a `--repeat-each` check on new tests, `--fail-on-flaky-tests` on critical suites, and a weekly flaky review.
- Report the trend to rebuild trust.

### Tricky

### Q9. Can a test that always passes still be "flaky" in a sense?
Yes, a "false green". It passes for the wrong reason, e.g. it asserts before the data loads and an empty list satisfies `every()`, or a missing `await` means the assertion never runs. These are worse than red flakes because nobody notices them.

> [!FOLLOWUP]
> - "What flaky rate is acceptable?" Aim for under 1–2% of test runs. Critical smoke tests should be at 0.
> - "How do you prevent flaky tests from being merged?" Run new and changed tests several times in the PR pipeline, plus review checklists and lint rules.
