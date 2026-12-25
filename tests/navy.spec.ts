import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Command fleets, lay down KM Bismarck and dispatch U-boat wolfpacks at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      if (width === 390) await page.locator('.open').click();

      await button('Navy').click();
      const panel = page.locator('.panel');
      await expect(panel).toContainText('Naval command');
      await expect(panel).toContainText('KM Scharnhorst');
      expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);

      // Lay down KM Bismarck at Wilhelmshaven.
      await page.getByRole('button', { name: /Lay down Battleship/ }).click();
      await expect(panel).toContainText('KM Bismarck (BB)');

      // Switch to Karl Dönitz's U-Bootwaffe and dispatch a Raiding wolfpack to Dover.
      await page.getByLabel('Active fleet').selectOption('DE-F3');
      await expect(panel).toContainText('Karl Dönitz');
      await expect(panel).toContainText('1. U-Flottille (U-47)');
      await button('Raiding').click();
      await page.getByLabel('Naval destination').selectOption('Dover');
      await button('Dispatch Raiding').click();
      await expect(panel).toContainText('Raiding → Dover');

      expect(errors).toEqual([]);
    },
  );
}
