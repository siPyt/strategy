import { expect, test } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Track a campaign objective and preview a sector order at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 820 });
      // Follow the label actually drawn, independent of pixel density, terrain
      // lettering and the space occupied by troop counters.
      await page.addInitScript(() => {
        const draw = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...args) {
          if (text === '2  Bydgoszcz') this.canvas.dataset.marker = JSON.stringify({ x, y });
          draw.call(this, text, x, y, ...args);
        };
      });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const click = (name: string) => button(name).click();
      await click('Review campaign objectives');
      const briefing = page.locator('campaign-objectives');
      await expect(briefing.locator('.caption')).toContainText('Gdynia');
      await expect(briefing.locator('.approach')).toHaveCount(2);
      await click('Track Open the corridor');
      await expect(button('Review Open the corridor')).toContainText('0 / 2');
      const field = page.locator('canvas.field');
      await expect(field).toHaveAttribute('data-marker', /.+/);
      const marker = JSON.parse((await field.getAttribute('data-marker'))!);
      await field.click({ position: marker });
      await expect(briefing.locator('.caption')).toContainText('Bydgoszcz');
      await expect(briefing.locator('.sectors [aria-pressed=true]')).toContainText('Bydgoszcz');
      await expect(briefing.locator('.approach').first()).toContainText('Risky');
      await click('Plan both columns');
      await expect(page.getByLabel('Operation objective')).toHaveValue('Bydgoszcz');
      await expect(page.getByLabel('XIX Panzer Corps movement')).toHaveValue('Motorized');
      await expect(page.getByLabel('Army Group North movement')).toHaveValue('March');
      await expect(page.locator('battle-plans .workspace article')).toContainText('2 approaches');
      const guard = page.getByLabel('XIX Panzer Corps rear guard');
      await guard.selectOption({ index: 1 });
      await expect(page.locator('battle-plans .timeline')).toContainText('11,775 guard Pomerania');
      await expect(page.locator('battle-plans .confirm')).toContainText('443,225 troops');
      await click('Close headquarters');
      await click('Review Open the corridor');
      await expect(briefing.locator('.incoming')).toHaveCount(0);
      await expect(briefing.locator('.expanded')).toBeVisible();
      expect(
        await briefing.locator('.expanded').evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThan(2);
      await briefing.locator('.sectors button').filter({ hasText: 'Gdynia' }).click();
      await briefing.locator('.approach').filter({ hasText: 'XIX Panzer Corps' }).click();
      await expect(page.locator('.panel')).toContainText('Gdynia');
      await expect(page.locator('.clock')).toContainText('06:00');
      await expect(guard).toHaveValue('');
      await guard.selectOption({ index: 1 });
      await expect(page.locator('rear-guard')).toContainText('133,225 advance');
      await expect(guard).toBeInViewport();
      await click('Issue motorized order');
      await click('Review Open the corridor');
      await expect(briefing.locator('.incoming')).toContainText('XIX Panzer Corps');
      await click('Close headquarters');
      await click('Campaign menu');
      await click('Save campaign');
      await page.reload();
      await click('Campaign menu');
      await click('Load campaign');
      await click('Review Open the corridor');
      await expect(briefing.locator('.incoming')).toContainText('Orders issued');
      await expect(
        briefing.locator('.approach').filter({ hasText: '83rd Armor Division' }),
      ).toBeVisible();
      await click('Close headquarters');
      await click('Stop tracking objective');
      await expect(button('Review Open the corridor')).toHaveCount(0);
      expect(errors).toEqual([]);
    },
  );
}

test('Staff achievements lead directly to production and air reconnaissance', async ({ page }) => {
  await page.goto('/');
  const briefing = page.locator('campaign-objectives');
  await page.getByRole('button', { name: 'Open Briefing' }).click();
  await briefing.getByRole('button', { name: /Equip the field armies/ }).click();
  await briefing.getByRole('button', { name: 'Production', exact: true }).click();
  await expect(page.getByRole('button', { name: /Order Artillery shells/ })).toBeVisible();
  await page
    .getByRole('dialog', { name: 'Headquarters' })
    .getByRole('button', { name: 'Briefing' })
    .click();
  await briefing.getByRole('button', { name: /Eyes on the frontier/ }).click();
  await briefing.getByRole('button', { name: 'Air ops' }).click();
  await expect(page.getByLabel('Launch site')).toBeVisible();
});

test('A Polish player can open construction at the objective and track a completed reserve', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/');
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('Campaign menu');
  await click('Choose nation');
  await page.getByLabel('Choose nation', { exact: true }).selectOption('PL');
  await click('Start campaign');
  await click('Open Briefing');
  const goals = page.locator('campaign-objectives');
  await goals.getByRole('button', { name: 'Industry' }).click();
  await expect(page.getByLabel('Construction province')).toHaveValue('Warsaw');
  await click('Close panel');
  await click('Open Briefing');
  await goals.locator('.summary').filter({ hasText: 'Prepare the reserve' }).click();
  await click('Track Prepare the reserve');
  await expect(page.locator('.directive.held')).toContainText('3 / 3');
  await click('Review Prepare the reserve');
  await expect(goals.locator('.expanded')).toContainText('First reached');
});
