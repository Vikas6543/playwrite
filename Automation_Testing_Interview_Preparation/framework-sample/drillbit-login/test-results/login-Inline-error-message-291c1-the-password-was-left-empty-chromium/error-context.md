# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: login.spec.ts >> Inline error messages >> Sign In reacts to the first click when the password was left empty
- Location: login.spec.ts:110:3

# Error details

```
Error: expect(locator).toBeFocused() failed

Locator:  locator('#password')
Expected: focused
Received: inactive
Timeout:  3000ms

Call log:
  - Expect "toBeFocused" locator('#password') with timeout 3000ms
  - waiting for locator('#password')
    10 × locator resolved to <input value="" required="" id="password" type="password" name="password" aria-invalid="true" inputprops="[object Object]" autocomplete="current-password" aria-describedby="password-helper-text" class="MuiInputBase-input MuiOutlinedInput-input css-1le42vx"/>
       - unexpected value "inactive"

```

```yaml
- textbox "Password" [invalid] [required]
```

# Test source

```ts
  14  |     await login.open();
  15  |     await use(login);
  16  |   },
  17  | });
  18  | 
  19  | /** Answers the login call locally, so the real server is not hit. Returns the captured requests. */
  20  | async function mockLogin(login: LoginPage, status: number, body: object, delay = 0) {
  21  |   const calls: { method: string; url: string; body: string | null }[] = [];
  22  |   await login.page.route(LOGIN_API, async (route: Route) => {
  23  |     const req = route.request();
  24  |     if (req.method() === 'POST') calls.push({ method: 'POST', url: req.url(), body: req.postData() });
  25  |     if (delay) await new Promise(r => setTimeout(r, delay));
  26  |     await route.fulfill({
  27  |       status,
  28  |       json: body,
  29  |       headers: {
  30  |         'access-control-allow-origin': new URL(login.page.url()).origin,
  31  |         'access-control-allow-credentials': 'true',
  32  |         'access-control-allow-headers': '*, content-type, authorization',
  33  |       },
  34  |     });
  35  |   });
  36  |   return calls;
  37  | }
  38  | 
  39  | test.describe('Page content', () => {
  40  |   test('shows the login form', async ({ login }) => {
  41  |     await expect(login.page).toHaveTitle(/Log in to your Personal Account/);
  42  |     await expect(login.username).toBeVisible();
  43  |     await expect(login.username).toBeEditable();
  44  |     await expect(login.password).toBeEditable();
  45  |     await expect(login.signIn).toBeEnabled();
  46  |     await expect(login.signIn).toHaveText('Sign In');
  47  |   });
  48  | 
  49  |   test('password is masked and fields support autofill', async ({ login }) => {
  50  |     await expect(login.password).toHaveAttribute('type', 'password');
  51  |     await expect(login.password).toHaveAttribute('autocomplete', 'current-password');
  52  |     await expect(login.username).toHaveAttribute('type', 'email');
  53  |   });
  54  | 
  55  |   test('labels are linked to their fields', async ({ login }) => {
  56  |     await expect(login.page.getByLabel('Username')).toHaveAttribute('id', 'username');
  57  |     await expect(login.page.getByLabel('Password', { exact: true })).toHaveAttribute('id', 'password');
  58  |   });
  59  | 
  60  |   test('Tab moves from username to password', async ({ login }) => {
  61  |     await login.username.focus();
  62  |     await login.page.keyboard.press('Tab');
  63  |     await expect(login.password).toBeFocused();
  64  |   });
  65  | 
  66  |   test('fits a mobile screen without sideways scrolling', async ({ login }) => {
  67  |     await login.page.setViewportSize({ width: 375, height: 812 });
  68  |     await expect(login.signIn).toBeVisible();
  69  |     const overflow = await login.page.evaluate(
  70  |       () => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  71  |     expect(overflow).toBeLessThanOrEqual(0);
  72  |   });
  73  | });
  74  | 
  75  | test.describe('Field validation (nothing is sent to the server)', () => {
  76  |   const cases = [
  77  |     { name: 'both fields empty', user: '', pass: '', field: 'username', reason: 'missing' },
  78  |     { name: 'username empty', user: '', pass: FAKE_PASSWORD, field: 'username', reason: 'missing' },
  79  |     { name: 'password empty', user: FAKE_USER, pass: '', field: 'password', reason: 'missing' },
  80  |     { name: 'email without @', user: 'plainuser', pass: FAKE_PASSWORD, field: 'username', reason: 'badFormat' },
  81  |     { name: 'email without domain', user: 'user@', pass: FAKE_PASSWORD, field: 'username', reason: 'badFormat' },
  82  |     { name: 'email with a space', user: 'us er@example.com', pass: FAKE_PASSWORD, field: 'username', reason: 'badFormat' },
  83  |     { name: 'SQL injection text', user: "' OR 1=1 --", pass: FAKE_PASSWORD, field: 'username', reason: 'badFormat' },
  84  |   ] as const;
  85  | 
  86  |   for (const c of cases) {
  87  |     test(`blocks submit: ${c.name}`, async ({ login }) => {
  88  |       const calls = await mockLogin(login, 400, { message: 'mock' });
  89  |       // Leave empty fields untouched, as a user who skips them would.
  90  |       if (c.user) await login.username.fill(c.user);
  91  |       if (c.pass) await login.password.fill(c.pass);
  92  |       await login.signIn.click();
  93  |       await expect(login[c.field]).toBeFocused();
  94  |       expect((await login.validity(login[c.field]))[c.reason]).toBe(true);
  95  |       await login.page.waitForTimeout(500); // give a wrong request time to appear
  96  |       expect(calls).toHaveLength(0);
  97  |     });
  98  |   }
  99  | });
  100 | 
  101 | test.describe('Inline error messages', () => {
  102 |   test('leaving the password empty shows "Please enter password"', async ({ login }) => {
  103 |     await login.password.focus();
  104 |     await login.password.fill('');
  105 |     await login.password.blur();
  106 |     await expect(login.page.locator('#password-helper-text')).toHaveText('Please enter password');
  107 |   });
  108 | 
  109 |   // The error message appears on mouse-down and pushes the button away, so the click is lost.
  110 |   test('Sign In reacts to the first click when the password was left empty', async ({ login }) => {
  111 |     await login.username.fill(FAKE_USER);
  112 |     await login.password.focus();
  113 |     await login.signIn.click();
> 114 |     await expect(login.password).toBeFocused({ timeout: 3_000 });
      |                                  ^ Error: expect(locator).toBeFocused() failed
  115 |   });
  116 | 
  117 |   test('Sign In reacts to the first click after correcting an empty password', async ({ login }) => {
  118 |     const calls = await mockLogin(login, 400, { message: 'Mock rejection' });
  119 |     await login.username.fill(FAKE_USER);
  120 |     await login.password.focus();
  121 |     await login.password.blur();
  122 |     await expect(login.page.locator('#password-helper-text')).toBeVisible();
  123 |     await login.password.fill(FAKE_PASSWORD);
  124 |     await login.signIn.click();
  125 |     await expect.poll(() => calls.length, { timeout: 3_000 }).toBe(1);
  126 |   });
  127 | });
  128 | 
  129 | test.describe('Submitting (server answer simulated)', () => {
  130 |   test('sends one HTTPS POST and keeps the password out of the URL', async ({ login }) => {
  131 |     const calls = await mockLogin(login, 400, { message: 'Mock rejection' });
  132 |     await login.login(FAKE_USER, FAKE_PASSWORD);
  133 |     await expect(login.toast).toBeVisible();
  134 |     expect(calls).toHaveLength(1);
  135 |     expect(calls[0]!.url).toMatch(/^https:/);
  136 |     expect(calls[0]!.url + login.page.url()).not.toContain(encodeURIComponent(FAKE_PASSWORD));
  137 |     expect(calls[0]!.body).toContain(FAKE_USER);
  138 |   });
  139 | 
  140 |   test('Enter key submits the form', async ({ login }) => {
  141 |     const calls = await mockLogin(login, 400, { message: 'Mock rejection' });
  142 |     await login.username.fill(FAKE_USER);
  143 |     await login.password.fill(FAKE_PASSWORD);
  144 |     await login.password.press('Enter');
  145 |     await expect.poll(() => calls.length).toBe(1);
  146 |   });
  147 | 
  148 |   test('button is locked while waiting, so a double click sends one request', async ({ login }) => {
  149 |     const calls = await mockLogin(login, 400, { message: 'Mock rejection' }, 2_000);
  150 |     await login.username.fill(FAKE_USER);
  151 |     await login.password.fill(FAKE_PASSWORD);
  152 |     await login.signIn.dblclick();
  153 |     await expect(login.signIn).toBeDisabled();
  154 |     await expect(login.toast).toBeVisible();
  155 |     await expect(login.signIn).toBeEnabled();
  156 |     expect(calls).toHaveLength(1);
  157 |   });
  158 | 
  159 |   test('server error 500 shows an error and lets the user retry', async ({ login }) => {
  160 |     await mockLogin(login, 500, { message: 'Internal Server Error' });
  161 |     await login.login(FAKE_USER, FAKE_PASSWORD);
  162 |     await expect(login.toast).toBeVisible();
  163 |     await expect(login.signIn).toBeEnabled();
  164 |   });
  165 | 
  166 |   test('lost connection shows an error and lets the user retry', async ({ login }) => {
  167 |     await login.page.route(LOGIN_API, r => r.abort('internetdisconnected'));
  168 |     await login.login(FAKE_USER, FAKE_PASSWORD);
  169 |     await expect(login.toast).toBeVisible();
  170 |     await expect(login.signIn).toBeEnabled();
  171 |   });
  172 | });
  173 | 
  174 | test.describe('Links', () => {
  175 |   test('Forgot Password opens the reset page', async ({ login }) => {
  176 |     await login.link('Forgot Password?').click();
  177 |     await expect(login.page).toHaveURL(/\/forgot-password$/);
  178 |   });
  179 | 
  180 |   test('Create your account opens sign-up', async ({ login }) => {
  181 |     await login.link('Create your account').click();
  182 |     await expect(login.page).toHaveURL(/\/sign-up$/);
  183 |   });
  184 | 
  185 |   for (const [name, host] of [['Google', 'accounts.google.com'], ['Microsoft', 'login.microsoftonline.com']] as const) {
  186 |     test(`${name} button leads to ${host}`, async ({ login, request }) => {
  187 |       const href = await login.link(name).getAttribute('href');
  188 |       const res = await request.get(href!, { maxRedirects: 0 });
  189 |       expect(res.status()).toBe(302);
  190 |       expect(new URL(res.headers()['location']!).host).toBe(host);
  191 |     });
  192 |   }
  193 | 
  194 |   for (const name of ['Privacy Policy', 'Terms and Conditions']) {
  195 |     test(`${name} page loads`, async ({ login, request }) => {
  196 |       const href = await login.link(name).getAttribute('href');
  197 |       expect((await request.get(href!)).status()).toBe(200);
  198 |     });
  199 |   }
  200 | });
  201 | 
  202 | test('changing language to French translates the page', async ({ login }) => {
  203 |   await login.language.click();
  204 |   await login.page.getByRole('option', { name: /French/ }).click();
  205 |   await expect(login.page.getByText('Log in to your Personal Account')).toHaveCount(0);
  206 | });
  207 | 
  208 | test.describe('Real server @live', () => {
  209 |   test('unknown user is rejected with an error message', async ({ login }) => {
  210 |     await login.login(FAKE_USER, FAKE_PASSWORD);
  211 |     await expect(login.toast).toContainText(/not found|not authorized|invalid/i, { timeout: 35_000 });
  212 |     await expect(login.page).toHaveURL(/\/login$/);
  213 |   });
  214 | 
```