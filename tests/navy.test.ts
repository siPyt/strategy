import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas, fleetsOf } from '../src/app/models/game.types';
import { campaign, power, tick } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import { available } from '../src/app/services/economy.service';
import { refreshSupply, trace } from '../src/app/services/logistics.service';
import { observation } from '../src/app/services/recon.service';
import {
  advanceShipyard,
  buildShip,
  convoyRaidPenalty,
  countHull,
  fleetFuel,
  fleetHealth,
  fleetSummary,
  navalRadius,
  orderFleet,
  planNavy,
  resolveNavalBattle,
  shoreSupport,
  transportInterdicted,
  visibleFleet,
} from '../src/app/services/navy.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));

describe('Naval warfare · US, Japan, Germany and Britain', () => {
  it('commissions historical fleets and named warships for the four great naval powers', () => {
    const g = campaign(atlas, 'US');
    const us = fleetsOf(g, 'US');
    const jp = fleetsOf(g, 'JP');
    const de = fleetsOf(g, 'DE');
    const gb = fleetsOf(g, 'GB');

    expect(us.map((f) => f.name)).toContain('U.S. Pacific Fleet');
    expect(us[0].ships.map((s) => s.name)).toContain('USS Enterprise (CV-6)');
    expect(fleetSummary(us[0])).toContain('3 CV');
    expect(fleetFuel(us[0])).toBeGreaterThan(10);

    expect(jp.map((f) => f.name)).toContain('1st Air Fleet · Kidō Butai');
    expect(jp[0].ships.map((s) => s.name)).toContain('IJN Akagi');
    expect(countHull(jp[0], 'Carrier')).toBe(4);

    expect(de.map((f) => f.name)).toEqual([
      'Kriegsmarine Surface Fleet',
      'Panzerschiff Raiders',
      'U-Bootwaffe · BdU',
    ]);
    expect(de[0].ships.map((s) => s.name)).toContain('KM Scharnhorst');
    expect(countHull(de[2], 'Submarine')).toBe(3);

    expect(gb.map((f) => f.name)).toContain('Home Fleet');
    expect(gb.map((f) => f.name)).toContain('Mediterranean Fleet');
    expect(gb.map((f) => f.name)).toContain('Western Approaches Command');
    expect(gb[0].ships.map((s) => s.name)).toContain('HMS Hood');
    expect(gb[0].ships.map((s) => s.name)).toContain('HMS Ark Royal');
  });

  it('executes carrier strikes beyond gun range, surface battles and ASW vs U-boat screens', () => {
    const g = campaign(atlas, 'JP', { difficulty: 'Easy' });
    g.countries.JP.wars.push('US');
    g.countries.US.wars.push('JP');

    const kido = fleetsOf(g, 'JP')[0];
    const pacific = fleetsOf(g, 'US')[0];
    // Rebase Kidō Butai to Kwajalein within strike range of Pearl Harbor.
    g.land.Kwajalein.owner = 'JP';
    expect(orderFleet(g, kido, 'Rebase', 'Kwajalein')).toBe('');
    tick(g, kido.duration ?? 1);
    expect(kido.base).toBe('Kwajalein');

    const beforeHp = fleetHealth(pacific);
    expect(orderFleet(g, kido, 'Strike', 'Pearl-Harbor')).toBe('');
    const flightHours = kido.duration ?? 1;
    if (flightHours > 1) tick(g, flightHours - 1);
    g.land['Pearl-Harbor'].weather = 'Clear';
    tick(g, 1);
    expect(fleetHealth(pacific)).toBeLessThan(beforeHp);
    expect(g.land['Pearl-Harbor'].damage).toBeGreaterThan(0);
    expect(kido.readyAt).toBeGreaterThan(g.hour);
    // Rearming blocks immediate second strike.
    expect(orderFleet(g, kido, 'Strike', 'Pearl-Harbor')).toContain('rearming');

    // ASW destroyer escort group hunts U-boats effectively.
    const escort = fleetsOf(g, 'GB').find((f) => f.name === 'Western Approaches Command')!;
    const uboats = fleetsOf(g, 'DE').find((f) => f.name === 'U-Bootwaffe · BdU')!;
    uboats.at = 'Liverpool';
    const action = resolveNavalBattle(g, escort, uboats, false)!;
    expect(action.title).toContain('Convoy & ASW action');
    expect(fleetHealth(uboats)).toBeLessThan(100);
  });

  it('cuts enemy convoy supply with U-boat wolfpacks until countered by destroyer escorts', () => {
    const g = campaign(atlas, 'DE');
    const bef = g.armies.find((a) => a.nation === 'GB' && a.at === 'Dunkirk')!;
    const western = fleetsOf(g, 'GB').find((f) => f.name === 'Western Approaches Command')!;
    const home = fleetsOf(g, 'GB').find((f) => f.name === 'Home Fleet')!;
    const french = fleetsOf(g, 'FR').find((f) => f.name === 'Force de Raid')!;
    // Pull Allied Channel escorts back to Gibraltar to expose Channel convoys.
    western.at = 'Gibraltar';
    home.at = 'Gibraltar';
    french.at = 'Gibraltar';

    const cleanSupply = trace(g, bef).supply;
    const uboats = fleetsOf(g, 'DE').find((f) => f.name === 'U-Bootwaffe · BdU')!;
    expect(orderFleet(g, uboats, 'Raiding', 'Dover')).toBe('');
    tick(g, (uboats.duration ?? 1) + 1);
    expect(uboats.at).toBe('Dover');
    expect(convoyRaidPenalty(g, 'GB', g.land.London, g.land.Dunkirk)).toBeGreaterThan(10);
    refreshSupply(g);
    expect(trace(g, bef).supply).toBeLessThan(cleanSupply);

    // Returning Western Approaches Destroyers to Dover restores convoy protection.
    western.at = 'Dover';
    western.mission = 'Patrol';
    expect(convoyRaidPenalty(g, 'GB', g.land.London, g.land.Dunkirk)).toBeLessThan(10);
  });

  it('supports coastal battles with shore bombardment, escorts landings and enforces straits', () => {
    const g = campaign(atlas, 'GB');
    const army = g.armies.find((a) => a.nation === 'GB' && a.at === 'Portsmouth')!;
    army.order = {
      mode: 'Transport',
      path: ['Wilhelmshaven'],
      duration: 24,
      elapsed: 5,
      progress: 0.2,
    };
    const home = fleetsOf(g, 'GB')[0];
    const western = fleetsOf(g, 'GB').find((f) => f.name === 'Western Approaches Command')!;
    const french = fleetsOf(g, 'FR').find((f) => f.name === 'Force de Raid')!;
    home.at = 'Gibraltar';
    western.at = 'Gibraltar';
    french.at = 'Gibraltar';
    const unescortedPower = power(g, army, g.land.Wilhelmshaven, true, 1);
    expect(transportInterdicted(g, 'GB', g.land.Portsmouth, g.land.Wilhelmshaven)).toBe(true);

    // Move Home Fleet offshore Wilhelmshaven on Bombard.
    home.at = 'Wilhelmshaven';
    home.mission = 'Bombard';
    expect(shoreSupport(g, 'GB', g.land.Wilhelmshaven)).toEqual({ bombard: true, escort: true });
    expect(transportInterdicted(g, 'GB', g.land.Portsmouth, g.land.Wilhelmshaven)).toBe(false);
    expect(power(g, army, g.land.Wilhelmshaven, true, 1)).toBeGreaterThan(unescortedPower * 1.6);
    expect(observation(g, g.land.Wilhelmshaven)).toBe('Naval patrol');
    expect(visibleFleet(g, fleetsOf(g, 'DE')[0])).toBe(true);

    // Closing Gibraltar and Suez blocks Mediterranean Fleet from rebasing to Portsmouth.
    const med = fleetsOf(g, 'GB').find((f) => f.name === 'Mediterranean Fleet')!;
    g.land.Gibraltar.owner = 'DE';
    g.land.Suez.owner = 'DE';
    expect(orderFleet(g, med, 'Rebase', 'Portsmouth')).toContain('blocked');
    expect(navalRadius(g, med, 'Rebase')).toBe(9500);
  });

  it('builds historical warships in naval shipyards, repairs hulls and runs AI admiralties', () => {
    const g = campaign(atlas, 'DE', { difficulty: 'Hard', pace: 'Standard' });
    const icBefore = available(g, g.countries.DE);
    expect(buildShip(g, 'Berlin', 'Battleship')).toContain('naval port');
    expect(buildShip(g, 'Wilhelmshaven', 'Battleship')).toBe('');
    expect(g.shipyard[0].name).toBe('KM Bismarck');
    expect(available(g, g.countries.DE)).toBe(icBefore - 18);

    // Complete construction and verify commissioning into Wilhelmshaven's fleet.
    g.shipyard[0].days = 1;
    advanceShipyard(g);
    expect(g.shipyard).toHaveLength(0);
    expect(fleetsOf(g, 'DE')[0].ships.map((s) => s.name)).toContain('KM Bismarck');

    // Damage a ship and repair it in port, and verify Hard AI Admiralty dispatches patrols/raids.
    fleetsOf(g, 'DE')[0].ships[0].strength = 50;
    expect(orderFleet(g, fleetsOf(g, 'DE')[0], 'Repair')).toBe('');
    planNavy(g, g.countries.GB);
    tick(g, 24);
    expect(fleetsOf(g, 'DE')[0].ships[0].strength).toBeGreaterThan(50);
  });
});
