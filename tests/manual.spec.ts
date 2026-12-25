import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Search the manual, check Finland and raise a corps at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 810 });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const manual = page.getByRole('dialog', { name: 'Field manual' });
      const search = manual.getByRole('searchbox');
      await button('Field manual').click();
      await manual.getByRole('button', { name: /Start here for your first campaign/ }).click();
      await button('Next lesson').click();
      await expect(manual.locator('article')).toContainText('670,000');
      await button('Close field manual').click();
      await button('Field manual').click();
      await expect(manual.locator('article')).toContainText('Find your two armies');
      await button('Next lesson').click();
      await expect(manual.locator('article')).toContainText('Radom');
      await search.fill('nowherezzz');
      await expect(manual).toContainText('No matching topics');
      await button('Clear search').click();
      await manual.getByLabel('Filter by topic').selectOption('Countries');
      await expect(manual.getByRole('status')).toContainText('28 topics');
      await search.fill('Mannerheim');
      await search.press('Enter');
      await expect(manual.locator('article')).toContainText('144,000');
      await expect(manual.locator('article')).toContainText('Helsinki');
      await button('Review Finland in Choose nation').click();
      await expect(page.getByLabel('Choose nation', { exact: true })).toHaveValue('FI');
      await expect(page.getByLabel('Starting forces')).toContainText('410,000');
      await button('Start campaign').click();
      await page.keyboard.press('F1');
      await search.fill('How to raise armies?');
      await search.press('Enter');
      await expect(manual).toContainText('Ready to recruit');
      await expect(manual.locator('article')).toContainText('15 free IC');
      await button('Open Industry').click();
      await expect(manual).toHaveCount(0);
      await button('Raise reserves · 50k / 90 steel').click();
      await expect(page.locator('.unit h2')).toHaveText('Reserve Corps 1');
      await button('Industry').click();
      await button('How to raise an army').click();
      await expect(manual.locator('.requirements')).toContainText('360,000');
      await search.fill('rules');
      await search.press('Enter');
      await expect(manual.locator('h3')).toHaveText('Campaign rules at a glance');
      await page.keyboard.press('Escape');
      await expect(manual).toHaveCount(0);
      await expect(page.locator('.clock')).toContainText('06:00');
      expect(errors).toEqual([]);
    },
  );
}
