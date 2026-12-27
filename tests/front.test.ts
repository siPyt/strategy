import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas, armyOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { directions, frontage } from '../src/app/services/battle.service';
import { assign } from '../src/app/services/logistics.service';
import { callReserves } from '../src/app/services/planning.service';
import { attachGeography } from '../src/app/services/geography.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
function collision() {
  const g = campaign(atlas, 'DE', { pace: 'Standard' });
  const [a, , , , b] = armyOf(g, 'DE');
  const [c, d] = armyOf(g, 'PL');
  g.armies = [a, b, c, d];
  d.at = 'Łódź';
  for (const unit of [a, b, d]) {
    expect(assign(g, unit, 'Poznań', 'March')).toBe('');
    unit.order!.progress = 0.9999;
  }
  return { g, a, b, c, d };
}

describe('Sector battles', () => {
  it('reports the cause, converging approaches and troops held behind the line', () => {
    const { g } = collision();
    tick(g);
    const b = g.ops.battles[0];
    expect(b.cause).toContain('your field orders');
    expect(b.factors?.join(' ')).toContain('Converging');
    expect(b.factors?.join(' ')).toContain('behind the line');
  });
  it('identifies a territorial counterattack as an effort to retake occupied land', () => {
    const { g, a, d } = collision();
    g.armies = [d, a];
    a.at = 'Poznań';
    a.order = undefined;
    g.land.Poznań.owner = 'DE';
    tick(g);
    expect(g.ops.battles[0].attacking).toBe(false);
    expect(g.ops.battles[0].cause).toContain('Poland is trying to retake');
  });
  it('sends a reserve to a real engagement but never converts its relief order into an invasion', () => {
    const { g, b, c, d } = collision();
    g.armies = [b, c, d];
    d.order = undefined;
    c.troops = 100000;
    c.morale = 95;
    g.countries.PL.stock.oil = 100;
    tick(g, 5);
    expect(d.order).toBeUndefined();
    tick(g);
    expect(d.intent).toBe('Relieve Poznań');
    expect(d.order?.mode).toBe('Motorized');
    g.land.Poznań.owner = 'DE';
    tick(g);
    expect(d.order).toBeUndefined();
    expect(d.at).toBe('Łódź');
  });
  it('covers the rear road if the sector cannot hold long enough for relief', () => {
    const { g, a, c, d } = collision();
    g.armies = [a, c, d];
    d.order = undefined;
    d.at = 'Radom';
    c.morale = 24;
    callReserves(g, g.land.Poznań, [a], [c]);
    expect(d.intent).toContain('Cover the road');
    expect(d.order?.path.at(-1)).toBe('Łódź');
  });
  it('does not call for relief after the last defender has withdrawn', () => {
    const { g, a, c, d } = collision();
    g.armies = [a, c, d];
    d.order = undefined;
    d.at = 'Radom';
    c.at = 'Warsaw';
    c.morale = 24;
    c.assembling = 1;
    callReserves(g, g.land.Poznań, [a], [c]);
    expect(d.order).toBeUndefined();
  });
  it('leaves a capital guard and avoids dispatching reserves under player control', () => {
    const { g, a, c, d } = collision();
    d.order = undefined;
    d.at = 'Warsaw';
    callReserves(g, g.land.Poznań, [a], [c]);
    expect(d.order).toBeUndefined();
    d.at = 'Łódź';
    g.player = 'PL';
    callReserves(g, g.land.Poznań, [a], [c]);
    expect(d.order).toBeUndefined();
  });
  it('resolves same-hour reinforcements and converging attackers together regardless of roster order', () => {
    const { g } = collision(),
      other = structuredClone(g);
    other.armies.reverse();
    tick(g);
    tick(other);
    const r = g.ops.battles[0];
    expect(g.ops.battles).toHaveLength(1);
    expect(r.forces).toHaveLength(4);
    expect(r.forces.every((f) => f.losses > 0)).toBe(true);
    expect(r.fronts).toBe(2);
    expect(other.ops.battles).toEqual(g.ops.battles);
    expect(g.ops.losses).toBe(
      r.forces.filter((f) => f.attacking).reduce((s, f) => s + f.losses, 0),
    );
  });
  it('limits deployment by terrain and visibility and ignores token flanking parties', () => {
    const { g, a, b } = collision(),
      p = g.land.Poznań;
    p.terrain = 'mountain';
    const mountain = frontage(p, 1);
    expect(frontage(p, 2)).toBeGreaterThan(mountain);
    p.weather = 'Fog';
    expect(frontage(p, 1)).toBeLessThan(mountain);
    b.troops = 1200;
    expect(directions([a, b])).toBe(1);
    tick(g);
    const r = g.ops.battles[0];
    for (const side of [true, false])
      expect(
        r.forces.filter((f) => f.attacking === side).reduce((s, f) => s + f.committed, 0),
      ).toBe(r.frontage);
  });
  it('keeps fighting after one defender breaks and counts only one sector victory', () => {
    const { g, c, d } = collision();
    c.morale = 2;
    tick(g);
    const r = g.ops.battles[0];
    expect(r.result).toBe('Engaged');
    expect(c.at).not.toBe('Poznań');
    tick(g, 9);
    expect(r.forces.find((f) => f.id === c.id)?.present).toBe(false);
    expect(r.history.map((h) => h.hour)).toEqual([1, 7, 10]);
    d.morale = 2;
    tick(g);
    expect(r.result).toBe('Won');
    expect(g.ops.victories).toBe(1);
    tick(g);
    expect(g.land.Poznań.owner).toBe('DE');
  });
  it('ends the encounter when both attacking columns are recalled', () => {
    const { g, a, b } = collision();
    tick(g);
    a.order = b.order = undefined;
    tick(g);
    expect(g.ops.battles[0].result).toBe('Disengaged');
    expect(g.ops.victories + g.ops.defeats).toBe(0);
  });
});
