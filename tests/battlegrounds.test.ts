import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas } from '../src/app/models/game.types';
import { initialState } from '../src/app/services/game-data.service';
import { battlegrounds, sectorsOf } from '../src/app/components/battlegrounds/battlegrounds';
import { directives } from '../src/app/services/operations.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));

describe('Battleground Series', () => {
  const g = initialState(atlas);
  it('draws every campaign on real sectors with valid owners and drills', () => {
    expect(battlegrounds.length).toBeGreaterThanOrEqual(15);
    expect(new Set(battlegrounds.map((b) => b.id)).size).toBe(battlegrounds.length);
    for (const b of battlegrounds) {
      for (const name of sectorsOf(b)) expect(g.land[name], b.id + ' · ' + name).toBeDefined();
      for (const [key, owner] of Object.entries(b.control ?? {})) {
        expect(g.countries[owner], b.id + ' control ' + key).toBeDefined();
        if (key.startsWith('@')) expect(g.countries[key.slice(1)]).toBeDefined();
        else expect(g.land[key], b.id + ' · ' + key).toBeDefined();
      }
      expect(b.phases.length, b.id).toBeGreaterThanOrEqual(2);
      for (const p of b.phases)
        for (const owner of Object.values(p.captures ?? {}))
          expect(g.countries[owner], b.id + ' · ' + p.title).toBeDefined();
      expect(g.countries[b.drill.nation], b.id).toBeDefined();
      expect(directives[b.drill.nation], b.id).toBeDefined();
      expect(b.lessons.length).toBeGreaterThanOrEqual(3);
      expect(b.drill.steps.length).toBeGreaterThanOrEqual(3);
    }
  });
  it('covers every major theater of the world war', () => {
    const theaters = new Set(battlegrounds.map((b) => b.theater));
    for (const t of ['Europe', 'Eastern Front', 'Africa', 'Pacific', 'Asia'])
      expect(theaters).toContain(t);
  });
});
