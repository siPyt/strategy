import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { Atlas, Army, armyOf, Game } from '../src/app/models/game.types';
import { campaign, power, tick } from '../src/app/services/game-engine.service';
import { attachGeography, road, position } from '../src/app/services/geography.service';
import {
  elements,
  organization,
  detach,
  reunite,
  zoomLevel,
} from '../src/app/services/formations.service';
import { checkRoute, assign, travelHours } from '../src/app/services/logistics.service';
import { plan, posture } from '../src/app/services/planning.service';
import { estimate, Estimate } from '../src/app/services/estimate.service';
import { dailyFuel, hoursLeft, refreshSupply } from '../src/app/services/logistics.service';
import {
  useStores,
  resolveObjectives,
  objectives,
  enact,
} from '../src/app/services/operations.service';
import {
  commission,
  cancelBatch,
  economy,
  available,
  recruit,
} from '../src/app/services/economy.service';
import { recordContacts, sortie } from '../src/app/services/recon.service';
import { saveCampaign, loadCampaign } from '../src/app/services/campaign-storage';
import { negotiate } from '../src/app/services/diplomacy.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
const start = () => campaign(atlas, 'DE', { openingOrders: true, pace: 'Standard' });
describe('Geography and planning', () => {
  it('models both directions of each corridor, with asymmetric climbs and reversible crossings', () => {
    const g = start();
    for (const p of Object.values(g.land))
      for (const k of p.links) {
        const q = g.land[k],
          way = road(p, q);
        expect(way.distance).toBeGreaterThan(0);
        expect(way.river).toBe(road(q, p).river);
        expect(way.climb).toBe(q.roads![p.name][3]);
        expect(way.elevations).toEqual([...road(q, p).elevations].reverse());
        if (p.core !== 'US') expect(way.elevations.length).toBe(49);
      }
    expect(g.land.Warsaw.crossings.Mława).toBe('Vistula');
    const a = g.armies[0];
    a.order!.progress = 0.5;
    expect(position(g, a).x).toBeGreaterThan(g.land.Breslau.x);
  });
  it('uses an indirect route when the direct crossing is slower, with no cost during preview', () => {
    const g = start(),
      a = g.armies[0],
      p = g.land.Breslau;
    p.roads = { ...p.roads, Częstochowa: [350, 300, 150, 100, []] };
    const stock = { ...g.countries.DE.stock };
    const via = checkRoute(g, a, 'Częstochowa', 'March') as string[];
    expect(via).toEqual(['Oppeln', 'Częstochowa']);
    expect(g.countries.DE.stock).toEqual(stock);
  });
  it('executes the chosen approach, rejecting hostile waypoints without changing orders', () => {
    const g = start(),
      a = g.armies[0];
    const forecast = estimate(g, a, 'Dresden', 'March', 'Prague') as Estimate;
    expect(forecast.path).toEqual(['Prague', 'Dresden']);
    expect(forecast.legs[1].key).toBe('Dresden');
    expect(assign(g, a, 'Dresden', 'March', 'Prague')).toBe('');
    expect(a.order?.path).toEqual(forecast.path);
    expect(assign(g, a, 'Dresden', 'March', 'Poznań')).toContain('friendly');
    expect(assign(g, a, 'Dresden', 'Transport', 'Prague')).toContain('directly');
    expect(a.order?.path).toEqual(forecast.path);
    a.order!.progress = 1;
    tick(g);
    expect(a.at).toBe('Prague');
    expect(a.order?.path).toEqual(['Dresden']);
  });
  it('can leave all German units at home for a month without triggering an Allied invasion', () => {
    const g = start();
    for (const a of armyOf(g, 'DE')) a.order = undefined;
    for (let i = 0; i < 30; i++) {
      tick(g, 24);
      for (const c of ['PL', 'FR', 'GB'])
        for (const a of armyOf(g, c)) {
          expect(g.land[a.at].core).not.toBe('DE');
          expect(a.order?.path.some((k) => g.land[k].core === 'DE')).toBeFalsy();
        }
    }
    expect(g.ops.battles).toHaveLength(0);
    expect(posture(g, g.countries.PL)).toBe('Territorial defense');
    g.land.Poznań.owner = 'DE';
    expect(posture(g, g.countries.PL)).toMatch(/Recover/);
    plan(g, g.countries.PL);
  });
  it('recovers a lost Polish sector but refuses orders across the German frontier', () => {
    const g = start();
    for (const a of armyOf(g, 'DE')) a.order = undefined;
    const force = armyOf(g, 'PL')[0];
    expect(assign(g, force, 'Breslau', 'March')).toBe('');
    force.order!.progress = 1;
    tick(g);
    expect(force.order).toBeUndefined();
    expect(g.ops.battles).toHaveLength(0);
    force.at = 'Łódź';
    g.land.Poznań.owner = 'DE';
    refreshSupply(g);
    plan(g, g.countries.PL);
    const relief = armyOf(g, 'PL').find((a) => a.order?.path.at(-1) === 'Poznań');
    expect(relief?.intent).toBe('Recover Poznań');
  });
  it('estimates an intact train journey before committing resources', () => {
    const g = start(),
      a = g.armies[0],
      coal = g.countries.DE.stock.coal;
    const previous = structuredClone(a.order);
    const forecast = estimate(g, a, 'Dresden', 'Rail') as Estimate;
    expect(forecast.distance).toBeGreaterThan(0);
    expect(a.order).toEqual(previous);
    expect(g.countries.DE.stock.coal).toBe(coal);
    expect(assign(g, a, 'Dresden', 'Rail')).toBe('');
    expect(g.countries.DE.stock.coal).toBe(coal - forecast.coal);
    tick(g, forecast.hours - 1);
    expect(a.at).not.toBe('Dresden');
    tick(g);
    expect(a.at).toBe('Dresden');
    expect(a.assembling).toBe(3);
  });
  it('models contact, terrain, traffic, logistics and hourly rest in route forecasts', () => {
    const g = start(),
      a = g.armies[0];
    expect(typeof estimate(g, a, 'Breslau', 'March')).toBe('string');
    const forecast = estimate(g, a, 'Poznań', 'Motorized') as Estimate;
    expect(forecast.enemy).toBeGreaterThan(0);
    expect(forecast.ratio).toBeGreaterThan(0);
    expect(forecast.warnings.join(' ')).toContain('Oder');
    expect(forecast.fuel).toBe(Math.ceil((forecast.hours / 24) * dailyFuel(a)));
    const column = g.armies[1];
    column.at = a.at;
    assign(g, column, 'Poznań', 'Motorized');
    const delayed = estimate(g, a, 'Poznań', 'Motorized') as Estimate;
    expect(delayed.hours).toBeGreaterThan(forecast.hours);
    expect(delayed.legs[0].traffic).toBe(true);
    expect(hoursLeft(3, 0, false, 55)).toBe(3);
    expect(hoursLeft(4, 0, false, 55)).toBe(5);
    expect(hoursLeft(4, 0, false, 55, 0.75, 3)).toBe(2);
    expect(hoursLeft(4, 80, true, 90)).toBe(16);
  });
  it('burns motor fuel each hour and only records projected daily demand once', () => {
    const g = start(),
      a = g.armies[0],
      c = g.countries.DE;
    for (const unit of armyOf(g, 'DE')) unit.order = undefined;
    economy(g, false);
    const before = c.stock.oil,
      production = c.daily.oil;
    expect(assign(g, a, 'Dresden', 'Motorized')).toBe('');
    tick(g, 24);
    expect(c.stock.oil).toBeCloseTo(before + production - dailyFuel(a));
    expect(c.daily.oil).toBeCloseTo(production - dailyFuel(a));
  });
  it('forecasts support expiry and fatigue without training, spending or moving any troops', () => {
    const g = start(),
      a = g.armies[0];
    a.training = 10;
    a.fatigue = 74;
    a.truckUntil = 25;
    const before = JSON.stringify(g);
    const forced = estimate(g, a, 'Dresden', 'Forced') as Estimate;
    expect(JSON.stringify(g)).toBe(before);
    expect(forced.restHours).toBeGreaterThan(0);
    expect(forced.fatigue).toBeLessThan(75);
    expect(forced.morale).toBeGreaterThanOrEqual(a.morale);
    a.truckUntil = 2000;
    expect((estimate(g, a, 'Dresden', 'Forced') as Estimate).hours).toBeLessThan(forced.hours);
  });
  it('never grants a neutral defender authority to invade after a declaration', () => {
    const g = start();
    negotiate(g, 'CH', 'Declare war');
    expect(g.countries.DE.invasions).toContain('CH');
    plan(g, g.countries.CH);
    expect(g.countries.CH.invasions).toEqual([]);
    expect(armyOf(g, 'CH')[0].dug).toBeGreaterThan(0);
  });
  it('stops a train before an occupied sector instead of attacking on flatcars', () => {
    const g = start(),
      a = g.armies[0];
    assign(g, a, 'Dresden', 'Rail');
    g.land.Dresden.owner = 'PL';
    tick(g);
    expect(a.order).toBeUndefined();
    expect(a.at).toBe('Breslau');
  });
});
describe('Independent formations', () => {
  it('accounts for every soldier at all scales and after casualties', () => {
    for (const a of start().armies)
      for (const z of [1, 5, 9, 21]) {
        a.troops -= 111;
        expect(elements(a, zoomLevel(z)).reduce((s, n) => s + n.troops, 0)).toBe(a.troops);
      }
  });
  it('detaches, moves and rejoins a division with its remaining troops', () => {
    const g = start(),
      a = g.armies[0],
      initial = a.troops;
    const div = elements(a, 'Division')[1].unit;
    expect(typeof detach(g, a, div.code)).toBe('string');
    a.order = undefined;
    const child = detach(g, a, div.code) as Army;
    expect(child.troops + a.troops).toBe(initial);
    expect(organization(a).some((s) => s.unit.code === div.code)).toBe(false);
    child.at = 'Berlin';
    expect(typeof reunite(g, child)).toBe('string');
    child.at = a.at;
    child.troops -= 350;
    child.morale = 25;
    expect(reunite(g, child)).toBe(a);
    expect(a.troops).toBe(initial - 350);
    expect(a.strength).toBe(initial);
    expect(a.morale).toBeLessThan(92);
  });
  it('conserves motor transport demand after detaching a small reconnaissance battalion', () => {
    const g = start(),
      a = g.armies[0];
    a.order = undefined;
    const before = dailyFuel(a);
    const scout = elements(a, 'Regiment').find((s) => s.unit.arm === 'Recon')!;
    const child = detach(g, a, scout.unit.code) as Army;
    expect(child.trait).toBe('Cavalry Screen');
    expect(dailyFuel(a) + dailyFuel(child)).toBeCloseTo(before);
    expect(dailyFuel(child)).toBeLessThan(0.1);
  });
  it('persists a detachment, battle data, and legacy saves without serializing geometry', () => {
    let data = '';
    vi.stubGlobal('localStorage', {
      setItem: (_key: string, value: string) => (data = value),
      getItem: () => data,
    });
    try {
      const g = start();
      g.armies[0].order = undefined;
      detach(g, g.armies[0], 'I');
      expect(saveCampaign(g)).toBe(true);
      expect(data).not.toContain('crossings');
      const loaded = loadCampaign(atlas)!;
      expect(loaded.armies.at(-1)?.attachment?.parent).toBe('DE0');
      const raw = JSON.parse(data);
      delete raw.ops;
      delete raw.armies[1].formation;
      delete raw.countries.PL.invasions;
      raw.armies.find((a: Army) => a.nation === 'PL').order = { path: ['Breslau'], mode: 'March' };
      data = JSON.stringify(raw);
      expect(armyOf(loadCampaign(atlas)!, 'PL')[0].order).toBeUndefined();
      expect(loadCampaign(atlas)?.armies[1].formation.children.length).toBeGreaterThan(0);
      data = 'bad';
      expect(loadCampaign(atlas)).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
describe('Field service', () => {
  it('tracks losses, contact and real simultaneous flanks at the frontline', () => {
    const g = start(),
      a = g.armies[4],
      b = g.armies[2];
    assign(g, b, 'Poznań', 'March');
    a.order!.progress = 1;
    tick(g, 1);
    const fight = g.ops.battles[0];
    expect(fight.fronts).toBe(1);
    b.order!.progress = 1;
    tick(g, 1);
    expect(fight.fronts).toBe(2);
    expect(g.ops.losses).toBeGreaterThan(0);
    tick(g, 160);
    expect(fight.result).not.toBe('Engaged');
  });
  it('expires reconnaissance without tracking hidden troops', () => {
    const g = start(),
      a = armyOf(g, 'PL')[0];
    expect(g.ops.contacts[a.id].at).toBe('Poznań');
    a.at = 'Moscow';
    g.land.Poznań.owner = 'PL';
    g.hour = 2;
    recordContacts(g);
    expect(g.ops.contacts[a.id]).toBeUndefined();
    g.sightings.Moscow = 4;
    recordContacts(g);
    a.at = 'Baku';
    g.hour = 5;
    recordContacts(g);
    expect(g.ops.contacts[a.id].at).toBe('Moscow');
    g.hour = 200;
    recordContacts(g);
    expect(g.ops.contacts[a.id]).toBeUndefined();
  });
  it('manufactures batches with real IC, cancels unused work and delivers finite support', () => {
    const g = start(),
      c = g.countries.DE,
      a = g.armies[0];
    expect(commission(g, 'shells')).toBe('');
    expect(available(g, c)).toBe(c.industry - 8);
    commission(g, 'parts');
    cancelBatch(g, 1);
    for (let i = 0; i < 4; i++) economy(g);
    expect(g.ops.stores.shells).toBe(6);
    expect(g.ops.production).toBe(1);
    const before = power(g, a, g.land.Warsaw, true);
    expect(useStores(g, a, 'shells')).toBe('');
    expect(useStores(g, a, 'shells')).toBeTruthy();
    expect(power(g, a, g.land.Warsaw, true)).toBeCloseTo(before * 1.25);
    expect(useStores(g, a, 'parts')).toBe('');
    expect(a.equipment).toBe(100);
    a.at = 'Berlin';
    const d = travelHours(g, a, g.land.Dresden, 'March');
    useStores(g, a, 'bridges');
    expect(travelHours(g, a, g.land.Dresden, 'March')).toBeLessThan(d);
    useStores(g, a, 'trucks');
    expect(g.ops.stores.trucks).toBe(1);
    expect(sortie(g, 'Berlin', 'Berlin', 'Air cover')).toBe('');
    expect(a.coverUntil).toBe(72);
  });
  it('records completed objectives once and gives all nations valid sector goals', () => {
    const g = start();
    for (const id of Object.keys(g.countries)) {
      g.player = id;
      for (const obj of objectives(g)) if (obj.place) expect(g.land[obj.place]).toBeTruthy();
    }
    g.player = 'DE';
    g.land.Gdynia.owner = g.land.Bydgoszcz.owner = 'DE';
    resolveObjectives(g);
    resolveObjectives(g);
    expect(g.ops.completed.access).toBe(0);
    expect(g.ops.stores.trucks).toBe(2);
    expect(enact(g, 'industry', true)).toBe('');
    expect(enact(g, 'industry', true)).toBeTruthy();
    expect(recruit(g)).toBe('');
    expect(enact(g, 'reserves', true)).toBe('');
    g.armies[0].hunger = 60;
    expect(enact(g, 'relief', true)).toBe('');
    expect(g.armies[0].hunger).toBe(0);
  });
});
