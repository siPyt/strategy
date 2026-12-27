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
  report,
} from '../models/game.types';
import { visible } from './recon.service';
import { corridorPath, directDistance, road } from './geography.service';
import { combatRate, supplyBase } from './campaign-rules';
import { blockedPassage, seaRoute } from './sea.service';
import { convoyRaidPenalty } from './navy.service';
import { fieldPriority, provisioned } from './command.service';

export const convoyPort = (p: Province, g: Game) =>
  p.sites.port > 0 && p.raidUntil <= g.hour && p.damage < 80;
export const homePort = (p: Province, nation: string) => p.core === nation && p.owner === nation;
export const openPort = (p: Province, g: Game) => convoyPort(p, g) && p.weather !== 'Storm';

// Routes cannot cross a hostile province until it is the destination.
export function route(
  g: Game,
  nation: string,
  start: string,
  end: string,
  rail = false,
  army?: Army,
  mode: Mode = 'March',
): string[] {
  return corridorPath(g, start, end, (source, p) => {
    if (rail && (p.damage > 20 || p.terrain === 'marsh')) return Infinity;
    if (!friendly(g, nation, p.owner) && (rail || p.name !== end || !atWar(g, nation, p.owner)))
      return Infinity;
    return army
      ? travelHours(g, army, p, mode, source)
      : road(source, p).distance * (1 + p.damage / 100 + (p.weather === 'Mud' ? 0.5 : 0)) + 30;
  });
}

