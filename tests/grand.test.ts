import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas, armyOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { assign } from '../src/app/services/logistics.service';
import {
  GrandDraft,
  cancelOperation,
  forecastOperation,
  issueOperation,
  resumeOperation,
} from '../src/app/services/grand-operations.service';
const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
function setup() {
  const g = campaign(atlas, 'DE', { difficulty: 'Easy' });
  const [south, , , tenth] = armyOf(g, 'DE');
  const d: GrandDraft = {
    name: 'Twin advance',
    startDays: 7,
    restDays: 3,
    axes: [
      { id: south.id, mode: 'March', via: 'Częstochowa', objective: 'Łódź' },
      { id: tenth.id, mode: 'Motorized', via: 'Kraków', objective: 'Radom' },
    ],
  };
  return { g, south, tenth, d };
}
describe('Grand operations', () => {
  it('can wait indefinitely after reaching a phase line and release only on command', () => {
    const { g, d, south } = setup();
    expect(
      issueOperation(g, {
        ...d,
        axes: [{ ...d.axes[0], via: 'Oppeln', objective: 'Częstochowa' }],
        startDays: 0,
        manualRelease: true,
      }),
    ).toBe('');
    const op = g.ops.operations![0];
    tick(g, 24 * 60);
    expect(op.state).toBe('Awaiting orders');
    expect(south.at).toBe('Oppeln');
    expect(south.order).toBeUndefined();
    resumeOperation(g, op);
    expect(south.order?.path.at(-1)).toBe('Częstochowa');
  });
  it('forecasts deep advances without issuing orders, crossing neutral borders or skipping required captures', () => {
    const { g, d } = setup();
    const before = JSON.stringify(g);
    const f = forecastOperation(g, d);
    if (typeof f === 'string') throw new Error(f);
    expect(f.phases).toHaveLength(2);
    expect(f.phases[0].objectives).toEqual(['Częstochowa', 'Kraków']);
    expect(f.phases[1].objectives).toEqual(['Łódź', 'Radom']);
    expect(f.phases[1].ready - f.phases[0].contact).toBe(72);
    expect(f.phases[0].ready).toBe(168);
    expect(f.troops).toBe(670000);
    expect(JSON.stringify(g)).toBe(before);
    d.axes[1].objective = 'Helsinki';
    expect(issueOperation(g, d)).toMatch(/land access/);
    expect(JSON.stringify(g)).toBe(before);
  });
  it('waits for both wings, regroups and completes a two-phase advance without further input', () => {
    const { g, d, south, tenth } = setup();
    expect(issueOperation(g, d)).toBe('');
    const op = g.ops.operations![0];
    tick(g, 167);
    expect(south.order).toBeUndefined();
    tick(g);
    expect(op.state).toBe('Advancing');
    expect(south.order?.schedule?.arrival).toBe(tenth.order?.schedule?.arrival);
    expect(south.order?.schedule?.operation).toBe(op.id);
    while (op.state === 'Advancing' && g.hour < 1800) tick(g);
    expect(op.state, op.note).toBe('Regrouping');
    expect(south.at).toBe('Częstochowa');
    expect(tenth.at).toBe('Kraków');
    expect(op.ready - g.hour).toBe(72);
    tick(g, 71);
    expect(tenth.order).toBeUndefined();
    tick(g);
    expect(op.state).toBe('Advancing');
    tick(g, 24 * 50);
    expect(op.state).toBe('Complete');
    expect(south.at).toBe('Łódź');
    expect(tenth.at).toBe('Radom');
  });
  it('pauses on a new border or independent field order and never overwrites a replacement order', () => {
    const { g, d, south, tenth } = setup();
    expect(issueOperation(g, d)).toBe('');
    expect(issueOperation(g, d)).toBeTruthy();
    const op = g.ops.operations![0];
    g.land.Kraków.owner = 'FI';
    tick(g, 168);
    expect(op.state).toBe('Review');
    expect(south.order).toBeUndefined();
    expect(tenth.order).toBeUndefined();
    g.land.Kraków.owner = 'PL';
    resumeOperation(g, op);
    expect(op.state).toBe('Advancing');
    expect(assign(g, south, 'Berlin', 'March')).toBe('');
    tick(g);
    expect(op.state).toBe('Review');
    expect(tenth.order).toBeUndefined();
    cancelOperation(g, op);
    expect(south.order?.path.at(-1)).toBe('Berlin');
  });
  it('splits a deep objective into multiple phases without a waypoint', () => {
    const { g, d } = setup();
    const f = forecastOperation(g, {
      ...d,
      axes: [{ ...d.axes[0], via: '', objective: 'Warsaw' }],
    });
    if (typeof f === 'string') throw new Error(f);
    expect(f.phases.length).toBeGreaterThan(1);
    expect(f.phases.at(-1)?.objectives).toEqual(['Warsaw']);
  });
});
