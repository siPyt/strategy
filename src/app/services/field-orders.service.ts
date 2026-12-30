import {
  Army,
  FieldOrder,
  Game,
  Province,
  atWar,
  clamp,
  friendly,
  inAssault,
  report,
} from '../models/game.types';
import { armored } from './command.service';
import { dailyFuel, trace, travelHours } from './logistics.service';
import { road } from './geography.service';
import { visible } from './recon.service';

export const standingOrder = (a: Army) => a.order?.after ?? a.field;
export const fieldSite = (a: Army) => a.order?.path.at(-1) ?? a.at;
export const repairRate = (a: Army) =>
  a.trait === 'Sappers' || a.armament === 'engineers' ? 10 : 5;
export const thresholds = [55, 40, 25] as const;
export function orderText(f: FieldOrder) {
  switch (f.kind) {
    case 'hold':
      return 'Dig in at ' + f.site;
    case 'repair':
      return 'Repair ' + f.site + ' · ' + f.worked + '/24h';
    case 'advance':
      return 'Advance from ' + f.site + ' to ' + f.to;
    case 'withdraw':
      return 'Fall back to ' + f.to + ' at ' + f.threshold + '% morale';
  }
}

export function freeForOrders(g: Game, a: Army) {
  if (a.nation !== g.player || !g.armies.includes(a)) return 'Command no longer available.';
  if (a.rout || a.assembling) return 'Wait for the command to reassemble.';
  if (a.watch || a.post || a.front || a.order?.deployment)
    return 'Release this command from its reserve or front duties first.';
  if (
    a.order?.schedule?.operation ||
    g.ops.operations?.some((op) => op.state !== 'Complete' && op.axes.some((x) => x.id === a.id))
  )
    return 'This column is following a grand plan. Review it in Plans.';
  if (a.order && ['Rail', 'Evacuate', 'Breakout'].includes(a.order.mode))
    return 'Finish this movement before adding field orders.';
  return '';
}

// A contingent order may cover one more sector only. Forecast damage and
// ownership privately, without inventing a friendly road beyond the objective.
export function projectedPosition(g: Game, a: Army) {
  const site = fieldSite(a),
    p = g.land[site];
  const future =
    p.owner === a.nation
      ? g
      : { ...g, land: { ...g.land, [site]: { ...p, owner: a.nation, damage: 65 } } };
  const unit = { ...a, at: site, order: undefined, field: undefined };
  Object.assign(unit, trace(future, unit));
  return { future, unit, p: future.land[site] };
}
// Motorized orders require at least five fuel in the national stockpile.
const departureFuel = (a: Army, hours: number) =>
  Math.max(5, Math.ceil((dailyFuel(a) * hours) / 24));

export function nextLeg(g: Game, a: Army, to: string) {
  const { future, unit, p } = projectedPosition(g, a);
  const target = g.land[to];
  if (!p.links.includes(to) || !atWar(g, a.nation, target.owner)) return;
  const hours = travelHours(future, unit, target, 'Motorized');
  const land = { ...future.land, [to]: { ...target, owner: a.nation, damage: 65 } };
  return {
    hours,
    fuel: departureFuel(a, hours),
    supply: unit.supply,
    beyond: trace({ ...future, land }, { ...unit, at: to }).supply,
    seen: g.armies
      .filter((b) => b.at === to && atWar(g, a.nation, b.nation) && visible(g, b))
      .reduce((n, b) => n + b.troops, 0),
  };
}

// A rear position must still have a route home if the enemy takes the front.
export function withdrawalRoute(g: Game, a: Army, to: string) {
  const origin = g.land[a.at],
    p = g.land[to];
  if (!p || !origin.links.includes(to) || !friendly(g, a.nation, p.owner)) return;
  const opponent = g.countries[a.nation].wars.find((id) => !friendly(g, a.nation, id));
  if (!opponent) return;
  const land = { ...g.land, [origin.name]: { ...origin, owner: opponent } };
  const supply = trace({ ...g, land }, { ...a, at: to, order: undefined }).supply;
  if (
    !supply ||
    g.armies.some(
      (b) =>
        atWar(g, a.nation, b.nation) &&
        (b.at === to || (b.order?.path[0] === to && inAssault(b.order))),
    )
  )
    return;
  const km = road(origin, p).distance;
  const orderly = a.trait === 'Ordered Withdrawal';
  const mobile = armored(a) && g.countries[a.nation].stock.oil > 0;
  const hours = Math.ceil(
    (4 + km / (mobile ? 22 : 12) + (origin.crossings[to] ? 4 : 0)) * (orderly ? 0.65 : 1),
  );
  return { to, hours, supply, wear: orderly ? 2 : 5 };
}

