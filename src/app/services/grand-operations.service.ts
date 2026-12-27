import {
  Army,
  AxisOrder,
  Game,
  GrandOperation,
  armyOf,
  atWar,
  friendly,
  report,
} from '../models/game.types';
import { corridorPath } from './geography.service';
import { trace, travelHours } from './logistics.service';
import { commitOrders, Directive, timetable, Timetable, unavailable } from './orders.service';
import { visible } from './recon.service';
import { SupplyRisk, supplyRisks } from './encirclement.service';

export interface GrandDraft {
  manualRelease?: boolean;
  axes: AxisOrder[];
  name: string;
  startDays: number;
  restDays: number;
}
export interface PhaseForecast {
  risks: SupplyRisk[];
  ready: number;
  contact: number;
  objectives: string[];
  fuel: number;
  distance: number;
  supply: number;
}
export const phaseCount = (op: GrandOperation) => Math.max(...op.axes.map((a) => a.stops.length));
export const assignedOperation = (g: Game, id: string) =>
  g.ops.operations?.find((op) => op.state !== 'Complete' && op.axes.some((a) => a.id === id));
const find = (g: Game, id: string) => g.armies.find((a) => a.id === id && a.nation === g.player);

// Plan a road across a hostile front without authorizing a march through it.
// Every hostile sector and the chosen waypoint end a separate phase.
function outline(g: Game, axis: AxisOrder, a: Army) {
  const pressure = new Map<string, number>();
  for (const foe of g.armies)
    if (atWar(g, g.player, foe.nation) && visible(g, foe))
      pressure.set(foe.at, (pressure.get(foe.at) ?? 0) + foe.troops);
  const stops: string[] = [],
    owners: string[] = [];
  const points = axis.via ? [axis.via, axis.objective] : [axis.objective];
  const through = [a.at];
  for (const dest of points) {
    const path = corridorPath(g, through.at(-1)!, dest, (from, p) => {
      const secure = friendly(g, g.player, p.owner);
      if (!secure && !atWar(g, g.player, p.owner)) return Infinity;
      if (through.includes(p.name) || (dest === axis.via && p.name === axis.objective))
        return Infinity;
      const battleDelay = Math.min(720, ((pressure.get(p.name) ?? 0) * 480) / a.troops);
      return travelHours(g, a, p, axis.mode, from) + (secure ? 0 : 168 + battleDelay);
    });
    if (!path.length)
      return (
        a.name +
        ' cannot reach ' +
        dest +
        '. Choose a different waypoint or objective with land access.'
      );
    for (const key of path) {
      through.push(key);
      const p = g.land[key];
      if (key === dest || !friendly(g, g.player, p.owner)) {
        stops.push(key);
        owners.push(friendly(g, g.player, p.owner) ? '' : p.owner);
      }
    }
  }
  return { ...axis, origin: a.at, name: a.name, stops, owners, path: [a.at] };
}

interface Group {
  directive: Directive;
  plan: Timetable;
}
function stage(g: Game, op: GrandOperation): Group[] | string {
  const groups = new Map<string, Directive>();
  for (const axis of op.axes) {
    const a = find(g, axis.id);
    if (!a) return axis.name + ' is missing.';
    if (a.order || a.fighting || a.assembling)
      return a.name + ' is committed elsewhere or refitting.';
    const target = axis.stops[op.phase];
    if (!target && a.at !== axis.objective)
      return a.name + ' must return to ' + axis.objective + '.';
    if (!target || a.at === target) continue;
    const owner = g.land[target].owner;
    if (
      !friendly(g, g.player, owner) &&
      (owner !== axis.owners[op.phase] || !atWar(g, g.player, owner))
    )
      return 'Authority to enter ' + target + ' has changed.';
    if (!groups.has(target)) groups.set(target, { target, columns: [], preparation: 0 });
    groups.get(target)!.columns.push({ id: a.id, mode: axis.mode, release: 'Timed' });
  }
  let contact = 0;
  for (const directive of groups.values()) {
    const plan = timetable(g, directive);
    if (typeof plan === 'string') return plan;
    contact = Math.max(contact, plan.arrival);
  }
  const result: Group[] = [];
  for (const directive of groups.values()) {
    const plan = timetable(g, directive, contact);
    if (typeof plan === 'string') return plan;
    result.push({ directive, plan });
  }
  return result;
}

