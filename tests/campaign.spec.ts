import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test('New rules, opening orders and weekly autosaves at ' + width + 'px', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 820 });
    await page.goto('/');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const click = (name: string) => button(name).click();
    await click('Campaign menu');
    await expect(button('Medium')).toHaveAttribute('aria-pressed', 'true');
    await expect(button('Long')).toHaveAttribute('aria-pressed', 'true');
    await click('Easy');
    await click('Save campaign');
    for (let day = 0; day < 7; day++) await page.keyboard.press('Shift+Period');
    await expect(page.locator('.clock strong')).toHaveText(/08 Sep/);
    await click('Campaign menu');
    await expect(button('Load weekly autosave')).toBeEnabled();
    await click('Choose nation');
    await page.getByLabel('Choose nation', { exact: true }).selectOption('PL');
    await click('Hard');
    await click('Standard');
    await click('Start campaign');
    await click('Open Briefing');
    await expect(page.getByRole('dialog')).toContainText('Hard · Standard');
    await expect(page.getByRole('dialog')).toContainText('Can attack first');
    await click('Close headquarters');
    await page.reload();
    await click('Campaign menu');
    await click('Load weekly autosave');
    await expect(page.locator('.clock strong')).toHaveText(/08 Sep/);
    await click('Campaign menu');
    await expect(button('Easy')).toHaveAttribute('aria-pressed', 'true');
    await click('Load campaign');
    await expect(page.locator('.clock strong')).toHaveText(/01 Sep/);
    expect(errors).toEqual([]);
  });
}
