import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Army, Atlas, Game, armyOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import { assign, refreshSupply } from '../src/app/services/logistics.service';
import {
  setFieldOrder,
  executeFieldOrders,
  withdrawDefender,
  withdrawalRoute,
  nextLeg,
  cancelFieldOrder,
  orderText,
} from '../src/app/services/field-orders.service';
import { discoverManeuvers, executeManeuver } from '../src/app/services/maneuvers.service';
import { parseCampaign, serializeCampaign } from '../src/app/services/campaign-storage';
import { available, economy, trainingDelay } from '../src/app/services/economy.service';
import { closeWeek } from '../src/app/services/council.service';
import { observedLogistics } from '../src/app/services/recon.service';
import { fight } from '../src/app/services/battle.service';

const read = (name: string) => JSON.parse(readFileSync('src/assets/' + name + '.json', 'utf8'));
const atlas: Atlas = read('theater');
attachGeography(atlas, read('atlas-detail'));
const start = () => campaign(atlas, 'DE', { difficulty: 'Easy', pace: 'Standard' });
const restore = (g: Game) => parseCampaign(atlas, serializeCampaign(g))!;
const advance = (g: Game, a: Army, minimum: 40 | 80 = 40, unguarded = false) =>
  setFieldOrder(g, a, {
    kind: 'advance',
    site: 'Poznań',
    to: 'Łódź',
    enemy: 'PL',
    minimum,
    unguarded,
  });

describe('Breakthrough orders', () => {
  it('carries paired orders through a save, leaves a garrison and opens the next drive on arrival', () => {
    const g = start();
    const attack = discoverManeuvers(g).find(
      (m) => m.target === 'Poznań' && m.kind === 'blitzkrieg',
    )!;
    expect(executeManeuver(g, attack)).toBe('');
    const [guard, , armor] = g.armies;
    const before = serializeCampaign(g);
    expect(nextLeg(g, armor, 'Łódź')!.supply).toBeLessThan(80);
    expect(serializeCampaign(g)).toBe(before);
    expect(setFieldOrder(g, guard, { kind: 'repair', site: 'Poznań', worked: 0 })).toBe('');
    expect(advance(g, armor)).toBe('');
    const x = restore(g);
    expect(x.armies[2].order?.after?.kind).toBe('advance');
    for (let t = 0; t < 200 && x.land.Poznań.owner !== 'DE'; t++) tick(x);
    const [inf, , spearhead] = x.armies;
    expect(inf.field?.kind).toBe('repair');
    expect(spearhead.at).toBe('Poznań');
    expect(spearhead.order?.path).toEqual(['Łódź']);
    expect(spearhead.order?.progress).toBe(0);
    expect(inf.order).toBeUndefined();
    const oil = x.countries.DE.stock.oil;
    tick(x);
    expect(spearhead.order!.progress).toBeGreaterThan(0);
    expect(x.countries.DE.stock.oil).toBeLessThan(oil);
  });
  it('waits for supply, a real guard and fuel, then stands down on diplomatic change', () => {
    const g = start(),
      [guard, , a] = g.armies;
    g.land.Poznań.owner = 'DE';
    a.at = 'Poznań';
    a.supply = 55;
    expect(advance(g, a, 80)).toBe('');
    executeFieldOrders(g);
    expect(a.field).toMatchObject({ delay: 'Waiting for 80% supply' });
    const logs = g.log.length;
    executeFieldOrders(g);
    expect(g.log).toHaveLength(logs);
    a.supply = 90;
    executeFieldOrders(g);
    expect(a.field).toMatchObject({ delay: expect.stringMatching(/garrison/) });
    guard.at = a.at;
    a.troops = 15000;
    const quote = nextLeg(g, a, 'Łódź')!;
    expect(quote.fuel).toBe(5);
    g.countries.DE.stock.oil = 0;
    executeFieldOrders(g);
    expect(a.field).toMatchObject({ delay: 'Waiting for ' + quote.fuel + ' fuel' });
    g.land.Łódź.owner = 'SU';
    executeFieldOrders(g);
    expect(a.order).toBeUndefined();
    expect(a.field).toBeUndefined();
  });
  it('honors explicit permission to leave a gap and manual replacement of a field order', () => {
    const g = start(),
      a = g.armies[2];
    a.at = 'Poznań';
    g.land.Poznań.owner = 'DE';
    expect(advance(g, a, 40, true)).toBe('');
    executeFieldOrders(g);
    expect(a.order?.path.at(-1)).toBe('Łódź');
    a.order = undefined;
    expect(advance(g, a)).toBe('');
    expect(assign(g, a, 'Berlin', 'March')).toBe('');
    expect(a.field).toBeUndefined();
  });
  it('spends steel only after a workday, applies engineer expertise and stops after reopening', () => {
    const g = start(),
      a = g.armies[0],
      p = g.land[a.at],
      c = g.countries.DE;
    a.armament = 'engineers';
    p.damage = 30;
    const steel = c.stock.steel;
    expect(setFieldOrder(g, a, { kind: 'repair', site: a.at, worked: 0 })).toBe('');
    expect(orderText(a.field!)).toContain('Repair');
    a.fighting = true;
    executeFieldOrders(g);
    a.fighting = false;
    for (let i = 0; i < 23; i++) {
      g.hour++;
      executeFieldOrders(g);
    }
    expect(c.stock.steel).toBe(steel);
    expect(p.damage).toBe(30);
    g.hour++;
    executeFieldOrders(g);
    expect(p.damage).toBe(20);
    expect(c.stock.steel).toBe(steel - 2);
    expect(a.field).toBeUndefined();
    expect(setFieldOrder(g, a, { kind: 'repair', site: a.at, worked: 0 })).toBeTruthy();
    expect(setFieldOrder(g, a, { kind: 'hold', site: a.at })).toBe('');
    executeFieldOrders(g);
    expect(a.dug).toBe(1);
    expect(a.stance).toBe('Cautious');
  });
  it('rejects stale, conflicting or broken plans without moving troops', () => {
    const g = start(),
      a = g.armies[0];
    expect(advance(g, a)).toBeTruthy();
    expect(assign(g, a, 'Poznań', 'March')).toBe('');
    expect(advance(g, a)).toBe('');
    cancelFieldOrder(g, a);
    expect(a.order!.after).toBeUndefined();
    expect(a.order!.path.at(-1)).toBe('Poznań');
    a.order!.after = {
      kind: 'advance',
      site: 'Poznań',
      to: 'Tokyo',
      enemy: 'JP',
      minimum: 80,
      unguarded: false,
    };
    expect(restore(g)).toBeUndefined();
  });
});

