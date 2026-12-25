import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test('Command, advance, save and resume at ' + width + 'px', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('.clock strong')).toHaveText(/01 Sep(t)? 1939/i);
    await expect(page.locator('.clock')).toContainText('06:00');
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
    if (width === 390) await page.locator('.open').click();
    await click('Dig in');
    await expect(page.locator('.orders')).toContainText('Dug in');
    await click('Industry');
    await expect(page.getByLabel('Construction province')).toBeVisible();
    await click('Diplomacy');
    await expect(page.getByLabel('Foreign government')).toBeVisible();
    await click('Air ops');
    await expect(page.getByLabel('Launch site')).toBeVisible();
    await click('Army');
    await click('2x speed');
    await expect(page.locator('.clock')).not.toContainText('06:00');
    await click('Pause');
    await click('Campaign menu');
    await click('Save campaign');
    await page.reload();
    await click('Campaign menu');
    await click('Load campaign');
    if (width === 390) await page.locator('.open').click();
    await expect(page.locator('.orders')).toContainText('Dug in');
    await click('Campaign menu');
    await click('Choose nation');
    await page.getByLabel('Choose nation', { exact: true }).selectOption('PL');
    await click('Start campaign');
    if (width === 390) await page.locator('.open').click();
    await expect(page.locator('.nation h2')).toHaveText('Poland');
    expect(errors).toEqual([]);
  });
}

for (const vp of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]) {
  test(`HUD, Navy card and map controls do not overlap at ${vp.width}x${vp.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(vp);
    await page.goto('/');
    if (vp.width === 390) await page.locator('.open').click();
    await page.getByRole('button', { name: 'Navy', exact: true }).click();
    await expect(page.locator('.panel')).toContainText('Admiralty AI');
    await page.getByRole('button', { name: 'Army', exact: true }).click();
    await expect(page.locator('.theater-bar')).toBeVisible();
    await page.locator('.maneuver-btn').click();
    await expect(page.locator('.panel')).toContainText('Military maneuvers');
    await expect(page.locator('.maneuver-card').first()).toBeVisible();
    await page.getByRole('button', { name: /Back to army/ }).click();
    await page.locator('.theater-manage').click();
    await expect(page.locator('.panel')).toContainText('Operational Staff & Fronts');
    await page.getByRole('button', { name: /Focus W\. Europe/ }).click();
    await expect(page.locator('.panel')).toContainText('All manual');
    await page.getByRole('button', { name: 'Navy', exact: true }).click();
    const overlaps = await page.evaluate(
      ({ vw, vh }) => {
        const out: string[] = [];
        const vis = (el: Element) => {
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0)
            return false;
          const r = el.getBoundingClientRect();
          return r.width > 0.5 && r.height > 0.5;
        };
        const groups = [
          ['header > *'],
          ['footer > *'],
          [
            'main > .panel',
            'main > .open',
            'main > .levels',
            'main > .desks',
            '.toast',
            'battle-map .scale',
            'battle-map .zoom > div',
            'battle-map .zoom > button',
            'battle-map .corner > button',
            'battle-map .corner > .mini',
          ],
        ];
        for (const group of groups) {
          const rects: { name: string; r: DOMRect }[] = [];
          for (const sel of group) {
            for (const el of document.querySelectorAll(sel)) {
              if (!vis(el)) continue;
              const r = el.getBoundingClientRect();
              if (r.left < -1.5 || r.right > vw + 1.5 || r.top < -1.5 || r.bottom > vh + 1.5)
                out.push(`offscreen:${sel}`);
              rects.push({ name: sel, r });
            }
          }
          for (let i = 0; i < rects.length; i++)
            for (let j = i + 1; j < rects.length; j++) {
              const ox =
                Math.min(rects[i].r.right, rects[j].r.right) -
                Math.max(rects[i].r.left, rects[j].r.left);
              const oy =
                Math.min(rects[i].r.bottom, rects[j].r.bottom) -
                Math.max(rects[i].r.top, rects[j].r.top);
              if (ox > 1.5 && oy > 1.5) out.push(`overlap:${rects[i].name}+${rects[j].name}`);
            }
        }
        const panel = document.querySelector('.panel');
        if (panel && vis(panel)) {
          const pr = panel.getBoundingClientRect();
          for (const card of panel.querySelectorAll('.fleet-card')) {
            if (!vis(card)) continue;
            const cr = card.getBoundingClientRect();
            if (cr.right > pr.right + 1.5 || cr.left < pr.left - 1.5) out.push('clip:fleet-card');
          }
        }
        return out;
      },
      { vw: vp.width, vh: vp.height },
    );
    expect(overlaps).toEqual([]);
  });
}
