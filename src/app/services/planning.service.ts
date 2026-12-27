import {
  Army,
  Country,
  Game,
  Province,
  armyOf,
  atWar,
  friendly,
  height,
  km,
} from '../models/game.types';
import {
  assign,
  route,
  travelHours,
  hoursLeft,
  dailyFuel,
  congestion,
  rationHours,
} from './logistics.service';
import { deployment, directions, frontage } from './battle.service';
import { authorized, canInvade, combatRate, supplyBase } from './campaign-rules';
import { reliefSectors } from './encirclement.service';
import { armyPosture, sectorTheater } from './theater-command.service';

export function posture(g: Game, c: Country) {
  if (!c.wars.length) return 'Neutral watch';
  if (
    Object.values(g.land).some(
      (p) => p.core === c.id && atWar(g, c.id, p.owner) && authorized(g, c, p),
    )
  )
    return 'Recover home territory';
  if (c.id === g.player)
    return c.invasions.some((id) => c.wars.includes(id))
      ? 'Offensive operations'
      : 'Territorial defense';
  if (c.wars.some((id) => canInvade(g, c, id)))
    return g.difficulty === 'Hard' ? 'Offensive operations' : 'Counterattack authorized';
  return 'Territorial defense';
}

function strength(a: Army) {
  return (
    a.troops *
    (a.morale / 100) *
    (0.5 + a.equipment / 200) *
    (1 - a.fatigue / 180) *
    (0.3 + a.supply * 0.007) *
    (a.armor ? 1.25 : 1)
  );
}

function hold(a: Army, intent: string) {
  a.intent = intent;
  a.dug = Math.max(a.dug, 1);
  a.stance = 'Cautious';
}

// The sector commander can request help only after contact. Enemy equipment,
// morale, reserves elsewhere and future orders are deliberately unavailable.
export function callReserves(g: Game, p: Province, attackers: Army[], defenders: Army[]) {
  const c = g.countries[p.owner];
  if (!c || c.defeated || !attackers.length) return;
  const isPlayer = c.id === g.player;
  if (
    isPlayer &&
    (g.ops.theaterAI?.[sectorTheater(p)] ?? 'manual') === 'manual' &&
    !armyOf(g, c.id).some((a) => a.auto)
  )
    return;
  // An orderly withdrawal can finish in the same hour as this request.
  const local = defenders.filter((a) => a.nation === c.id && a.at === p.name);
  if (!local.length) return;
  const units = armyOf(g, c.id);
  if (units.some((a) => a.order?.relief === p.name || a.order?.path.at(-1) === p.name)) return;
  const fronts = directions(attackers);
  const capacity = frontage(p, fronts);
  const columns = attackers.reduce((s, a) => s + a.troops * (a.armor ? 1.2 : 1), 0);
  const threat = Math.min(columns, capacity) * (fronts > 1 ? 1.35 : 1);
  const defending = local.reduce((s, a) => s + strength(a) * (1 + a.dug * 0.06), 0);
  const odds =
    threat /
    Math.max(
      1,
      Math.min(defending, capacity) * (1 + height[p.terrain] * 0.125 + p.sites.fort * 0.17),
    );
  const morale = Math.max(...local.map((a) => a.morale));
  if (odds < 0.85 && morale > 55) return;
  // Approximate morale loss per hour at the observed pressure. Reserve columns
  // that cannot get there in time protect the supply road behind the sector.
  const remaining =
    Math.max(0, morale - 15) /
    (combatRate(g) * (0.26 + 0.55 * Math.min(5, odds)) * (fronts > 1 ? 1.5 : 1));
  const candidates = units.filter((a) => {
    if (a.watch || a.field || (isPlayer && armyPosture(g, a) === 'manual')) return false;
    if (
      a.order ||
      a.assembling ||
      a.fighting ||
      a.at === p.name ||
      a.supply < 55 ||
      a.fatigue > 55 ||
      a.morale < 56 ||
      a.equipment < 40
    )
      return false;
    const spare = units.some((b) => b !== a && b.at === a.at && !b.order);
    if (!spare && (a.at === c.capital || g.land[a.at].sites.port)) return false;
    if (!spare && g.land[a.at].links.some((k) => atWar(g, c.id, g.land[k].owner))) return false;
    return true;
  });
  if (!candidates.length) return;
  const send = (goal: Province, limit: number) => {
    const choices = [];
    for (const a of candidates) {
      if (a.at === goal.name) continue;
      for (const mode of ['March', 'Motorized'] as const) {
        const path = route(g, c.id, a.at, goal.name, false, a, mode);
        if (
          !path.length ||
          path.some((k) => !friendly(g, c.id, g.land[k].owner) || (goal !== p && k === p.name))
        )
          continue;
        let from = g.land[a.at],
          hours = 0;
        for (const k of path) {
          const end = g.land[k];
          hours += hoursLeft(
            travelHours(g, a, end, mode, from),
            a.fatigue,
            congestion(g, a, from.name, k),
            a.supply,
          );
          from = end;
        }
        if (hours > limit) continue;
        const fuel = mode === 'Motorized' ? (hours * dailyFuel(a)) / 24 : 0;
        if (fuel && c.stock.oil < fuel + 10) continue;
        const score = Math.min(strength(a), threat) / (hours + 24 + fuel * 3);
        choices.push({ a, mode, score });
      }
    }
    for (const { a, mode } of choices.sort((l, r) => r.score - l.score)) {
      if (assign(g, a, goal.name, mode)) continue;
      a.order!.relief = p.name;
      a.intent = goal === p ? 'Relieve ' + p.name : 'Cover the road behind ' + p.name;
      a.stance = 'Cautious';
      return true;
    }
    return false;
  };
  if (send(p, remaining) || p.name === c.capital) return;
  const back = route(g, c.id, p.name, c.capital)[0];
  if (
    !back ||
    g.land[back].owner !== c.id ||
    units.some((a) => a.at === back || a.order?.path.at(-1) === back)
  )
    return;
  send(g.land[back], remaining + 96);
}

