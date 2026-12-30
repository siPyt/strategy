import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Consult tactical combat advisor, fire artillery, coordinate a 2-army flank and read How to fight at ' +
      width +
      'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      if (width === 390) await page.locator('.open').click();

      // Quick stance toggle directly on the Army card.
      await button('Assault +20%').click();
      await expect(button('Assault +20%')).toHaveClass(/on/);

      // Preview an attack on Poznań and inspect the Tactical Assessment card.
      await button('Move / Attack').click();
      await page.getByLabel('Plan destination').selectOption('Poznań');
      const [division] = await page.locator('.panel rear-guard select').selectOption({ index: 1 });
      const card = page.locator('.tactical-card');
      await expect(card).toBeVisible();
      await expect(card).toContainText('Single-road frontage');

      // Open the How to fight guide straight from the tactical card, then close it.
      await card.getByRole('button', { name: /How to fight/ }).click();
      const manual = page.getByRole('dialog', { name: 'Field manual' });
      await expect(manual).toContainText('5 golden rules');
      await button('Close field manual').click();

      // Click Coordinate flank on Poznań (multiple German approaches!) to jump into Plans with 2+ flanking armies pre-selected.
      await card.getByRole('button', { name: /Coordinate flank/ }).click();
      const desk = page.getByRole('dialog', { name: 'Headquarters' });
      await expect(desk.getByLabel('Operation objective')).toHaveValue('Poznań');
      await expect(desk.getByLabel('Army Group South rear guard')).toHaveValue(division);
      await expect(desk.locator('.workspace article')).toContainText('approaches');
      await button('Close headquarters').click();

      // Switch to 10th Army (armored, <72h Motorized reach to Katowice) and deploy Artillery shells in one click.
      await button('Cancel').click();
      await page.locator('.eyebrow').click();
      await page.getByRole('button', { name: /10th Army/ }).click();
      await button('Move / Attack').click();
      await page.getByLabel('Plan destination').selectOption('Katowice');
      const guard = page.getByLabel('10th Army rear guard');
      const [choice] = await guard.selectOption({ index: 1 });
      await card.getByRole('button', { name: /Artillery shells/ }).click();
      await expect(guard).toHaveValue(choice);
      await expect(card.getByRole('button', { name: /Artillery shells/ })).toHaveCount(0);

      expect(errors).toEqual([]);
    },
  );
}
