import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Atlas, armyOf } from '../src/app/models/game.types';
import { campaign } from '../src/app/services/game-engine.service';
import { Theater, measure, pointAt, milestones } from '../src/app/components/map/theater';
import {
  attachGeography,
  directDistance,
  distanceText,
  miles,
  supplyDistance,
} from '../src/app/services/geography.service';
import { assign, travelHours, route } from '../src/app/services/logistics.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));

describe('Theater scale', () => {
  it('counts troops once, groups co-located commands and measures the farthest pair', () => {
    const g = campaign(atlas);
    g.armies[1].at = g.armies[0].at;
    const s = new Theater(g);
    expect(s.sites).toHaveLength(6);
    expect(s.troops).toBe(1652000);
    expect(s.sites[0].troops).toBe(730000);
    expect(s.commands).toBe(7);
    for (const a of s.sites)
      for (const b of s.sites) expect(directDistance(a, b)).toBeLessThanOrEqual(s.span.distance);
    expect(s.supply).toBe(Math.max(...armyOf(g, 'DE').map((a) => supplyDistance(g, a))));
  });
  it('interpolates mileage along connected road segments without authorizing illegal orders', () => {
    const g = campaign(atlas),
      s = new Theater(g);
    const before = JSON.stringify(g);
    s.view('Across Europe');
    const r = s.result!;
    expect(r.from).toBe('Lisbon');
    expect(r.to).toBe('Baku');
    expect(r.distance).toBeGreaterThan(r.direct);
    expect(r.crossings).toBeGreaterThan(0);
    expect(miles(r.distance)).toBeGreaterThan(3000);
    expect(r.march).toBe(Math.ceil(r.distance / 22));
    expect(r.motor).toBe(Math.ceil(r.distance / 68));
    expect(pointAt(r, 0)).toMatchObject({ x: g.land.Lisbon.x, y: g.land.Lisbon.y });
    expect(pointAt(r, r.distance)).toMatchObject({ x: g.land.Baku.x, y: g.land.Baku.y });
    expect(milestones(r, 500).map((p) => p.miles)).toEqual([
      500, 1000, 1500, 2000, 2500, 3000, 3500,
    ]);
    expect(route(g, 'DE', 'Lisbon', 'Baku')).toEqual([]);
    expect(JSON.stringify(g)).toBe(before);
  });
  it('uses the location of American ports instead of the drawn inset for ocean crossings', () => {
    const g = campaign(atlas, 'US');
    const a = armyOf(g, 'US')[0],
      end = g.land.Dover;
    const r = measure(g, g.land.Washington, end, true);
    expect(r.sectors).toBe(0);
    expect(miles(r.direct)).toBeGreaterThan(3500);
    expect(distanceText(1609.344)).toContain('1,000 mi');
    expect(travelHours(g, a, end, 'Transport')).toBeGreaterThan(300);
    g.countries.US.access.push('GB');
    expect(assign(g, a, 'Dover', 'Transport')).toBe('');
    a.order!.progress = 0.95;
    const s = new Theater(g);
    expect(s.span.distance).toBeGreaterThan(4500);
    expect(s.sites[0].name).toBe(a.name);
  });
});
