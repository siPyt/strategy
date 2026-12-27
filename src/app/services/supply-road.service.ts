import {
  Army,
  Country,
  Game,
  SupplyRoad,
  armyOf,
  atWar,
  friendly,
  report,
} from '../models/game.types';
import { supplyBase } from './campaign-rules';
import { armored, provisioned } from './command.service';
import { road } from './geography.service';
import { assign, checkRoute, openPort, trace } from './logistics.service';

// One load feeds a thousand infantry for one day. The motor pool shuttles
// between a functioning railhead or port and one forward supply dump.
export const cargo = 600;
export const capacity = 3 * cargo;
export const demand = (a: Army) => Math.ceil((a.troops * (armored(a) ? 1.5 : 1)) / 1000);

const affordable = (c: Country, fuel: number) =>
  c.stock.oil >= fuel && c.stock.grain >= 6 && c.stock.steel >= 2;

export function roadPlan(g: Game, c: Country, at: string) {
  const p = g.land[at];
  if (!p || p.owner !== c.id || p.damage >= 80 || p.raidUntil > g.hour)
    return 'Select an open sector under your control.';
  const { chain } = trace(g, { nation: c.id, at, trait: '', truckUntil: 0 });
  const home = supplyBase(g, c);
  const isSource = (key: string) => {
    const q = g.land[key];
    return (
      q.owner === c.id &&
      q.raidUntil <= g.hour &&
      q.damage < 80 &&
      (key === home ||
        (((q.sites.depot && q.damage <= 20) || openPort(q, g)) &&
          trace(g, { nation: c.id, at: key, trait: '', truckUntil: 0 }).supply >= 40))
    );
  };
  const path = [at];
  for (const key of chain.slice(1)) {
    const prev = g.land[path.at(-1)!];
    if (!prev.links.includes(key)) break;
    path.push(key);
    if (isSource(key)) break;
  }
  if (path.length < 2 || !isSource(path.at(-1)!))
    return 'Needs a road to a connected depot, port or capital. Supply the port by sea first.';
  path.reverse();
  let distance = 0,
    hours = 6;
  for (let i = 1; i < path.length; i++) {
    const to = g.land[path[i]],
      leg = road(g.land[path[i - 1]], to).distance;
    if (to.damage >= 80 || to.raidUntil > g.hour) return 'Road closed at ' + to.name + '.';
    distance += leg;
    hours +=
      (leg / 18) * (1 + to.damage / 100 + (['Blizzard', 'Mud'].includes(to.weather) ? 0.5 : 0));
  }
  const fuel = 4 + Math.ceil(distance / 80);
  const error = c.express
    ? 'Stand down the existing route first.'
    : c.id === g.player && !g.ops.stores.trucks
      ? 'Produce a motor pool first.'
      : !affordable(c, fuel) || (c.id !== g.player && c.stock.steel < 26)
        ? 'Insufficient fuel, grain or steel.'
        : '';
  return { path, hours: Math.ceil(hours), fuel, error, distance: Math.round(distance) };
}

function load(g: Game, c: Country, r: SupplyRoad) {
  c.stock.oil -= r.fuel;
  c.stock.grain -= 6;
  c.stock.steel -= 2;
  r.arrival = g.hour + r.hours;
}

export function openRoad(g: Game, at: string, c = g.countries[g.player]) {
  const quote = roadPlan(g, c, at);
  if (typeof quote === 'string') return quote;
  if (quote.error) return quote.error;
  const { path, hours, fuel } = quote;
  if (c.id === g.player) g.ops.stores.trucks--;
  else c.stock.steel -= 24; // The AI buys the same share of a two-pool production batch.
  c.express = { path, hours, fuel, stock: 0, delivered: 0 };
  load(g, c, c.express);
  if (c.id === g.player)
    report(g, 'Express road to ' + at + ' opened. First shipment in ' + hours + 'h.');
  return '';
}

export function closeRoad(g: Game) {
  const c = g.countries[g.player];
  if (!c.express) return;
  c.express = undefined;
  report(g, 'Express road closed. The remaining loads and motor pool have been dispersed.');
}

export function localForces(g: Game, c: Country, r: Pick<SupplyRoad, 'path' | 'priority'>) {
  const to = g.land[r.path.at(-1)!];
  return armyOf(g, c.id)
    .filter(
      (a) => a.at === to.name || (to.links.includes(a.at) && friendly(g, c.id, g.land[a.at].owner)),
    )
    .sort(
      (a, b) =>
        Number(b.id === r.priority) - Number(a.id === r.priority) ||
        a.supply - b.supply ||
        b.troops - a.troops,
    );
}

export function roadOutlook(g: Game, c: Country, r: Pick<SupplyRoad, 'path' | 'hours'>) {
  const local = localForces(g, c, r);
  const load = local.reduce((n, a) => n + demand(a), 0);
  const daily = local.reduce((n, a) => n + (a.supply < 80 ? demand(a) : 0), 0);
  const throughput = Math.floor((24 * cargo) / r.hours);
  const exposed = r.path.filter(
    (k) =>
      g.land[k].owner === c.id &&
      g.land[k].links.some((n) => atWar(g, c.id, g.land[n].owner)) &&
      !g.armies.some((a) => a.nation === c.id && a.at === k && !a.order),
  );
  return { load, daily, throughput, exposed };
}

