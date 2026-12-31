import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { Atlas, Stance, armyOf } from '../src/app/models/game.types';
import { attachGeography } from '../src/app/services/geography.service';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { parseCampaign, serializeCampaign } from '../src/app/services/campaign-storage';
import { BattleTrial } from '../src/app/services/battle-trial.service';
import {
  battleParticipants,
  battleSamples,
  battleWatch,
  fieldDecision,
  fieldForecast,
} from '../src/app/services/battle-room.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
function play(side: 'DE' | 'PL', stance: Stance, barrage: boolean) {
  const trial = new BattleTrial(atlas, side);
  const { game: g, battle: b } = trial;
  const id = fieldForecast(g, b)!.selected.id;
  expect(fieldDecision(g, b, id, stance)).toBe('');
  if (barrage) expect(fieldDecision(g, b, id, 'shells')).toBe('');
  trial.advance(150);
  return trial;
}
describe('Battle of Katowice', () => {
  it('records improved tactics on each side separately and preserves stance changes for replay', () => {
    const scores = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => scores.get(key),
      setItem: (key: string, value: string) => scores.set(key, value),
    });
    try {
      const first = play('DE', 'Assault', true);
      const second = new BattleTrial(atlas, 'DE');
      expect(second.best).toBe(first.losses);
      const { game: g, battle: b } = second;
      const id = fieldForecast(g, b)!.selected.id;
      fieldDecision(g, b, id, 'Assault');
      fieldDecision(g, b, id, 'shells');
      second.advance(36);
      fieldDecision(g, b, id, 'Cautious');
      second.advance(24);
      expect(second.result).toBe('Objective secured');
      expect(second.improvement).toBe(first.losses - second.losses);
      expect(second.losses).toBeLessThan(first.losses);
      expect(new Set(b.history.map((s) => s.stance))).toEqual(
        new Set(['Balanced', 'Assault', 'Cautious']),
      );
      expect(new BattleTrial(atlas, 'PL').best).toBeUndefined();
      expect(play('DE', 'Assault', true).best).toBe(second.losses);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('keeps two isolated exercises winnable and never advances past the objective', () => {
    const g = campaign(atlas, 'GB');
    const original = serializeCampaign(g);
    const attack = play('DE', 'Assault', true);
    const defense = play('PL', 'Cautious', true);
    for (const t of [attack, defense]) {
      expect(t.result).toBe('Objective secured');
      expect(t.losses).toBeLessThan(t.ceiling);
      expect(t.objective).toContain(String(t.limit));
      const final = serializeCampaign(t.game);
      t.advance(24);
      expect(serializeCampaign(t.game)).toBe(final);
    }
    expect(attack.elapsed).toBeLessThanOrEqual(48);
    expect(attack.battle.result).toBe('Won');
    expect(defense.elapsed).toBe(100);
    expect(serializeCampaign(g)).toBe(original);
  });
  it('enforces the deadline and loss limit independently of ordinary battle outcomes', () => {
    expect(play('DE', 'Assault', false).result).toBe('Loss limit reached');
    expect(play('DE', 'Cautious', true).result).toBe('Time expired');
    expect(play('PL', 'Cautious', false).result).toBe('Line broken');
  });
});
describe('Field orders during combat', () => {
  it.each(['DE', 'PL'] as const)(
    'projects the next exchange from the correct side without advancing the seed for %s',
    (side) => {
      const { game: g, battle: b } = new BattleTrial(atlas, side);
      const before = serializeCampaign(g);
      const plan = fieldForecast(g, b)!;
      expect(plan.own).toHaveLength(1);
      expect(plan.selected.nation).toBe(side);
      const [cautious, balanced, assault] = plan.choices;
      expect(assault.ownLosses).toBeGreaterThan(cautious.ownLosses);
      expect(assault.share > balanced.share).toBe(b.attacking);
      expect(plan.barrage!.share).toBeGreaterThan(plan.current.share);
      expect(serializeCampaign(g)).toBe(before);
      expect(fieldDecision(g, b, plan.selected.id, 'shells')).toBe('');
      expect(fieldDecision(g, b, plan.selected.id, 'shells')).toContain('unavailable');
      expect(g.ops.stores.shells).toBe(0);
      const first = b.history[0];
      tick(g);
      const second = b.history.at(-1)!;
      const own = b.attacking ? 'attackers' : 'defenders';
      const enemy = b.attacking ? 'defenders' : 'attackers';
      expect(b.attacking ? second.share : 100 - second.share).toBe(plan.barrage!.share);
      expect(Math.abs(second[own] - first[own] - plan.barrage!.ownLosses)).toBeLessThan(
        plan.barrage!.ownLosses * 0.11 + 1,
      );
      expect(Math.abs(second[enemy] - first[enemy] - plan.barrage!.enemyLosses)).toBeLessThan(
        plan.barrage!.enemyLosses * 0.11 + 1,
      );
      expect((b.attacking ? second.attack : second.defense)?.barrage).toBe(true);
    },
  );
  it('keeps the first barrage and the last sample through a save and supports sparse old histories', () => {
    const { game: g, battle: b } = new BattleTrial(atlas, 'DE');
    const id = fieldForecast(g, b)!.selected.id;
    fieldDecision(g, b, id, 'shells');
    tick(g, 9);
    const restored = parseCampaign(atlas, serializeCampaign(g))!;
    const saved = restored.ops.battles.find((r) => r.place === b.place)!;
    expect(battleSamples(saved)).toEqual(b.history);
    expect(saved.history[0].attack?.barrage).toBe(false);
    expect(saved.history[1].attack?.barrage).toBe(true);
    expect(saved.history.at(-1)?.hour).toBe(g.hour);
    expect(fieldForecast(restored, saved)?.selected.id).toBe(id);
    saved.history = [];
    const legacy = battleSamples(saved);
    expect(legacy).toHaveLength(1);
    expect(legacy[0].attack).toBeUndefined();
    expect(legacy[0].attackers).toBe(b.history.at(-1)?.attackers);
    expect(saved.history).toHaveLength(0);
  });
  it('does not issue orders to the other side, a different sector or a stale record', () => {
    const { game: g, battle: b } = new BattleTrial(atlas, 'PL');
    const defenders = fieldForecast(g, b)!;
    expect(defenders.canHalt).toBe(false);
    const initial = serializeCampaign(g);
    const foe = b.forces.find((f) => f.nation === 'DE')!;
    expect(fieldDecision(g, b, foe.id, 'Assault')).toBeTruthy();
    expect(fieldDecision(g, b, defenders.selected.id, 'halt')).toBeTruthy();
    expect(fieldDecision(g, { ...b }, defenders.selected.id, 'shells')).toBeTruthy();
    expect(
      fieldDecision(g, b, armyOf(g, 'PL').find((a) => a.at !== b.place)!.id, 'shells'),
    ).toBeTruthy();
    expect(serializeCampaign(g)).toBe(initial);
  });
  it('checks bridges, supply, ammo and morale before recommending a change', () => {
    const { game: g, battle: b } = new BattleTrial(atlas, 'DE');
    const a = fieldForecast(g, b)!.selected;
    g.land[a.at].crossings = { ...g.land[a.at].crossings, [b.place]: 'Crossing' };
    g.ops.stores.bridges = 1;
    const snapshot = battleWatch(g, b);
    a.morale = 29;
    expect(battleWatch(g, b).signature).not.toBe(snapshot.signature);
    expect(battleWatch(g, b).message).toContain('29%');
    a.supply = 0;
    expect(fieldForecast(g, b)?.bridge).toBeUndefined();
    expect(fieldDecision(g, b, a.id, 'bridges')).toBeTruthy();
    a.supply = 90;
    const plan = fieldForecast(g, b)!;
    expect(plan.bridge!.share).toBeGreaterThan(plan.current.share);
    expect(fieldDecision(g, b, a.id, 'bridges')).toBe('');
    expect(g.ops.stores.bridges).toBe(0);
    expect(fieldForecast(g, b)?.bridge).toBeUndefined();
  });
  it('halts only the selected attacking column and closes its combat on the following hour', () => {
    const t = new BattleTrial(atlas, 'DE');
    const { game: g, battle: b } = t;
    const a = fieldForecast(g, b)!.selected;
    const origin = a.at;
    expect(fieldDecision(g, b, a.id, 'halt')).toBe('');
    expect(a.order).toBeUndefined();
    expect(battleParticipants(g, b)).not.toContain(a);
    expect(fieldForecast(g, b)).toBeUndefined();
    t.advance(6);
    expect(g.hour).toBe(b.start + 1);
    expect(t.result).toBe('Attack ended');
    expect(b.result).toBe('Disengaged');
    expect(a.at).toBe(origin);
  });
});
