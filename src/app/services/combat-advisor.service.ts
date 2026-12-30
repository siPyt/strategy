import {
  Army,
  Battle,
  Fleet,
  Game,
  Province,
  armyOf,
  atWar,
  fleetsOf,
  friendly,
  inAssault,
  height,
  km,
} from '../models/game.types';
import { attackShare, deployment, directions, frontage } from './battle.service';
import type { Estimate } from './estimate.service';
import { checkRoute, maritime } from './logistics.service';
import { countHull, navalRadius, orderFleet, shoreSupport } from './navy.service';
import { observation, radius, sortie, unlocked, visible } from './recon.service';
import { seaRoute } from './sea.service';
import { useStores } from './operations.service';

export type Verdict = 'Unopposed' | 'Favorable' | 'Even' | 'Risky' | 'Unknown';

export interface TacticalAdvice {
  verdict: Verdict;
  headline: string;
  ratio: number;
  frontage: number;
  committed: number;
  overflow: number;
  enemyTroops: number;
  observed: boolean;
  river: string;
  reasons: string[];
  canShells: boolean;
  canBridges: boolean;
  canTrucks: boolean;
  reconBase?: string;
  bombBase?: string;
  coverBase?: string;
  bombardFleet?: Fleet;
  flankers: Army[];
}

function bestAirbase(g: Game, target: Province, mission: 'Recon' | 'Bombing' | 'Air cover') {
  const c = g.countries[g.player];
  if (
    !unlocked(g, mission) ||
    g.hour < c.airReady ||
    c.stock.oil < 12 ||
    c.wing < 10 ||
    ['Storm', 'Blizzard', 'Fog'].includes(target.weather)
  )
    return undefined;
  return Object.values(g.land)
    .filter(
      (p) =>
        friendly(g, g.player, p.owner) &&
        p.raidUntil <= g.hour &&
        !['Storm', 'Blizzard', 'Fog'].includes(p.weather) &&
        radius(g, p, mission) >= km(p, target),
    )
    .sort((a, b) => km(a, target) - km(b, target))[0]?.name;
}

function bestBombardFleet(g: Game, target: Province): Fleet | undefined {
  if (!target.coast || !atWar(g, g.player, target.owner)) return undefined;
  if (shoreSupport(g, g.player, target).bombard) return undefined;
  if (g.countries[g.player].stock.oil < 8) return undefined;
  return fleetsOf(g, g.player).find((f) => {
    if (f.target) return false;
    if (!countHull(f, 'Battleship') && !countHull(f, 'Cruiser')) return false;
    const r = f.base === target.name ? { distance: 0 } : seaRoute(g, g.player, f.base, target.name);
    return !!r && r.distance <= navalRadius(g, f, 'Bombard');
  });
}

/** Find idle, supplied friendly armies able to attack target from a different approach sector. */
export function findFlankers(
  g: Game,
  lead: Army,
  targetName: string,
  leadApproach: string,
): Army[] {
  const target = g.land[targetName];
  if (!target || !atWar(g, g.player, target.owner)) return [];
  const candidates: { army: Army; approach: string; dist: number }[] = [];
  for (const a of armyOf(g, g.player)) {
    if (
      a.id === lead.id ||
      a.fighting ||
      a.assembling ||
      a.rout ||
      !a.supply ||
      (a.order && !a.order.schedule?.waiting)
    )
      continue;
    const mode = a.armor && g.countries[g.player].stock.oil > 15 ? 'Motorized' : 'March';
    const path = checkRoute(g, a, targetName, mode);
    if (typeof path === 'string' || !path.length) continue;
    const approach = path.at(-2) ?? a.at;
    if (approach === leadApproach) continue;
    candidates.push({ army: a, approach, dist: path.length });
  }
  const seenApproaches = new Set<string>();
  return candidates
    .sort((a, b) => a.dist - b.dist || b.army.troops - a.army.troops)
    .filter((c) => {
      if (seenApproaches.has(c.approach)) return false;
      seenApproaches.add(c.approach);
      return true;
    })
    .map((c) => c.army);
}

/** Keep the short briefing verdict consistent with the full tactical assessment
 * without searching for support forces for every possible approach. */
export function attackOutlook(plan: Estimate) {
  let verdict: Verdict = 'Even';
  let headline = '';
  if (!plan.hostile) {
    verdict = 'Favorable';
    headline = 'Friendly redeployment · no combat on arrival.';
  } else if (!plan.observed) {
    verdict = 'Unknown';
    headline = 'Blind advance · fly Recon before committing.';
  } else if (plan.enemy === 0) {
    verdict = 'Unopposed';
    headline = 'Unguarded sector · march in to capture.';
  } else if (plan.ratio >= 1.3) {
    verdict = 'Favorable';
    headline = `Favorable odds (${plan.ratio.toFixed(2)} to 1) · expected to break defenders.`;
  } else if (plan.ratio >= 0.92) {
    verdict = 'Even';
    headline = `Close fight (${plan.ratio.toFixed(2)} to 1) · add fire support or a flank.`;
  } else {
    verdict = 'Risky';
    headline = `Tough frontal assault (${plan.ratio.toFixed(2)} to 1) · combine arms or flank.`;
  }
  return { verdict, headline };
}

