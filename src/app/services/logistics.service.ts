import {
  Army,
  Game,
  Mode,
  Province,
  atWar,
  clamp,
  friendly,
  height,
  km,
  wolf,
  dateCode,
} from '../models/game.types';

export function openPort(p: Province, g: Game) {
  return p.sites.port > 0 && p.raidUntil <= g.hour && p.damage < 80 && p.weather !== 'Storm';
}

// Routes cannot cross a hostile province until it is the destination.
export function route(g: Game, nation: string, start: string, end: string, rail = false): string[] {
  const queue = [start],
    parent = new Map<string, string>([[start, '']]);
  for (let i = 0; i < queue.length; i++) {
    const key = queue[i];
    if (key === end) {
      const result: string[] = [];
      for (let cursor = end; cursor !== start; cursor = parent.get(cursor)!) result.unshift(cursor);
      return result;
    }
    for (const next of g.land[key].links) {
      if (parent.has(next)) continue;
      const p = g.land[next];
      if (rail && (p.damage > 20 || p.terrain === 'marsh')) continue;
      if (friendly(g, nation, p.owner) || (!rail && next === end && atWar(g, nation, p.owner))) {
        parent.set(next, key);
        queue.push(next);
      }
    }
  }
  return [];
}

export const congestion = (g: Game, a: Army) =>
  !!a.order &&
  g.armies.some((b) => a !== b && b.at === a.at && b.order?.path[0] === a.order!.path[0]);

// Trace back to the national capital. A depot shortens the exposed part but never supplies an isolated pocket.
export function trace(g: Game, a: Army) {
  const home = g.countries[a.nation].capital,
    source = g.land[home];
  const start = g.land[a.at];
  const landRoute = route(g, a.nation, a.at, home, true);
  let chain = landRoute.length ? landRoute : route(g, a.nation, a.at, home);
  let sea = false;
  if (!friendly(g, a.nation, source.owner) || !friendly(g, a.nation, start.owner))
    return { supply: 0, chain: [] };
  if (!chain.length && a.at !== home && g.countries[a.nation].stock.oil > 0) {
    const ports = Object.values(g.land).filter(
      (p) => openPort(p, g) && friendly(g, a.nation, p.owner),
    );
    const inbound = ports
      .filter((p) => p.core === a.nation && p.owner === a.nation)
      .sort((a, b) => km(start, a) - km(start, b));
    for (const port of ports.sort((a, b) => km(start, a) - km(start, b))) {
      const toPort = route(g, a.nation, a.at, port.name);
      if (!toPort.length && a.at !== port.name) continue;
      for (const landing of inbound) {
        const back = route(g, a.nation, landing.name, home);
        if (!back.length && landing.name !== home) continue;
        chain = [...toPort, landing.name, ...back];
        sea = true;
        break;
      }
      if (sea) break;
    }
  }
  if (!chain.length && a.at !== home) return { supply: 0, chain: [] };
  let cost = 0;
  for (const key of [a.at, ...chain]) {
    const p = g.land[key];
    cost +=
      Math.max(0, 6 - 5 * p.sites.depot) +
      p.damage / 10 +
      (p.weather === 'Mud' ? 13 : 0) +
      (p.terrain === 'mountain' ? 5 : 0);
    if (p.sites.depot) cost -= p.sites.depot * 5;
  }
  if (a.trait === 'Strategic Logistics' || a.trait === 'Supreme Quartermaster') cost *= 0.77;
  if (dateCode(g) >= 194307) cost *= 0.84;
  if (a.trait === 'Operational Genius') cost *= 0.85;
  if (wolf(g) && km(start, g.land.Rastenburg) < 220 && a.nation === 'DE') cost -= 15;
  if (congestion(g, a)) cost += 23;
  return {
    supply: Math.round(clamp(100 - Math.min(92, Math.max(0, cost) + (sea ? 12 : 0)))),
    chain: [a.at, ...chain],
  };
}

export function refreshSupply(g: Game) {
  for (const a of g.armies) Object.assign(a, trace(g, a));
}

export const maritime = (m: Mode) => m === 'Transport' || m === 'Evacuate';
export function travelHours(g: Game, a: Army, end: Province, mode: Mode) {
  const start = g.land[a.at],
    d = km(start, end);
  const transit = a.trait === 'Master Coordinator' || a.trait === 'Strategic Logistics' ? 1.2 : 1;
  if (maritime(mode)) return Math.ceil(((8 - start.sites.port * 1.7) * 24 + d / 28) / transit);
  if (mode === 'Rail') return Math.ceil((10 + d / 18) / transit);
  let speed = mode === 'Motorized' ? 68 : mode === 'Forced' ? 31.9 : 22;
  if (end.terrain === 'plains' && a.trait === 'Panzer Spearhead') speed *= 1.25;
  if (a.trait === 'Mobile Vanguard' || (mode === 'Motorized' && a.trait === 'Relentless Pursuit'))
    speed *= 1.27;
  if (a.trait === 'Static Fortification') speed *= 0.85;
  if (['forest', 'marsh'].includes(end.terrain))
    speed *= a.trait === 'Cavalry Screen' || a.trait === 'Kessel Breaker' ? 1 : 0.72;
  if (end.weather === 'Mud') speed *= mode === 'Motorized' ? 0.35 : 0.72;
  if (end.weather === 'Blizzard') speed *= 0.55;
  if (height[end.terrain] > 1 && a.trait !== 'High-Ground Master')
    speed *= 1 - height[end.terrain] * 0.11;
  if (a.training > 0) speed *= 0.8;
  return Math.max(6, Math.round((d / speed) * 24));
}

