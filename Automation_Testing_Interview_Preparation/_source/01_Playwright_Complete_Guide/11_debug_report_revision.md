# Debugging, Tracing and Reporting

## The debugging toolbox

| Tool | Command / API | Best for |
|---|---|---|
| UI mode | `npx playwright test --ui` | Day-to-day development: watch mode, time-travel through steps, pick locators |
| Inspector | `npx playwright test --debug`, or `PWDEBUG=1` | Stepping through actions one by one, live locator highlighting |
| `page.pause()` | Put it in the test | Stopping at a specific line, then exploring in the Inspector |
| Headed + slow motion | `--headed`, `use: { launchOptions: { slowMo: 500 } }` | Watching what happens |
| Trace Viewer | `npx playwright show-trace trace.zip`, or from the HTML report | **CI failures**: the post-mortem of what happened |
| VS Code extension | Run/debug from the gutter, breakpoints, "Pick locator" | Breakpoint debugging in TypeScript |
| Verbose API logs | `DEBUG=pw:api npx playwright test` | Seeing every protocol-level call Playwright makes |
| Console & page errors | `page.on('console')`, `page.on('pageerror')` | App-side JavaScript errors |

## Trace Viewer: the most important debugging skill

A trace is a zip file containing, for every action:
- DOM snapshots before, during and after;
- screenshots (a filmstrip);
- the action log with its actionability checks;
- network requests and responses;
- console messages;
- the source code line;
- errors;
- metadata (browser, viewport, timing).

```mermaid
flowchart LR
  F["CI test fails"] --> R["Open HTML report"]
  R --> T["Open trace for the failed attempt"]
  T --> A["Find the failing step in the action list"]
  A --> S["Inspect DOM snapshot: was the element there? covered? different text?"]
  S --> N["Check Network tab: API error? slow call?"]
  N --> C["Check Console: JS exception?"]
  C --> D["Decide: test bug, app bug, environment, data"]
```

```ts
// record traces manually around a specific section (outside the test runner, or for custom tools)
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
// ... actions ...
await context.tracing.stop({ path: 'trace.zip' });
```

> [!INTERVIEW] A strong answer to "How do you debug a test that fails only on CI?": "First I open the trace from the CI artifact. Most of the time it shows the cause directly: a 500 from an API, a different environment message, a cookie banner covering the button, or slow data. If the trace isn't enough, I reproduce with the CI settings locally — same workers, headless, `--repeat-each`, the Docker image — and add logging or attachments."

## Reporters

| Reporter | Output | Typical use |
|---|---|---|
| `list` | One line per test | Local default |
| `line` | Single updating line | Large suites locally |
| `dot` | One char per test | Minimal CI logs |
| `html` | Interactive report (traces, screenshots, videos, steps) | Main human-readable report |
| `json` | Machine-readable results | Custom dashboards |
| `junit` | JUnit XML | CI test tabs (Jenkins, Azure DevOps, GitLab) |
| `github` | Annotations on the PR diff | GitHub Actions |
| `blob` | Raw data per shard | Merging sharded runs |
| Third-party | e.g. Allure (`allure-playwright`), ReportPortal, Currents | Dashboards with history and trends |

```ts
reporter: [
  ['list'],
  ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ['junit', { outputFile: 'results/junit.xml' }],
],
```

## Attaching evidence to the report

```ts
test('order confirmation', async ({ page }, testInfo) => {
  // ...
  await testInfo.attach('order-api-response', {
    body: JSON.stringify(orderJson, null, 2),
    contentType: 'application/json',
  });
  await testInfo.attach('confirmation', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
});
```

Annotations (`test.info().annotations.push({ type: 'issue', description: 'JIRA-123' })`) and tags show up in the HTML report, linking failures to tickets.

## A custom reporter

```ts
// slack-summary-reporter.ts
import type { Reporter, FullResult, TestCase, TestResult } from '@playwright/test/reporter';

class SummaryReporter implements Reporter {
  private tests = new Map<string, TestCase>();

  onTestEnd(test: TestCase, _result: TestResult) {
    this.tests.set(test.id, test);           // called once per attempt; keep the latest
  }

  async onEnd(result: FullResult) {
    const all = [...this.tests.values()];
    const count = (o: ReturnType<TestCase['outcome']>) => all.filter((t) => t.outcome() === o);
    const failed = count('unexpected');
    console.log(`Run ${result.status}: ${count('expected').length} passed, ` +
      `${count('flaky').length} flaky, ${failed.length} failed`);
    failed.forEach((t) => console.log(`  x ${t.titlePath().slice(1).join(' > ')}`));
    // e.g. POST this summary to a Slack webhook here
  }
}

export default SummaryReporter;
```

