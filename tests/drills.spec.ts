import { test, expect } from '@playwright/test';

test('Play a drill, earn a medal and resume the unsaved campaign', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.goto('/');
  await click('Campaign menu');
  await click('Save campaign');
  const before = await page.evaluate(() => JSON.stringify(localStorage));
  await click('Dig in');
  await page.keyboard.press('Period');
  await click('Battleground Series');
  await click('Start drill as Germany');
  const modal = page.getByRole('dialog', { name: 'Fall Weiss' });
  await expect(modal).toContainText('Field orders');
  await modal.locator('.orders button').first().click();
  await expect(page.locator('.panel')).toContainText('Breslau → Częstochowa');
  await click('Issue motorized order');
  await page.locator('.tasks button').last().click();
  await click('Issue motorized order');
  for (let day = 0; day < 4; day++) await page.keyboard.press('Shift+Period');
  await expect(modal).toContainText('Gold medal');
  await expect(modal).toContainText('3d 7h elapsed');
  await expect(modal).toContainText('Personal best');
  await click('Retry drill');
  await expect(modal).toContainText('0h elapsed');
  await click('View battlefield');
  for (let day = 0; day < 12; day++) await page.keyboard.press('Shift+Period');
  await expect(modal).toContainText('Time expired');
  await click('All drills');
  await expect(page.locator('.list [data-medal="Gold"]')).toHaveCount(1);
  await click('Close Battleground Series');
  await click('Campaign menu');
  await click('Return to campaign');
  await expect(page.locator('field-drill')).toHaveCount(0);
  await expect(page.locator('.clock')).toContainText('07:00');
  await expect(page.locator('.orders')).toContainText('Dug in');
  const after = await page.evaluate(() =>
    JSON.stringify(
      Object.fromEntries(
        Object.entries(localStorage).filter(([key]) => !key.startsWith('battleground.drills.')),
      ),
    ),
  );
  expect(after).toBe(before);
  expect(errors).toEqual([]);
});

test('Phone carrier exercise pauses at Midway and restores the campaign on reload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.goto('/');
  await page.locator('.open').click();
  await click('Dig in');
  await click('Play drill');
  await click('All drills');
  await page.getByRole('button', { name: /Midway/ }).click();
  await click('Start drill as United States');
  const modal = page.getByRole('dialog', { name: 'Midway' });
  await modal.locator('.orders button').first().click();
  await expect(page.getByLabel('Naval destination')).toHaveValue('Midway');
  await click('Dispatch Rebase');
  await click('24x speed');
  await expect(page.locator('.tasks button').first()).toContainText('Complete', { timeout: 10000 });
  await expect(page.locator('.clock')).toContainText('Paused');
  await page.locator('.tasks button').last().click();
  await expect(page.getByLabel('Naval destination')).toHaveValue('Wake');
  await click('Dispatch Strike');
  await click('24x speed');
  await expect(modal).toContainText('Gold medal', { timeout: 10000 });
  for (const selector of ['.rail', 'field-drill dialog']) {
    const overflow = await page.locator(selector).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  }
  await page.reload();
  await page.locator('.open').click();
  await expect(page.locator('.nation h2')).toHaveText('Germany');
  await expect(page.locator('.orders')).toContainText('Dug in');
  await click('Battleground Series');
  await expect(page.locator('.list [data-medal="Gold"]')).toHaveCount(1);
});