// Commanders only estimate opposition at friendly frontiers and in direct contact.
// Defense and liberation never silently become authority to invade another state.
export function plan(g: Game, c: Country) {
  const isPlayer = c.id === g.player;
  if (c.defeated) return;
  const units = armyOf(g, c.id);
  if (isPlayer) {
    if (!units.some((a) => armyPosture(g, a) !== 'manual')) return;
  } else if (!c.wars.length) return;
  const sectors = Object.values(g.land);
  const base = supplyBase(g, c);
  const home = sectors.filter((p) => p.core === c.id);
  const occupied = home.filter((p) => atWar(g, c.id, p.owner));
  const pressure = new Map<string, number>();
  for (const foe of g.armies) {
    if (!atWar(g, c.id, foe.nation)) continue;
    const at = g.land[foe.at];
    if (
      at.owner !== c.id &&
      !at.links.some((k) => g.land[k].owner === c.id || units.some((a) => a.at === k))
    )
      continue;
    pressure.set(foe.at, (pressure.get(foe.at) ?? 0) + strength(foe));
  }
  const threat = (p: Province) => p.links.reduce((sum, k) => sum + (pressure.get(k) ?? 0), 0);
  const vital = (p: Province) =>
    p.name === c.capital
      ? 6
      : p.name === c.headquarters?.at
        ? 4
        : p.sites.port || p.sites.depot
          ? 2
          : 1;
  const front = sectors.filter(
    (p) => atWar(g, c.id, p.owner) && p.links.some((k) => friendly(g, c.id, g.land[k].owner)),
  );
  const underAttack = sectors.filter((p) => p.owner === c.id && threat(p) > 0);
  const reliefTargets = new Map<string, Army>();
  if (g.difficulty !== 'Easy')
    for (const trapped of units.filter((a) => !a.supply)) {
      for (const q of reliefSectors(g, trapped)) {
        if (!authorized(g, c, q)) continue;
        const prev = reliefTargets.get(q.name);
        if (!prev || rationHours(g, trapped) < rationHours(g, prev))
          reliefTargets.set(q.name, trapped);
      }
    }
  for (const a of units) {
    const stance = isPlayer ? armyPosture(g, a) : 'advance';
    if (stance === 'manual') continue;
    if (a.order || a.fighting || a.assembling || a.watch || a.field) continue;
    const p = g.land[a.at];
    if (!c.wars.length) {
      hold(a, 'AI Staff · Garrison watch');
      continue;
    }
    const move = (q: Province, intent: string) => {
      if (assign(g, a, q.name, a.armor && c.stock.oil > 35 ? 'Motorized' : 'March')) return false;
      a.intent = isPlayer ? 'AI Staff · ' + intent : intent;
      a.stance = 'Balanced';
      return true;
    };
    if (a.supply === 0) {
      const escape = p.links
        .map((k) => g.land[k])
        .find(
          (q) =>
            friendly(g, c.id, q.owner) && (q.name === base || route(g, c.id, q.name, base).length),
        );
      if (escape && move(escape, 'Break isolation')) continue;
      if (
        p.sites.port &&
        home.some(
          (q) => q.owner === c.id && q.sites.port && q !== p && !assign(g, a, q.name, 'Evacuate'),
        )
      ) {
        a.intent = 'Emergency evacuation';
        continue;
      }
      // A surrounded command may try a weak point only if the rules permit
      // attacking the occupier and a single victory would reopen supply.
      if (g.difficulty !== 'Easy' && a.morale >= 35 && a.fatigue < 80) {
        const relief = p.links
          .filter((k) => reliefTargets.get(k) === a)
          .map((k) => g.land[k])
          .filter(
            (q) =>
              authorized(g, c, q) &&
              p.links.includes(q.name) &&
              (pressure.get(q.name) ?? 0) * 1.25 < strength(a),
          )
          .sort((l, r) => (pressure.get(l.name) ?? 0) - (pressure.get(r.name) ?? 0));
        if (relief.length) {
          const q = relief[0];
          const hours = (mode: 'March' | 'Breakout') =>
            hoursLeft(
              travelHours(g, a, q, mode),
              a.fatigue,
              congestion(g, a, a.at, q.name),
              a.supply,
            );
          const left = rationHours(g, a);
          if (
            !a.armor &&
            hours('March') >= left &&
            hours('Breakout') < left &&
            !pressure.has(q.name) &&
            !assign(g, a, q.name, 'Breakout')
          ) {
            a.intent = 'Break out toward ' + q.name;
            continue;
          }
          if (move(q, 'Break out toward ' + q.name)) continue;
        }
      }
      hold(a, 'Hold the pocket');
      continue;
    }
    if (a.supply < 40 || a.fatigue > 60 || a.morale < 48 || a.equipment < 30) {
      hold(a, 'Rest and refit');
      continue;
    }
    if (
      !isPlayer &&
      g.ops.council &&
      g.difficulty !== 'Easy' &&
      p.owner === c.id &&
      p.damage > 20 &&
      c.stock.steel >= 40 &&
      a.troops >= 5000 &&
      (a.supply < 80 || p.sites.depot || p.sites.port) &&
      !units.some((b) => b.field?.kind === 'repair' && b.at === p.name)
    ) {
      a.field = { kind: 'repair', site: p.name, worked: 0 };
      hold(a, 'Restore rail access');
      continue;
    }
    const isGuard =
      p.name === base &&
      units.length > 1 &&
      !units.some((b) => b !== a && b.at === p.name && !b.order);
    if (isGuard) {
      hold(a, 'Protect the capital');
      continue;
    }
    const available = strength(a);
    // Long campaigns stage a new offensive column at most once a fortnight.
    // Friendly relief and liberation of home ground need no preparation.
    const ready = g.pace === 'Standard' || (c.nextOffensive ?? 0) <= g.hour;
    const priorities =
      stance === 'defend'
        ? front.filter(
            (q) =>
              authorized(g, c, q) &&
              (q.core === c.id || reliefTargets.has(q.name)) &&
              (!isPlayer || km(p, q) < 1600),
          )
        : front.filter(
            (q) =>
              authorized(g, c, q) &&
              (q.core === c.id || (ready && !occupied.length)) &&
              (!isPlayer || km(p, q) < 2200),
          );
    const value = (q: Province) => {
      const defending =
        (pressure.get(q.name) ?? 0) * (1 + height[q.terrain] * 0.125 + q.sites.fort * 0.17);
      const joining = units.filter((b) => b.order?.path.at(-1) === q.name);
      const committed = joining.reduce((s, b) => s + strength(b), 0);
      // Weigh known terrain, staff, fuel, weapons and supporting columns before
      // ordering an assault. Enemy reserves outside the frontier remain unknown.
      const columns = [a, ...joining];
      const assault = deployment(g, columns, q, true, directions(columns));
      const homeDefense = q.core === c.id;
      if (
        committed > defending * 1.3 + 20000 ||
        assault.power < defending * (homeDefense ? 0.85 : 1.18)
      )
        return -Infinity;
      if (!homeDefense && a.supply < 55) return -Infinity;
      if (threat(p) > available * 1.5 && !p.links.includes(q.name)) return -Infinity;
      const river = p.crossings[q.name] ? 45 : 0;
      const converging = units.some(
        (b) =>
          b !== a &&
          b.at !== a.at &&
          (b.order?.path.at(-1) === q.name || (b.fighting && b.order?.path[0] === q.name)),
      )
        ? 95
        : 0;
      return (
        (q.name === g.countries[q.owner].capital ? 220 : 0) +
        (q.name === g.countries[q.owner].headquarters?.at && p.links.includes(q.name) ? 95 : 0) +
        (assault.combined > 1 ? 65 : 0) +
        (reliefTargets.has(q.name) ? 500 : 0) +
        (homeDefense ? 480 : 0) +
        (p.links.includes(q.name) && g.countries[q.owner].express?.path.includes(q.name)
          ? 110
          : 0) +
        converging +
        (q.sites.depot ? 45 : 0) +
        (q.sites.port ? 65 : 0) +
        q.links.filter((k) => g.land[k].owner === c.id).length * 22 -
        km(p, q) * 0.65 -
        river -
        height[q.terrain] * 34 -
        (defending / Math.max(1, assault.power)) * 120
      );
    };
    const candidates = priorities
      .map((q) => ({ q, score: value(q) }))
      .filter((v) => Number.isFinite(v.score))
      .sort((a, b) => b.score - a.score);
    const chosen = candidates.find(({ q }) =>
      move(
        q,
        reliefTargets.has(q.name)
          ? 'Relieve ' + reliefTargets.get(q.name)!.at + ' through ' + q.name
          : q.core === c.id
            ? 'Recover ' + q.name
            : 'Advance on ' + q.name,
      ),
    );
    if (chosen) {
      if (chosen.q.core !== c.id) c.nextOffensive = g.hour + 14 * 24;
      continue;
    }
    if (p.owner === c.id && threat(p) > 0) {
      hold(a, 'Screen the frontier');
      continue;
    }
    const reinforce = underAttack
      .filter(
        (q) =>
          q !== p &&
          (!isPlayer || sectorTheater(q) === sectorTheater(p) || km(p, q) < 1200) &&
          !units.some((b) => b.at === q.name || b.order?.path.at(-1) === q.name),
      )
      .sort(
        (l, r) =>
          (threat(r) * vital(r)) / (km(p, r) + 100) - (threat(l) * vital(l)) / (km(p, l) + 100),
      );
    if (reinforce.some((q) => move(q, 'Reinforce the frontier'))) continue;
    // Amphibious action needs a declared offensive, fuel and a coastal objective.
    if (
      stance === 'advance' &&
      ready &&
      p.sites.port &&
      c.stock.oil > 50 &&
      !occupied.length &&
      !priorities.length
    ) {
      const landing = sectors
        .filter(
          (q) =>
            q.sites.port &&
            canInvade(g, c, q.owner) &&
            (!isPlayer || sectorTheater(q) === sectorTheater(p) || km(p, q) < 2400),
        )
        .sort((a, b) => km(p, a) - km(p, b))[0];
      if (landing && !assign(g, a, landing.name, 'Transport')) {
        a.intent = isPlayer ? 'AI Staff · Establish a beachhead' : 'Establish a beachhead';
        c.nextOffensive = g.hour + 14 * 24;
        continue;
      }
    }
    hold(a, isPlayer ? 'AI Staff · Hold in reserve' : 'Hold in reserve');
  }
}
