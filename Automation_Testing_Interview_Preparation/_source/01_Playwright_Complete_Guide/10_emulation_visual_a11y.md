# Emulation and Cross-browser Testing

## Device emulation

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'pixel', use: { ...devices['Pixel 7'] } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    { name: 'ipad-landscape', use: { ...devices['iPad Pro 11 landscape'] } },
  ],
});
```

A device descriptor sets `userAgent`, `viewport`, `deviceScaleFactor`, `isMobile`, `hasTouch` and `defaultBrowserType`. The iPhone descriptors run in **WebKit**, and Android devices in **Chromium**.

> [!WARNING] Emulation isn't a real device. It doesn't catch real-device issues such as iOS Safari quirks under memory pressure, real touch hardware, or OS keyboards. For those, use a device cloud (BrowserStack, Sauce Labs, LambdaTest) or real devices. Emulation is great for responsive layout and mobile-specific UI logic.

## Context options for emulation

```ts
test.use({
  viewport: { width: 375, height: 812 },
  locale: 'de-DE',
  timezoneId: 'Europe/Berlin',
  colorScheme: 'dark',
  reducedMotion: 'reduce',
  geolocation: { latitude: 12.9716, longitude: 77.5946 },     // Bengaluru
  permissions: ['geolocation'],
  javaScriptEnabled: true,
  offline: false,
});

test('store locator shows nearby stores', async ({ page, context }) => {
  await page.goto('/stores');
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByTestId('store').first()).toContainText('Bengaluru');

  await context.setGeolocation({ latitude: 19.076, longitude: 72.8777 });  // move to Mumbai
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByTestId('store').first()).toContainText('Mumbai');
});

test('price is formatted for Germany', async ({ page }) => {
  await page.goto('/product/1');
  await expect(page.getByTestId('price')).toHaveText('1.299,00 €');
});
```

| Option | Use case |
|---|---|
| `viewport`, `page.setViewportSize()` | Responsive breakpoints (hamburger menu below 768 px) |
| `locale`, `timezoneId` | Number, date and currency formats; time-zone bugs |
| `geolocation` + `permissions` | Maps, store locators, delivery availability |
| `colorScheme` | Dark-mode visual tests |
| `reducedMotion` | Disable animations, if the app supports it |
| `offline`, `context.setOffline()` | Offline banners, PWA behaviour |
| `permissions` (`'notifications'`, `'clipboard-read'`, ...) | Pre-grant permissions instead of handling prompts; `context.grantPermissions()` / `clearPermissions()` |
| `userAgent` | Server-side device detection |

## Controlling time: page.clock

```ts
test('session-timeout warning appears after 14 minutes', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-14T10:00:00') });
  await page.goto('/dashboard');
  await page.clock.fastForward('14:00');                 // mm:ss
  await expect(page.getByRole('dialog', { name: 'Session expiring' })).toBeVisible();
});

test('shows the correct greeting in the morning', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-14T08:30:00'));
  await page.goto('/');
  await expect(page.getByRole('heading')).toHaveText('Good morning');
});
```

| Method | Effect |
|---|---|
| `clock.install({ time })` | Takes control of `Date`, timers and `performance.now`, so time can be advanced manually |
| `clock.fastForward(ms or 'mm:ss')` | Jumps ahead, firing due timers once (like a laptop lid opened later) |
| `clock.runFor(ms)` | Advances time, firing every timer along the way |
| `clock.setFixedTime(date)` | `Date.now()` always returns this time; timers keep running |
| `clock.pauseAt(date)` / `resume()` | Freeze and unfreeze time |

> [!INTERVIEW] "Before `page.clock` (1.45), we'd wait 15 real minutes or ask for a test hook to shorten timeouts. Now a session-timeout test takes seconds."

## Cross-browser strategy

| Engine | Browsers it represents | Notes |
|---|---|---|
| Chromium | Chrome, Edge, Opera, Samsung Internet | `channel: 'chrome'` / `'msedge'` runs the branded browser |
| Firefox | Firefox | Patched Playwright build |
| WebKit | Safari (macOS, iOS) | Playwright's WebKit build, close to Safari's engine but not identical to the shipped Safari |

A practical policy:
- Run the **full** suite on Chromium for every PR.
- Run smoke tests on Firefox and WebKit for every PR, and the full suite on them nightly.
- Prioritise browsers using real traffic analytics: if 35% of users are on iOS Safari, WebKit and mobile projects matter.
- Use `test.skip(browserName === 'firefox', 'Feature not supported')` only with a reason and a ticket.

# Visual and Accessibility Testing

## Visual regression with toHaveScreenshot

```ts
test('pricing page looks right', async ({ page }) => {
  await page.goto('/pricing');
  await expect(page).toHaveScreenshot('pricing.png', { fullPage: true });
});

