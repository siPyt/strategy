import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { Atlas, armyOf, atWar, dateCode, wolf, Game } from '../src/app/models/game.types';
import { campaign, power, surrender, tick } from '../src/app/services/game-engine.service';
import { startingForces } from '../src/app/services/game-data.service';
import {
  trace,
  travelHours,
  assign,
  dailyCondition,
  refreshSupply,
  route,
  congestion,
} from '../src/app/services/logistics.service';
import { build, economy, recruit, reinforce, available } from '../src/app/services/economy.service';
import { negotiate, momentum } from '../src/app/services/diplomacy.service';
import { sortie, unlocked, visible, radius } from '../src/app/services/recon.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
const start = (id = 'DE') => campaign(atlas, id, { openingOrders: true, pace: 'Standard' });
function goTo(g: Game, year: number, month: number) {
  g.hour = (Date.UTC(year, month - 1, 1, 6) - Date.UTC(1939, 8, 1, 6)) / 3600000;
}
describe('September campaign', () => {
  it('can start with every command, linked provinces, valid capital and a standing army', () => {
    for (const id of Object.keys(atlas.borders)) {
      const g = start(id);
      const army = armyOf(g, id);
      expect(army.length).toBeGreaterThan(0);
      expect(army.every((a) => a.troops > 0 && a.commander && g.land[a.at] && a.supply > 0)).toBe(
        true,
      );
      expect(startingForces[id].troops).toBe(army.reduce((n, a) => n + a.troops, 0));
      expect(startingForces[id].reserves).toBe(g.countries[id].reserve);
      expect(g.land[g.countries[id].capital].owner).toBe(id);
    }
    expect(startingForces.FI).toMatchObject({ troops: 144000, reserves: 410000 });
    const g = start();
    for (const p of Object.values(g.land))
      for (const key of p.links) expect(g.land[key].links, p.name + ' ' + key).toContain(p.name);
    expect(g.armies.filter((a) => !a.supply).map((a) => a.name)).toEqual([]);
    expect(dateCode(g)).toBe(193909);
  });
  it('starts with editable orders and runs a computer front for two months', () => {
    const g = start();
    expect(g.armies[0].order?.path.at(-1)).toBe('Częstochowa');
    tick(g, 24 * 60);
    expect(g.hour).toBe(1440);
    expect(g.log.some((e) => e.message.includes('captures'))).toBe(true);
    for (const a of g.armies) expect(a.morale).toBeGreaterThanOrEqual(0);
  });
  it('closes a land pocket, captures its general, and shocks the home front', () => {
    const g = start(),
      a = g.armies[0];
    a.order = undefined;
    g.armies = [a];
    g.countries.DE.wars = [];
    for (const key of g.land[a.at].links) g.land[key].owner = 'PL';
    refreshSupply(g);
    expect(a.supply).toBe(0);
    tick(g, 24 * a.reserveDays);
    expect(g.countries.DE.captured).toContain(a.commander);
    expect(g.countries.DE.support).toBeLessThan(20);
    expect(g.countries.DE.pows).toBeGreaterThan(0);
  });
  it('returns support through a break in the ring and preserves a coastal convoy', () => {
    const g = start();
    const a = g.armies[0];
    a.at = 'Königsberg';
    expect(trace(g, a).supply).toBeGreaterThan(0);
    g.land.Königsberg.raidUntil = 24;
    expect(trace(g, a).supply).toBe(0);
    g.land.Gdynia.owner = 'DE';
    expect(trace(g, a).supply).toBeGreaterThan(0);
  });
  it('evacuates the BEF over several days with permanent equipment loss', () => {
    const g = start('GB'),
      a = armyOf(g, 'GB')[0];
    g.armies = [a];
    g.countries.GB.wars = [];
    expect(assign(g, a, 'Paris', 'Evacuate')).toBeTruthy();
    expect(assign(g, a, 'Dover', 'Evacuate')).toBe('');
    expect(a.order!.duration).toBeGreaterThan(72);
    tick(g, 240);
    expect(a.at).toBe('Dover');
    expect(a.equipment).toBeLessThan(20);
  });
  it('checks rail and road access and applies reassembly delay', () => {
    const g = start(),
      a = g.armies[0];
    g.armies = [a];
    expect(assign(g, a, 'Warsaw', 'Rail')).toBeTruthy();
    expect(assign(g, a, 'Bern', 'March')).toBeTruthy();
    expect(assign(g, a, 'Dresden', 'Rail')).toBe('');
    tick(g, a.order!.duration + 1);
    expect(a.at).toBe('Dresden');
    expect(a.assembling).toBeGreaterThan(0);
    expect(assign(g, a, 'Berlin', 'March')).toBeTruthy();
  });
  it('computes travel, company and exhaustion effects from terrain', () => {
    const g = start(),
      [a, b] = g.armies;
    const p = g.land.Bern;
    expect(travelHours(g, a, p, 'Forced')).toBeLessThan(travelHours(g, a, p, 'March'));
    const speed = travelHours(g, a, p, 'Motorized');
    p.weather = 'Mud';
    expect(travelHours(g, a, p, 'Motorized')).toBeGreaterThan(speed * 2);
    b.at = a.at;
    b.order = a.order;
    expect(congestion(g, a)).toBe(true);
    const strength = power(g, a, p, true);
    a.fatigue = 90;
    a.hunger = 95;
    a.supply = 0;
    a.training = 120;
    dailyCondition(g, a);
    expect(power(g, a, p, true)).toBeLessThan(strength * 0.5);
    expect(power(g, a, p, false)).toBeGreaterThan(power(g, a, g.land.Berlin, false));
    expect(route(g, 'DE', 'Berlin', 'Warsaw')).toEqual([]);
  });
  it('handles a capital loss and stops defeated commands', () => {
    const g = start('PL');
    g.land.Warsaw.owner = 'DE';
    g.countries.PL.support = 5;
    tick(g, 48);
    expect(g.outcome).toBe('Defeat');
    expect(g.hour).toBe(24);
  });
});
describe('Industry and diplomacy', () => {
  it('reserves factories and engineers then completes works', () => {
    const g = start(),
      p = g.land.Munich,
      c = g.countries.DE;
    expect(build(g, p, 'port')).toBeTruthy();
    expect(build(g, p, 'rocket')).toBeTruthy();
    expect(build(g, p, 'depot')).toBe('');
    expect(available(g, c)).toBe(c.industry - 12);
    expect(build(g, p, 'fort')).toBeTruthy();
    for (let i = 0; i < 5; i++) economy(g);
    expect(p.sites.depot).toBe(1);
    expect(available(g, c)).toBe(c.industry);
    expect(build(g, g.land.Berlin, 'depot')).toBeTruthy();
    goTo(g, 1944, 6);
    expect(build(g, g.land.Berlin, 'rocket')).toBe('');
  });
  it('converts resources and trains conscripts', () => {
    const g = start();
    const a = g.armies[0];
    expect(reinforce(g, a)).toBeTruthy();
    a.order = undefined;
    expect(reinforce(g, a)).toBe('');
    expect(a.assembling).toBe(7);
    const c = g.countries.DE;
    const n = g.armies.length;
    expect(recruit(g)).toBe('');
    expect(g.armies[n].training).toBe(180);
    dailyCondition(g, g.armies[n]);
    expect(g.armies[n].training).toBe(179);
    c.reserve = 0;
    expect(recruit(g)).toBeTruthy();
  });
  it('mobilizes a neutral, reacts to pressure and signs peace after losses', () => {
    const g = start();
    expect(negotiate(g, 'CH', 'Declare war')).toBe('');
    expect(g.countries.CH.side).toBe('Allies');
    expect(atWar(g, 'CH', 'DE')).toBe(true);
    expect(negotiate(g, 'CH', 'Trade')).toBeTruthy();
    expect(negotiate(g, 'CH', 'Armistice')).toBeTruthy();
    surrender(g, armyOf(g, 'CH')[0], 'DE');
    expect(negotiate(g, 'CH', 'Armistice')).toBe('');
    expect(g.countries.CH.pows).toBe(0);
    expect(g.countries.CH.pact).toContain('DE');
  });
  it('uses pacts, access, embargoes, diplomatic cooldowns and alignment', () => {
    const g = start();
    expect(negotiate(g, 'SE', 'Staging')).toBeTruthy();
    expect(negotiate(g, 'SE', 'Pact')).toBe('');
    expect(negotiate(g, 'SE', 'Staging')).toBe('');
    negotiate(g, 'SE', 'Trade');
    economy(g);
    expect(g.countries.SE.trade).toContain('DE');
    negotiate(g, 'SE', 'Embargo');
    expect(negotiate(g, 'SE', 'Trade')).toBeTruthy();
    expect(negotiate(g, 'ES', 'Invite')).toBeTruthy();
    expect(negotiate(g, 'ES', 'Influence')).toBe('');
    expect(negotiate(g, 'ES', 'Lend-lease')).toBeTruthy();
    g.hour += 120;
    expect(negotiate(g, 'ES', 'Lend-lease')).toBe('');
    expect(negotiate(g, 'ES', 'Invite')).toBe('');
    expect(atWar(g, 'ES', 'PL')).toBe(true);
    momentum(g, 'DE', 95);
    expect(g.countries.HU.side).toBe('Axis');
    const n = start('IE');
    expect(negotiate(n, 'GB', 'Invite')).toBe('');
  });
});
describe('Physical reconnaissance and technology', () => {
  it('limits line of sight, weather, range and contact time', () => {
    const g = start();
    const a = armyOf(g, 'SU')[0];
    a.at = 'Minsk';
    expect(visible(g, a)).toBe(false);
    g.land.Minsk.weather = 'Fog';
    expect(sortie(g, 'Berlin', 'Minsk', 'Recon')).toBeTruthy();
    expect(sortie(g, 'Berlin', 'Baku', 'Recon')).toBeTruthy();
    g.land.Minsk.weather = 'Clear';
    g.land.Königsberg.sites.airbase = 3;
    expect(sortie(g, 'Königsberg', 'Minsk', 'Recon')).toBe('');
    expect(visible(g, a)).toBe(true);
    g.hour += 73;
    expect(visible(g, a)).toBe(false);
    expect(sortie(g, 'Berlin', 'Minsk', 'Bombing')).toBeTruthy();
  });
  it('locks dated weapons to the specified commands', () => {
    const g = start();
    expect(unlocked(g, 'Atomic')).toBe(false);
    goTo(g, 1941, 6);
    expect(wolf(g)).toBe(true);
    goTo(g, 1944, 6);
    expect(unlocked(g, 'V-1')).toBe(true);
    expect(unlocked(g, 'V-2')).toBe(false);
    goTo(g, 1944, 9);
    g.land.Breslau.sites.rocket = 1;
    g.land.Poznań.weather = 'Storm';
    expect(sortie(g, 'Breslau', 'Poznań', 'V-2')).toBe('');
    expect(g.land.Poznań.damage).toBeGreaterThan(0);
    goTo(g, 1945, 7);
    expect(unlocked(g, 'Atomic')).toBe(true);
    g.player = 'US';
    expect(unlocked(g, 'Atomic')).toBe(true);
    expect(unlocked(g, 'V-1')).toBe(false);
    g.player = 'SU';
    expect(unlocked(g, 'Atomic')).toBe(false);
    goTo(g, 1949, 8);
    expect(unlocked(g, 'Atomic')).toBe(true);
    expect(radius(g, g.land.Moscow, 'Atomic')).toBeGreaterThan(0);
  });
  it('delivers air relief and makes bombing consume fuel', () => {
    const g = start();
    const a = g.armies[0];
    a.pocket = 4;
    a.hunger = 80;
    expect(sortie(g, 'Berlin', 'Breslau', 'Airlift')).toBe('');
    expect(a.pocket).toBe(1);
    expect(sortie(g, 'Berlin', 'Poznań', 'Bombing')).toBeTruthy();
    g.hour += 24;
    const fuel = g.countries.DE.stock.oil;
    expect(sortie(g, 'Berlin', 'Poznań', 'Bombing')).toBe('');
    expect(g.countries.DE.stock.oil).toBe(fuel - 12);
  });
});
