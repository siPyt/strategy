import { Army, Game, Mode, report } from '../models/game.types';
import { Estimate, estimate } from './estimate.service';
import { canCover, readyGuard } from './field-orders.service';
import { detach, detachmentError, organization, Subunit } from './formations.service';
import { assign, trace } from './logistics.service';
import { armyPosture } from './theater-command.service';

export interface MarchColumn {
  army: Army;
  guard?: Army;
}

export type MarchPlan = Estimate & MarchColumn;

export function roadMarch(mode: Mode): mode is 'March' | 'Motorized' | 'Forced' {
  return mode === 'March' || mode === 'Motorized' || mode === 'Forced';
}

// Offer the lightest viable detachment at each echelon. The command tree
// remains available for choosing a particular division or smaller unit.
export function guardChoices(g: Game, a: Army) {
  const choices: Subunit[] = [];
  if (!readyGuard(a) || armyPosture(g, a) !== 'manual') return choices;
  const units = organization(a);
  for (const level of ['Division', 'Corps']) {
    const choice = units
      .filter((s) => s.unit.level === level && s.troops >= 5000 && !detachmentError(g, a, s))
      .sort((x, y) => x.troops - y.troops)[0];
    if (choice) choices.push(choice);
  }
  return choices;
}

// Stage the real detachment on a copy. A failed route or a later invalid
// column must leave every formation, stockpile and dispatch untouched.
export function prepareColumn(g: Game, a: Army, mode: Mode, code?: string): MarchColumn | string {
  if (!code) return { army: a };
  if (!roadMarch(mode) || !guardChoices(g, a).some((s) => s.unit.code === code))
    return 'Rear guard unavailable. Review the order.';
  const army = structuredClone(a);
  const paper: Game = { ...g, log: [], armies: g.armies.map((b) => (b === a ? army : b)) };
  const guard = detach(paper, army, code);
  if (typeof guard === 'string') return guard;
  guard.stance = 'Cautious';
  Object.assign(guard, trace(paper, guard));
  return { army, guard };
}

export function commitGuard(g: Game, { army, guard }: MarchColumn) {
  if (!guard) return;
  // Keep the original headquarters reference used by the map and selection.
  Object.assign(
    g.armies.find((a) => a.id === army.id)!,
    army,
  );
  g.armies.push(guard);
  report(
    g,
    guard.name + ' detached to guard ' + guard.at + ' for ' + army.name + '.',
    false,
    guard.id,
  );
}

export function previewMarch(
  g: Game,
  a: Army,
  target: string,
  mode: Mode,
  via = '',
  code?: string,
): MarchPlan | string {
  const column = prepareColumn(g, a, mode, code);
  if (typeof column === 'string') return column;
  const paper = column.guard
    ? {
        ...g,
        armies: [...g.armies.map((b) => (b === a ? column.army : b)), column.guard],
      }
    : g;
  const route = estimate(paper, column.army, target, mode, via);
  if (typeof route === 'string') return route;
  if (route.hostile && route.path.length === 1 && roadMarch(mode) && !canCover(paper, column.army))
    route.warnings.push(
      'No ready garrison at ' + a.at + '. A counterattack can interrupt this assault.',
    );
  return { ...route, ...column };
}

export function issueMarch(g: Game, a: Army, target: string, mode: Mode, via = '', code?: string) {
  const column = prepareColumn(g, a, mode, code);
  if (typeof column === 'string') return column;
  const error = assign(g, column.army, target, mode, via);
  if (error) return error;
  column.army.auto = false;
  commitGuard(g, column);
  return '';
}
