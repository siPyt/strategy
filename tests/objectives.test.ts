import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas, Game, armyOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import {
  objectives,
  resolveObjectives,
  trackObjective,
} from '../src/app/services/operations.service';
import { objectiveOptions } from '../src/app/services/objective-orders.service';
import { parseCampaign, serializeCampaign } from '../src/app/services/campaign-storage';
import { assign } from '../src/app/services/logistics.service';
import { estimate } from '../src/app/services/estimate.service';
import { issueDirective, timetable } from '../src/app/services/orders.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
const goal = (g: Game, id: string) => objectives(g).find((o) => o.id === id)!;
const reload = (g: Game) => parseCampaign(atlas, serializeCampaign(g))!;

describe('Live campaign objectives', () => {
  it('maps actual sectors for every nation and keeps staff tasks off the map', () => {
    const g = campaign(atlas);
    for (const nation of Object.keys(g.countries)) {
      g.player = nation;
      const list = objectives(g);
      expect(new Set(list.map((o) => o.id)).size).toBe(6);
      for (const o of list.slice(0, 3)) {
        expect(o.sectors.length).toBeGreaterThan(0);
        expect(o.progress).toBeLessThanOrEqual(o.goal);
        for (const s of o.sectors) expect(g.land[s.place], nation + ' ' + s.place).toBeDefined();
      }
      expect(list.slice(3).map((o) => o.action)).toEqual(['Air ops', 'Production', 'Battles']);
      expect(list.slice(3).every((o) => !o.sectors.length)).toBe(true);
    }
  });

  it('reports each change once, even between daily reviews, and retains the first date across saves', () => {
    let g = campaign(atlas);
    trackObjective(g, goal(g, 'access'));
    g.land.Gdynia.owner = 'DE';
    tick(g);
    expect(goal(g, 'access')).toMatchObject({ place: 'Bydgoszcz', progress: 1 });
    expect(g.ops.completed.access).toBeUndefined();
    g.land.Bydgoszcz.owner = 'DE';
    tick(g);
    expect(g.ops.completed.access).toBe(2);
    expect(g.log[0]).toMatchObject({
      urgent: true,
      message: 'Objective reached · Open the corridor.',
    });
    g = reload(g);
    expect(g.ops.tracked).toEqual({ id: 'access', met: true });
    g.land.Gdynia.owner = 'PL';
    tick(g, 3);
    expect(goal(g, 'access').progress).toBe(1);
    expect(g.log.filter((e) => e.message.includes('Objective lost'))).toHaveLength(1);
    g.land.Gdynia.owner = 'DE';
    tick(g, 3);
    expect(g.log.filter((e) => e.message.includes('Objective restored'))).toHaveLength(1);
    expect(g.ops.completed.access).toBe(2);
    trackObjective(g);
    g.land.Gdynia.owner = 'PL';
    tick(g, 24);
    expect(g.log.filter((e) => e.message.includes('Objective lost'))).toHaveLength(1);
    expect(reload(g).ops.tracked).toBeUndefined();
  });

  it('accepts old saves and drops a stale objective without losing the campaign', () => {
    const g = campaign(atlas);
    expect(reload(g).ops.tracked).toBeUndefined();
    g.ops.tracked = { id: 'removed', met: false };
    expect(reload(g).ops.tracked).toBeUndefined();
    g.ops.sorties = 2;
    trackObjective(g, goal(g, 'air'));
    resolveObjectives(g);
    expect(g.ops.completed.air).toBe(0);
    expect(g.log.some((e) => e.urgent && e.message.includes('frontier'))).toBe(false);
  });

  it('requires a supplied stationary Soviet garrison at each named post', () => {
    const g = campaign(atlas, 'SU');
    const units = armyOf(g, 'SU');
    const east = units.find((a) => a.at === 'Khabarovsk')!;
    const other = units.find((a) => a.at === 'Moscow')!;
    expect(goal(g, 'su-east').progress).toBe(1);
    other.at = 'Vladivostok';
    other.supply = 79;
    expect(goal(g, 'su-east').progress).toBe(1);
    other.supply = 80;
    expect(goal(g, 'su-east').progress).toBe(2);
    expect(assign(g, east, 'Vladivostok', 'March')).toBe('');
    expect(goal(g, 'su-east').progress).toBe(1);
  });

  it('traces Chinese supply through friendly sectors and accepts any one liberated coastal hub', () => {
    const g = campaign(atlas, 'CN');
    expect(goal(g, 'cn-burma').progress).toBe(2);
    for (const key of g.land.Kunming.links) g.land[key].owner = 'JP';
    expect(goal(g, 'cn-burma').sectors[0]).toMatchObject({ done: false, status: 'Cut off' });
    g.land.Chengdu.owner = 'CN';
    expect(goal(g, 'cn-burma').progress).toBe(2);
    g.land.Shanghai.owner = g.land.Guangzhou.owner = 'CN';
    expect(goal(g, 'cn-coast')).toMatchObject({ progress: 1, goal: 1 });
  });

  it('checks port operability on both sides of the Mediterranean and counts allied control', () => {
    const g = campaign(atlas, 'IT');
    const p = g.land.Tripoli;
    expect(goal(g, 'it-mare').progress).toBe(3);
    p.raidUntil = 8;
    expect(goal(g, 'it-mare').progress).toBe(2);
    g.hour = 8;
    p.weather = 'Storm';
    expect(goal(g, 'it-mare').sectors[2].status).toBe('Storm');
    p.weather = 'Clear';
    p.damage = 80;
    expect(goal(g, 'it-mare').progress).toBe(2);
    p.damage = 79;
    expect(goal(g, 'it-mare').progress).toBe(3);
    g.player = 'GB';
    p.owner = 'FR';
    expect(goal(g, 'gb-desert').progress).toBe(2);
    g.land.Liverpool.sites.port = 0;
    expect(goal(g, 'gb-lifelines').progress).toBe(2);
  });

  it('shows the missing sector and prevents extra depot levels from standing in for a reserve', () => {
    const g = campaign(atlas, 'PL');
    g.land.Warsaw.sites.depot = 3;
    for (const a of armyOf(g, 'PL')) a.supply = 60;
    expect(goal(g, 'corridor')).toMatchObject({ progress: 2, goal: 3 });
    g.hour = 31 * 24;
    expect(goal(g, 'core').progress).toBe(30);
    g.land.Gdynia.owner = 'DE';
    expect(goal(g, 'core')).toMatchObject({ progress: 0, place: 'Gdynia' });
  });
});

