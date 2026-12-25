import { Atlas, Geography, Province, Army, Game, Point, km } from '../models/game.types';

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const miles = (distance: number) => distance / 1.609344;
export const distanceText = (distance: number) =>
  integer.format(miles(distance)) + ' mi · ' + integer.format(distance) + ' km';

// Invert the conic projection used in tools/theater.py. America's ports are
// in a separate inset, so use their approximate geographic anchors instead.
const inset: Record<string, [number, number]> = {
  Washington: [38.91, -77.04],
  'New-York': [40.71, -74.01],
  Boston: [42.36, -71.06],
};
const rad = Math.PI / 180;
function coordinates(p: Point & { name?: string; geo?: number[] }) {
  if (p.geo) return p.geo;
  const port = p.name && inset[p.name];
  if (port) return [port[0] * rad, port[1] * rad];
  return [
    (97 - Math.hypot(p.x, p.y + 5106) / 111) * rad,
    13 * rad + Math.atan2(p.x, p.y + 5106) / 0.78,
  ];
}

export function insetTransit(g: Game, a: Army) {
  if (!a.order?.progress) return;
  const from = g.land[a.at],
    to = g.land[a.order.path[0]];
  if (from.core !== 'US' && to.core !== 'US') return;
  const start = coordinates(from),
    end = coordinates(to);
  const fraction = Math.min(a.fighting ? 0.9 : 1, a.order.progress);
  return start.map((v, i) => v + (end[i] - v) * fraction);
}

export function directDistance(a: Point, b: Point) {
  const [lat1, lon1] = coordinates(a),
    [lat2, lon2] = coordinates(b);
  const h =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function supplyDistance(g: Game, a: Army) {
  return a.chain.slice(1).reduce((d, name, i) => {
    const p = g.land[a.chain[i]],
      q = g.land[name];
    return d + (p.links.includes(name) ? road(p, q).distance : directDistance(p, q));
  }, 0);
}

// Both logistics and the ruler search the same network. Only logistics
// prices movement under current conditions and enforces military access.
export function corridorPath(
  g: Game,
  start: string,
  end: string,
  costOf: (from: Province, to: Province) => number,
) {
  if (!g.land[start] || !g.land[end] || start === end) return [];
  const queue = [start],
    costs = new Map([[start, 0]]),
    visited = new Set<string>(),
    parent = new Map<string, string>([[start, '']]);
  while (queue.length) {
    queue.sort((a, b) => costs.get(b)! - costs.get(a)!);
    const key = queue.pop()!;
    visited.add(key);
    if (key === end) {
      const result: string[] = [];
      for (let cursor = end; cursor !== start; cursor = parent.get(cursor)!) result.unshift(cursor);
      return result;
    }
    for (const next of g.land[key].links) {
      if (visited.has(next)) continue;
      const cost = costs.get(key)! + costOf(g.land[key], g.land[next]);
      if (cost >= (costs.get(next) ?? Infinity)) continue;
      if (!parent.has(next)) queue.push(next);
      parent.set(next, key);
      costs.set(next, cost);
    }
  }
  return [];
}

// The static map stores a single terrain profile per undirected road.
export function attachGeography(atlas: Atlas, detail: Geography) {
  atlas.detail = detail;
  for (const [name, p] of Object.entries(atlas.provinces)) {
    p.elevation = detail.heights[name];
    p.roads = {};
  }
  for (const [edge, profile] of Object.entries(detail.edges)) {
    const [start, end] = edge.split('|'),
      [length, summit, up, down, points, elevations] = profile;
    const reversed: number[] = [];
    for (let i = points.length - 2; i >= 0; i -= 2) reversed.push(points[i], points[i + 1]);
    atlas.provinces[start].roads![end] = profile;
    atlas.provinces[end].roads![start] = [
      length,
      summit,
      down,
      up,
      reversed,
      elevations?.slice().reverse(),
    ];
  }
}

export function road(start: Province, end: Province) {
  const data = start.roads?.[end.name];
  return {
    distance:
      start.core === 'US' && end.core === 'US'
        ? Math.round(directDistance(start, end))
        : (data?.[0] ?? Math.round(km(start, end))),
    summit: data?.[1] ?? 0,
    climb: data?.[2] ?? 0,
    river: start.crossings[end.name] ?? '',
    points: data?.[4] ?? [],
    elevations: data?.[5] ?? [],
  };
}

export function centerline(start: Province, end: Province): Point[] {
  const points = road(start, end).points;
  const path: Point[] = [{ x: start.x, y: start.y }];
  for (let i = 0; i < points.length; i += 2) path.push({ x: points[i], y: points[i + 1] });
  path.push({ x: end.x, y: end.y });
  return path;
}

// Cut the traveled section from the road so the moving counter and the route stay aligned.
export function remainingLeg(g: Game, a: Army): Point[] {
  const p = g.land[a.at],
    o = a.order;
  if (!o) return [p];
  const dest = g.land[o.path[0]];
  return remainingLine(centerline(p, dest), Math.min(a.fighting ? 0.9 : 1, o.progress));
}

export function remainingLine(line: Point[], progress: number): Point[] {
  const length = line.slice(1).reduce((s, p, i) => s + km(line[i], p), 0);
  let left = length * progress;
  for (let i = 1; i < line.length; i++) {
    const from = line[i - 1],
      to = line[i],
      d = km(from, to);
    if (left <= d && d > 0)
      return [
        { x: from.x + ((to.x - from.x) * left) / d, y: from.y + ((to.y - from.y) * left) / d },
        ...line.slice(i),
      ];
    left -= d;
  }
  return [line[line.length - 1]];
}

export function position(g: Game, a: Army) {
  return remainingLeg(g, a)[0];
}
