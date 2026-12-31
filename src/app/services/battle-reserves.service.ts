import {
  Army,
  Battle,
  Game,
  armyOf,
  atWar,
  friendly,
  inAssault,
  report,
} from '../models/game.types';
import { battleParticipants } from './battle-room.service';
import { deployment, directions, exchangeFire } from './battle.service';
import { dailyCondition } from './logistics.service';
import { remainingMarch } from './estimate.service';
import { canCover, freeForOrders, readyGuard } from './field-orders.service';
import { MarchPlan, guardChoices, issueMarch, previewMarch } from './rear-guard.service';
import { armyPosture } from './theater-command.service';

export const reserveModes = ['Motorized', 'Forced', 'March'] as const;
export type ReserveMode = (typeof reserveModes)[number];

function available(g: Game, b: Battle, a: Army) {
  return (
    a.at !== b.place &&
    !a.fighting &&
    !a.field &&
    !a.intent &&
    readyGuard(a) &&
    !freeForOrders(g, a) &&
    armyPosture(g, a) === 'manual'
  );
}

function currentLine(g: Game, b: Battle) {
  const target = g.land[b.place];
  const line = battleParticipants(g, b);
  if (
    !line.some((a) => a.nation === g.player) ||
    !line.some((a) => inAssault(a.order)) ||
    !line.some((a) => !inAssault(a.order)) ||
    !(b.attacking ? atWar(g, g.player, target.owner) : friendly(g, g.player, target.owner))
  )
    return [];
  return line;
}

export function inbound(g: Game, b: Battle) {
  if (b.result !== 'Engaged') return [];
  return armyOf(g, g.player)
    .filter((a) => a.order?.battleStart === b.start && a.order.path.at(-1) === b.place)
    .map((a) => ({ army: a, hours: remainingMarch(g, a).hours }))
    .sort((a, b) => a.hours - b.hours);
}

// No hidden orders or future weather. Run only the formations already in
// contact, stopping as soon as the first break would change the matchup.
export function firstBreak(g: Game, b: Battle) {
  const line = currentLine(g, b).map((a) => ({ ...a }));
  if (!line.length) return;
  const countries = { ...g.countries };
  for (const id of new Set(line.map((a) => a.nation))) {
    const c = countries[id];
    countries[id] = { ...c, stock: { ...c.stock } };
  }
  const world = { ...g, armies: line, countries, ops: { ...g.ops } };
  const attackers = line.filter((a) => inAssault(a.order));
  const defenders = line.filter((a) => !inAssault(a.order));
  for (let hours = 1; hours <= 96; hours++) {
    world.hour++;
    const { broken } = exchangeFire(world, g.land[b.place], attackers, defenders, () => 0.5);
    if (!broken.length && world.hour % 24 === 0) {
      for (const a of line) {
        dailyCondition(world, a);
        if (a.morale < 15) broken.push(a);
      }
    }
    if (broken.length) {
      const unit = broken.find((a) => a.nation === g.player) ?? broken[0];
      return { hours, name: unit.name, own: attackers.includes(unit) === b.attacking };
    }
  }
  return;
}

