import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { Army, Atlas, armyOf, inAssault } from '../src/app/models/game.types';
import { attachGeography } from '../src/app/services/geography.service';
import { campaign, tick, surrender } from '../src/app/services/game-engine.service';
import { returnToParent } from '../src/app/services/front.service';
import { detach } from '../src/app/services/formations.service';
import { guardChoices } from '../src/app/services/rear-guard.service';
import {
  allowSeparateAttacks,
  issueDirective,
  timetable,
  Directive,
  Timetable,
  reserveStatus,
} from '../src/app/services/orders.service';
import { estimate, Estimate } from '../src/app/services/estimate.service';
import { dailyFuel, congestion, assign } from '../src/app/services/logistics.service';
import { parseCampaign, serializeCampaign } from '../src/app/services/campaign-storage';

const read = (key: string) => JSON.parse(readFileSync('src/assets/' + key + '.json', 'utf8'));
const atlas: Atlas = read('theater');
attachGeography(atlas, read('atlas-detail'));
function setup(difficulty: 'Easy' | 'Medium' = 'Easy') {
  const g = campaign(atlas, 'DE', { difficulty, pace: 'Standard' });
  const [a, , , reserve, b] = armyOf(g, 'DE');
  const plan: Directive = {
    target: 'Poznań',
    preparation: 0,
    waitForAll: 12,
    barrage: a.id,
    columns: [
      { id: a.id, mode: 'Motorized', release: 'Timed' },
      { id: b.id, mode: 'Motorized', release: 'Timed' },
      { id: reserve.id, mode: 'March', release: 'Contact' },
    ],
  };
  return { g, a, b, reserve, plan };
}
function approaching(a: Army) {
  const o = a.order!;
  expect(o.path).toEqual(['Poznań']);
  o.progress = 0.9999999;
  o.schedule!.depart = 0;
}
describe('Assembly before contact', () => {
  it('warns before committing a weak column and explains the same delay on arrival', () => {
    const { g, a, b, plan } = setup();
    a.equipment = 24;
    plan.columns[0].mode = 'March';
    const forecast = timetable(g, plan);
    if (typeof forecast === 'string') throw Error(forecast);
    expect(forecast.warnings.join(' ')).toContain(
      a.name + ' may hold up the whole assault. Waiting for 25% equipment',
    );
    expect(issueDirective(g, plan)).toBe('');
    approaching(a);
    approaching(b);
    tick(g);
    expect(reserveStatus(a.order!, g.hour)).toBe('Waiting for 25% equipment');
    expect(g.ops.battles).toHaveLength(0);
  });

  it('lets an 18 hour delay trade time for a second approach in the opening campaign', () => {
    function simulate(waitForAll?: 12 | 24) {
      const { g, a, b, plan } = setup('Medium');
      plan.waitForAll = waitForAll;
      plan.columns = plan.columns.filter((c) => c.release === 'Timed');
      const start = a.troops + b.troops;
      expect(issueDirective(g, plan)).toBe('');
      b.order!.schedule!.depart += 18;
      let fronts = 0;
      for (let h = 0; h < 180; h++) {
        tick(g);
        const battle = g.ops.battles.find((r) => r.place === plan.target);
        if (battle && !fronts) fronts = battle.fronts;
        if (battle?.result === 'Won' || (!a.order && !b.order)) break;
      }
      return {
        fronts,
        hours: g.hour,
        losses: start - a.troops - b.troops,
        outcome: g.ops.battles.find((r) => r.place === plan.target)?.result,
      };
    }
    const immediate = simulate();
    const joint = simulate(24);
    expect(immediate).toMatchObject({ fronts: 1, outcome: 'Won' });
    expect(joint).toMatchObject({ fronts: 2, outcome: 'Won' });
    expect(joint.hours).toBeGreaterThan(immediate.hours);
    expect(joint.losses).toBeLessThan(immediate.losses);
    expect(simulate(12)).toMatchObject({ fronts: 0, losses: 0 });
  });

  it('holds a real lead column, saves its deadline and commits both troops and shells on first contact only', () => {
    const { g, a, b, reserve, plan } = setup();
    const stores = g.ops.stores.shells;
    const forecast = timetable(g, plan) as Timetable;
    expect(forecast.fronts).toBe(2);
    expect(forecast.combined).toBeCloseTo(1.25);
    expect(issueDirective(g, plan)).toBe('');
    approaching(a);
    tick(g);
    expect(g.ops.battles).toHaveLength(0);
    expect(a.at).toBe('Breslau');
    expect(a.order!.schedule!.assembly?.until).toBe(13);
    expect(inAssault(a.order)).toBe(false);
    expect(reserveStatus(a.order!, g.hour)).toContain('Waiting for other');
    const fuel = g.countries.DE.stock.oil;
    expect(congestion(g, b, a.at, 'Poznań')).toBe(false);
    tick(g, 3);
    expect(g.countries.DE.stock.oil).toBeCloseTo(fuel);
    expect(g.ops.stores.shells).toBe(stores);
    const x = parseCampaign(atlas, serializeCampaign(g))!;
    const wing = x.armies.find((u) => u.id === b.id)!;
    approaching(wing);
    tick(x);
    const record = x.ops.battles[0];
    expect(record.fronts).toBe(2);
    expect(record.forces.some((f) => f.id === a.id)).toBe(true);
    expect(record.forces.some((f) => f.id === b.id)).toBe(true);
    expect(x.ops.stores.shells).toBe(stores - 1);
    const follow = x.armies.find((u) => u.id === reserve.id)!;
    expect(follow.order?.schedule?.waiting).toBe(true);
    tick(x);
    expect(follow.order?.elapsed).toBe(1);
    expect(x.ops.stores.shells).toBe(stores - 1);
  });
  it('halts all columns and the reserve when a timed command is diverted', () => {
    const { g, a, b, reserve, plan } = setup();
    issueDirective(g, plan);
    approaching(a);
    tick(g);
    expect(assign(g, b, 'Berlin', 'March')).toBe('');
    tick(g);
    expect(a.order).toBeUndefined();
    expect(reserve.order).toBeUndefined();
    expect(b.order?.path.at(-1)).toBe('Berlin');
    expect(g.ops.battles).toHaveLength(0);
    expect(g.log[0].message).toContain('called off');
  });
  it('keeps an unready force out of battle and expires exactly at the user deadline', () => {
    const { g, a, b, reserve, plan } = setup();
    issueDirective(g, plan);
    approaching(a);
    approaching(b);
    b.morale = 39;
    tick(g, 12);
    expect(b.order?.schedule?.assembly?.delay).toContain('45% morale');
    expect(g.ops.battles).toHaveLength(0);
    tick(g);
    expect([a, b, reserve].every((u) => !u.order)).toBe(true);
    expect(g.log[0].message).toContain('expired');
    expect(a.supportUntil).toBeLessThan(g.hour);
  });
  it('permits an early attack only by explicit override without teleporting the other wing', () => {
    const { g, a, b, plan } = setup();
    issueDirective(g, plan);
    approaching(a);
    tick(g);
    allowSeparateAttacks(g, a.order!.schedule!.group);
    expect(g.ops.battles).toHaveLength(0);
    tick(g);
    expect(g.ops.battles[0].fronts).toBe(1);
    expect(a.fighting).toBe(true);
    expect(b.fighting).toBe(false);
    expect(b.order?.schedule?.assembly).toBeUndefined();
  });
  it('defends an approach under attack instead of opening a second battle', () => {
    const { g, a, b, plan } = setup();
    issueDirective(g, plan);
    approaching(a);
    approaching(b);
    const enemy = armyOf(g, 'PL').find((u) => u.at === 'Poznań')!;
    g.countries.PL.invasions.push('DE');
    enemy.order = { mode: 'March', path: ['Breslau'], duration: 1, elapsed: 1, progress: 1 };
    g.difficulty = 'Hard';
    tick(g);
    expect(g.ops.battles.map((b) => b.place)).toEqual(['Breslau']);
    expect(a.fighting).toBe(true);
    expect(inAssault(a.order)).toBe(false);
    expect(a.order?.schedule?.assembly?.delay).toContain('under attack');
  });
  it('releases both columns together when a rear guard can fight at the approach', () => {
    const { g, a, b, plan } = setup();
    const division = guardChoices(g, a)[0];
    plan.columns[0].guard = division.unit.code;
    expect(issueDirective(g, plan)).toBe('');
    approaching(a);
    approaching(b);
    const guard = g.armies.find((u) => u.attachment?.parent === a.id)!;
    const enemy = armyOf(g, 'PL').find((u) => u.at === 'Poznań')!;
    const garrison = armyOf(g, 'PL').find((u) => u.at === 'Warsaw')!;
    garrison.at = enemy.at;
    garrison.order = undefined;
    g.countries.PL.invasions.push('DE');
    enemy.order = { mode: 'March', path: [a.at], duration: 1, elapsed: 1, progress: 1 };
    g.difficulty = 'Hard';
    tick(g);
    expect(inAssault(a.order) && inAssault(b.order)).toBe(true);
    expect(guard.fighting).toBe(true);
    expect(g.ops.battles.map((battle) => battle.place).sort()).toEqual(['Breslau', 'Poznań']);
    expect(g.land.Breslau.owner).toBe('DE');
  });
  it('requires available commands, a hostile objective, ammunition and a valid timer', () => {
    const { g, a, b, plan } = setup();
    expect(issueDirective(g, { ...plan, columns: plan.columns.slice(0, 1) })).toContain(
      'two timed',
    );
    expect(issueDirective(g, { ...plan, target: 'Dresden' })).toContain('enemy objective');
    expect(issueDirective(g, { ...plan, barrage: 'missing' })).toContain('artillery');
    g.ops.stores.shells = 0;
    expect(issueDirective(g, plan)).toContain('shells');
    expect(a.order).toBeUndefined();
    plan.barrage = undefined;
    b.watch = { sector: b.at, mode: 'March', counter: false };
    expect(issueDirective(g, plan)).toContain('reserve duty');
    b.watch = undefined;
    expect(issueDirective(g, plan)).toBe('');
    const raw = serializeCampaign(g).replace('"limit":12', '"limit":-1');
    expect(parseCampaign(atlas, raw)).toBeUndefined();
  });
});
describe('Independent returns', () => {
  function detached() {
    const { g, a } = setup();
    const child = detach(g, a, 'I.1') as Army;
    child.at = 'Oppeln';
    return { g, a, child };
  }
  it('marches a single division home and merges surviving troops after loading a save', () => {
    const { g, a, child } = detached();
    const original = a.troops;
    const sibling = detach(g, a, 'II') as Army;
    child.troops -= 85;
    expect(returnToParent(g, child, a.at, 'March')).toBe('');
    expect(child.order?.deployment).toBe('Regroup');
    tick(g);
    expect(child.at).toBe('Oppeln');
    expect(a.troops).toBeLessThan(original);
    const x = parseCampaign(atlas, serializeCampaign(g))!;
    for (let i = 0; i < 800 && x.armies.some((u) => u.id === child.id); i++) tick(x);
    expect(x.armies.some((u) => u.id === child.id)).toBe(false);
    expect(x.armies.find((u) => u.id === sibling.id)?.order).toBeUndefined();
    expect(x.armies[0].troops + sibling.troops).toBe(420000 - 85);
  });
  it('does not overwrite a watch, follow a displaced parent or invade a lost meeting point', () => {
    const { g, a, child } = detached();
    child.watch = { sector: 'Oppeln', mode: 'March', counter: false };
    expect(returnToParent(g, child, a.at, 'March')).toContain('reserve');
    child.watch = undefined;
    expect(returnToParent(g, child, a.at, 'Rail')).toContain('road');
    expect(returnToParent(g, child, a.at, 'Motorized')).toBe('');
    a.at = 'Berlin';
    tick(g);
    expect(child.order).toBeUndefined();
    expect(g.log[0].message).toContain('meeting point');
    a.at = 'Breslau';
    expect(returnToParent(g, child, a.at, 'March')).toBe('');
    g.land.Breslau.owner = 'PL';
    tick(g);
    expect(child.order).toBeUndefined();
    expect(child.at).toBe('Oppeln');
    expect(g.ops.battles).toHaveLength(0);
  });
  it('releases an orphaned division after the parent surrenders', () => {
    const { g, a, child } = detached();
    expect(returnToParent(g, child, a.at, 'March')).toBe('');
    surrender(g, a, 'PL');
    expect(child.attachment).toBeUndefined();
    expect(child.order).toBeUndefined();
    expect(g.armies).toContain(child);
  });
});
describe('Movement and combat fuel', () => {
  it('stops charging transport fuel after the column makes contact', () => {
    const { g, a } = setup();
    const fuel = g.countries.DE.stock.oil;
    const burn = dailyFuel(a) / 24;
    expect(assign(g, a, 'Poznań', 'Motorized')).toBe('');
    a.order!.progress = 0.9999999;
    tick(g, 4);
    expect(a.fighting).toBe(true);
    expect(g.countries.DE.stock.oil).toBeCloseTo(fuel - burn);
    expect(a.order!.elapsed).toBe(1);
  });
  it('estimates the forced change to foot travel with the same timing as the live engine', () => {
    const { g, a } = setup();
    const drive = estimate(g, a, 'Poznań', 'Motorized') as Estimate;
    g.countries.DE.stock.oil = 5;
    const before = serializeCampaign(g);
    const short = estimate(g, a, 'Poznań', 'Motorized') as Estimate;
    expect(serializeCampaign(g)).toBe(before);
    expect(short.fuel).toBe(drive.fuel);
    expect(short.fuelUsed).toBeLessThanOrEqual(5);
    expect(short.onFootAfter).toBe(5);
    expect(short.contactMode).toBe('March');
    expect(short.hours).toBeGreaterThan(drive.hours);
    expect(short.warnings.join(' ')).toContain('marching the rest');
    assign(g, a, 'Poznań', 'Motorized');
    tick(g, short.onFootAfter!);
    expect(a.order?.mode).toBe('Motorized');
    tick(g);
    expect(a.order?.mode).toBe('March');
  });
});
