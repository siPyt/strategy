import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Atlas, atWar } from '../src/app/models/game.types';
import {
  K,
  MERIDIAN,
  WORLD,
  geodesic,
  geographic,
  latitudeLines,
  near,
  nearX,
  project,
  unitsPerKm,
  unwrapLine,
  wrapX,
} from '../src/app/models/world';
import { attachGeography } from '../src/app/services/geography.service';
import { assign, refreshSupply } from '../src/app/services/logistics.service';
import { visible } from '../src/app/services/recon.service';
import { campaign, tick } from '../src/app/services/game-engine.service';
import {
  blockedPassage,
  closedStraits,
  registerSea,
  seaGrid,
  seaLine,
  seaRoute,
  straits,
} from '../src/app/services/sea.service';
import { occupiedByJapan } from '../src/app/services/game-data.service';
import { climateZone, weather } from '../src/app/services/weather.service';
import { economy, majorOilfields } from '../src/app/services/economy.service';
import { decisions, enact, objectives } from '../src/app/services/operations.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));

describe('World map, sea lanes and 1939 global campaign', () => {
  it('projects, wraps and unwraps paths cleanly across the 141°W seam', () => {
    expect(MERIDIAN).toBe(39);
    expect(K).toBe(4505);
    expect(WORLD.height).toBeGreaterThan(15000);
    expect(latitudeLines).toHaveLength(13);

    const anchorage = project(-149.9, 61.22);
    const yukon = project(-135.05, 60.72);
    // Anchorage (-149.9°) wraps to the far eastern edge; Yukon (-135.05°) sits on the far western edge.
    expect(anchorage.x).toBeGreaterThan(WORLD.left + WORLD.width * 0.9);
    expect(yukon.x).toBeLessThan(WORLD.left + WORLD.width * 0.1);
    expect(Math.abs(nearX(yukon.x, anchorage.x) - anchorage.x)).toBeLessThan(2000);

    const line = unwrapLine([anchorage, yukon]);
    expect(Math.abs(line[1].x - line[0].x)).toBeLessThan(2000);
    expect(near(anchorage, anchorage)).toBe(anchorage);
    expect(wrapX(anchorage.x + WORLD.width)).toBeCloseTo(anchorage.x, 6);

    const [lat, lon] = geographic(anchorage);
    expect((lat * 180) / Math.PI).toBeCloseTo(61.22, 2);
    expect(geodesic(anchorage, yukon)).toBeGreaterThan(700);
    expect(geodesic(anchorage, yukon)).toBeLessThan(950);
    expect(unitsPerKm(anchorage)).toBeGreaterThan(unitsPerKm(project(0, 0)));
  });

  it('routes convoys through seven controllable straits and seals closed basins', () => {
    const g = campaign(atlas, 'GB');
    expect(seaGrid()).toBeDefined();
    expect(straits().map((s) => s.sector)).toEqual([
      'Gibraltar',
      'Suez',
      'Panama',
      'Istanbul',
      'Copenhagen',
      'Singapore',
      'Aden',
    ]);

    const openMed = seaRoute(g, 'GB', 'London', 'Alexandria')!;
    expect(openMed.distance).toBeLessThan(7500);
    expect(openMed.straits).toContain('Strait of Gibraltar');

    // Enemy control of Gibraltar forces British convoys around the Cape of Good Hope and up the Red Sea.
    g.land.Gibraltar.owner = 'DE';
    expect(closedStraits(g, 'GB').map((s) => s.sector)).toContain('Gibraltar');
    const capeRoute = seaRoute(g, 'GB', 'London', 'Alexandria')!;
    expect(capeRoute.distance).toBeGreaterThan(20000);
    expect(capeRoute.straits).toContain('Suez Canal');

    // Closing both Gibraltar and Suez seals Alexandria from London completely.
    g.land.Suez.owner = 'DE';
    expect(seaRoute(g, 'GB', 'London', 'Alexandria')).toBeUndefined();
    expect(blockedPassage(g, 'GB', 'London', 'Alexandria')).toEqual([
      'Strait of Gibraltar',
      'Suez Canal',
    ]);

    // Closing Panama doubles the New York to San Francisco voyage around South America.
    const us = campaign(atlas, 'US');
    const canal = seaRoute(us, 'US', 'New-York', 'San-Francisco')!;
    expect(canal.distance).toBeLessThan(12000);
    expect(canal.straits).toContain('Panama Canal');
    us.countries.US.wars.push('DE');
    us.countries.DE.wars.push('US');
    us.land.Panama.owner = 'DE';
    const horn = seaRoute(us, 'US', 'New-York', 'San-Francisco')!;
    expect(horn.distance).toBeGreaterThan(23000);

    // Trans-Pacific convoy polylines unwrap continuously across the map seam.
    const track = seaLine(us, 'US', 'San-Francisco', 'Tokyo');
    expect(track.length).toBeGreaterThan(2);
    for (let i = 1; i < track.length; i++)
      expect(Math.abs(track[i].x - track[i - 1].x)).toBeLessThan(WORLD.width / 2);

    // Fallback without a sea grid uses direct geodesic distance, then restores cleanly.
    const saved = seaGrid();
    registerSea(undefined);
    expect(seaGrid()).toBeUndefined();
    expect(seaRoute(us, 'US', 'San-Francisco', 'Pearl-Harbor')?.straits).toEqual([]);
    registerSea(saved);
    expect(seaGrid()).toBe(saved);
  });

  it('models 580 sectors, 52 nations, Sino-Japanese war isolation and overseas supply', () => {
    const g = campaign(atlas, 'US');
    expect(Object.keys(g.land)).toHaveLength(580);
    expect(Object.keys(g.countries)).toHaveLength(52);

    // Disconnected colonies and border transfers must not create false overland bridges.
    expect(g.land.Qingdao.links).not.toContain('Khabarovsk');
    expect(g.land.Beijing.links).not.toContain('Blagoveshchensk');
    expect(g.land.Faro.links).not.toContain('Dakar');
    expect(g.land['Rio-de-Oro'].links).not.toContain('Douala');
    expect(g.land['St-Johns'].links).not.toContain('Anchorage');
    expect(g.land.Pusan.links).not.toContain('Fukuoka');

    // Sino-Japanese War starts active without dragging European powers into war with Japan in 1939.
    for (const sector of occupiedByJapan) expect(g.land[sector].owner).toBe('JP');
    expect(atWar(g, 'JP', 'CN')).toBe(true);
    expect(atWar(g, 'MC', 'CN')).toBe(true);
    expect(atWar(g, 'JP', 'GB')).toBe(false);
    expect(atWar(g, 'JP', 'US')).toBe(false);
    for (const dom of ['CA', 'AU', 'NZ', 'ZA']) expect(atWar(g, dom, 'DE')).toBe(true);

    // Distant peacetime continental and overseas garrisons receive reliable supply.
    refreshSupply(g);
    for (const name of [
      'Hawaiian Department',
      'Philippine Department',
      'Malaya Command',
      'Indian Army',
      'Far Eastern Front',
    ]) {
      const unit = g.armies.find((a) => a.name === name)!;
      expect(unit).toBeDefined();
      expect(unit.supply).toBeGreaterThanOrEqual(45);
    }
  });

  it('marches across continental sectors into unguarded territory without morale collapse or phantom retreats', () => {
    const g = campaign(atlas, 'US');
    g.countries.US.wars.push('CA');
    g.countries.CA.wars.push('US');
    // Remove Canadian defenders to verify an unopposed multi-sector continental advance.
    g.armies = g.armies.filter((a) => a.nation !== 'CA');
    const first = g.armies.find((a) => a.nation === 'US' && a.at === 'Washington')!;
    expect(assign(g, first, 'Ottawa', 'March')).toBe('');
    for (let d = 0; d < 55 && first.order; d++) {
      tick(g, 24);
      expect(first.rout).toBeUndefined();
      expect(first.morale).toBeGreaterThanOrEqual(85);
    }
    expect(first.at).toBe('Ottawa');
    expect(g.land.Ottawa.owner).toBe('US');

    // Active amphibious combat reveals the defending formation immediately.
    const defender = g.armies.find((a) => a.nation === 'JP' && a.at === 'Tokyo')!;
    g.countries.US.wars.push('JP');
    g.countries.JP.wars.push('US');
    const marine = g.armies.find((a) => a.nation === 'US' && a.at === 'San-Diego')!;
    marine.fighting = true;
    marine.order = { mode: 'Transport', path: ['Tokyo'], duration: 100, elapsed: 100, progress: 1 };
    expect(visible(g, defender)).toBe(true);
  });

  it('models latitude-authentic seasons, monsoons, arid deserts, oil hubs and major-power WWII cabinets', () => {
    const g = campaign(atlas, 'US');
    expect(climateZone(g.land.Cairo)).toBe('arid desert');
    expect(climateZone(g.land.Singapore)).toBe('tropical monsoon');
    expect(climateZone(g.land.Helsinki)).toBe('subarctic');
    expect(climateZone(g.land.Moscow)).toBe('continental');

    // December–January (Northern winter, day 105..140 from 1 Sep 1939):
    // Tropics, Hawaii, Egypt and Southern Hemisphere summer never suffer Arctic blizzards,
    // while Russia/Finland experience real winter blizzards.
    let russianBlizzards = 0;
    for (let day = 105; day <= 140; day++) {
      g.hour = day * 24;
      weather(g);
      for (const warm of ['Pearl-Harbor', 'Manila', 'Singapore', 'Cairo', 'Tobruk', 'Sydney']) {
        expect(g.land[warm].weather, `${warm} day ${day}`).not.toBe('Blizzard');
      }
      expect(g.land.Cairo.weather).not.toBe('Mud');
      expect(g.land.Tobruk.weather).not.toBe('Mud');
      if (
        ['Moscow', 'Leningrad', 'Helsinki', 'Kirov', 'Archangel'].some(
          (k) => g.land[k]?.weather === 'Blizzard',
        )
      ) {
        russianBlizzards++;
      }
    }
    expect(russianBlizzards).toBeGreaterThan(5);

    // July–August (Northern summer monsoon, day 305..335): Southeast Asia experiences monsoon mud/storms.
    let monsoonWet = 0;
    for (let day = 305; day <= 335; day++) {
      g.hour = day * 24;
      weather(g);
      if (
        ['Rangoon', 'Singapore', 'Manila', 'Bangkok'].some((k) =>
          ['Mud', 'Storm'].includes(g.land[k].weather),
        )
      ) {
        monsoonWet++;
      }
    }
    expect(monsoonWet).toBeGreaterThan(5);

    // Strategic WWII oilfields yield double daily crude (8/day when intact).
    for (const hub of ['Baku', 'Ploiești', 'Palembang', 'Balikpapan', 'Abadan', 'Houston']) {
      expect(majorOilfields.has(hub)).toBe(true);
    }
    const ro = campaign(atlas, 'RO');
    economy(ro, false);
    expect(ro.countries.RO.daily.oil).toBeGreaterThanOrEqual(8);

    // Major powers each have tailored WWII theater directives and a unique national cabinet decision.
    const nationalDecisions: [string, string][] = [
      ['US', 'arsenal-us'],
      ['GB', 'ultra-gb'],
      ['DE', 'speer-de'],
      ['JP', 'kido-jp'],
      ['SU', 'urals-su'],
      ['CN', 'burma-cn'],
    ];
    for (const [code, decisionId] of nationalDecisions) {
      const m = campaign(atlas, code);
      const objs = objectives(m);
      expect(objs).toHaveLength(6);
      for (const o of objs)
        if (o.place) expect(m.land[o.place], `${code}:${o.place}`).toBeDefined();
      expect(decisions(m).map((d) => d.id)).toContain(decisionId);
      expect(enact(m, decisionId, true)).toBe('');
      expect(enact(m, decisionId, false)).toBeTruthy();
      expect(enact(m, 'arsenal-us', true)).toBeTruthy();
    }
    for (const code of ['IT', 'FR']) {
      const m = campaign(atlas, code);
      const objs = objectives(m);
      expect(objs).toHaveLength(6);
      for (const o of objs) if (o.place) expect(m.land[o.place]).toBeDefined();
    }
  });
});
