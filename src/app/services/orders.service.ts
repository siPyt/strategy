import {
  Army,
  Game,
  Order,
  Province,
  Release,
  AssemblyLimit,
  assemblyLimits,
  atWar,
  friendly,
  report,
  armyOf,
} from '../models/game.types';
import { fieldSupply } from './command.service';
import { directions, frontage, deployment } from './battle.service';
import { estimate, Estimate } from './estimate.service';
import { retaliationWarning } from './campaign-rules';
import { checkRoute, dailyCondition, maritime, trace, travelHours } from './logistics.service';
import { observation, visible } from './recon.service';
import { analyzeRing, observedEnemies } from './encirclement.service';
import {
  commitGuard,
  MarchColumn,
  MarchPlan,
  prepareColumn,
  roadMarch,
} from './rear-guard.service';
import { findFlankers } from './combat-advisor.service';

export type ColumnMode = 'March' | 'Motorized' | 'Forced';
export interface Assignment {
  id: string;
  mode: ColumnMode;
  release: Release;
  guard?: string;
}
export interface Directive {
  target: string;
  preparation: number;
  columns: Assignment[];
  waitForAll?: AssemblyLimit;
  barrage?: string;
}
export interface Column extends MarchColumn {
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
  combined: number;
  hostile: boolean;
  warnings: string[];
}
export function unavailable(a: Army) {
  if (a.assembling) return 'Refitting';
  if (a.fighting) return 'In combat';
  if (a.order?.schedule) return 'Assigned to an operation';
  if (a.watch) return 'On reserve duty';
  if (a.front || a.post || a.order?.deployment) return 'Assigned to a front';
  if (a.field) return 'Cancel field orders first';
  if (a.order && (a.order.elapsed || maritime(a.order.mode) || a.order.mode === 'Rail'))
    return 'Already moving';
  if (!a.supply) return 'Isolated';
  return '';
}