describe('Objective order previews', () => {
  it('compares individual attacks and coordinates the same two free commands without issuing orders', () => {
    const g = campaign(atlas);
    trackObjective(g, goal(g, 'access'));
    const options = objectiveOptions(g, 'Bydgoszcz');
    expect(options.approaches.map((r) => r.verdict)).toEqual(['Risky', 'Even']);
    const draft = options.joint!;
    expect(draft.columns.map((c) => c.id)).toEqual(options.approaches.map((r) => r.army.id));
    expect(timetable(g, draft)).toMatchObject({ fronts: 2, hostile: true });
    expect(armyOf(g, 'DE').every((a) => !a.order)).toBe(true);
    expect(issueDirective(g, draft)).toBe('');
    const other = objectiveOptions(g, 'Gdynia');
    expect(other.joint).toBeUndefined();
    const { army, mode } = other.approaches[0];
    expect(army.name).toBe('7th Panzer Division');
    expect(assign(g, army, 'Gdynia', mode)).toBe('');
    tick(g, 24 * 20);
    expect(g.ops.completed.access).toBeGreaterThan(0);
    expect(g.ops.tracked?.met).toBe(true);
  });

  it('avoids a joint assault for an unopposed sector or a missing destination', () => {
    const g = campaign(atlas);
    const empty = objectiveOptions(g, 'Gdynia');
    expect(empty.joint).toBeUndefined();
    expect(empty.approaches.every((r) => r.verdict === 'Unopposed')).toBe(true);
    expect(objectiveOptions(g, '').approaches).toHaveLength(0);
  });

  it('uses regular route estimates, preserves the campaign and reports incoming forces', () => {
    const g = campaign(atlas);
    const before = serializeCampaign(g);
    const { approaches } = objectiveOptions(g, 'Gdynia');
    expect(approaches).toHaveLength(2);
    expect(approaches[0].hours).toBeLessThanOrEqual(approaches[1].hours);
    for (const { army, mode, hours, supply, leavesGap } of approaches) {
      expect(estimate(g, army, 'Gdynia', mode)).toMatchObject({ hours, supply });
      expect(leavesGap).toBe(true);
    }
    expect(serializeCampaign(g) === before).toBe(true);
    const { army, mode } = approaches[0];
    expect(assign(g, army, 'Gdynia', mode)).toBe('');
    const changed = objectiveOptions(g, 'Gdynia');
    expect(changed.inbound).toEqual([army]);
    expect(changed.approaches.some((r) => r.army === army)).toBe(false);
  });

  it('respects neutral borders, blocked routes, occupied commands and theater delegation', () => {
    const g = campaign(atlas);
    expect(objectiveOptions(g, 'Moscow').diplomacy).toBe(true);
    expect(objectiveOptions(g, 'Warsaw').reason).toContain('No direct route');
    for (const a of armyOf(g, 'DE')) a.auto = true;
    const [lead, second] = armyOf(g, 'DE');
    lead.auto = second.auto = false;
    lead.fighting = true;
    second.supply = 0;
    expect(objectiveOptions(g, 'Gdynia').reason).toContain('No free');
  });
});
