import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { searchManual } from '../src/app/components/manual/search';
import { allDemoSpecs, demoForTopic, introChapters } from '../src/app/components/manual/demos';
import { topics } from '../src/app/components/manual/topics';
import { fieldManual } from '../tools/field-manual';
import { renderDemoSvg } from '../tools/demo-svgs';
import { Atlas } from '../src/app/models/game.types';
import { campaign } from '../src/app/services/game-engine.service';
import { recruit, recruitment } from '../src/app/services/economy.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
describe('Field manual', () => {
  it('keeps HOW_TO_PLAY.md and animated demo SVGs in sync with the game', async () => {
    for (const spec of allDemoSpecs()) {
      await expect(renderDemoSvg(spec)).toMatchFileSnapshot(`../src/assets/demos/${spec.kind}.svg`);
    }
    await expect(fieldManual()).toMatchFileSnapshot('../HOW_TO_PLAY.md');
  });
  it('ranks questions, alternative names and body text', () => {
    for (const [term, id] of [
      ['How do I raise armies?', 'raise'],
      ['recruit more troops', 'raise'],
      ['rules', 'rules'],
      ['Why did Poland attack me?', 'difficulty'],
      ['free IC', 'ic'],
      ['how do I win?', 'victory'],
      ['rail', 'travel'],
      ['encircled', 'supply'],
      ['encirclements', 'encirclement'],
      ['how do i encircle', 'encirclement'],
      ['breakout', 'supply'],
      ['grand strategic maneuvers', 'grand'],
      ['first campaign', 'first'],
      ['supply risks', 'risks'],
      ['Mannerheim', 'start-FI'],
      ['helsinki', 'start-FI'],
      ['Poznan', 'start-PL'],
      ['Poznan quick battle', 'battle'],
      ['call reserves', 'battle'],
      ['race for relief', 'battle'],
      ['uranium', 'tech'],
      ['u-boat wolfpack', 'navy'],
      ['Bismarck shipyard', 'navies'],
      ['Kidō Butai', 'navies'],
      ['Nimitz', 'start-US'],
      ['Yamamoto', 'start-JP'],
      ['how to fight', 'how-to-fight'],
      ['how to fight and win battles', 'how-to-fight'],
      ['combined arms modifiers', 'combined-arms'],
      ['theater focus ai staff', 'theaters'],
      ['wide span micromanagement', 'theaters'],
      ['cool military moves', 'maneuvers'],
      ['strike group shift click', 'maneuvers'],
    ])
      expect(searchManual(term)[0]?.id, term).toBe(id);
  });
  it('supports browsing, clearing and empty results', () => {
    expect(searchManual('', 'Countries')).toHaveLength(52);
    expect(searchManual('Finland', 'Armies')).toEqual([]);
    expect(searchManual('zzzzzz')).toEqual([]);
    expect(searchManual('').length).toBe(topics.length);
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length);
  });
  it('provides a multi-scene animated tactical demonstration for every manual topic', () => {
    expect(topics.length).toBeGreaterThanOrEqual(95);
    for (const t of topics) {
      const d = demoForTopic(t.id);
      expect(d, `missing demo for topic ${t.id}`).toBeDefined();
      expect(d!.badge.length).toBeGreaterThan(10);
      expect(d!.durationMs).toBeGreaterThanOrEqual(3000);
      expect(d!.scenes.length).toBeGreaterThanOrEqual(3);
      for (const s of d!.scenes) {
        expect(s.label.length).toBeGreaterThan(3);
        expect(s.caption.length).toBeGreaterThan(15);
        expect(s.uiButton.length).toBeGreaterThan(3);
        expect(s.clickAt).toBeGreaterThan(0);
        expect(s.clickAt).toBeLessThan(1);
        for (const coord of [...s.cursorFrom, ...s.cursorTo]) {
          expect(coord).toBeGreaterThanOrEqual(0);
          expect(coord).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(demoForTopic('nonexistent-topic')).toBeUndefined();
    expect(introChapters).toHaveLength(7);
    for (const ch of introChapters) {
      expect(demoForTopic(ch.topicId), ch.id).toBeDefined();
      expect(ch.takeaways.length).toBeGreaterThanOrEqual(3);
    }
  });
  it('checks the current country without modifying it and matches the actual recruitment rules', () => {
    const g = campaign(atlas, 'FI'),
      c = g.countries.FI;
    const before = JSON.stringify(g);
    expect(recruitment(g).ready).toBe(true);
    expect(JSON.stringify(g)).toBe(before);
    c.stock.steel = 89.9;
    expect(recruitment(g).ready).toBe(false);
    expect(recruit(g)).toBeTruthy();
    c.stock.steel = 90;
    c.industry = 14;
    expect(recruitment(g).ready).toBe(false);
    c.industry = 15;
    c.reserve = 49999;
    expect(recruitment(g).ready).toBe(false);
    c.reserve = 50000;
    g.land.Helsinki.owner = 'SU';
    expect(recruitment(g).capitalHeld).toBe(false);
    g.land.Helsinki.owner = 'FI';
    const ok = recruitment(g);
    expect(ok.ready).toBe(true);
    expect(recruit(g)).toBe('');
    expect(g.armies.at(-1)?.training).toBe(ok.training);
    expect(recruitment(g).ready).toBe(false);
  });
});
