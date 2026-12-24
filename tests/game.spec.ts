import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test('Command, advance, save and resume at ' + width + 'px', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('.clock strong')).toHaveText(/01 Sep(t)? 1939/i);
    await expect(page.locator('.clock')).toContainText('06:00');
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
    if (width === 390) await page.locator('.open').click();
    await click('Dig in');
    await expect(page.locator('.orders')).toContainText('Dug in');
    await click('Industry');
    await expect(page.getByLabel('Construction province')).toBeVisible();
    await click('Diplomacy');
    await expect(page.getByLabel('Foreign government')).toBeVisible();
    await click('Air ops');
    await expect(page.getByLabel('Launch site')).toBeVisible();
    await click('Army');
    await click('2x speed');
    await expect(page.locator('.clock')).not.toContainText('06:00');
    await click('Pause');
    await click('Campaign menu');
    await click('Save campaign');
    await page.reload();
    await click('Campaign menu');
    await click('Load campaign');
    if (width === 390) await page.locator('.open').click();
    await expect(page.locator('.orders')).toContainText('Dug in');
    await click('Campaign menu');
    await click('Choose nation');
    await page.getByLabel('Choose nation', { exact: true }).selectOption('PL');
    await click('Start campaign');
    if (width === 390) await page.locator('.open').click();
    await expect(page.locator('.nation h2')).toHaveText('Poland');
    expect(errors).toEqual([]);
  });
}
