import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { Atlas, armyOf } from '../src/app/models/game.types';
import { attachGeography } from '../src/app/services/geography.service';
import { BattleTrial } from '../src/app/services/battle-trial.service';
import { battleWatch, fieldDecision, fieldForecast } from '../src/app/services/battle-room.service';
import {
  reserveOptions,
  reservePreview,
  sendReserve,
  recallReserve,
  inbound,
  firstBreak,
} from '../src/app/services/battle-reserves.service';
import { parseCampaign, serializeCampaign } from '../src/app/services/campaign-storage';
import { reserveMap } from '../src/app/components/battle-room/reserve-map';
import { tick } from '../src/app/services/game-engine.service';
import { assign } from '../src/app/services/logistics.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
const exercise = (side: 'DE' | 'PL' = 'DE') => new BattleTrial(atlas, side, 'Poznań');

describe('Local reserves', () => {
  it('projects the first break using the active line only and leaves the campaign unchanged', () => {
    const { game: g, battle: b } = exercise();
    const original = serializeCampaign(g);
    const risk = firstBreak(g, b)!;
    expect(risk.own).toBe(true);
    expect(risk.hours).toBe(59);
    expect(serializeCampaign(g)).toBe(original);
    const projected = parseCampaign(atlas, original)!;
    tick(projected, risk.hours);
    expect(projected.ops.battles.find((q) => q.place === b.place)?.result).toBe('Lost');
    fieldDecision(g, b, fieldForecast(g, b)!.selected.id, 'shells');
    expect(firstBreak(g, b)!.hours).toBeGreaterThan(risk.hours);
    expect(firstBreak(g, { ...b })).toBeUndefined();
    const defending = exercise('PL');
    expect(defending.warningHours).toBe(27);
    expect(firstBreak(defending.game, defending.battle)?.own).toBe(false);
    defending.advance(27);
    expect(defending.warningHours).toBeUndefined();
    expect(firstBreak(defending.game, defending.battle)?.own).toBe(true);
  });
  it('compares opening a second approach with adding combined arms, without placing orders', () => {
    const { game: g, battle: b } = exercise();
    const before = serializeCampaign(g);
    const choices = reserveOptions(g, b, 71);
    expect(choices.map((c) => [c.army.at, c.routes[0].hours])).toEqual([
      ['Pomerania', 53],
      ['Breslau', 67],
    ]);
    const [fast, heavy] = choices.map((c) => reservePreview(g, b, c.army.id, 'Motorized')!);
    expect(fast.covered).toBe(false);
    expect(fast.after.fronts).toBe(2);
    expect(fast.after.share).toBeGreaterThan(fast.before.share);
    expect(fast.after.combined).toBe(0);
    expect(heavy.after.combined).toBe(15);
    const map = reserveMap(g, ['Pomerania', ...fast.plan.path]);
    expect(map.pins.map((p) => p.name)).toEqual(['Pomerania', 'Poznań']);
    expect(map.sectors.some((s) => s.side === 'enemy')).toBe(true);
    expect(map.route).not.toMatch(/NaN|Infinity/);
    expect(map.pins.every((p) => p.x > 0 && p.y > 0 && p.x < 620 && p.y < 300)).toBe(true);
    expect(serializeCampaign(g)).toBe(before);
  });
  it('retains the rear guard and fuel already spent on recall, even after saving', () => {
    const { game: g, battle: b } = exercise();
    const a = reserveOptions(g, b)[0].army;
    const men = a.troops;
    const guard = reservePreview(g, b, a.id, 'Motorized')!.guards[0];
    const plan = reservePreview(g, b, a.id, 'Motorized', guard.unit.code)!;
    expect(plan.covered).toBe(true);
    expect(armyOf(g, 'DE').filter((u) => u.at === a.at)).toEqual([a]);
    const oil = g.countries.DE.stock.oil;
    expect(sendReserve(g, b, a.id, 'Motorized', guard.unit.code)).toBe('');
    expect(a.troops).toBe(men - guard.troops);
    tick(g, 12);
    const restored = parseCampaign(atlas, serializeCampaign(g))!;
    const record = restored.ops.battles[0];
    expect(inbound(restored, record)[0].hours).toBe(plan.plan.hours - 12);
    const remaining = restored.countries.DE.stock.oil;
    expect(remaining).toBeLessThan(oil);
    expect(recallReserve(restored, record, a.id)).toBe('');
    expect(recallReserve(restored, record, a.id)).toBeTruthy();
    expect(restored.countries.DE.stock.oil).toBe(remaining);
    const local = armyOf(restored, 'DE').filter((u) => u.at === a.at);
    expect(local).toHaveLength(2);
    expect(local.every((u) => !u.order)).toBe(true);
    expect(local.reduce((n, u) => n + u.troops, 0)).toEqual(men);
  });
  it('only stops columns sent to the finished engagement', () => {
    const { game: g, battle: b } = exercise();
    const [a, other] = reserveOptions(g, b).map((q) => q.army);
    expect(sendReserve(g, b, a.id, 'Motorized')).toBe('');
    expect(assign(g, other, b.place, 'March')).toBe('');
    expect(fieldDecision(g, b, fieldForecast(g, b)!.selected.id, 'halt')).toBe('');
    tick(g);
    expect(b.result).toBe('Disengaged');
    expect(a.order).toBeUndefined();
    expect(other.order?.path).toEqual([b.place]);
    expect(inbound(g, b)).toHaveLength(0);
    expect(reserveOptions(g, b)).toHaveLength(0);
  });
  it('rejects stale quotes, committed and distant armies, enemy orders and arrivals past the deadline', () => {
    const { game: g, battle: b } = exercise();
    const id = reserveOptions(g, b)[0].army.id;
    const foe = armyOf(g, 'PL')[0];
    const far = armyOf(g, 'DE').find((u) => u.at === 'Ruhr')!;
    const before = serializeCampaign(g);
    expect(sendReserve(g, { ...b }, id, 'Motorized')).toBeTruthy();
    expect(sendReserve(g, b, id, 'Motorized', undefined, 52)).toBeTruthy();
    expect(sendReserve(g, b, foe.id, 'Motorized')).toBeTruthy();
    expect(sendReserve(g, b, far.id, 'Motorized')).toBeTruthy();
    expect(sendReserve(g, b, id, 'Motorized', 'invalid')).toBeTruthy();
    expect(reserveOptions(g, b, 52)).toHaveLength(0);
    expect(serializeCampaign(g)).toBe(before);
    const army = g.armies.find((a) => a.id === id)!;
    army.auto = true;
    expect(sendReserve(g, b, id, 'Motorized')).toBeTruthy();
    army.auto = false;
    army.watch = { sector: b.place, mode: 'March', counter: false };
    expect(sendReserve(g, b, id, 'March')).toBeTruthy();
    army.watch = undefined;
    army.field = { kind: 'hold', site: army.at };
    expect(sendReserve(g, b, id, 'Forced')).toBeTruthy();
    army.field = undefined;
    army.supply = 0;
    expect(sendReserve(g, b, id, 'Motorized')).toBeTruthy();
    army.supply = 100;
    g.countries.DE.stock.oil = 0;
    expect(
      reserveOptions(g, b)
        .find((o) => o.army === army)!
        .routes.map((r) => r.mode)
        .sort(),
    ).toEqual(['Forced', 'March']);
  });
  it('quotes a multi-leg relief march and revises its ETA when fuel runs out', () => {
    const { game: g, battle: b } = exercise('PL');
    const a = armyOf(g, 'PL').find((u) => u.at === 'Warsaw')!;
    expect(sendReserve(g, b, a.id, 'Motorized')).toBe('');
    expect(a.order?.path).toEqual(['Łódź', b.place]);
    expect(a.order?.relief).toBe(b.place);
    tick(g, 4);
    const eta = inbound(g, b)[0].hours;
    const before = serializeCampaign(g);
    expect(inbound(g, b)[0].hours).toBe(eta);
    expect(serializeCampaign(g)).toBe(before);
    g.countries.PL.stock.oil = 0;
    expect(inbound(g, b)[0].hours).toBeGreaterThan(eta);
    tick(g);
    expect(a.order?.mode).toBe('March');
    g.land['Łódź'].owner = 'DE';
    tick(g);
    expect(a.order).toBeUndefined();
  });
});

