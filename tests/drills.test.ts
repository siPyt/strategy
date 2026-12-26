import { readFileSync } from 'node:fs';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { battlegrounds } from '../src/app/components/battlegrounds/battlegrounds';
import { Atlas, friendly } from '../src/app/models/game.types';
import { drills } from '../src/app/models/field-drills';
import { defaults } from '../src/app/services/campaign-rules';
import { FieldDrill, medalFor, duration } from '../src/app/services/drill.service';
import {
  recordDrill,
  bestTime,
  suspendCampaign,
  takeSuspendedCampaign,
} from '../src/app/services/drill-storage';
import { tick, campaign } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import { assign } from '../src/app/services/logistics.service';
import { orderFleet } from '../src/app/services/navy.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
const start = (id = 'fall-weiss') =>
  new FieldDrill(
    atlas,
    battlegrounds.find((b) => b.id === id)!,
    defaults,
  );

describe('Playable field drills', () => {
  // Exercise actual supply, combat and movement, including terrain and the Pacific seam.
  it.each(battlegrounds.map((b) => b.id))(
    'can complete %s with legal orders on Medium / Long',
    (id) => {
      const drill = start(id);
      const g = drill.game;
      const [gold, silver, limit] = drill.plan.days;
      expect(gold).toBeLessThan(silver);
      expect(silver).toBeLessThan(limit);
      expect(drill.plan).toBe(drills[id]);
      drill.check();
      expect(drill.targets.every((t) => !t.done)).toBe(true);
      const sent = new Set<string>();
      const prompts: string[] = [];
      for (let h = 0; h < drill.deadline && !drill.result; h++) {
        for (const { order, done } of drill.targets) {
          if (done) continue;
          if ('mode' in order) {
            const army = g.armies.find((a) => a.id === order.unit)!;
            if (army.at === order.place) {
              if (order.kind === 'Dig in' && !army.dug) army.dug = 1;
            } else if (!sent.has(order.place)) {
              expect(army.nation).toBe(g.player);
              expect(army.supply).toBeGreaterThan(0);
              expect(assign(g, army, order.place, order.mode)).toBe('');
              sent.add(order.place);
            }
          } else if (!sent.has(order.kind)) {
            const fleet = g.fleets.find((f) => f.id === order.unit)!;
            if (fleet.target) continue;
            expect(fleet.nation).toBe(g.player);
            expect(friendly(g, g.player, g.land[fleet.base].owner)).toBe(true);
            expect(orderFleet(g, fleet, order.kind, order.place)).toBe('');
            sent.add(order.kind);
          }
        }
        tick(g);
        const prompt = drill.check();
        if (prompt) prompts.push(prompt);
      }
      expect(drill.result).toMatch(/^(Gold|Silver|Bronze)$/);
      expect(drill.targets.every((t) => t.done && t.metAt)).toBe(true);
      if (id === 'midway') expect(prompts).toHaveLength(1);
      if (id === 'winter-war') expect(prompts).toHaveLength(2);
      if (id === 'stalingrad') expect(g.armies.find((a) => a.id === 'DE4')?.supply).toBe(0);
    },
  );

  it('requires both supplied positions at once and accepts the exact deadline', () => {
    const run = start();
    const g = run.game;
    const units = run.targets.map(({ order }) => g.armies.find((a) => a.id === order.unit)!);
    for (const a of units) {
      const place = run.targets[units.indexOf(a)].order.place;
      g.land[place].owner = g.player;
      a.at = place;
    }
    units[0].supply = 0;
    g.hour = 12;
    run.check();
    expect(run.targets.map((t) => t.done)).toEqual([false, true]);
    units[1].supply = 0;
    units[0].supply = 100;
    run.check();
    expect(run.targets.map((t) => t.done)).toEqual([true, false]);
    expect(run.targets[1].metAt).toBeUndefined();
    g.hour = run.deadline;
    units[1].supply = 100;
    run.check();
    expect(run.result).toBe('Bronze');
    expect(duration(g.hour)).toBe('12d');
  });

  it('cannot win by dispatching, aborting or damaging a harbor another way', () => {
    const run = start('atlantic');
    const g = run.game;
    const fleet = g.fleets.find((f) => f.id === 'GB-F1')!;
    expect(orderFleet(g, fleet, 'Strike', 'Wilhelmshaven')).toBe('');
    run.check();
    expect(run.targets[1].done).toBe(false);
    expect(orderFleet(g, fleet, 'Patrol', fleet.at)).toBe('');
    g.land.Wilhelmshaven.damage = 90;
    tick(g, 48);
    run.check();
    expect(run.targets[1].done).toBe(false);
    g.hour = run.deadline;
    run.check();
    expect(run.result).toBe('Time expired');
    expect(recordDrill(run)).toBeUndefined();
  });

  it('grades hours inclusively and locks a defeat', () => {
    expect([96, 97, 168, 169, 288, 289].map((h) => medalFor('fall-weiss', h))).toEqual([
      'Gold',
      'Silver',
      'Silver',
      'Bronze',
      'Bronze',
      undefined,
    ]);
    expect(duration(0)).toBe('0h');
    expect(duration(79)).toBe('3d 7h');
    const run = start();
    run.game.outcome = 'Defeat';
    run.check();
    run.game.hour = run.deadline;
    run.check();
    expect(run.result).toBe('Defeat');
  });
});

describe('Drill records and campaign isolation', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('keeps the fastest time per rule set and restores the suspended game only once', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    vi.stubGlobal('sessionStorage', storage);
    vi.stubGlobal('localStorage', storage);
    const game = campaign(atlas, 'PL', { difficulty: 'Hard' });
    tick(game, 4);
    expect(suspendCampaign(game)).toBe(true);
    const run = start();
    run.result = 'Gold';
    run.game.hour = 73;
    expect(recordDrill(run)).toBe('Personal best');
    run.game.hour = 80;
    expect(recordDrill(run)).toBeUndefined();
    expect(bestTime(run.battle.id, defaults)).toBe(73);
    expect(bestTime(run.battle.id, game)).toBeUndefined();
    expect(takeSuspendedCampaign(atlas)).toMatchObject({
      hour: 4,
      player: 'PL',
      difficulty: 'Hard',
    });
    expect(takeSuspendedCampaign(atlas)).toBeUndefined();
  });
  it('allows practice when storage is unavailable', () => {
    const run = start();
    vi.stubGlobal('sessionStorage', undefined);
    vi.stubGlobal('localStorage', undefined);
    expect(suspendCampaign(run.game)).toBe(false);
    expect(takeSuspendedCampaign(atlas)).toBeUndefined();
    run.result = 'Gold';
    expect(recordDrill(run)).toMatch(/could not be saved/);
  });
});