export function forecastOperation(g: Game, d: GrandDraft) {
  if (!d.axes.length) return 'Assign a field command.';
  if (![d.startDays, d.restDays].every((n) => Number.isInteger(n) && n >= 0 && n <= 90))
    return 'Choose between zero and ninety days.';
  if (new Set(d.axes.map((a) => a.id)).size !== d.axes.length)
    return 'Each command can lead only one axis.';
  const axes: GrandOperation['axes'] = [];
  let troops = 0;
  for (const axis of d.axes) {
    const a = find(g, axis.id);
    if (!a || a.order || unavailable(a) || assignedOperation(g, axis.id))
      return 'Select idle, supplied commands outside other operations.';
    const outlineResult = outline(g, axis, a);
    if (typeof outlineResult === 'string') return outlineResult;
    axes.push(outlineResult);
    troops += a.troops;
  }
  const op: GrandOperation = {
    id: 'op-' + g.hour + '-' + axes.map((a) => a.id).join(','),
    name: d.name.trim().slice(0, 48) || 'Advance on ' + axes[0].objective,
    axes,
    started: g.hour,
    phase: 0,
    ready: g.hour + 24 * d.startDays,
    restDays: d.restDays,
    state: 'Assembling',
    manualRelease: d.manualRelease,
    note: '',
  };
  // The paper campaign assumes successful captures and uses no future enemy positions.
  const future: Game = { ...g, land: { ...g.land }, armies: g.armies.map((a) => ({ ...a })) };
  const phases: PhaseForecast[] = [];
  const warnings = new Set<string>();
  let fuel = 0,
    ready = op.ready;
  for (let i = 0; i < phaseCount(op); i++) {
    future.hour = ready;
    for (const a of future.armies.filter((a) => axes.some((axis) => axis.id === a.id))) {
      a.fatigue = Math.max(0, a.fatigue - 12 * (i ? op.restDays : d.startDays));
      a.supply = trace(future, a).supply;
    }
    const groups = stage(future, { ...op, phase: i });
    if (typeof groups === 'string') return 'Phase ' + (i + 1) + ' · ' + groups;
    const phase: PhaseForecast = {
      risks: [],
      ready,
      contact: groups[0]?.plan.arrival ?? ready,
      objectives: [],
      fuel: 0,
      distance: 0,
      supply: 100,
    };
    for (const { directive, plan } of groups) {
      const p = future.land[directive.target];
      phase.objectives.push(p.name);
      if (!friendly(future, g.player, p.owner)) {
        future.land[p.name] = { ...p, owner: g.player, damage: 65 };
        if (g.difficulty === 'Medium' && !g.countries[p.owner].firstStrike && p.core !== g.player)
          warnings.add('Attacking ' + g.countries[p.owner].name + ' allows it to counterattack.');
      }
      phase.fuel += plan.fuel;
      for (const col of plan.columns) {
        const a = col.army;
        axes.find((axis) => axis.id === a.id)!.path.push(...col.route.path);
        a.at = p.name;
        a.fatigue = col.route.fatigue;
        a.morale = col.route.morale;
        phase.distance += col.route.distance;
        if (a.fatigue > 75) warnings.add('Exhaustion likely. Allow more days to regroup.');
      }
    }
    future.hour = phase.contact;
    phase.risks = supplyRisks(
      future,
      axes.map((a) => find(future, a.id)!),
    );
    for (const axis of axes)
      phase.supply = Math.min(phase.supply, trace(future, find(future, axis.id)!).supply);
    if (phase.supply < 40)
      warnings.add('Supply may be critical. Secure a route or establish a depot.');
    phases.push(phase);
    fuel += phase.fuel;
    ready = phase.contact + d.restDays * 24;
  }
  if (fuel > g.countries[g.player].stock.oil)
    warnings.add('Estimated fuel exceeds current stocks.');
  return { op, phases, troops, fuel, warnings: [...warnings] };
}

