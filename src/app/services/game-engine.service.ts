import {
  Army,
  Atlas,
  Country,
  Game,
  Province,
  armyOf,
  atWar,
  chance,
  clamp,
  dateCode,
  friendly,
  height,
  km,
  report,
  tech,
  wolf,
} from '../models/game.types';
import { initialState } from './game-data.service';
import {
  assign,
  dailyCondition,
  maritime,
  refreshSupply,
  travelHours,
  progressPerHour,
  dailyFuel,
  congestion,
} from './logistics.service';
import { economy } from './economy.service';
import { momentum, peace } from './diplomacy.service';
import { weather } from './weather.service';
import { plan, authorized } from './planning.service';
import { recordContacts } from './recon.service';
import { resolveObjectives } from './operations.service';
import { encounter, finishBattle, closeReports, updateForces } from './battle.service';

export function campaign(atlas: Atlas, player = 'DE') {
  const g = initialState(atlas, player);
  // Standing orders can be changed before the first hour passes.
  for (const [index, dest] of [
    'Częstochowa',
    'Mława',
    'Bydgoszcz',
    'Katowice',
    'Poznań',
  ].entries()) {
    const a = g.armies[index];
    assign(g, a, dest, a.armor ? 'Motorized' : 'March');
  }
  refreshSupply(g);
  economy(g, false);
  recordContacts(g);
  return g;
}

export function surrender(g: Game, a: Army, victor?: string) {
  if (!g.armies.includes(a)) return;
  const c = g.countries[a.nation];
  const share =
    a.troops /
    Math.max(
      1,
      armyOf(g, c.id).reduce((n, b) => n + b.troops, 0),
    );
  c.pows += a.troops;
  c.cadre = clamp(c.cadre - 75 * share);
  c.support = clamp(c.support - 72 * share);
  if (!a.attachment && !c.captured.includes(a.commander)) c.captured.push(a.commander);
  g.armies.splice(g.armies.indexOf(a), 1);
  for (const b of armyOf(g, c.id)) b.morale = clamp(b.morale - share * 30);
  const captor =
    victor ??
    a.captor ??
    g.land[a.at].links.map((k) => g.land[k].owner).find((id) => atWar(g, c.id, id)) ??
    c.wars[0];
  if (captor && atWar(g, c.id, captor)) {
    if (captor === g.player) g.ops.captured += a.troops;
    g.countries[captor].stock.steel += a.equipment * 0.25;
    momentum(g, captor, Math.round(share * 22));
  }
  if (c.id === g.player || captor === g.player)
    report(
      g,
      a.name +
        ' surrenders at ' +
        a.at +
        '. ' +
        a.commander +
        ' captured. ' +
        c.name +
        ' loses ' +
        Math.round(share * 72) +
        ' support.',
      true,
    );
  if (share >= 0.3)
    report(g, 'Cabinet crisis in ' + c.name + ' after catastrophic field losses.', true);
}

function retreat(g: Game, a: Army, victor?: string) {
  const start = g.land[a.at],
    c = g.countries[a.nation];
  const exits = (p: Province) =>
    p.links
      .filter(
        (k) =>
          friendly(g, c.id, g.land[k].owner) &&
          !g.armies.some((b) => b.order?.path[0] === k && atWar(g, c.id, b.nation)),
      )
      .sort((u, v) => km(g.land[u], g.land[c.capital]) - km(g.land[v], g.land[c.capital]));
  const first = exits(start)[0];
  if (!first || a.supply === 0 || a.troops < Math.min(1000, a.strength * 0.1)) {
    surrender(g, a, victor);
    return;
  }
  a.at = exits(g.land[first]).find((k) => k !== start.name) ?? first;
  a.order = undefined;
  a.morale = a.trait === 'Ordered Withdrawal' ? 47 : 32;
  a.assembling = 2;
  a.dug = 0;
  if (c.id === g.player) report(g, a.name + ' routed to ' + a.at + '.', true);
}

