import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Atlas, armyOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { occupationLeft, supplyBase } from '../src/app/services/campaign-rules';
import { refreshSupply, assign } from '../src/app/services/logistics.service';
import { economy, fieldReplacements } from '../src/app/services/economy.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));

describe('Long campaign', () => {
  it('keeps a rear supply base and requires 90 consecutive days of occupation plus national collapse', () => {
    const g = campaign(atlas, 'PL');
    expect(g.pace).toBe('Long');
    const c = g.countries.PL,
      capital = g.land.Warsaw;
    capital.owner = 'DE';
    c.support = 5;
    tick(g, 24);
    expect(occupationLeft(g, c)).toBe(90);
    const base = supplyBase(g, c);
    expect(g.land[base].owner).toBe('PL');
    expect(armyOf(g, 'PL').some((a) => a.chain.at(-1) === base)).toBe(true);
    tick(g, 24 * 60);
    capital.owner = 'PL';
    tick(g, 24);
    expect(c.capitalLostAt).toBeUndefined();
    expect(supplyBase(g, c)).toBe('Warsaw');
    capital.owner = 'DE';
    tick(g, 24 * 90);
    expect(occupationLeft(g, c)).toBe(1);
    expect(g.outcome).toBe('');
    c.support = 50;
    tick(g, 24);
    expect(occupationLeft(g, c)).toBe(0);
    expect(g.outcome).toBe('');
    c.support = 10;
    tick(g, 24);
    expect(g.outcome).toBe('Defeat');
  });
  it('spreads combat wear over more hours for both sides', () => {
    const losses = (pace: 'Long' | 'Standard') => {
      const g = campaign(atlas, 'DE', { pace });
      const a = g.armies[4];
      assign(g, a, 'Poznań', 'March');
      a.order!.progress = 1;
      tick(g, 6);
      expect(g.ops.battles[0].result).toBe('Engaged');
      return g.ops.battles[0].forces.map((f) => f.losses);
    };
    const long = losses('Long'),
      standard = losses('Standard');
    for (const [i, n] of long.entries()) {
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(standard[i] * 0.4);
    }
  });
  it('limits replacements to supplied resting forces, available reserves and steel', () => {
    const g = campaign(atlas);
    const [a, b, d] = g.armies,
      c = g.countries.DE;
    for (const x of [a, b, d]) x.troops -= 8000;
    b.supply = 0;
    d.fighting = true;
    c.stock.steel = 22;
    c.reserve = 3000;
    fieldReplacements(g);
    expect(c.stock.steel).toBe(20);
    expect(c.reserve).toBe(1000);
    expect(a.strength - a.troops).toBe(6000);
    expect(b.strength - b.troops).toBe(8000);
    expect(d.strength - d.troops).toBe(8000);
    c.stock.steel = 100;
    fieldReplacements(g);
    expect(c.reserve).toBe(0);
    expect(a.strength - a.troops).toBe(5000);
  });
  it('rations weather-bound convoys but still cuts supply under blockade', () => {
    const g = campaign(atlas);
    const a = g.armies[1];
    const normal = a.supply;
    for (const p of Object.values(g.land)) if (p.sites.port) p.weather = 'Storm';
    refreshSupply(g);
    expect(a.supply).toBeGreaterThan(0);
    expect(a.supply).toBeLessThan(normal);
    g.land.Königsberg.raidUntil = 240;
    refreshSupply(g);
    expect(a.supply).toBe(0);
  });
  it('can maintain a single-province peacetime garrison for years', () => {
    const g = campaign(atlas, 'LU');
    g.armies = armyOf(g, 'LU');
    g.land = { Luxembourg: g.land.Luxembourg };
    g.countries = { LU: g.countries.LU };
    const start = g.countries.LU.stock.grain;
    for (let i = 0; i < 365 * 4; i++) economy(g);
    expect(g.countries.LU.stock.grain).toBeGreaterThanOrEqual(start);
  });
});