// Keep the lead column's movement and guard when converting a preview to
// a coordinated assault. The timetable calculates a new route for each army.
export function flankDirective(
  g: Game,
  target: string,
  selected?: Army,
  preview?: MarchPlan,
): Directive {
  const ready = armyOf(g, g.player).filter((a) => !unavailable(a));
  const lead = selected && ready.includes(selected) ? selected : ready[0];
  const draft: Directive = { target, preparation: 0, columns: [] };
  if (!lead) return draft;
  const route = preview?.target === target && preview.army.id === lead.id ? preview : undefined;
  const mode = route && roadMarch(route.mode) ? route.mode : lead.armor ? 'Motorized' : 'March';
  const path = checkRoute(g, lead, target, mode);
  const approach = Array.isArray(path) ? (path.at(-2) ?? lead.at) : lead.at;
  draft.columns.push({ id: lead.id, mode, release: 'Timed', guard: route?.guard?.formation.code });
  for (const flanker of findFlankers(g, lead, target, approach)
    .filter((a) => ready.includes(a))
    .slice(0, 2)) {
    draft.columns.push({
      id: flanker.id,
      mode: flanker.armor ? 'Motorized' : 'March',
      release: 'Timed',
    });
  }
  return draft;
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

// Use the same thresholds in the staff forecast and on the hour of contact.
function assemblyDelay(g: Game, a: Army) {
  if (fieldSupply(g, a) < 40) return 'Waiting for 40% supply';
  if (a.morale < 45) return 'Waiting for 45% morale';
  if (a.fatigue >= 65) return 'Resting until fatigue falls below 65%';
  if (a.equipment < 25) return 'Waiting for 25% equipment';
  return '';
}

export function timetable(g: Game, d: Directive, rendezvous = 0): Timetable | string {
  const p = g.land[d.target];
  if (!p) return 'Choose an objective.';
  if (!d.columns.length) return 'Select at least one command.';
  if (!Number.isInteger(d.preparation) || d.preparation < 0 || d.preparation > 90 * 24)
    return 'Choose up to ninety days of preparation.';
  const hostile = atWar(g, g.player, p.owner);
  if (!hostile && !friendly(g, g.player, p.owner)) return 'No access to this sector.';
  const ids = new Set(d.columns.map((c) => c.id));
  if (ids.size !== d.columns.length) return 'A command can only be assigned once.';
  const staged = new Map<string, MarchColumn>();
  for (const assignment of d.columns) {
    const a = g.armies.find((a) => a.id === assignment.id && a.nation === g.player);
    if (!a) return 'Command unavailable.';
    const reason = unavailable(a);
    if (reason) return a.name + ' · ' + reason;
    const column = prepareColumn(g, a, assignment.mode, assignment.guard);
    if (typeof column === 'string') return a.name + ' · ' + column;
    staged.set(a.id, column);
  }
  // Standing orders of the selected commands are superseded in the forecast only.
  const paper: Game = {
    ...g,
    armies: g.armies.flatMap((a) => {
      const column = staged.get(a.id);
      if (column?.guard) return [column.army, column.guard];
      return [column ? { ...a, order: undefined } : a];
    }),
  };
  const warnings = new Set<string>();
  const columns: Column[] = [];
  const forecast = (army: Army, mode: ColumnMode, delay: number) => {
    const base = paper.armies.find((a) => a.id === army.id)!;
    const { unit, future } = rested(paper, base, delay);
    return estimate(future, unit, d.target, mode);
  };
  for (const assignment of d.columns) {
    const column = staged.get(assignment.id)!;
    const a = column.army;
    if (assignment.release === 'Secured' && !hostile)
      return 'After capture requires an enemy objective.';
    const route = forecast(a, assignment.mode, d.preparation);
    if (typeof route === 'string') return a.name + ' · ' + route;
    columns.push({
      ...column,
      role: assignment.release,
      route,
      depart: g.hour + d.preparation,
      approach: route.path.at(-2) ?? a.at,
    });
  }
  const leading = columns.filter((c) => c.role === 'Timed');
  if (
    d.waitForAll !== undefined &&
    (!assemblyLimits.includes(d.waitForAll) || !hostile || leading.length < 2)
  )
    return 'A joint assault needs at least two timed columns and an enemy objective.';
  if (d.barrage && (!hostile || !leading.some((c) => c.army.id === d.barrage)))
    return 'Assign artillery to a timed attacking column.';
  if (d.barrage && !g.ops.stores.shells)
    return 'Produce artillery shells before requesting a barrage.';
  if (
    hostile &&
    !leading.length &&
    !g.ops.battles.some((b) => b.place === p.name && b.result === 'Engaged')
  )
    return 'Assign a timed column to initiate contact.';
  const arrival = Math.max(
    rendezvous,
    g.hour + d.preparation + Math.max(0, ...leading.map((c) => c.route.hours)),
  );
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
    ...c.route.condition,
    at: c.approach,
    dug: 0,
    supportUntil:
      c.army.id === d.barrage && c.route.approachSupply
        ? Math.max(c.army.supportUntil, arrival + 72)
        : c.army.supportUntil,
    supply: c.route.approachSupply,
    order: {
      path: [p.name],
      mode: c.route.contactMode,
      duration: c.route.hours,
      progress: 1,
      elapsed: c.route.hours,
    },
  }));
  const fronts = hostile ? directions(line) : 1;
  const demand = leading.reduce((sum, c) => sum + c.route.fuelUsed, 0);
  const country = g.countries[g.player];
  const future = {
    ...g,
    hour: arrival,
    countries: {
      ...g.countries,
      [g.player]: {
        ...country,
        stock: { ...country.stock, oil: Math.max(0, country.stock.oil - demand) },
      },
    },
  };
  const limit = frontage(p, fronts);
  if (d.waitForAll) {
    for (const a of line) {
      const delay = assemblyDelay(future, a);
      if (delay) warnings.add(a.name + ' may hold up the whole assault. ' + delay + '.');
    }
  }
  const observed = !!observation(g, p);
  const defenders = g.armies.filter(
    (b) => b.at === p.name && atWar(g, g.player, b.nation) && visible(g, b),
  );
  const opposition = observed ? defenders.reduce((s, a) => s + a.troops, 0) : undefined;
  const group = deployment(future, line, p, hostile, fronts, defenders);
  const defense = deployment(future, defenders, p, false, fronts, line).power;
  if (group.combined > 1)
    warnings.add(
      'Combined arms · +' +
        Math.round(100 * (group.combined - 1)) +
        '% if these columns fight together.',
    );
  const fuel = columns.reduce((s, c) => s + c.route.fuel, 0);
  for (const c of leading) {
    if (c.route.onFootAfter !== undefined)
      warnings.add(
        c.army.name +
          ' · fuel runs out after ' +
          c.route.onFootAfter +
          'h. Arrival includes walking the rest of the route.',
      );
    if (c.route.approachSupply < 40)
      warnings.add(
        c.army.name + ' · only ' + c.route.approachSupply + '% supply at ' + c.approach + '.',
      );
    if (c.army.id === d.barrage && !c.route.approachSupply)
      warnings.add('The artillery column needs a supply line to receive shells.');
  }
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
    combined: group.combined,
    arrival,
    committed: group.committed,
    behind: line.reduce((s, a) => s + a.troops, 0) - group.committed,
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
  commitOrders(g, d, plan);
  return '';
}