export function power(g: Game, a: Army, target: Province, attack: boolean, flanks = 1) {
  const d = dateCode(g),
    c = g.countries[a.nation],
    from = g.land[a.at];
  let result = a.troops * (0.3 + (0.7 * a.morale) / 100) * (0.25 + (0.75 * a.equipment) / 100);
  result *= 1 + Math.min(100, a.experience) * 0.0018;
  if (a.supportUntil > g.hour) result *= 1.25;
  if (a.coverUntil > g.hour && target.weather === 'Clear') result *= 1.15;
  if (a.stance === 'Cautious') result *= attack ? 0.82 : 1.12;
  if (a.stance === 'Assault') result *= attack ? 1.2 : 0.88;
  if (a.armor) {
    result *= c.stock.oil > 0 ? 1.37 : 0.62;
    if (a.nation === 'DE')
      result *= d >= 194307 ? 1.28 : d >= 194208 ? 1.18 : d >= 194101 ? 1.1 : 1;
    if (a.nation === 'SU' && d >= 194009) result *= 1.18;
    if (c.side === 'Allies' && d >= 194208) result *= 1.15;
    if (d >= 194409 && c.stock.rare > 0) result *= 1.08;
  }
  if (a.fatigue > 75) result *= 0.6;
  if (a.training > 0) result *= 0.65;
  if (a.assembling > 0) result *= 0.42;
  if (a.order?.mode === 'Rail') return 0;
  if (a.order?.mode === 'Forced') result *= 0.8;
  if (a.supply < 80) result *= a.supply < 40 ? 0.35 : 0.7;
  if (a.hunger > 50) result *= 0.78;
  if (attack) {
    if (from.crossings[target.name] && a.bridgeUntil <= g.hour && a.trait !== 'Sappers')
      result *= 0.78;
    if (a.armor && target.weather === 'Mud') result *= 0.72;
    if (flanks >= 2) result *= 1.35;
    if (
      flanks >= 2 &&
      ['Operational Genius', 'Counter-Stroke Tactician', 'Deep Operations'].includes(a.trait)
    )
      result *= 1.23;
    if (
      a.trait === 'Panzer Spearhead' ||
      a.trait === 'Kessel Breaker' ||
      a.trait === 'Armored Counter-Attack'
    )
      result *= 1.2;
    if (a.trait === 'Relentless Assault' || a.trait === 'Mobile Warfare Specialist') result *= 1.15;
    if (a.trait === 'Artillery Shock' || a.trait === 'Master Coordinator') result *= 1.2;
    if (height[target.terrain] > height[from.terrain])
      result *= a.trait === 'High-Ground Master' ? 1.03 : 0.8;
    if (a.order?.mode === 'Transport') result *= 0.58;
  } else {
    result *= 1 + height[target.terrain] * 0.125 + target.sites.fort * 0.17 + a.dug * 0.06;
    if (
      [
        'High-Ground Defense',
        'Methodical Preparation',
        'National Redoubt',
        'Prepared Defense',
      ].includes(a.trait)
    )
      result *= 1.25;
    if (a.trait === 'Static Fortification' && target.sites.fort) result *= 1.25;
    if (target.name === 'Rastenburg' && wolf(g)) result *= 1.5;
  }
  return result;
}

function battle(g: Game, a: Army, b: Army, p: Province) {
  b.fighting = a.fighting = true;
  const flanks = new Set(
    g.armies
      .filter(
        (t) => t.order?.path[0] === p.name && t.order.progress >= 1 && atWar(g, t.nation, b.nation),
      )
      .map((t) => t.at),
  ).size;
  const attack = power(g, a, p, true, flanks),
    defense = power(g, b, p, false);
  const ratio = Math.max(0.2, Math.min(5, attack / Math.max(1, defense)));
  const record = encounter(g, a, b, p, flanks);
  const before = [a.troops, b.troops];
  for (const [unit, stress, other] of [
    [a, 1 / ratio, b],
    [b, ratio, a],
  ] as const) {
    const risk = unit.stance === 'Assault' ? 1.24 : unit.stance === 'Cautious' ? 0.78 : 1;
    // A small detachment can pin part of a larger force, but cannot fire on the entire front.
    const exposed = Math.min(unit.troops, other.troops * 3);
    const pressure = exposed / Math.max(1, unit.troops);
    const loss = Math.min(
      unit.troops,
      Math.ceil(exposed * (0.0006 + 0.001 * stress) * (0.8 + chance(g) * 0.4) * risk),
    );
    unit.losses += loss;
    if (unit.nation === g.player) g.ops.losses += loss;
    unit.experience = clamp(unit.experience + 0.09);
    unit.troops = Math.max(0, unit.troops - loss);
    unit.equipment = clamp(unit.equipment - 0.08 * stress * pressure);
    unit.morale = clamp(
      unit.morale - (0.26 + 0.55 * stress) * pressure * (unit === b && flanks > 1 ? 1.5 : 1),
    );
    if (unit.morale < 15 || unit.troops < Math.min(1000, unit.strength * 0.1)) {
      other.victories++;
      other.experience = clamp(other.experience + 6);
      if (record) {
        updateForces(record, a, b, before, attack, defense);
        finishBattle(g, record, other.nation === g.player ? 'Won' : 'Lost');
      }
      retreat(g, unit, other.nation);
      other.morale = clamp(other.morale + 7);
      if (other.trait === 'Relentless Pursuit') unit.morale = clamp(unit.morale - 12);
      return;
    }
  }
  if (record) updateForces(record, a, b, before, attack, defense);
}

