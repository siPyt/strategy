import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Army, Atlas, Game, armyOf, inAssault } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import { parseCampaign, serializeCampaign } from '../src/app/services/campaign-storage';
import { guardChoices, issueMarch, previewMarch } from '../src/app/services/rear-guard.service';
import {
  cancelDirective,
  Directive,
  flankDirective,
  issueDirective,
  timetable,
} from '../src/app/services/orders.service';
import { reunite } from '../src/app/services/formations.service';
import { estimate } from '../src/app/services/estimate.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
const reload = (g: Game) => parseCampaign(atlas, serializeCampaign(g))!;

function setup() {
  const g = campaign(atlas, 'DE', { difficulty: 'Hard' });
  const corps = armyOf(g, 'DE').find((a) => a.at === 'Pomerania')!;
  const defenders = armyOf(g, 'PL').find((a) => a.at === 'Bydgoszcz')!;
  const relief = armyOf(g, 'PL')[0];
  relief.at = 'Gdynia';
  relief.order = defenders.order = undefined;
  const [division, heavy] = guardChoices(g, corps);
  return { g, corps, defenders, relief, division, heavy };
}

function contact(g: Game, a: Army, target: string, code?: string) {
  expect(issueMarch(g, a, target, 'March', '', code)).toBe('');
  a.order!.progress = 0.999999;
}

describe('Counterattacks on an approach', () => {
  it.each([false, true])(
    'turns an exposed assault back before resolving fire (reverse order %s)',
    (reverse) => {
      const { g, corps, defenders, relief } = setup();
      if (reverse) {
        relief.id = 'A0';
        g.armies.reverse();
      }
      contact(g, corps, defenders.at);
      contact(g, relief, corps.at);
      tick(g);
      expect(g.land.Pomerania.owner).toBe('DE');
      expect(corps.order).toBeUndefined();
      expect(corps.fighting && relief.fighting).toBe(true);
      expect(defenders.losses).toBe(0);
      expect(g.ops.battles.map((b) => b.place)).toEqual(['Pomerania']);
      expect(
        g.log.some(
          (d) => d.urgent && d.armyId === corps.id && d.message.includes('to defend Pomerania'),
        ),
      ).toBe(true);
    },
  );

  it('settles reciprocal attacks by strength regardless of formation IDs', () => {
    const { g, corps, defenders } = setup();
    defenders.troops = 80000;
    defenders.id = 'A0';
    contact(g, corps, defenders.at);
    contact(g, defenders, corps.at);
    tick(g);
    expect(inAssault(corps.order)).toBe(true);
    expect(defenders.order).toBeUndefined();
    expect(g.ops.battles.map((b) => b.place)).toEqual(['Bydgoszcz']);
  });

  it('fights two battles with distinct forces, then breaks off if the guard leaves', () => {
    const { g, corps, defenders, relief, division } = setup();
    contact(g, corps, defenders.at, division.unit.code);
    contact(g, relief, corps.at);
    const guard = g.armies.find((a) => a.attachment?.parent === corps.id)!;
    tick(g);
    expect(g.land.Pomerania.owner).toBe('DE');
    expect([guard, corps, defenders, relief].every((a) => a.fighting && a.losses > 0)).toBe(true);
    const participants = (place: string) =>
      g.ops.battles.find((b) => b.place === place)!.forces.map((f) => f.id);
    expect(participants('Pomerania')).toContain(guard.id);
    expect(participants('Pomerania')).not.toContain(corps.id);
    expect(participants('Bydgoszcz')).toContain(corps.id);
    expect(participants('Bydgoszcz')).not.toContain(guard.id);
    guard.at = 'Stettin';
    tick(g);
    expect(corps.order).toBeUndefined();
    expect(g.ops.battles.find((b) => b.place === 'Bydgoszcz')?.result).toBe('Disengaged');
    expect(g.land.Pomerania.owner).toBe('DE');
  });
});

