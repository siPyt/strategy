import { Army, Game, Point, Province, armyOf, km } from '../../models/game.types';
import {
  centerline,
  corridorPath,
  directDistance,
  distanceText,
  insetTransit,
  miles,
  position,
  road,
  supplyDistance,
} from '../../services/geography.service';

export type View = 'Army span' | 'Across Europe' | 'Measure';
export interface Station extends Point {
  geo?: number[];
  name: string;
  units: Army[];
  troops: number;
}
export interface Measurement {
  from: string;
  to: string;
  line: Point[];
  cumulative: number[];
  direct: number;
  distance: number;
  crossings: number;
  sectors: number;
  march: number;
  motor: number;
}

export function measure(
  g: Game,
  start: Point & { name: string },
  end: Point & { name: string },
  roads: boolean,
): Measurement {
  const direct = directDistance(start, end);
  const path = roads ? corridorPath(g, start.name, end.name, (p, q) => road(p, q).distance) : [];
  const line: Point[] = [start];
  const cumulative = [0];
  let length = 0,
    crossings = 0;
  let prev = g.land[start.name];
  for (const name of path) {
    const next = g.land[name],
      leg = road(prev, next);
    const points = centerline(prev, next);
    const pieces = points.slice(1).map((p, i) => km(points[i], p));
    const sum = pieces.reduce((s, v) => s + v, 0);
    let travelled = 0;
    for (const piece of pieces) {
      travelled += piece;
      cumulative.push(length + (leg.distance * travelled) / Math.max(sum, 0.001));
    }
    length += leg.distance;
    if (leg.river) crossings++;
    line.push(...points.slice(1));
    prev = next;
  }
  if (!path.length) {
    line.push(end);
    cumulative.push(direct);
  }
  const distance = length || direct;
  return {
    from: start.name,
    to: end.name,
    line,
    cumulative,
    direct,
    distance,
    crossings,
    sectors: path.length,
    march: Math.ceil(distance / 22),
    motor: Math.ceil(distance / 68),
  };
}

export function deploymentSites(g: Game) {
  const sites = new Map<string, Station>();
  for (const a of armyOf(g, g.player)) {
    const moving = a.order && a.order.progress > 0;
    const point = position(g, a);
    const key = moving ? point.x.toFixed(2) + '@' + point.y.toFixed(2) : a.at;
    const site: Station = sites.get(key) ?? {
      x: point.x,
      y: point.y,
      name: moving ? a.name : a.at,
      geo: insetTransit(g, a),
      units: [],
      troops: 0,
    };
    site.troops += a.troops;
    site.units.push(a);
    sites.set(key, site);
  }
  return Array.from(sites.values());
}

export class Theater {
  readonly options: View[] = ['Army span', 'Across Europe', 'Measure'];
  readonly format = distanceText;
  readonly count = (n: number) => n.toLocaleString('en-US');
  readonly sites: Station[];
  readonly places: Province[];
  readonly troops: number;
  readonly commands: number;
  readonly supply: number;
  readonly span: Measurement;
  mode: View = 'Army span';
  result?: Measurement;
  start?: Province;
  day = 0;
  get foot() {
    return Math.min(this.day * 22, this.result?.distance ?? 0);
  }
  get truck() {
    return Math.min(this.day * 68, this.result?.distance ?? 0);
  }
  constructor(private g: Game) {
    this.sites = deploymentSites(g);
    const forces = armyOf(g, g.player);
    this.places = Object.values(g.land).sort((a, b) => a.name.localeCompare(b.name));
    this.troops = forces.reduce((s, a) => s + a.troops, 0);
    this.commands = forces.length;
    this.supply = Math.max(0, ...forces.map((a) => supplyDistance(g, a)));
    let first = this.sites[0] ?? g.land[g.countries[g.player].capital],
      last = first,
      span = 0;
    for (const [i, p] of this.sites.entries())
      for (const q of this.sites.slice(i + 1)) {
        const distance = directDistance(p, q);
        if (distance > span) {
          span = distance;
          first = p;
          last = q;
        }
      }
    this.span = measure(g, first, last, false);
    this.result = this.span;
  }
  view(mode: View) {
    this.day = mode === 'Across Europe' ? 30 : 0;
    this.mode = mode;
    this.start = undefined;
    this.result =
      mode === 'Army span'
        ? this.span
        : mode === 'Across Europe'
          ? measure(this.g, this.g.land.Lisbon, this.g.land.Baku, true)
          : undefined;
  }
  select(place: Province) {
    this.day = 0;
    this.mode = 'Measure';
    if (!this.start || this.result) {
      this.start = place;
      this.result = undefined;
    } else if (place !== this.start) {
      this.result = measure(this.g, this.start, place, true);
    }
  }
  change(name: string, origin: boolean) {
    const before = this.result;
    if (!name) return;
    if (origin) {
      this.view('Measure');
      this.select(this.g.land[name]);
      if (before?.to && before.to !== name && this.g.land[before.to])
        this.select(this.g.land[before.to]);
    } else {
      this.result = undefined;
      this.select(this.g.land[name]);
    }
  }
}

// Interpolate within the measured length of each road even where the
// projection stretches its drawn shape.
export function pointAt(r: Measurement, distance: number): Point {
  if (distance <= 0) return r.line[0];
  const i = r.cumulative.findIndex((d) => d >= distance);
  if (i < 1) return r.line.at(-1)!;
  const a = r.line[i - 1],
    b = r.line[i];
  const t = (distance - r.cumulative[i - 1]) / (r.cumulative[i] - r.cumulative[i - 1]);
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}

export function milestones(r: Measurement, step: number) {
  const result: (Point & { miles: number })[] = [];
  if (step > 0)
    for (let n = step; n < miles(r.distance); n += step)
      result.push({ ...pointAt(r, n * 1.609344), miles: n });
  return result;
}
