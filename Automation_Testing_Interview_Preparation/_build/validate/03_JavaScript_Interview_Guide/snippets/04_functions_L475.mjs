import { test, expect } from '@playwright/test';

// Higher-order helper: wraps any action in a named, timed step
async function timed(name, action) {
  const start = Date.now();
  const result = await test.step(name, action);
  console.log(`${name} took ${Date.now() - start} ms`);
  return result;
}

// Factory with an options object and defaults
const buildAddress = ({ city = 'Pune', zip = '411001', ...rest } = {}) => ({ city, zip, ...rest });

test('checkout with default address', async ({ page }) => {
  await page.goto('/checkout');
  const address = buildAddress({ city: 'Mumbai' });
  await timed('fill address', async () => {
    await page.getByLabel('City').fill(address.city);
    await page.getByLabel('ZIP').fill(address.zip);
  });
  await expect(page.getByTestId('address-summary')).toContainText('Mumbai');
});