export function commitOrders(g: Game, d: Directive, plan: Timetable, operation?: string) {
  const target = g.land[d.target];
  const group = g.hour + '-' + d.columns.map((c) => c.id).join(',');
  const required = plan.columns.filter((c) => c.role === 'Timed').length;
  for (const column of plan.columns) {
    const { army: a, route, depart, role } = column;
    a.watch = undefined;
    a.field = undefined;
    a.post = undefined;
    a.auto = false;
    a.order = {
      barrageOnContact: a.id === d.barrage || undefined,
      mode: route.mode,
      path: [...route.path],
      duration: travelHours(g, a, g.land[route.path[0]], route.mode),
      elapsed: 0,
      progress: 0,
      schedule: {
        assembly: d.waitForAll ? { required, limit: d.waitForAll } : undefined,
        group,
        operation,
        release: role,
        waiting: true,
        issued: g.hour,
        depart,
        arrival: plan.arrival,
        expires: plan.arrival + (plan.hostile ? 7 : 30) * 24,
        enemy: plan.hostile ? target.owner : undefined,
      },
    };
    commitGuard(g, column);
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
}

export interface Wing {
  target: string;
  id: string;
  mode: ColumnMode;
}

// Match as many objectives as possible, then minimize the last arrival.
// Reassign the fastest column when another objective needs it more.
export function matchWings(options: (Wing & { hours: number })[]): Wing[] {
  const targets = [...new Set(options.map((o) => o.target))];
  const choices = targets.map((target) =>
    options.filter((o) => o.target === target).sort((a, b) => a.hours - b.hours),
  );
  function match(limit: number) {
    const assigned = new Map<string, number>();
    const wings = new Map<number, Wing>();
    function give(index: number, seen: Set<string>): boolean {
      for (const choice of choices[index]) {
        if (choice.hours > limit) break;
        if (seen.has(choice.id)) continue;
        seen.add(choice.id);
        const prev = assigned.get(choice.id);
        if (prev === undefined || give(prev, seen)) {
          assigned.set(choice.id, index);
          wings.set(index, choice);
          return true;
        }
      }
      return false;
    }
    for (let i = 0; i < targets.length; i++) give(i, new Set());
    return [...wings.values()];
  }
  const hours = [...new Set(options.map((o) => o.hours))].sort((a, b) => a - b);
  let best = match(Infinity),
    lo = 0,
    hi = hours.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const result = match(hours[mid]);
    if (result.length === best.length) {
      best = result;
      hi = mid;
    } else lo = mid + 1;
  }
  return best;
}

// Use normal operations so each objective retains its own recall, contact
// and route checks. No wing receives orders until every wing is validated.
export function pincer(g: Game, enemyId: string, wings: Wing[], issue = false) {
  const enemy = observedEnemies(g).find((a) => a.id === enemyId);
  if (!enemy) return 'Contact lost. Reconnoitre the sector again.';
  const ring = analyzeRing(g, enemy);
  if (!wings.length) return 'Choose an available command for at least one sector.';
  if (new Set(wings.map((w) => w.id)).size !== wings.length)
    return 'Each wing needs a different command.';
  if (new Set(wings.map((w) => w.target)).size !== wings.length)
    return 'Assign one wing per objective.';
  const directives: Directive[] = [];
  let arrival = 0;
  for (const w of wings) {
    if (!ring.objectives.includes(w.target))
      return 'The supply routes have changed. Review the encirclement.';
    const unit = armyOf(g, g.player).find((a) => a.id === w.id);
    if (!unit || unit.order || unit.morale < 15) return 'A command is no longer available.';
    const d: Directive = {
      target: w.target,
      preparation: 0,
      columns: [{ id: w.id, mode: w.mode, release: 'Timed' }],
    };
    const plan = timetable(g, d);
    if (typeof plan === 'string') return plan;
    arrival = Math.max(arrival, plan.arrival);
    directives.push(d);
  }
  const plans: Timetable[] = [];
  const warnings = new Set<string>();
  let fuel = 0;
  for (const d of directives) {
    const plan = timetable(g, d, arrival);
    if (typeof plan === 'string') return plan;
    plans.push(plan);
    fuel += plan.fuel;
    for (const message of plan.warnings) warnings.add(message);
  }
  if (fuel > g.countries[g.player].stock.oil)
    warnings.add('Insufficient fuel for the full operation. Some columns may finish on foot.');
  if (wings.length < ring.objectives.length)
    warnings.add('Partial operation. Supply can continue through unassigned sectors.');
  if (issue) {
    directives.forEach((d, i) => commitOrders(g, d, plans[i]));
    const rings = (g.ops.rings ??= []);
    const index = rings.findIndex(
      (r) => r.armyId === enemy.id && r.target === enemy.at && !r.prisoners,
    );
    const previous = index >= 0 ? rings.splice(index, 1)[0] : undefined;
    rings.unshift({
      armyId: enemy.id,
      name: enemy.name,
      enemy: enemy.nation,
      target: enemy.at,
      started: previous?.started ?? g.hour,
      objectives: [...new Set([...(previous?.objectives ?? []), ...ring.objectives])],
      reopenedAt: previous?.reopenedAt,
    });
    rings.length = Math.min(12, rings.length);
    report(
      g,
      'Encirclement at ' +
        enemy.at +
        ' · ' +
        wings.length +
        ' timed orders issued. Review each objective in Plans.',
    );
  }
  return { arrival, plans, fuel, warnings: [...warnings] };
}

