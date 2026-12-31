import { test as base, expect, type Route } from '@playwright/test';
import { LoginPage } from './login.page';

const LOGIN_API = '**/auth/login';
const TRACKERS = /google-analytics|analytics\.google|googletagmanager|doubleclick|facebook|linkedin|licdn|google\.com\/(rmkt|ccm)/;
// Made-up values: example.com is reserved, so this can never be a real account.
const FAKE_USER = 'no.such.user@example.com';
const FAKE_PASSWORD = 'Invalid#12345';

const test = base.extend<{ login: LoginPage }>({
  login: async ({ page }, use) => {
    await page.route(TRACKERS, r => r.abort()); // keep test traffic out of analytics
    const login = new LoginPage(page);
    await login.open();
    await use(login);
  },
});

/** Answers the login call locally, so the real server is not hit. Returns the captured requests. */
async function mockLogin(login: LoginPage, status: number, body: object, delay = 0) {
  const calls: { method: string; url: string; body: string | null }[] = [];
  await login.page.route(LOGIN_API, async (route: Route) => {
    const req = route.request();
    if (req.method() === 'POST') calls.push({ method: 'POST', url: req.url(), body: req.postData() });
    if (delay) await new Promise(r => setTimeout(r, delay));
    await route.fulfill({
      status,
      json: body,
      headers: {
        'access-control-allow-origin': new URL(login.page.url()).origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': '*, content-type, authorization',
      },
    });
  });
  return calls;
}

