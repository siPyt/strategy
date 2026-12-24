import { Atlas, Geography, Province, Army, Game, Point, km } from '../models/game.types';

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
  return path;
}

// Cut the traveled section from the road so the moving counter and the route stay aligned.
export function remainingLeg(g: Game, a: Army): Point[] {
  const p = g.land[a.at],
    o = a.order;
  if (!o) return [p];
  const dest = g.land[o.path[0]];
  const line = centerline(p, dest);
  const length = line.slice(1).reduce((s, p, i) => s + km(line[i], p), 0);
  let left = length * Math.min(a.fighting ? 0.9 : 1, o.progress);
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
  return [dest];
}

export function position(g: Game, a: Army) {
  return remainingLeg(g, a)[0];
}
