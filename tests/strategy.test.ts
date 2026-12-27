import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas, armyOf, fleetsOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import { assign, refreshSupply } from '../src/app/services/logistics.service';
import { deployment, fight, power } from '../src/app/services/battle.service';
import { exchangeCommand, fieldPriority, leadership } from '../src/app/services/command.service';
import {
  deployHQ,
  rearm,
  withdrawHQ,
  nextCouncil,
  week,
} from '../src/app/services/council.service';
import {
  available,
  cancelMuster,
  deliveryStatus,
  economy,
  mobilize,
  trainingDelay,
} from '../src/app/services/economy.service';
import { discoverManeuvers, executeManeuver } from '../src/app/services/maneuvers.service';
import { estimate, Estimate } from '../src/app/services/estimate.service';
import { threatenedPocket } from '../src/app/services/encirclement.service';
import { parseCampaign, serializeCampaign } from '../src/app/services/campaign-storage';
import { orderFleet, resolveNavalBattle, tickNavy } from '../src/app/services/navy.service';
import {
  openRoad,
  roadOutlook,
  closeRoad,
  serviceRoad,
  setReserve,
  releaseReserves,
  demand,
  capacity,
  cargo,
} from '../src/app/services/supply-road.service';
import { consumeRations, trace } from '../src/app/services/logistics.service';
import {
  airGroup,
  aboard,
  hangars,
  intercept,
  raidPhase,
} from '../src/app/services/carrier.service';

const read = (name: string) => JSON.parse(readFileSync('src/assets/' + name + '.json', 'utf8'));
const atlas: Atlas = read('theater');
attachGeography(atlas, read('atlas-detail'));
const start = () => campaign(atlas, 'DE', { difficulty: 'Easy', pace: 'Standard' });

function scenario() {
  const g = start();
  const [a] = armyOf(g, 'DE'),
    [b] = armyOf(g, 'PL');
  const p = g.land.Poznań;
  for (const u of [a, b])
    Object.assign(u, {
      trait: 'Local defense',
      troops: 100000,
      strength: 100000,
      experience: 0,
      armament: undefined,
      equipment: 100,
      fatigue: 0,
      morale: 90,
      supply: 100,
    });
  g.land[a.at] = { ...g.land[a.at], terrain: 'plains', crossings: {} };
  return { g, a, b, p };
}

