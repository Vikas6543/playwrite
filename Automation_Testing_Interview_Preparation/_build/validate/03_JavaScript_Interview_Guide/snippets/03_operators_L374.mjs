import { test, expect } from '@playwright/test';

test('order summary', async ({ page, request }) => {
  const env = process.env.TEST_ENV ?? 'qa';                     // ?? default
  const timeout = Number(process.env.UI_TIMEOUT ?? 10000);
  const res = await request.get(`/api/orders/latest?env=${env}`);
  const body = await res.json();

  const city = body.order?.shipping?.address?.city;            // ?. on API JSON
  expect(city, 'shipping city must be present').toBeTruthy();   // fail loudly

  const payload = { ...body.order, status: 'CANCELLED' };        // spread copy
  const isPrime = body.customer?.tier === 'PRIME';
  await page.goto(isPrime ? '/prime/orders' : '/orders', { timeout });
  await expect(page.getByText(payload.id)).toBeVisible();
});
