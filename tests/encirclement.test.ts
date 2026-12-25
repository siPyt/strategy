import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { Atlas, armyOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import {
  analyzeRing,
  observedEnemies,
  reliefSectors,
  supplyRisks,
} from '../src/app/services/encirclement.service';
import { assign, refreshSupply, trace, rationHours } from '../src/app/services/logistics.service';
import { estimate } from '../src/app/services/estimate.service';
import { matchWings, pincer, Wing } from '../src/app/services/orders.service';
import { plan } from '../src/app/services/planning.service';
import { sortie } from '../src/app/services/recon.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
function setup(player = 'DE') {
  const g = campaign(atlas, player, { difficulty: 'Easy' });
  const defender = armyOf(g, 'PL').find((a) => a.at === 'Katowice')!;
  const [south, , , tenth] = armyOf(g, 'DE');
  const wings: Wing[] = [
    { id: south.id, target: 'Częstochowa', mode: 'March' },
    { id: tenth.id, target: 'Kraków', mode: 'Motorized' },
  ];
  return { g, defender, wings, south, tenth };
}
describe('Encirclement and relief', () => {
  it('counts exposed formations only when losing a single sector removes every alternative', () => {
    const { g, defender } = setup('PL');
    const other = armyOf(g, 'PL')[0];
    other.at = defender.at;
    const units = [other, defender];
    expect(supplyRisks(g, units)).toEqual([]);
    g.land.Kraków.owner = 'DE';
    const before = JSON.stringify(g);
    expect(supplyRisks(g, units)).toMatchObject([
      { key: 'Częstochowa', troops: 315000, frontier: true },
    ]);
    expect(JSON.stringify(g)).toBe(before);
    const game = setup().g;
    const north = armyOf(game, 'DE')[1];
    expect(supplyRisks(game, [north]).map((r) => r.key)).toContain('Königsberg');
    game.land.Gdynia.owner = 'DE';
    expect(supplyRisks(game, [north]).map((r) => r.key)).not.toContain('Königsberg');
  });
  it('pairs columns to minimize the latest arrival, even when both prefer the same approach', () => {
    const {
      wings: [left, right],
    } = setup();
    const choices = [
      { ...left, hours: 1 },
      { ...left, id: right.id, hours: 8 },
      { ...right, id: left.id, hours: 5 },
      { ...right, hours: 40 },
    ];
    expect(matchWings(choices)).toEqual([choices[1], choices[2]]);
    expect(matchWings([choices[0], choices[2]])).toEqual([choices[0]]);
    expect(matchWings([])).toEqual([]);
  });
  it('finds the smallest land cut, keeping the army itself and its supply base out of the objectives', () => {
    const { g, defender } = setup();
    const before = JSON.stringify(g);
    const r = analyzeRing(g, defender);
    expect(r.objectives.sort()).toEqual(['Częstochowa', 'Kraków']);
    expect(r.inside).toEqual(['Katowice']);
    expect(analyzeRing(g, armyOf(g, 'PL')[1]).status).toBe('Direct link');
    expect(analyzeRing(g, armyOf(g, 'PL')[2]).status).toBe('At base');
    expect(JSON.stringify(g)).toBe(before);
    g.land.Kraków.owner = 'DE';
    expect(trace(g, defender).supply).toBeGreaterThan(0);
    expect(analyzeRing(g, defender).objectives).toEqual(['Częstochowa']);
    g.land.Częstochowa.owner = 'DE';
    expect(analyzeRing(g, defender).status).toBe('Isolated');
    expect(trace(g, defender).supply).toBe(0);
  });
  it('accounts for a convoy, port damage and storms without disclosing enemy oil', () => {
    const { g } = setup('PL');
    const north = armyOf(g, 'DE')[1];
    const port = g.land.Königsberg;
    port.weather = 'Storm';
    expect(analyzeRing(g, north)).toMatchObject({ status: 'Convoy', objectives: ['Königsberg'] });
    expect(trace(g, north).supply).toBeGreaterThan(0);
    g.countries.DE.stock.oil = 0;
    expect(analyzeRing(g, north).status).toBe('Convoy');
    g.countries.DE.stock.oil = 100;
    port.raidUntil = 12;
    expect(analyzeRing(g, north).status).toBe('Isolated');
    port.raidUntil = 0;
    port.damage = 80;
    expect(trace(g, north).supply).toBe(0);
    expect(analyzeRing(g, north).status).toBe('Isolated');
  });
  it('previews a synchronized operation without writes and rejects conflicting, stale or hidden targets atomically', () => {
    const { g, defender, wings, south, tenth } = setup();
    const before = JSON.stringify(g);
    const draft = pincer(g, defender.id, wings);
    expect(typeof draft).toBe('object');
    if (typeof draft !== 'string') {
      for (const p of draft.plans)
        expect(p.columns[0].depart + p.columns[0].route.hours).toBe(draft.arrival);
    }
    expect(pincer(g, defender.id, [wings[0], { ...wings[1], id: south.id }], true)).toMatch(
      /different/,
    );
    expect(pincer(g, defender.id, [wings[0], { ...wings[1], target: 'Warsaw' }], true)).toMatch(
      /changed/,
    );
    expect(JSON.stringify(g)).toBe(before);
    defender.at = 'Warsaw';
    expect(observedEnemies(g)).not.toContain(defender);
    expect(pincer(g, defender.id, wings, true)).toMatch(/lost/);
    expect(south.order).toBeUndefined();
    expect(tenth.order).toBeUndefined();
  });
  it('closes a real pocket during hourly movement, credits the captor and clears the clock on relief', () => {
    const { g, defender, wings, south, tenth } = setup();
    const issued = pincer(g, defender.id, wings, true);
    expect(typeof issued).toBe('object');
    expect(south.order?.schedule?.arrival).toBe(tenth.order?.schedule?.arrival);
    expect(south.order?.schedule?.group).not.toBe(tenth.order?.schedule?.group);
    // Finish the marches before the six-hour supply cycle.
    for (const a of [south, tenth]) {
      a.at = a.order!.path.at(-2) ?? a.at;
      a.order!.path = a.order!.path.slice(-1);
      a.order!.schedule!.waiting = false;
      a.order!.progress = 1;
    }
    tick(g);
    expect(defender.supply).toBe(0);
    expect(g.ops.rings?.[0].closedAt).toBe(1);
    expect(defender.captor).toBe('DE');
    expect(g.log.some((e) => e.message.includes('encircled at Katowice'))).toBe(true);
    defender.pocket = 5;
    g.land.Kraków.owner = 'PL';
    refreshSupply(g, true);
    expect(defender.pocket).toBe(0);
    expect(defender.supply).toBeGreaterThan(0);
    expect(defender.captor).toBeUndefined();
    expect(g.ops.rings?.[0].reopenedAt).toBe(g.hour);
    expect(g.log.some((e) => e.message.includes('regained supply at Katowice'))).toBe(true);
  });
  it('identifies valid breakout corridors, and an airlift buys time without opening a route', () => {
    const { g, defender } = setup('PL');
    g.land.Kraków.owner = g.land.Częstochowa.owner = 'DE';
    refreshSupply(g);
    expect(analyzeRing(g, defender).objectives.sort()).toEqual(['Częstochowa', 'Kraków']);
    defender.pocket = 5;
    defender.hunger = 60;
    g.land.Radom.sites.airbase = 2;
    expect(sortie(g, 'Radom', 'Katowice', 'Airlift')).toBe('');
    refreshSupply(g);
    expect(defender).toMatchObject({ pocket: 2, hunger: 25, supply: 0 });
    expect(assign(g, defender, 'Kraków', 'March')).toBe('');
    defender.order!.progress = 1;
    tick(g);
    expect(defender.pocket).toBe(0);
    expect(defender.supply).toBeGreaterThan(0);
  });
  it('can complete a pincer and take prisoners through normal campaign play', () => {
    const { g, defender, wings } = setup();
    const operation = pincer(g, defender.id, wings, true);
    if (typeof operation === 'string') throw new Error(operation);
    tick(g, operation.arrival + 24 * 40);
    expect(g.countries.PL.captured).toContain(defender.commander);
    expect(g.ops.captured).toBeGreaterThan(0);
    expect(g.ops.rings?.[0].prisoners).toBe(g.ops.captured);
  });
  it('gives a full day from isolation and accepts relief on the last hour before surrender', () => {
    const { g, defender } = setup('PL');
    g.hour = 23;
    defender.reserveDays = 3;
    g.land.Kraków.owner = g.land.Częstochowa.owner = 'DE';
    refreshSupply(g);
    tick(g, 1);
    expect(rationHours(g, defender)).toBe(71);
    expect(defender.pocket).toBe(0);
    tick(g, 70);
    expect(g.log.some((e) => e.message.includes('48 hours of rations'))).toBe(true);
    expect(rationHours(g, defender)).toBe(1);
    const abandoned = structuredClone(g);
    tick(abandoned);
    expect(abandoned.countries.PL.captured).toContain(defender.commander);
    const relief = armyOf(g, 'PL').find((a) => a.at === 'Warsaw')!;
    expect(assign(g, relief, 'Kraków', 'March')).toBe('');
    relief.at = relief.order!.path.at(-2)!;
    relief.order!.path = ['Kraków'];
    relief.order!.progress = 1;
    tick(g);
    expect(g.armies).toContain(defender);
    expect(defender.supply).toBeGreaterThan(0);
    expect(defender.rationHour).toBeUndefined();
    expect(defender.pocket).toBe(0);
  });
  it('previews an emergency breakout for free and only abandons equipment on valid issue', () => {
    const { g, defender } = setup('PL');
    const gear = defender.equipment;
    expect(assign(g, defender, 'Gleiwitz', 'Breakout')).toBeTruthy();
    g.land.Kraków.owner = g.land.Częstochowa.owner = 'DE';
    refreshSupply(g);
    expect(assign(g, defender, 'Gleiwitz', 'Breakout')).toBeTruthy();
    const march = estimate(g, defender, 'Kraków', 'March');
    const fast = estimate(g, defender, 'Kraków', 'Breakout');
    if (typeof march === 'string' || typeof fast === 'string') throw new Error('No route');
    expect(fast.hours).toBeLessThan(march.hours);
    expect(fast.warnings.join(' ')).toMatch(/equipment/);
    expect(defender.equipment).toBe(gear);
    expect(assign(g, defender, 'Kraków', 'Breakout')).toBe('');
    expect(defender.equipment).toBe(Math.floor(gear / 2));
    expect(assign(g, defender, 'Kraków', 'Breakout')).toBeTruthy();
    expect(defender.equipment).toBe(Math.floor(gear / 2));
  });
  it('limits AI breakout attempts to permitted attacks', () => {
    const { g, defender } = setup();
    g.land.Kraków.owner = g.land.Częstochowa.owner = 'DE';
    refreshSupply(g);
    const c = g.countries.PL;
    expect(reliefSectors(g, defender)).toHaveLength(2);
    plan(g, c);
    expect(defender.order).toBeUndefined();
    g.difficulty = 'Medium';
    c.firstStrike = { place: 'Kraków', method: 'Land', hour: g.hour };
    plan(g, c);
    expect(defender.intent).toMatch(/Break out/);
  });
});
