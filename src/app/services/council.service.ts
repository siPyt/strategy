import {
  Army,
  Armament,
  Country,
  Game,
  Priority,
  Resource,
  WeekReview,
  WeekSnapshot,
  armyOf,
  atWar,
  report,
} from '../models/game.types';
import { armaments, armored, priorities } from './command.service';
import { trace } from './logistics.service';
import { available, mobilize, musterQuote, trainingSites } from './economy.service';
import { canInvade } from './campaign-rules';
import { openRoad } from './supply-road.service';

export const week = 168;
export const nextCouncil = (g: Game) => g.hour + week - (g.hour % week);

export function snapshot(g: Game): WeekSnapshot {
  const c = g.countries[g.player];
  const { losses, captured, production, victories, defeats } = g.ops;
  return {
    hour: g.hour,
    land: Object.keys(g.land).filter((k) => g.land[k].owner === c.id),
    stock: { ...c.stock },
    support: c.support,
    reserve: c.reserve,
    losses,
    captured,
    production,
    victories,
    defeats,
  };
}

/** Compare actual stocks and ownership. Orders, transfers and losses can all occur between ticks. */
export function review(opening: WeekSnapshot, end: WeekSnapshot): WeekReview {
  const stock = { ...end.stock };
  for (const k of Object.keys(stock) as Resource[]) stock[k] -= opening.stock[k];
  return {
    hour: opening.hour,
    end: end.hour,
    stock,
    gained: end.land.filter((k) => !opening.land.includes(k)),
    lost: opening.land.filter((k) => !end.land.includes(k)),
    reserve: end.reserve - opening.reserve,
    support: end.support - opening.support,
    losses: end.losses - opening.losses,
    captured: end.captured - opening.captured,
    production: end.production - opening.production,
    victories: end.victories - opening.victories,
    defeats: end.defeats - opening.defeats,
  };
}

export function rearmQuote(g: Game, c: Country, a: Army, kit: Armament) {
  const spec = armaments[kit];
  // Scale the order to the authorized strength, not the current survivor count.
  const size = Math.max(0.4, a.strength / 100000);
  const steel = Math.ceil(spec.steel * size);
  const ic = Math.ceil(6 + size * 6);
  const error = c.program
    ? 'One rearmament order at a time.'
    : a.nation !== c.id || !g.armies.includes(a) || a.attachment
      ? 'Choose a field army.'
      : a.armament === kit
        ? 'Already equipped.'
        : c.stock.steel < steel || available(g, c) < ic
          ? 'Insufficient steel or free IC.'
          : '';
  return { steel, ic, days: spec.days, error };
}

export function rearm(g: Game, a: Army, kit: Armament, c = g.countries[g.player]) {
  const q = rearmQuote(g, c, a, kit);
  if (q.error) return q.error;
  c.stock.steel -= q.steel;
  c.program = { army: a.id, kit, ic: q.ic, days: q.days };
  if (c.id === g.player) report(g, armaments[kit].name + ' ordered for ' + a.name + '.');
  return '';
}

export function headquartersSupply(g: Game, nation: string, at: string) {
  return trace(g, { nation, at, trait: '', truckUntil: 0 }).supply;
}

export function headquartersError(g: Game, c: Country, at: string, priority: Priority) {
  const p = g.land[at],
    h = c.headquarters;
  if ((c.rebuildingUntil ?? 0) > g.hour) return 'Rebuilding the field staff.';
  if (h && g.hour < h.lockedUntil) return 'Staff already committed.';
  if (h?.at === at && h.priority === priority) return 'Current assignment.';
  if (p?.owner !== c.id || p.damage >= 80 || p.raidUntil > g.hour)
    return 'Choose a controlled sector with less than 80% damage and no air raid.';
  if (c.stock.steel < 12 || c.stock.oil < 8) return 'Deployment needs 12 steel and 8 fuel.';
  if (headquartersSupply(g, c.id, at) < 40) return 'At least 40% supply required.';
  return '';
}

export function deployHQ(g: Game, at: string, priority: Priority, c = g.countries[g.player]) {
  const error = headquartersError(g, c, at, priority);
  if (error) return error;
  c.stock.steel -= 12;
  c.stock.oil -= 8;
  c.headquarters = {
    at,
    priority,
    ready: Math.ceil(g.hour / 24) * 24 + 72,
    lockedUntil: g.hour + 2 * week,
    supply: headquartersSupply(g, c.id, at),
  };
  if (c.id === g.player)
    report(g, priorities[priority].name + ' headquarters deploying to ' + at + '.');
  return '';
}