function obstruction(g: Game, c: Country, r: SupplyRoad) {
  const closed = r.path.find(
    (k) =>
      !friendly(g, c.id, g.land[k].owner) || g.land[k].damage >= 80 || g.land[k].raidUntil > g.hour,
  );
  if (closed) return 'Road closed at ' + closed;
  const from = g.land[r.path[0]];
  if (
    from.name !== supplyBase(g, c) &&
    ((!(from.sites.depot && from.damage <= 20) && !openPort(from, g)) ||
      trace(g, { nation: c.id, at: from.name, trait: '', truckUntil: 0 }).supply < 40)
  )
    return 'Source disrupted at ' + from.name;
  return '';
}

/** Trucks need the entire corridor. Supplies already in the dump can sustain
 * a pocket while the road is cut, without changing the encirclement itself. */
export function serviceRoad(g: Game, c: Country) {
  const r = c.express;
  if (!r) return;
  const to = r.path.at(-1)!;
  if (g.land[to].owner !== c.id || c.defeated) {
    c.express = undefined;
    if (c.id === g.player || g.land[to].owner === g.player)
      report(g, c.name + ' lost its supply dump at ' + to + ' and ' + r.stock + ' loads.', true);
    return;
  }
  const fault = obstruction(g, c, r);
  if (fault && r.arrival !== undefined) r.arrival++; // convoy waits for passage
  if (!fault && r.arrival !== undefined && r.arrival <= g.hour) {
    r.stock += cargo;
    r.delivered += cargo;
    r.arrival = undefined;
    if (r.delivered === cargo && c.id === g.player)
      report(g, 'First supply column unloaded at ' + to + '.');
  }
  if (r.stock > 0)
    for (const a of localForces(g, c, r)) {
      if (provisioned(g, a) || a.supply >= 80 || demand(a) > r.stock) continue;
      r.stock -= demand(a);
      a.fieldUntil = g.hour + 24;
      if (!a.supply) a.rationHour = (a.rationHour ?? g.hour) + 24;
    }
  let blocked = fault;
  if (!fault && r.arrival === undefined && r.stock <= capacity - cargo) {
    if (affordable(c, r.fuel)) load(g, c, r);
    else blocked = 'Waiting for fuel, steel or grain';
  }
  if (c.id === g.player && (r.blocked ?? '') !== blocked)
    report(
      g,
      blocked ? to + ' · ' + blocked + '.' : 'Supply traffic to ' + to + ' resumed.',
      !!blocked,
    );
  r.blocked = blocked;
}

type Watch = NonNullable<Army['watch']>;
export function setReserve(g: Game, a: Army, watch: Watch) {
  if (
    !g.armies.includes(a) ||
    a.nation !== g.player ||
    a.fighting ||
    a.field ||
    a.order ||
    a.assembling ||
    a.front ||
    a.post ||
    a.supply < 40 ||
    a.morale < 35
  )
    return 'Choose a supplied, rested command free of field orders.';
  if (g.land[watch.sector]?.owner !== a.nation) return 'Choose a controlled sector.';
  const path = checkRoute(g, a, watch.sector, watch.mode);
  if (typeof path === 'string') return path;
  a.auto = false;
  a.watch = { ...watch };
  report(g, a.name + ' held in reserve for ' + watch.sector + '.');
  return '';
}

export function clearReserve(g: Game, a: Army) {
  if (!a.watch) return;
  a.watch = undefined;
  report(g, a.name + ' released from reserve duty.');
}

/** Use confirmed contact in a friendly sector. No peeking at enemy orders.
 * Explicit player orders always supersede standby. */
export function releaseReserves(g: Game) {
  for (const a of g.armies) {
    const w = a.watch;
    if (!w) continue;
    if (a.order || a.front || a.post || a.assembling || a.fighting) {
      clearReserve(g, a);
      continue;
    }
    const p = g.land[w.sector];
    const lost = p.owner !== a.nation;
    if (
      !lost &&
      !g.armies.some(
        (b) =>
          b.at === p.name &&
          b.fighting &&
          b.order?.progress !== 1 &&
          friendly(g, a.nation, b.nation),
      )
    )
      continue;
    a.watch = undefined;
    if (lost && (!w.counter || !atWar(g, a.nation, p.owner))) {
      report(
        g,
        p.name + ' fell. ' + a.name + ' held at ' + a.at + ' under defensive orders.',
        true,
      );
      continue;
    }
    const error =
      a.supply < 40 || a.morale < 35
        ? 'Insufficient supply or morale.'
        : assign(g, a, p.name, w.mode);
    if (error) {
      report(g, a.name + ' could not reach ' + p.name + '. ' + error, true);
      continue;
    }
    if (!w.counter) a.order!.relief = p.name;
    report(
      g,
      a.name + (lost ? ' counterattacking at ' : ' moving to reinforce ') + p.name + '.',
      true,
    );
  }
}
