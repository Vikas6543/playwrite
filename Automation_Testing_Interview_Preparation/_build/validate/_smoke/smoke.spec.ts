import { test, expect } from '@playwright/test';
test('smoke', async ({ page }) => {
  await page.setContent('<button onclick="this.textContent=`Done`">Go</button>');
  await page.getByRole('button', { name: 'Go' }).click();
  await expect(page.getByRole('button')).toHaveText('Done');
});
