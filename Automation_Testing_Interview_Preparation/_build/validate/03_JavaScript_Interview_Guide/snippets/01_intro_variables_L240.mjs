import { test, expect } from '@playwright/test';

test('cart total updates', async ({ page }) => {
  const cartBadge = page.getByTestId('cart-count');   // const: locator never changes
  let expectedCount = 0;                               // let: changes as we add items

  await page.goto('https://shop.example.com');
  for (const name of ['Keyboard', 'Mouse']) {          // const per iteration in for...of
    await page.getByRole('button', { name: `Add ${name}` }).click();
    expectedCount++;
    await expect(cartBadge).toHaveText(String(expectedCount));
  }
});
