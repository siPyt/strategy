import { test, expect } from '@playwright/test';

for (const width of [1440, 390]) {
  test('Inspect and detach a regiment at ' + width + 'px', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.setViewportSize({ width, height: 860 });
    await page.goto('/');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Campaign menu').click();
    await button('Choose nation').click();
    await page.getByLabel('Start with five invasion orders into Poland').check();
    await button('Start campaign').click();
    await button('Show Corps').click();
    await expect(page.locator('.content h2')).toHaveText('I Army Corps');
    await button('Show Division').click();
    await expect(page.locator('.content h2')).toHaveText('1st Infantry Division');
    await button('Show Regiment').click();
    await expect(page.locator('.content h2')).toHaveText('1st Infantry Regiment');
    if (width === 390) {
      await page.locator('canvas.field').click({ position: { x: 284, y: 138 } });
      await expect(page.locator('.content h2')).toHaveText('2nd Infantry Regiment');
      await page.locator('canvas.field').click({ position: { x: 169, y: 101 } });
      await expect(page.locator('.content h2')).toHaveText('1st Infantry Regiment');
    }
    await button('Halt parent before detaching').click();
    await button('Detach for independent orders').click();
    await expect(page.locator('.unit h2')).toHaveText('1st Infantry Regiment');
    await page.locator('.commander').click();
    await button('Rejoin parent formation').click();
    await expect(page.locator('.unit h2')).toHaveText('Army Group South');
    await expect(page.locator('.totals')).toContainText('420,000');
    expect(errors).toEqual([]);
  });
}
