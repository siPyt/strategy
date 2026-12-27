import {
  Army,
  Fleet,
  Game,
  Mode,
  NavalMission,
  Province,
  TheaterId,
  armyOf,
  atWar,
  fleetsOf,
  friendly,
  height,
  km,
  report,
} from '../models/game.types';
import { authorized } from './campaign-rules';
import { majorOilfields } from './economy.service';
import { Ring, analyzeRing, observedEnemies } from './encirclement.service';
import { estimate } from './estimate.service';
import { assign, checkRoute, route } from './logistics.service';
import { countHull, fleetScore, navalRadius, orderFleet } from './navy.service';
import { useStores } from './operations.service';
import { armored } from './command.service';
import {
  ColumnMode,
  Directive,
  Wing,
  issueDirective,
  matchWings,
  pincer,
  timetable,
  unavailable,
} from './orders.service';
import { observation, radius, sortie, unlocked, visible } from './recon.service';
import { seaRoute, worldStraits } from './sea.service';
import { THEATERS, sectorTheater } from './theater-command.service';

export type ManeuverKind =
  'encirclement' | 'pincer' | 'blitzkrieg' | 'amphibious' | 'strategic' | 'naval';

export interface ManeuverAxis {
  label: string;
  path: string[];
  kind: 'land' | 'sea' | 'air';
  color: string;
}

export interface ManeuverRingPreview extends Ring {
  wings: Wing[];
  paths: string[][];
}

export interface Maneuver {
  id: string;
  kind: ManeuverKind;
  badge: string;
  title: string;
  why: string;
  forces: string;
  theater: TheaterId;
  target: string;
  axes: ManeuverAxis[];
  ring?: ManeuverRingPreview;
  score: number;
  action:
    | { type: 'encirclement'; enemyId: string; wings: Wing[] }
    | {
        type: 'directive';
        directive: Directive;
        airBase?: string;
        airMission?: 'Bombing' | 'Air cover' | 'Recon';
      }
    | {
        type: 'blitzkrieg';
        armyId: string;
        infantryId: string;
        target: string;
        mode: Mode;
        airBase?: string;
        airMission?: 'Bombing' | 'Air cover' | 'Recon';
        useBridges?: boolean;
        useShells?: boolean;
      }
    | {
        type: 'amphibious';
        armyId: string;
        target: string;
        fleetId?: string;
        fleetMission?: 'Bombard' | 'Patrol';
      }
    | { type: 'naval'; fleetId: string; mission: NavalMission; target: string };
}

function bestAirSupport(
  g: Game,
  target: Province,
  approach: Province,
): { base: string; mission: 'Bombing' | 'Air cover' | 'Recon' } | undefined {
  const c = g.countries[g.player];
  if (!c || c.airReady > g.hour || c.stock.oil < 25 || c.wing < 15) return undefined;
  const bases = Object.values(g.land)
    .filter(
      (b) =>
        friendly(g, g.player, b.owner) &&
        b.raidUntil <= g.hour &&
        b.damage < 75 &&
        !['Fog', 'Storm', 'Blizzard'].includes(b.weather) &&
        (b.sites.airbase > 0 || b.name === c.capital),
    )
    .sort((a, b) => b.sites.airbase - a.sites.airbase || km(a, target) - km(b, target));

  const seen = !!observation(g, target);
  const desired: ('Bombing' | 'Air cover' | 'Recon')[] = !seen
    ? ['Recon', 'Air cover']
    : ['Air cover', 'Bombing'];

  for (const m of desired) {
    if (!unlocked(g, m)) continue;
    const found = bases.find((b) => {
      const r = radius(g, b, m);
      return r > 0 && km(b, target) <= r && (m !== 'Air cover' || km(b, approach) <= r);
    });
    if (found) return { base: found.name, mission: m };
  }
  return undefined;
}

function readyArmies(g: Game): Army[] {
  return armyOf(g, g.player).filter((a) => !unavailable(a) && !a.order && a.morale >= 38);
}

