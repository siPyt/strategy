import { Army, Game, Province, atWar, friendly } from '../models/game.types';
import { supplyBase } from './campaign-rules';
import { convoyPort, homePort, route, reopensSupply, trace } from './logistics.service';
import { visible } from './recon.service';

export interface Ring {
  armyId: string;
  target: string;
  base: string;
  inside: string[];
  objectives: string[];
  status: 'Isolated' | 'At base' | 'Direct link' | 'Convoy' | 'Land route';
  own: boolean;
}

export function observedEnemies(g: Game) {
  return g.armies.filter((a) => atWar(g, g.player, a.nation) && visible(g, a));
}

/** Check alternate roads, naval supply and relocating capitals before claiming a cut. */
export function threatenedPocket(g: Game, key: string) {
  const p = g.land[key];
  if (!p || !atWar(g, g.player, p.owner)) return [];
  const land = { ...g.land, [key]: { ...p, owner: g.player, damage: 65 } };
  return observedEnemies(g).filter((a) => {
    if (a.at === key) return false;
    // A preview cannot use hidden fuel stocks or another country's private orders.
    const c = g.countries[a.nation];
    const countries = { ...g.countries, [a.nation]: { ...c, stock: { ...c.stock, oil: 1 } } };
    const position = { nation: a.nation, at: a.at, trait: '', truckUntil: 0 };
    return (
      trace({ ...g, countries }, position).chain.includes(key) &&
      !trace({ ...g, countries, land }, position).supply
    );
  });
}

export interface SupplyRisk {
  key: string;
  troops: number;
  commands: string[];
  frontier: boolean;
}

// Every single-sector cut must lie on the current route. Test its loss in
// isolation and let the actual supply algorithm try every alternate road and port.
export function supplyRisks(g: Game, units: Army[]) {
  const opponent = g.countries[g.player].wars.find((id) => !friendly(g, g.player, id));
  if (!opponent) return [];
  const risks = new Map<string, SupplyRisk>();
  const routes = new Map<string, string[]>();
  for (const unit of units) {
    if (unit.nation !== g.player) continue;
    let keys = routes.get(unit.at);
    if (!keys) {
      const chain = trace(g, unit).chain;
      keys = [...new Set(chain.slice(1, -1))].filter((k) => {
        const land = { ...g.land, [k]: { ...g.land[k], owner: opponent } };
        return !trace({ ...g, land }, unit).supply;
      });
      routes.set(unit.at, keys);
    }
    for (const key of keys) {
      const frontier = g.land[key].links.some((k) => atWar(g, g.player, g.land[k].owner));
      if (!risks.has(key)) risks.set(key, { key, troops: 0, commands: [], frontier });
      const risk = risks.get(key)!;
      risk.troops += unit.troops;
      risk.commands.push(unit.name);
    }
  }
  return [...risks.values()].sort(
    (a, b) => Number(b.frontier) - Number(a.frontier) || b.troops - a.troops,
  );
}

// Test actual ownership and supply rules on a copy, including a possible change of base.
export function reliefSectors(g: Game, a: Army): Province[] {
  const front = new Set<string>();
  const area = new Set([a.at]);
  for (const key of area) {
    for (const k of g.land[key].links) {
      const p = g.land[k];
      if (friendly(g, a.nation, p.owner)) area.add(k);
      else if (atWar(g, a.nation, p.owner)) front.add(k);
    }
  }
  return [...front].map((k) => g.land[k]).filter((p) => reopensSupply(g, a, p));
}

// Split each sector into an entry and an exit. A capturable sector can carry
// one unit of flow. Roads, convoy links and protected sectors cannot be cut.
function minimumCut(g: Game, a: Army, base: string) {
  const sectors = Object.values(g.land).filter((p) => friendly(g, a.nation, p.owner));
  const inf = sectors.length + 1;
  const index = new Map(sectors.map((p, i) => [p.name, 2 * i]));
  const source = index.get(a.at),
    sink = index.get(base);
  if (source === undefined || sink === undefined)
    return { inside: [a.at], objectives: [], flow: 0 };
  const sea = 2 * sectors.length;
  const graph = Array.from({ length: sea + 1 }, () => new Map<number, number>());
  function edge(i: number, j: number, capacity = inf) {
    graph[i].set(j, capacity);
    if (!graph[j].has(i)) graph[j].set(i, 0);
  }
  // Never rely on, or disclose, the enemy's current oil inventory.
  const fuel = a.nation !== g.player || g.countries[a.nation].stock.oil > 0;
  for (const p of sectors) {
    const i = index.get(p.name)!;
    const canTake =
      i !== source && i !== sink && atWar(g, g.player, p.owner) && !friendly(g, a.nation, g.player);
    edge(i, i + 1, canTake ? 1 : inf);
    for (const key of p.links) {
      const j = index.get(key);
      if (j !== undefined) edge(i + 1, j);
    }
    if (fuel && convoyPort(p, g)) {
      edge(i + 1, sea);
      if (homePort(p, a.nation)) edge(sea, i);
    }
  }
  let flow = 0;
  while (flow < inf) {
    const parent = new Int32Array(graph.length).fill(-1);
    parent[source] = source;
    const queue = [source];
    for (const from of queue) {
      for (const [to, remaining] of graph[from]) {
        if (remaining <= 0 || parent[to] !== -1) continue;
        parent[to] = from;
        queue.push(to);
      }
      if (parent[sink] !== -1) break;
    }
    if (parent[sink] === -1) {
      const inside: string[] = [],
        objectives: string[] = [];
      for (const [key, i] of index) {
        if (parent[i + 1] !== -1) inside.push(key);
        else if (parent[i] !== -1) objectives.push(key);
      }
      return { inside, objectives, flow };
    }
    let amount = inf;
    for (let j = sink; j !== source; j = parent[j])
      amount = Math.min(amount, graph[parent[j]].get(j)!);
    for (let j = sink; j !== source; j = parent[j]) {
      const i = parent[j];
      graph[i].set(j, graph[i].get(j)! - amount);
      graph[j].set(i, graph[j].get(i)! + amount);
    }
    flow += amount;
  }
  return { inside: [a.at], objectives: [], flow };
}

export function analyzeRing(g: Game, a: Army): Ring {
  const base = supplyBase(g, g.countries[a.nation]);
  const own = a.nation === g.player;
  const result = { armyId: a.id, target: a.at, base, own, inside: [a.at], objectives: [] };
  if (a.at === base && friendly(g, a.nation, g.land[base].owner))
    return { ...result, status: 'At base' };
  const { inside, objectives, flow } = minimumCut(g, a, base);
  if (!flow)
    return {
      ...result,
      inside,
      status: 'Isolated',
      objectives: own ? reliefSectors(g, a).map((p) => p.name) : [],
    };
  if (!objectives.length && !own) return { ...result, status: 'Direct link' };
  const land = route(g, a.nation, a.at, base);
  return { ...result, inside, objectives, status: land.length ? 'Land route' : 'Convoy' };
}
