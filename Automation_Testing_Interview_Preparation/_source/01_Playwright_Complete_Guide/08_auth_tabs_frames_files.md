# Authentication

Logging in through the UI before every test is slow and makes every test depend on the login page. Playwright's answer is to **log in once, save the browser state, and reuse it**.

## storageState: what's saved

`context.storageState()` captures **cookies**, **localStorage** and (optionally, 1.51+) **IndexedDB** for all origins. A new context created with that state starts out already logged in.

| Saved | Not saved |
|---|---|
| Cookies (incl. HttpOnly session cookies) | **sessionStorage** (it's per-tab) |
| localStorage | In-memory app state |
| IndexedDB with `storageState({ indexedDB: true })` | Server-side session expiry: the state can go stale |

## The setup-project pattern (recommended)

```ts
// tests/auth.setup.ts
import { test as setup, expect } from '@playwright/test';

const userFile = 'playwright/.auth/user.json';

setup('authenticate as standard user', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(process.env.USER_EMAIL!);
  await page.getByLabel('Password').fill(process.env.USER_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible(); // wait until really logged in
  await page.context().storageState({ path: userFile });
});
```

```ts
// playwright.config.ts (excerpt)
projects: [
  { name: 'setup', testMatch: /.*\.setup\.ts/ },
  {
    name: 'chromium',
    use: { ...devices['Desktop Chrome'], storageState: 'playwright/.auth/user.json' },
    dependencies: ['setup'],
  },
],
```

```mermaid
flowchart LR
  S["setup project: log in once, save user.json"] --> C["chromium project: every context loads user.json"]
  S --> F["firefox project: every context loads user.json"]
```

> [!WARNING] Add `playwright/.auth/` to `.gitignore`. The file holds real session cookies.

## Faster: log in through the API

```ts
setup('authenticate via API', async ({ request }) => {
  const res = await request.post('/api/auth/login', {
    data: { email: process.env.USER_EMAIL, password: process.env.USER_PASSWORD },
  });
  expect(res.ok()).toBeTruthy();
  // the request context stored the Set-Cookie response; save it in the same format
  await request.storageState({ path: 'playwright/.auth/user.json' });
});
```

If the app keeps its token in localStorage rather than a cookie, log in through the UI once (as above), or write the token into localStorage with `page.evaluate` and then save the state.

## Multiple roles

```ts
// auth.setup.ts: one setup test per role
for (const role of ['admin', 'manager', 'viewer'] as const) {
  setup(`login as ${role}`, async ({ page }) => {
    await loginAs(page, role);                                   // your helper
    await page.context().storageState({ path: `playwright/.auth/${role}.json` });
  });
}

// in a spec: choose the role per file or describe block
test.describe('admin settings', () => {
  test.use({ storageState: 'playwright/.auth/admin.json' });
  test('can change roles', async ({ page }) => { /* ... */ });
});

// two roles in ONE test (e.g. a manager approves what a viewer requested)
test('manager approves leave request', async ({ browser }) => {
  const viewerCtx = await browser.newContext({ storageState: 'playwright/.auth/viewer.json' });
  const managerCtx = await browser.newContext({ storageState: 'playwright/.auth/manager.json' });
  const viewer = await viewerCtx.newPage();
  const manager = await managerCtx.newPage();
  // ... viewer submits, manager approves, viewer sees "Approved"
  await viewerCtx.close();
  await managerCtx.close();
});

// a test that must start logged OUT
test.use({ storageState: { cookies: [], origins: [] } });
```

## Special login cases

| Case | Approach |
|---|---|
| sessionStorage-based login | Save `sessionStorage` with `page.evaluate`, restore it with `context.addInitScript` |
| HTTP basic auth | `use: { httpCredentials: { username, password } }` |
| OTP / 2FA | A test-only bypass or fixed OTP in lower environments; generate a TOTP from a shared secret; read the OTP from a test mailbox/SMS API. Never automate around real users' 2FA |
| CAPTCHA | Can't (and shouldn't) be automated. Ask for a test key or a disabled CAPTCHA in test environments |
| SSO (Okta, Azure AD) | Log in once in setup through the IdP page and save the state; or use the IdP's API/test tenant to get tokens |
| Session expires mid-run | Make the setup re-run per run (not cached across days); keep runs shorter than the session lifetime |
| Tests mutate account state (e.g. change password) | Give those tests their **own** account instead of the shared state |

