# Actions and Auto-waiting

## Auto-waiting and actionability checks

Before an action, Playwright re-finds the element and waits until it passes the **actionability checks** for that action. Only then does it act. If the checks don't pass within the timeout, the action fails with a log that shows exactly which check kept failing.

| Check | Meaning |
|---|---|
| **Attached** | The element is in the DOM |
| **Visible** | It has a non-empty bounding box and no `visibility:hidden` (`opacity:0` still counts as visible) |
| **Stable** | It's not animating: the same bounding box for two consecutive animation frames |
| **Receives events** | It's the hit target at the click point, not covered by an overlay or spinner |
| **Enabled** | Not `disabled` (native or `aria-disabled` on supported roles) |
| **Editable** | Enabled and not `readonly` |

| Action | Attached | Visible | Stable | Receives events | Enabled | Editable |
|---|---|---|---|---|---|---|
| `click`, `dblclick`, `tap`, `check`, `uncheck`, `setChecked` | ✓ | ✓ | ✓ | ✓ | ✓ | |
| `hover`, `dragTo` | ✓ | ✓ | ✓ | ✓ | | |
| `fill`, `clear` | ✓ | ✓ | | | ✓ | ✓ |
| `selectOption` | ✓ | ✓ | | | ✓ | |
| `screenshot` | ✓ | ✓ | ✓ | | | |
| `selectText` | ✓ | ✓ | | | | |
| `scrollIntoViewIfNeeded` | ✓ | | ✓ | | | |
| `press`, `pressSequentially`, `focus`, `dispatchEvent`, `setInputFiles` | ✓ | | | | | |

```mermaid
flowchart TB
  A["click() called"] --> B["Resolve locator"]
  B --> C{"Exactly one element?"}
  C -- "0" --> B
  C -- "2+" --> X["Strict mode error"]
  C -- "1" --> D{"Actionable?"}
  D -- no --> B
  D -- yes --> E["Scroll into view and click"]
  E --> F["Wait for initiated navigation to start"]
```

> [!INTERVIEW] "Auto-waiting means I don't write `waitForSelector` or sleeps before actions. If the button is disabled until an API returns, `click()` waits for it to be enabled. When an action does time out, the call log in the error tells me which check failed — for example 'element is not stable' or '`<div class="overlay">` intercepts pointer events'."

## The main actions

```ts
const form = page.getByRole('form', { name: 'Register' });

await form.getByLabel('Full name').fill('Asha Rao');            // clears, then sets the value
await form.getByLabel('Phone').pressSequentially('9876543210', { delay: 50 }); // key by key
await form.getByLabel('Phone').press('Tab');                    // single key or combo
await form.getByLabel('Country').selectOption('India');         // by value or label
await form.getByLabel('Skills').selectOption(['ts', 'api']);    // multi-select
await form.getByLabel('Accept terms').check();
await form.getByRole('radio', { name: 'Female' }).check();
await form.getByLabel('Newsletter').setChecked(false);
await form.getByRole('button', { name: 'Upload' }).hover();
await page.getByText('Profile').dblclick();
await page.getByRole('row', { name: /Asha/ }).click({ button: 'right' }); // context menu
await page.getByRole('link', { name: 'Docs' }).click({ modifiers: ['ControlOrMeta'] }); // new tab
await page.getByTestId('card-1').dragTo(page.getByTestId('done-column'));
await page.keyboard.press('ControlOrMeta+A');
```

| Need | Use | Avoid |
|---|---|---|
| Set an input's value | `fill()` | `type()` (deprecated) |
| Type key by key (autocomplete, key handlers) | `pressSequentially()` | `type()` |
| Clear a field | `clear()` or `fill('')` | Selecting with keyboard shortcuts |
| Choose from a native `<select>` | `selectOption()` | Clicking `<option>` |
| Custom dropdown (div-based) | Click it, then click the option by role (`option`, `menuitem`) | `selectOption` (works only on `<select>`) |
| Checkbox to a known state | `check()`, `setChecked(bool)` | `click()` (it toggles) |
| Cross-platform shortcut | `ControlOrMeta+...` | Hard-coding `Control` (fails on macOS) |

