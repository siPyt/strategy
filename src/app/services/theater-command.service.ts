import {
  Army,
  Fleet,
  Game,
  Mode,
  Province,
  Sector,
  TheaterId,
  TheaterPosture,
  armyOf,
  atWar,
  fleetsOf,
  friendly,
  km,
  report,
  theaterIds,
} from '../models/game.types';
import { authorized } from './campaign-rules';
import { available, reinforce } from './economy.service';
import { assign, route } from './logistics.service';
import { seaRoute } from './sea.service';

export interface TheaterMeta {
  id: TheaterId;
  name: string;
  short: string;
  region: string;
}

export const THEATERS: Record<TheaterId, TheaterMeta> = {
  'west-europe': {
    id: 'west-europe',
    name: 'Western Europe',
    short: 'W. Europe',
    region: 'Britain, France, Germany, Low Countries, Scandinavia & Atlantic',
  },
  'east-europe': {
    id: 'east-europe',
    name: 'Eastern Europe',
    short: 'E. Europe',
    region: 'Poland, Baltics, Finland, Balkans & Western USSR',
  },
  'med-africa': {
    id: 'med-africa',
    name: 'Med & Africa',
    short: 'Med & Africa',
    region: 'Italy, Greece, North Africa, Suez, Middle East & Africa',
  },
  asia: {
    id: 'asia',
    name: 'Continental Asia',
    short: 'Asia',
    region: 'China, Manchuria, India, Burma, Malaya & Siberia',
  },
  pacific: {
    id: 'pacific',
    name: 'Pacific Ocean',
    short: 'Pacific',
    region: 'Japan, Philippines, East Indies, Australia & Pacific Islands',
  },
  americas: {
    id: 'americas',
    name: 'The Americas',
    short: 'Americas',
    region: 'United States, Canada, Caribbean & Latin America',
  },
};

const eastCores = new Set(['PL', 'FI', 'EE', 'LV', 'LT', 'HU', 'RO', 'BG', 'YU', 'SU', 'CS']);
const medCores = new Set(['IT', 'GR', 'EG', 'TR', 'IR', 'IQ', 'SA', 'ET', 'ZA']);
const pacificCores = new Set(['JP', 'PH', 'AU', 'NZ']);

/** Classifies any world map sector into one of six historical WWII strategic theaters. */
export function sectorTheater(p: Sector): TheaterId {
  const lon = p.lon ?? 10;
  const lat = p.lat ?? 50;
  // Central & South Pacific across the date line (Hawaii, Midway, Polynesia, Aleutians).
  if (lon < -135 && (lat < 46 || !['US', 'CA'].includes(p.core))) return 'pacific';
  if (lon < -26) return 'americas';
  if (pacificCores.has(p.core)) return 'pacific';
  // Dutch East Indies, New Guinea & Western Pacific islands.
  if ((lon >= 95 && lat <= 7 && p.core === 'NL') || lon >= 136) return 'pacific';
  if (lon >= 120 && lat < 26 && p.coast && p.core !== 'CN' && p.core !== 'GB' && p.core !== 'FR')
    return 'pacific';
  if (lon >= 62) {
    if (medCores.has(p.core) && lon < 64) return 'med-africa';
    return 'asia';
  }
  if (lat < 37.5 || medCores.has(p.core)) return 'med-africa';
  if (eastCores.has(p.core) || lon >= 19.5) return 'east-europe';
  return 'west-europe';
}

/** Effective command posture for a player army ('manual' | 'defend' | 'advance'). */
export function armyPosture(g: Game, a: Army): TheaterPosture {
  if (a.nation !== g.player) return 'advance';
  // Never hijack an active Hold Front line or a Grand Operation axis unless explicitly set auto.
  if (!a.auto && (a.front || a.post || a.order?.schedule?.operation)) return 'manual';
  const t = sectorTheater(g.land[a.at]);
  const theaterMode = g.ops.theaterAI?.[t] ?? 'manual';
  if (a.auto) {
    if (theaterMode !== 'manual') return theaterMode;
    const c = g.countries[g.player];
    const hasOffensive = c.invasions.some((id) => c.wars.includes(id));
    return hasOffensive ? 'advance' : 'defend';
  }
  return theaterMode;
}

/** True when a player fleet is under Admiralty AI control. */
export function fleetDelegated(g: Game, f: Fleet): boolean {
  if (f.nation !== g.player) return true;
  if (f.auto || g.ops.autoNavy) return true;
  const p = g.land[f.at];
  if (!p) return false;
  return (g.ops.theaterAI?.[sectorTheater(p)] ?? 'manual') !== 'manual';
}

export interface TheaterSummary {
  id: TheaterId;
  name: string;
  short: string;
  region: string;
  posture: TheaterPosture;
  focused: boolean;
  armies: Army[];
  fleets: Fleet[];
  idleCount: number;
  battleCount: number;
  alertCount: number;
  focusPoints: Province[];
  hostileTargets: Province[];
}