> [!INTERVIEW] "We log in once per role in a setup project and reuse `storageState`. That cut our run time by about a third, and login failures show up as one clear setup failure instead of 300 red tests."

# Tabs, Frames, Dialogs and Files

## New tabs and popups

```ts
// link with target="_blank" or window.open
const popupPromise = page.waitForEvent('popup');
await page.getByRole('link', { name: 'View invoice' }).click();
const invoice = await popupPromise;
await invoice.waitForLoadState();
await expect(invoice).toHaveTitle(/Invoice/);
await invoice.close();

// any new page in the context, including ones not opened by this page
const pagePromise = context.waitForEvent('page');
await page.getByRole('button', { name: 'Open report' }).click();
const report = await pagePromise;

// list and switch between open pages
const pages = context.pages();
await pages[0].bringToFront();
```

| | `page.waitForEvent('popup')` | `context.waitForEvent('page')` |
|---|---|---|
| Fires for | Pages opened **by this page** | **Any** new page in the context |
| Typical use | `target=_blank` links, `window.open` | When you don't know which page opens it |

> [!TIP] Always create the wait promise **before** the click, then await it after. If you click first, the event can fire before you start listening.

## iframes

```ts
// modern: get a FrameLocator from a locator (1.43+)
const payment = page.locator('iframe[title="Secure payment"]').contentFrame();
await payment.getByLabel('Card number').fill('4242 4242 4242 4242');
await payment.getByRole('button', { name: 'Pay' }).click();

// equivalent, and very common in existing code
const frame = page.frameLocator('#payment-frame');
await frame.getByLabel('CVV').fill('123');

// nested frames: chain them
const inner = page.frameLocator('#outer').frameLocator('#inner');
await expect(inner.getByText('Verified')).toBeVisible();
```

| API | Returns | Notes |
|---|---|---|
| `locator.contentFrame()` | `FrameLocator` | Locator-first style, auto-waiting |
| `page.frameLocator(selector)` | `FrameLocator` | Same, starting from a selector |
| `frameLocator.owner()` | `Locator` for the `<iframe>` element | To assert on the iframe itself |
| `page.frame({ name })`, `page.frames()` | `Frame` objects | Lower-level; no auto-waiting for the frame to appear |

> [!INTERVIEW] "In Selenium you `switchTo().frame()` and must switch back. In Playwright there's no switching: a `FrameLocator` scopes locators into the frame, and the page stays usable at the same time."

Cross-origin iframes (e.g. Stripe or PayPal widgets) work the same way, because Playwright drives the browser below the same-origin policy.

## Dialogs: alert, confirm, prompt, beforeunload

By default Playwright **auto-dismisses** dialogs (alert: OK, confirm: Cancel, prompt: Cancel). To handle one yourself, register a listener **before** the action that triggers it:

```ts
page.once('dialog', async (dialog) => {
  expect(dialog.type()).toBe('confirm');
  expect(dialog.message()).toBe('Delete this employee?');
  await dialog.accept();                          // or dialog.dismiss()
});
await page.getByRole('button', { name: 'Delete' }).click();

// prompt with input
page.once('dialog', (dialog) => dialog.accept('New folder name'));
await page.getByRole('button', { name: 'Rename' }).click();
```

> [!WARNING] A `page.on('dialog')` listener **must** accept or dismiss the dialog. If it doesn't, the page stays blocked and the action that triggered the dialog hangs. Use `page.once` for a single expected dialog so the listener doesn't leak into later steps.

Custom HTML modals (a `<div role="dialog">`) aren't browser dialogs. Treat them like normal elements: `page.getByRole('dialog')`.

## File upload

```ts
// standard <input type="file">
await page.getByLabel('Upload resume').setInputFiles('test-data/resume.pdf');
await page.getByLabel('Attachments').setInputFiles(['a.png', 'b.png']);   // multiple
await page.getByLabel('Upload resume').setInputFiles([]);                 // clear

// a file created in memory (no fixture file needed)
await page.getByLabel('Upload CSV').setInputFiles({
  name: 'employees.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from('name,dept\nAsha,QA\nRavi,Dev'),
});

// a custom button that opens the OS file picker, with no visible input
const chooserPromise = page.waitForEvent('filechooser');
await page.getByRole('button', { name: 'Browse files' }).click();
const chooser = await chooserPromise;
await chooser.setFiles('test-data/photo.jpg');
```

