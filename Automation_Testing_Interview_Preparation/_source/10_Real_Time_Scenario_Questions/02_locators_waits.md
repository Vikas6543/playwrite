# Locators & Dynamic UI

## S1. The element ID changes on every page load

**Interview question:** "The 'Save' button's id is `btn-8f3a2` today and `btn-c71d9` after the next build. Your test keeps breaking. How do you locate it?"

**What the interviewer expects:** You never use the generated part; you know the locator priority; you'd talk to developers about test IDs.

**Approach:**
1. Use what the user sees: role + accessible name.
2. If the name isn't unique, scope it to a container (form, dialog, row).
3. If there's no good accessible name, ask for a `data-testid` (cheap, stable, agreed with developers).
4. Last resort: a stable attribute fragment, e.g. `[id^="btn-"]`, combined with text.

```ts
import { test, expect } from '@playwright/test';

test('save profile', async ({ page }) => {
  await page.goto('/profile');
  const form = page.getByRole('form', { name: 'Profile' });
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved');
});
```

> [!FOLLOWUP] "And if the text is translated?" — Use `getByTestId`, or drive the test with a fixed locale. "What if developers refuse test IDs?" — Show them the flaky-failure cost; meanwhile use roles and labels, which also improve accessibility.

## S2. Twenty identical "Add to cart" buttons

**Interview question:** "A product grid has 20 'Add to cart' buttons. Add the 'Wireless Mouse' to the cart."

**What the interviewer expects:** filter by the card's content, not `nth(7)`; awareness of strict mode.

**Approach:**
1. Find the card container, then filter by product name.
2. Act on the button inside that card.
3. Assert on the outcome (cart badge), not just the click.

```ts
import { test, expect } from '@playwright/test';

test('add specific product', async ({ page }) => {
  await page.goto('/products');
  const card = page.getByTestId('product-card').filter({ hasText: 'Wireless Mouse' });
  await card.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByTestId('cart-count')).toHaveText('1');
});
```

> [!FOLLOWUP] "Why not `nth()`?" — The order changes with sorting, ads and stock. "What if two products are called 'Mouse' and 'Wireless Mouse'?" — Use an exact regex `hasText: /^Mouse$/` on the title element, or filter with `has: page.getByRole('heading', { name: 'Mouse', exact: true })`.

## S3. Strict-mode violation after a redesign

**Interview question:** "After a UI redesign, 40 tests fail with 'strict mode violation: resolved to 2 elements'. What happened, and what do you do?"

**What the interviewer expects:** you read the error (it lists the candidates); you scope rather than slap on `.first()`; you fix it once in the page object.

**Approach:**
1. Read the error: often a desktop and a mobile copy of the same nav, or a new duplicate in the header and footer.
2. Scope to the right landmark: `getByRole('navigation', { name: 'Main' })`.
3. Fix it in the page/component object; all 40 tests recover.
4. Prevent it: component objects for header and footer so the scope is built in.

```ts
import { type Page } from '@playwright/test';

export class Header {
  constructor(private readonly page: Page) {}
  private nav() { return this.page.getByRole('navigation', { name: 'Main' }); }
  async open(section: string) { await this.nav().getByRole('link', { name: section }).click(); }
}
```

> [!FOLLOWUP] "When is `.first()` acceptable?" — When order is the requirement, e.g. "the newest notification is on top".

## S4. An element inside an iframe can't be found

**Interview question:** "The card-number field isn't found, even though you can see it. The page uses a payment iframe."

**What the interviewer expects:** you recognise the iframe and use `frameLocator`/`contentFrame`; you don't need to switch contexts.

```ts
import { test, expect } from '@playwright/test';

test('pay inside iframe', async ({ page }) => {
  await page.goto('/checkout');
  const payment = page.locator('iframe[title="Secure card payment"]').contentFrame();
  await payment.getByLabel('Card number').fill('4242 4242 4242 4242');
  await payment.getByLabel('Expiry').fill('12/30');
  await payment.getByRole('button', { name: 'Pay' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
});
```

> [!FOLLOWUP] "Nested iframes?" — Chain them: `page.frameLocator('#outer').frameLocator('#inner')`. "How did you find out it was an iframe?" — The trace or the DOM inspector shows an `<iframe>` ancestor, and the locator works when run in the frame.

## S5. Shadow DOM components