> [!OUTDATED] `locator.type()` and `page.type()` are deprecated. Use `fill()` or `pressSequentially()`. Also deprecated: `page.click(selector)`/`page.fill(selector)`-style **selector-first** methods. Use locators: `page.locator(selector).click()`.

## Options that change waiting: force, trial, timeout

| Option | Effect | Use it when |
|---|---|---|
| `force: true` | Skips the non-essential actionability checks (visible, stable, receives events, enabled) | Very rarely, e.g. a custom checkbox whose real `<input>` is visually hidden. Usually a better locator (the label) solves it |
| `trial: true` | Runs the actionability checks but **doesn't** perform the action | Waiting until something *could* be clicked, without clicking it |
| `timeout: n` | Overrides the action timeout for this call | Known slow operations |
| `position: {x, y}` | Clicks at an offset inside the element | Canvas, sliders |

> [!WARNING] `force: true` used to "fix" an "element intercepts pointer events" error usually hides a real bug: a user can't click it either (an overlay, cookie banner or spinner is on top). Wait for the overlay to disappear, or close it, instead.

## Reading values from the page

| Method | Returns | Waits? |
|---|---|---|
| `textContent()` | Raw text including hidden text, or `null` | Waits for the element to be attached |
| `innerText()` | Rendered text (respects CSS, no hidden text) | Waits for attached |
| `inputValue()` | The value of input/textarea/select | Waits for attached |
| `getAttribute(name)` | The attribute value or `null` | Waits for attached |
| `isVisible()`, `isEnabled()`, `isChecked()` | Boolean, **right now** | **No** (`isVisible` returns immediately) |
| `allTextContents()`, `count()` | Arrays / numbers, right now | **No** |

> [!WARNING] Reading a value and then asserting it with a plain `expect(value).toBe(...)` doesn't retry. It's a snapshot taken at one moment. Prefer web-first assertions (`await expect(locator).toHaveText(...)`), which re-read until they pass.

# Assertions

## Web-first (auto-retrying) assertions

```ts
await expect(page.getByRole('alert')).toHaveText('Payment successful');
```

`expect(locator)` assertions are **async and retrying**: Playwright re-queries the element and re-checks the condition until it passes or the expect timeout (default **5 s**) runs out. Always `await` them.