/** Build a plain-English tactical assessment and one-click combined-arms remedies for an attack preview. */
export function assessAttack(g: Game, a: Army, plan: Estimate): TacticalAdvice {
  const dest = g.land[plan.target];
  const approachName = plan.path.at(-2) ?? a.at;
  const approach = g.land[approachName];
  const cap = frontage(dest, 1);
  const committed = Math.min(a.troops, cap);
  const overflow = Math.max(0, a.troops - committed);
  const river = maritime(plan.mode) ? '' : (approach.crossings[dest.name] ?? '');
  const reasons: string[] = [];

  const defenders = g.armies.filter(
    (b) => b.at === dest.name && atWar(g, a.nation, b.nation) && visible(g, b),
  );
  const maxDug = defenders.length ? Math.max(...defenders.map((d) => d.dug)) : 0;
  const terrainBonus = Math.round(height[dest.terrain] * 12.5 + dest.sites.fort * 17 + maxDug * 6);

  if (plan.hostile) {
    if (!plan.observed) {
      reasons.push(
        'Enemy strength at ' + dest.name + ' is unobserved. Recon reveals defenders for 72 hours.',
      );
    } else if (!plan.enemy) {
      reasons.push(
        'No enemy formations spotted at ' + dest.name + '. Advance quickly before reserves arrive.',
      );
    }
    if (overflow > 15000) {
      reasons.push(
        `Single-road frontage fits ${cap.toLocaleString('en-US')} of your ${a.troops.toLocaleString('en-US')} troops (${overflow.toLocaleString('en-US')} held behind). Attacking from a 2nd sector opens wider frontage and +35% flanking fire.`,
      );
    }
    if (terrainBonus > 0 && plan.enemy > 0) {
      reasons.push(
        `Defenders gain +${terrainBonus}% from ${dest.terrain}${dest.sites.fort ? ', fort Lv.' + dest.sites.fort : ''}${maxDug ? ' and entrenchment ' + maxDug : ''}.`,
      );
    }
    if (river && a.bridgeUntil <= g.hour + plan.hours && a.trait !== 'Sappers') {
      reasons.push(`${river} crossing cuts firepower by 22% without a Pontoon train.`);
    }
    if (
      !maritime(plan.mode) &&
      height[dest.terrain] > height[approach.terrain] &&
      a.trait !== 'High-Ground Master'
    ) {
      reasons.push('Climbing uphill into ' + dest.terrain + ' reduces attack power by 20%.');
    }
    if (plan.mode === 'Transport') {
      const sea = shoreSupport(g, g.player, dest);
      reasons.push(
        sea.escort
          ? 'Friendly fleet offshore cushions the amphibious landing (85% landing power).'
          : 'Unescorted amphibious landing fights at 58% power. Station a fleet offshore first.',
      );
    }
    if (plan.approachSupply < 80) {
      reasons.push(
        `Approach supply (${plan.approachSupply}%) cuts combat power by ${plan.approachSupply < 40 ? 65 : 30}%.`,
      );
    }
    if (plan.fatigue > 75) {
      reasons.push(
        'Column will arrive exhausted (>75% fatigue · −40% power). Prefer March over Forced.',
      );
    }
  }

  const { verdict, headline } = attackOutlook(plan);
  const flankers = plan.hostile ? findFlankers(g, a, dest.name, approachName) : [];
  const hasSupply = a.supply > 0;
  return {
    verdict,
    headline,
    ratio: plan.ratio,
    frontage: cap,
    committed,
    overflow,
    enemyTroops: plan.enemy,
    observed: plan.observed,
    river,
    reasons,
    canShells:
      plan.hostile &&
      hasSupply &&
      g.ops.stores.shells > 0 &&
      a.supportUntil <= g.hour &&
      plan.hours < 72,
    canBridges:
      plan.hostile &&
      !!river &&
      hasSupply &&
      g.ops.stores.bridges > 0 &&
      a.bridgeUntil <= g.hour &&
      a.trait !== 'Sappers',
    canTrucks:
      hasSupply &&
      (plan.supply < 80 || plan.hours > 120) &&
      g.ops.stores.trucks > 0 &&
      a.truckUntil <= g.hour &&
      g.countries[g.player].stock.oil >= 18,
    reconBase: plan.hostile && !plan.observed ? bestAirbase(g, dest, 'Recon') : undefined,
    bombBase: plan.hostile && plan.enemy > 0 ? bestAirbase(g, dest, 'Bombing') : undefined,
    coverBase:
      plan.hostile && a.at === dest.name && a.coverUntil <= g.hour
        ? bestAirbase(g, dest, 'Air cover')
        : undefined,
    bombardFleet: plan.hostile ? bestBombardFleet(g, dest) : undefined,
    flankers,
  };
}