describe('Unequal battles', () => {
  it('turns superiority into casualties and morale pressure without minimum return fire', () => {
    const { g, a, b, p } = scenario();
    a.troops = 500000;
    b.troops = 50000;
    b.equipment = 40;
    const attack = deployment(g, [a], p, true, 1);
    expect(attack.committed).toBe(180000);
    expect(attack.power).toBeGreaterThan(260000);
    fight(g, p, [a], [b]);
    expect(b.losses).toBeGreaterThan(a.losses * 5);
    expect(90 - b.morale).toBeGreaterThan((90 - a.morale) * 10);
    expect(g.ops.battles[0].forces[0].breakdown?.reserves).toBeGreaterThan(1.5);
    const before = a.losses;
    b.order = { mode: 'Rail', path: ['Warsaw'], duration: 10, progress: 0, elapsed: 0 };
    fight(g, p, [a], [b]);
    expect(a.losses).toBe(before);
  });
  it('favors armor specialists on plains, penalizes wear, and rewards anti-tank screens', () => {
    const { g, a, b, p } = scenario();
    a.armor = true;
    const base = power(g, a, p, true);
    a.trait = 'Panzer Spearhead';
    expect(power(g, a, p, true)).toBeGreaterThan(1.5 * base);
    const open = power(g, a, p, true);
    a.equipment = 35;
    expect(power(g, a, p, true)).toBeLessThan(0.4 * open);
    a.equipment = 100;
    b.armament = 'antitank';
    const againstTanks = deployment(g, [b], p, false, 1, [a]).power;
    a.armor = false;
    expect(againstTanks).toBeGreaterThan(1.5 * deployment(g, [b], p, false, 1, [a]).power);
    a.armor = true;
    g.countries.DE.stock.oil = 0;
    expect(power(g, a, p, true)).toBeLessThan(0.4 * open);
    g.countries.DE.stock.oil = 100;
    expect(power(g, a, { ...p, terrain: 'mountain' }, true)).toBeLessThan(open * 0.5);
  });
  it('combines actual infantry, armor, fire support and air cover, excluding token detachments', () => {
    const { g, a, p } = scenario();
    const b = { ...a, id: 'wing', armor: true, coverUntil: 100 };
    a.armament = 'guns';
    expect(deployment(g, [a, b], p, true, 1).combined).toBeCloseTo(1.35);
    b.troops = 1000;
    expect(deployment(g, [a, b], p, true, 1).combined).toBe(1);
    b.troops = 100000;
    b.supply = 0;
    expect(deployment(g, [a, b], p, true, 1).combined).toBe(1);
    const normal = power(g, b, p, true);
    b.pocket = b.reserveDays / 2;
    expect(power(g, b, p, true)).toBeCloseTo(normal * 0.75);
  });
  it('changes commanders without moving men or weapons and prevents staff hopping', () => {
    const g = start(),
      [a, , , b] = g.armies;
    const leader = b.commander;
    const troops = a.troops;
    expect(exchangeCommand(g, a, b)).toBe('');
    expect(a.commander).toBe(leader);
    expect(a.troops).toBe(troops);
    expect(a.assembling).toBe(3);
    expect(exchangeCommand(g, a, b)).toBeTruthy();
    expect(leadership(g, a, g.land.Poznań, true, 2).leadership).toBeGreaterThan(1.5);
  });
  it('plans a real timed infantry and armor breakthrough, with a barrage saved for contact', () => {
    const g = start();
    const blitz = discoverManeuvers(g).find((m) => m.kind === 'blitzkrieg')!;
    expect(blitz).toBeDefined();
    const stored = g.ops.stores.shells;
    expect(executeManeuver(g, blitz)).toBe('');
    const pair = g.armies.filter((a) => a.order?.schedule);
    expect(pair.length).toBe(2);
    expect(pair[0].order!.schedule!.arrival).toBe(pair[1].order!.schedule!.arrival);
    expect(g.ops.stores.shells).toBe(stored);
    expect(executeManeuver(g, blitz)).toBeTruthy();
    fight(g, g.land[blitz.target], pair, [armyOf(g, 'PL')[0]]);
    expect(g.ops.stores.shells).toBe(stored - 1);
  });
  it('previews a real cutoff and excludes the enemy when an alternate road is open', () => {
    const g = start();
    expect(threatenedPocket(g, 'Kraków').some((u) => u.at === 'Katowice')).toBe(false);
    g.land.Częstochowa.owner = 'DE';
    expect(threatenedPocket(g, 'Kraków').some((u) => u.at === 'Katowice')).toBe(true);
  });
});