export function assign(g: Game, a: Army, destination: string, mode: Mode): string {
  const end = g.land[destination],
    c = g.countries[a.nation],
    p = g.land[a.at];
  if (!end || destination === a.at) return 'Select a different province.';
  if (a.assembling > 0) return 'This formation is still reassembling.';
  if (a.order && maritime(a.order.mode)) return 'Embarkation is already under way.';
  if (!friendly(g, a.nation, end.owner) && !atWar(g, a.nation, end.owner))
    return 'Declare war or secure staging rights first.';
  let path: string[];
  if (maritime(mode)) {
    if (!openPort(p, g) || !openPort(end, g)) return 'Two intact, open ports are required.';
    if (mode === 'Evacuate' && end.owner !== a.nation) return 'Evacuate to a home port.';
    if (c.stock.oil < 24) return 'Convoys need 24 fuel.';
    c.stock.oil -= 24;
    path = [destination];
  } else {
    path = route(g, a.nation, a.at, destination, mode === 'Rail');
    if (!path.length)
      return mode === 'Rail'
        ? 'No intact friendly railway.'
        : 'No accessible land route. Check borders or use naval transport.';
    if (mode === 'Motorized' && (c.stock.oil < 5 || a.equipment < 25))
      return 'Motorized columns need fuel and 25% equipment.';
    if (mode === 'Rail') {
      if (
        p.damage > 20 ||
        c.stock.coal < 20 ||
        g.armies.some((b) => b.order?.mode === 'Rail' && b.at === a.at)
      )
        return 'Rail access requires an intact, free line and 20 coal.';
      c.stock.coal -= 20;
    }
  }
  a.order = {
    mode,
    path,
    progress: 0,
    elapsed: 0,
    duration: travelHours(g, a, g.land[path[0]], mode),
  };
  a.dug = 0;
  return '';
}

export function dailyCondition(g: Game, a: Army) {
  const c = g.countries[a.nation],
    p = g.land[a.at];
  const rest = !a.order && !a.fighting;
  if (a.supply > 0) a.pocket = 0;
  else a.pocket++;
  if (a.assembling > 0) a.assembling--;
  if (a.training > 0 && c.stock.steel >= 1 && a.supply >= 40) {
    a.training--;
    c.stock.steel--;
  }
  const hungry = a.supply < 40 || c.stock.grain < 1;
  a.hunger = clamp(a.hunger + (hungry ? 12 : -20));
  const exposed =
    p.weather === 'Blizzard' &&
    !['Winter Forest', 'Deep Operations'].includes(a.trait) &&
    !p.sites.depot;
  const steep = a.order && height[g.land[a.order.path[0]].terrain] > height[p.terrain];
  let strain = rest ? -12 : a.order?.mode === 'Forced' ? 16 : 4;
  if (!rest && (a.fighting || steep)) strain *= 2;
  if (a.hunger >= 50 && !rest) strain *= 2;
  if (a.trait === 'Methodical Preparation' || a.trait === 'Relentless Assault') strain *= 0.75;
  if (a.trait === 'Senior Strategist' || a.trait === 'Soldiers’ General')
    strain *= rest ? 1.2 : 0.8;
  if (exposed) strain += 6;
  a.fatigue = clamp(a.fatigue + strain);
  let morale =
    rest && a.supply >= 40
      ? a.trait === 'Senior Strategist' || a.trait === 'Soldiers’ General'
        ? 6
        : 5
      : 0;
  if (hungry) morale -= a.trait === 'Steady Morale' ? 2 : 4;
  if (a.pocket) morale -= a.trait === 'Pocket Holdout' ? 2 : 4;
  if (a.fatigue > 75 || exposed) morale -= 5;
  if (
    g.armies.some(
      (b) => b.nation === a.nation && b.trait === 'Mobile Vanguard' && km(g.land[b.at], p) < 165,
    )
  )
    morale += 1;
  a.morale = clamp(a.morale + morale);
  if (a.hunger > 70 || exposed)
    a.troops = Math.floor(a.troops * (a.trait === 'Harsh Terrain March' ? 0.995 : 0.991));
  if (rest && a.dug > 0) a.dug = Math.min(5, a.dug + 1);
}
