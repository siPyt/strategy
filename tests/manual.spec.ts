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
      await expect(manual.getByRole('status')).toContainText('52 topics');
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

  test(
    'Play, pause, step and replay animated tactical demonstrations at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const manual = page.getByRole('dialog', { name: 'Field manual' });
      const search = manual.getByRole('searchbox');

      await button('Field manual').click();
      const demo = manual.getByRole('region', { name: 'Animated tactical demonstration' });
      if (width > 720) {
        await expect(demo).toBeVisible();
        await expect(demo.locator('.badge')).toContainText('First Campaign Setup & Briefing');
      }
      await search.fill('how to fight');
      await search.press('Enter');
      await expect(manual.locator('h3')).toHaveText(
        'How to fight and win battles · 5 golden rules',
      );

      await expect(demo).toBeVisible();
      await expect(demo.locator('.badge')).toContainText('Frontage & 2-Army Flanking');

      const box = await demo.locator('canvas').boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(260);
      expect(box!.height).toBeGreaterThanOrEqual(180);

      await manual.getByRole('button', { name: 'Watch step 2 in video', exact: true }).click();
      const step2 = demo.getByRole('tab', { name: /2 · Open a 2nd front/ });
      await expect(step2).toHaveAttribute('aria-selected', 'true');
      await expect(demo.locator('.caption')).toContainText('Coordinate flank');

      await button('Pause demonstration').click();
      await expect(button('Play demonstration')).toBeVisible();

      await button('Replay demonstration').click();
      await expect(button('Pause demonstration')).toBeVisible();
      await expect(demo.getByRole('tab', { name: /1 · Single-road bottleneck/ })).toHaveAttribute(
        'aria-selected',
        'true',
      );

      await search.fill('Nimitz');
      await search.press('Enter');
      await expect(manual.locator('h3')).toHaveText('United States · Starting forces');
      await expect(demo).toBeVisible();
      await expect(demo.locator('.badge')).toContainText('Carriers, Wolfpacks & Shipyards');

      const overflow = await manual
        .locator('article')
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflow).toBeLessThanOrEqual(2);
      expect(errors).toEqual([]);
    },
  );
}
