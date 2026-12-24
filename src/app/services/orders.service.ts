import { Army, Game, Order, Release, atWar, friendly, report, armyOf } from '../models/game.types';
import { directions, frontage, deployment } from './battle.service';
import { estimate, Estimate } from './estimate.service';
import { retaliationWarning } from './campaign-rules';
import { dailyCondition, maritime, trace, travelHours } from './logistics.service';
import { observation, visible } from './recon.service';

export type ColumnMode = 'March' | 'Motorized' | 'Forced';
export interface Assignment {
  id: string;
  mode: ColumnMode;
  release: Release;
}
export interface Directive {
  target: string;
  preparation: number;
  columns: Assignment[];
}
export interface Column {
  army: Army;
  role: Release;
  route: Estimate;
  depart: number;
  approach: string;
}
export interface Timetable {
  columns: Column[];
  arrival: number;
  committed: number;
  behind: number;
  reserve: number;
  frontage: number;
  fronts: number;
  fuel: number;
  opposition?: number;
  ratio?: number;
  hostile: boolean;
  warnings: string[];
}
export function unavailable(a: Army) {
  if (a.assembling) return 'Refitting';
  if (a.fighting) return 'In combat';
  if (a.order?.schedule) return 'Assigned to an operation';
  if (a.order && (a.order.elapsed || maritime(a.order.mode) || a.order.mode === 'Rail'))
    return 'Already moving';
  if (!a.supply) return 'Isolated';
  return '';
}

// Rest has an effect on the departure condition. All writes are to a planning copy.
function rested(g: Game, a: Army, delay: number) {
  const unit: Army = { ...a, order: undefined };
  const country = g.countries[a.nation];
  const future: Game = {
    ...g,
    countries: { ...g.countries, [a.nation]: { ...country, stock: { ...country.stock } } },
    armies: g.armies.map((b) => (b === a ? unit : b)),
  };
  for (let h = 24 - (g.hour % 24); h <= delay; h += 24) {
    future.hour = g.hour + h;
    unit.supply = trace(future, unit).supply;
    dailyCondition(future, unit);
  }
  future.hour = g.hour + delay;
  return { future, unit };
}

export function timetable(g: Game, d: Directive): Timetable | string {
  const p = g.land[d.target];
  if (!p) return 'Choose an objective.';
  if (!d.columns.length) return 'Select at least one command.';
  if (!Number.isInteger(d.preparation) || d.preparation < 0 || d.preparation > 168)
    return 'Choose up to seven days of preparation.';
  const hostile = atWar(g, g.player, p.owner);
  if (!hostile && !friendly(g, g.player, p.owner)) return 'No access to this sector.';
  const ids = new Set(d.columns.map((c) => c.id));
  if (ids.size !== d.columns.length) return 'A command can only be assigned once.';
  // Standing orders of the selected commands are superseded in the forecast only.
  const paper: Game = {
    ...g,
    armies: g.armies.map((a) => (ids.has(a.id) ? { ...a, order: undefined } : a)),
  };
  const warnings = new Set<string>();
  const columns: Column[] = [];
  const forecast = (army: Army, mode: ColumnMode, delay: number) => {
    const base = paper.armies.find((a) => a.id === army.id)!;
    const { unit, future } = rested(paper, base, delay);
    return estimate(future, unit, d.target, mode);
  };
  for (const assignment of d.columns) {
    const a = g.armies.find((a) => a.id === assignment.id && a.nation === g.player);
    if (!a) return 'Command unavailable.';
    const reason = unavailable(a);
    if (reason) return a.name + ' · ' + reason;
    if (assignment.release === 'Secured' && !hostile)
      return 'After capture requires an enemy objective.';
    const route = forecast(a, assignment.mode, d.preparation);
    if (typeof route === 'string') return a.name + ' · ' + route;
    columns.push({
      army: a,
      role: assignment.release,
      route,
      depart: g.hour + d.preparation,
      approach: route.path.at(-2) ?? a.at,
    });
  }
  const leading = columns.filter((c) => c.role === 'Timed');
  if (
    hostile &&
    !leading.length &&
    !g.ops.battles.some((b) => b.place === p.name && b.result === 'Engaged')
  )
    return 'Assign a timed column to initiate contact.';
  const arrival = g.hour + d.preparation + Math.max(0, ...leading.map((c) => c.route.hours));
  for (const col of leading) {
    // Re-estimate departures as rest, training and expiring motor pools change speed.
    for (let pass = 0; pass < 3; pass++) {
      const depart = Math.max(g.hour + d.preparation, arrival - col.route.hours);
      if (depart === col.depart) break;
      const revised = forecast(col.army, col.route.mode as ColumnMode, depart - g.hour);
      if (typeof revised === 'string') return col.army.name + ' · ' + revised;
      col.depart = depart;
      col.route = revised;
      col.approach = revised.path.at(-2) ?? col.army.at;
    }
    if (col.depart + col.route.hours !== arrival)
      warnings.add('Readiness changes during preparation. Arrival times may diverge.');
  }
  const line = leading.map((c) => ({
    ...c.army,
    at: c.approach,
    dug: 0,
    fatigue: c.route.fatigue,
    order: {
      path: [p.name],
      mode: c.route.mode,
      duration: c.route.hours,
      progress: 1,
      elapsed: c.route.hours,
    },
  }));
  const fronts = hostile ? directions(line) : 1;
  const future = { ...g, hour: arrival };
  const group = deployment(future, line, p, hostile, fronts);
  const limit = frontage(p, fronts);
  const observed = !!observation(g, p);
  const defenders = g.armies.filter(
    (b) => b.at === p.name && atWar(g, g.player, b.nation) && visible(g, b),
  );
  const opposition = observed ? defenders.reduce((s, a) => s + a.troops, 0) : undefined;
  const defense = deployment(future, defenders, p, false, fronts).power;
  const fuel = columns.reduce((s, c) => s + c.route.fuel, 0);
  if (fuel > g.countries[g.player].stock.oil)
    warnings.add('Combined fuel demand exceeds current stocks.');
  if (leading.some((c) => leading.some((other) => other !== c && other.approach === c.approach)))
    warnings.add('Shared approach. Congestion may halve speed and delay contact.');
  if (leading.some((c) => c.route.fatigue > 75))
    warnings.add('Exhaustion is likely before contact.');
  if (columns.some((c) => c.route.supply < 40))
    warnings.add('Projected supply is critical at the objective.');
  if (columns.some((c) => c.army.order))
    warnings.add('These orders replace the selected standing marches.');
  if (hostile && !observed) warnings.add('Outside observation. Enemy strength is unknown.');
  const response = retaliationWarning(g, p);
  if (response) warnings.add(response);
  return {
    columns,
    arrival,
    committed: group.committed,
    behind: leading.reduce((s, c) => s + c.army.troops, 0) - group.committed,
    reserve: columns.filter((c) => c.role !== 'Timed').reduce((s, c) => s + c.army.troops, 0),
    frontage: limit,
    fronts,
    fuel,
    opposition,
    ratio: defense && group.power ? group.power / defense : undefined,
    hostile,
    warnings: [...warnings],
  };
}

