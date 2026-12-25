import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { campaign } from '../src/app/services/game-engine.service';
import { refreshSupply } from '../src/app/services/logistics.service';
for (const width of [1366, 390]) {
  test(
    'Compare outside relief and an emergency breakout from a saved pocket at ' + width + 'px',
    async ({ page }) => {
      const g = campaign(JSON.parse(readFileSync('src/assets/theater.json', 'utf8')), 'PL');
      g.land.Częstochowa.owner = g.land.Kraków.owner = 'DE';
      refreshSupply(g);
      const trapped = g.armies.find((a) => a.at === 'Katowice')!;
      trapped.pocket = trapped.reserveDays - 3;
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      await page.setViewportSize({ width, height: 810 });
      await page.addInitScript(
        (save) => localStorage.setItem('battleground.europe.campaign.v1', save),
        JSON.stringify(g),
      );
      await page.goto('/');
      await button('Campaign menu').click();
      await button('Load campaign').click();
      await button('Open Supply').click();
      const planner = page.getByRole('region', { name: 'Encirclement planner' });
      await expect(planner).toContainText('Rations for 3d 0h');
      await expect(planner).toContainText('Relief ·');
      await planner
        .getByRole('button', { name: /Breakout.*Preview/ })
        .first()
        .click();
      await expect(page.locator('.panel')).toContainText('immediately abandons half');
      await button('Issue breakout order').click();
      await button('Campaign menu').click();
      await button('Save campaign').click();
      const units = await page.evaluate(
        () => JSON.parse(localStorage.getItem('battleground.europe.campaign.v1')!).armies,
      );
      expect(units.find((a: { id: string }) => a.id === trapped.id)).toMatchObject({
        equipment: Math.floor(trapped.equipment / 2),
        order: { mode: 'Breakout' },
      });
    },
  );
  test(
    'Preview the Katowice ring, issue synchronized orders and recall each wing at ' + width + 'px',
    async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 810 });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      await button('Open Supply').click();
      const planner = page.getByRole('region', { name: 'Encirclement planner' });
      const contact = planner.getByLabel('Encirclement target');
      await contact.selectOption({ label: 'Poznań Army · Poznań' });
      await expect(planner).toContainText('Advance the front first');
      await expect(planner).toContainText('Partial operation');
      await contact.selectOption({ label: 'Kraków Army · Katowice' });
      await expect(planner).toContainText('165,000');
      await expect(planner.locator('.row')).toHaveCount(2);
      await planner.getByLabel('Movement to Kraków').selectOption('Forced');
      await button('Show ring').click();
      await expect(page.locator('.overview')).toContainText('Katowice');
      await page.getByRole('button', { name: /Back to planner/ }).click();
      await expect(planner.getByLabel('Movement to Kraków')).toHaveValue('Forced');
      expect(await planner.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
      await button('Issue 2 timed orders').click();
      await expect(planner.getByRole('status')).toContainText('2 timed orders issued');
      await expect(planner.locator('.row .assigned')).toHaveCount(2);
      await expect(page.locator('article.watch')).toContainText('Scheduled');
      await page.getByText(/Supply risks ·/).click();
      await expect(page.locator('details.watch')).toContainText('Army Group North');
      await button('Close headquarters').click();
      await button('Campaign menu').click();
      await button('Save campaign').click();
      await page.reload();
      await button('Campaign menu').click();
      await button('Load campaign').click();
      await button('Open Supply').click();
      await expect(page.locator('article.watch')).toContainText('Katowice');
      await button('Stop tracking Katowice').click();
      await expect(page.locator('article.watch')).toHaveCount(0);
      await button('Plans').click();
      await expect(page.locator('.current')).toHaveCount(2);
      await button('Recall unengaged').first().click();
      await expect(page.locator('.current')).toHaveCount(1);
      await button('Recall unengaged').click();
      await expect(page.locator('.current')).toHaveCount(0);
      expect(errors).toEqual([]);
    },
  );
}
