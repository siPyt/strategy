import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Commit industry, train a division and review a week at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 820 });
      await page.goto('/');
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
      await click('Open War council');
      const desk = page.locator('war-council');
      await expect(desk).toContainText('Field headquarters');
      await click('Deploy headquarters');
      await expect(desk).toContainText('Committed until');
      await click('Army & equipment');
      await expect(desk).toContainText('Senior Strategist');
      await click('Order Heavy artillery');
      await expect(desk).toContainText('14 days of production');
      await click('Supply roads');
      await click('Open express road');
      await expect(desk).toContainText('Next convoy');
      await page.getByLabel('Counterattack if the sector falls').check();
      await click('Hold in reserve');
      await expect(desk).toContainText('Counterattack authorized');
      expect(await desk.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2);
      await click('Raise forces');
      await click('Armor');
      await desk.getByRole('button', { name: /Division/ }).click();
      await click('Begin training');
      await expect(desk).toContainText('Armored Division');
      await expect(desk).toContainText('15,000 troops');
      expect(await desk.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2);
      await click('Advance to weekly review');
      await expect(page.locator('.clock strong')).toContainText('08 Sep');
      await expect(desk).toContainText('Last review');
      await expect(desk).toContainText('-15,000');
      await click('Close headquarters');
      await page.keyboard.press('w');
      await click('Supply roads');
      await expect(desk).toContainText('delivered');
      await expect(desk).toContainText('Counterattack authorized');
      await click('Army & equipment');
      await expect(desk).toContainText('7 days of production');
      await click('Close headquarters');
      if (width < 720) await page.locator('.open').click();
      await click('Move / Attack');
      await page.getByLabel('Plan destination').selectOption('Poznań');
      await expect(page.locator('.panel')).toContainText('Morale before contact');
      await page.locator('.breakdown summary').click();
      await expect(page.locator('.breakdown')).toContainText('Reserve depth');
      await expect(page.locator('.breakdown')).toContainText('Anti-tank guns');
      expect(errors).toEqual([]);
    },
  );
}

test('Observe the carrier launch, interception and return on the clock', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto('/');
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('Campaign menu');
  await click('Choose nation');
  await page.getByLabel('Choose nation', { exact: true }).selectOption('GB');
  await click('Start campaign');
  await click('Navy');
  await click('Strike air group');
  await expect(page.locator('.deck')).toContainText('72 bombers');
  await click('Strike');
  await page.getByLabel('Naval destination').selectOption('Wilhelmshaven');
  await click('Dispatch Strike');
  const deck = page.locator('.deck');
  await expect(deck).toContainText('Launch in');
  const n = Number((await deck.innerText()).match(/Launch in (\d+)h/)![1]);
  for (let i = 0; i < n; i++) await page.keyboard.press('Period');
  await expect(deck).toContainText('airborne');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Period');
  await expect(deck).toContainText('Aircraft returning');
  await expect(page.locator('.naval-log').first()).toContainText('intercepted');
});