// Validate the entire operation before replacing any field order.
export function issueDirective(g: Game, d: Directive): string {
  const plan = timetable(g, d);
  if (typeof plan === 'string') return plan;
  const target = g.land[d.target];
  const group = g.hour + '-' + d.columns.map((c) => c.id).join(',');
  for (const { army: a, route, depart, role } of plan.columns) {
    a.order = {
      mode: route.mode,
      path: [...route.path],
      duration: travelHours(g, a, g.land[route.path[0]], route.mode),
      elapsed: 0,
      progress: 0,
      schedule: {
        group,
        release: role,
        waiting: true,
        issued: g.hour,
        depart,
        arrival: plan.arrival,
        expires: plan.arrival + (plan.hostile ? 7 : 30) * 24,
        enemy: plan.hostile ? target.owner : undefined,
      },
    };
  }
  report(
    g,
    target.name +
      ' · ' +
      plan.columns.length +
      ' field orders issued. ' +
      plan.reserve.toLocaleString('en-US') +
      ' troops held in reserve.',
  );
  return '';
}

export function reserveStatus(o: Order, hour: number) {
  const s = o.schedule!;
  if (!s.waiting) return 'Under way';
  if (s.depart > hour) return 'Hold ' + (s.depart - hour) + 'h';
  if (s.release === 'Contact') return 'Awaiting contact';
  if (s.release === 'Secured') return 'Awaiting capture';
  return 'Ready to depart';
}

export function cancelDirective(g: Game, group: string) {
  let halted = 0;
  for (const a of armyOf(g, g.player))
    if (a.order?.schedule?.group === group && !a.fighting) {
      a.order = undefined;
      halted++;
    }
  report(g, halted + ' unengaged columns recalled. Engaged troops retain their orders.');
}

export function releaseOrders(g: Game) {
  for (const a of g.armies) {
    const o = a.order,
      s = o?.schedule;
    if (!o || !s) continue;
    const key = o.path.at(-1)!,
      p = g.land[key];
    const secured = friendly(g, a.nation, p.owner);
    const cancel = (reason: string) => {
      a.order = undefined;
      report(g, a.name + ' · ' + key + ' · ' + reason, true);
    };
    if (!secured && (s.enemy !== p.owner || !atWar(g, a.nation, p.owner))) {
      cancel('Authority to proceed has changed. Holding position.');
      continue;
    }
    if (!s.waiting) continue;
    if (g.hour > s.expires) {
      cancel('Reserve order expired.');
      continue;
    }
    if (g.hour <= s.depart) continue;
    if (s.release === 'Contact') {
      const contact = g.ops.battles.some(
        (b) => b.place === key && b.result === 'Engaged' && b.last === g.hour - 1,
      );
      if (!contact) {
        if (s.enemy && secured) cancel('Objective secured without a call for reserves.');
        continue;
      }
    }
    if (s.release === 'Secured' && !secured) continue;
    if (a.fighting || a.assembling || !a.supply || a.morale < 15) {
      cancel('Unable to depart. Review readiness.');
      continue;
    }
    const blocked = o.path.slice(0, -1).find((k) => !friendly(g, a.nation, g.land[k].owner));
    if (blocked) {
      cancel('Route closed at ' + blocked + '.');
      continue;
    }
    s.waiting = false;
    s.depart = g.hour - 1;
    a.dug = 0;
    report(
      g,
      a.name +
        ' departs for ' +
        key +
        ' · ' +
        (s.release === 'Contact'
          ? 'combat reported'
          : s.release === 'Secured'
            ? 'objective secured'
            : 'scheduled departure') +
        '.',
    );
  }
}