export function setFieldOrder(g: Game, a: Army, f: FieldOrder) {
  const reason = freeForOrders(g, a);
  if (reason) return reason;
  const p = g.land[fieldSite(a)];
  if (p.name !== f.site || (p.owner !== a.nation && !atWar(g, a.nation, p.owner)))
    return 'Choose a sector this army can control.';
  if (f.kind === 'advance') {
    if (!p.links.includes(f.to) || g.land[f.to].owner !== f.enemy || !atWar(g, a.nation, f.enemy))
      return 'Choose an adjacent hostile objective.';
    if (a.equipment < 25) return 'Restore equipment to 25% for motor transport.';
  }
  if (f.kind === 'withdraw' && (a.order || !withdrawalRoute(g, a, f.to)))
    return 'Choose a rear sector that will remain supplied.';
  if (f.kind === 'repair') {
    if (p.owner === a.nation && p.damage <= 20) return 'The railway is already open.';
    if (a.troops < 5000) return 'Repairs require 5,000 troops.';
    if (
      g.armies.some(
        (b) =>
          b !== a &&
          b.nation === a.nation &&
          standingOrder(b)?.kind === 'repair' &&
          fieldSite(b) === p.name,
      )
    )
      return 'Another command is assigned to these repairs.';
  }
  if (a.field?.kind === 'withdraw' && a.field.finish) return 'Cancel the withdrawal first.';
  if (f.kind === 'advance' && f.minimum !== 40 && f.minimum !== 80)
    return 'Choose a supply threshold.';
  if (f.kind === 'repair') f = { kind: 'repair', site: p.name, worked: 0 };
  if (f.kind === 'withdraw') {
    if (!thresholds.includes(f.threshold)) return 'Choose a withdrawal threshold.';
    f = { kind: 'withdraw', site: p.name, to: f.to, threshold: f.threshold };
  }
  if (a.order) a.order.after = f;
  else a.field = f;
  a.auto = false;
  a.intent = undefined;
  report(g, a.name + ' · ' + orderText(f) + '.');
  return '';
}
export function cancelFieldOrder(g: Game, a: Army) {
  if (a.order) a.order.after = undefined;
  a.field = undefined;
  report(g, a.name + ' · field orders canceled.');
}

export function readyGuard(b: Army) {
  return (
    !b.order &&
    !b.assembling &&
    !b.rout &&
    b.field?.kind !== 'advance' &&
    b.field?.kind !== 'withdraw' &&
    !b.watch &&
    b.troops >= 5000 &&
    b.morale >= 35 &&
    b.supply >= 40
  );
}

export function canCover(g: Game, a: Army) {
  return g.armies.some(
    (b) => b.id !== a.id && b.nation === a.nation && b.at === a.at && readyGuard(b),
  );
}

export function advanceDelay(g: Game, a: Army, f: Extract<FieldOrder, { kind: 'advance' }>) {
  if (a.fighting) return 'Engaged at the jump-off point';
  if (a.morale < 45 || a.fatigue >= 65 || a.assembling) return 'Recovering morale or fatigue';
  if (a.equipment < 25) return 'Equipment below 25%';
  if (a.supply < f.minimum) return 'Waiting for ' + f.minimum + '% supply';
  if (!f.unguarded && !canCover(g, a)) return 'Waiting for a garrison of 5,000 or more';
  const need = departureFuel(a, travelHours(g, a, g.land[f.to], 'Motorized'));
  if (g.countries[a.nation].stock.oil < need) return 'Waiting for ' + need + ' fuel';
  return '';
}

function notify(g: Game, a: Army, text: string, urgent = false) {
  if (a.nation === g.player) report(g, a.name + ' · ' + text, urgent);
}

/** Evaluate after all arrivals and supply changes, so garrisons arriving in
 * the same hour count regardless of roster order. */