// Sectors reachable over friendly ground, as used for supply to and from harbors.
export function reachable(g: Game, nation: string, start: string) {
  const seen = new Set([start]),
    queue = [start];
  while (queue.length) {
    for (const next of g.land[queue.pop()!].links) {
      if (seen.has(next) || !friendly(g, nation, g.land[next].owner)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

export const congestion = (
  g: Game,
  a: Pick<Army, 'nation' | 'at' | 'order'>,
  from = a.at,
  next = a.order?.path[0],
) =>
  !!next &&
  !a.order?.resting &&
  a.order?.progress !== 1 &&
  g.armies.some(
    (b) =>
      a !== b &&
      b.nation === a.nation &&
      b.at === from &&
      !b.order?.resting &&
      b.order?.progress !== 1 &&
      !b.order?.schedule?.waiting &&
      b.order?.path[0] === next,
  );

export const dailyFuel = (a: Army) => ((a.armor ? 9 : 5) * a.troops) / 100000;
export const movementDelay = (fatigue: number, traffic: boolean) =>
  (fatigue > 75 ? 2 : 1) * (traffic ? 2 : 1);

/** Apply a single hour of a road march. A forced column trades readiness for
 * speed and bivouacs for roughly twelve hours at a time on a supplied road. */
export function marchRest(g: Game, a: Army) {
  const o = a.order!;
  if (o.progress >= 1 || !['March', 'Motorized', 'Forced'].includes(o.mode)) return false;
  o.resting = a.fatigue >= 65 || (!!o.resting && a.fatigue > 35);
  if (o.resting) {
    const fed = provisioned(g, a) || (a.supply >= 40 && g.countries[a.nation].stock.grain >= 1);
    a.fatigue = Math.max(35, a.fatigue - (fed ? 2.5 : 1.25));
  } else if (o.mode === 'Forced') {
    const from = g.land[a.at];
    const steep = height[g.land[o.path[0]].terrain] > height[from.terrain];
    let strain = steep ? 20 : 16;
    if (a.trait === 'Relentless Assault' || a.trait === 'Methodical Preparation') strain *= 0.75;
    if (a.trait === 'Senior Strategist' || a.trait === 'Soldiers’ General') strain *= 0.8;
    if (a.hunger >= 50) strain *= 2;
    if (
      from.weather === 'Blizzard' &&
      !from.sites.depot &&
      !['Winter Forest', 'Deep Operations'].includes(a.trait)
    )
      strain += 6;
    a.fatigue = clamp(a.fatigue + strain / 24);
  }
  return o.resting;
}

export function progressPerHour(a: Army, traffic: boolean) {
  const order = a.order!;
  if (a.supply < 80 && order.elapsed % 4 === 0) return 0;
  return 1 / (order.duration * movementDelay(a.fatigue, traffic));
}
// Low-supply columns lose every fourth hour. Count only pauses before the last moving hour.
export function hoursLeft(
  duration: number,
  fatigue: number,
  traffic: boolean,
  supply: number,
  progress = 0,
  elapsed = 0,
) {
  const moving = Math.ceil((1 - progress) * duration * movementDelay(fatigue, traffic) - 0.00001);
  if (moving <= 0) return 0;
  return moving + (supply < 80 ? Math.floor((moving - 1 + (elapsed % 4)) / 3) : 0);
}

// Trace back to the national capital. A depot shortens the exposed part but never supplies an isolated pocket.
export function trace(g: Game, a: Pick<Army, 'at' | 'nation' | 'order' | 'trait' | 'truckUntil'>) {
  const home = supplyBase(g, g.countries[a.nation]),
    source = g.land[home];
  const start = g.land[a.at];
  const landRoute = route(g, a.nation, a.at, home, true);
  let chain = landRoute.length ? landRoute : route(g, a.nation, a.at, home);
  let sea = 0;
  let raid = 0;
  let weatherDelay = false;
  if (!friendly(g, a.nation, source.owner) || !friendly(g, a.nation, start.owner))
    return { supply: 0, chain: [] };
  if (!chain.length && a.at !== home && g.countries[a.nation].stock.oil > 0) {
    // A storm delays a convoy. Intact ports can ration stores until it gets
    // through. Raids, failed infrastructure and actual cutoffs still isolate.
    const ports = Object.values(g.land).filter(
      (p) => convoyPort(p, g) && friendly(g, a.nation, p.owner),
    );
    const distance = new Map(ports.map((p) => [p, km(start, p) + (openPort(p, g) ? 0 : 10000)]));
    const priority = (p: Province) => distance.get(p)!;
    // Search the friendly road network once from each end instead of once per harbor.
    const near = reachable(g, a.nation, a.at),
      base = reachable(g, a.nation, home);
    const inbound = ports
      .filter((p) => homePort(p, a.nation) && base.has(p.name))
      .sort((a, b) => priority(a) - priority(b));
    const outbound = ports
      .filter((p) => near.has(p.name))
      .sort((a, b) => priority(a) - priority(b));
    for (const port of outbound) {
      for (const landing of inbound) {
        // Convoys need open sea lanes. An enemy astride a strait forces a
        // longer passage or cuts the overseas army off entirely. Sailing is
        // symmetric, so search from the few home harbors rather than every
        // overseas one.
        const passage =
          landing.name === port.name
            ? { distance: 0 }
            : seaRoute(g, a.nation, landing.name, port.name);
        if (!passage) continue;
        const toPort = a.at === port.name ? [] : route(g, a.nation, a.at, port.name);
        const back = landing.name === home ? [] : route(g, a.nation, landing.name, home);
        chain = [...toPort, landing.name, ...back];
        weatherDelay = !openPort(port, g) || !openPort(landing, g);
        sea = Math.max(1, passage.distance);
        raid = convoyRaidPenalty(g, a.nation, landing, port);
        break;
      }
      if (sea) break;
    }
  }
  if (!chain.length && a.at !== home) return { supply: 0, chain: [] };
  let cost = 0;
  for (const key of [a.at, ...chain]) {
    const p = g.land[key];
    // A country's own railways carry supply across its homeland cheaply, so
    // a continental power is not starved by distance alone. Occupied and
    // foreign ground costs the full price of an exposed line.
    const interior = p.core === a.nation && p.owner === a.nation;
    // Beyond the railhead, each damaged occupied sector adds a truck transfer.
    if (!interior && p.damage > 20) cost += (p.damage - 20) * 0.4;
    cost +=
      (interior ? Math.max(0, 1 - p.sites.depot) : Math.max(0, 6 - 5 * p.sites.depot)) +
      p.damage / 10 +
      (p.weather === 'Mud' ? (interior ? 6 : 13) : 0) +
      (p.terrain === 'mountain' ? (interior ? 2 : 5) : 0);
    if (p.sites.depot) cost -= p.sites.depot * 5;
  }
  if (a.trait === 'Strategic Logistics' || a.trait === 'Supreme Quartermaster') cost *= 0.77;
  if (dateCode(g) >= 194307) cost *= 0.84;
  if (a.trait === 'Operational Genius') cost *= 0.85;
  if (wolf(g) && km(start, g.land.Rastenburg) < 220 && a.nation === 'DE') cost -= 15;
  if (!a.order?.schedule?.waiting && congestion(g, a)) cost += 23;
  if (a.truckUntil > g.hour) cost -= 20;
  // Ocean convoys lose a little more for every thousand kilometres beyond
  // the short European crossings, to a maximum of 30 supply.
  const convoy = sea ? Math.min(30, 12 + Math.max(0, sea - 2000) / 1000) : 0;
  return {
    supply: Math.round(
      clamp(100 - Math.min(92, Math.max(0, cost) + convoy + raid), weatherDelay ? 45 : 100),
    ),
    chain: [a.at, ...chain],
  };
}

export function reopensSupply(g: Game, a: Army, p: Province) {
  const land = { ...g.land, [p.name]: { ...p, owner: a.nation, damage: 65 } };
  return trace({ ...g, land }, a).supply > 0;
}

// A column cut off just before the daily update still has a full first day.
export function rationHours(g: Game, a: Army) {
  return Math.max(0, (a.reserveDays - a.pocket) * 24 - (g.hour - (a.rationHour ?? g.hour)));
}
export function rationTime(g: Game, a: Army) {
  const left = rationHours(g, a);
  return Math.floor(left / 24) + 'd ' + (left % 24) + 'h';
}
export function consumeRations(g: Game, a: Army) {
  if (a.supply) return;
  a.rationHour ??= g.hour;
  const days = Math.floor((g.hour - a.rationHour) / 24);
  if (days > 0) {
    a.rationHour += days * 24;
    a.pocket += days;
  }
}

export function refreshSupply(g: Game, notify = false) {
  for (const c of Object.values(g.countries)) {
    const hq = c.headquarters;
    if (!hq) continue;
    if (g.land[hq.at].owner !== c.id) {
      c.headquarters = undefined;
      c.rebuildingUntil = g.hour + 168;
      if (c.id === g.player || g.land[hq.at].owner === g.player)
        report(
          g,
          c.name + ' lost its field headquarters at ' + hq.at + '. Seven days to rebuild.',
          true,
        );
      continue;
    }
    hq.supply = trace(g, { nation: c.id, at: hq.at, trait: '', truckUntil: 0 }).supply;
  }
  for (const a of g.armies) {
    const linked = !!a.supply;
    const previous = a.chain;
    Object.assign(a, trace(g, a));
    if (a.supply) {
      a.pocket = 0;
      a.rationHour = undefined;
      a.captor = undefined;
    } else {
      a.rationHour ??= Math.max(g.hour, a.fieldUntil ?? 0);
      // Credit the force that severed the last route, even several sectors behind the front.
      if (linked)
        a.captor = previous.map((k) => g.land[k]?.owner).find((id) => id && atWar(g, a.nation, id));
    }
    if (!notify || linked === !!a.supply) continue;
    const own = a.nation === g.player;
    if (!own && (!atWar(g, g.player, a.nation) || !visible(g, a))) continue;
    for (const r of g.ops.rings ?? []) {
      if (r.armyId !== a.id || r.prisoners || r.target !== a.at) continue;
      if (a.supply) r.reopenedAt = g.hour;
      else r.closedAt = g.hour;
    }
    const message = a.supply ? ' regained supply at ' : ' encircled at ';
    const detail = !a.supply && own ? ' Rations for ' + a.reserveDays + ' days.' : '';
    report(g, a.name + message + a.at + '.' + detail, own || a.captor === g.player);
  }
}

export const maritime = (m: Mode) => m === 'Transport' || m === 'Evacuate';
/** Sailing distance for a convoy, or the direct distance between sectors that are not linked by sea. */
export function convoyDistance(g: Game, nation: string, start: Province, end: Province) {
  return seaRoute(g, nation, start.name, end.name)?.distance ?? directDistance(start, end);
}
export function travelHours(g: Game, a: Army, end: Province, mode: Mode, start = g.land[a.at]) {
  const profile = road(start, end),
    d = maritime(mode) ? convoyDistance(g, a.nation, start, end) : profile.distance;
  const transit = a.trait === 'Master Coordinator' || a.trait === 'Strategic Logistics' ? 1.2 : 1;
  if (maritime(mode)) return Math.ceil(((8 - start.sites.port * 1.7) * 24 + d / 28) / transit);
  if (mode === 'Rail') return Math.ceil((10 + d / 18) / transit);
  // Large continental sectors use trunk roads rather than cross-country tactical pace.
  const eff = d <= 220 ? d : 220 + (d - 220) * 0.35;
  let speed = mode === 'Motorized' ? 68 : mode === 'Breakout' ? 44 : mode === 'Forced' ? 31.9 : 22;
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
  if (a.truckUntil > g.hour) speed *= 1.2;
  if (profile.river && a.bridgeUntil <= g.hour && a.trait !== 'Sappers') speed *= 0.8;
  speed /= 1 + Math.min(0.6, profile.climb / 4000);
  speed *= 1 - end.damage * 0.003;
  return Math.max(6, Math.round((eff / speed) * 24));
}

// Assembly counts down on the daily condition tick at 06:00.
export const recoveryHours = (g: Game, a: Army) => Math.max(0, a.assembling * 24 - (g.hour % 24));

export function checkRoute(
  g: Game,
  a: Army,
  destination: string,
  mode: Mode,
  via = '',
): string | string[] {
  const end = g.land[destination],
    c = g.countries[a.nation],
    p = g.land[a.at];
  if (!end || destination === a.at) return 'Select a different province.';
  if (a.rout)
    return 'Regrouping at ' + a.at + '. Movement available in ' + recoveryHours(g, a) + 'h.';
  if (a.assembling > 0) return 'This formation is still reassembling.';
  if (a.order && maritime(a.order.mode)) return 'Embarkation is already under way.';
  if (mode === 'Breakout') {
    if (a.supply || trace(g, a).supply || a.fighting || a.order)
      return 'Breakout requires an isolated command at rest.';
    if (!atWar(g, a.nation, end.owner) || !reopensSupply(g, a, end))
      return 'Choose a hostile sector that reopens supply.';
  }
  if (!friendly(g, a.nation, end.owner) && !atWar(g, a.nation, end.owner))
    return 'Declare war or secure staging rights first.';
  let path: string[];
  if (via) {
    if (maritime(mode)) return 'Convoys travel directly between ports.';
    if (
      via === destination ||
      via === a.at ||
      !g.land[via] ||
      !friendly(g, a.nation, g.land[via].owner)
    )
      return 'Choose a friendly intermediate sector.';
  }
  if (maritime(mode)) {
    if (!openPort(p, g) || !openPort(end, g)) return 'Two intact, open ports are required.';
    if (mode === 'Evacuate' && end.owner !== a.nation) return 'Evacuate to a home port.';
    if (c.stock.oil < 24) return 'Convoys need 24 fuel.';
    if (!seaRoute(g, a.nation, a.at, destination)) {
      const closed = blockedPassage(g, a.nation, a.at, destination);
      return closed.length
        ? 'Sea lanes closed by the enemy at ' + closed.join(' and ') + '.'
        : 'No sea route connects these harbors.';
    }
    path = [destination];
  } else {
    const stops = via ? [via, destination] : [destination];
    path = [];
    let start = a.at;
    for (const stop of stops) {
      const leg = route(g, a.nation, start, stop, mode === 'Rail', a, mode);
      if (!leg.length) {
        path = [];
        break;
      }
      path.push(...leg);
      start = stop;
    }
    if (via && new Set([a.at, ...path]).size !== path.length + 1)
      return 'That route doubles back. Choose another approach.';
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
    }
  }
  return path;
}

export function assign(g: Game, a: Army, destination: string, mode: Mode, via = ''): string {
  const path = checkRoute(g, a, destination, mode, via);
  if (typeof path === 'string') return path;
  const c = g.countries[a.nation];
  if (maritime(mode)) c.stock.oil -= 24;
  if (mode === 'Rail') c.stock.coal -= 20;
  if (mode === 'Breakout') a.equipment = Math.floor(a.equipment / 2);
  a.watch = undefined;
  a.field = undefined;
  a.post = undefined;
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
  const rest = (!a.order || a.order.schedule?.waiting || a.order.resting) && !a.fighting;
  if (a.supply > 0) a.pocket = 0;
  else consumeRations(g, a);
  if (a.assembling > 0) a.assembling--;
  if (!a.assembling) a.rout = undefined;
  if (a.training > 0 && c.stock.steel >= 1 && a.supply >= 40) {
    a.training--;
    c.stock.steel--;
  }
  const hungry = !provisioned(g, a) && (a.supply < 40 || c.stock.grain < 1);
  a.hunger = clamp(a.hunger + (hungry ? 12 : -20));
  const exposed =
    p.weather === 'Blizzard' &&
    !['Winter Forest', 'Deep Operations'].includes(a.trait) &&
    !p.sites.depot;
  const transitRest =
    !a.fighting && !!a.order && (maritime(a.order.mode) || a.order.mode === 'Rail');
  const steep =
    a.order && !transitRest && height[g.land[a.order.path[0]].terrain] > height[p.terrain];
  let strain =
    rest || transitRest
      ? rest
        ? -12
        : -6
      : a.order?.mode === 'Breakout'
        ? 12
        : a.order?.mode === 'Forced'
          ? 16
          : 4;
  if (!rest && !transitRest && (a.fighting || steep)) strain *= 2;
  if (a.hunger >= 50 && !rest && !transitRest) strain *= 2;
  if (a.trait === 'Methodical Preparation' || a.trait === 'Relentless Assault') strain *= 0.75;
  if (a.trait === 'Senior Strategist' || a.trait === 'Soldiers’ General')
    strain *= rest ? 1.2 : 0.8;
  if (exposed) strain += 6;
  if (a.fighting && a.stance === 'Assault') strain += 7;
  if (a.fighting && a.stance === 'Cautious') strain *= 0.7;
  if (a.fighting) strain *= combatRate(g);
  // Standard road columns bivouac overnight, arriving tired (~38%) rather than exhausted (>75%).
  if (
    !rest &&
    !a.fighting &&
    !a.order?.deployment &&
    (a.order?.mode === 'March' || a.order?.mode === 'Motorized') &&
    a.supply >= 40 &&
    !exposed &&
    strain > 0 &&
    a.fatigue >= 30
  ) {
    strain = Math.max(0, Math.min(strain, (40 - a.fatigue) * 0.3));
  }
  // These columns already accumulated strain or recovered during hourly movement.
  const hourly = !a.fighting && (a.order?.resting || (a.order?.mode === 'Forced' && !rest));
  if (!hourly) a.fatigue = clamp(a.fatigue + strain);
  let morale =
    ((rest && !a.order?.resting) || transitRest) && a.supply >= 40
      ? a.trait === 'Senior Strategist' || a.trait === 'Soldiers’ General'
        ? 6
        : 5
      : !a.fighting && !hungry && !a.pocket && !exposed && a.morale < 92
        ? 3
        : 0;
  if (hungry) morale -= a.trait === 'Steady Morale' ? 2 : 4;
  if (a.pocket && !provisioned(g, a)) morale -= a.trait === 'Pocket Holdout' ? 2 : 4;
  // On a fed road march fatigue costs time. Loss of cohesion comes from combat,
  // isolation, hunger or exposure without shelter, not simply walking for days.
  if ((a.fatigue > 75 || exposed) && (a.fighting || hungry))
    morale -= 5 * (a.fighting ? combatRate(g) : 1);
  if (a.coverUntil > g.hour) morale += 3;
  if (
    g.armies.some(
      (b) => b.nation === a.nation && b.trait === 'Mobile Vanguard' && km(g.land[b.at], p) < 165,
    )
  )
    morale += 1;
  const floor = !a.fighting && a.supply >= 40 && !hungry ? 35 : 0;
  a.morale = Math.max(floor, clamp(a.morale + morale));
  if (a.hunger > 70 || (exposed && !(g.pace === 'Long' && rest && a.supply >= 40)))
    a.troops = Math.floor(a.troops * (a.trait === 'Harsh Terrain March' ? 0.995 : 0.991));
  if (rest && !a.order?.resting) {
    const priority = fieldPriority(g, a);
    if (a.dug > 0 || priority === 'defense') a.dug = Math.min(5, a.dug + 1);
    if (priority === 'refit') a.equipment = clamp(a.equipment + 2);
  }
}
