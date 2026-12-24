import { Army, Game, Mode, atWar, km, clamp, height } from '../models/game.types';
import {
  checkRoute,
  travelHours,
  maritime,
  trace,
  dailyFuel,
  hoursLeft,
  congestion,
} from './logistics.service';
import { road } from './geography.service';
import { observation, visible } from './recon.service';
import { power } from './game-engine.service';

export interface Leg {
  key: string;
  km: number;
  hours: number;
  peak: number;
  river: string;
  grade: number;
  weather: string;
  traffic: boolean;
}
export interface Estimate {
  mode: Mode;
  target: string;
  legs: Leg[];
  path: string[];
  fuel: number;
  coal: number;
  distance: number;
  hours: number;
  warnings: string[];
  enemy: number;
  strength: number;
  ratio: number;
  observed: boolean;
  hostile: boolean;
  supply: number;
}

// Read-only staff estimate. Each leg uses the same road and travel time as the hourly engine.
export function estimate(g: Game, a: Army, target: string, mode: Mode): Estimate | string {
  const path = checkRoute(g, a, target, mode);
  if (typeof path === 'string') return path;
  const dest = g.land[target],
    sea = maritime(mode),
    rail = mode === 'Rail';
  const legs: Leg[] = [],
    warnings = new Set<string>();
  let hours = 0,
    distance = 0,
    fatigue = a.fatigue;
  let from = g.land[a.at],
    approach = from;
  for (const key of path) {
    const p = g.land[key],
      profile = road(from, p);
    const traffic = congestion(g, a, from.name, key);
    const base = travelHours({ ...g, hour: g.hour + hours }, a, p, mode, from);
    const duration = hoursLeft(base, fatigue, traffic, a.supply);
    const d = sea ? Math.round(km(p, from)) : profile.distance;
    const steep = height[p.terrain] > height[from.terrain];
    if (traffic) warnings.add('Road congestion near ' + from.name + ' halves speed.');
    if (p.weather === 'Blizzard' || p.weather === 'Mud')
      warnings.add(p.weather + ' near ' + key + ' slows this route.');
    if (!rail && !sea && profile.river && a.bridgeUntil <= g.hour + hours && a.trait !== 'Sappers')
      warnings.add(profile.river + ' crossing · −20% speed. A pontoon train offsets the penalty.');
    fatigue = clamp(fatigue + (duration / 24) * (mode === 'Forced' ? 16 : 4) * (steep ? 2 : 1));
    legs.push({
      key,
      km: d,
      hours: duration,
      peak: sea ? 0 : profile.summit,
      river: sea ? '' : profile.river,
      grade: sea ? 0 : profile.climb,
      weather: p.weather,
      traffic,
    });
    distance += d;
    hours += duration;
    approach = from;
    from = p;
  }
  const fuel = sea ? 24 : mode === 'Motorized' ? Math.ceil((hours / 24) * dailyFuel(a)) : 0;
  const hostile = atWar(g, a.nation, dest.owner);
  const projected = {
    ...a,
    at: approach.name,
    fatigue,
    dug: 0,
    order: { mode, path: [dest.name], duration: hours, progress: 1, elapsed: hours },
  };
  const future = { ...g, hour: g.hour + hours };
  const strength = Math.round(power(future, projected, dest, true));
  const observed = !!observation(g, dest);
  const contacts = g.armies.filter(
    (b) => b.at === target && atWar(g, a.nation, b.nation) && visible(g, b),
  );
  const enemy = contacts.reduce((sum, b) => sum + b.troops, 0);
  const opposition = contacts.reduce((sum, b) => sum + power(future, b, dest, false), 0);
  const projectedLand = hostile
    ? { ...g.land, [target]: { ...dest, owner: a.nation, damage: 65 } }
    : g.land;
  const supply = trace(
    { ...future, land: projectedLand },
    { ...projected, at: target, order: undefined },
  ).supply;
  if (supply < 40) warnings.add('Projected supply is critical. Secure a depot or a relief route.');
  if (fatigue > 75) warnings.add('Likely exhaustion. Speed and combat power will fall.');
  if (fuel > g.countries[a.nation].stock.oil)
    warnings.add('Fuel reserves may run out before arrival.');
  if (hostile && !observed) warnings.add('No current observation. Enemy strength is unknown.');
  if (rail) warnings.add('No defense in transit. Allow 3 days to reassemble.');
  if (mode === 'Evacuate') warnings.add('Evacuation abandons 88% of heavy equipment.');
  if (hostile && height[dest.terrain] > height[approach.terrain])
    warnings.add('Uphill attack · weaker fire and double fatigue.');
  return {
    mode,
    target,
    legs,
    path,
    fuel,
    coal: rail ? 20 : 0,
    distance,
    hours,
    warnings: [...warnings],
    enemy,
    strength,
    ratio: opposition ? strength / opposition : 0,
    observed,
    hostile,
    supply,
  };
}