export function withdrawHQ(g: Game) {
  const c = g.countries[g.player];
  if (!c.headquarters || c.headquarters.lockedUntil > g.hour) return 'Staff still committed.';
  c.headquarters = undefined;
  report(g, 'Field headquarters withdrawn. Daily requisitions ended.');
  return '';
}

// Replace lost armies and cover newly exposed approaches. Leave enough people
// and steel for ordinary replacements and repairs. No off-map reinforcements.
function raiseReserves(g: Game, c: Country) {
  if (
    c.trainingQueue?.length ||
    c.stock.steel < 80 ||
    c.reserve < 30000 ||
    c.support < 20 ||
    c.stock.grain < 30
  )
    return;
  const home = Object.values(g.land).filter((p) => p.core === c.id);
  const lost = home.filter((p) => atWar(g, c.id, p.owner)).length;
  const front = home.filter(
    (p) => p.owner === c.id && p.links.some((k) => atWar(g, c.id, g.land[k].owner)),
  );
  const own = armyOf(g, c.id).filter((a) => !a.attachment);
  if (!front.length && !lost && own.length) return;
  const shortage = front.length + 1 + Math.min(3, lost) - own.length;
  if (shortage <= 0 || (!lost && !c.firstStrike && g.difficulty !== 'Hard' && own.length)) return;
  const sites = trainingSites(g, c).sort(
    (a, b) =>
      Number(front.includes(a)) - Number(front.includes(b)) ||
      Number(b.name === c.capital) - Number(a.name === c.capital),
  );
  const mobile = !own.some(armored) && c.stock.oil >= 140 && !lost;
  for (const site of sites) {
    for (const size of [150000, 50000, 15000]) {
      if (size > c.reserve * 0.45 || (size === 150000 && (lost || shortage < 3))) continue;
      const armor = mobile && size !== 150000;
      const quote = musterQuote(g, site.name, size, armor, c);
      if (quote.error || c.stock.steel < quote.steel + 45) continue;
      mobilize(g, site.name, size, armor, c);
      return;
    }
  }
}

// Enemy staffs react only to their own formations and enemies on the frontier.
// They pay the same prices and observe the same deployment delays as the player.
function staffMeeting(g: Game, c: Country) {
  if (c.id === g.player || c.defeated || !c.wars.length || g.difficulty === 'Easy') return;
  raiseReserves(g, c);
  const forces = armyOf(g, c.id)
    .filter((a) => !a.attachment && a.supply >= 40)
    .sort((a, b) => b.troops - a.troops);
  const line = forces.filter((a) =>
    g.land[a.at].links.some((k) => atWar(g, c.id, g.land[k].owner)),
  );
  const lead = line.find((a) => a.fighting) ?? line[0];
  if (!lead) return;
  const hq = c.headquarters;
  if (
    c.express &&
    !line.some(
      (a) =>
        a.at === c.express!.path.at(-1) || g.land[a.at].links.includes(c.express!.path.at(-1)!),
    )
  )
    c.express = undefined;
  if (!c.express && c.stock.oil > 100 && c.stock.steel > 100 && c.stock.grain > 55) {
    const objective = line.find((a) => a.supply < 80);
    if (objective) openRoad(g, objective.at, c);
  }
  if (hq && (c.stock.oil < 12 || c.stock.steel < 20) && g.hour >= hq.lockedUntil)
    c.headquarters = undefined;
  if (c.stock.oil > 65 && c.stock.steel > 75 && g.land[lead.at].owner === c.id) {
    const advance = c.wars.some((id) => canInvade(g, c, id)) && !(lead.fighting && !lead.order);
    const priority = lead.equipment < 60 ? 'refit' : advance ? 'offensive' : 'defense';
    if (
      !hq ||
      hq.priority !== priority ||
      (hq.at !== lead.at && !g.land[hq.at].links.includes(lead.at))
    )
      deployHQ(g, lead.at, priority, c);
  }
  const unit = line.find((a) => !a.armament);
  if (!unit || c.program) return;
  const nearTanks = g.armies.some(
    (b) => atWar(g, c.id, b.nation) && armored(b) && g.land[unit.at].links.includes(b.at),
  );
  const kit = nearTanks
    ? 'antitank'
    : unit.armor
      ? 'tanks'
      : g.land[unit.at].terrain === 'plains'
        ? 'guns'
        : 'engineers';
  if (c.stock.steel > rearmQuote(g, c, unit, kit).steel + 50) rearm(g, unit, kit, c);
}

export function closeWeek(g: Game) {
  const council = g.ops.council;
  if (!council || g.hour % week) return;
  for (const c of Object.values(g.countries)) staffMeeting(g, c);
  const end = snapshot(g);
  council.last = review(council.opening, end);
  council.opening = end;
}
