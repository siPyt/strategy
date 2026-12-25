import { Game, Point, atWar } from '../models/game.types';
import { geodesic, project, unwrapLine } from '../models/world';

// Convoys sail across a one-degree ocean grid compiled by tools/theater.py.
// Narrow straits and canals are tagged with the sector that commands them.
// While a country at war with you holds that sector, the strait is closed to
// your convoys and they must find a longer way round, if one exists.
export interface Strait {
  name: string;
  sector: string;
  cells: number[];
  x: number;
  y: number;
}
export interface SeaGrid {
  lon0: number;
  lat0: number;
  step: number;
  cols: number;
  rows: number;
  water: string;
  harbors: Record<string, number>;
  straits: Strait[];
}
interface Network {
  def: SeaGrid;
  water: Uint8Array;
  strait: Int8Array;
  east: Float64Array;
  diagonal: Float64Array;
  north: number;
}
interface Search {
  dist: Float64Array;
  prev: Int32Array;
}

let net: Network | undefined;
const searches = new Map<string, Search>();
// Harbor-to-harbor distances for each departure and set of closed straits.
// They are small and reused by every supply trace, so they are never evicted.
const tables = new Map<string, Float64Array>();
let harborIndex = new Map<number, number>();

function decode(text: string, size: number) {
  const raw = atob(text);
  const cells = new Uint8Array(size);
  for (let i = 0; i < size; i++) cells[i] = (raw.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
  return cells;
}

export function registerSea(def?: SeaGrid) {
  if (net?.def === def) return;
  searches.clear();
  tables.clear();
  if (!def) {
    net = undefined;
    return;
  }
  harborIndex = new Map([...new Set(Object.values(def.harbors))].map((cell, i) => [cell, i]));
  const size = def.cols * def.rows;
  const strait = new Int8Array(size).fill(-1);
  def.straits.forEach((s, i) => s.cells.forEach((c) => (strait[c] = i)));
  const lat = (j: number) => def.lat0 + (j + 0.5) * def.step;
  const at = (lon: number, la: number) => project(lon, la);
  const east = new Float64Array(def.rows),
    diagonal = new Float64Array(def.rows);
  for (let j = 0; j < def.rows; j++) {
    east[j] = geodesic(at(0, lat(j)), at(def.step, lat(j)));
    diagonal[j] = geodesic(at(0, lat(j)), at(def.step, lat(j + 1)));
  }
  net = {
    def,
    water: decode(def.water, size),
    strait,
    east,
    diagonal,
    north: geodesic(at(0, 0), at(0, def.step)),
  };
}

export const seaGrid = () => net?.def;
export const straits = () => net?.def.straits ?? [];

/** Straits closed to a country because an enemy holds the commanding sector. */
export function closedStraits(g: Game, nation: string) {
  return straits().filter((s) => {
    const p = g.land[s.sector];
    return !!p && atWar(g, nation, p.owner);
  });
}

const cellPoint = (n: Network, cell: number) => {
  const j = Math.floor(cell / n.def.cols),
    i = cell % n.def.cols;
  return project(n.def.lon0 + (i + 0.5) * n.def.step, n.def.lat0 + (j + 0.5) * n.def.step);
};

// Dijkstra on the ocean grid with a binary heap. A diagonal step may not cut
// the corner of a land cell, so one-cell isthmuses stay closed.
function search(n: Network, start: number, shut: Set<number>): Search {
  const { cols, rows } = n.def,
    size = cols * rows;
  const dist = new Float64Array(size).fill(Infinity),
    prev = new Int32Array(size).fill(-1);
  const heap: number[] = [],
    keys: number[] = [];
  const push = (cell: number, d: number) => {
    let i = heap.length;
    heap.push(cell);
    keys.push(d);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (keys[parent] <= d) break;
      heap[i] = heap[parent];
      keys[i] = keys[parent];
      i = parent;
    }
    heap[i] = cell;
    keys[i] = d;
  };
  const pop = () => {
    const top = heap[0],
      d = keys[0];
    const lastCell = heap.pop()!,
      lastKey = keys.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i,
          mk = lastKey;
        if (l < heap.length && keys[l] < mk) {
          m = l;
          mk = keys[l];
        }
        if (r < heap.length && keys[r] < mk) m = r;
        if (m === i) break;
        heap[i] = heap[m];
        keys[i] = keys[m];
        i = m;
      }
      heap[i] = lastCell;
      keys[i] = lastKey;
    }
    return [top, d] as const;
  };
  dist[start] = 0;
  push(start, 0);
  const open = (c: number) => n.water[c] === 1 && !shut.has(c);
  while (heap.length) {
    const [cell, d] = pop();
    if (d > dist[cell]) continue;
    const j = Math.floor(cell / cols),
      i = cell % cols;
    for (let dj = -1; dj <= 1; dj++) {
      const nj = j + dj;
      if (nj < 0 || nj >= rows) continue;
      for (let di = -1; di <= 1; di++) {
        if (!dj && !di) continue;
        const ni = (i + di + cols) % cols,
          next = nj * cols + ni;
        if (!open(next)) continue;
        if (dj && di && !(open(j * cols + ni) && open(nj * cols + i))) continue;
        const step = !dj ? n.east[j] : !di ? n.north : n.diagonal[Math.min(j, nj)];
        const nd = d + step;
        if (nd < dist[next]) {
          dist[next] = nd;
          prev[next] = cell;
          push(next, nd);
        }
      }
    }
  }
  return { dist, prev };
}

