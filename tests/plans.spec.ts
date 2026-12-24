import { expect, test } from '@playwright/test';
for (const width of [1366, 390]) {
  test(
    'Plan, save, inspect and recall a three-column operation at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
      await click('Open Plans');
      await page.getByLabel('Operation objective').selectOption('Poznań');
      await page.getByLabel('Preparation time').selectOption('12');
      await click('Assign 7th Panzer Division');
      await click('Assign 10th Army');
      await page.getByLabel('10th Army release').selectOption('Contact');
      await expect(page.locator('.workspace article')).toContainText('2 approaches');
      await expect(page.locator('.timeline .track')).toHaveCount(2);
      await click('Issue operation');
      await expect(page.locator('.current')).toContainText('3 commands');
      await expect(page.locator('.current')).toContainText('Hold 12h');
      await click('Show routes');
      await expect(page.locator('.overview')).toContainText('Poznań · 3 columns');
      await click('Exit operation map');
      await expect(page.locator('.overview')).toHaveCount(0);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await click('Campaign menu');
      await click('Save campaign');
      await page.reload();
      await click('Campaign menu');
      await click('Load campaign');
      await click('Open Plans');
      await expect(page.locator('.current')).toContainText('Watch ends');
      await click('Recall unengaged');
      await expect(page.locator('.current')).toHaveCount(0);
      await click('Close headquarters');
      expect(errors).toEqual([]);
    },
  );
}
