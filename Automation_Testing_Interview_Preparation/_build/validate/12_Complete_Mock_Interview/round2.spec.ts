import { test, expect, type Page } from '@playwright/test';

const cartHtml = `
<h1>Your cart</h1>
<table>
  <tr class="row"><td>Wireless Mouse</td><td class="price">$25.00</td><td><button>Remove</button></td></tr>
  <tr class="row"><td>USB-C Cable</td><td class="price">$9.00</td><td><button>Remove</button></td></tr>
</table>
<label for="coupon">Coupon code</label><input id="coupon" placeholder="Enter code">
<button id="apply">Apply</button>
<p id="msg" role="status"></p>
<script>
  document.querySelectorAll('tr.row button').forEach(b => b.onclick = () => b.closest('tr').remove());
  document.getElementById('apply').onclick = async () => {
    const res = await fetch('/api/coupon', { method: 'POST', body: document.getElementById('coupon').value });
    const data = await res.json();
    setTimeout(() => document.getElementById('msg').textContent = data.message, 300);
  };
</script>`;

async function openCart(page: Page): Promise<void> {
  await page.route('**/api/coupon', async (route) => {
    const code = route.request().postData();
    await route.fulfill({
      status: code === 'SAVE10' ? 200 : 400,
      json: { message: code === 'SAVE10' ? 'Coupon applied: 10% off' : 'Invalid coupon' },
    });
  });
  await page.goto('http://shop.local/cart').catch(() => {});
  await page.setContent(cartHtml);
}

test.beforeEach(async ({ page }) => {
  await page.route('http://shop.local/**', (r) => r.request().url().includes('/api/') ? r.fallback() : r.fulfill({ body: '' }));
});

test('remove a specific row with filter', async ({ page }) => {
  await openCart(page);
  const mouseRow = page.getByRole('row').filter({ hasText: 'Wireless Mouse' });
  await mouseRow.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('row')).toHaveCount(1);
  await expect(page.getByRole('row')).toContainText(['USB-C Cable']);
});

test('apply coupon - wait for response + web-first assertion', async ({ page }) => {
  await openCart(page);
  await page.getByLabel('Coupon code').fill('SAVE10');
  const responsePromise = page.waitForResponse((res) => res.url().includes('/api/coupon') && res.request().method() === 'POST');
  await page.getByRole('button', { name: 'Apply' }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  await expect(page.getByRole('status')).toHaveText('Coupon applied: 10% off');
});

test('invalid coupon - soft assertions and steps', async ({ page }) => {
  await openCart(page);
  await test.step('apply an invalid coupon', async () => {
    await page.getByPlaceholder('Enter code').fill('BAD');
    await page.getByRole('button', { name: 'Apply' }).click();
  });
  await expect.soft(page.getByRole('status')).toHaveText('Invalid coupon');
  await expect.soft(page.locator('td.price')).toHaveText(['$25.00', '$9.00']);
});

test('expect.poll and toPass', async ({ page }) => {
  await page.setContent('<div id="n">0</div><script>let i=0;setInterval(()=>{document.getElementById("n").textContent=String(++i)},100)</script>');
  await expect.poll(async () => Number(await page.locator('#n').textContent()), { timeout: 5000 }).toBeGreaterThan(3);
  await expect(async () => {
    const value = Number(await page.locator('#n').textContent());
    expect(value).toBeGreaterThan(5);
  }).toPass({ timeout: 5000 });
});

test('locator.or and addLocatorHandler', async ({ page }) => {
  await page.setContent(`
    <div id="cookie" style="position:fixed;inset:0;background:#fff"><button>Accept all</button></div>
    <button>Sign in</button>
    <script>document.querySelector('#cookie button').onclick=()=>document.getElementById('cookie').remove()</script>`);
  await page.addLocatorHandler(page.getByRole('button', { name: 'Accept all' }), async (btn) => { await btn.click(); });
  const signIn = page.getByRole('button', { name: 'Sign in' });
  const or = signIn.or(page.getByRole('link', { name: 'Sign in' }));
  await or.click();
  await expect(page.locator('#cookie')).toHaveCount(0);
});

test('dialog handling', async ({ page }) => {
  await page.setContent(`<button onclick="document.body.dataset.r = confirm('Delete account?')">Delete</button>`);
  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toBe('Delete account?');
    await dialog.accept();
  });
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-r', 'true');
});

test('clock: session timeout banner', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-29T10:00:00') });
  await page.setContent(`<p id="s">active</p><script>setTimeout(()=>document.getElementById('s').textContent='Session expired', 15*60*1000)</script>`);
  await page.clock.fastForward('15:00');
  await expect(page.locator('#s')).toHaveText('Session expired');
});

test('new tab via context waitForEvent', async ({ page, context }) => {
  await page.setContent(`<a href="about:blank" target="_blank">Open invoice</a>`);
  const pagePromise = context.waitForEvent('page');
  await page.getByRole('link', { name: 'Open invoice' }).click();
  const invoice = await pagePromise;
  await invoice.waitForLoadState();
  expect(context.pages()).toHaveLength(2);
});

test('frame locator', async ({ page }) => {
  await page.setContent(`<iframe title="payment" srcdoc="<label>Card number<input></label><button>Pay</button>"></iframe>`);
  const frame = page.frameLocator('iframe[title="payment"]');
  await frame.getByLabel('Card number').fill('4111111111111111');
  await expect(frame.getByLabel('Card number')).toHaveValue('4111111111111111');
});

test('aria snapshot', async ({ page }) => {
  await page.setContent(`<nav><ul><li><a href="/a">Accounts</a></li><li><a href="/t">Transfers</a></li></ul></nav>`);
  await expect(page.getByRole('navigation')).toMatchAriaSnapshot(`
    - navigation:
      - list:
        - listitem:
          - link "Accounts"
        - listitem:
          - link "Transfers"
  `);
});