function closure(g: Game, nation: string, from: string) {
  const closed = closedStraits(g, nation);
  return { closed, key: from + '|' + closed.map((s) => s.name).join(',') };
}

function solve(g: Game, nation: string, from: string) {
  if (!net) return;
  const start = net.def.harbors[from];
  if (start === undefined) return;
  const { closed, key } = closure(g, nation, from);
  let result = searches.get(key);
  if (!result) {
    const shut = new Set(closed.flatMap((s) => s.cells));
    shut.delete(start);
    result = search(net, start, shut);
    if (searches.size >= 12) searches.delete(searches.keys().next().value!);
    searches.set(key, result);
    if (!tables.has(key)) {
      const table = new Float64Array(harborIndex.size);
      for (const [cell, i] of harborIndex) table[i] = result.dist[cell];
      tables.set(key, table);
    }
  }
  return { result, start, closed };
}

function harborDistance(g: Game, nation: string, from: string, to: string) {
  if (!net) return Infinity;
  const start = net.def.harbors[from],
    end = net.def.harbors[to];
  if (start === undefined || end === undefined) return Infinity;
  const { key } = closure(g, nation, from);
  let table = tables.get(key);
  if (!table) {
    solve(g, nation, from);
    table = tables.get(key)!;
  }
  return table[harborIndex.get(end)!];
}

export interface Passage {
  distance: number;
  straits: string[];
}

/**
 * Sailing distance between two harbors for a country's convoys, including
 * the short legs between each harbor and open water. Without a compiled sea
 * grid, convoys fall back to the direct distance.
 */
export function seaRoute(g: Game, nation: string, from: string, to: string): Passage | undefined {
  const a = g.land[from],
    b = g.land[to];
  if (!a || !b) return;
  if (!net) return { distance: geodesic(a, b), straits: [] };
  const end = net.def.harbors[to];
  const d = harborDistance(g, nation, from, to);
  if (end === undefined || !Number.isFinite(d)) return;
  return {
    distance:
      d + geodesic(a, cellPoint(net, net.def.harbors[from])) + geodesic(b, cellPoint(net, end)),
    get straits() {
      const solved = solve(g, nation, from)!;
      const used = new Set<string>();
      for (let c = end; c >= 0; c = solved.result.prev[c]) {
        const s = net!.strait[c];
        if (s >= 0) used.add(net!.def.straits[s].name);
      }
      return [...used];
    },
  };
}

/** Straits whose closure prevents an otherwise possible passage. */
export function blockedPassage(g: Game, nation: string, from: string, to: string) {
  if (!net || seaRoute(g, nation, from, to)) return [];
  const closed = closedStraits(g, nation);
  if (!closed.length) return [];
  const peace: Game = {
    ...g,
    countries: { ...g.countries, [nation]: { ...g.countries[nation], wars: [] } },
  };
  return seaRoute(peace, nation, from, to) ? closed.map((s) => s.name) : [];
}

/** Active world straits and the land sectors that command them. */
export function worldStraits(): Strait[] {
  return net?.def.straits ?? [];
}

/** The convoy track drawn on the map, continuous across the seam. */
export function seaLine(g: Game, nation: string, from: string, to: string): Point[] {
  const a = g.land[from],
    b = g.land[to];
  if (!a || !b) return [];
  const end = net?.def.harbors[to];
  const solved = solve(g, nation, from);
  if (!net || !solved || end === undefined || !Number.isFinite(solved.result.dist[end]))
    return unwrapLine([a, b]);
  const cells: number[] = [];
  for (let c = end; c >= 0; c = solved.result.prev[c]) cells.push(c);
  cells.reverse();
  const points: Point[] = [{ x: a.x, y: a.y }];
  // Thin the grid path to its turning points.
  for (let k = 0; k < cells.length; k++) {
    const prevStep = k > 0 ? cells[k] - cells[k - 1] : NaN,
      nextStep = k < cells.length - 1 ? cells[k + 1] - cells[k] : NaN;
    if (prevStep !== nextStep) points.push(cellPoint(net, cells[k]));
  }
  points.push({ x: b.x, y: b.y });
  return unwrapLine(points);
}
