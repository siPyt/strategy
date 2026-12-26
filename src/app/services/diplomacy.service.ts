import {
  Game,
  Country,
  Action,
  Side,
  clamp,
  report,
  allied,
  armyOf,
  atWar,
  km,
} from '../models/game.types';
import { organize } from './formations.service';

const add = (items: string[], key: string) => {
  if (!items.includes(key)) items.push(key);
};
const remove = (items: string[], key: string) =>
  items.splice(0, items.length, ...items.filter((i) => i !== key));
export function war(a: Country, b: Country) {
  for (const [c, d] of [
    [a, b],
    [b, a],
  ]) {
    add(c.wars, d.id);
    for (const list of [c.trade, c.access, c.pact]) remove(list, d.id);
  }
}
export function align(g: Game, c: Country, side: Side) {
  c.side = side;
  c.lean = side === 'Allies' ? 100 : -100;
  for (const ally of Object.values(g.countries)) {
    if (ally.id === c.id || ally.side !== side) continue;
    for (const id of ally.wars) if (id !== c.id && !allied(g, c.id, id)) war(c, g.countries[id]);
  }
  report(g, c.name + ' joins the ' + side + '.', true);
}

export function peace(g: Game, a: Country, b: Country) {
  for (const [c, d] of [
    [a, b],
    [b, a],
  ]) {
    remove(c.wars, d.id);
    remove(c.invasions, d.id);
    if (d.id === g.player) c.firstStrike = undefined;
    if (g.land[c.capital].owner === d.id) c.capitalLostAt = undefined;
    add(c.pact, d.id);
    if (!c.wars.length) {
      c.reserve += c.pows;
      c.pows = 0;
      c.captured = [];
    }
    for (const army of armyOf(g, c.id)) {
      if (g.land[army.at].owner === d.id) {
        army.at = c.capital;
        army.assembling = 3;
      }
      if (army.order?.path.some((k) => g.land[k].owner === d.id)) army.order = undefined;
      if (!army.order && army.post !== army.at) army.post = undefined;
    }
  }
  report(g, a.name + ' and ' + b.name + ' sign an armistice.', true);
}

function declare(g: Game, a: Country, b: Country) {
  if (allied(g, a.id, b.id) || atWar(g, a.id, b.id)) return 'Already allied or at war.';
  if (a.pact.includes(b.id)) a.support = clamp(a.support - 15);
  war(a, b);
  add(a.invasions, b.id);
  const counter = a.side === 'Axis' || (a.side === 'Neutral' && a.lean < 0) ? 'Allies' : 'Axis';
  if (b.side === 'Neutral') {
    b.readiness = 100;
    for (const unit of armyOf(g, b.id)) {
      const call = Math.min(b.reserve, b.id === 'CH' ? 260000 : 60000);
      unit.troops += call;
      unit.strength += call;
      unit.formation = organize(unit.name, unit.strength, unit.armor, 0);
      b.reserve -= call;
      unit.dug = 4;
    }
    align(g, b, counter);
    const adjacent = new Set(
      Object.values(g.land)
        .filter((p) => p.owner === b.id)
        .flatMap((p) => p.links.map((k) => g.land[k].owner)),
    );
    for (const id of adjacent) {
      const other = g.countries[id];
      if (other.side !== 'Neutral' || id === a.id) continue;
      other.readiness = clamp(other.readiness + 25);
      other.lean += counter === 'Axis' ? -20 : 20;
    }
  }
  for (const c of Object.values(g.countries))
    if (c.side === b.side && c.id !== a.id && !c.defeated) war(c, a);
  report(g, a.name + ' declares war on ' + b.name + '.', true);
  return '';
}

export function negotiate(g: Game, id: string, action: Action) {
  const a = g.countries[g.player],
    b = g.countries[id];
  if (!b || a === b || b.defeated) return 'Choose another active nation.';
  if (action === 'Declare war') return declare(g, a, b);
  if (action === 'Armistice') {
    if (!a.wars.includes(id)) return 'No active conflict.';
    if (Math.min(a.support, b.support) > 45)
      return 'Neither government is under sufficient pressure (45% support or less).';
    peace(g, a, b);
    return '';
  }
  if (a.wars.includes(id)) return 'Negotiate peace before opening talks.';
  const sign = a.side === 'Axis' ? -1 : 1;
  if (action === 'Invite') {
    if (a.side === 'Neutral' && b.side !== 'Neutral') {
      align(g, a, b.side);
      return '';
    }
    if (a.side === 'Neutral' || b.side !== 'Neutral')
      return 'Choose a neutral or join an existing coalition.';
    if (b.lean * sign < 55 || b.readiness < 50)
      return 'Requires 55 alignment and 50% readiness. Send aid or influence first.';
    align(g, b, a.side);
    return '';
  }
  if (action === 'Influence' || action === 'Lend-lease') {
    if (b.diplomacyAt > g.hour)
      return 'Envoys return in ' + Math.ceil((b.diplomacyAt - g.hour) / 24) + ' days.';
    if (action === 'Lend-lease') {
      if (a.stock.oil < 35 || a.stock.steel < 35) return 'Requires 35 fuel and 35 steel.';
      for (const k of ['oil', 'steel'] as const) {
        a.stock[k] -= 35;
        b.stock[k] += 35;
      }
    } else {
      if (a.support < 8) return 'Insufficient war support.';
      a.support -= 2;
    }
    if (b.side === 'Neutral')
      b.lean = clamp(100 + b.lean + sign * (action === 'Influence' ? 20 : 30), 200) - 100;
    b.readiness = clamp(b.readiness + 20);
    b.diplomacyAt = g.hour + 120;
  } else {
    const key = ({ Trade: 'trade', Staging: 'access', Pact: 'pact', Embargo: 'embargo' } as const)[
      action
    ];
    if (key === 'trade' && a.embargo.includes(id)) return 'Lift the embargo first.';
    if (key === 'access' && !allied(g, a.id, b.id) && b.lean * sign < 20 && !a.pact.includes(id))
      return 'Sign a non-aggression pact or improve alignment first.';
    const toggle = a[key].includes(id) ? remove : add;
    toggle(a[key], id);
    toggle(b[key], a.id);
    if (key === 'embargo') {
      remove(a.trade, id);
      remove(b.trade, a.id);
    }
  }
  report(g, action + ' · Relations with ' + b.name + ' updated.');
  return '';
}

export function momentum(g: Game, victor: string, shift: number, place?: string) {
  const side = g.countries[victor].side;
  if (side === 'Neutral') return;
  const scene = place ? g.land[place] : undefined;
  for (const c of Object.values(g.countries)) {
    if (c.side !== 'Neutral' || c.defeated) continue;
    // News of a victory weighs most on its neighbors. Distant capitals feel
    // a sixth of the pressure from a battle on the far side of the world.
    const reach = scene ? Math.max(1 / 6, 1 - km(g.land[c.capital], scene) / 9000) : 1;
    const push = shift * reach;
    c.lean = clamp(100 + c.lean + (side === 'Axis' ? -push : push), 200) - 100;
    c.readiness = clamp(c.readiness + push);
    if (c.id !== g.player && Math.abs(c.lean) >= 75 && c.readiness >= 70)
      align(g, c, c.lean > 0 ? 'Allies' : 'Axis');
  }
}