describe('March and strategic commitments', () => {
  it('schedules real rest without losing morale before contact on a forced march', () => {
    const g = start(),
      a = g.armies[2];
    const route = estimate(g, a, 'Bydgoszcz', 'Forced') as Estimate;
    const regular = estimate(g, a, 'Bydgoszcz', 'March') as Estimate;
    expect(route.hours).toBeLessThan(regular.hours);
    expect(route.strength).toBeLessThan(regular.strength);
    expect(route.restHours).toBeGreaterThan(0);
    const initial = a.morale;
    expect(assign(g, a, 'Bydgoszcz', 'Forced')).toBe('');
    let resting = 0;
    for (let i = 0; i < route.hours - 1; i++) {
      tick(g);
      if (a.order?.resting) resting++;
    }
    expect(resting).toBe(route.restHours);
    expect(a.morale).toBeGreaterThanOrEqual(initial);
    expect(Math.round(a.morale)).toBe(route.morale);
    tick(g);
    expect(a.fighting).toBe(true);
  });
  it('retains a weekly comparison across a save and rolls it over once', () => {
    const g = start();
    expect(nextCouncil(g)).toBe(week);
    g.land.Katowice.owner = 'DE';
    g.countries.DE.reserve -= 5000;
    tick(g, 30);
    const saved = parseCampaign(atlas, serializeCampaign(g))!;
    tick(saved, week - 30);
    expect(saved.ops.council!.last).toMatchObject({ gained: ['Katowice'], reserve: -5000 });
    expect(nextCouncil(saved)).toBe(2 * week);
    tick(saved, week);
    expect(saved.ops.council!.last?.gained).toEqual([]);
  });
  it('respects activation, reach, lock, stock shortages and loss of the field HQ', () => {
    const g = start(),
      c = g.countries.DE;
    expect(deployHQ(g, 'Warsaw', 'defense')).toBeTruthy();
    expect(deployHQ(g, 'Breslau', 'offensive')).toBe('');
    expect(fieldPriority(g, g.armies[0])).toBeUndefined();
    expect(withdrawHQ(g)).toBeTruthy();
    tick(g, 72);
    expect(fieldPriority(g, g.armies[0])).toBe('offensive');
    expect(fieldPriority(g, g.armies[6])).toBeUndefined();
    c.stock.oil = 0;
    c.stock.coal = 0;
    c.stock.steel = 0;
    for (const p of Object.values(g.land))
      if (p.owner === 'DE') {
        p.resource = 'rare';
        p.sites.refinery = 0;
      }
    economy(g);
    expect(c.headquarters?.shortage).toBe(true);
    g.land.Breslau.owner = 'PL';
    refreshSupply(g);
    expect(c.headquarters).toBeUndefined();
    expect(deployHQ(g, 'Berlin', 'defense')).toMatch(/Rebuilding/);
    c.stock.oil = c.stock.steel = 100;
    g.hour = c.rebuildingUntil!;
    expect(deployHQ(g, 'Berlin', 'defense')).toBe('');
    g.hour += week * 2;
    expect(withdrawHQ(g)).toBe('');
  });
  it('charges for rearmament, releases the factory and waits for a safe handover', () => {
    const g = start(),
      c = g.countries.DE,
      a = g.armies[0],
      cap = available(g, c);
    expect(rearm(g, a, 'guns')).toBe('');
    expect(rearm(g, a, 'tanks')).toBeTruthy();
    expect(available(g, c)).toBeLessThan(cap);
    a.fighting = true;
    for (let i = 0; i < 14; i++) economy(g);
    expect(available(g, c)).toBe(cap);
    expect(deliveryStatus(g, c, a)).toMatch(/Awaiting/);
    a.fighting = false;
    economy(g);
    expect(a.armament).toBe('guns');
    expect(c.program).toBeUndefined();
  });
  it('restores a training queue, deploys a full army and accepts field orders', () => {
    const before = start();
    const count = armyOf(before, 'DE').length;
    expect(mobilize(before, 'Berlin', 150000, false)).toBe('');
    economy(before);
    const g = parseCampaign(atlas, serializeCampaign(before))!;
    const [order] = g.ops.mobilization!;
    const days = order.days;
    expect(days).toBe(order.duration - 1);
    for (let day = 0; day < days; day++) economy(g);
    const troops = armyOf(g, 'DE');
    expect(troops).toHaveLength(count + 1);
    const army = troops.at(-1)!;
    expect(army).toMatchObject({
      at: 'Berlin',
      troops: 150000,
      equipment: 100,
      training: 0,
      armor: false,
    });
    expect(army.name).toContain('Infantry Army');
    expect(assign(g, army, 'Breslau', 'March')).toBe('');
    expect(army.order?.path.at(-1)).toBe('Breslau');
    expect(new Set(troops.map((a) => a.id)).size).toBe(troops.length);
  });
  it('trains parallel units, suspends at lost depots and returns only unused materials', () => {
    const g = start(),
      c = g.countries.DE;
    const before = c.reserve;
    expect(mobilize(g, 'Warsaw', 15000, true)).toBeTruthy();
    expect(mobilize(g, 'Berlin', -1, true)).toBeTruthy();
    expect(mobilize(g, 'Berlin', 15000, true)).toBe('');
    expect(mobilize(g, 'Breslau', 150000, false)).toBe('');
    const [armor, inf] = g.ops.mobilization!;
    expect(c.reserve).toBe(before - 165000);
    economy(g);
    g.land.Breslau.owner = 'PL';
    expect(trainingDelay(g, inf)).toMatch(/Suspended/);
    economy(g);
    expect(inf.days).toBe(inf.duration - 1);
    const steel = c.stock.steel;
    cancelMuster(g, inf);
    cancelMuster(g, inf);
    expect(c.reserve).toBe(before - 15000);
    expect(c.stock.steel - steel).toBeLessThan(inf.steel);
    for (let i = 0; i < armor.duration - 2; i++) economy(g);
    expect(g.armies.at(-1)).toMatchObject({
      armor: true,
      troops: 15000,
      training: 0,
      at: 'Berlin',
    });
    expect(g.ops.mobilization).toHaveLength(0);
  });
});