/** Live tactical breakdown and one-click mid-battle remedies while an army is actively fighting. */
export function assessActiveBattle(g: Game, a: Army) {
  if (!a.fighting) return undefined;
  const placeName = inAssault(a.order) ? a.order!.path[0] : a.at;
  const place = g.land[placeName];
  if (!place) return undefined;
  const battle: Battle | undefined = g.ops.battles.find(
    (b) => b.place === placeName && b.result === 'Engaged' && b.forces.some((f) => f.id === a.id),
  );
  const attacking = inAssault(a.order);
  const attackers = g.armies.filter(
    (u) => u.fighting && inAssault(u.order) && u.order?.path[0] === placeName,
  );
  const defenders = g.armies.filter((u) => u.fighting && u.at === placeName && !inAssault(u.order));
  const fronts = attackers.length ? directions(attackers) : (battle?.fronts ?? 1);
  const atk = deployment(g, attackers, place, true, fronts, defenders);
  const def = deployment(g, defenders, place, false, fronts, attackers);
  const ownPower = attacking ? atk.power : def.power;
  const foePower = attacking ? def.power : atk.power;
  const share = battle
    ? battle.attacking
      ? attackShare(battle)
      : 100 - attackShare(battle)
    : Math.round((100 * ownPower) / Math.max(1, ownPower + foePower));

  const foes = attacking ? defenders : attackers;
  if (!foes.length) return undefined;
  const enemy =
    foes.length > 1
      ? `${foes[0].name} +${foes.length - 1}`
      : (foes[0]?.name ?? g.countries[place.owner].name);
  const enemyTroops = foes.reduce((s, u) => s + u.troops, 0);
  const enemyMorale = foes.length
    ? Math.round(foes.reduce((s, u) => s + u.morale, 0) / foes.length)
    : 0;

  const tips: string[] = [];
  if (attacking && fronts < 2)
    tips.push('Single front: send a 2nd army from another sector for +35% flank power.');
  if (attacking && fronts >= 2)
    tips.push(`Flanking active (${fronts} fronts): +35% firepower & 1.5× defender morale shock.`);
  if (a.supportUntil <= g.hour && g.ops.stores.shells > 0 && a.supply > 0)
    tips.push('Artillery shells available in stores (+25% firepower).');
  if (
    attacking &&
    g.land[a.at].crossings[placeName] &&
    a.bridgeUntil <= g.hour &&
    a.trait !== 'Sappers'
  )
    tips.push(`${g.land[a.at].crossings[placeName]} crossing (−22% power): deploy Pontoon train.`);
  if (share < 42 && attacking)
    tips.push('Outgunned: add support/flankers or click Halt to break off before 15% morale.');

  const flankers = attacking ? findFlankers(g, a, placeName, a.at) : [];
  return {
    place: placeName,
    attacking,
    enemy,
    enemyTroops,
    enemyMorale,
    share,
    fronts,
    frontage: frontage(place, fronts),
    conditions: battle?.conditions ?? `${place.terrain} · ${place.weather}`,
    tips,
    canShells: a.supply > 0 && g.ops.stores.shells > 0 && a.supportUntil <= g.hour,
    canBridges:
      attacking &&
      !!g.land[a.at].crossings[placeName] &&
      a.supply > 0 &&
      g.ops.stores.bridges > 0 &&
      a.bridgeUntil <= g.hour &&
      a.trait !== 'Sappers',
    bombBase: attacking ? bestAirbase(g, place, 'Bombing') : undefined,
    coverBase:
      !attacking && a.coverUntil <= g.hour ? bestAirbase(g, place, 'Air cover') : undefined,
    bombardFleet: attacking ? bestBombardFleet(g, place) : undefined,
    flanker: flankers[0],
  };
}

/** Execute a one-click combined-arms support action from the tactical advisor. */
export function applyTacticalSupport(
  g: Game,
  a: Army,
  action:
    | { kind: 'shells' | 'bridges' | 'trucks' }
    | { kind: 'recon' | 'bomb' | 'cover'; base: string; target: string }
    | { kind: 'bombard'; fleet: Fleet; target: string },
): string {
  switch (action.kind) {
    case 'shells':
    case 'bridges':
    case 'trucks':
      return useStores(g, a, action.kind);
    case 'recon':
      return sortie(g, action.base, action.target, 'Recon');
    case 'bomb':
      return sortie(g, action.base, action.target, 'Bombing');
    case 'cover':
      return sortie(g, action.base, action.target, 'Air cover');
    case 'bombard':
      return orderFleet(g, action.fleet, 'Bombard', action.target);
  }
}
