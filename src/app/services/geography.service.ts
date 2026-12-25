import { Atlas, Geography, Province, Army, Game, Point, km, span } from '../models/game.types';
import { geodesic, unwrapLine } from '../models/world';
import { seaLine } from './sea.service';

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const miles = (distance: number) => distance / 1.609344;
export const distanceText = (distance: number) =>
  integer.format(miles(distance)) + ' mi · ' + integer.format(distance) + ' km';

export function directDistance(a: Point, b: Point) {
  return geodesic(a, b);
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
  // Dijkstra with a binary heap and lazy deletion. The world network has
  // nearly six hundred sectors, so a sorted queue is too slow for supply traces.
  const heap: [number, number, string][] = [[0, 0, start]],
    costs = new Map([[start, 0]]),
    visited = new Set<string>(),
    parent = new Map<string, string>([[start, '']]);
  let serial = 0;
  const less = (a: [number, number, string], b: [number, number, string]) =>
    a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const push = (item: [number, number, string]) => {
    heap.push(item);
    for (let i = heap.length - 1; i > 0;) {
      const up = (i - 1) >> 1;
      if (!less(heap[i], heap[up])) break;
      [heap[i], heap[up]] = [heap[up], heap[i]];
      i = up;
    }
  };
  const pop = () => {
    const top = heap[0],
      last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i;
        if (l < heap.length && less(heap[l], heap[m])) m = l;
        if (r < heap.length && less(heap[r], heap[m])) m = r;
        if (m === i) break;
        [heap[i], heap[m]] = [heap[m], heap[i]];
        i = m;
      }
    }
    return top;
  };
  while (heap.length) {
    const [cost, , key] = pop();
    if (visited.has(key) || cost > costs.get(key)!) continue;
    visited.add(key);
    if (key === end) {
      const result: string[] = [];
      for (let cursor = end; cursor !== start; cursor = parent.get(cursor)!) result.unshift(cursor);
      return result;
    }
    for (const next of g.land[key].links) {
      if (visited.has(next)) continue;
      const total = cost + costOf(g.land[key], g.land[next]);
      if (total >= (costs.get(next) ?? Infinity)) continue;
      parent.set(next, key);
      costs.set(next, total);
      push([total, ++serial, next]);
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
    distance: data?.[0] ?? Math.round(km(start, end)),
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
  return unwrapLine(path);
}

/** A road between neighbors, or the convoy track between harbors that share no frontier. */
export function legLine(g: Game, nation: string, start: Province, end: Province): Point[] {
  return start.links.includes(end.name)
    ? centerline(start, end)
    : seaLine(g, nation, start.name, end.name);
}

// Cut the traveled section from the road so the moving counter and the route stay aligned.
export function remainingLeg(g: Game, a: Army): Point[] {
  const p = g.land[a.at],
    o = a.order;
  if (!o) return [p];
  const dest = g.land[o.path[0]];
  const line =
    o.mode === 'Transport' || o.mode === 'Evacuate'
      ? seaLine(g, a.nation, p.name, dest.name)
      : centerline(p, dest);
  return remainingLine(line, Math.min(a.fighting ? 0.9 : 1, o.progress));
}

export function remainingLine(line: Point[], progress: number): Point[] {
  const length = line.slice(1).reduce((s, p, i) => s + span(line[i], p), 0);
  let left = length * progress;
  for (let i = 1; i < line.length; i++) {
    const from = line[i - 1],
      to = line[i],
      d = span(from, to);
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