describe('Race for relief', () => {
  it.each(['DE', 'PL'] as const)(
    'makes dispatch timing decisive for %s and preserves joining hours',
    (side) => {
      const run = (delay: number) => {
        const t = exercise(side);
        const { game: g, battle: b } = t;
        const lead = fieldForecast(g, b)!.selected;
        if (side === 'PL') fieldDecision(g, b, lead.id, 'Cautious');
        fieldDecision(g, b, lead.id, 'shells');
        const reserve = reserveOptions(g, b, t.limit - 1)[0];
        const start = battleWatch(g, b);
        t.advance(delay);
        expect(sendReserve(g, b, reserve.army.id, 'Motorized')).toBe('');
        if (!delay) {
          t.advance(reserve.routes[0].hours);
          expect(battleWatch(g, b).signature).not.toBe(start.signature);
          expect(inbound(g, b)).toHaveLength(0);
          expect(b.history.at(-1)?.joined).toContain(reserve.army.id);
          expect(recallReserve(g, b, reserve.army.id)).toBeTruthy();
          expect(fieldForecast(g, b)!.own).toHaveLength(2);
        }
        t.advance(120);
        return t;
      };
      const t = run(0);
      expect(t.result).toBe('Objective secured');
      expect(t.elapsed).toBeLessThanOrEqual(t.limit);
      const restored = parseCampaign(atlas, serializeCampaign(t.game))!;
      const saved = restored.ops.battles.find((b) => b.place === t.place)!;
      expect(saved.history.filter((s) => s.joined).map((s) => s.hour)).toEqual(
        side === 'DE' ? [54] : [28, 40],
      );
      for (const [i, s] of saved.history.entries())
        if (s.joined) expect(saved.history[i - 1].hour).toBe(s.hour - 1);
      if (side === 'DE') {
        tick(restored);
        expect(restored.land[t.place].owner).toBe('DE');
      }
      expect(run(24).result).not.toBe('Objective secured');
    },
  );
  it('keeps scores separate by sector and side', () => {
    const scores = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => scores.get(k),
      setItem: (k: string, v: string) => scores.set(k, v),
    });
    try {
      const t = exercise();
      const { game: g, battle: b } = t;
      fieldDecision(g, b, fieldForecast(g, b)!.selected.id, 'shells');
      sendReserve(g, b, reserveOptions(g, b)[0].army.id, 'Motorized');
      t.advance(120);
      expect(exercise().best).toBe(t.losses);
      expect(exercise('PL').best).toBeUndefined();
      expect(new BattleTrial(atlas, 'DE').best).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
