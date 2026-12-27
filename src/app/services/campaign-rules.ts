import {
  CampaignRules,
  Country,
  Game,
  Province,
  atWar,
  friendly,
  report,
} from '../models/game.types';

import { cancelRaid } from './carrier.service';
export const defaults: CampaignRules = { difficulty: 'Medium', pace: 'Long' };
export const occupationDays = 90;
export const combatRate = (g: Game) => (g.pace === 'Long' ? 1 / 3 : 1);

export function occupationLeft(g: Game, c: Country) {
  if (g.pace !== 'Long' || c.capitalLostAt === undefined || c.defeated) return 0;
  return Math.max(0, Math.ceil(occupationDays - (g.hour - c.capitalLostAt) / 24));
}

// Keep a rear supply base while a country can still defend its homeland.
export function supplyBase(g: Game, c: Country) {
  if (g.pace === 'Standard' || friendly(g, c.id, g.land[c.capital].owner)) return c.capital;
  const score = (p: Province) =>
    p.sites.depot * 10 + p.sites.port * 2 + p.links.filter((k) => g.land[k].owner === c.id).length;
  return (
    Object.values(g.land)
      .filter((p) => p.owner === c.id && p.core === c.id)
      .sort((l, r) => score(r) - score(l))[0]?.name ?? c.capital
  );
}

export function retaliationWarning(g: Game, p: Province) {
  const country = g.countries[p.owner];
  return g.difficulty === 'Medium' &&
    !country.firstStrike &&
    atWar(g, g.player, p.owner) &&
    p.core !== g.player
    ? 'Attacking here will allow ' + country.name + ' to counterattack until peace is signed.'
    : '';
}

// Only the government actually attacked can respond. Allies and new coalition
// members inherit wars through diplomacy, never the player's first strike.
export function recordAttack(
  g: Game,
  p: Province,
  method: NonNullable<Country['firstStrike']>['method'],
) {
  const c = g.countries[p.owner];
  if (c.firstStrike || !atWar(g, g.player, c.id) || p.core === g.player) return;
  c.firstStrike = { place: p.name, hour: g.hour, method };
  const invasions = g.countries[g.player].invasions;
  if (!invasions.includes(c.id)) invasions.push(c.id);
  if (g.difficulty === 'Medium')
    report(
      g,
      'Your attack at ' + p.name + ' allows ' + c.name + ' to counterattack until peace is signed.',
    );
}

export function canInvade(g: Game, c: Country, target: string) {
  if (c.defeated || !atWar(g, c.id, target)) return false;
  if (c.id === g.player) return true;
  if (g.difficulty === 'Hard') return true;
  return g.difficulty === 'Medium' && target === g.player && !!c.firstStrike;
}

// Check both planning and movement. A friendly destination can fall en route.
export function authorized(g: Game, c: Country, p: Province) {
  if (friendly(g, c.id, p.owner)) return true;
  return (
    canInvade(g, c, p.owner) ||
    (g.difficulty === 'Medium' &&
      p.core === c.id &&
      p.owner === g.player &&
      atWar(g, c.id, p.owner))
  );
}

export function enforceRules(g: Game) {
  for (const a of g.armies) {
    if (a.nation === g.player || !a.order) continue;
    if (a.order.path.every((k) => g.land[k] && authorized(g, g.countries[a.nation], g.land[k])))
      continue;
    a.order = undefined;
    a.fighting = false;
    a.intent = 'Hold the frontier';
  }
  for (const f of g.fleets ?? []) {
    if (
      f.nation === g.player ||
      f.mission === 'Patrol' ||
      f.mission === 'Repair' ||
      f.mission === 'Rebase'
    )
      continue;
    const dest = g.land[f.target ?? f.at];
    if (dest && canInvade(g, g.countries[f.nation], dest.owner)) continue;
    cancelRaid(f);
    f.mission = 'Patrol';
    f.at = f.base;
    f.target = undefined;
    f.progress = undefined;
    f.duration = undefined;
  }
}

export function setRules(g: Game, rules: CampaignRules) {
  if (g.difficulty === rules.difficulty && g.pace === rules.pace) return;
  g.difficulty = rules.difficulty;
  g.pace = rules.pace;
  enforceRules(g);
  report(g, 'Campaign rules changed · ' + g.difficulty + ' difficulty · ' + g.pace + ' campaign.');
}