```ts
// playwright.config.ts
reporter: [['html'], ['./slack-summary-reporter.ts']],
```

The reporter API events are `onBegin`, `onTestBegin`, `onStepBegin`, `onStepEnd`, `onTestEnd`, `onStdOut`/`onStdErr`, `onError`, `onEnd` and `onExit`. The reporter runs in the main process, not in the workers.

## Common failure messages and what they mean

| Message | Usual meaning | First action |
|---|---|---|
| `strict mode violation: ... resolved to N elements` | The locator isn't unique | Make the locator specific (scope, filter) |
| `Timeout 5000ms exceeded ... waiting for expect(locator).toBeVisible()` | The element never appeared (wrong locator, app error, slow API) | Trace: DOM snapshot + network |
| `element is not stable` / `is not enabled` / `intercepts pointer events` | An actionability check failed | Find the animation, disabled state or overlay in the trace |
| `Target page, context or browser has been closed` | Floating promise (missing `await`) or test ended early | Look for a missing `await` and un-awaited loops |
| `Test timeout of 30000ms exceeded` | Something waited too long, or the test is genuinely slow | Find the stuck step; set `actionTimeout` for clearer errors |
| `net::ERR_CONNECTION_REFUSED` on `goto` | The app isn't running or the base URL is wrong | Check `webServer` and `baseURL` |
| `Error: expect(received).toEqual(expected)` with a diff | A data mismatch | Compare the diff; check the test data and environment |

# Revision: The Night Before the Interview

## 30 one-liners to know cold

1. Test code → Playwright driver over one persistent connection (pipe/WebSocket) → browsers via CDP (Chromium) and patched protocols (Firefox, WebKit). No per-command WebDriver HTTP calls.
2. Browser → BrowserContext (an isolated incognito-like profile) → Page (a tab). Each test gets a new context.
3. Locator priority: `getByRole` → `getByLabel` → `getByPlaceholder`/`getByText` → `getByTestId` → CSS → XPath last.
4. Locators are lazy and re-resolved on each use, so there are no stale elements.
5. Strict mode: actions need exactly one match.
6. `filter({ hasText, has, hasNot, hasNotText, visible })` + chaining replace most XPath.
7. Auto-waiting checks: attached, visible, stable, receives events, enabled, editable.
8. Web-first assertions retry until the expect timeout (5 s).
9. Default timeouts: test 30 s, expect 5 s, actions/navigation unlimited (bounded by the test timeout).
10. `isVisible()`, `count()` and `allTextContents()` don't wait.
11. `fill` for values, `pressSequentially` for key-by-key; `type()` is deprecated.
12. Fixtures: lazy, typed, setup/teardown around `use()`; test or worker scope; `auto`; `option`.
13. `beforeAll` runs once per **worker**.
14. Tags: `{ tag: '@smoke' }` + `--grep`.
15. Data-driven: a `for` loop with unique titles.
16. `fullyParallel` parallelises tests within files; workers are processes; shards are machines.
17. Retries: failed → retried in a fresh worker; passed on retry = flaky.
18. `trace: 'on-first-retry'` is the usual CI setting.
19. Auth: setup project → `storageState` file → project `use.storageState` + `dependencies`.
20. `storageState` saves cookies + localStorage (+ IndexedDB optionally), not sessionStorage.
21. New tab: `page.waitForEvent('popup')` before the click.
22. iframes: `frameLocator()` / `locator.contentFrame()`, with no switching.
23. Dialogs are auto-dismissed unless you handle them; a listener must accept or dismiss.
24. Upload: `setInputFiles` (path or buffer); download: `waitForEvent('download')` + `saveAs`.
25. Mock: `page.route(url, r => r.fulfill({ json }))` before navigation; modify: `route.fetch()` + `fulfill({ response, json })`.
26. Wait for calls: create `waitForResponse` before the action.
27. Time: `page.clock.install/fastForward/setFixedTime`.
28. Visual: `toHaveScreenshot` with mask, threshold and animations disabled; baselines are per OS and browser.
29. Accessibility: role locators, `toMatchAriaSnapshot`, axe-core, keyboard tests.
30. Debug: UI mode locally, Trace Viewer for CI, `--debug` / `page.pause()` for stepping.

