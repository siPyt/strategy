import type { Point } from './game.types';

// The world map is a Mercator projection centred on 39°E, matching
// tools/theater.py. The seam runs down 141°W, the Alaska–Yukon frontier, so
// the Atlantic, Europe, Asia and the Pacific are continuous. A map unit is
// 1/4505 of an earth radian: about 1 km at 45°, 0.7 km at the equator and
// 1.4 km at 60°. Gameplay distances are always geodesic.
export const MERIDIAN = 39;
export const K = 4505;
const EARTH = 6371;
const rad = Math.PI / 180;
export const NORTH = 80;
export const SOUTH = -57;
const yOf = (lat: number) => -K * Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2));
export const WORLD = {
  left: -Math.PI * K,
  width: 2 * Math.PI * K,
  top: yOf(NORTH),
  bottom: yOf(SOUTH),
  get height() {
    return this.bottom - this.top;
  },
};

export function project(lon: number, lat: number): Point {
  let d = lon - MERIDIAN;
  d = ((((d + 180) % 360) + 360) % 360) - 180;
  return { x: K * d * rad, y: yOf(lat) };
}

/** Latitude and longitude in radians. Sectors carry their surveyed coordinates. */
export function geographic(p: Point & { lat?: number; lon?: number }): [number, number] {
  if (p.lat !== undefined && p.lon !== undefined) return [p.lat * rad, p.lon * rad];
  return [2 * Math.atan(Math.exp(-p.y / K)) - Math.PI / 2, MERIDIAN * rad + p.x / K];
}

export function geodesic(a: Point, b: Point) {
  const [lat1, lon1] = geographic(a),
    [lat2, lon2] = geographic(b);
  const h =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** Map units per kilometre at a point. Mercator is conformal, so this holds in every direction. */
export const unitsPerKm = (p: Point) => K / EARTH / Math.cos(geographic(p)[0]);

/** Bring x into the canonical world strip. */
export const wrapX = (x: number) =>
  ((((x - WORLD.left) % WORLD.width) + WORLD.width) % WORLD.width) + WORLD.left;

/** The copy of x nearest to a reference x, so lines take the short way across the seam. */
export const nearX = (x: number, ref: number) =>
  x - WORLD.width * Math.round((x - ref) / WORLD.width);

export const near = <T extends Point>(p: T, ref: Point): T =>
  Math.abs(p.x - ref.x) <= WORLD.width / 2 ? p : { ...p, x: nearX(p.x, ref.x) };

/** Make a polyline continuous across the seam, anchored on its first point. */
export function unwrapLine<T extends Point>(points: T[]): T[] {
  const out: T[] = [];
  for (const p of points) out.push(out.length ? near(p, out[out.length - 1]) : p);
  return out;
}

export const latitudeLines = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60, 70].map(yOf);
