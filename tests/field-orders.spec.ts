import { test, expect } from '@playwright/test';
for (const width of [1366, 390]) {
  test('Split a breakthrough and save its standing orders at ' + width + 'px', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 820 });
    await page.goto('/');
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
    if (width < 720) await page.locator('.open').click();
    await click('Field orders');
    const desk = page.locator('field-orders');
    await expect(desk).toContainText('Defense in depth');
    await desk.getByRole('button', { name: /Prepare withdrawal/ }).click();
    await expect(page.locator('.panel')).toContainText('Fall back to');
    await click('Field orders');
    await click('Cancel field order');
    await page.locator('.maneuver-btn').click();
    await click('All theaters');
    const mission = page.locator('.maneuver-card').filter({ hasText: 'XIX Panzer Corps → Poznań' });
    await mission.getByRole('button', { name: 'Execute move' }).click();
    if (width < 720) await page.locator('.open').click();
    await click('Field orders');
    await expect(desk).toContainText('On arrival at Poznań');
    await click('Repair railway at Poznań');
    await click('Field orders');
    await desk.getByRole('button', { name: /XIX Panzer Corps/ }).click();
    await page.getByLabel('Next objective').selectOption('Łódź');
    await click('40% · Rapid');
    await expect(desk).toContainText('supply after capture');
    expect(await desk.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2);
    await click('Order advance to Łódź');
    await expect(page.locator('.panel')).toContainText('Advance from Poznań to Łódź');
    await click('Campaign menu');
    await click('Save campaign');
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('battleground.world.campaign.v2')!),
    );
    expect(saved.armies[2].order.after).toMatchObject({ kind: 'advance', to: 'Łódź', minimum: 40 });
    expect(saved.armies[0].order.after.kind).toBe('repair');
    expect(errors).toEqual([]);
  });
}