test('product card is stable', async ({ page }) => {
  await page.goto('/products/42');
  await expect(page.getByTestId('product-card')).toHaveScreenshot({
    mask: [page.getByTestId('live-stock-count'), page.locator('.ad-slot')],  // hide dynamic parts
    maxDiffPixelRatio: 0.01,
    animations: 'disabled',
  });
});
```

How it works:
1. On the first run there's no baseline. The test fails and writes the actual screenshot as the new baseline. Review and commit it.
2. On later runs, Playwright takes screenshots until two consecutive ones are identical (the page is stable), then compares against the baseline.
3. If they differ beyond the threshold, the test fails, and the report shows **expected / actual / diff** images.
4. After an intended UI change, run `npx playwright test --update-snapshots` (`-u`), review the new images and commit them.

| Option | Purpose |
|---|---|
| `mask: [locators]` | Cover dynamic regions (dates, ads, avatars) with a box |
| `maskColor` | Colour of the mask |
| `maxDiffPixels` / `maxDiffPixelRatio` | Allowed number or ratio of different pixels |
| `threshold` | Per-pixel colour difference tolerance (0–1, default 0.2) |
| `animations: 'disabled'` | Stops CSS animations and transitions |
| `caret: 'hide'` | Hides the blinking text cursor (the default) |
| `fullPage` | The whole scrollable page |
| `stylePath` | Injects CSS for the screenshot only (e.g. hide a chat widget) |
| `scale: 'css'` | Consistent size across device pixel ratios |

> [!WARNING] Baselines are **per browser and per OS**: the file name includes the project and platform (`pricing-chromium-linux.png`). Fonts render differently on Windows, macOS and Linux. Generate and compare baselines in the **same environment** — usually the official Playwright Docker image in CI — or developers on other OSes get false failures.

### Making visual tests stable

- Mock or freeze dynamic data: `page.route` for data, `page.clock.setFixedTime` for dates.
- Mask what can't be controlled, and disable animations.
- Wait for fonts and images: Playwright waits for the screenshot to be stable, but lazy images may need scrolling first.
- Prefer **component-level** screenshots of stable regions over giant full-page ones.
- Keep visual tests a separate, smaller suite (e.g. a `visual` project), not every functional test.

| `toHaveScreenshot()` | `page.screenshot()` |
|---|---|
| An assertion: compares with a baseline and retries until stable | Just captures an image |
| Fails the test on differences | For reports, debugging, attachments |

## ARIA snapshots

```ts
await expect(page.getByRole('navigation', { name: 'Main' })).toMatchAriaSnapshot(`
  - navigation "Main":
    - link "Home"
    - link "Products"
    - link /Cart \\(\\d+\\)/
`);
```

ARIA snapshots (1.49+) compare the **accessibility tree** (roles, names, structure) against a YAML template. Regex values handle dynamic text. They catch structural regressions, are less brittle than pixel comparisons, and double as an accessibility check. You can generate the YAML with codegen or from the trace viewer.

## Automated accessibility checks with axe-core

```ts
import AxeBuilder from '@axe-core/playwright';      // separate package, from the axe-core team