**Interview question:** "The app uses web components with shadow DOM. Selenium couldn't reach those elements. What about Playwright?"

**What the interviewer expects:** you know Playwright's CSS and role locators pierce **open** shadow roots automatically; XPath doesn't; closed shadow roots are a limitation.

**Approach:**
1. Use normal locators: `getByRole`, `getByLabel` and CSS go through open shadow roots.
2. Avoid XPath, which doesn't pierce shadow DOM.
3. For closed shadow roots, ask for an open mode in test builds or test through the public API of the component.

```ts
import { test, expect } from '@playwright/test';

test('shadow dom input', async ({ page }) => {
  await page.setContent(`<user-card></user-card>
    <script>
      customElements.define('user-card', class extends HTMLElement {
        connectedCallback() {
          this.attachShadow({ mode: 'open' }).innerHTML = '<label>Name <input></label>';
        }
      });
    </script>`);
  await page.getByLabel('Name').fill('Asha');
  await expect(page.getByLabel('Name')).toHaveValue('Asha');
});
```

> [!FOLLOWUP] "How does it work?" — Playwright's selector engines traverse open shadow roots during the query.

## S6. A custom dropdown (not a `<select>`)

**Interview question:** "`selectOption` throws on the country dropdown. How do you pick 'India'?"

**What the interviewer expects:** you recognise a div/listbox-based widget; you click it open and choose by role; you handle typing-to-filter components.

```ts
import { test, expect } from '@playwright/test';

test('custom combobox', async ({ page }) => {
  await page.goto('/address');
  const country = page.getByRole('combobox', { name: 'Country' });
  await country.click();
  await country.fill('Ind');                                    // many comboboxes filter as you type
  await page.getByRole('option', { name: 'India', exact: true }).click();
  await expect(country).toHaveValue('India');
});
```

> [!FOLLOWUP] "The options render at the end of `<body>` (a portal)." — That's why you locate options from `page`, not from inside the combobox element. "No ARIA roles at all?" — Fall back to test IDs and report it as an accessibility defect.

## S7. Locating by text that contains extra whitespace or changes case

**Interview question:** "`getByText('Order Placed')` fails, but the screen clearly shows 'ORDER PLACED  ✓'."

**What the interviewer expects:** knowledge of how text matching works (substring, case-insensitive, whitespace normalisation); CSS `text-transform` doesn't change the DOM text; regex use.

**Approach:**
1. Check the DOM text in the trace or inspector: the CSS may uppercase "Order placed".
2. String matching is case-insensitive and whitespace-normalised substring matching by default; `exact: true` makes it strict.
3. Use a regex for flexible matching: `/order placed/i`.
4. Prefer asserting on a status role: `getByRole('status')`.

```ts
import { test, expect } from '@playwright/test';

test('flexible text', async ({ page }) => {
  await page.setContent('<p role="status" style="text-transform:uppercase">Order   placed ✓</p>');
  await expect(page.getByRole('status')).toHaveText(/order placed/i);
  await expect(page.getByText('order placed')).toBeVisible();
});
```

> [!FOLLOWUP] "`toHaveText` vs `toContainText`?" — Full match vs substring. Both normalise whitespace for string arguments.

## S8. Elements that appear only on hover

**Interview question:** "The 'Delete' icon appears only when you hover over a row. How do you click it?"

**What the interviewer expects:** hover first; scope to the row; don't use `force`; awareness of touch devices.

```ts
import { test, expect } from '@playwright/test';

test('hover to reveal', async ({ page }) => {
  await page.goto('/users');
  const row = page.getByRole('row', { name: /Ravi Kumar/ });
  await row.hover();
  await row.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(row).toHaveCount(0);
});
```

> [!FOLLOWUP] "On mobile there's no hover." — Test the touch alternative (long-press menu or visible actions) in the mobile project. That's also a UX question worth raising.

## S9. Migrating XPath-heavy Selenium locators

**Interview question:** "You're migrating 300 Selenium tests with locators like `//div[3]/table/tbody/tr[2]/td[5]/a`. How do you approach it?"

**What the interviewer expects:** a plan, not a big-bang rewrite; locator strategy; page objects; measured progress.

