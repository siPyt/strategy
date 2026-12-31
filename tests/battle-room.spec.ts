import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Fight both sides at Katowice and replay without touching a save at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 820 });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const click = (name: string) => button(name).click();
      const save = () =>
        page.evaluate(() => localStorage.getItem('battleground.world.campaign.v2'));
      await click('Campaign menu');
      await click('Save campaign');
      const before = await save();
      await click('Quick battle');
      const room = page.getByRole('dialog', { name: 'Battle of Katowice' });
      await expect(room).toBeVisible();
      await expect(room.locator('.mission')).toContainText('48 hours');
      await expect(room.locator('canvas')).toBeVisible();
      expect(await room.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
      await expect(button('Battlefield sound')).toHaveAttribute('aria-pressed', 'false');
      const sound = page.waitForResponse((r) => r.url().endsWith('distant-front.mp3'));
      await click('Battlefield sound');
      expect((await sound).ok()).toBe(true);
      await expect(button('Battlefield sound')).toHaveAttribute('aria-pressed', 'true');
      await click('Battlefield sound');
      await click('Set Assault stance');
      await click('Fire artillery barrage');
      await expect(room.locator('.active')).toContainText('72h left');
      for (let i = 0; i < 8; i++) await click('Advance battle six hours');
      await expect(room.locator('.outcome')).toHaveText('Objective secured');
      await expect(room.locator('aside')).toContainText('45 hours');
      await click('Switch sides');
      await expect(room.locator('.mission')).toContainText('100 hours');
      await expect(button('Break off attack')).toHaveCount(0);
      await click('Set Cautious stance');
      await click('Fire artillery barrage');
      for (let i = 0; i < 17; i++) await click('Advance battle six hours');
      await expect(room.locator('.outcome')).toHaveText('Objective secured');
      await click('Replay');
      await expect(button('Pause replay')).toBeVisible();
      await expect(room.locator('.title')).not.toContainText('Hour 100');
      await expect(button('Advance battle one hour')).toHaveCount(0);
      await click('Final report');
      await click('Retry battle');
      await expect(room.locator('.mission')).toContainText('1 / 100h');
      await expect(room.locator('.mission')).toContainText('Personal best');
      await click('Close battle');
      expect(await save()).toBe(before);
      await expect(page.locator('.clock')).toContainText('06:00');
      expect(errors).toEqual([]);
    },
  );
}

test('Take command at first contact, review earlier exchanges and break off a live offensive', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const click = (name: string) => button(name).click();
  await click('Campaign menu');
  await click('Choose nation');
  await page.getByLabel('Start with five invasion orders into Poland').check();
  await click('Start campaign');
  await page.keyboard.press('Shift+Period');
  await page.locator('.contact').click();
  const room = page.locator('battle-room');
  await expect(room.locator('aside')).toContainText('10th Army');
  await click('Fire artillery barrage');
  await page.getByLabel('Watch speed').selectOption('1');
  await click('Watch battle');
  await expect(room.locator('.title')).not.toContainText('Hour 1 ·');
  await expect(room.locator('input[type=range]')).toBeVisible();
  await room.getByRole('button', { name: 'Pause', exact: true }).click();
  const hour = await room.locator('.title').textContent();
  await page.getByLabel('Battle timeline').press('Home');
  await expect(room.locator('.title')).toContainText('Hour 1');
  await expect(button('Set Assault stance')).toHaveCount(0);
  await click('Return to live');
  expect(await room.locator('.title').textContent()).toBe(hour);
  await click('Battle report');
  await expect(page.locator('.battle')).toContainText('Katowice');
  await click('Command battle');
  await click('Break off attack');
  await click('Confirm halt');
  await click('Advance battle one hour');
  await expect(room.locator('.outcome')).toContainText('Disengaged');
  await page.keyboard.press('Escape');
  await expect(room).toHaveCount(0);
  await expect(page.locator('.clock')).toContainText(/paused/i);
});