export function reserveStatus(o: Order, hour: number) {
  const s = o.schedule!;
  if (s.assembly && o.progress === 1) return s.assembly.delay || 'At the assembly point';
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

function endAssembly(units: Army[]) {
  for (const a of units) {
    const o = a.order!,
      s = o.schedule!;
    if (o.progress === 1) s.waiting = false;
    s.assembly = undefined;
  }
}

export function allowSeparateAttacks(g: Game, group: string) {
  const units = armyOf(g, g.player).filter(
    (a) => a.order?.schedule?.group === group && a.order.schedule.assembly,
  );
  if (!units.length) return;
  endAssembly(units);
  report(g, units[0].order!.path.at(-1) + ' · each column may now attack on arrival.');
}

// All movement for the hour is known. Test the last friendly approaches
// together before committing any leading column to the enemy sector.
export function assembleColumns(g: Game, incoming: Map<Province, Army[]>) {
  const groups = new Map<string, Army[]>();
  for (const a of g.armies) {
    const s = a.order?.schedule;
    if (!s?.assembly) continue;
    if (!groups.has(s.group)) groups.set(s.group, []);
    groups.get(s.group)!.push(a);
  }
  for (const units of groups.values()) {
    const lead = units.filter((a) => a.order!.schedule!.release === 'Timed');
    const first = units[0].order!,
      rally = first.schedule!.assembly!;
    const target = g.land[first.path.at(-1)!];
    if (friendly(g, g.player, target.owner)) {
      endAssembly(units);
      continue;
    }
    const cancel = (reason: string) => {
      for (const a of units) a.order = undefined;
      report(
        g,
        target.name +
          ' · joint assault called off. ' +
          reason +
          ' Review the columns in the army list.',
        true,
      );
    };
    if (lead.length !== rally.required) {
      cancel('A timed column is no longer available.');
      continue;
    }
    const arrived = lead.filter((a) => incoming.get(target)?.includes(a));
    if (!arrived.length && rally.until === undefined) continue;
    const until = rally.until ?? g.hour + rally.limit;
    const reasons = new Map<Army, string>();
    for (const a of arrived) {
      const threats = incoming.get(g.land[a.at])?.filter((b) => atWar(g, a.nation, b.nation));
      const defended =
        !!threats?.length &&
        !g.armies.some(
          (b) => b.at === a.at && !b.order && threats.some((t) => atWar(g, t.nation, b.nation)),
        );
      const issue = defended ? 'Approach under attack' : assemblyDelay(g, a);
      if (issue) reasons.set(a, issue);
    }
    if (arrived.length === lead.length && !reasons.size) {
      endAssembly(units);
      report(g, target.name + ' · all ' + lead.length + ' columns ready. Joint assault begins.');
      continue;
    }
    const summary = arrived.length - reasons.size + ' of ' + lead.length + ' columns ready';
    if (g.hour >= until) {
      cancel('Assembly time expired with ' + summary + '.');
      continue;
    }
    if (rally.until === undefined)
      report(
        g,
        target.name +
          ' · ' +
          summary +
          '. Holding for up to ' +
          rally.limit +
          'h. Open Plans to release them early.',
        true,
      );
    for (const a of units) {
      const schedule = a.order!.schedule!;
      schedule.assembly!.until = until;
      if (!arrived.includes(a)) continue;
      schedule.waiting = true;
      schedule.assembly!.delay = reasons.get(a) ?? 'Waiting for other columns';
    }
  }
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
    if (s.assembly && (o.progress === 1 || s.release !== 'Timed')) continue;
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
