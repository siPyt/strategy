import { test, expect } from '@playwright/test';
import { films } from '../src/app/components/manual/films';

for (const width of [1366, 390]) {
  test('Play, practice and resume movement training at ' + width + 'px', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.setViewportSize({ width, height: 820 });
    await page.goto('/');
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
    if (width < 720) await page.locator('.open').click();
    const title = 'Movement & battle videos';
    await click(title);
    const player = page.locator('film-player');
    const video = player.locator('video');
    const menu = player.getByLabel('Choose a training video');
    await expect(menu.locator('option')).toHaveCount(films.length);
    await expect(player.locator('.play')).toBeEnabled();
    await expect(video).toHaveAttribute('src', /corps\.mp4$/);
    expect(await player.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2);
    await player.locator('.play').click();
    await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0.15);
    await menu.selectOption('division');
    await expect(player.locator('.play')).toBeEnabled();
    await expect(video).toHaveJSProperty('paused', true);
    await player.getByLabel('Playback speed').selectOption('1.5');
    await player.getByLabel('Pause after each step').check();
    await player.getByRole('button', { name: /Make it independent/ }).click();
    await expect(player.locator('.current')).toContainText('Make it independent');
    const next = films.find((f) => f.id === 'division')!.chapters[5].at;
    await video.evaluate((v, at) => {
      v.currentTime = at - 0.65;
    }, next);
    await expect(video).toHaveJSProperty('seeking', false);
    await player.locator('.play').click();
    await expect.poll(() => video.evaluate((v) => v.paused && v.currentTime)).toBeCloseTo(next, 1);
    await click('Previous step');
    await click('Next step');
    await click('Repeat step');
    await expect(player.locator('.current')).toContainText('Plan a short move');
    await click('Close field manual');
    await expect(video).toHaveCount(0);
    await expect(page.locator('.clock')).toContainText('06:00');
    await click('Field manual');
    await page.locator('field-manual .films').first().click();
    await expect(menu).toHaveValue('division');
    await expect(player.locator('.current')).toContainText('Plan a short move');
    await expect(player.getByLabel('Pause after each step')).toBeChecked();
    await click('Topics');
    const search = page.getByRole('searchbox');
    await search.fill('how to fight');
    await search.press('Enter');
    await page.locator('.topic-film').click();
    await expect(video).toHaveAttribute('src', /attack\.mp4$/);
    await expect(player.locator('a')).toHaveAttribute('download', 'attack.mp4');
    await page.keyboard.press('Escape');
    await expect(player).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
test('All training videos load and seek to the final instruction in Chrome', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Movement & battle videos' }).click();
  const screen = page.locator('film-player video');
  // Re-select the initial lesson after it has fully loaded.
  await expect(page.locator('film-player .play')).toBeEnabled();
  for (const film of films) {
    await page.getByLabel('Choose a training video').selectOption(film.id);
    await expect(screen).toHaveAttribute('src', 'assets/lessons/' + film.id + '.mp4');
    await expect.poll(() => screen.evaluate((v) => v.duration)).toBeCloseTo(film.seconds, 0);
    await page.locator('film-player section button').last().click();
    await expect
      .poll(() => screen.evaluate((v) => !v.seeking && v.readyState >= 2 && v.currentTime))
      .toBeCloseTo(film.chapters.at(-1)!.at, 1);
    await expect(screen).toHaveJSProperty('videoWidth', 1280);
    await expect(screen).toHaveJSProperty('videoHeight', 720);
  }
});
