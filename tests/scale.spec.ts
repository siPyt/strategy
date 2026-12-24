import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Survey the army, compare marches and measure sectors at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
      await click('Theater scale');
      const info = page.locator('.measurement');
      await expect(info).toContainText('1,652,000 troops');
      await expect(info).toContainText('658 mi');
      await click('Across Europe');
      await expect(info).toContainText('3,582 mi');
      await expect(info).toContainText('263 days');
      await expect(info).toContainText('85 days');
      const slider = page.getByLabel('Days of travel');
      await slider.fill('85');
      await expect(info.locator('.pace')).toContainText('Arrived');
      await click('Measure');
      await page.getByLabel('Measure from').selectOption('Berlin');
      await page.getByLabel('Measure to').selectOption('Moscow');
      await expect(info).toContainText('Berlin → Moscow');
      await expect(info).toContainText('road legs');
      await click('Advance one hour');
      await expect(page.locator('.clock')).toContainText('06:00');
      await page.keyboard.press('Escape');
      await expect(info).toHaveCount(0);
      await expect(page.locator('.levels')).toBeVisible();
      await page.keyboard.press('r');
      await expect(info).toBeVisible();
      await click('Exit theater scale');
      if (width === 390) await page.locator('.open').click();
      await expect(page.locator('.orders')).toContainText('Holding at Breslau');
      expect(errors).toEqual([]);
    },
  );
}
