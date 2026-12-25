import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Study the Battleground Series, step phases and launch a drill at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      await button('Battleground Series').click();

      const dialog = page.getByRole('dialog', { name: 'Battleground Series' });
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('header')).toContainText('1 of 15');
      await expect(dialog.locator('header h2')).toHaveText('Fall Weiss · Poland 1939');

      // Choose Midway from the campaign list (on phone, selecting enters reading view).
      await dialog.getByRole('button', { name: /Midway 1942/ }).click();
      await expect(dialog.locator('header h2')).toHaveText('Midway 1942');
      await expect(dialog.locator('article')).toContainText('Phase 1 of');

      await dialog.getByRole('button', { name: 'Next phase', exact: true }).click();
      await expect(dialog.locator('article')).toContainText('Phase 2 of');
      await expect(dialog.locator('article')).toContainText('Lessons for your campaign');

      await dialog.getByRole('button', { name: 'Start drill as United States' }).click();
      await expect(dialog).toHaveCount(0);
      if (width === 390) await page.locator('.open').click();
      await expect(page.locator('.nation h2')).toHaveText('United States');
      expect(errors).toEqual([]);
    },
  );
}