// Compare the same two lines at the ETA with and without the new column.
// Freeze current losses and weather. Account for the march, support expiry,
// new approaches and the effect of mixing armored and foot formations.
function balance(g: Game, b: Battle, line: Army[], plan: MarchPlan) {
  const a = plan.army;
  const reinforcement: Army = {
    ...a,
    ...plan.condition,
    dug: 0,
    at: b.attacking ? (plan.path.at(-2) ?? a.at) : b.place,
    supply: b.attacking ? plan.approachSupply : plan.supply,
    order: b.attacking
      ? {
          mode: plan.contactMode,
          progress: 1,
          duration: plan.hours,
          elapsed: plan.hours,
          path: [b.place],
        }
      : undefined,
  };
  const c = g.countries[g.player];
  const future = { ...g, hour: g.hour + plan.hours };
  const project = (withReserve: boolean) => {
    const forces = withReserve ? [...line, reinforcement] : line;
    const world = withReserve
      ? {
          ...future,
          countries: {
            ...g.countries,
            [g.player]: {
              ...c,
              stock: { ...c.stock, oil: Math.max(0, c.stock.oil - plan.fuelUsed) },
            },
          },
        }
      : future;
    const attack = forces.filter((unit) => inAssault(unit.order));
    const defense = forces.filter((unit) => !inAssault(unit.order));
    const fronts = directions(attack);
    const target = g.land[b.place];
    const off = deployment(world, attack, target, true, fronts, defense);
    const def = deployment(world, defense, target, false, fronts, attack);
    const us = b.attacking ? off : def;
    return {
      fronts,
      share: Math.round((100 * us.power) / Math.max(1, off.power + def.power)),
      combined: Math.round((us.combined - 1) * 100),
    };
  };
  return { before: project(false), after: project(true) };
}

export function reserveOptions(g: Game, b: Battle, remaining = Infinity) {
  if (!currentLine(g, b).length) return [];
  // Only quote nearby commands. Never simulate a transcontinental march
  // just to discard it after comparing the local road network.
  const nearby = new Set([b.place]);
  for (let step = 0; step < 3; step++)
    for (const key of [...nearby]) for (const next of g.land[key].links) nearby.add(next);
  const options = [];
  for (const army of armyOf(g, g.player)) {
    if (!nearby.has(army.at) || !available(g, b, army)) continue;
    const routes = [];
    for (const mode of reserveModes) {
      const plan = previewMarch(g, army, b.place, mode);
      if (typeof plan === 'string' || plan.path.length > 3 || plan.hours > remaining) continue;
      routes.push({ mode, hours: plan.hours });
    }
    if (routes.length) options.push({ army, routes: routes.sort((a, b) => a.hours - b.hours) });
  }
  return options.sort((a, b) => a.routes[0].hours - b.routes[0].hours);
}

export function reservePreview(
  g: Game,
  b: Battle,
  id: string,
  mode: ReserveMode,
  guard?: string,
  remaining = Infinity,
) {
  const line = currentLine(g, b);
  const army = g.armies.find((a) => a.id === id);
  if (!army || !available(g, b, army) || !line.length || !reserveModes.includes(mode)) return;
  const plan = previewMarch(g, army, b.place, mode, '', guard);
  if (typeof plan === 'string' || plan.path.length > 3 || plan.hours > remaining) return;
  return {
    plan,
    guards: guardChoices(g, army),
    covered: !!plan.guard || canCover(g, army),
    ...balance(g, b, line, plan),
  };
}

export function sendReserve(
  g: Game,
  b: Battle,
  id: string,
  mode: ReserveMode,
  guard?: string,
  remaining = Infinity,
) {
  const preview = reservePreview(g, b, id, mode, guard, remaining);
  if (!preview) return 'This reserve is no longer available. Review the line and the route.';
  const a = g.armies.find((unit) => unit.id === id)!;
  const error = issueMarch(g, a, b.place, mode, '', guard);
  if (error) return error;
  a.order!.battleStart = b.start;
  if (!b.attacking) a.order!.relief = b.place;
  report(
    g,
    a.name +
      ' ordered to reinforce ' +
      b.place +
      ' from ' +
      a.at +
      ' in about ' +
      preview.plan.hours +
      'h.',
    false,
    a.id,
  );
  return '';
}

export function recallReserve(g: Game, b: Battle, id: string) {
  const a = inbound(g, b).find((entry) => entry.army.id === id)?.army;
  if (!a || b.last !== g.hour || !g.ops.battles.includes(b) || a.fighting)
    return 'This column can no longer be recalled.';
  a.order = undefined;
  report(
    g,
    a.name + ' halted at ' + a.at + '. Reinforcement of ' + b.place + ' cancelled.',
    false,
    a.id,
  );
  return '';
}
