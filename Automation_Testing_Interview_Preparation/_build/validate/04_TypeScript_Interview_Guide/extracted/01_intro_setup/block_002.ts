import { test, expect } from '@playwright/test';

test('cart badge shows quantity', async ({ page }) => {
  await page.setContent('<span id="badge">2</span>');
  const count: number = await page.locator('#badge').textContent(); // error TS2322: Type 'string | null' is not assignable to type 'number'.
  expect(Number(count)).toBe(2);
});