**Approach:**
1. Start with the critical journeys; write them fresh with Playwright idioms instead of translating line by line.
2. Replace positional XPath with roles and labels, `filter()` and chaining; ask for test IDs where needed.
3. Centralise locators in page and component objects from day one.
4. Run old and new suites in parallel for a few sprints, then retire the Selenium tests by area.
5. Track metrics: run time, flaky rate, lines of code.

> [!FOLLOWUP] "Is there a converter?" — Codegen helps record new flows. Mechanical translation keeps bad locators, so I'd rather rewrite the critical paths. "What about keeping XPath temporarily?" — Acceptable for legacy pages without roles, marked with a TODO and a ticket.

# Waits, Timing & Flakiness

## S10. The test passes locally but fails in CI with a timeout

**Interview question:** "`locator.click: Timeout 30000ms exceeded` — only in CI, about 20% of runs."

**What the interviewer expects:** the trace first; consideration of CI differences; the real condition instead of more time.

**Approach:**
1. Download the trace artifact; open the failing step's DOM snapshot and the action log.
2. Look for an overlay intercepting the click, a disabled element, slow API calls, or a different page (an error or login redirect).
3. Compare with CI: headless, slower CPU, fewer resources, a different viewport, environment data.
4. Fix the condition (wait for the overlay to be hidden or the response to arrive), not with `waitForTimeout`.
5. Prevent: `trace: 'on-first-retry'`, the flaky report, and raise slow APIs with developers.

```ts
import { test, expect } from '@playwright/test';

test('checkout button after cart loads', async ({ page }) => {
  const cartLoaded = page.waitForResponse((r) => r.url().includes('/api/cart') && r.ok());
  await page.goto('/cart');
  await cartLoaded;
  await expect(page.getByTestId('loading-overlay')).toBeHidden();
  await page.getByRole('button', { name: 'Checkout' }).click();
});
```

> [!FOLLOWUP] "Would you increase the timeout?" — Only if the operation is legitimately slow (e.g. report generation), with `test.slow()` and a comment, never as the default fix.

## S11. Asserting on a toast that disappears quickly

**Interview question:** "The 'Saved successfully' toast is visible for 2 seconds. Your assertion sometimes misses it."

**What the interviewer expects:** assert immediately after the triggering action; no intermediate waits; alternative verification.

**Approach:**
1. Assert right after the click with a web-first assertion, which polls quickly.
2. Don't put other slow steps between the click and the assertion.
3. If it's still unreliable, also verify the persistent result (the reloaded data, or the API response).
4. For deterministic tests, ask for a longer toast duration in test builds, or control timers with `page.clock`.

```ts
import { test, expect } from '@playwright/test';

test('toast appears', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toHaveText('Saved successfully');
});
```

> [!FOLLOWUP] "How would you verify the toast's auto-dismiss time?" — `page.clock.install()`, trigger the toast, `clock.runFor(2000)`, then assert that it's hidden.

## S12. A spinner sometimes doesn't appear at all

**Interview question:** "Your test waits for the spinner to appear and then disappear. On fast runs the spinner never shows, and the test fails."

**What the interviewer expects:** you don't wait for transient states; you wait for the end state.

**Approach:**
1. Remove "wait for the spinner to be visible": it's a race you can lose.
2. Wait for the final state: the data row or heading is visible, or the spinner is hidden (which passes if it never appeared).
3. If the spinner itself is under test, slow the API with `page.route` to make it deterministic.

```ts
import { test, expect } from '@playwright/test';

test('wait for end state', async ({ page }) => {
  await page.goto('/reports');
  await expect(page.getByRole('progressbar')).toBeHidden();   // OK even if it never appeared
  await expect(page.getByRole('table')).toBeVisible();
});
```

> [!FOLLOWUP] "How do you test the spinner itself?" — Delay the response in a route handler, assert that it's visible, then release the response and assert that it's hidden.

## S13. A click "does nothing" because the page isn't hydrated yet

**Interview question:** "The 'Login' button is visible and enabled, Playwright clicks it, but nothing happens in about 10% of runs."

**What the interviewer expects:** you identify the hydration race in SSR apps; it's partly a product issue; you have a reliable wait or retry strategy.

**Approach:**
1. Confirm with the trace: the click happened, but no request was sent and no state changed.
2. Wait for an app-ready signal: a hydration marker, the network call that initialises the app, or `waitForFunction`.
3. Alternatively, retry the action together with its outcome check using `toPass`.
4. Raise it with developers: real users with slow devices hit this too. Suggest disabling the button until hydrated.

