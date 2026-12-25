import {
  Army,
  Battle,
  Game,
  Province,
  Terrain,
  chance,
  clamp,
  dateCode,
  height,
  wolf,
  report,
} from '../models/game.types';
import { combatRate } from './campaign-rules';
import { shoreSupport } from './navy.service';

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
  if (a.order?.mode === 'Forced' && !a.order.schedule?.waiting) result *= 0.8;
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
    const sea = shoreSupport(g, a.nation, target);
    if (a.order?.mode === 'Transport') result *= sea.escort ? 0.85 : 0.58;
    if (sea.bombard) result *= 1.22;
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

// Frontage represents the troops a sector can bring into action in one hour.
// New approaches open additional frontage. Excess troops stay behind the line.
const capacities: Record<Terrain, number> = {
  plains: 180000,
  hills: 130000,
  forest: 105000,
  ridge: 90000,
  marsh: 78000,
  mountain: 65000,
};
export function frontage(p: Province, fronts: number) {
  const visibility = p.weather === 'Fog' || p.weather === 'Blizzard' ? 0.8 : 1;
  return Math.round(
    capacities[p.terrain] * visibility * (1 + 0.35 * Math.min(3, Math.max(0, fronts - 1))),
  );
}

const strength = (list: Army[]) => list.reduce((total, a) => total + a.troops, 0);
export function directions(attackers: Army[]) {
  const paths = new Map<string, number>();
  for (const a of attackers) paths.set(a.at, (paths.get(a.at) ?? 0) + a.troops);
  // A token detachment cannot give an entire army a second front.
  const threshold = Math.max(2500, strength(attackers) * 0.05);
  return Math.max(1, [...paths.values()].filter((size) => size >= threshold).length);
}

export function deployment(
  g: Game,
  units: Army[],
  p: Province,
  attacking: boolean,
  fronts: number,
) {
  const total = strength(units);
  const capacity = frontage(p, fronts);
  const fraction = Math.min(1, capacity / Math.max(1, total));
  const depthBonus =
    total > capacity ? 1 + 0.22 * Math.min(1, (total - capacity) / Math.max(1, capacity)) : 1;
  let allocated = 0,
    seen = 0;
  const line = units.map((a) => {
    seen += a.troops;
    const committed = Math.round(seen * fraction) - allocated;
    allocated += committed;
    return {
      a,
      committed,
      attacking,
      initial: a.troops,
      power: (power(g, a, p, attacking, fronts) * committed * depthBonus) / Math.max(1, a.troops),
    };
  });
  return { line, committed: allocated, power: line.reduce((s, x) => s + x.power, 0) };
}
type Line = ReturnType<typeof deployment>['line'];