function advance(g: Game, a: Army) {
  const order = a.order;
  if (!order || a.assembling) return;
  const c = g.countries[a.nation],
    end = g.land[order.path[0]],
    origin = g.land[a.at];
  const friendlyEnd = friendly(g, a.nation, end.owner);
  const blockedRail = order.mode === 'Rail' && (origin.damage > 20 || end.damage > 20);
  if (
    blockedRail ||
    (a.nation !== g.player && !authorized(g, c, end)) ||
    (!friendlyEnd &&
      (!atWar(g, a.nation, end.owner) ||
        order.path.length > 1 ||
        order.mode === 'Rail' ||
        order.mode === 'Evacuate'))
  ) {
    a.order = undefined;
    if (c.id === g.player) report(g, a.name + ' halted. Route to ' + end.name + ' closed.', true);
    return;
  }
  order.elapsed++;
  if (order.mode === 'Motorized') {
    const burn = dailyFuel(a) / 24;
    if (c.stock.oil >= burn) c.stock.oil -= burn;
    else {
      order.mode = 'March';
      order.duration = travelHours(g, a, end, order.mode);
      if (c.id === g.player) report(g, a.name + ' out of fuel. Continuing on foot.');
    }
  }
  if (maritime(order.mode)) {
    if (origin.raidUntil > g.hour || end.raidUntil > g.hour || origin.weather === 'Storm') {
      if (order.elapsed % 24 === 0) a.troops = Math.ceil(a.troops * 0.99);
      return;
    }
    if (!friendly(g, c.id, origin.owner)) {
      surrender(g, a, origin.owner);
      return;
    }
  }
  if (!maritime(order.mode) && order.mode !== 'Rail')
    order.duration = travelHours(g, a, end, order.mode);
  const traffic = congestion(g, a);
  order.progress += progressPerHour(a, traffic);
  if (order.progress < 0.999999) return;
  order.progress = 1;
  const enemy = g.armies.find((b) => b.at === end.name && atWar(g, a.nation, b.nation));
  if (enemy) {
    battle(g, a, enemy, end);
    return;
  }
  if (atWar(g, a.nation, end.owner)) {
    const former = g.countries[end.owner],
      capital = former.capital === end.name;
    end.owner = a.nation;
    end.damage = 65;
    end.works = undefined;
    former.support = clamp(former.support - (capital ? 32 : 4));
    c.support = clamp(c.support + 1);
    momentum(g, c.id, capital ? 12 : 2);
    if (a.nation === g.player || former.id === g.player || capital)
      report(g, c.name + ' captures ' + end.name + '.', capital);
  }
  a.at = end.name;
  order.path.shift();
  if (order.path.length) {
    order.duration = travelHours(g, a, g.land[order.path[0]], order.mode);
    order.progress = order.elapsed = 0;
  } else {
    if (order.mode === 'Rail') a.assembling = 3;
    if (order.mode === 'Evacuate') a.equipment = Math.round(a.equipment * 0.12);
    a.order = undefined;
    if (a.nation === g.player) report(g, a.name + ' reached ' + end.name + '.');
  }
}

function status(g: Game, c: Country) {
  if (c.defeated || !c.wars.length) return;
  const capital = g.land[c.capital];
  if (!friendly(g, c.id, capital.owner) && (!armyOf(g, c.id).length || c.support <= 15)) {
    const victor = g.countries[capital.owner];
    c.defeated = true;
    c.invasions = [];
    for (const a of armyOf(g, c.id)) surrender(g, a, victor.id);
    for (const p of Object.values(g.land))
      if (p.owner === c.id) {
        p.owner = victor.id;
        p.works = undefined;
      }
    for (const other of Object.values(g.countries)) {
      other.wars = other.wars.filter((id) => id !== c.id);
      other.invasions = other.invasions.filter((id) => id !== c.id);
    }
    c.wars = [];
    momentum(g, victor.id, 18);
    report(g, c.name + ' capitulates to ' + victor.name + '.', true);
    if (c.id === g.player) g.outcome = 'Defeat';
    else if (victor.id === g.player && !victor.wars.length) g.outcome = 'Victory';
  } else if (c.support < 10 && c.id !== g.player && capital.owner === c.id) {
    for (const id of [...c.wars]) peace(g, c, g.countries[id]);
  }
}

export function tick(g: Game, hours = 1) {
  for (let i = 0; i < hours && !g.outcome; i++) {
    const prev = dateCode(g);
    g.hour++;
    if (dateCode(g) !== prev) {
      const entry = tech.find(([date]) => date === dateCode(g));
      if (entry) report(g, entry[1] + '.');
      if (dateCode(g) === 194005) g.countries.GB.leader = 'Winston Churchill';
    }
    for (const a of g.armies) a.fighting = false;
    for (const a of [...g.armies]) if (g.armies.includes(a)) advance(g, a);
    closeReports(g);
    recordContacts(g);
    if (g.hour % 6 === 0) refreshSupply(g);
    if (g.hour % 24 !== 0) continue;
    weather(g);
    economy(g);
    for (const a of [...g.armies]) {
      dailyCondition(g, a);
      if (a.pocket === 1 && a.nation === g.player)
        report(g, a.name + ' encircled at ' + a.at + '!', true);
      if (a.pocket >= a.reserveDays || (!a.supply && a.morale < 15)) surrender(g, a);
      else if (a.morale < 15) retreat(g, a);
    }
    for (const c of Object.values(g.countries)) {
      status(g, c);
      if (c.id !== g.player) plan(g, c);
    }
    resolveObjectives(g);
  }
}
