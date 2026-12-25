import { test, expect } from '@playwright/test';
for (const width of [1366, 390]) {
  test(
    'Preview the Katowice ring, issue synchronized orders and recall each wing at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 810 });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      await button('Open Supply').click();
      const planner = page.getByRole('region', { name: 'Encirclement planner' });
      const contact = planner.getByLabel('Encirclement target');
      await contact.selectOption({ label: 'Poznań Army · Poznań' });
      await expect(planner).toContainText('Advance the front first');
      await expect(planner).toContainText('Partial operation');
      await contact.selectOption({ label: 'Kraków Army · Katowice' });
      await expect(planner).toContainText('165,000');
      await expect(planner.locator('.row')).toHaveCount(2);
      await planner.getByLabel('Movement to Kraków').selectOption('Forced');
      await button('Show ring').click();
      await expect(page.locator('.overview')).toContainText('Katowice');
      await page.getByRole('button', { name: /Back to planner/ }).click();
      await expect(planner.getByLabel('Movement to Kraków')).toHaveValue('Forced');
      expect(await planner.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
      await button('Issue 2 timed orders').click();
      await expect(planner.getByRole('status')).toContainText('2 timed orders issued');
      await expect(planner.locator('.row .assigned')).toHaveCount(2);
      await button('Plans').click();
      await expect(page.locator('.current')).toHaveCount(2);
      await button('Recall unengaged').first().click();
      await expect(page.locator('.current')).toHaveCount(1);
      await button('Recall unengaged').click();
      await expect(page.locator('.current')).toHaveCount(0);
      expect(errors).toEqual([]);
    },
  );
}