## Outdated → modern quick map

| Outdated | Modern |
|---|---|
| `page.click('#id')`, `page.fill(sel, v)` | `page.locator('#id').click()`, or better `getByRole(...)` |
| `page.$(sel)`, `ElementHandle` | Locators |
| `page.waitForSelector()` | Web-first assertions or `locator.waitFor()` |
| `page.waitForTimeout(3000)` | Wait for a condition |
| `page.waitForNavigation()` | `page.waitForURL()` |
| `locator.type()` | `fill()` / `pressSequentially()` |
| `waitForLoadState('networkidle')` | Wait for a specific element or response |
| Tags in titles: `'login @smoke'` | `{ tag: '@smoke' }` |
| `globalSetup` login | Setup project + `dependencies` |
| `expect(await el.isVisible()).toBe(true)` | `await expect(el).toBeVisible()` |
| `:right-of()` and other layout selectors | `filter()`, chaining, roles |
| `{ force: true }` everywhere | Fix the overlay or the locator |

## Questions to ask the interviewer

- "How are your tests split between UI, API and component level? Who writes which?"
- "What does your CI pipeline run on a PR, and how long does it take?"
- "How do you handle flaky tests: is there a quarantine process or ownership?"
- "How do you manage test data and environments?"
- "What would success look like for this role after 3 months?"

## Question bank: debugging and reporting

### Beginner

### Q1. How do you debug a failing Playwright test locally?
Run it in UI mode (`--ui`), or with `--debug` to step through in the Inspector. Add `page.pause()` where needed, or set VS Code breakpoints with the Playwright extension.

### Q2. What is the Trace Viewer?
A tool that opens a recorded trace (zip) showing every action with DOM snapshots, screenshots, network, console and errors. It's the main tool for analysing CI failures.

### Intermediate

### Q3. Which reporters do you use and why?
`html` for people (with traces and screenshots), `junit` for the CI test tab, `list` locally, `blob` when sharding (merged into one HTML report), and optionally Allure for history and trends.

### Q4. How do you attach an API response or a screenshot to the report?
`testInfo.attach(name, { body, contentType })` (or `test.info().attach` from helpers). Attachments appear in the HTML report on that test.

### Advanced

### Q5. How would you build a Slack notification of test results?
Write a custom reporter that implements `onTestEnd` (count outcomes using `test.outcome()`) and `onEnd` (post the summary to a webhook). Or run a CI step after the tests that reads the JSON report. Include the failed test names and a link to the report.

### Q6. A test fails once in 50 runs on CI. How do you investigate?
- Keep traces on retry.
- Reproduce with `--repeat-each=50 --workers=<CI value>` in the CI Docker image.
- Compare the traces of failing and passing runs (timing, network order).
- Check for shared data, animations, race conditions after clicks, and assertions on snapshots instead of web-first assertions.
- Fix the root cause; don't just add retries.

### Scenario

### Q7. Your manager asks for a report showing the trend of flaky tests over the last month. What do you set up?
Playwright's HTML report has no history, so push results to a store:
- Allure with history;
- a test-management or dashboard tool (ReportPortal, Currents);
- the JSON reporter output saved per run to a database or spreadsheet.

Track flaky counts per test (outcome `flaky`) and review the top offenders weekly.

### Tricky

### Q8. Does `--debug` change the test timeout?
Yes. In debug mode the timeout is disabled (set to 0) so you can step through without the test being killed.

### Q9. Where does a custom reporter run — in the worker or the main process?
In the main runner process. It receives events from the workers, so it can't access `page` objects directly.

> [!FOLLOWUP] "What's in your Definition of Done for an automated test?" (runs green 3× in CI, uses stable locators, creates and cleans its own data, is tagged, has meaningful steps and titles, has been reviewed) - "How do you decide whether a failure is an app bug or a test bug?" (trace + logs + reproduce manually; compare with the API response; check recent commits on both sides).
