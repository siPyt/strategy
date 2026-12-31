import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

async function startOffensive(page: Page) {
  await page.getByRole('button', { name: 'Campaign menu' }).click();
  await page.getByRole('button', { name: 'Choose nation' }).click();
  await page.getByLabel('Start with five invasion orders into Poland').check();
  await page.getByRole('button', { name: 'Start campaign' }).click();
}

for (const width of [1366, 390]) {
  test(
    'Consult headquarters, stand down, then plan a march at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.setViewportSize({ width, height: 820 });
      await page.goto('/');
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
      await startOffensive(page);
      await click('Open Briefing');
      const desk = page.getByRole('dialog', { name: 'Headquarters' });
      await expect(desk).toContainText('The Polish corridor');
      await click('Halt all unengaged land orders');
      await click('Battles');
      await expect(desk).toContainText('Awaiting first contact');
      await expect(desk).not.toContainText('March to');
      await click('Supply');
      await expect(desk).toContainText('Breslau');
      await click('Order equipment');
      await desk.getByRole('button', { name: /Order Artillery shells/ }).click();
      await expect(desk).toContainText('4 days left');
      await click('Intelligence');
      await click('Hostiles only');
      await expect(desk).toContainText('Poland');
      await click('Close headquarters');
      await click('Map layers');
      await click('Recon');
      await expect(page.locator('.layer')).toContainText('Recon map');
      if (width === 390) await page.locator('.open').click();
      await expect(page.locator('.orders')).toContainText('Holding at Breslau');
      await click('Move / Attack');
      await page.getByLabel('Plan destination').selectOption('Dresden');
      await page.getByLabel('Route via').selectOption('Prague');
      await expect(page.locator('.leg').first()).toContainText('Prague');
      await expect(page.locator('.leg').last()).toContainText('Dresden');
      await expect(page.locator('.leg polyline').last()).toHaveAttribute('points', /^0.0,.+240.0,/);
      await page.locator('.leg').last().click();
      await page.keyboard.press('.');
      await expect(page.locator('.clock')).toContainText('06:00');
      await click('Issue march order');
      if (width === 390) {
        const open = page.locator('.open');
        const button = await open.boundingBox();
        const notice = await page.locator('.toast').boundingBox();
        expect(notice!.y).toBeGreaterThanOrEqual(button!.y + button!.height);
        await open.click();
      }
      await expect(page.locator('.orders')).toContainText('March to Dresden');
      await expect(page.locator('.orders')).toContainText('Prague');
      if (width === 390) await page.keyboard.press('.');
      else await click('Advance one hour');
      await expect(page.locator('.clock')).toContainText('07:00');
      expect(errors).toEqual([]);
    },
  );
}

test('Daily steps pause on first contact with a written battle record', async ({ page }) => {
  await page.goto('/');
  await startOffensive(page);
  await expect(page.locator('.clock')).toContainText('06:00');
  for (let i = 0; i < 12 && !(await page.locator('.desks b').count()); i++) {
    await page.keyboard.press('Shift+Period');
  }
  await expect(page.locator('.clock')).toContainText(/paused/i);
  await page.getByRole('button', { name: 'Open Battles' }).click();
  await expect(page.locator('.battle')).toContainText('Engaged · 1 hour');
  await expect(page.locator('.battle')).toContainText('Initial troops');
  await expect(page.locator('.battle')).toContainText('Frontage');
  await expect(page.locator('.battle .cause')).toContainText('orders');
  await page.getByRole('button', { name: 'Close headquarters' }).click();
  await page.keyboard.press('.');
  await page.getByRole('button', { name: 'Open Battles' }).click();
  await expect(page.getByRole('img', { name: 'Battle balance history' })).toBeVisible();
  await expect(page.locator('.trend')).toContainText('casualties');
  await page.getByRole('button', { name: 'Locate battlefield' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