describe('Rear guard orders', () => {
  it('carries the chosen movement and detachment into a flanking draft without issuing orders', () => {
    const { g, corps, defenders, division } = setup();
    const before = serializeCampaign(g);
    const route = previewMarch(g, corps, defenders.at, 'Forced', '', division.unit.code);
    if (typeof route === 'string') throw Error(route);
    const d = flankDirective(g, defenders.at, corps, route);
    expect(d.columns[0]).toMatchObject({ id: corps.id, mode: 'Forced', guard: division.unit.code });
    expect(d.columns.length).toBeGreaterThan(1);
    expect(timetable(g, d)).toMatchObject({ fronts: 2 });
    expect(serializeCampaign(g)).toBe(before);
  });

  it('previews the actual reduced column, conserves troops and survives save and reunion', () => {
    const { g, corps, defenders, division, heavy } = setup();
    const original = serializeCampaign(g);
    const total = corps.troops;
    const strength = corps.strength;
    const full = previewMarch(g, corps, defenders.at, 'Motorized');
    const route = previewMarch(g, corps, defenders.at, 'Motorized', '', heavy.unit.code);
    if (typeof route === 'string' || typeof full === 'string') throw Error('Missing forecast');
    expect(heavy.troops).toBeGreaterThan(division.troops);
    expect(full.warnings.join(' ')).toContain('counterattack');
    expect(route.warnings.join(' ')).not.toContain('counterattack');
    expect(route.army.troops).toBe(total - heavy.troops);
    expect(route.fuel).toBeLessThan(full.fuel);
    expect(serializeCampaign(g)).toBe(original);
    expect(issueMarch(g, corps, defenders.at, 'Motorized', '', heavy.unit.code)).toBe('');
    const restored = reload(g);
    const parent = restored.armies.find((a) => a.id === corps.id)!;
    const guard = restored.armies.find((a) => a.attachment?.parent === corps.id)!;
    expect(guard).toMatchObject({
      troops: heavy.troops,
      at: corps.at,
      stance: 'Cautious',
      auto: false,
    });
    expect(guard.order).toBeUndefined();
    expect(parent.order?.path).toEqual([defenders.at]);
    expect(parent.troops + guard.troops).toBe(total);
    expect(parent.strength + guard.strength).toBe(strength);
    parent.order = undefined;
    expect(estimate(restored, parent, defenders.at, 'Motorized')).toMatchObject({
      strength: route.strength,
      fuel: route.fuel,
      hours: route.hours,
    });
    expect(reunite(restored, guard)).toBe(parent);
    expect(parent.troops).toBe(total);
  });

  it('does not detach for a closed route, stale choice, rail order or invalid second column', () => {
    const { g, corps, defenders, division } = setup();
    const before = serializeCampaign(g);
    const code = division.unit.code;
    expect(issueMarch(g, corps, corps.at, 'March', '', code)).toBeTruthy();
    expect(issueMarch(g, corps, defenders.at, 'Rail', '', code)).toContain('unavailable');
    expect(previewMarch(g, corps, defenders.at, 'Forced', '', 'missing')).toContain('unavailable');
    const other = armyOf(g, 'DE').find((a) => a !== corps)!;
    const d: Directive = {
      target: defenders.at,
      preparation: 0,
      columns: [
        { id: corps.id, mode: 'March', release: 'Timed', guard: code },
        { id: other.id, mode: 'Forced', release: 'Timed', guard: 'missing' },
      ],
    };
    expect(issueDirective(g, d)).toContain('unavailable');
    expect(serializeCampaign(g)).toBe(before);
    corps.supply = 39;
    expect(guardChoices(g, corps)).toEqual([]);
    expect(issueMarch(g, corps, defenders.at, 'March', '', code)).toContain('unavailable');
  });

  it('leaves the detachment in place when a scheduled order is recalled', () => {
    const { g, corps, defenders, division } = setup();
    const d: Directive = {
      target: defenders.at,
      preparation: 24,
      columns: [{ id: corps.id, mode: 'March', release: 'Timed', guard: division.unit.code }],
    };
    const total = corps.troops;
    const count = g.armies.length;
    const forecast = timetable(g, d);
    if (typeof forecast === 'string') throw Error(forecast);
    expect(forecast.committed + forecast.behind).toBe(total - division.troops);
    expect(g.armies).toHaveLength(count);
    expect(issueDirective(g, d)).toBe('');
    expect(corps.order?.schedule?.waiting).toBe(true);
    expect(g.armies).toHaveLength(count + 1);
    cancelDirective(g, corps.order!.schedule!.group);
    expect(corps.order).toBeUndefined();
    expect(g.armies.at(-1)).toMatchObject({ at: corps.at, troops: division.troops });
    expect(corps.troops + division.troops).toBe(total);
  });
});
