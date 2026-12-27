import { expect, test } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Hold a joint assault, choose artillery and authorize an early attack at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 820 });
      await page.goto('/');
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
      await click('Open Plans');
      await page.getByLabel('Operation objective').selectOption('Poznań');
      const timing = page.getByLabel('Attack timing');
      const guns = page.getByLabel('Artillery on contact');
      await expect(timing).toBeDisabled();
      await click('Assign 7th Panzer Division');
      await timing.selectOption('24');
      await guns.selectOption({ label: 'Army Group South' });
      const panel = page.locator('battle-plans');
      await expect(panel).toContainText('24h limit');
      await expect(panel.locator('article')).toContainText('approach supply');
      await expect(panel.locator('article')).toContainText('+25% at contact');
      expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2);
      await click('Issue operation');
      await expect(panel).toContainText('Joint assault · 2 timed columns');
      await expect(panel).toContainText('Artillery requested');
      await click('Close headquarters');
      await click('Campaign menu');
      await click('Save campaign');
      await page.reload();
      await click('Campaign menu');
      await click('Load campaign');
      await click('Open Plans');
      await expect(panel).toContainText('24h wait');
      await click('Allow separate attacks');
      await expect(panel).not.toContainText('Joint assault');
      await expect(panel).toContainText('Artillery requested');
      await click('Recall unengaged');
      await expect(panel.locator('.current')).toHaveCount(0);
      expect(errors).toEqual([]);
    },
  );
}
test('A detached division can preview a march back to its parent', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto('/');
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('Show Division');
  await click('Detach for independent orders');
  await click('Campaign menu');
  await click('Save campaign');
  await page.evaluate(() => {
    const key = 'battleground.world.campaign.v2';
    const state = JSON.parse(localStorage.getItem(key)!);
    const division = state.armies.find((a: { name: string }) => a.name === '1st Infantry Division');
    division.at = 'Oppeln';
    localStorage.setItem(key, JSON.stringify(state));
  });
  await click('Campaign menu');
  await click('Load campaign');
  await page.locator('.eyebrow').click();
  await page.getByRole('button', { name: /^1st Infantry Division/ }).click();
  await page.locator('.commander').click();
  await click('Plan return to Breslau');
  await expect(page.locator('.content h2')).toContainText('Oppeln → Breslau');
  await click('Return and rejoin Army Group South');
  await expect(page.locator('.orders')).toContainText('Regroup');
  await click('Advance one hour');
  await expect(page.locator('.unit h2')).toHaveText('1st Infantry Division');
});
