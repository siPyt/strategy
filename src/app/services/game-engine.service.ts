import {
  Army,
  Atlas,
  CampaignRules,
  Country,
  Game,
  Province,
  armyOf,
  atWar,
  clamp,
  dateCode,
  friendly,
  inAssault,
  km,
  report,
  tech,
} from '../models/game.types';
import { initialState } from './game-data.service';
import {
  assign,
  dailyCondition,
  maritime,
  refreshSupply,
  trace,
  travelHours,
  progressPerHour,
  marchRest,
  dailyFuel,
  congestion,
  consumeRations,
  rationHours,
} from './logistics.service';
import { economy, fieldReplacements } from './economy.service';
import { momentum, peace } from './diplomacy.service';
import { weather } from './weather.service';
import { plan, callReserves } from './planning.service';
import { executeFieldOrders } from './field-orders.service';
import { serviceRoad, releaseReserves } from './supply-road.service';
import { authorized, occupationLeft, recordAttack, supplyBase } from './campaign-rules';
import { recordContacts } from './recon.service';
import { resolveObjectives } from './operations.service';
import { fight, closeReports } from './battle.service';
import { releaseOrders, assembleColumns } from './orders.service';
import { advanceOperations } from './grand-operations.service';
import {
  deploymentArrived,
  headquarters,
  recordAdvance,
  standDown,
  trailHours,
} from './front.service';
import { tickNavy, transportInterdicted } from './navy.service';
import { autoReinforcePlayer } from './theater-command.service';
import { closeWeek, snapshot } from './council.service';
export { power } from './battle.service';