/** Primary theater for a nation (where its capital or largest concentration of armies sits). */
export function primaryTheater(g: Game, nationId = g.player): TheaterId {
  const c = g.countries[nationId];
  const cap = c && g.land[c.capital];
  const armies = armyOf(g, nationId);
  if (!armies.length) return cap ? sectorTheater(cap) : 'west-europe';
  const counts = new Map<TheaterId, number>();
  for (const a of armies) {
    const t = sectorTheater(g.land[a.at]);
    counts.set(t, (counts.get(t) ?? 0) + a.troops);
  }
  if (cap && counts.has(sectorTheater(cap))) {
    const ct = sectorTheater(cap);
    counts.set(ct, (counts.get(ct) ?? 0) + 150000);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/** Live summaries of every theater where the player has forces, threatened territory or battles. */
export function activeTheaters(g: Game): TheaterSummary[] {
  const playerArmies = armyOf(g, g.player);
  const playerFleets = fleetsOf(g, g.player);
  const engagedBattles = g.ops.battles.filter((b) => b.result === 'Engaged');
  const out: TheaterSummary[] = [];

  for (const id of theaterIds) {
    const meta = THEATERS[id];
    const armies = playerArmies.filter((a) => sectorTheater(g.land[a.at]) === id);
    const fleets = playerFleets.filter((f) => g.land[f.at] && sectorTheater(g.land[f.at]) === id);
    const battles = engagedBattles.filter(
      (b) => g.land[b.place] && sectorTheater(g.land[b.place]) === id,
    );
    const ownedFronts = Object.values(g.land).filter(
      (p) =>
        p.owner === g.player &&
        sectorTheater(p) === id &&
        p.links.some((k) => atWar(g, g.player, g.land[k].owner)),
    );
    const posture = g.ops.theaterAI?.[id] ?? 'manual';
    const focused = g.ops.focusTheater === id;
    if (
      !armies.length &&
      !fleets.length &&
      !battles.length &&
      !ownedFronts.length &&
      posture === 'manual' &&
      !focused
    ) {
      continue;
    }

    const pointSet = new Set<Province>();
    for (const a of armies) pointSet.add(g.land[a.at]);
    for (const f of fleets) if (g.land[f.at]) pointSet.add(g.land[f.at]);
    for (const b of battles) if (g.land[b.place]) pointSet.add(g.land[b.place]);
    for (const p of ownedFronts.slice(0, 6)) pointSet.add(p);
    if (!pointSet.size) {
      const anyOwned = Object.values(g.land).find(
        (p) => p.owner === g.player && sectorTheater(p) === id,
      );
      if (anyOwned) pointSet.add(anyOwned);
    }

    const hostileSet = new Set<Province>();
    for (const a of armies) {
      const p = g.land[a.at];
      for (const k of p.links) {
        const q = g.land[k];
        if (q && atWar(g, g.player, q.owner)) hostileSet.add(q);
      }
    }
    for (const p of ownedFronts) {
      for (const k of p.links) {
        const q = g.land[k];
        if (q && atWar(g, g.player, q.owner)) hostileSet.add(q);
      }
    }

    const idleCount = armies.filter((a) => !a.order && !a.fighting && !a.assembling).length;
    const alertCount = armies.filter((a) => !a.supply || (a.fighting && a.morale < 45)).length;

    out.push({
      id,
      name: meta.name,
      short: meta.short,
      region: meta.region,
      posture,
      focused,
      armies,
      fleets,
      idleCount,
      battleCount: battles.length,
      alertCount,
      focusPoints: [...pointSet],
      hostileTargets: [...hostileSet].sort((a, b) => a.name.localeCompare(b.name)),
    });
  }
  return out;
}

/** Sets a single theater's command posture ('manual' | 'defend' | 'advance'). */
export function setTheaterPosture(g: Game, id: TheaterId, posture: TheaterPosture) {
  g.ops.theaterAI ??= {};
  g.ops.theaterAI[id] = posture;
  if (posture !== 'manual' && g.ops.focusTheater === id) g.ops.focusTheater = undefined;
  if (posture === 'manual') {
    // Clear stale AI intent badges on armies in this theater unless individually auto.
    for (const a of armyOf(g, g.player)) {
      if (!a.auto && sectorTheater(g.land[a.at]) === id) a.intent = undefined;
    }
  }
}

/**
 * Focus Mode: keeps one chosen theater under personal manual command while AI Staff
 * automatically defends (or advances in) all other theaters across the globe.
 */
export function focusOnTheater(
  g: Game,
  focus: TheaterId | undefined,
  otherPosture: 'defend' | 'advance' = 'defend',
) {
  g.ops.focusTheater = focus;
  g.ops.theaterAI ??= {};
  if (!focus) {
    g.ops.theaterAI = {};
    for (const a of armyOf(g, g.player)) if (!a.auto) a.intent = undefined;
    report(g, 'Global manual command restored across all theaters.');
    return;
  }
  for (const id of theaterIds) {
    g.ops.theaterAI[id] = id === focus ? 'manual' : otherPosture;
  }
  for (const a of armyOf(g, g.player)) {
    if (!a.auto && sectorTheater(g.land[a.at]) === focus) a.intent = undefined;
  }
  report(
    g,
    `Focused on ${THEATERS[focus].name}. AI Staff now manages other theaters (${otherPosture === 'advance' ? 'AI Advance' : 'AI Defend'}).`,
  );
}

/** Batch-entrenches all idle, non-fighting player armies in a theater in one click. */
export function entrenchTheater(g: Game, id: TheaterId): number {
  let count = 0;
  for (const a of armyOf(g, g.player)) {
    if (sectorTheater(g.land[a.at]) !== id) continue;
    if (a.order || a.fighting || a.assembling) continue;
    a.dug = Math.max(1, a.dug);
    count++;
  }
  if (count) report(g, `${count} commands entrenching across ${THEATERS[id].name}.`);
  return count;
}

/**
 * Orders up to `limit` ready player armies in or bordering a theater to converge on a
 * hostile objective simultaneously—eliminating repetitive multi-army clicking.
 */
export function convergeTheaterAttack(g: Game, id: TheaterId, target: string, limit = 3): number {
  const dest = g.land[target];
  if (!dest || !atWar(g, g.player, dest.owner)) return 0;
  const c = g.countries[g.player];
  if (!authorized(g, c, dest)) {
    c.invasions = [...new Set([...c.invasions, dest.owner])];
  }
  const candidates = armyOf(g, g.player)
    .filter((a) => {
      if (a.at === target || a.fighting || a.assembling || a.supply < 35 || a.morale < 40)
        return false;
      if (a.order && !a.order.schedule?.waiting) return false;
      return sectorTheater(g.land[a.at]) === id || g.land[a.at].links.includes(target);
    })
    .sort((a, b) => km(g.land[a.at], dest) - km(g.land[b.at], dest));

  let sent = 0;
  for (const a of candidates) {
    if (sent >= limit) break;
    const origin = g.land[a.at];
    const landPath = route(g, g.player, a.at, target, false, a, 'March');
    let mode: Mode = a.armor && c.stock.oil > 25 ? 'Motorized' : 'March';
    if (!landPath.length) {
      if (origin.sites.port > 0 && dest.coast && seaRoute(g, g.player, a.at, target)) {
        mode = 'Transport';
      } else continue;
    }
    a.auto = false;
    if (!assign(g, a, target, mode)) {
      sent++;
    }
  }
  if (sent) {
    report(
      g,
      `${sent} ${sent === 1 ? 'command' : 'commands'} converging on ${target} (${THEATERS[id].short}).`,
    );
  }
  return sent;
}

/**
 * Ranks player commands needing human attention in urgency order:
 * 1. Encircled / unsupplied armies
 * 2. Active battles with low morale (<55%)
 * 3. Idle manual armies on an active war frontier
 * 4. Any remaining idle manual armies
 */
export function priorityQueue(g: Game): Army[] {
  const units = armyOf(g, g.player);
  const score = (a: Army): number => {
    if (!a.supply) return 1000 - a.pocket;
    if (a.fighting && a.morale < 55) return 800 - a.morale;
    if (armyPosture(g, a) !== 'manual') return -1;
    const idle = !a.order && !a.fighting && !a.assembling;
    if (!idle) return -1;
    const onFront = g.land[a.at].links.some((k) => atWar(g, g.player, g.land[k].owner));
    return onFront ? 500 + a.troops / 10000 : 200 + a.troops / 10000;
  };
  return units
    .map((a) => ({ a, s: score(a) }))
    .filter((x) => x.s >= 0)
    .sort((l, r) => r.s - l.s)
    .map((x) => x.a);
}

/**
 * Quartermaster AI: once per day, automatically reinforces the most depleted resting,
 * supplied player army when reserves (>= 50k), steel (>= 60) and free IC (>= 20) allow.
 */
export function autoReinforcePlayer(g: Game) {
  if (!g.ops.autoReinforce) return;
  const c = g.countries[g.player];
  if (!c || c.defeated) return;
  while (c.stock.steel >= 60 && c.reserve >= 50000 && available(g, c) >= 20) {
    const target = armyOf(g, g.player)
      .filter(
        (a) =>
          !a.order &&
            !a.field &&
            !a.watch &&
          !a.fighting &&
          !a.assembling &&
          a.supply >= 55 &&
          (a.troops < a.strength * 0.85 || a.equipment < 82),
      )
      .sort((a, b) => a.troops / a.strength - b.troops / b.strength)[0];
    if (!target) break;
    if (reinforce(g, target)) break;
  }
}