export function executeFieldOrders(g: Game) {
  for (const a of g.armies) {
    const f = a.field;
    if (!f) continue;
    const p = g.land[a.at];
    if (
      a.at !== f.site ||
      a.order ||
      a.rout ||
      a.watch ||
      a.front ||
      a.post ||
      p.owner !== a.nation
    ) {
      a.field = undefined;
      continue;
    }
    if (f.kind === 'withdraw') {
      if (f.finish && !a.supply) {
        a.field = undefined;
        notify(g, a, 'withdrawal blocked by encirclement at ' + p.name + '.', true);
        continue;
      }
      if (!a.fighting && f.finish) f.finish = undefined;
      continue;
    }
    if (f.kind === 'hold') {
      a.dug = Math.max(a.dug, 1);
      a.stance = 'Cautious';
      a.field = undefined;
      notify(g, a, 'digging in at ' + p.name + '.');
      continue;
    }
    if (f.kind === 'repair') {
      if (p.damage <= 20) {
        a.field = undefined;
        notify(g, a, 'rail access restored at ' + p.name + '.');
        continue;
      }
      const stock = g.countries[a.nation].stock;
      const wait =
        a.fighting || a.assembling
          ? 'Repairs suspended during fighting or refit'
          : a.supply < 40 || a.troops < 5000 || p.raidUntil > g.hour
            ? 'Need 40% supply, 5,000 troops and an open site'
            : stock.steel < 2
              ? 'Waiting for 2 steel'
              : '';
      if (wait && wait !== f.delay) notify(g, a, wait + '.');
      f.delay = wait;
      if (wait || ++f.worked < 24) continue;
      stock.steel -= 2;
      f.worked = 0;
      p.damage = clamp(p.damage - repairRate(a));
      if (p.damage <= 20) {
        a.field = undefined;
        notify(g, a, 'rail access restored at ' + p.name + '.');
      }
      continue;
    }
    if (g.land[f.to].owner !== f.enemy || !atWar(g, a.nation, f.enemy)) {
      a.field = undefined;
      notify(
        g,
        a,
        'advance canceled. Control of ' + f.to + ' or diplomatic authority changed.',
        true,
      );
      continue;
    }
    const delay = advanceDelay(g, a, f);
    if (delay) {
      if (f.delay !== delay) notify(g, a, delay + ' at ' + p.name + '.', true);
      f.delay = delay;
    } else {
      a.field = undefined;
      // Drive along the single authorized road shown in the preview.
      a.order = {
        mode: 'Motorized',
        path: [f.to],
        progress: 0,
        elapsed: 0,
        duration: travelHours(g, a, g.land[f.to], 'Motorized'),
        followThrough: f.enemy,
      };
      a.dug = 0;
      notify(g, a, 'pushing through ' + p.name + ' to ' + f.to + '.');
    }
  }
}

/** The rear guard takes ordinary combat losses through the last hour.
 * A rout, a cut road or losing contact can interrupt the maneuver. */
export function withdrawDefender(g: Game, a: Army, p: Province, odds: number) {
  if (a.order || a.assembling || !a.supply || a.at !== p.name) return;
  const own = a.nation === g.player;
  if (
    !own &&
    !a.field &&
    g.ops.council &&
    g.difficulty !== 'Easy' &&
    odds > 1.6 &&
    a.morale <= 45 &&
    g.countries[a.nation].capital !== p.name &&
    !p.sites.fort
  ) {
    const exit = p.links
      .map((k) => withdrawalRoute(g, a, k))
      .filter((r) => !!r)
      .sort((l, r) => r.supply - l.supply || l.hours - r.hours)[0];
    if (exit) a.field = { kind: 'withdraw', site: p.name, to: exit.to, threshold: 55 };
  }
  const f = a.field;
  if (f?.kind !== 'withdraw' || (!f.finish && a.morale > f.threshold)) return;
  if (f.finish && g.hour < f.finish) return;
  const route = withdrawalRoute(g, a, f.to);
  if (!route) {
    a.field = undefined;
    notify(g, a, 'withdrawal route to ' + f.to + ' cut. Holding at ' + p.name + '.', true);
    return;
  }
  if (!f.finish) {
    f.finish = g.hour + route.hours;
    notify(g, a, 'covering a withdrawal toward ' + f.to + ' for ' + route.hours + 'h.', true);
    return;
  }
  a.field = undefined;
  a.at = f.to;
  a.dug = 0;
  a.assembling = 1;
  a.fatigue = clamp(a.fatigue + 8);
  a.equipment = clamp(a.equipment - route.wear);
  a.fighting = false;
  Object.assign(a, trace(g, a));
  const message =
    a.name +
    ' withdrew from ' +
    p.name +
    ' in good order' +
    (own ? ' to ' + f.to + ' at ' + Math.floor(a.morale) + '% morale' : '') +
    '.';
  if (own) report(g, message, true);
  return message;
}