/**
 * Scans the live campaign map to propose authentic, concrete WWII military maneuvers
 * (encirclements, 2-front pincers, armored spearheads, joint naval-amphibious landings,
 * strategic strait/oilfield seizures, and carrier/wolfpack strikes).
 */
export function discoverManeuvers(g: Game, theaterFilter?: TheaterId): Maneuver[] {
  const c = g.countries[g.player];
  if (!c || c.defeated) return [];
  const list: Maneuver[] = [];
  const ready = readyArmies(g);
  const fleets = fleetsOf(g, g.player).filter((f) => !f.target && f.mission !== 'Repair');
  const inTheater = (p: Province) => !theaterFilter || sectorTheater(p) === theaterFilter;

  // Peacetime staging maneuvers when the player nation has not entered a war yet.
  if (!c.wars.length) {
    const ports = Object.values(g.land)
      .filter((p) => p.owner === g.player && p.sites.port > 0 && inTheater(p))
      .sort((a, b) => b.sites.port - a.sites.port);
    for (const f of fleets.slice(0, 3)) {
      const forward = ports.find((p) => p.name !== f.at && seaRoute(g, g.player, f.base, p.name));
      if (!forward) continue;
      list.push({
        id: `stage-fleet-${f.id}-${forward.name}`,
        kind: 'naval',
        badge: 'FORWARD FLEET STAGING',
        title: `Deploy ${f.name} to ${forward.name}`,
        why: `Positions warships at a forward Lv.${forward.sites.port} naval base before hostilities begin (open Diplomacy or click a foreign sector to declare war).`,
        forces: f.name,
        theater: sectorTheater(forward),
        target: forward.name,
        axes: [{ label: f.name, path: [f.at, forward.name], kind: 'sea', color: '#2b6cb0' }],
        score: 55,
        action: { type: 'naval', fleetId: f.id, mission: 'Patrol', target: forward.name },
      });
    }
    return list;
  }

  // 1. KESSELSCHLACHT · Supply-Line Cut & Pocket Encirclement
  for (const enemy of observedEnemies(g)) {
    const ep = g.land[enemy.at];
    if (!ep || !inTheater(ep)) continue;
    const ring = analyzeRing(g, enemy);
    if (
      ring.status === 'Isolated' ||
      !ring.objectives.length ||
      ring.objectives.length > 3 ||
      ring.objectives.length > ready.length
    )
      continue;

    const options: (Wing & { hours: number })[] = [];
    for (const obj of ring.objectives) {
      for (const a of ready) {
        const mode: ColumnMode = a.armor && c.stock.oil > 35 ? 'Motorized' : 'March';
        const est = estimate(g, a, obj, mode);
        if (typeof est === 'string' || est.hours > 24 * 16) continue;
        options.push({ target: obj, id: a.id, mode, hours: est.hours });
      }
    }
    const wings = matchWings(options);
    if (wings.length < ring.objectives.length) continue;
    const check = pincer(g, enemy.id, wings, false);
    if (typeof check === 'string') continue;

    const wingArmies = wings.map((w) => ready.find((a) => a.id === w.id)!);
    const paths = check.plans.map((pl) => [pl.columns[0].army.at, ...pl.columns[0].route.path]);
    list.push({
      id: `encircle-${enemy.id}`,
      kind: 'encirclement',
      badge: 'KESSELSCHLACHT · CUT SUPPLY',
      title: `Encircle ${enemy.name} at ${enemy.at}`,
      why: `Seizes ${ring.objectives.join(' & ')} simultaneously to sever ${enemy.name}'s supply line (${Math.round(enemy.troops / 1000)}k troops drop to 0% supply, −65% power and starve into surrender).`,
      forces: wingArmies.map((a) => a.name).join(' + '),
      theater: sectorTheater(ep),
      target: ring.objectives[0],
      axes: paths.map((path, i) => ({
        label: wingArmies[i].name,
        path,
        kind: 'land',
        color: i % 2 === 0 ? '#9c3222' : '#1f5a7a',
      })),
      ring: {
        ...ring,
        wings,
        paths,
      },
      score: 120 + enemy.troops / 4000 - ring.objectives.length * 10,
      action: { type: 'encirclement', enemyId: enemy.id, wings },
    });
  }

  // Gather hostile frontier sectors in play
  const hostileSectors = Object.values(g.land).filter(
    (p) =>
      inTheater(p) &&
      atWar(g, g.player, p.owner) &&
      p.links.some((k) => friendly(g, g.player, g.land[k].owner)),
  );

  const straitBySector = new Map(worldStraits().map((s) => [s.sector, s.name]));

  // 2. SYNCHRONIZED 2-FRONT PINCERS (+35% Flank & Frontage)
  for (const target of hostileSectors) {
    const candidates = ready
      .map((a) => {
        const mode: ColumnMode = a.armor && c.stock.oil > 30 ? 'Motorized' : 'March';
        const est = estimate(g, a, target.name, mode);
        if (typeof est === 'string' || est.hours > 24 * 12) return undefined;
        return { a, mode, est, approach: est.path.at(-2) ?? a.at };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((l, r) => l.est.hours - r.est.hours);

    // Pick up to 3 columns coming from distinct approach sectors so fronts >= 2
    const chosen: typeof candidates = [];
    const seenApproaches = new Set<string>();
    for (const cand of candidates) {
      if (seenApproaches.has(cand.approach)) continue;
      seenApproaches.add(cand.approach);
      chosen.push(cand);
      if (chosen.length >= 3) break;
    }
    if (chosen.length < 2) continue;

    const directive: Directive = {
      target: target.name,
      preparation: 0,
      columns: chosen.map((x) => ({ id: x.a.id, mode: x.mode, release: 'Timed' })),
    };
    const plan = timetable(g, directive);
    if (typeof plan === 'string' || plan.fronts < 2) continue;
    if (plan.ratio !== undefined && plan.ratio < 0.85) continue;

    const lead = plan.columns[0];
    const air = bestAirSupport(g, target, g.land[lead.approach]);
    const airNote = air
      ? ` + ${air.mission.toLowerCase()} from ${air.base}${air.mission === 'Air cover' ? ' on contact' : ''}`
      : '';
    const isCapital = g.countries[target.owner]?.capital === target.name;
    const oddsText = plan.ratio ? `${plan.ratio.toFixed(1)}:1 odds · ` : '';

    list.push({
      id: `pincer-${target.name}`,
      kind: 'pincer',
      badge: `PINCER FLANK · ${plan.fronts} FRONTS (+35%)`,
      title: `Converge on ${target.name}${isCapital ? ' ★' : ''}`,
      why: `${oddsText}Synchronizes ${chosen.length} columns from separate directions so faster units strike on the exact same hour (+35% flank power, +35% frontage & 1.5× morale shock)${airNote}.`,
      forces: chosen.map((x) => x.a.name).join(' + ') + (air ? ` + ${air.base} Air Wing` : ''),
      theater: sectorTheater(target),
      target: target.name,
      axes: [
        ...chosen.map((x, i) => ({
          label: x.a.name,
          path: [x.a.at, ...x.est.path],
          kind: 'land' as const,
          color: ['#9c3222', '#1f5a7a', '#236348'][i % 3],
        })),
        ...(air
          ? [
              {
                label: air.mission,
                path: [air.base, target.name],
                kind: 'air' as const,
                color: '#c98a2c',
              },
            ]
          : []),
      ],
      score:
        95 +
        (isCapital ? 45 : 0) +
        plan.fronts * 14 +
        (plan.ratio ? Math.min(35, plan.ratio * 12) : 8),
      action: {
        type: 'directive',
        directive,
        airBase: air?.base,
        airMission: air?.mission,
      },
    });
  }

  // 3. ARMORED BLITZKRIEG SPEARHEAD (Combined Arms + Fast Motorized Breakthrough)
  for (const armor of ready.filter((a) => a.armor && c.stock.oil >= 25)) {
    const origin = g.land[armor.at];
    if (!inTheater(origin)) continue;
    const targets = origin.links
      .map((k) => g.land[k])
      .filter((q) => q && atWar(g, g.player, q.owner) && height[q.terrain] <= 2);

    for (const q of targets) {
      const est = estimate(g, armor, q.name, 'Motorized');
      if (typeof est === 'string') continue;
      const escort = ready
        .filter(
          (a) =>
            !armored(a) &&
            a.supply >= 40 &&
            a.equipment >= 50 &&
            Math.min(a.troops, armor.troops) >= (a.troops + armor.troops) * 0.15 &&
            a.at !== armor.at,
        )
        .sort((a, b) => km(g.land[a.at], q) - km(g.land[b.at], q))
        .find((a) =>
          g.land[a.at].links.some(
            (k) =>
              k === q.name ||
              (g.land[k].links.includes(q.name) && friendly(g, g.player, g.land[k].owner)),
          ),
        );
      if (!escort || armor.equipment < 50 || armor.supply < 40) continue;
      const joint = timetable(g, blitzOrders(armor.id, escort.id, q.name));
      if (
        typeof joint === 'string' ||
        joint.fuel > c.stock.oil ||
        (joint.ratio !== undefined && joint.ratio < 0.85)
      )
        continue;
      const infantry = joint.columns[1];
      const hasRiver = !!origin.crossings[q.name];
      const useBridges = hasRiver && g.ops.stores.bridges > 0 && armor.bridgeUntil <= g.hour;
      const useShells = g.ops.stores.shells > 0 && armor.supportUntil <= joint.arrival;
      const air = bestAirSupport(g, q, origin);
      const perks = [
        'Assault (+20%)',
        '68 km/d Motorized',
        useBridges ? `Pontoon (${origin.crossings[q.name]})` : '',
        useShells ? 'Barrage on contact if shells remain' : '',
        air
          ? `${air.mission} (${air.base})${air.mission === 'Air cover' ? ' on contact if available' : ''}`
          : '',
      ]
        .filter(Boolean)
        .join(' + ');

      list.push({
        id: `blitz-${armor.id}-${q.name}`,
        kind: 'blitzkrieg',
        badge: 'BLITZKRIEG SPEARHEAD',
        title: `${armor.name} → ${q.name}`,
        why: `Time armor and infantry to meet in ${joint.arrival - g.hour}h · ${joint.fuel} fuel for movement. Combined arms requires both columns in contact. ${perks}.`,
        forces: armor.name + ' + ' + escort.name + (air ? ` + ${air.base} Air Wing` : ''),
        theater: sectorTheater(q),
        target: q.name,
        axes: [
          { label: armor.name, path: [armor.at, ...est.path], kind: 'land', color: '#9c3222' },
          {
            label: escort.name,
            path: [escort.at, ...infantry.route.path],
            kind: 'land',
            color: '#234c68',
          },
          ...(air
            ? [
                {
                  label: air.mission,
                  path: [air.base, q.name],
                  kind: 'air' as const,
                  color: '#c98a2c',
                },
              ]
            : []),
        ],
        score:
          126 +
          (q.terrain === 'plains' ? 16 : 6) +
          (useBridges ? 10 : 0) +
          (useShells ? 8 : 0) +
          (g.countries[q.owner]?.capital === q.name ? 30 : 0),
        action: {
          type: 'blitzkrieg',
          armyId: armor.id,
          infantryId: escort.id,
          target: q.name,
          mode: 'Motorized',
          airBase: air?.base,
          airMission: air?.mission,
          useBridges,
          useShells,
        },
      });
    }
  }

  // 4. JOINT AMPHIBIOUS LANDING + NAVAL GUNFIRE ESCORT
  if (c.stock.oil >= 30) {
    const portArmies = ready.filter((a) => g.land[a.at].sites.port > 0 && inTheater(g.land[a.at]));
    const enemyCoasts = Object.values(g.land).filter(
      (p) =>
        p.coast && atWar(g, g.player, p.owner) && (p.sites.port > 0 || straitBySector.has(p.name)),
    );
    for (const a of portArmies.slice(0, 4)) {
      for (const coast of enemyCoasts) {
        if (!inTheater(coast) && km(g.land[a.at], coast) > 3200) continue;
        const sea = seaRoute(g, g.player, a.at, coast.name);
        if (!sea || sea.distance > 3400) continue;
        if (typeof checkRoute(g, a, coast.name, 'Transport') === 'string') continue;

        const defenders = g.armies
          .filter((b) => b.at === coast.name && atWar(g, g.player, b.nation) && visible(g, b))
          .reduce((s, b) => s + b.troops, 0);
        if (defenders > a.troops * 1.15) continue;

        const supportFleet = fleets.find((f) => {
          const score = fleetScore(g, f);
          const mission: 'Bombard' | 'Patrol' = score.gun >= 15 ? 'Bombard' : 'Patrol';
          const r = seaRoute(g, g.player, f.base, coast.name);
          return !!r && r.distance <= navalRadius(g, f, mission);
        });
        const fleetMission: 'Bombard' | 'Patrol' | undefined = supportFleet
          ? fleetScore(g, supportFleet).gun >= 15
            ? 'Bombard'
            : 'Patrol'
          : undefined;

        list.push({
          id: `amphib-${a.id}-${coast.name}`,
          kind: 'amphibious',
          badge: supportFleet ? 'JOINT AMPHIBIOUS + FLEET' : 'AMPHIBIOUS LANDING',
          title: `Sea Landing at ${coast.name}`,
          why: supportFleet
            ? `${supportFleet.name} sails ahead on ${fleetMission} (${fleetMission === 'Bombard' ? '+22% naval gunfire & ' : ''}convoy escort) while ${a.name} embarks from ${a.at} to open a coastal front.`
            : `Embarks ${a.name} from ${a.at} across ${Math.round(sea.distance)} km of open sea lane to seize ${coast.name} behind the enemy front.`,
          forces: a.name + (supportFleet ? ` + ${supportFleet.name}` : ''),
          theater: sectorTheater(coast),
          target: coast.name,
          axes: [
            { label: a.name, path: [a.at, coast.name], kind: 'sea', color: '#9c3222' },
            ...(supportFleet && supportFleet.at !== coast.name
              ? [
                  {
                    label: supportFleet.name,
                    path: [supportFleet.at, coast.name],
                    kind: 'sea' as const,
                    color: '#2b6cb0',
                  },
                ]
              : []),
          ],
          score: 82 + (supportFleet ? 18 : 0) + coast.sites.port * 8,
          action: {
            type: 'amphibious',
            armyId: a.id,
            target: coast.name,
            fleetId: supportFleet?.id,
            fleetMission,
          },
        });
      }
    }
  }

  // 5. STRATEGIC CHOKEPOINT STRAIT OR 2× OILFIELD SEIZURE
  for (const prize of Object.values(g.land)) {
    if (!inTheater(prize) || !atWar(g, g.player, prize.owner)) continue;
    const straitName = straitBySector.get(prize.name);
    const isOil = majorOilfields.has(prize.name);
    if (!straitName && !isOil) continue;

    const striker = ready
      .filter((a) => route(g, g.player, a.at, prize.name, false, a, 'March').length > 0)
      .sort((a, b) => km(g.land[a.at], prize) - km(g.land[b.at], prize))[0];
    if (!striker) continue;
    const mode: Mode = striker.armor && c.stock.oil > 30 ? 'Motorized' : 'March';
    const est = estimate(g, striker, prize.name, mode);
    if (typeof est === 'string' || est.hours > 24 * 18) continue;

    list.push({
      id: `prize-${prize.name}`,
      kind: 'strategic',
      badge: straitName ? 'STRATEGIC STRAIT' : 'STRATEGIC 2× OILFIELD',
      title: straitName ? `Capture ${prize.name} (${straitName})` : `Seize ${prize.name} Oilfields`,
      why: straitName
        ? `Taking ${prize.name} locks enemy warships & supply convoys out of the ${straitName} sea passage.`
        : `Captures a major WWII oil hub yielding 2× fuel (+8 oil/day undamaged) while starving enemy armor and fleets.`,
      forces: striker.name,
      theater: sectorTheater(prize),
      target: prize.name,
      axes: [
        { label: striker.name, path: [striker.at, ...est.path], kind: 'land', color: '#b7791f' },
      ],
      score: 88 + (straitName ? 14 : 12) - est.hours * 0.05,
      action: {
        type: 'directive',
        directive: {
          target: prize.name,
          preparation: 0,
          columns: [{ id: striker.id, mode, release: 'Timed' }],
        },
      },
    });
  }

  // 6. CARRIER AIR STRIKE & U-BOAT WOLFPACK CONVOY BLOCKADE
  if (c.stock.oil >= 20) {
    const enemyPorts = Object.values(g.land)
      .filter((p) => p.coast && p.sites.port > 0 && atWar(g, g.player, p.owner))
      .sort((a, b) => b.sites.port - a.sites.port);

    for (const f of fleets) {
      if (!g.land[f.at] || (!inTheater(g.land[f.at]) && theaterFilter)) continue;
      const subs = countHull(f, 'Submarine') > 0 && countHull(f, 'Submarine') === f.ships.length;
      const carriers = countHull(f, 'Carrier') >= 1 && g.hour >= f.readyAt;
      if (!subs && !carriers) continue;
      const mission: NavalMission = carriers ? 'Strike' : 'Raiding';
      const limit = navalRadius(g, f, mission);
      const port = enemyPorts.find((p) => {
        if (p.name === f.at && f.mission === mission) return false;
        const r = seaRoute(g, g.player, f.base, p.name);
        return !!r && r.distance <= limit;
      });
      if (!port) continue;

      list.push({
        id: `naval-${f.id}-${port.name}`,
        kind: 'naval',
        badge: carriers ? 'CARRIER AIR STRIKE' : 'WOLFPACK CONVOY RAID',
        title: carriers ? `Carrier Strike on ${port.name}` : `Wolfpack Blockade off ${port.name}`,
        why: carriers
          ? `Launches carrier torpedo & dive bombers against enemy warships and Lv.${port.sites.port} port facilities at ${port.name} beyond surface gun range.`
          : `Stations ${f.name} across ${port.name}'s sea approaches to cut enemy overseas convoy supply by up to −35%.`,
        forces: f.name,
        theater: sectorTheater(port),
        target: port.name,
        axes: [{ label: f.name, path: [f.at, port.name], kind: 'sea', color: '#2b6cb0' }],
        score: (carriers ? 84 : 78) + port.sites.port * 4,
        action: { type: 'naval', fleetId: f.id, mission, target: port.name },
      });
    }
  }

  // Deduplicate closely overlapping proposals and return top ranked moves
  const seenTargets = new Map<string, number>();
  return list
    .sort((a, b) => b.score - a.score)
    .filter((m) => {
      const key = `${m.kind}:${m.target}`;
      const count = seenTargets.get(key) ?? 0;
      if (count >= 1) return false;
      seenTargets.set(key, count + 1);
      return true;
    })
    .slice(0, 8);
}

function blitzOrders(armor: string, infantry: string, target: string): Directive {
  return {
    target,
    preparation: 0,
    columns: [armor, infantry].map((id) => ({ id, mode: 'Motorized', release: 'Timed' })),
  };
}

/** Executes a chosen maneuver in one coordinated action. Returns '' on success or an error string. */
export function executeManeuver(g: Game, m: Maneuver): string {
  const c = g.countries[g.player];
  const targetProv = g.land[m.target];
  if (targetProv && atWar(g, g.player, targetProv.owner) && !authorized(g, c, targetProv)) {
    c.invasions = [...new Set([...c.invasions, targetProv.owner])];
  }
  const act = m.action;
  switch (act.type) {
    case 'encirclement': {
      for (const w of act.wings) {
        const a = armyOf(g, g.player).find((x) => x.id === w.id);
        if (a) a.auto = false;
      }
      const res = pincer(g, act.enemyId, act.wings, true);
      return typeof res === 'string' ? res : '';
    }
    case 'directive': {
      for (const col of act.directive.columns) {
        const a = armyOf(g, g.player).find((x) => x.id === col.id);
        if (a) a.auto = false;
      }
      const err = issueDirective(g, act.directive);
      if (err) return err;
      const lead = armyOf(g, g.player).find((a) => a.id === act.directive.columns[0].id);
      if (act.airMission === 'Air cover' && lead?.order)
        lead.order.coverBaseOnContact = act.airBase;
      else if (act.airBase && act.airMission) {
        const error = sortie(g, act.airBase, act.directive.target, act.airMission);
        if (error) report(g, 'Air mission scrubbed. ' + error);
      }
      return '';
    }
    case 'blitzkrieg': {
      const a = armyOf(g, g.player).find((x) => x.id === act.armyId);
      const infantry = armyOf(g, g.player).find((x) => x.id === act.infantryId);
      if (
        !a ||
        !infantry ||
        a.order ||
        infantry.order ||
        !atWar(g, g.player, g.land[act.target].owner)
      )
        return 'Commands or objective changed. Review the offensive again.';
      const directive = blitzOrders(a.id, infantry.id, act.target);
      const err = issueDirective(g, directive);
      if (err) return err;
      infantry.auto = a.auto = false;
      a.stance = 'Assault';
      if (act.useBridges) useStores(g, a, 'bridges');
      if (act.useShells) a.order!.barrageOnContact = true;
      if (act.airMission === 'Air cover') a.order!.coverBaseOnContact = act.airBase;
      else if (act.airBase && act.airMission) {
        const error = sortie(g, act.airBase, act.target, act.airMission);
        if (error) report(g, 'Air mission scrubbed. ' + error);
      }
      report(g, `${a.name} and ${infantry.name} · Coordinated breakthrough toward ${act.target}.`);
      return '';
    }
    case 'amphibious': {
      const a = armyOf(g, g.player).find((x) => x.id === act.armyId);
      if (!a) return 'Landing force is no longer available.';
      a.auto = false;
      if (act.fleetId && act.fleetMission) {
        const f = fleetsOf(g, g.player).find((x) => x.id === act.fleetId);
        if (f && !f.target) {
          f.auto = false;
          orderFleet(g, f, act.fleetMission, act.target);
        }
      }
      const err = assign(g, a, act.target, 'Transport');
      if (err) return err;
      report(g, `Joint amphibious operation launched toward ${act.target}.`);
      return '';
    }
    case 'naval': {
      const f = fleetsOf(g, g.player).find((x) => x.id === act.fleetId);
      if (!f) return 'Fleet is no longer available.';
      f.auto = false;
      return orderFleet(g, f, act.mission, act.target);
    }
  }
}

export interface StrikePreview {
  target: string;
  axes: ManeuverAxis[];
  fronts: number;
  totalTroops: number;
  canSync: boolean;
  arrivalHours: number;
  hostile: boolean;
}

/** Previews a multi-army Strike Group converging on a single destination sector. */
export function previewStrikeGroup(
  g: Game,
  armyIds: string[],
  target: string,
): StrikePreview | string {
  const dest = g.land[target];
  if (!dest) return 'Select a valid target sector.';
  const units = armyIds
    .map((id) => armyOf(g, g.player).find((a) => a.id === id))
    .filter((a): a is Army => !!a && a.at !== target);
  if (!units.length) return 'Select at least one army outside the destination.';

  const c = g.countries[g.player];
  const hostile = atWar(g, g.player, dest.owner);
  if (!hostile && !friendly(g, g.player, dest.owner))
    return `At peace with ${g.countries[dest.owner].name}. Declare war or request staging rights first.`;

  const axes: ManeuverAxis[] = [];
  const approaches = new Set<string>();
  const syncCols: { id: string; mode: ColumnMode }[] = [];
  let maxHours = 0;
  let totalTroops = 0;
  const colors = ['#9c3222', '#1f5a7a', '#236348', '#6b46c1'];

  for (const [i, a] of units.entries()) {
    const landMode: ColumnMode = a.armor && c.stock.oil > 25 ? 'Motorized' : 'March';
    const landEst = estimate(g, a, target, landMode);
    if (typeof landEst !== 'string') {
      axes.push({
        label: a.name,
        path: [a.at, ...landEst.path],
        kind: 'land',
        color: colors[i % colors.length],
      });
      approaches.add(landEst.path.at(-2) ?? a.at);
      if (!unavailable(a)) syncCols.push({ id: a.id, mode: landMode });
      maxHours = Math.max(maxHours, landEst.hours);
      totalTroops += a.troops;
      continue;
    }
    const seaEst = estimate(g, a, target, 'Transport');
    if (typeof seaEst !== 'string') {
      axes.push({
        label: a.name,
        path: [a.at, ...seaEst.path],
        kind: 'sea',
        color: colors[i % colors.length],
      });
      approaches.add('sea:' + a.at);
      maxHours = Math.max(maxHours, seaEst.hours);
      totalTroops += a.troops;
    }
  }

  if (!axes.length) return `Selected Strike Group cannot reach ${target}.`;
  const canSync =
    syncCols.length >= 2 &&
    syncCols.length === axes.length &&
    typeof timetable(g, {
      target,
      preparation: 0,
      columns: syncCols.map((col) => ({ ...col, release: 'Timed' })),
    }) !== 'string';

  return {
    target,
    axes,
    fronts: approaches.size,
    totalTroops,
    canSync,
    arrivalHours: maxHours,
    hostile,
  };
}

/** Issues coordinated orders for a multi-army Strike Group (`sync = true` aligns arrival hours). */
export function launchStrikeGroup(g: Game, armyIds: string[], target: string, sync = true): string {
  const dest = g.land[target];
  if (!dest) return 'Select a destination.';
  const c = g.countries[g.player];
  if (atWar(g, g.player, dest.owner) && !authorized(g, c, dest)) {
    c.invasions = [...new Set([...c.invasions, dest.owner])];
  }

  const units = armyIds
    .map((id) => armyOf(g, g.player).find((a) => a.id === id))
    .filter((a): a is Army => !!a && a.at !== target);
  if (!units.length) return 'No valid Strike Group armies selected.';

  if (sync && units.length >= 2 && units.every((a) => !unavailable(a))) {
    const columns = units.map((a) => ({
      id: a.id,
      mode: (a.armor && c.stock.oil > 25 ? 'Motorized' : 'March') as ColumnMode,
      release: 'Timed' as const,
    }));
    const err = issueDirective(g, { target, preparation: 0, columns });
    if (!err) {
      for (const a of units) a.auto = false;
      return '';
    }
  }

  let launched = 0;
  for (const a of units) {
    if (a.fighting || a.assembling) continue;
    const landMode: Mode = a.armor && c.stock.oil > 25 ? 'Motorized' : 'March';
    a.auto = false;
    if (!assign(g, a, target, landMode) || !assign(g, a, target, 'Transport')) {
      launched++;
    }
  }
  if (!launched) return `No selected commands could start toward ${target}.`;
  report(
    g,
    `Strike Group · ${launched} ${launched === 1 ? 'command' : 'commands'} advancing on ${target}.`,
  );
  return '';
}
