import { test, expect } from '@playwright/test';

for (const width of [1280, 390]) {
  test(
    'Dispatch a relief column, catch arrivals and replay Poznań at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const click = (name: string) => button(name).click();
      const defense = width === 390;
      await page.setViewportSize({ width, height: defense ? 844 : 720 });
      await page.goto('/');
      await click('Quick battle');
      await click('Practice at Poznań');
      if (defense) await click('Switch sides');
      const room = page.getByRole('dialog', { name: 'Battle of Poznań' });
      await expect(room.locator('.mission')).toContainText(defense ? '54 hours' : '72 hours');
      await click('Call reserves');
      const map = room.locator('battle-reserves svg[role=img]');
      await expect(room.locator('.timing')).toContainText(defense ? '12h later' : '6h earlier');
      await expect(map).toHaveAccessibleName(
        defense
          ? 'Reserve route from Bydgoszcz to Poznań'
          : 'Reserve route from Pomerania to Poznań',
      );
      expect(await room.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
      if (!defense) {
        await click('Preview Army Group South');
        await expect(room.locator('.timing')).toContainText('8h later');
        await expect(room.locator('.projection')).toContainText('Combined arms +15%');
        await page.getByLabel('Reserve rear guard').selectOption({ index: 1 });
        await expect(button('Dispatch reserve')).toContainText('408,363');
        await page.keyboard.press('Escape');
        await expect(room).toBeVisible();
        await expect(room.locator('.incoming')).toHaveCount(0);
        await click('Call reserves');
      }
      await click('Dispatch reserve');
      await expect(room.locator('.incoming')).toContainText(defense ? '~39h' : '~53h');
      if (defense) await click('Set Cautious stance');
      await click('Fire artillery barrage');
      const advance = () => click('Advance battle six hours');
      if (defense) {
        for (let i = 0; i < 5; i++) await advance();
        await expect(room.locator('.joined')).toContainText('Enemy reinforcements');
        await expect(room.locator('.incoming')).toContainText('~12h');
      } else {
        for (let i = 0; i < 8; i++) await advance();
        await expect(room.locator('.incoming')).toContainText('~5h');
      }
      await page.getByLabel('Watch speed').selectOption('6');
      await click('Watch battle');
      await expect(room.locator('.joined')).toContainText('Our reinforcements');
      await expect(button('Watch battle')).toBeVisible();
      await expect(room.locator('.incoming')).toHaveCount(0);
      await expect(room.getByLabel('Command formation').locator('option')).toHaveCount(2);
      for (let i = 0; i < (defense ? 3 : 2); i++) await advance();
      await expect(room.locator('.outcome')).toHaveText('Objective secured');
      const event = room.locator('.events button:not(.enemy)');
      await expect(event).toContainText(defense ? 'H40' : 'H54');
      await event.click();
      await expect(room.locator('.joined')).toContainText('Our power');
      await expect(button('Call reserves')).toHaveCount(0);
      await click('Final report');
      await click('Retry battle');
      await expect(room.locator('.mission')).toContainText('Personal best');
      await click('Practice at Katowice');
      await expect(page.locator('battle-room .mission')).not.toContainText('Personal best');
      await click('Close battle');
      await expect(page.locator('.clock')).toContainText('06:00');
      expect(errors).toEqual([]);
    },
  );
}

test('Campaign reserves can be recalled after a saved march without dissolving the rear guard', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const click = (name: string) => button(name).click();
  const menu = async (action: string) => {
    await click('Campaign menu');
    await click(action);
  };
  await page.goto('/');
  await menu('Save campaign');
  await page.evaluate(() => {
    const key = 'battleground.world.campaign.v2';
    const state = JSON.parse(localStorage.getItem(key)!);
    const a = state.armies.find((a: { name: string }) => a.name === '7th Panzer Division');
    a.order = { mode: 'Motorized', path: ['Poznań'], progress: 1, duration: 46, elapsed: 46 };
    localStorage.setItem(key, JSON.stringify(state));
  });
  await menu('Load campaign');
  await click('Advance one hour');
  await page.locator('.contact').click();
  await click('Call reserves');
  await click('Preview XIX Panzer Corps');
  await page.getByLabel('Reserve travel').selectOption('March');
  await page.getByLabel('Reserve rear guard').selectOption({ index: 1 });
  await click('Dispatch reserve');
  await click('Advance battle six hours');
  const room = page.locator('battle-room');
  const eta = await room.locator('.incoming b').textContent();
  await click('Close battle');
  await menu('Save campaign');
  await page.reload();
  await menu('Load campaign');
  await click('Open Battles');
  await click('Command battle');
  await expect(room.locator('.incoming b')).toHaveText(eta!);
  await click('Recall XIX Panzer Corps');
  await click('Confirm recall');
  await expect(room.locator('.incoming')).toHaveCount(0);
  await click('Close battle');
  await menu('Save campaign');
  const count = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('battleground.world.campaign.v2')!).armies.filter(
        (a: { nation: string; at: string; order: unknown }) =>
          a.nation === 'DE' && a.at === 'Pomerania' && !a.order,
      ).length,
  );
  expect(count).toBe(2);
});