describe('Planned withdrawal', () => {
  function defense() {
    const g = campaign(atlas, 'PL', { difficulty: 'Easy', pace: 'Standard' }),
      a = armyOf(g, 'PL')[0];
    const p = g.land[a.at],
      enemy = armyOf(g, 'DE')[0];
    enemy.troops = enemy.strength = 90000;
    a.morale = 50;
    const to = p.links.find((k) => withdrawalRoute(g, a, k))!;
    expect(to).toBeTruthy();
    expect(setFieldOrder(g, a, { site: p.name, to, kind: 'withdraw', threshold: 55 })).toBe('');
    return { g, p, a, enemy, to };
  }
  it('holds under fire until disengagement and records the retreat without routing', () => {
    const { g, p, a, enemy, to } = defense();
    const hours = withdrawalRoute(g, a, to)!.hours;
    fight(g, p, [enemy], [a]);
    expect(a.field).toMatchObject({ finish: hours });
    expect(a.at).toBe(p.name);
    const x = restore(g),
      guard = armyOf(x, 'PL')[0],
      attacker = armyOf(x, 'DE')[0];
    for (let t = 1; t <= hours; t++) {
      expect(guard.at).toBe(p.name);
      x.hour++;
      fight(x, x.land[p.name], [attacker], [guard]);
    }
    expect(guard.at).toBe(to);
    expect(guard.rout).toBeUndefined();
    expect(guard.morale).toBeGreaterThan(32);
    expect(guard.assembling).toBe(1);
    expect(x.ops.battles[0].retreats?.join()).toContain('in good order');
    expect(x.ops.battles[0].result).toBe('Lost');
  });
  it('holds the original position if the exit is cut during the delay', () => {
    const { g, p, a, to } = defense();
    withdrawDefender(g, a, p, 1);
    g.hour += withdrawalRoute(g, a, to)!.hours;
    g.land[to].owner = 'DE';
    withdrawDefender(g, a, p, 1);
    expect(a.at).toBe(p.name);
    expect(a.field).toBeUndefined();
    expect(g.log[0].message).toContain('cut');
  });
  it('lets capable enemy staffs preserve a losing force away from a capital', () => {
    const g = campaign(atlas),
      a = armyOf(g, 'PL')[0],
      p = g.land[a.at];
    a.morale = 37;
    p.sites.fort = 0;
    withdrawDefender(g, a, p, 2);
    expect(a.field?.kind).toBe('withdraw');
    const city = armyOf(g, 'PL').find((b) => b.at === 'Warsaw')!;
    city.morale = 20;
    withdrawDefender(g, city, g.land.Warsaw, 4);
    expect(city.field).toBeUndefined();
  });
});

describe('Opposing mobilization', () => {
  it('pays real costs, respects recon, suspends on air raids and deploys only after training', () => {
    const g = campaign(atlas),
      c = g.countries.PL;
    c.firstStrike = { hour: 1, place: 'Poznań', method: 'Land' };
    g.land.Poznań.owner = 'DE';
    g.armies = g.armies.filter((a) => a.nation !== 'PL' || a.at === 'Warsaw');
    refreshSupply(g);
    const ic = available(g, c),
      men = c.reserve,
      steel = c.stock.steel;
    g.hour = 168;
    closeWeek(g);
    const q = c.trainingQueue![0];
    expect(c.reserve).toBe(men - q.size);
    expect(c.stock.steel).toBeLessThanOrEqual(steel - q.steel);
    expect(available(g, c)).toBeLessThanOrEqual(ic - q.ic);
    expect(g.ops.mobilization ?? []).toEqual([]);
    expect(observedLogistics(g)).toEqual([]);
    g.sightings[q.site] = g.hour + 72;
    expect(observedLogistics(g).some((r) => r.detail.includes('recruits'))).toBe(true);
    const x = restore(g),
      poland = x.countries.PL;
    const course = poland.trainingQueue![0];
    x.land[q.site].raidUntil = x.hour + 72;
    expect(trainingDelay(x, course, poland)).toContain('Suspended');
    economy(x);
    expect(course.days).toBe(course.duration);
    x.hour += 72;
    expect(observedLogistics(x)).toEqual([]);
    for (let i = 0; i < q.duration; i++) economy(x);
    expect(poland.trainingQueue).toEqual([]);
    expect(armyOf(x, 'PL').at(-1)!.troops).toBe(q.size);
    expect(x.log.some((e) => e.message.includes('trained and ready'))).toBe(false);
  });
  it('keeps Easy opponents out of the extra mobilization cycle', () => {
    const g = start();
    g.land.Poznań.owner = 'DE';
    g.hour = 168;
    closeWeek(g);
    expect(g.countries.PL.trainingQueue).toBeUndefined();
  });
});
