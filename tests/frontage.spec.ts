import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Replay a retreat and locate the survivors after reloading at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
      await page.setViewportSize({ width, height: 840 });
      await page.goto('/');
      await click('Campaign menu');
      await click('Save campaign');
      await page.evaluate(() => {
        const key = 'battleground.europe.campaign.v1';
        const state = JSON.parse(localStorage.getItem(key)!);
        const unit = state.armies.find((a: { name: string }) => a.name === '10th Army');
        unit.morale = 15;
        unit.order = { mode: 'March', path: ['Katowice'], elapsed: 32, progress: 1, duration: 33 };
        localStorage.setItem(key, JSON.stringify(state));
      });
      await click('Campaign menu');
      await click('Load campaign');
      await click('Advance one hour');
      const notice = page.locator('.toast');
      await expect(notice).toContainText('10th Army broke at 14% morale');
      await expect(notice).toContainText('Katowice → Gleiwitz → Oppeln → Breslau');
      await expect(notice).toContainText('Regrouping for 47h');
      await page.getByText('Show retreat', { exact: false }).click();
      if (width < 720) await page.locator('.open').click();
      await expect(page.locator('.unit h2')).toHaveText('10th Army');
      await expect(page.locator('.orders')).toContainText('Move in 47h');
      await click('Campaign menu');
      await click('Save campaign');
      await page.reload();
      await click('Campaign menu');
      await click('Load campaign');
      await page.locator('footer button').first().click();
      await click('Find army');
      if (width < 720) await page.locator('.open').click();
      await expect(page.locator('.unit h2')).toHaveText('10th Army');
      await expect(page.locator('.orders .withdrawal')).toContainText('Oppeln → Breslau');
      await click('Advance one hour');
      await expect(page.locator('.orders')).toContainText('Move in 46h');
      expect(errors).toEqual([]);
    },
  );

  test('Deploy, inspect, reload and regroup a front at ' + width + 'px', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const click = (name: string) => button(name).click();
    const show = async () => {
      if (width < 720) await page.locator('.open').click();
    };
    await page.setViewportSize({ width, height: 840 });
    await page.goto('/');
    await show();
    await click('Hold Front');
    await expect(page.getByLabel('First sector')).toHaveValue('Breslau');
    await page.getByLabel('Last sector').selectOption('Oppeln');
    await expect(page.locator('.front-post')).toHaveCount(2);
    await click('Pick ends on map');
    await expect(page.locator('.banner')).toContainText('first sector');
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Last sector')).toHaveValue('Oppeln');
    await page.getByLabel('Last sector').selectOption('Gleiwitz');
    await expect(page.locator('.front-post')).toHaveCount(3);
    await expect(page.locator('.front-post').last()).toContainText('Oppeln → Gleiwitz');
    await click('Deploy front');
    await expect(page.locator('.content')).toContainText('Unguarded');
    await expect(page.locator('.content')).toContainText('VI Army Corps');
    await click('Advance one hour');
    await click('Campaign menu');
    await click('Save campaign');
    await page.reload();
    await click('Campaign menu');
    await click('Load campaign');
    await show();
    await page.locator('.hold-front').click();
    await expect(page.locator('.content')).toContainText('Deploying');
    await click('Regroup at Breslau');
    await expect(page.locator('.unit h2')).toHaveText('Army Group South');
    await expect(page.locator('.totals')).toContainText('420,000');
    await expect(button('Hold Front')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