function stopOrders(g: Game, op: GrandOperation) {
  for (const a of armyOf(g, g.player)) {
    if (a.order?.schedule?.operation === op.id && !a.fighting) a.order = undefined;
  }
}
function review(g: Game, op: GrandOperation, note: string) {
  stopOrders(g, op);
  op.state = 'Review';
  op.note = note;
  report(g, op.name + ' paused. ' + note, true);
}
function launch(g: Game, op: GrandOperation) {
  const groups = stage(g, op);
  if (typeof groups === 'string') return groups;
  for (const { directive, plan } of groups) commitOrders(g, directive, plan, op.id);
  op.state = 'Advancing';
  op.note = '';
  report(g, op.name + ' · Phase ' + (op.phase + 1) + ' under way.');
  return '';
}
export function issueOperation(g: Game, d: GrandDraft) {
  const preview = forecastOperation(g, d);
  if (typeof preview === 'string') return preview;
  const { op } = preview;
  if (op.ready <= g.hour) {
    const error = launch(g, op);
    if (error) return error;
  } else report(g, op.name + ' · Assembling for ' + d.startDays + ' days.');
  const operations = (g.ops.operations ??= []);
  operations.unshift(op);
  return '';
}

export function resumeOperation(g: Game, op: GrandOperation) {
  if (op.state !== 'Review' && op.state !== 'Awaiting orders') return;
  const error = launch(g, op);
  if (error) review(g, op, error);
}

export function cancelOperation(g: Game, op: GrandOperation) {
  stopOrders(g, op);
  g.ops.operations = g.ops.operations?.filter((o) => o !== op);
  report(g, op.name + ' removed. Engaged commands keep fighting.');
}

export function advanceOperations(g: Game) {
  for (const op of g.ops.operations ?? []) {
    if (op.state === 'Complete' || op.state === 'Review' || op.state === 'Awaiting orders')
      continue;
    let pending = false,
      problem = '';
    for (const axis of op.axes) {
      const a = find(g, axis.id);
      if (!a) {
        problem = axis.name + ' is missing.';
        break;
      }
      const prior = axis.stops[Math.min(op.phase, axis.stops.length) - 1] ?? axis.origin;
      const goal = axis.stops[op.phase] ?? prior;
      if (a.order) {
        if (op.state !== 'Advancing' || a.order.schedule?.operation !== op.id) {
          problem = a.name + ' received other orders.';
          break;
        }
        pending = true;
      } else if (a.at !== (op.state === 'Advancing' ? goal : prior)) {
        problem = a.name + ' is out of position at ' + a.at + '.';
        break;
      }
      if (a.fighting) pending = true;
      if (!a.supply) {
        problem = a.name + ' has been cut off.';
        break;
      }
    }
    if (problem) {
      review(g, op, problem);
      continue;
    }
    if (pending) continue;
    if (op.state === 'Advancing') {
      op.phase++;
      if (op.phase >= phaseCount(op)) {
        op.state = 'Complete';
        op.note =
          'All objectives reached after ' + Math.ceil((g.hour - op.started) / 24) + ' days.';
        report(g, op.name + ' complete. ' + op.note, true);
        continue;
      }
      op.state = 'Regrouping';
      op.ready = g.hour + op.restDays * 24;
      report(
        g,
        op.name + ' · Phase ' + op.phase + ' secured. Regrouping for ' + op.restDays + ' days.',
      );
    }
    if (g.hour < op.ready) continue;
    if (op.manualRelease && op.phase > 0) {
      op.state = 'Awaiting orders';
      op.note = 'Regrouping complete. Release the next phase when ready.';
      report(g, op.name + ' · ' + op.note, true);
      continue;
    }
    const error = launch(g, op);
    if (error) review(g, op, error);
  }
}
