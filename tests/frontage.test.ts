import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { Atlas, Game, armyOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import { loadCampaign, saveCampaign } from '../src/app/services/campaign-storage';
import { assign, refreshSupply, recoveryHours } from '../src/app/services/logistics.service';
import {
  borders,
  frontier,
  stretches,
  frontUnits,
  headquarters,
  holdFront,
  regroup,
  standDown,
  trailHours,
} from '../src/app/services/front.service';
import { alignment, perimeter, readFront } from '../src/app/components/map/front-lines';
import { commands, counters, hit } from '../src/app/components/map/counters';

const json = (file: string) => JSON.parse(readFileSync('src/assets/' + file + '.json', 'utf8'));
const atlas: Atlas = json('theater');
const edges = json('frontiers');
for (const [k, p] of Object.entries(atlas.provinces)) p.boundaries = edges[k];
attachGeography(atlas, json('atlas-detail'));
const start = (nation = 'DE') => campaign(atlas, nation, { difficulty: 'Easy' });
function setUp() {
  const g = start(),
    hq = g.armies[0];
  expect(holdFront(g, hq, 'Breslau', 'Gleiwitz', true)).toHaveProperty('posts');
  return { g, hq, units: frontUnits(g, hq) };
}
const headcount = (g: Game) => armyOf(g, 'DE').reduce((n, b) => n + b.troops, 0);

describe('Hold Front', () => {
  it('keeps geographic boundaries reciprocal and excludes transport connections', () => {
    const g = start();
    expect(Object.keys(edges).sort()).toEqual(Object.keys(g.land).sort());
    for (const p of Object.values(g.land)) {
      for (const n of borders(p)) {
        expect(p.links).toContain(n);
        expect(borders(g.land[n])).toContain(p.name);
      }
    }
    // Gibraltar joins Spain by land. The Alaska Highway is a route across
    // the map seam, not a front.
    expect(borders(g.land.Gibraltar)).toContain('Malaga');
    expect(g.land.Fairbanks.links).toContain('Yukon');
    expect(borders(g.land.Fairbanks)).not.toContain('Yukon');
    const options = stretches(frontier(g, g.armies[0]), 'Breslau', 2);
    expect(options.get('Oppeln')).toEqual(['Breslau', 'Oppeln']);
    expect(options.has('Gleiwitz')).toBe(false);
  });
  it('previews the exact split, rejects disconnected, busy and stale lines without side effects', () => {
    const g = start(),
      a = g.armies[0];
    const before = JSON.stringify(g.armies);
    const plan = holdFront(g, a, 'Breslau', 'Gleiwitz');
    if (typeof plan === 'string') throw new Error(plan);
    expect(plan.line).toEqual(['Breslau', 'Oppeln', 'Gleiwitz']);
    expect(plan.posts.reduce((n, p) => n + p.troops, 0)).toBe(a.troops);
    expect(plan.posts[1].corps).toEqual(['II', 'V']);
    expect(typeof holdFront(g, a, 'Breslau', 'Stuttgart', true)).toBe('string');
    g.land.Oppeln.owner = 'PL';
    expect(holdFront(g, a, 'Breslau', 'Gleiwitz', true, plan.line)).toMatch(/changed/);
    expect(JSON.stringify(g.armies)).toEqual(before);
    a.fighting = true;
    expect(holdFront(g, a, 'Breslau', 'Breslau', true)).toMatch(/Halt/);
  });
  it('marches, digs in, weakens a post when pulled away and joins survivors on return', () => {
    const { g, hq, units } = setUp();
    const before = headcount(start());
    expect(headcount(g)).toBe(before);
    expect(units.every((a) => a.at === 'Breslau')).toBe(true);
    expect(units.filter((a) => a.order)).toHaveLength(4);
    expect(readFront(g).faces.get('Oppeln')![0].thin).toBe(true);
    let rested = false;
    // A column may complete its bivouac between consecutive daily updates.
    for (let i = 0; i < 60 * 24 && units.some((a) => a.order); i++) {
      tick(g);
      if (units.some((a) => a.order?.resting)) rested = true;
    }
    expect(rested).toBe(true);
    expect(units.every((a) => a.at === a.post && a.dug > 0 && !a.order)).toBe(true);
    expect(readFront(g).faces.get('Oppeln')![0].thin).toBe(false);
    expect(commands(g, hq, true)[0]).toHaveLength(5);
    const child = units.find((b) => b.at === 'Oppeln')!;
    expect(headquarters(g, child)).toBe(hq);
    expect(assign(g, child, 'Breslau', 'March')).toBe('');
    expect(child.post).toBeUndefined();
    expect(readFront(g).faces.get('Oppeln')![0].thin).toBe(true);
    expect(regroup(g, hq)).toMatch(/Halt/);
    g.pace = 'Standard';
    child.order = undefined;
    child.troops -= 123;
    expect(regroup(g, hq)).toBe('');
    expect(frontUnits(g, hq)).toHaveLength(5);
    tick(g, 24 * 60);
    expect(frontUnits(g, hq)).toHaveLength(1);
    expect(hq.formation.children.map((b) => b.code)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI']);
    expect(hq.troops).toBe(420000 - 123);
  });
  it('stops defense orders when the road falls and preserves independent marches on stand down', () => {
    const { g, hq, units } = setUp();
    const child = units[1];
    expect(assign(g, child, 'Berlin', 'March')).toBe('');
    g.land.Oppeln.owner = 'PL';
    tick(g);
    expect(units.slice(2).every((a) => !a.order && !a.post)).toBe(true);
    standDown(g, hq);
    expect(child.order?.path.at(-1)).toBe('Berlin');
    expect(hq.front).toBeUndefined();
    expect(g.land.Oppeln.owner).toBe('PL');
  });
  it('persists partial deployments and reattaches static geometry on reload', () => {
    const { g, hq } = setUp();
    tick(g, 12);
    let data = '';
    vi.stubGlobal('localStorage', {
      setItem: (_: string, s: string) => (data = s),
      getItem: () => data,
    });
    try {
      expect(saveCampaign(g)).toBe(true);
      expect(data).not.toContain('boundaries');
      const resumed = loadCampaign(atlas)!;
      expect(resumed.armies[0].front).toEqual(hq.front);
      expect(resumed.land.Breslau.boundaries).toBe(atlas.provinces.Breslau.boundaries);
      tick(resumed, 24 * 60);
      expect(frontUnits(resumed, resumed.armies[0]).every((a) => a.at === a.post)).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Operational map', () => {
  it('links an older routed-to report without fabricating a replay', () => {
    const g = start();
    const a = g.armies[0];
    g.log.unshift({ hour: 0, message: a.name + ' routed to ' + a.at + '.', urgent: true });
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(g) });
    try {
      const loaded = loadCampaign(atlas)!;
      expect(loaded.log[0].armyId).toBe(a.id);
      expect(loaded.armies[0].rout).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('records the attack, approach, escape route and morale before regrouping', () => {
    const g = start(),
      a = g.armies.find((b) => b.at === 'Gleiwitz')!;
    expect(assign(g, a, 'Katowice', 'March')).toBe('');
    a.order!.progress = 1;
    a.morale = 15;
    tick(g);
    expect(a.rout).toEqual({
      hour: 1,
      morale: 14,
      path: ['Katowice', 'Gleiwitz', 'Oppeln', 'Breslau'],
    });
    expect(a.at).toBe('Breslau');
    expect(a.chain[0]).toBe(a.at);
    expect(a.order).toBeUndefined();
    expect(g.ops.battles[0].retreats).toEqual([g.log[0].message]);
    expect(g.log[0].armyId).toBe(a.id);
    expect(assign(g, a, 'Oppeln', 'March')).toContain('47h');
    tick(g, 46);
    expect(recoveryHours(g, a)).toBe(1);
    tick(g);
    expect(a.rout).toBeUndefined();
    expect(assign(g, a, 'Oppeln', 'March')).toBe('');
  });
  it('shows a defender only its own retreat and never invents a route after surrender', () => {
    for (const nation of ['PL', 'DE']) {
      const g = start(nation),
        a = g.armies.find((b) => b.at === 'Gleiwitz')!,
        d = g.armies.find((b) => b.at === 'Katowice')!;
      g.difficulty = 'Hard';
      expect(assign(g, a, 'Katowice', 'March')).toBe('');
      a.order!.progress = 1;
      d.morale = 15;
      tick(g);
      if (nation === 'PL') {
        expect(d.rout?.path[0]).toBe('Katowice');
        expect(d.rout?.path.slice(1)).not.toContain('Katowice');
        expect(d.rout?.path.at(-1)).toBe(d.at);
      } else {
        expect(d.rout).toBeUndefined();
        expect(g.ops.battles[0].retreats).toBeUndefined();
      }
    }
    const g = start('PL'),
      a = g.armies.find((b) => b.at === 'Gleiwitz')!,
      d = g.armies.find((b) => b.at === 'Katowice')!;
    g.difficulty = 'Hard';
    assign(g, a, 'Katowice', 'March');
    a.order!.progress = 1;
    d.morale = 15;
    d.supply = 0;
    tick(g);
    expect(g.armies).not.toContain(d);
    expect(g.ops.battles[0].retreats).toBeUndefined();
    expect(g.log.some((e) => e.message.includes('surrenders at Katowice'))).toBe(true);
  });
  it('draws a single perimeter with no internal seam and opens it on relief', () => {
    const g = start('PL'),
      a = armyOf(g, 'PL').find((b) => b.at === 'Katowice')!;
    g.land.Kraków.owner = 'DE';
    refreshSupply(g);
    expect(readFront(g, a).risks).toContain('Częstochowa');
    expect(readFront(g, a).pockets).toHaveLength(0);
    g.land.Częstochowa.owner = 'DE';
    refreshSupply(g);
    expect(readFront(g, a).pockets).toEqual([new Set(['Katowice'])]);
    expect(readFront(g, a).faces.get('Częstochowa')![0].neighbor).toBe('Katowice');
    const pair = new Set(['Katowice', 'Kraków']);
    const edge = perimeter(g, pair);
    expect(edge.length).toBeGreaterThan(2);
    expect(edge.every(([n]) => !pair.has(n))).toBe(true);
    g.land.Kraków.owner = 'PL';
    refreshSupply(g);
    expect(readFront(g, a).pockets).toHaveLength(0);
  });
  it('keeps a convoy open, suppresses hidden pockets and draws the port closure when seen', () => {
    const g = start('PL'),
      unit = armyOf(g, 'DE')[1];
    expect(readFront(g).pockets).toHaveLength(0);
    g.land.Königsberg.raidUntil = 100;
    refreshSupply(g);
    expect(readFront(g).pockets.some((p) => p.has(unit.at))).toBe(true);
    unit.at = 'Berlin';
    expect(readFront(g).pockets.some((p) => p.has('Berlin'))).toBe(false);
  });
  it('aligns to the friendly side, keeps rotated counters clickable and reserves behind the front', () => {
    const g = start(),
      a = g.armies[0];
    const screen = ({ x, y }: { x: number; y: number }) => ({ x: x * 0.68, y: y * 0.68 });
    const front = readFront(g, a);
    const edge = alignment(front.faces.get('Breslau')![0], screen);
    const t = counters(g, screen, 5, a, front)[0];
    expect(t.anchor).toBeTruthy();
    expect((t.x - edge.at.x) * edge.normal.x + (t.y - edge.at.y) * edge.normal.y).toBeGreaterThan(
      0,
    );
    expect(hit(t, t)).toBe(true);
    expect(hit(t, { x: t.x + 90, y: t.y })).toBe(false);
    assign(g, a, 'Oppeln', 'March');
    expect(counters(g, screen, 5, a, front)[0].anchor).toBeUndefined();
  });
  it('records only completed player captures and expires their arrows', () => {
    const g = start(),
      a = g.armies[0];
    expect(assign(g, a, 'Częstochowa', 'March')).toBe('');
    expect(g.ops.advances).toBeUndefined();
    const from = a.order!.path.at(-2) ?? a.at;
    for (let i = 0; i < 3 && a.order; i++) {
      a.order.progress = 1;
      tick(g);
    }
    expect(g.ops.advances).toEqual([{ from, to: 'Częstochowa', hour: g.hour }]);
    tick(g, trailHours);
    expect(g.ops.advances).toHaveLength(0);
  });
});
