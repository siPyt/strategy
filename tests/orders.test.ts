import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { armyOf, Atlas } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import { assign, congestion } from '../src/app/services/logistics.service';
import {
  Directive,
  Timetable,
  timetable,
  issueDirective,
  cancelDirective,
  reserveStatus,
  unavailable,
} from '../src/app/services/orders.service';
import { loadCampaign, saveCampaign } from '../src/app/services/campaign-storage';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));
function setup() {
  const g = campaign(atlas);
  const [south, , , reserve, panzer] = armyOf(g, 'DE');
  for (const a of armyOf(g, 'DE')) a.order = undefined;
  const d: Directive = {
    target: 'Poznań',
    preparation: 0,
    columns: [
      { id: south.id, mode: 'March', release: 'Timed' },
      { id: panzer.id, mode: 'Motorized', release: 'Timed' },
      { id: reserve.id, mode: 'March', release: 'Contact' },
    ],
  };
  return { g, d, south, reserve, panzer };
}
describe('Conditional orders', () => {
  it('synchronizes different approaches without changing the campaign until issue', () => {
    const { g, d, south, reserve, panzer } = setup();
    const snapshot = JSON.stringify(g);
    const draft = timetable(g, d) as Timetable;
    expect(JSON.stringify(g)).toBe(snapshot);
    expect(draft.fronts).toBe(2);
    expect(draft.reserve).toBe(reserve.troops);
    expect(draft.columns[0].depart).toBe(0);
    expect(draft.columns[1].depart).toBeGreaterThan(0);
    expect(draft.columns[0].route.hours).toBe(
      draft.columns[1].depart + draft.columns[1].route.hours,
    );
    panzer.dug = 3;
    expect(issueDirective(g, d)).toBe('');
    const oil = g.countries.DE.stock.oil;
    tick(g);
    expect(south.order!.progress).toBeGreaterThan(0);
    expect(panzer.order!.progress).toBe(0);
    expect(panzer.dug).toBe(3);
    expect(g.countries.DE.stock.oil).toBe(oil);
    expect(reserveStatus(panzer.order!, g.hour)).toMatch(/Hold/);
    expect(reserveStatus(reserve.order!, g.hour)).toBe('Awaiting contact');
    expect(reserveStatus(south.order!, g.hour)).toBe('Under way');
    const group = south.order!.schedule!.group;
    cancelDirective(g, group);
    expect([south, reserve, panzer].some((a) => a.order)).toBe(false);
  });
  it('rejects impossible or duplicate assignments without changing any existing march', () => {
    const { g, d, south, panzer } = setup();
    assign(g, south, 'Dresden', 'March');
    const original = south.order;
    panzer.assembling = 5;
    expect(issueDirective(g, d)).toMatch(/Refitting/);
    expect(south.order).toBe(original);
    panzer.assembling = 0;
    expect(issueDirective(g, { ...d, columns: [d.columns[0], d.columns[0]] })).toMatch(/once/);
    expect(issueDirective(g, { ...d, columns: [d.columns[2]] })).toMatch(/timed/);
    expect(issueDirective(g, { ...d, target: 'Bern' })).toMatch(/access/);
    expect(issueDirective(g, { ...d, columns: [] })).toMatch(/Select/);
    expect(issueDirective(g, { ...d, target: 'Breslau' })).toContain('different province');
    expect(south.order).toBe(original);
  });
  it('releases reserves on confirmed battle contact without teleporting', () => {
    const { g, d, south, reserve } = setup();
    issueDirective(g, d);
    south.order!.progress = 1;
    tick(g);
    expect(g.ops.battles[0].result).toBe('Engaged');
    expect(reserve.order!.elapsed).toBe(0);
    tick(g);
    expect(reserve.order!.elapsed).toBe(1);
    expect(reserve.at).toBe('Gleiwitz');
    expect(g.log[0].message).toContain('combat reported');
  });
  it('sends follow-up troops only after capture and cancels a now-hostile defensive order', () => {
    const { g, d, reserve } = setup();
    d.columns[2].release = 'Secured';
    issueDirective(g, d);
    tick(g);
    expect(reserveStatus(reserve.order!, g.hour)).toBe('Awaiting capture');
    g.land.Poznań.owner = 'DE';
    tick(g);
    expect(reserve.order?.elapsed).toBe(1);
    reserve.order = undefined;
    const defense: Directive = {
      target: 'Dresden',
      preparation: 6,
      columns: [{ id: reserve.id, mode: 'March', release: 'Contact' }],
    };
    expect(issueDirective(g, defense)).toBe('');
    g.land.Dresden.owner = 'PL';
    tick(g);
    expect(reserve.order).toBeUndefined();
    expect(g.log[0].urgent).toBe(true);
  });
  it('keeps defensive reserves off roads and cancels stale commitments', () => {
    const { g, d, reserve, south } = setup();
    reserve.at = south.at;
    expect(issueDirective(g, d)).toBe('');
    expect(unavailable(south)).toMatch(/Assigned/);
    tick(g);
    expect(congestion(g, south)).toBe(false);
    reserve.order!.schedule!.expires = g.hour;
    tick(g);
    expect(reserve.order).toBeUndefined();
    expect(g.log[0].message).toContain('expired');
  });
  it('keeps all release conditions across save and reload', () => {
    let raw = '';
    vi.stubGlobal('localStorage', {
      setItem: (_k: string, v: string) => (raw = v),
      getItem: () => raw,
    });
    try {
      const { g, d } = setup();
      d.preparation = 24;
      expect(issueDirective(g, d)).toBe('');
      expect(saveCampaign(g)).toBe(true);
      const saved = loadCampaign(atlas)!;
      expect(saved.armies[0].order?.schedule).toEqual(g.armies[0].order?.schedule);
      tick(saved, 24);
      expect(saved.armies[0].order?.progress).toBe(0);
      tick(saved);
      expect(saved.armies[0].order?.progress).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