test('checkout page has no detectable WCAG A/AA violations', async ({ page }) => {
  await page.goto('/checkout');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('#third-party-chat')
    .analyze();

  expect(results.violations).toEqual([]);
});
```

| Automated checks find | Automated checks can't judge |
|---|---|
| Missing alt text, missing form labels | Whether the alt text is *meaningful* |
| Insufficient colour contrast | Logical reading and focus order |
| Invalid ARIA attributes, duplicate IDs | Whether a screen-reader user can actually complete the task |
| Missing page language, empty buttons or links | Captions quality, cognitive load |

Automated tools catch a sizeable part of WCAG issues, but not all. Combine them with keyboard-only checks in tests:

```ts
test('the login form is usable with the keyboard only', async ({ page }) => {
  await page.goto('/login');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Email')).toBeFocused();
  await page.keyboard.type('asha@test.com');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Password')).toBeFocused();
  await page.keyboard.type('Secret#123');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/dashboard/);
});
```

> [!TIP] Role-based locators (`getByRole`, `getByLabel`) are themselves a light accessibility test: if you can't find the button by role and name, neither can a screen reader.

## Question bank: emulation, visual and accessibility

### Beginner

### Q1. How do you test a mobile view in Playwright?
Use a device descriptor in a project (`use: { ...devices['iPhone 15'] }`) or set `viewport`, `isMobile` and `hasTouch`. Remember that it's emulation, not a real device.

### Q2. How do you create or update visual baselines?
Run the test once and it writes the missing baseline. After intended changes, run `npx playwright test --update-snapshots`, review the images and commit them.

### Intermediate

### Q3. How do you prevent dynamic content from breaking visual tests?
Mask it (`mask: [...]`), mock its data with `page.route`, freeze time with `page.clock`, disable animations, and use a small tolerance (`maxDiffPixelRatio`).

### Q4. Visual tests pass locally on Windows but fail on the Linux CI. Why?
Baselines are OS-specific because font rendering and anti-aliasing differ. Generate baselines in the same environment as CI, typically the Playwright Docker image, and run visual tests only there.

### Q5. How do you test a feature that depends on the user's location?
Set `geolocation` and grant the `'geolocation'` permission in the context options. Change the location mid-test with `context.setGeolocation()`.

### Advanced

### Q6. How would you test a "session expires after 15 minutes of inactivity" feature?
`page.clock.install()` before loading the page, then `page.clock.fastForward('15:00')`, and assert the logout or warning. For server-side expiry, mock the API response that signals expiry, or use a test environment with a short session lifetime.

### Q7. What can automated accessibility testing not catch?
Meaningfulness of labels and alt text, logical focus order, screen-reader usability, and content clarity. Automated scans are a baseline; manual checks with screen readers and keyboards are still needed for conformance.

### Scenario

### Q8. Your product team wants every page checked visually on 3 browsers and 4 viewports. What do you advise?
That's 12 baselines per page, with heavy maintenance. Instead:
- Prioritise key pages and components.
- Use component-level screenshots.
- Run visual tests on one browser engine plus mobile.
- Rely on functional tests for the other browsers.
- Use ARIA snapshots for structure.
- Review the diff noise over a few weeks before expanding.

### Q9. A test fails only on WebKit: a date picker shows the wrong format. How do you approach it?
Check whether the input is a native `type="date"`, which renders differently per browser. Check `locale` and `timezoneId` in the context. Reproduce headed in WebKit with the trace. If it's a real Safari bug, report it with evidence. If it's a test assumption, assert the value (`toHaveValue('2026-03-14')`) instead of the displayed text.

### Tricky

### Q10. Does emulating "iPhone 15" in Chromium give you Safari behaviour?
No. The iPhone descriptors default to WebKit for that reason. Chromium with an iPhone viewport and user agent is just Chrome with a small screen.

### Q11. Is a passing axe scan proof that a page is accessible?
No. It only proves that no automatically detectable violations were found.

> [!FOLLOWUP] "Snapshot vs visual testing?" (`toMatchSnapshot` compares text or binary values; `toHaveScreenshot` compares rendered pixels; `toMatchAriaSnapshot` compares the accessibility tree) - "How do you test dark mode?" (`colorScheme: 'dark'` plus screenshots, or assert CSS with `toHaveCSS`) - "How do you test print styles?" (`page.emulateMedia({ media: 'print' })`).