Drag-and-drop upload zones usually also contain a hidden `<input type="file">`, so `setInputFiles` on it is the simplest approach.

## File download

```ts
import fs from 'node:fs';

const downloadPromise = page.waitForEvent('download');
await page.getByRole('button', { name: 'Export to CSV' }).click();
const download = await downloadPromise;

expect(download.suggestedFilename()).toMatch(/^employees_\d{8}\.csv$/);
const filePath = test.info().outputPath(download.suggestedFilename());
await download.saveAs(filePath);

const content = fs.readFileSync(filePath, 'utf-8');
expect(content.split('\n')[0]).toBe('id,name,department');
```

Downloads are deleted when the context closes, so save them (`saveAs`) if you need to inspect them. For PDFs and Excel files, parse them with a library or verify the API response that generates them.

## Question bank: authentication, tabs, frames, dialogs, files

### Beginner

### Q1. How do you avoid logging in before every test?
Log in once (in a setup project), save `context.storageState()` to a file, and set `storageState` in the config so every context starts authenticated.

### Q2. How do you handle a link that opens a new tab?
`const p = page.waitForEvent('popup'); await link.click(); const newTab = await p;`, then work with `newTab` like any page.

### Q3. How do you upload a file?
`await locator.setInputFiles('path/to/file')` on the `<input type="file">`. For custom pickers, use the `filechooser` event.

### Intermediate

### Q4. What doesn't `storageState` capture?
sessionStorage, in-memory state, and anything bound to the server session's lifetime. IndexedDB is included only with `indexedDB: true` (1.51+).

### Q5. What happens to a JavaScript alert if you don't handle it?
Playwright auto-dismisses it, so the test continues. If you added a `dialog` listener, you **must** accept or dismiss it yourself.

### Q6. How do you interact with an element inside an iframe?
Get a `FrameLocator` with `page.frameLocator('#id')` or `page.locator('iframe').contentFrame()`, and chain normal locators from it. No context switching is needed.

### Advanced

### Q7. How do you test a workflow with two different users interacting (chat, approvals)?
Create two contexts from the `browser` fixture, each with its own `storageState`, open a page in each, and drive them alternately in the same test. Contexts are isolated, like two separate browser profiles.

### Q8. How would you verify the contents of a downloaded CSV?
Wait for the `download` event while clicking Export, `saveAs` into `testInfo.outputPath()`, read it with `fs`, then assert the header and rows (or parse it with a CSV library).

### Scenario

### Q9. Your suite starts failing at random after about 40 minutes with redirects to the login page. What's happening?
The saved session expired, or a test logged the shared user out or changed the password, which invalidated the session for everyone. Fixes:
- Re-run auth setup each run.
- Keep runs shorter than the token lifetime, or ask for longer test-env sessions.
- Isolate tests that log out or change credentials onto their own accounts.

### Q10. The login uses OTP by SMS. How do you automate tests behind it?
Options:
- a test-environment OTP bypass or fixed code;
- a test phone/SMS provider API that the test reads the code from;
- a TOTP secret for authenticator-based 2FA (generate the code in the test).

Then log in once in setup and reuse the state. Keep a small number of tests that exercise the real OTP flow where possible.

### Tricky

### Q11. Does `page.waitForEvent('popup')` catch a new page opened from a different page in the same context?
No — `popup` only fires on the opener page. Use `context.waitForEvent('page')`.

### Q12. Can Playwright automate a cross-origin iframe (e.g. a payment provider)?
Yes. It isn't limited by the same-origin policy that restricts page JavaScript. Whether you *should* depends on the provider: many offer test modes and test cards specifically for this.

> [!FOLLOWUP] "How do you test 'Remember me'?" (log in with it checked, save state, open a new context with that state after clearing session cookies, or inspect cookie expiry with `context.cookies()`) - "How do you handle the 'Leave site?' beforeunload dialog?" (listen for a dialog of type `beforeunload` when closing with `page.close({ runBeforeUnload: true })`) - "How do you download a file without clicking?" (call the export endpoint with `request.get` and assert on the body).
