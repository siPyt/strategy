import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas, armyOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { directions, frontage } from '../src/app/services/battle.service';
import { assign } from '../src/app/services/logistics.service';
import { attachGeography } from '../src/app/services/geography.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
function collision() {
  const g = campaign(atlas);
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