describe('Operational supply and reserves', () => {
  it('forecasts local demand and pauses dispatch when national fuel runs out', () => {
    const g = start(),
      c = g.countries.DE;
    expect(openRoad(g, 'Breslau')).toBe('');
    const r = c.express!,
      a = g.armies[0];
    a.supply = 50;
    const forecast = roadOutlook(g, c, r);
    expect(forecast.daily).toBe(demand(a));
    expect(forecast.throughput).toBe(Math.floor((24 * cargo) / r.hours));
    c.stock.oil = 0;
    g.hour = r.arrival!;
    serviceRoad(g, c);
    expect(r.blocked).toContain('fuel');
    expect(r.stock).toBe(cargo - demand(a));
    expect(r.arrival).toBeUndefined();
    c.stock.oil = r.fuel;
    serviceRoad(g, c);
    expect(r.arrival).toBe(g.hour + r.hours);
    expect(c.stock.oil).toBe(0);
  });
  it('pays for each real trip, delays a blocked convoy and loses stores on capture', () => {
    const g = start(),
      c = g.countries.DE;
    const fuel = c.stock.oil,
      trucks = g.ops.stores.trucks;
    expect(openRoad(g, 'Berlin')).toBeTruthy();
    expect(openRoad(g, 'Warsaw')).toBeTruthy();
    expect(openRoad(g, 'Breslau')).toBe('');
    expect(openRoad(g, 'Breslau')).toBeTruthy();
    const r = c.express!;
    expect(c.stock.oil).toBe(fuel - r.fuel);
    expect(g.ops.stores.trucks).toBe(trucks - 1);
    const source = g.land[r.path[0]];
    const due = r.arrival!;
    source.raidUntil = 10;
    tick(g, 9);
    expect(r.arrival).toBe(due + 9);
    expect(r.blocked).toContain(source.name);
    const x = parseCampaign(atlas, serializeCampaign(g))!;
    const saved = x.countries.DE.express!;
    tick(x, due);
    expect(saved.delivered).toBe(cargo);
    expect(saved.blocked).toBeFalsy();
    expect(saved.arrival).toBe(x.hour + r.hours);
    tick(x, r.hours * 3);
    expect(saved.stock).toBe(capacity);
    expect(saved.arrival).toBeUndefined();
    x.land.Breslau.owner = 'PL';
    tick(x);
    expect(x.countries.DE.express).toBeUndefined();
    closeRoad(g);
    expect(c.express).toBeUndefined();
  });
  it('feeds a priority command in a cut pocket for exactly one day without opening an escape', () => {
    const g = start(),
      c = g.countries.DE,
      [a, b] = g.armies;
    expect(openRoad(g, 'Breslau')).toBe('');
    const r = c.express!;
    b.at = a.at;
    a.supply = b.supply = 0;
    b.armor = true;
    a.rationHour = b.rationHour = g.hour;
    r.priority = b.id;
    r.stock = demand(b);
    g.land[r.path[0]].owner = 'PL';
    const before = power(g, b, g.land.Breslau, false);
    serviceRoad(g, c);
    expect(r.blocked).toBeTruthy();
    expect(r.stock).toBe(0);
    expect(b.supply).toBe(0);
    expect(power(g, b, g.land.Breslau, false)).toBeGreaterThan(2 * before);
    expect(a.fieldUntil).toBeUndefined();
    g.hour += 24;
    consumeRations(g, a);
    consumeRations(g, b);
    expect(b.pocket).toBe(0);
    expect(a.pocket).toBe(1);
    expect(power(g, b, g.land.Breslau, false)).toBeCloseTo(before);
    g.hour += 24;
    consumeRations(g, b);
    expect(b.pocket).toBe(1);
  });
  it('penalizes broken rail beyond the frontier and restores supply when repaired', () => {
    const g = start(),
      a = g.armies[0];
    const p = g.land.Poznań;
    a.at = p.name;
    p.owner = a.nation;
    p.sites.depot = 0;
    const good = trace(g, a).supply;
    p.damage = 75;
    expect(trace(g, a).supply).toBeLessThan(good - 10);
    p.damage = 0;
    expect(trace(g, a).supply).toBe(good);
  });
  it('waits for contact, releases after reload and stops if an unapproved attack would follow', () => {
    const g = start(),
      [a, isolated, b] = g.armies;
    expect(setReserve(g, isolated, { sector: a.at, mode: 'March', counter: false })).toContain(
      'land route',
    );
    expect(setReserve(g, b, { sector: a.at, mode: 'Motorized', counter: false })).toBe('');
    tick(g);
    const x = parseCampaign(atlas, serializeCampaign(g))!;
    const [guard, , reserve] = x.armies;
    expect(reserve.order).toBeUndefined();
    guard.fighting = true;
    guard.order = { path: ['Poznań'], mode: 'March', duration: 10, progress: 1, elapsed: 10 };
    releaseReserves(x);
    expect(reserve.watch?.sector).toBe(guard.at);
    guard.order = undefined;
    releaseReserves(x);
    expect(reserve.watch).toBeUndefined();
    expect(reserve.order?.relief).toBe(guard.at);
    expect(reserve.at).not.toBe(guard.at);
    x.land[guard.at].owner = 'PL';
    tick(x);
    expect(reserve.order).toBeUndefined();
  });
  it('requires explicit permission to counterattack and honors superseding orders', () => {
    for (const counter of [false, true]) {
      const g = start(),
        [a, , b] = g.armies;
      expect(setReserve(g, b, { sector: a.at, mode: 'March', counter })).toBe('');
      g.land[a.at].owner = 'PL';
      releaseReserves(g);
      expect(!!b.order).toBe(counter);
      expect(b.watch).toBeUndefined();
    }
    const g = start(),
      [a, , b] = g.armies;
    expect(setReserve(g, b, { sector: a.at, mode: 'March', counter: true })).toBe('');
    expect(assign(g, b, 'Berlin', 'March')).toBe('');
    expect(b.watch).toBeUndefined();
  });
});