| Locator assertion | Checks |
|---|---|
| `toBeVisible()` / `toBeHidden()` | Visibility (hidden also passes when the element doesn't exist) |
| `toBeAttached()` | Present in the DOM, visible or not |
| `toBeEnabled()` / `toBeDisabled()` | Enabled state |
| `toBeChecked()` / `toBeChecked({ checked: false })` | Checkbox/radio state |
| `toBeEditable()`, `toBeFocused()`, `toBeEmpty()` | Editability, focus, no content |
| `toBeInViewport()` | Actually inside the viewport (useful for scroll tests) |
| `toHaveText(t)` | Full text (string = normalised whitespace and full match; regex = pattern) |
| `toContainText(t)` | Substring |
| `toHaveText([...])` / `toContainText([...])` | Lists: all items in order / a subset in order |
| `toHaveValue(v)` / `toHaveValues([...])` | Input value / multi-select values |
| `toHaveAttribute(name, value?)` | Attribute exists / has a value |
| `toHaveClass(c)` / `toContainClass(c)` | Full class string or regex / contains these classes (1.52+) |
| `toHaveCSS(prop, value)` | Computed style |
| `toHaveCount(n)` | Number of matches |
| `toHaveId`, `toHaveJSProperty`, `toHaveRole` | Id, JS property, ARIA role |
| `toHaveAccessibleName` / `toHaveAccessibleDescription` / `toHaveAccessibleErrorMessage` | Accessibility tree values |
| `toMatchAriaSnapshot(yaml)` | The structure of the accessibility tree (1.49+) |
| `toHaveScreenshot()` | Visual comparison (chapter 19) |

| Page and response assertions | Checks |
|---|---|
| `await expect(page).toHaveURL(/\/dashboard/)` | Current URL |
| `await expect(page).toHaveTitle('Orders')` | Document title |
| `await expect(response).toBeOK()` | API status 200–299 |

## Negation and generic assertions

```ts
await expect(page.getByText('Loading')).not.toBeVisible();   // retries until gone
await expect(page.getByRole('alert')).not.toHaveText(/error/i);

// generic (non-retrying) assertions on plain values
const total = await page.getByTestId('total').textContent();
expect(total).toContain('$');
expect([1, 2, 3]).toHaveLength(3);
expect({ id: 1, name: 'Pen' }).toMatchObject({ name: 'Pen' });
expect(0.1 + 0.2).toBeCloseTo(0.3);
```

| Retrying (await them) | Non-retrying (plain values) |
|---|---|
| `expect(locator)...`, `expect(page)...`, `expect(response).toBeOK()`, `expect.poll`, `toPass` | `toBe`, `toEqual`, `toStrictEqual`, `toContain`, `toMatch`, `toMatchObject`, `toBeTruthy`, `toHaveLength`, `toHaveProperty`, `toBeGreaterThan`, `toBeCloseTo`, `toThrow` ... |

> [!WARNING] Anti-pattern: `expect(await locator.isVisible()).toBe(true)`. It checks once, with no retry, which makes it flaky. Write `await expect(locator).toBeVisible()`.

## Soft assertions

```ts
test('profile page shows all user details', async ({ page }) => {
  await page.goto('/profile');
  await expect.soft(page.getByTestId('name')).toHaveText('Asha Rao');
  await expect.soft(page.getByTestId('email')).toHaveText('asha@test.com');
  await expect.soft(page.getByTestId('role')).toHaveText('QA Lead');
  // the test continues after a soft failure; it's still marked failed at the end

  expect(test.info().errors).toHaveLength(0);   // optional: stop here if anything failed
  await page.getByRole('button', { name: 'Edit' }).click();
});
```

Use soft assertions to check many independent fields on one page in a single run. Don't use them where later steps depend on the result.

## Custom messages, configure, poll, toPass

```ts
// custom message shown in the report
await expect(page.getByTestId('balance'), 'balance should update after transfer').toHaveText('$900.00');

// reusable expect with a different timeout or soft by default
const slowExpect = expect.configure({ timeout: 15_000 });
await slowExpect(page.getByText('Report generated')).toBeVisible();

// poll any async value until it matches (non-UI checks)
await expect.poll(async () => (await request.get('/api/orders/42')).status(), {
  message: 'order should become available', timeout: 10_000,
}).toBe(200);

// retry a block until every assertion inside it passes
await expect(async () => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
}).toPass({ intervals: [1_000, 2_000, 5_000], timeout: 30_000 });
```

## Custom matchers with expect.extend

```ts
import { expect as baseExpect, type Locator } from '@playwright/test';

export const expect = baseExpect.extend({
  async toHavePrice(locator: Locator, expected: number, options?: { timeout?: number }) {
    const assertionName = 'toHavePrice';
    let actual: number | undefined;
    let pass: boolean;
    try {
      await baseExpect(async () => {
        actual = Number((await locator.textContent())?.replace(/[^0-9.]/g, ''));
        baseExpect(actual).toBe(expected);
      }).toPass({ timeout: options?.timeout ?? 5_000 });
      pass = true;
    } catch {
      pass = false;
    }
    return {
      name: assertionName,
      pass,
      expected,
      actual,
      message: () => `${assertionName}: expected price ${expected}, got ${actual}`,
    };
  },
});

// usage: await expect(page.getByTestId('total')).toHavePrice(1299.5);
```

# Timeouts and Dynamic Elements

## The timeout hierarchy

| Timeout | Default | Set with | Covers |
|---|---|---|---|
| Test timeout | **30 s** | `timeout` in config, `test.setTimeout()`, `test.slow()` (×3) | The whole test, including `beforeEach`/`afterEach` and fixture setup |
| Expect timeout | **5 s** | `expect: { timeout }`, per call `{ timeout }`, `expect.configure` | Each web-first assertion |
| Action timeout | **0** (no limit — bounded by the test timeout) | `use: { actionTimeout }`, per call `{ timeout }` | `click`, `fill`, ... |
| Navigation timeout | **0** (no limit) | `use: { navigationTimeout }`, per call | `goto`, `reload`, `waitForURL` ... |
| Global timeout | none | `globalTimeout` in config | The entire run (a CI safety net) |
| `beforeAll`/`afterAll` hook | Same value as the test timeout, counted separately | `test.setTimeout` inside the hook | Each hook |

```ts
export default defineConfig({
  timeout: 60_000,
  globalTimeout: 60 * 60 * 1000,
  expect: { timeout: 10_000 },
  use: { actionTimeout: 15_000, navigationTimeout: 30_000 },
});

test('generate yearly report', async ({ page }) => {
  test.slow();                        // triples this test's timeout
  // or test.setTimeout(120_000);
});
```

> [!INTERVIEW] "If a test fails with 'Test timeout of 30000ms exceeded' while an action is waiting, the action had no limit of its own. Setting a moderate `actionTimeout` makes errors point at the exact stuck step instead of the generic test timeout."

## Explicit waits that are still useful

Auto-waiting covers actions and assertions. You still need explicit waits for **events** and **network**:

```ts
await page.waitForURL('**/dashboard');                         // after a redirect chain
await page.waitForLoadState('domcontentloaded');               // rarely needed after goto
const resp = page.waitForResponse((r) => r.url().includes('/api/search') && r.ok());
await page.getByRole('searchbox').fill('laptop');
await resp;
await page.getByRole('progressbar').waitFor({ state: 'hidden' }); // spinner gone
await page.waitForFunction(() => (window as any).appReady === true); // app-level flag
```

| Wait | Status |
|---|---|
| `locator.waitFor({ state: 'visible' | 'hidden' | 'attached' | 'detached' })` | Fine, but often an `expect` is clearer |
| `page.waitForURL`, `waitForResponse`, `waitForRequest`, `waitForEvent` | Recommended for events |
| `page.waitForLoadState('networkidle')` | **Discouraged**: SPAs with polling or websockets never become idle, and it's slow |
| `page.waitForTimeout(ms)` | **Discouraged**: fixed sleep, debugging only |
| `page.waitForSelector(sel)` | **Legacy**: use locators and assertions |
| `page.waitForNavigation()` | **Deprecated**: use `waitForURL` |

## Handling dynamic elements

| Situation | Robust approach |
|---|---|
| IDs/classes generated at random (`input-3829`, `css-1x2y3z`) | Role, label or text locators; `getByTestId`; a stable attribute prefix `[id^="input-"]` only as a last resort |
| Element appears after an API call | A web-first assertion or action auto-waits; `waitForResponse` if you need the data |
| Element re-renders (React list refresh) | Locators re-resolve on every action, so no "stale element" problems. Don't cache `ElementHandle`s |
| Text changes (countdown, live price) | Assert with a regex or `toContainText`; freeze time with `page.clock` |
| Spinner or overlay blocks clicks | `await expect(spinner).toBeHidden()` before acting, or rely on the "receives events" check |
| Toast that disappears after 3 s | Assert right after the triggering action; don't wait for something else in between |
| Random popups (survey, promo) | `page.addLocatorHandler(popupLocator, handler)` handles them whenever they appear |
| Content inside lazy-loaded or infinite lists | Scroll (`scrollIntoViewIfNeeded`, `mouse.wheel`), then assert the count |
| Animations make elements "not stable" | Auto-waiting handles it; for screenshots use `animations: 'disabled'`; or ask devs for `prefers-reduced-motion` support and set `reducedMotion: 'reduce'` |

```ts
// A "Rate us" survey that pops up at random moments
await page.addLocatorHandler(page.getByRole('dialog', { name: 'Rate us' }), async (dialog) => {
  await dialog.getByRole('button', { name: 'No thanks' }).click();
});
// all later actions run normally; the handler fires whenever the dialog blocks an action
```

> [!NOTE] There is no `StaleElementReferenceException` in Playwright when you use locators. A locator is a recipe that's re-executed on each use. `ElementHandle` (from `page.$()`) *can* go stale, which is one reason it's discouraged.

## Question bank: actions, assertions and timeouts

### Beginner

### Q1. What is auto-waiting?
Before every action Playwright waits until the element is attached, visible, stable, receives events and is enabled (and editable for inputs) — depending on the action. Then it acts. This removes most explicit waits.

### Q2. Difference between `fill()` and `pressSequentially()`?
`fill` sets the whole value at once, firing an `input` event: fast, and right for most fields. `pressSequentially` types character by character with key events: use it for autocomplete, input masks and per-key handlers.

### Q3. What are the default timeouts?
Test: 30 s. Expect: 5 s. Actions and navigation: no separate limit (0), so they're bounded by the test timeout.

### Intermediate

### Q4. `toHaveText` vs `toContainText`?
`toHaveText` with a string matches the full normalised text; `toContainText` matches a substring. Both accept regexes, and arrays for lists.

### Q5. What is a soft assertion and when do you use it?
`expect.soft` records a failure but lets the test continue, and the test is still reported as failed. Use it to verify several independent fields in one pass. Don't use it before steps that depend on the result.

### Q6. Why is `expect(await el.isVisible()).toBe(true)` flaky?
`isVisible()` returns immediately with the current state and `toBe` doesn't retry. If the element appears 200 ms later, the test fails. `await expect(el).toBeVisible()` retries.

### Q7. Why is `waitForLoadState('networkidle')` discouraged?
Modern apps poll, use analytics and websockets, so the network may never be idle for 500 ms. Tests get slow or hang. Wait for the specific element, response or URL you actually need.

### Advanced

### Q8. How does Playwright decide an element is "stable"?
Its bounding box must be the same for two consecutive animation frames. Elements that animate continuously (a spinner icon) never become stable, so clicking them times out. Disable or wait out the animation.

### Q9. When is `force: true` acceptable?
When the actionability check is a false positive: for example, a styled custom checkbox where the real `<input>` is hidden under a pseudo-element. Even then, clicking the visible label is usually better. Never use it to click through overlays, because that hides real bugs.

### Q10. How would you assert that a list of 50 product names contains no duplicates?
Wait for the count with `await expect(items).toHaveCount(50)`, read the names with `allTextContents()`, then `expect(new Set(names).size).toBe(names.length)`.

### Scenario

### Q11. The "Pay" button is enabled immediately, but clicking it too early does nothing because a JavaScript handler isn't attached yet. Tests are flaky. What do you do?
This is a hydration race: the element is actionable but the app isn't ready. Options:
- Wait for a readiness signal (an API response, a specific element rendered after hydration, or an app flag via `waitForFunction`).
- Assert the result of the click with `toPass` to retry click + check.
- Best: report it to developers — real users hit this too — and ask them to keep the button disabled until it's ready.

### Q12. An action fails with "`<div class="modal-backdrop">` intercepts pointer events". How do you debug and fix it?
Open the trace to see what's covering the button. Usually a modal is closing (animation) or a cookie banner is on top. Wait for the backdrop to be hidden (`await expect(backdrop).toBeHidden()`) or close the banner (`addLocatorHandler` for random ones). Don't use `force`.

### Tricky

### Q13. Does `toBeHidden()` pass when the element doesn't exist at all?
Yes. Non-existent elements count as hidden. Use `not.toBeAttached()` or `toHaveCount(0)` if you mean "removed from the DOM".

### Q14. If `actionTimeout` is 0, can an action hang forever?
No. It's bounded by the test timeout (30 s by default), so the test fails with a test-timeout error.

### Q15. Does `textContent()` auto-wait?
It waits for the element to be attached (bounded by the timeout), but not for any particular text. The value you get is a snapshot.

> [!FOLLOWUP] "What does `test.slow()` do?" (triples the timeout for that test) - "What's the difference between `toBeAttached` and `toBeVisible`?" (in the DOM vs actually rendered and visible) - "How do you wait for an element to disappear?" (`await expect(locator).toBeHidden()` or `locator.waitFor({ state: 'detached' })`).
