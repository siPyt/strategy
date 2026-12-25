import { test, expect } from '@playwright/test';
test('Fast advance stops at the first prepared staging line', async ({ page }) => {
  await page.goto('/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Open Plans').click();
  await button('Grand operations').click();
  await page.getByLabel('Start in', { exact: true }).selectOption('0');
  await page.getByLabel('Axis 1 Waypoint').selectOption('Oppeln');
  await page.getByLabel('Axis 1 Final objective').selectOption('Częstochowa');
  await page.getByLabel('Axis 1 movement').selectOption('Motorized');
  await button('Issue grand operation').click();
  await button('Run to phase end').click();
  await expect(page.locator('.clock')).toContainText('Paused', { timeout: 12000 });
  await button('Open Plans').click();
  await expect(page.locator('battle-grand')).toContainText('Regrouping');
  await expect(page.locator('battle-grand')).toContainText('168 h left');
});
for (const width of [1366, 390]) {
  test(
    'Draft two axes, inspect the phase map and reload a long operation at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      await page.setViewportSize({ width, height: 850 });
      await page.goto('/');
      await button('Open Plans').click();
      await button('Grand operations').click();
      const plan = page.locator('battle-grand');
      await page.getByLabel('Operation name').fill('Southern front');
      await page.getByLabel('Start in', { exact: true }).selectOption('60');
      await page.getByLabel('Regroup between phases').selectOption('14');
      await page.getByLabel('Axis 1 Waypoint').selectOption('Częstochowa');
      await page.getByLabel('Axis 1 Final objective').selectOption('Łódź');
      await button('Add axis').click();
      await page.getByLabel('Axis 2 command').selectOption('DE3');
      await page.getByLabel('Axis 2 Waypoint').selectOption('Kraków');
      await page.getByLabel('Axis 2 Final objective').selectOption('Radom');
      await expect(plan).toContainText('670,000 troops');
      await expect(plan).toContainText('2 phases');
      expect(
        await plan.evaluate((el) => el.parentElement!.scrollWidth - el.parentElement!.clientWidth),
      ).toBeLessThan(2);
      await button('Preview axes').click();
      await expect(page.locator('.overview')).toContainText('Numbered phases');
      await page.getByRole('button', { name: /Back to grand operations/ }).click();
      await expect(page.getByLabel('Operation name')).toHaveValue('Southern front');
      await button('Issue grand operation').click();
      await expect(plan).toContainText('1440 h left');
      await button('Run to phase end').click();
      await expect(page.locator('.overview')).toContainText('24×');
      await button('Pause').click();
      await button('Campaign menu').click();
      await button('Save campaign').click();
      await page.reload();
      await button('Campaign menu').click();
      await button('Load campaign').click();
      await button('Open Plans').click();
      await expect(plan).toContainText('Southern front');
      await button('Cancel operation').click();
      await expect(plan).toContainText('No grand operations');
      expect(errors).toEqual([]);
    },
  );
}