```ts
import { test, expect } from '@playwright/test';

test('login after hydration', async ({ page }) => {
  await page.goto('/login');
  await expect(async () => {
    await page.getByRole('button', { name: 'Login' }).click();
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 1000 });   // validation message proves the JS handler ran
  }).toPass({ timeout: 10_000 });
});
```

> [!FOLLOWUP] "Isn't `toPass` hiding a bug?" — It's a mitigation. The bug report to developers is part of the answer.

## S14. Test data loads asynchronously and the count is wrong

**Interview question:** "`const n = await rows.count(); expect(n).toBe(10)` sometimes gets 0 or 3."

**What the interviewer expects:** `count()` is a snapshot; use `toHaveCount`.

```ts
import { test, expect } from '@playwright/test';

test('rows loaded', async ({ page }) => {
  await page.goto('/orders');
  await expect(page.getByRole('row').filter({ has: page.getByRole('cell') })).toHaveCount(10);
});
```

> [!FOLLOWUP] "What other methods don't wait?" — `isVisible()`, `allTextContents()`, `all()`, `textContent()` (it only waits for attachment).

## S15. Animations make elements "not stable"

**Interview question:** "Clicks on a sliding side panel fail with 'element is not stable'."

**What the interviewer expects:** you understand the stability check; you wait for the animation to finish; you know about reduced motion.

**Approach:**
1. Auto-waiting already waits for stability, so if it times out, the animation is infinite or very long.
2. Wait for the end state of the panel (e.g. `toBeInViewport()` or the `aria-expanded` attribute).
3. Use `reducedMotion: 'reduce'` if the app honours it, or disable animations in test builds.
4. Infinite animations on clickable elements are worth reporting.

```ts
import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('panel action', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Filters' }).click();
  const panel = page.getByRole('complementary', { name: 'Filters' });
  await expect(panel).toBeInViewport();
  await panel.getByRole('checkbox', { name: 'Only active' }).check();
});
```

> [!FOLLOWUP] "What does 'stable' mean exactly?" — The same bounding box for two consecutive animation frames.

## S16. A test fails only when the whole suite runs

**Interview question:** "`edit-profile.spec.ts` passes alone and fails in the full run."

**What the interviewer expects:** test interdependence and shared data as suspects; a reproduction strategy; isolation.

**Approach:**
1. Check what the test shares: the same user account, records, feature flags, `beforeAll` state.
2. Reproduce by running it with neighbouring files and the same worker count; check `testInfo.workerIndex` and the order.
3. Give it its own data (create a user per test via an API fixture) and remove order assumptions.
4. Prevent: a code review rule — no shared mutable accounts; unique data per test.

> [!FOLLOWUP] "Could it be the app?" — Yes. For example a cache keyed by user, or rate limiting. The trace and server logs tell you.

## S17. `waitForLoadState('networkidle')` makes tests hang

**Interview question:** "A teammate added `networkidle` everywhere 'to be safe'. Now some tests hang until timeout."

**What the interviewer expects:** why `networkidle` is unreliable in modern apps; the better pattern.

**Approach:**
1. Explain: analytics, polling, websockets and long-polling keep the network busy, so it's never idle.
2. Replace each usage with the specific condition the next step needs (an element, a response or the URL).
3. Add an `eslint-plugin-playwright` rule (`no-networkidle`) to prevent it.

> [!FOLLOWUP] "Is it ever OK?" — For static sites in a one-off script, maybe. Not in a suite.

## S18. Clicking a button opens a new tab, sometimes missed

**Interview question:** "Your test clicks 'Download invoice' (which opens a new tab) and then waits for the new page — but sometimes it times out."

**What the interviewer expects:** start listening before the action.

```ts
import { test, expect } from '@playwright/test';

test('invoice tab', async ({ page }) => {
  await page.goto('/orders/42');
  const popupPromise = page.waitForEvent('popup');            // 1. listen first
  await page.getByRole('link', { name: 'Download invoice' }).click();   // 2. act
  const invoice = await popupPromise;                         // 3. await
  await expect(invoice).toHaveURL(/invoice/);
});
```

> [!FOLLOWUP] "And for downloads?" — The same pattern with `page.waitForEvent('download')`.