describe('Carrier air groups', () => {
  it('launches both waves from the same opening deck strength before interceptions', () => {
    const g = campaign(atlas, 'GB', { difficulty: 'Easy' }),
      a = fleetsOf(g, 'GB')[0];
    a.airPlan = 'Strike';
    const b = { ...structuredClone(a), nation: 'DE', name: 'Opposing carriers' };
    g.land[a.at].weather = 'Clear';
    const opening = airGroup(a);
    const action = resolveNavalBattle(g, a, b)!;
    const launches = action.phases!.filter((line) =>
      line.includes('launched ' + opening.bombers + ' bombers'),
    );
    expect(launches).toHaveLength(2);
    expect(aboard(a)).toBe(aboard(b));
    expect(aboard(a)).toBeLessThan(opening.planes);
  });
  it('launches off the coast, takes losses, saves in flight, recovers and replaces aircraft', () => {
    const g = campaign(atlas, 'GB', { difficulty: 'Easy' });
    const f = fleetsOf(g, 'GB')[0];
    const capacity = hangars(f);
    f.airPlan = 'Screen';
    const screen = airGroup(f);
    f.airPlan = 'Strike';
    expect(airGroup(f).bombers).toBeGreaterThan(screen.bombers);
    expect(orderFleet(g, f, 'Strike', 'Wilhelmshaven')).toBe('');
    const r = f.raid!;
    expect(raidPhase(g, f)).toContain('Sailing');
    for (; g.hour < r.launch;) {
      g.hour++;
      tickNavy(g);
    }
    expect(aboard(f) + r.bombers + r.escorts).toBe(capacity);
    expect(raidPhase(g, f)).toContain('inbound');
    expect(orderFleet(g, f, 'Repair')).toBeTruthy();
    const x = parseCampaign(atlas, serializeCampaign(g))!,
      saved = fleetsOf(x, 'GB')[0];
    for (; x.hour < r.impact;) {
      x.hour++;
      tickNavy(x);
    }
    expect(saved.at).toBe(f.at);
    expect(saved.raid!.lost).toBeGreaterThan(0);
    expect(x.ops.navalActions?.[0].phases?.join(' ')).toContain('bombers');
    const lost = saved.raid!.lost;
    for (; x.hour < r.recover;) {
      x.hour++;
      tickNavy(x);
    }
    expect(aboard(saved)).toBe(capacity - lost);
    expect(raidPhase(x, saved)).toContain('Withdrawing');
    for (; x.hour < r.returnAt;) {
      x.hour++;
      tickNavy(x);
    }
    expect(saved.raid).toBeUndefined();
    x.hour += 24 - (x.hour % 24);
    tickNavy(x);
    expect(aboard(saved)).toBeGreaterThan(capacity - lost);
  });
  it('respects interception and aborts a strike into severe weather', () => {
    expect(intercept(40, 10, 120, 55).through).toBeLessThan(intercept(40, 10, 0, 0).through);
    const g = campaign(atlas, 'GB', { difficulty: 'Easy' }),
      f = fleetsOf(g, 'GB')[0];
    orderFleet(g, f, 'Strike', 'Wilhelmshaven');
    const r = f.raid!;
    g.hour = r.launch;
    tickNavy(g);
    g.land.Wilhelmshaven.weather = 'Storm';
    g.hour = r.impact;
    tickNavy(g);
    expect(f.lastStrike).toBeUndefined();
    g.hour = r.recover;
    tickNavy(g);
    expect(aboard(f)).toBe(hangars(f));
  });
});