function encounter(g: Game, p: Province, line: Line, fronts: number) {
  const own = line.find((t) => t.a.nation === g.player);
  if (!own) return;
  let record = g.ops.battles.find(
    (b) => b.place === p.name && b.result === 'Engaged' && b.attacking === own.attacking,
  );
  if (!record) {
    const lead = line[0].a;
    const nation = g.countries[lead.nation];
    const cause =
      p.core === lead.nation && p.owner !== lead.nation
        ? nation.name + ' is trying to retake its own territory at ' + p.name + '.'
        : lead.nation === g.player
          ? lead.name +
            ' reached the objective under your ' +
            (lead.order?.schedule ? 'operation' : 'field') +
            ' orders.'
          : nation.firstStrike && p.owner === g.player && g.difficulty === 'Medium'
            ? nation.name +
              ' is counterattacking after your strike at ' +
              nation.firstStrike.place +
              '.'
            : nation.name + ' has opened an offensive against ' + g.countries[p.owner].name + '.';
    record = {
      place: p.name,
      cause,
      start: g.hour,
      last: g.hour,
      result: 'Engaged',
      attacking: own.attacking,
      fronts,
      river: '',
      conditions: '',
      forces: [],
      history: [],
      frontage: frontage(p, fronts),
    };
    g.ops.battles.unshift(record);
    const target = line.find((t) => !t.attacking)!.a;
    report(g, lead.name + ' engages ' + target.name + ' at ' + p.name + '. ' + cause, true);
  }
  for (const force of record.forces) {
    force.present = false;
    force.power = 0;
    force.committed = 0;
  }
  for (const { a, initial, attacking, committed, power } of line) {
    let f = record.forces.find((t) => t.id === a.id);
    if (!f) {
      f = {
        id: a.id,
        name: a.name,
        nation: a.nation,
        commander: a.commander,
        initial,
        losses: 0,
        power: 0,
        morale: 0,
        equipment: 0,
        supply: 0,
        stance: a.stance,
        attacking,
        approach: a.at,
        committed: 0,
        present: true,
        fatigue: 0,
      };
      record.forces.push(f);
    }
    Object.assign(f, {
      present: true,
      committed,
      power: Math.round(power),
      morale: a.morale,
      equipment: a.equipment,
      supply: a.supply,
      stance: a.stance,
      fatigue: a.fatigue,
    });
    f.losses += initial - a.troops;
  }
  const attack = line.filter((t) => t.attacking);
  const defenses = line.filter((t) => !t.attacking);
  record.river = [
    ...new Set(attack.map((t) => g.land[t.a.at].crossings[p.name]).filter(Boolean)),
  ].join(', ');
  const dug = Math.max(...defenses.map((t) => t.a.dug));
  record.conditions = [
    p.terrain,
    p.weather,
    p.sites.fort ? 'Fort ' + p.sites.fort : '',
    dug ? 'Entrenchment ' + dug : '',
    attack.some((t) => t.a.supportUntil > g.hour) ? 'Barrage' : '',
    attack.some((t) => shoreSupport(g, t.a.nation, p).bombard) ? 'Naval gunfire' : '',
    attack.some((t) => t.a.coverUntil > g.hour) && p.weather === 'Clear' ? 'Air cover' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  record.last = g.hour;
  record.fronts = fronts;
  record.frontage = frontage(p, fronts);
  const factors: string[] = [];
  if (fronts > 1)
    factors.push(
      'Converging attacks raise firepower by 35% and increase pressure on defender morale.',
    );
  if (
    attack.some(
      ({ a }) => g.land[a.at].crossings[p.name] && a.bridgeUntil <= g.hour && a.trait !== 'Sappers',
    )
  )
    factors.push('An unsupported crossing reduces firepower by 22% on that approach.');
  if (p.sites.fort || height[p.terrain])
    factors.push(
      'Terrain and fortifications add ' +
        (height[p.terrain] * 12.5 + p.sites.fort * 17) +
        '% of base defensive power.',
    );
  const ours = line.filter((t) => t.a.nation === g.player);
  const depth = ours.reduce((s, t) => s + t.initial - t.committed, 0);
  if (depth > 0)
    factors.push(
      depth.toLocaleString('en-US') +
        ' of our troops remain behind the line because of limited frontage.',
    );
  for (const { a } of ours) {
    if (a.supply < 80)
      factors.push(
        a.name + ' · supply shortages reduce power by ' + (a.supply < 40 ? 65 : 30) + '%.',
      );
    if (a.fatigue > 75) factors.push(a.name + ' · exhaustion reduces power by 40%.');
  }
  record.factors = factors;
  const losses = (attacking: boolean) =>
    record.forces.reduce((s, f) => s + (f.attacking === attacking ? f.losses : 0), 0);
  const point = {
    hour: g.hour,
    share: attackShare(record),
    attackers: losses(true),
    defenders: losses(false),
    fronts,
  };
  // Store the first hour, six-hour intervals and the latest field report.
  const last = record.history.at(-1);
  if (last && (last.hour - record.start) % 6 !== 0) record.history.pop();
  record.history.push(point);
  if (record.history.length > 80) record.history.splice(1, 1);
  return record;
}

export function attackShare(b: Battle) {
  const total = b.forces.reduce((n, f) => n + f.power, 0);
  return Math.round(
    (100 * b.forces.reduce((n, f) => n + (f.attacking ? f.power : 0), 0)) / Math.max(1, total),
  );
}

export function fight(g: Game, p: Province, attackers: Army[], defenders: Army[]) {
  const fronts = directions(attackers);
  const attack = deployment(g, attackers, p, true, fronts);
  const defense = deployment(g, defenders, p, false, fronts);
  const lines = [...attack.line, ...defense.line];
  const ratio = Math.max(0.2, Math.min(5, attack.power / Math.max(1, defense.power)));
  const broken: Army[] = [];
  // Both sides fire using their strength at the beginning of the hour.
  for (const { a, committed, attacking } of lines) {
    const own = attacking ? attack : defense,
      opponent = attacking ? defense : attack;
    const risk = a.stance === 'Assault' ? 1.24 : a.stance === 'Cautious' ? 0.78 : 1;
    const stress = attacking ? 1 / ratio : ratio;
    const exposed =
      combatRate(g) *
      committed *
      Math.min(1, (3 * opponent.committed) / Math.max(1, own.committed));
    const pressure = exposed / Math.max(1, a.troops);
    const loss = Math.min(
      a.troops,
      Math.ceil(exposed * (0.0006 + 0.001 * stress) * (0.8 + chance(g) * 0.4) * risk),
    );
    a.fighting = true;
    a.losses += loss;
    if (a.nation === g.player) g.ops.losses += loss;
    a.experience = clamp(a.experience + 0.09 * pressure);
    a.troops -= loss;
    a.equipment = clamp(a.equipment - 0.08 * stress * pressure);
    a.morale = clamp(
      a.morale - (0.26 + 0.55 * stress) * pressure * (!attacking && fronts > 1 ? 1.5 : 1),
    );
    if (
      !attacking &&
      a.dug > 0 &&
      g.hour % 12 === 0 &&
      (ratio >= 1.15 ||
        attackers.some((u) => u.supportUntil > g.hour) ||
        attackers.some((u) => shoreSupport(g, u.nation, p).bombard))
    ) {
      a.dug = Math.max(0, a.dug - 1);
    }
    if (a.morale < 15 || a.troops < Math.min(1000, a.strength * 0.1)) broken.push(a);
  }
  const record = encounter(g, p, lines, fronts);
  const attackBroken = attackers.every((a) => broken.includes(a));
  const defenseBroken = defenders.every((a) => broken.includes(a));
  if (attackBroken || defenseBroken) {
    const winners =
      attackBroken === defenseBroken
        ? []
        : (attackBroken ? defenders : attackers).filter((a) => !broken.includes(a));
    for (const a of winners) {
      a.victories++;
      a.experience = clamp(a.experience + 6);
      a.morale = clamp(a.morale + 7);
    }
    if (record)
      finishBattle(
        g,
        record,
        !winners.length ? 'Disengaged' : record.attacking === defenseBroken ? 'Won' : 'Lost',
      );
  }
  return broken;
}

function finishBattle(g: Game, r: Battle, result: Battle['result']) {
  if (r.result !== 'Engaged') return;
  r.result = result;
  if (result === 'Won') g.ops.victories++;
  if (result === 'Lost') g.ops.defeats++;
  const losses = r.forces.reduce((s, f) => s + (f.nation === g.player ? f.losses : 0), 0);
  report(
    g,
    r.place +
      ' · ' +
      result +
      ' · ' +
      losses.toLocaleString('en-US') +
      ' casualties among our troops.',
    result === 'Lost',
  );
}

export function closeReports(g: Game) {
  for (const r of g.ops.battles)
    if (r.result === 'Engaged' && r.last < g.hour) finishBattle(g, r, 'Disengaged');
  if (g.ops.battles.length > 48)
    g.ops.battles = g.ops.battles.filter((r, i) => i < 48 || r.result === 'Engaged');
}
