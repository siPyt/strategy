import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(
    'Select, navigate chapters, stop, and skip Before you begin video at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');

      if (width < 720) await page.locator('.open').click();

      // Welcome card is visible on a fresh campaign and can open the condensed video.
      const card = page.getByRole('region', { name: 'Before you begin briefing' });
      await expect(card).toBeVisible();
      await card.getByRole('button', { name: /Before you begin/ }).click();

      const dialog = page.getByRole('dialog', {
        name: 'Everything You Can Do in Battleground',
      });
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('h3')).toContainText('1 · Pause freely');

      // Jump directly to a selectable chapter (3 · Win Battles).
      const ch3 = dialog.getByRole('tab', { name: '3 · Win Battles' });
      await ch3.click();
      await expect(ch3).toHaveAttribute('aria-selected', 'true');
      await expect(dialog.locator('h3')).toContainText('3 · Flank from 2 directions');
      await expect(dialog).toContainText('Coordinate flank');

      // Stop playback whenever the player wants.
      await dialog.getByRole('button', { name: 'Stop overview', exact: true }).click();
      await expect(dialog.getByRole('status')).toContainText('Playback stopped');
      await expect(
        dialog.getByRole('button', { name: 'Play overview', exact: true }),
      ).toBeVisible();

      // Skip if the player already knows how to play; persists across reloads.
      await dialog.getByRole('button', { name: 'Skip before you begin', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(card).toHaveCount(0);

      // Still selectable anytime from Field manual even after skipping!
      await page.getByRole('button', { name: 'Field manual', exact: true }).click();
      await page.getByRole('button', { name: 'Open Before you begin video', exact: true }).click();
      await expect(dialog).toBeVisible();

      const overflow = await dialog.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflow).toBeLessThanOrEqual(2);

      await dialog.getByRole('button', { name: 'Close overview', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      expect(errors).toEqual([]);
    },
  );
}
