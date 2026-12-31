import { Army, Game, Mode, CombatBreakdown, atWar, height } from '../models/game.types';
import { retaliationWarning } from './campaign-rules';
import {
  checkRoute,
  travelHours,
  maritime,
  trace,
  dailyFuel,
  dailyCondition,
  progressPerHour,
  marchRest,
  congestion,
  rationHours,
  convoyDistance,
} from './logistics.service';
import { road } from './geography.service';
import { observation, visible } from './recon.service';
import { deployment } from './battle.service';

export interface Leg {
  key: string;
  km: number;
  hours: number;
  peak: number;
  river: string;
  grade: number;
  elevations: number[];
  weather: string;
  traffic: boolean;
}
export interface Estimate {
  mode: Mode;
  contactMode: Mode;
  onFootAfter?: number;
  fuelUsed: number;
  condition: Pick<
    Army,
    'troops' | 'equipment' | 'training' | 'hunger' | 'pocket' | 'fatigue' | 'morale'
  >;
  target: string;
  via: string;
  legs: Leg[];
  path: string[];
  fuel: number;
  coal: number;
  distance: number;
  hours: number;
  warnings: string[];
  fatigue: number;
  morale: number;
  restHours: number;
  approachSupply: number;
  breakdown: CombatBreakdown;
  opposition: number;
  defenders: { name: string; commander: string; breakdown: CombatBreakdown; power: number }[];
  enemy: number;
  strength: number;
  ratio: number;
  observed: boolean;
  hostile: boolean;
  supply: number;
}

// Read-only staff estimate. Each leg uses the same road and travel time as the hourly engine.
export function estimate(
  g: Game,
  a: Army,
  target: string,
  mode: Mode,
  via = '',
): Estimate | string {
  const path = checkRoute(g, a, target, mode, via);
  if (typeof path === 'string') return path;
  // Retain the fuel required for a fully motorized trip, even when the
  // current stock would force part of this route to be covered on foot.
  const forecast = projectMarch(g, a, target, mode, via, path);
  if (mode !== 'Motorized' || forecast.fuelUsed <= g.countries[a.nation].stock.oil) return forecast;
  return projectMarch(g, a, target, mode, via, path, forecast.fuel);
}

// Forecast a dispatched reserve on its actual route, including the part of
// the current leg already travelled and any rest in progress.
export function remainingMarch(g: Game, a: Army) {
  const o = a.order!;
  const target = o.path.at(-1)!;
  const trip = projectMarch(g, a, target, o.mode, '', o.path, undefined, true);
  return o.mode === 'Motorized' && trip.fuelUsed > g.countries[a.nation].stock.oil
    ? projectMarch(g, a, target, o.mode, '', o.path, trip.fuel, true)
    : trip;
}

