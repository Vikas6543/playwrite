# How to Use This Guide

This is the core Playwright guide of the library. It takes you from "what is Playwright?" to advanced topics such as network mocking, authentication reuse, sharding, visual regression and custom reporters. Every chapter follows the same rhythm:

1. **Concept** – what it is, why it exists, when and where you use it, how it works inside.
2. **Runnable TypeScript** – realistic examples (shopping cart, banking login, HR portal, booking site) with the expected behaviour.
3. **Question bank** – beginner, intermediate, advanced, scenario, tricky, frequently asked and follow-up questions, all answered.

All code targets **Playwright 1.66** with **TypeScript in strict mode**. The examples were type-checked and the important behaviours were executed as real Playwright tests against small fake pages (`page.setContent()` and `page.route()`), so you can copy them with confidence.

| If you want to... | Read |
|---|---|
| Understand Playwright from zero | Chapters 2 – 4 |
| Master locators (the #1 interview topic) | Chapters 5 – 6 |
| Understand waiting, assertions and timeouts | Chapters 7 – 9 |
| Learn fixtures, hooks, POM and data-driven tests | Chapters 10 – 12 |
| Configure, parallelise, retry and shard | Chapters 13 – 14 |
| Handle auth, tabs, frames, dialogs, files | Chapters 15 – 16 |
| Mock and inspect network traffic | Chapter 17 |
| Emulate devices, run cross-browser, visual and a11y testing | Chapters 18 – 19 |
| Debug, trace and report | Chapter 20 |
| Revise the night before the interview | Chapter 21 |

> [!NOTE] Related guides in this library: **Guide 02** builds a full enterprise framework, **Guides 03/04** cover JavaScript and TypeScript theory, **Guide 06** covers API testing in depth, **Guide 08** covers CI/CD, **Guide 09** covers design patterns and flaky-test strategy, **Guide 10** contains 100+ real-time scenario questions and **Guide 11** contains coding problems. This guide links to them instead of repeating them.

## How to answer Playwright questions in an interview

Interviewers for a 3-year SDET role are not looking for memorised definitions. They want to hear that you have **used** the tool and understand **why** it behaves the way it does. A strong answer usually has four parts:

| Part | Example for "What is auto-waiting?" |
|---|---|
| Definition (1 line) | "Before every action Playwright waits until the element is actionable." |
| Why it matters | "It removes most explicit sleeps, which were the main cause of flaky Selenium tests." |
| How it works | "It re-resolves the locator and checks visible, stable, enabled, receives events – then acts." |
| Real experience | "In our banking app the Transfer button was disabled until the OTP API returned; `click()` simply waited, no custom wait needed." |

> [!INTERVIEW] Always finish an answer with a short real example from your project. One concrete sentence ("in our HR portal we...") is worth more than five textbook sentences.

# Introduction to Playwright

## What is Playwright?

**Playwright** is an open-source browser automation and end-to-end testing framework created by Microsoft (first released in 2020 by the team that previously built Puppeteer at Google). It lets you control **Chromium, Firefox and WebKit** with a single API, from **TypeScript/JavaScript, Python, Java and .NET**.

It comes in two layers that people often mix up:

| Layer | Package | What it gives you |
|---|---|---|
| Library | `playwright` / `playwright-core` | Raw browser automation: launch browsers, open pages, click, type, intercept network. You write your own runner. |
| Test runner | `@playwright/test` | A complete test framework: `test`, `expect`, fixtures, parallel workers, retries, projects, reporters, trace viewer, HTML report. |

For test automation you almost always use **`@playwright/test`** – it already contains the library.

### Why was Playwright created?

Older tools had three big problems:

1. **Flakiness** – tests had to sleep or poll manually until elements appeared.
2. **Limited browser coverage** – Puppeteer was Chromium-only; Cypress started Chromium-only; Selenium needed separate drivers for each browser and version.
3. **Modern web features were hard** – multiple tabs, iframes, shadow DOM, network mocking, mobile emulation and file downloads required plugins or tricks.

Playwright solved these with **auto-waiting**, **web-first assertions**, **browser contexts** (cheap isolated sessions), **one API for three engines**, and **built-in network control**.

### Key features at a glance

| Feature | What it means in practice |
|---|---|
| Cross-browser | Chromium (Chrome, Edge), Firefox and WebKit (Safari engine) with one test |
| Cross-platform | Windows, Linux, macOS; headed or headless; locally or in CI |
| Auto-waiting | Actions wait for elements to be visible, stable, enabled, etc. |
| Web-first assertions | `expect(locator).toHaveText()` retries until the condition is met |
| Browser contexts | Each test gets a brand-new, incognito-like profile in milliseconds |
| Multiple tabs, origins, frames | Native support, no window-handle juggling |
| Network interception | Mock, modify, block or record HTTP traffic with `page.route()` |
| Tracing | Trace Viewer shows DOM snapshots, network and console for each step |
| Codegen | Records your clicks and generates test code with good locators |
| Parallelism | Tests run in parallel worker processes by default |
| API testing | Built-in `request` fixture for HTTP calls (see Guide 06) |
| Emulation | Devices, viewport, geolocation, timezone, locale, color scheme, offline |

### Where is Playwright used?

- **UI end-to-end tests** – login → search → add to cart → checkout.
- **API tests** – the same runner can call REST endpoints (Guide 06).
- **Hybrid tests** – create data through the API, verify it in the UI.
- **Visual regression** – screenshot comparison with `toHaveScreenshot()`.
- **Accessibility checks** – axe-core integration and ARIA snapshots.
- **Component testing** (experimental) – mounting React/Vue/Svelte components.
- **Scraping and automation scripts** – using the library without the runner.

### Your first test

```ts
// tests/example.spec.ts
import { test, expect } from '@playwright/test';

test('home page shows the store name', async ({ page }) => {
  await page.goto('https://shop.example.com/');
  await expect(page).toHaveTitle(/Example Store/);
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible();
});
```

What happens line by line:

| Line | Meaning |
|---|---|
| `import { test, expect }` | The runner's test function and assertion library |
| `async ({ page })` | The `page` **fixture** – a fresh tab in a fresh browser context, created for this test only |
| `page.goto()` | Navigates and waits for the `load` event by default |
| `expect(page).toHaveTitle()` | Web-first assertion: retries until the title matches or 5 s pass |
| `getByRole('link', { name })` | A user-facing locator – finds the link the way a user or screen reader would |
| `.click()` | Auto-waits for the link to be actionable, then clicks |

> [!OUTPUT] Running `npx playwright test` prints something like:
> `Running 1 test using 1 worker`
> `  ✓  1 tests/example.spec.ts:4:5 › home page shows the store name (1.2s)`
> `  1 passed (2.1s)`

## Playwright architecture

Understanding the architecture explains almost every "why" question: why Playwright is fast, why it can handle multiple tabs, why it does not need WebDriver, and why `await` is everywhere.

### The big picture

```mermaid
flowchart LR
  T["Your test code (TypeScript)"] --> C["Playwright client library"]
  C -- "JSON messages over a pipe / WebSocket" --> S["Playwright server (driver, Node.js)"]
  S -- "CDP" --> CH["Chromium"]
  S -- "Juggler protocol" --> FF["Patched Firefox"]
  S -- "WebKit inspector protocol" --> WK["Patched WebKit"]
```

There are three pieces:

1. **Client** – the API you call (`page.click()`, `locator.fill()`...). In TypeScript it lives in the same Node.js process as your tests. In Python/Java/.NET the client is a thin wrapper that talks to a bundled Node.js driver.
2. **Server (driver)** – a Node.js component that holds the real browser objects. It receives commands, runs the waiting logic, resolves selectors and talks to the browsers.
3. **Browsers** – Playwright downloads its **own builds** of Chromium, Firefox and WebKit. Firefox and WebKit are **patched** so they expose a rich automation protocol similar to the Chrome DevTools Protocol (CDP).

### How a single command travels

```mermaid
sequenceDiagram
  participant Test as Test code
  participant Client as Client API
  participant Server as Playwright server
  participant Browser as Browser
  Test->>Client: await locator.click()
  Client->>Server: "click" message with selector and options
  Server->>Browser: resolve selector inside the page
  Server->>Browser: check visible, stable, enabled, receives events
  Browser-->>Server: element ready, coordinates
  Server->>Browser: Input.dispatchMouseEvent (down, up)
  Browser-->>Server: done
  Server-->>Client: result
  Client-->>Test: promise resolves
```

Important consequences:

- **One persistent connection.** Selenium classic sends a separate HTTP request to a driver for every command. Playwright keeps a single **bi-directional connection** (a pipe or WebSocket). Commands are cheap and the browser can **push events** back (new page opened, request sent, dialog appeared, console message). This is why `page.on('request')` or `page.waitForEvent('popup')` are easy in Playwright.
- **Waiting happens on the server side, close to the browser.** Actionability checks run inside the browser, so there is no network round-trip per poll.
- **Everything is asynchronous.** Each call is a message that returns a Promise. That is why you must `await` every Playwright call.
- **Browser patches.** Playwright does not use the vendor WebDriver binaries. Firefox (Juggler) and WebKit are patched builds pinned to the Playwright version. That is why `npx playwright install` downloads browsers and why each Playwright version is tied to specific browser versions.

> [!INTERVIEW] "Playwright uses a client–server architecture. My test code talks to the Playwright driver over a single persistent WebSocket-style connection, and the driver talks to the browsers using CDP for Chromium and patched protocols for Firefox and WebKit. No WebDriver, no per-command HTTP. That makes it fast, event-driven and allows auto-waiting to run right next to the browser."

### Headless and headed

- **Headless** (default) – the browser runs without a visible window. Faster, used in CI.
- **Headed** – visible window, useful for debugging: `npx playwright test --headed`.

Since Playwright 1.49, headless Chromium uses the **new headless mode** (`chromium-headless-shell` is a lighter build used for plain headless runs, while `channel: 'chromium'` opts into the full "new headless" Chromium). For interviews, it is enough to say that headless and headed run the same browser engine, so behaviour is almost identical.

### Process model in the test runner

```mermaid
flowchart TB
  R["Test runner (main process)"] --> W1["Worker 1 (Node process)"]
  R --> W2["Worker 2 (Node process)"]
  W1 --> B1["Browser instance"]
  W2 --> B2["Browser instance"]
  B1 --> C1["Context for test A"]
  B1 --> C2["Context for test B (later)"]
  B2 --> C3["Context for test C"]
```

- The **runner** reads the config, finds tests and distributes them to **workers**.
- Each **worker** is a separate OS process with its own browser instance.
- Each **test** gets a fresh **BrowserContext** and **Page**. Contexts are cheap (milliseconds), so isolation does not cost much time.

## Playwright vs Selenium vs Cypress

This is one of the most frequently asked questions. Know the table, but also know **when you would still choose the other tool**.

| Aspect | Playwright | Selenium WebDriver | Cypress |
|---|---|---|---|
| Created by / year | Microsoft, 2020 | Selenium project, 2004 (WebDriver W3C standard) | Cypress.io, 2017 |
| Architecture | Client → driver over one WebSocket/pipe → CDP & patched protocols | Client → HTTP → browser driver (chromedriver, geckodriver) → browser; BiDi is emerging | Runs **inside** the browser alongside the app, plus a Node server |
| Languages | TS/JS, Python, Java, .NET | Java, Python, C#, JS, Ruby, Kotlin | JavaScript/TypeScript only |
| Browsers | Chromium, Chrome, Edge, Firefox, WebKit (Safari engine) | All major browsers including real Safari and legacy browsers | Chrome-family, Edge, Firefox, WebKit (experimental) |
| Auto-waiting | Built into every action and web-first assertion | No – explicit/implicit waits (`WebDriverWait`) | Built-in retry-ability of commands and assertions |
| Multiple tabs / windows | Native | Supported via window handles | Not supported (one tab) |
| Multiple origins | Native | Supported | Limited (`cy.origin()`) |
| iframes | `frameLocator()` – easy | `switchTo().frame()` | Plugins/workarounds |
| Network mocking | Built-in `page.route()` | Not built in (BiDi/CDP or proxy needed) | Built-in `cy.intercept()` |
| Parallel execution | Built-in, free (workers, sharding) | Via TestNG/JUnit/Grid | Paid Cloud or third-party plugins |
| Test runner | Included (`@playwright/test`) | Bring your own (TestNG, JUnit, pytest) | Included (Mocha-based) |
| Debugging | Trace Viewer, UI mode, Inspector, VS Code | IDE debugger, logs, screenshots | Time-travel in runner UI |
| Mobile | Device emulation (no real devices) | Real devices via Appium | Viewport emulation only |
| Speed | Very fast | Slower (HTTP per command) | Fast, but single tab |
| Community maturity | Young but growing fast | Largest, oldest, most integrations | Large JS community |

### When would you still choose Selenium?

- The company has a large existing Java/Selenium framework and Grid infrastructure.
- You must test on **real Safari on macOS**, **real mobile devices** (via Appium) or legacy browsers.
- The team works in a language Playwright does not support (Ruby, Kotlin-only stacks).

### When would you choose Cypress?

- A front-end team writing JS component and E2E tests for a single-origin app, and they love its interactive runner.

### Why most new projects choose Playwright

- Less flakiness thanks to auto-waiting and web-first assertions.
- Multi-tab, multi-origin, iframes and network mocking out of the box.
- Free parallelism and sharding.
- Trace Viewer makes CI failures easy to debug.
- One tool for UI + API tests.

> [!WARNING] Do not trash Selenium in the interview. Say "Selenium is the industry standard with the widest browser and language coverage; Playwright gives us faster, more stable tests for modern web apps." Balanced answers sound senior.

## Supported browsers and channels

Playwright ships three **browser engines** and can also drive **branded** browsers installed on the machine through **channels**.

| `browserName` / project | Engine | Real-world browser it represents | Notes |
|---|---|---|---|
| `chromium` | Blink | Chrome, Edge, Opera, Brave | Open-source Chromium build downloaded by Playwright |
| `firefox` | Gecko | Firefox | Patched Firefox build |
| `webkit` | WebKit | Safari (macOS/iOS) | Patched WebKit build; runs on Windows/Linux too |
| `chromium` + `channel: 'chrome'` | Blink | Google Chrome stable | Uses installed Chrome (`npx playwright install chrome`) |
| `chromium` + `channel: 'msedge'` | Blink | Microsoft Edge stable | Uses installed Edge |
| `channel: 'chrome-beta'`, `'msedge-beta'`, `'msedge-dev'` ... | Blink | Beta/Dev branded builds | Catch upcoming browser regressions |
| `channel: 'chromium'` | Blink | Chromium in new headless mode | Opt into full new-headless Chromium |

```ts
// playwright.config.ts (excerpt)
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'Google Chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'Microsoft Edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
  ],
});
```

Installing browsers:

```bash
npx playwright install                 # chromium, firefox, webkit
npx playwright install chromium        # only one engine
npx playwright install --with-deps     # also OS libraries (Linux CI)
npx playwright install msedge          # branded Edge (needs admin on some OS)
```

> [!TIP] WebKit in Playwright is **not** Safari, but it is the same engine. It catches most Safari-specific layout and JavaScript issues, and it runs on Windows and Linux CI agents – something real Safari cannot do.

## Question bank: introduction and architecture

### Beginner

### Q1. What is Playwright?
Playwright is an open-source end-to-end testing and browser automation framework from Microsoft. It automates Chromium, Firefox and WebKit through one API, supports TS/JS, Python, Java and .NET, and its test runner `@playwright/test` gives auto-waiting, web-first assertions, fixtures, parallel execution, retries, reporters and Trace Viewer out of the box.

### Q2. What is the difference between `playwright` and `@playwright/test`?
`playwright` (and `playwright-core`) is the automation **library** – browsers, pages, locators. `@playwright/test` is the **test runner** built on that library – `test`, `expect`, fixtures, config, workers, reporters. For testing you install `@playwright/test`; for scripts (scraping, PDF generation) the library is enough.

### Q3. Which browsers does Playwright support?
Three engines – Chromium, Firefox, WebKit – plus branded channels like Google Chrome and Microsoft Edge (`channel: 'chrome'`, `'msedge'`). WebKit represents Safari. Real mobile devices are not supported; mobile is emulated.

### Q4. Which languages can you use with Playwright?
TypeScript/JavaScript, Python, Java and C#/.NET. The full `@playwright/test` runner exists only for JS/TS; other languages use their own runners (pytest plugin, JUnit/TestNG, NUnit/MSTest).

### Q5. Why do we write `await` before every Playwright call?
Every call is an asynchronous message to the Playwright server and returns a Promise. Without `await` the test moves on before the action finishes, causing random failures and "floating promise" bugs. See Guide 03 for promises and async/await.

### Intermediate

### Q6. Explain Playwright's architecture.
Client–server. The test (client) sends JSON commands over a single persistent connection (pipe or WebSocket) to the Playwright server (Node.js driver). The server talks to Chromium via CDP and to patched Firefox and WebKit via their own protocols. The connection is bi-directional, so the browser can push events (requests, popups, dialogs). Actionability checks and selector resolution run next to the browser, which makes tests fast and stable.

### Q7. How is this different from Selenium's architecture?
Classic Selenium uses the W3C WebDriver protocol: each command is a separate HTTP request to a browser-specific driver executable, which then controls the browser. It is request/response only, so events must be polled. Playwright uses one persistent event-driven connection and its own pinned browser builds, so there is no separate driver to match with the browser version.

### Q8. Why does Playwright download its own browsers?
Because Firefox and WebKit need patches for the automation protocol, and pinning exact browser builds per Playwright version guarantees that the API and the browser behave consistently. You can still use installed Chrome/Edge through channels.

### Q9. What is headless mode and when do you use headed mode?
Headless runs the browser without UI – faster and the default, ideal for CI. Headed (`--headed` or `headless: false`) shows the window; use it while writing or debugging tests. For deep debugging prefer UI mode or `--debug`.

### Q10. What is the role of a worker?
A worker is a separate OS process started by the runner. Each worker launches its own browser and runs tests one after another; multiple workers run in parallel. Tests in different workers share nothing, which is why data and state must be isolated.

### Advanced

### Q11. Does Playwright use the Chrome DevTools Protocol for all browsers?
No. CDP is used for Chromium-based browsers. Firefox uses Playwright's "Juggler" protocol and WebKit uses a patched WebKit inspector protocol. The Playwright server hides these differences behind one API.

### Q12. How can a Python or Java test talk to Playwright if the driver is Node.js?
Those language bindings bundle the Playwright driver and start it as a child process. The binding is a thin client that sends the same JSON protocol messages over a pipe. That is why features arrive in all languages at the same time.

### Q13. Can Playwright connect to a remote or already-running browser?
Yes. `browserType.connect(wsEndpoint)` connects to a Playwright browser server (for example a Docker-hosted or cloud grid), and `chromium.connectOverCDP(url)` attaches to an existing Chromium over CDP (with fewer features). In the runner, `use.connectOptions` lets all tests use a remote browser.

### Scenario-based

### Q14. Your manager asks: "Should we migrate our 1,500 Selenium Java tests to Playwright?" How do you answer?
Do not answer "yes" blindly. Assess: pain points (flakiness, execution time, maintenance), browser requirements (real Safari or devices?), team language skills, and CI infrastructure. Propose a pilot: rewrite one critical module (for example checkout) in Playwright, compare stability and runtime for two sprints, then migrate incrementally – new tests in Playwright, old suites retired module by module. Playwright for Java exists if the team must stay in Java.

### Q15. A stakeholder says WebKit tests passing means Safari is fine. Is that correct?
Mostly but not fully. WebKit shares the rendering and JS engine with Safari, so most issues are caught, but Safari-specific features (Apple Pay, certain media codecs, OS integration, ITP privacy rules) can differ. For high-risk Safari flows, add a small smoke run on real Safari through a cloud provider.

### Tricky

### Q16. Is Playwright only an end-to-end UI testing tool?
No. It is also used for API testing (the `request` fixture), visual testing, accessibility checks, component testing (experimental), PDF generation and scraping.

### Q17. Can Playwright test a desktop or native mobile app?
Not native apps. It can automate Electron apps (experimental `_electron`) and Android Chrome/WebView (experimental `_android`), but not native iOS/Android apps – that is Appium's job.

### Q18. Does Playwright need Selenium Grid for parallel runs?
No. Parallelism is built into the runner via workers, and sharding splits a suite across machines. A remote browser service is optional.

### Frequently asked

### Q19. Name five reasons Playwright tests are less flaky than Selenium tests.
(1) Auto-waiting before actions; (2) web-first assertions that retry; (3) locators re-resolved on every use, so no stale elements; (4) fresh browser context per test, so no leaking state; (5) Trace Viewer and retries make the remaining flakiness visible and debuggable.

### Q20. What is the latest Playwright version you have used and what is new?
Answer honestly with your version. Mention recent features you know: UI mode, `toMatchAriaSnapshot`, `page.clock`, `filter({ visible })`, `--only-changed`, tags, `test.step` options, `toContainClass`, `locator.describe()`. Interviewers like candidates who follow release notes.

> [!FOLLOWUP] Typical follow-ups after the architecture question: "What is a BrowserContext?", "Why is it cheaper than a new browser?", "What happens if you forget `await`?", "How do workers share data?" – each is answered in the next chapters.