test.describe('Page content', () => {
  test('shows the login form', async ({ login }) => {
    await expect(login.page).toHaveTitle(/Log in to your Personal Account/);
    await expect(login.username).toBeVisible();
    await expect(login.username).toBeEditable();
    await expect(login.password).toBeEditable();
    await expect(login.signIn).toBeEnabled();
    await expect(login.signIn).toHaveText('Sign In');
  });

  test('password is masked and fields support autofill', async ({ login }) => {
    await expect(login.password).toHaveAttribute('type', 'password');
    await expect(login.password).toHaveAttribute('autocomplete', 'current-password');
    await expect(login.username).toHaveAttribute('type', 'email');
  });

  test('labels are linked to their fields', async ({ login }) => {
    await expect(login.page.getByLabel('Username')).toHaveAttribute('id', 'username');
    await expect(login.page.getByLabel('Password', { exact: true })).toHaveAttribute('id', 'password');
  });

  test('Tab moves from username to password', async ({ login }) => {
    await login.username.focus();
    await login.page.keyboard.press('Tab');
    await expect(login.password).toBeFocused();
  });

  test('fits a mobile screen without sideways scrolling', async ({ login }) => {
    await login.page.setViewportSize({ width: 375, height: 812 });
    await expect(login.signIn).toBeVisible();
    const overflow = await login.page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('Field validation (nothing is sent to the server)', () => {
  const cases = [
    { name: 'both fields empty', user: '', pass: '', field: 'username', reason: 'missing' },
    { name: 'username empty', user: '', pass: FAKE_PASSWORD, field: 'username', reason: 'missing' },
    { name: 'password empty', user: FAKE_USER, pass: '', field: 'password', reason: 'missing' },
    { name: 'email without @', user: 'plainuser', pass: FAKE_PASSWORD, field: 'username', reason: 'badFormat' },
    { name: 'email without domain', user: 'user@', pass: FAKE_PASSWORD, field: 'username', reason: 'badFormat' },
    { name: 'email with a space', user: 'us er@example.com', pass: FAKE_PASSWORD, field: 'username', reason: 'badFormat' },
    { name: 'SQL injection text', user: "' OR 1=1 --", pass: FAKE_PASSWORD, field: 'username', reason: 'badFormat' },
  ] as const;

  for (const c of cases) {
    test(`blocks submit: ${c.name}`, async ({ login }) => {
      const calls = await mockLogin(login, 400, { message: 'mock' });
      // Leave empty fields untouched, as a user who skips them would.
      if (c.user) await login.username.fill(c.user);
      if (c.pass) await login.password.fill(c.pass);
      await login.signIn.click();
      await expect(login[c.field]).toBeFocused();
      expect((await login.validity(login[c.field]))[c.reason]).toBe(true);
      await login.page.waitForTimeout(500); // give a wrong request time to appear
      expect(calls).toHaveLength(0);
    });
  }
});

test.describe('Inline error messages', () => {
  test('leaving the password empty shows "Please enter password"', async ({ login }) => {
    await login.password.focus();
    await login.password.fill('');
    await login.password.blur();
    await expect(login.page.locator('#password-helper-text')).toHaveText('Please enter password');
  });

  // The error message appears on mouse-down and pushes the button away, so the click is lost.
  test('Sign In reacts to the first click when the password was left empty', async ({ login }) => {
    await login.username.fill(FAKE_USER);
    await login.password.focus();
    await login.signIn.click();
    await expect(login.password).toBeFocused({ timeout: 3_000 });
  });

  test('Sign In reacts to the first click after correcting an empty password', async ({ login }) => {
    const calls = await mockLogin(login, 400, { message: 'Mock rejection' });
    await login.username.fill(FAKE_USER);
    await login.password.focus();
    await login.password.blur();
    await expect(login.page.locator('#password-helper-text')).toBeVisible();
    await login.password.fill(FAKE_PASSWORD);
    await login.signIn.click();
    await expect.poll(() => calls.length, { timeout: 3_000 }).toBe(1);
  });
});

test.describe('Submitting (server answer simulated)', () => {
  test('sends one HTTPS POST and keeps the password out of the URL', async ({ login }) => {
    const calls = await mockLogin(login, 400, { message: 'Mock rejection' });
    await login.login(FAKE_USER, FAKE_PASSWORD);
    await expect(login.toast).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toMatch(/^https:/);
    expect(calls[0]!.url + login.page.url()).not.toContain(encodeURIComponent(FAKE_PASSWORD));
    expect(calls[0]!.body).toContain(FAKE_USER);
  });

  test('Enter key submits the form', async ({ login }) => {
    const calls = await mockLogin(login, 400, { message: 'Mock rejection' });
    await login.username.fill(FAKE_USER);
    await login.password.fill(FAKE_PASSWORD);
    await login.password.press('Enter');
    await expect.poll(() => calls.length).toBe(1);
  });

  test('button is locked while waiting, so a double click sends one request', async ({ login }) => {
    const calls = await mockLogin(login, 400, { message: 'Mock rejection' }, 2_000);
    await login.username.fill(FAKE_USER);
    await login.password.fill(FAKE_PASSWORD);
    await login.signIn.dblclick();
    await expect(login.signIn).toBeDisabled();
    await expect(login.toast).toBeVisible();
    await expect(login.signIn).toBeEnabled();
    expect(calls).toHaveLength(1);
  });

  test('server error 500 shows an error and lets the user retry', async ({ login }) => {
    await mockLogin(login, 500, { message: 'Internal Server Error' });
    await login.login(FAKE_USER, FAKE_PASSWORD);
    await expect(login.toast).toBeVisible();
    await expect(login.signIn).toBeEnabled();
  });

  test('lost connection shows an error and lets the user retry', async ({ login }) => {
    await login.page.route(LOGIN_API, r => r.abort('internetdisconnected'));
    await login.login(FAKE_USER, FAKE_PASSWORD);
    await expect(login.toast).toBeVisible();
    await expect(login.signIn).toBeEnabled();
  });
});

test.describe('Links', () => {
  test('Forgot Password opens the reset page', async ({ login }) => {
    await login.link('Forgot Password?').click();
    await expect(login.page).toHaveURL(/\/forgot-password$/);
  });

  test('Create your account opens sign-up', async ({ login }) => {
    await login.link('Create your account').click();
    await expect(login.page).toHaveURL(/\/sign-up$/);
  });

  for (const [name, host] of [['Google', 'accounts.google.com'], ['Microsoft', 'login.microsoftonline.com']] as const) {
    test(`${name} button leads to ${host}`, async ({ login, request }) => {
      const href = await login.link(name).getAttribute('href');
      const res = await request.get(href!, { maxRedirects: 0 });
      expect(res.status()).toBe(302);
      expect(new URL(res.headers()['location']!).host).toBe(host);
    });
  }

  for (const name of ['Privacy Policy', 'Terms and Conditions']) {
    test(`${name} page loads`, async ({ login, request }) => {
      const href = await login.link(name).getAttribute('href');
      expect((await request.get(href!)).status()).toBe(200);
    });
  }
});

test('changing language to French translates the page', async ({ login }) => {
  await login.language.click();
  await login.page.getByRole('option', { name: /French/ }).click();
  await expect(login.page.getByText('Log in to your Personal Account')).toHaveCount(0);
});

test.describe('Real server @live', () => {
  test('unknown user is rejected with an error message', async ({ login }) => {
    await login.login(FAKE_USER, FAKE_PASSWORD);
    await expect(login.toast).toContainText(/not found|not authorized|invalid/i, { timeout: 35_000 });
    await expect(login.page).toHaveURL(/\/login$/);
  });

  test('rejected login answers within 5 seconds', async ({ login }) => {
    const answered = login.page.waitForResponse(
      r => r.url().endsWith('/auth/login') && r.request().method() === 'POST', { timeout: 35_000 });
    const start = Date.now();
    await login.login(FAKE_USER, FAKE_PASSWORD);
    await answered;
    expect(Date.now() - start, 'login response time in ms').toBeLessThan(5_000);
  });

  test('valid user can log in', async ({ login }) => {
    const { LOGIN_USER, LOGIN_PASSWORD } = process.env;
    test.skip(!LOGIN_USER || !LOGIN_PASSWORD, 'Set LOGIN_USER and LOGIN_PASSWORD to run this test');
    await login.login(LOGIN_USER!, LOGIN_PASSWORD!);
    await expect(login.page).not.toHaveURL(/\/login/, { timeout: 35_000 });
  });
});
