import { Army, Battle, Game, Province, Combatant, report } from '../models/game.types';

function force(a: Army): Combatant {
  return {
    id: a.id,
    name: a.name,
    nation: a.nation,
    commander: a.commander,
    initial: a.troops,
    losses: 0,
    power: 0,
    morale: a.morale,
    equipment: a.equipment,
    supply: a.supply,
    stance: a.stance,
  };
}

export function encounter(g: Game, a: Army, b: Army, p: Province, fronts: number) {
  if (a.nation !== g.player && b.nation !== g.player) return;
  const own = a.nation === g.player;
  let record = g.ops.battles.find(
    (r) =>
      r.result === 'Engaged' &&
      r.place === p.name &&
      r.forces[0].id === a.id &&
      r.forces[1].id === b.id,
  );
  if (!record) {
    record = {
      place: p.name,
      start: g.hour,
      last: g.hour,
      result: 'Engaged',
      attacking: own,
      fronts,
      river: g.land[a.at].crossings[p.name] ?? '',
      conditions: '',
      forces: [force(a), force(b)],
    };
    g.ops.battles.unshift(record);
    report(g, a.name + ' engages ' + b.name + ' at ' + p.name + '. ' + (a.intent ?? ''), true);
  }
  record.conditions = [
    p.terrain,
    p.weather,
    p.sites.fort ? 'Fort ' + p.sites.fort : '',
    b.dug ? 'Entrenchment ' + b.dug : '',
    a.supportUntil > g.hour ? 'Barrage' : '',
    a.coverUntil > g.hour ? 'Air cover' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  record.last = g.hour;
  record.fronts = fronts;
  return record;
}
export function updateForces(
  r: Battle,
  a: Army,
  b: Army,
  before: number[],
  attack: number,
  defense: number,
) {
  [a, b].forEach((u, i) => {
    const side = r.forces[i];
    side.morale = u.morale;
    side.equipment = u.equipment;
    side.supply = u.supply;
    side.stance = u.stance;
    side.power = Math.round(i === 0 ? attack : defense);
    side.losses += Math.max(0, before[i] - u.troops);
  });
}
export function finishBattle(g: Game, r: Battle, result: Battle['result']) {
  if (r.result !== 'Engaged') return;
  r.result = result;
  if (result === 'Won') g.ops.victories++;
  if (result === 'Lost') g.ops.defeats++;
  const ours = r.forces[r.attacking ? 0 : 1];
  report(
    g,
    r.place +
      ' · ' +
      result +
      ' · ' +
      ours.name +
      ' suffered ' +
      ours.losses.toLocaleString('en-US') +
      ' casualties.',
    result === 'Lost',
  );
}
export function closeReports(g: Game) {
  for (const r of g.ops.battles)
    if (r.result === 'Engaged' && r.last < g.hour) finishBattle(g, r, 'Disengaged');
  if (g.ops.battles.length > 48)
    g.ops.battles = g.ops.battles.filter((r, i) => i < 48 || r.result === 'Engaged');
}