export function campaign(
  atlas: Atlas,
  player = 'DE',
  options: Partial<CampaignRules> & { openingOrders?: boolean } = {},
) {
  const g = initialState(atlas, player, options);
  if (player === 'DE' ? options.openingOrders : g.difficulty === 'Hard') {
    const german = armyOf(g, 'DE');
    g.countries.DE.invasions.push('PL');
    for (const [index, dest] of [
      'Częstochowa',
      'Mława',
      'Bydgoszcz',
      'Katowice',
      'Poznań',
    ].entries()) {
      const a = german[index];
      assign(g, a, dest, a.armor ? 'Motorized' : 'March');
    }
    report(
      g,
      player === 'DE'
        ? 'Five armies have orders to enter Poland. Open Briefing to halt them.'
        : 'German armies are advancing into Poland.',
    );
  } else {
    report(
      g,
      g.difficulty +
        ' · ' +
        g.pace +
        ' campaign. Your armies await orders. Open Campaign to change the rules.',
    );
  }
  refreshSupply(g);
  economy(g, false);
  g.ops.council = { opening: snapshot(g) };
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
  if (a.front) standDown(g, a);
  for (const child of g.armies) {
    if (child.attachment?.parent !== a.id) continue;
    child.attachment = undefined;
    if (child.order?.deployment === 'Regroup') child.order = undefined;
    if (child.nation === g.player)
      report(g, child.name + ' lost its parent headquarters and is now independent.', true);
  }
  if (!a.attachment && !c.captured.includes(a.commander)) c.captured.push(a.commander);
  g.armies.splice(g.armies.indexOf(a), 1);
  for (const b of armyOf(g, c.id)) b.morale = clamp(b.morale - share * 30);
  const captor =
    victor ??
    a.captor ??
    g.land[a.at].links.map((k) => g.land[k].owner).find((id) => atWar(g, c.id, id)) ??
    c.wars[0];
  if (captor && atWar(g, c.id, captor)) {
    if (captor === g.player) {
      g.ops.captured += a.troops;
      const ring = g.ops.rings?.find((r) => r.armyId === a.id && r.target === a.at && !r.prisoners);
      if (ring) ring.prisoners = a.troops;
    }
    g.countries[captor].stock.steel += a.equipment * 0.25;
    momentum(g, captor, Math.round(share * 22), a.at);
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

function retreat(g: Game, a: Army, victor?: string, battle?: Province) {
  a.field = undefined;
  const start = g.land[a.at],
    c = g.countries[a.nation];
  const base = g.land[supplyBase(g, c)];
  const exits = (p: Province) =>
    p.links
      .filter(
        (k) =>
          friendly(g, c.id, g.land[k].owner) &&
          !g.armies.some(
            (b) =>
              !b.order?.schedule?.waiting && b.order?.path[0] === k && atWar(g, c.id, b.nation),
          ),
      )
      .sort((u, v) => km(g.land[u], base) - km(g.land[v], base));
  const first = exits(start)[0];
  if (!first || a.supply === 0 || a.troops < Math.min(1000, a.strength * 0.1)) {
    surrender(g, a, victor);
    return;
  }
  const second = exits(g.land[first]).find((k) => k !== start.name);
  // Attackers fight at the objective while still based in the approach sector.
  // Record both before discarding the order and resetting morale.
  if (c.id === g.player) {
    const path = [start.name, first];
    if (battle && battle !== start) path.unshift(battle.name);
    if (second) path.push(second);
    const morale = Math.floor(a.morale);
    a.rout = { path, morale, hour: g.hour };
    const foe =
      battle &&
      g.armies.find(
        (b) =>
          atWar(g, c.id, b.nation) &&
          (b.at === battle.name || (inAssault(b.order) && b.order?.path[0] === battle.name)),
      );
    const against = foe ? ' against ' + foe.name : '';
    const message =
      a.name +
      ' broke at ' +
      morale +
      '% morale' +
      against +
      ' and retreated. ' +
      path.join(' → ') +
      '.';
    report(g, message, true, a.id);
    const entry =
      battle &&
      g.ops.battles.find(
        (b) => b.place === battle.name && b.last === g.hour && b.forces.some((f) => f.id === a.id),
      );
    if (entry) (entry.retreats ??= []).push(message);
  }
  a.at = second ?? first;
  a.order = undefined;
  Object.assign(a, trace(g, a));
  a.post = undefined;
  a.morale = a.trait === 'Ordered Withdrawal' ? 47 : 32;
  a.fighting = false;
  a.assembling = 2;
  a.dug = 0;
}

function advance(g: Game, a: Army) {
  const order = a.order;
  if (!order || a.assembling || (order.schedule?.waiting && order.progress < 1)) return;
  const c = g.countries[a.nation],
    end = g.land[order.path[0]],
    origin = g.land[a.at];
  const friendlyEnd = friendly(g, a.nation, end.owner);
  if (order.deployment === 'Regroup' && headquarters(g, a)?.at !== order.path.at(-1)) {
    a.order = undefined;
    if (c.id === g.player)
      report(g, a.name + ' halted. Parent headquarters left the meeting point.', true);
    return;
  }
  const blockedRail = order.mode === 'Rail' && (origin.damage > 20 || end.damage > 20);
  if (
    blockedRail ||
    (order.followThrough && end.owner !== order.followThrough) ||
    (order.deployment && (!friendlyEnd || !friendly(g, c.id, g.land[order.path.at(-1)!].owner))) ||
    (!!order.relief && !friendly(g, c.id, g.land[order.path.at(-1)!].owner)) ||
    (a.nation !== g.player &&
      (!authorized(g, c, end) || !authorized(g, c, g.land[order.path.at(-1)!]))) ||
    (!friendlyEnd &&
      (!atWar(g, a.nation, end.owner) ||
        order.path.length > 1 ||
        order.mode === 'Rail' ||
        order.mode === 'Evacuate'))
  ) {
    a.order = undefined;
    a.post = undefined;
    if (c.id === g.player) report(g, a.name + ' halted. Route to ' + end.name + ' closed.', true);
    return;
  }
  // A completed road leg is no longer a drive. Fighting formations still
  // pay the combat fuel cost in fight(), even during a prolonged engagement.
  if (order.progress === 1 && !maritime(order.mode)) return end;
  if (marchRest(g, a)) return;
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
    if (
      order.mode === 'Transport' &&
      order.elapsed % 24 === 0 &&
      transportInterdicted(g, a.nation, origin, end)
    ) {
      a.troops = Math.ceil(a.troops * 0.96);
      a.morale = clamp(a.morale - 4);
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
  return end;
}

function arrive(g: Game, a: Army, end: Province) {
  const order = a.order!,
    c = g.countries[a.nation];
  if (atWar(g, a.nation, end.owner)) {
    if (!maritime(order.mode)) recordAdvance(g, a, end.name);
    const former = g.countries[end.owner],
      capital = former.capital === end.name;
    end.owner = a.nation;
    const home = g.countries[end.core];
    if (home.capital === end.name) trackCapital(g, home);
    end.damage = 65;
    end.works = undefined;
    former.support = clamp(former.support - (capital ? 32 : 4));
    c.support = clamp(c.support + 1);
    momentum(g, c.id, capital ? 12 : 2, end.name);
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
    a.field = order.after;
    a.order = undefined;
    if (a.nation === g.player) report(g, a.name + ' reached ' + end.name + '.');
    if (order.deployment) deploymentArrived(g, a, order.deployment);
  }
}

// Assaults remain based in their last friendly sector until the defenders break.
// Allocate each command to just one fight before any sector can change hands.
function coverApproaches(g: Game, incoming: Map<Province, Army[]>) {
  const committed = new Set<Army>();
  for (const [target, units] of incoming) {
    for (const a of units) {
      if (inAssault(a.order) && atWar(g, a.nation, target.owner)) committed.add(a);
    }
  }
  const contested = new Map<Province, Army[]>();
  for (const a of committed) {
    const home = g.land[a.at];
    if (contested.has(home)) continue;
    const threats = incoming
      .get(home)
      ?.filter((b) => committed.has(b) && atWar(g, a.nation, b.nation));
    if (!threats?.length) continue;
    const guarded = g.armies.some(
      (b) =>
        b.at === home.name &&
        !committed.has(b) &&
        threats.some((t) => atWar(g, b.nation, t.nation)),
    );
    if (!guarded) contested.set(home, threats);
  }
  while (contested.size) {
    // Resolve outside attacks first. In a closed cycle the larger force has
    // the initiative, with location breaking exact ties independently of IDs.
    const priority = [...contested].map(([home, threats]) => {
      const active = threats.filter((a) => committed.has(a));
      const outside = active.some((a) => !contested.has(g.land[a.at]));
      return { home, outside, troops: active.reduce((sum, a) => sum + a.troops, 0) };
    });
    const first = priority.sort(
      (a, b) =>
        Number(b.outside) - Number(a.outside) ||
        b.troops - a.troops ||
        a.home.name.localeCompare(b.home.name),
    )[0];
    contested.delete(first.home);
    if (!first.troops) continue;
    for (const a of committed) {
      if (a.at !== first.home.name) continue;
      const target = a.order!.path[0];
      committed.delete(a);
      a.order = undefined;
      a.post = undefined;
      a.intent = undefined;
      if (a.nation === g.player)
        report(
          g,
          a.name + ' broke off the attack on ' + target + ' to defend ' + a.at + '.',
          true,
          a.id,
        );
    }
  }
  return committed;
}

// Finish movement before calculating combat. A column reaching an allied sector
// this hour can join the defense. Each sector resolves a single exchange of fire.
function resolveMovement(g: Game) {
  let territoryChanged = false;
  const incoming = new Map<Province, Army[]>();
  const marches = g.armies.filter((a) => a.order).sort((a, b) => a.id.localeCompare(b.id));
  for (const a of marches) {
    const p = advance(g, a);
    if (!p) continue;
    if (!incoming.has(p)) incoming.set(p, []);
    incoming.get(p)!.push(a);
  }
  assembleColumns(g, incoming);
  for (const [p, units] of incoming) {
    for (const a of units) {
      if (!a.order || !friendly(g, a.nation, p.owner)) continue;
      if (g.armies.some((b) => b.at === p.name && atWar(g, a.nation, b.nation))) continue;
      arrive(g, a, p);
    }
  }
  const committed = coverApproaches(g, incoming);
  for (const [p, units] of incoming) {
    const attackers = units.filter((a) => committed.has(a) && g.armies.includes(a) && !a.fighting);
    if (!attackers.length) continue;
    const playerForce = attackers.find((a) => a.nation === g.player);
    if (playerForce && atWar(g, g.player, p.owner)) {
      recordAttack(g, p, maritime(playerForce.order!.mode) ? 'Landing' : 'Land');
    }
    const defenders = g.armies
      .filter(
        (b) =>
          b.at === p.name &&
          !committed.has(b) &&
          !b.fighting &&
          attackers.some((a) => atWar(g, a.nation, b.nation)),
      )
      .sort((a, b) => a.id.localeCompare(b.id));
    if (!defenders.length) {
      for (const a of attackers) {
        if (atWar(g, a.nation, p.owner)) territoryChanged = true;
        if (friendly(g, a.nation, p.owner) || atWar(g, a.nation, p.owner)) arrive(g, a, p);
      }
      continue;
    }
    const broken = fight(g, p, attackers, defenders);
    if (g.hour % 6 === 0)
      callReserves(
        g,
        p,
        attackers.filter((a) => !broken.includes(a)),
        defenders.filter((a) => !broken.includes(a)),
      );
    for (const a of broken) {
      const enemy = (attackers.includes(a) ? defenders : attackers)[0];
      retreat(g, a, enemy.nation, p);
      if (enemy.trait === 'Relentless Pursuit') a.morale = clamp(a.morale - 12);
    }
  }
  return territoryChanged;
}

function trackCapital(g: Game, c: Country) {
  const capital = g.land[c.capital];
  if (c.defeated || !atWar(g, c.id, capital.owner) || friendly(g, c.id, capital.owner)) {
    c.capitalLostAt = undefined;
  } else if (c.capitalLostAt === undefined) {
    c.capitalLostAt = g.hour;
    if (g.pace === 'Long' && (c.id === g.player || capital.owner === g.player))
      report(
        g,
        c.capital +
          ' has fallen. ' +
          c.name +
          ' can resist for at least ' +
          occupationLeft(g, c) +
          ' days. Liberation resets the clock.',
        true,
      );
  }
}

function status(g: Game, c: Country) {
  trackCapital(g, c);
  if (c.defeated || !c.wars.length) return;
  const capital = g.land[c.capital];
  if (
    c.capitalLostAt !== undefined &&
    !occupationLeft(g, c) &&
    (!armyOf(g, c.id).length || c.support <= 15)
  ) {
    const victor = g.countries[capital.owner];
    c.defeated = true;
    c.capitalLostAt = undefined;
    c.firstStrike = undefined;
    c.invasions = [];
    for (const a of armyOf(g, c.id)) surrender(g, a, victor.id);
    for (const f of g.fleets ?? []) if (f.nation === c.id) f.ships = [];
    g.shipyard = (g.shipyard ?? []).filter((s) => s.nation !== c.id);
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
    momentum(g, victor.id, 18, c.capital);
    report(g, c.name + ' capitulates to ' + victor.name + '.', true);
    if (c.id === g.player) g.outcome = 'Defeat';
    else if (victor.id === g.player && !victor.wars.length) g.outcome = 'Victory';
  } else if (
    g.pace === 'Standard' &&
    c.support < 10 &&
    c.id !== g.player &&
    capital.owner === c.id
  ) {
    for (const id of [...c.wars]) peace(g, c, g.countries[id]);
  }
}

export function tick(g: Game, hours = 1) {
  for (let i = 0; i < hours && !g.outcome; i++) {
    const prev = dateCode(g);
    g.hour++;
    const trails = g.ops.advances;
    while (trails?.length && trails[0].hour + trailHours <= g.hour) trails.shift();
    if (dateCode(g) !== prev) {
      const entry = tech.find(([date]) => date === dateCode(g));
      if (entry) report(g, entry[1] + '.');
      if (dateCode(g) === 194005) g.countries.GB.leader = 'Winston Churchill';
    }
    releaseOrders(g);
    for (const a of g.armies) a.fighting = false;
    const territoryChanged = resolveMovement(g);
    tickNavy(g);
    closeReports(g);
    recordContacts(g);
    if (territoryChanged || g.hour % 6 === 0) refreshSupply(g, true);
    for (const c of Object.values(g.countries)) if (c.express) serviceRoad(g, c);
    releaseReserves(g);
    executeFieldOrders(g);
    for (const a of [...g.armies]) {
      if (a.supply) continue;
      consumeRations(g, a);
      if (a.pocket >= a.reserveDays) surrender(g, a);
      else if (a.nation === g.player && rationHours(g, a) === 48)
        report(
          g,
          a.name + ' has 48 hours of rations left at ' + a.at + '. Open Supply to plan relief.',
          true,
        );
    }
    if (g.ops.operations?.length) advanceOperations(g);
    if (g.hour % 24 !== 0) {
      resolveObjectives(g, true);
      continue;
    }
    weather(g);
    economy(g);
    for (const a of [...g.armies]) {
      dailyCondition(g, a);
      if (!a.supply && a.morale < 15) surrender(g, a);
      else if (a.fighting && a.morale < 15)
        retreat(g, a, undefined, g.land[inAssault(a.order) ? a.order!.path[0] : a.at]);
    }
    if (g.pace === 'Long' && g.hour % (14 * 24) === 0) fieldReplacements(g);
    if (g.ops.autoReinforce) autoReinforcePlayer(g);
    for (const c of Object.values(g.countries)) {
      status(g, c);
      if (
        c.id !== g.player ||
        g.ops.focusTheater ||
        g.ops.theaterAI ||
        g.armies.some((a) => a.auto && a.nation === g.player)
      )
        plan(g, c);
    }
    resolveObjectives(g);
    closeWeek(g);
  }
}