function projectMarch(
  g: Game,
  a: Army,
  target: string,
  mode: Mode,
  via: string,
  path: string[],
  requiredFuel?: number,
  continuing = false,
): Estimate {
  let travelMode = mode,
    fuelUsed = 0,
    onFootAfter: number | undefined;
  const dest = g.land[target],
    sea = maritime(mode),
    rail = mode === 'Rail';
  const legs: Leg[] = [],
    warnings = new Set<string>();
  let hours = 0,
    restHours = 0,
    distance = 0;
  // Forecast only our column. Weather, traffic, stock replenishment and enemy action
  // remain unknown. Keep training expenditure and condition changes off the live state.
  const projected: Army = { ...a, order: undefined, dug: 0, fighting: false };
  if (mode === 'Breakout') {
    projected.equipment = Math.floor(a.equipment / 2);
    warnings.add(
      'Abandon half the equipment on issue. Remaining equipment ' +
        projected.equipment +
        '%. Cancellation cannot recover it.',
    );
  }
  const c = g.countries[a.nation];
  const future: Game = {
    ...g,
    countries: { ...g.countries, [a.nation]: { ...c, stock: { ...c.stock } } },
    armies: g.armies.map((b) => (b === a ? projected : b)),
  };
  let from = g.land[a.at],
    approach = from;
  for (const key of path) {
    const p = g.land[key],
      profile = road(from, p);
    const traffic = congestion(g, a, from.name, key);
    projected.at = from.name;
    const current = continuing && !legs.length ? a.order : undefined;
    const order = (projected.order = {
      mode: travelMode,
      path: [key],
      progress: current?.progress ?? 0,
      elapsed: current?.elapsed ?? 0,
      resting: current?.resting,
      duration: travelHours(future, projected, p, travelMode),
    });
    projected.supply = trace(future, projected).supply;
    const started = future.hour;
    while (order.progress < 0.999999) {
      future.hour++;
      if (marchRest(future, projected)) restHours++;
      else {
        order.elapsed++;
        if (travelMode === 'Motorized') {
          const burn = dailyFuel(projected) / 24;
          if (requiredFuel !== undefined && c.stock.oil - fuelUsed < burn) {
            onFootAfter = future.hour - g.hour - 1;
            travelMode = order.mode = 'March';
          } else fuelUsed += burn;
        }
        if (!sea && !rail) order.duration = travelHours(future, projected, p, travelMode);
        order.progress += progressPerHour(projected, traffic);
      }
      if (order.progress >= 0.999999) break;
      if (future.hour === a.truckUntil) projected.supply = trace(future, projected).supply;
      if (future.hour % 24 === 0) {
        dailyCondition(future, projected);
        if (projected.morale < 15 || projected.pocket >= projected.reserveDays)
          warnings.add('This force risks breaking before arrival. Rest or restore supply first.');
      }
    }
    const duration = future.hour - started;
    const d = sea ? Math.round(convoyDistance(g, a.nation, from, p)) : profile.distance;
    if (traffic) warnings.add('Road congestion near ' + from.name + ' halves speed.');
    if (!sea && !rail && (p.weather === 'Blizzard' || p.weather === 'Mud'))
      warnings.add(p.weather + ' near ' + key + ' slows this route.');
    if (!rail && !sea && profile.river && a.bridgeUntil <= g.hour + hours && a.trait !== 'Sappers')
      warnings.add(profile.river + ' crossing · −20% speed. A pontoon train offsets the penalty.');
    legs.push({
      key,
      km: d,
      hours: duration,
      peak: sea ? 0 : Math.max(0, ...profile.elevations) || profile.summit,
      elevations: sea ? [] : profile.elevations,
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
  if (sea) fuelUsed = 24;
  const fuel = requiredFuel ?? Math.ceil(fuelUsed - 1e-8);
  future.countries[a.nation].stock.oil = Math.max(0, c.stock.oil - fuelUsed);
  const hostile = atWar(g, a.nation, dest.owner);
  const response = retaliationWarning(g, dest);
  if (response) warnings.add(response);
  const fatigue = Math.round(projected.fatigue);
  const morale = Math.round(projected.morale);
  if (morale < Math.round(a.morale)) {
    const cause =
      projected.supply === 0 ? 'Isolation' : projected.hunger ? 'Short rations' : 'Exposure';
    warnings.add(
      cause + ' may cost ' + (Math.round(a.morale) - morale) + ' morale before contact.',
    );
  }
  const observed = !!observation(g, dest);
  const contacts = g.armies.filter(
    (b) => b.at === target && atWar(g, a.nation, b.nation) && visible(g, b),
  );
  const enemy = contacts.reduce((sum, b) => sum + b.troops, 0);
  const assault = deployment(future, [projected], dest, true, 1, contacts);
  const strength = Math.round(assault.power);
  const defense = deployment(future, contacts, dest, false, 1, [projected]);
  const opposition = defense.power;
  const projectedLand = hostile
    ? { ...g.land, [target]: { ...dest, owner: a.nation, damage: 65 } }
    : g.land;
  const supply = trace(
    { ...future, land: projectedLand },
    { ...projected, at: target, order: undefined },
  ).supply;
  if (supply < 40) warnings.add('Projected supply is critical. Secure a depot or a relief route.');
  if (!a.supply && hours >= rationHours(g, a))
    warnings.add('No time for combat before rations run out. Airlift or outside relief is urgent.');
  if (fatigue > 75) warnings.add('Likely exhaustion. Speed and combat power will fall.');
  if (onFootAfter !== undefined)
    warnings.add(
      'At current stocks, fuel runs short after ' +
        onFootAfter +
        'h. The estimate includes marching the rest of the way. Driving the full route needs ' +
        fuel +
        ' fuel.',
    );
  if (hostile && !observed) warnings.add('No current observation. Enemy strength is unknown.');
  if (rail) warnings.add('No defense in transit. Allow 3 days to reassemble.');
  if (mode === 'Evacuate') warnings.add('Evacuation abandons 88% of heavy equipment.');
  if (hostile && height[dest.terrain] > height[approach.terrain])
    warnings.add('Uphill attack · weaker fire and double fatigue.');
  return {
    mode,
    contactMode: travelMode,
    onFootAfter,
    fuelUsed,
    condition: {
      troops: projected.troops,
      equipment: projected.equipment,
      training: projected.training,
      hunger: projected.hunger,
      pocket: projected.pocket,
      fatigue: projected.fatigue,
      morale: projected.morale,
    },
    target,
    via,
    legs,
    path,
    fuel,
    coal: rail ? 20 : 0,
    distance,
    hours,
    fatigue,
    morale,
    restHours,
    approachSupply: projected.supply,
    breakdown: assault.line[0].breakdown,
    opposition: Math.round(opposition),
    defenders: defense.line.map(({ a, breakdown, power }) => ({
      name: a.name,
      commander: a.commander,
      breakdown,
      power: Math.round(power),
    })),
    warnings: [...warnings],
    enemy,
    strength,
    ratio: opposition ? strength / opposition : 0,
    observed,
    hostile,
    supply,
  };
}
