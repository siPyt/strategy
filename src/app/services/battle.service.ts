import {
  Army,
  Battle,
  BattleLine,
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

import {
  armored,
  fieldPriority,
  fieldSupply,
  provisioned,
  leadership,
  weaponEffect,
  weaponName,
} from './command.service';
import type { CombatBreakdown } from '../models/game.types';
import { useStores } from './operations.service';
import { sortie } from './recon.service';
import { withdrawDefender } from './field-orders.service';

function combatFactors(
  g: Game,
  a: Army,
  target: Province,
  attack: boolean,
  flanks: number,
  reserves: number,
  enemyArmor: number,
): CombatBreakdown {
  const d = dateCode(g),
    c = g.countries[a.nation],
    from = g.land[a.at];
  const condition = 0.12 + 0.88 * (clamp(a.equipment) / 100) ** 1.45;
  let readiness = (0.23 + (0.77 * a.morale) / 100) * (1 + clamp(a.experience) * 0.0045);
  readiness *= 1 - 0.4 * clamp((a.fatigue - 15) / 60, 1);
  if (a.training > 0) readiness *= 0.65;
  if (a.assembling > 0) readiness *= 0.42;
  if (a.order?.mode === 'Rail') readiness = 0;
  if (a.order?.mode === 'Forced' && !a.order.schedule?.waiting) readiness *= 0.8;
  const supply = fieldSupply(g, a);
  if (supply < 80) readiness *= supply < 40 ? 0.35 : 0.7;
  if (!supply) readiness *= 1 - 0.5 * Math.min(1, a.pocket / a.reserveDays);
  if (a.hunger > 50) readiness *= 0.78;
  if (c.stock.steel < 1) readiness *= 0.75;

  let weaponsEffect = weaponEffect(g, a, target, attack, enemyArmor);
  if (a.armor) {
    const open = target.terrain === 'plains';
    const restricted = ['mountain', 'marsh', 'ridge'].includes(target.terrain);
    weaponsEffect *= c.stock.oil <= 0 ? 0.5 : open ? 1.58 : restricted ? 0.86 : 1.17;
    if (attack && target.weather === 'Mud') weaponsEffect *= 0.65;
    if (a.nation === 'DE')
      weaponsEffect *= d >= 194307 ? 1.28 : d >= 194208 ? 1.18 : d >= 194101 ? 1.1 : 1;
    if (a.nation === 'SU' && d >= 194009) weaponsEffect *= 1.18;
    if (c.side === 'Allies' && d >= 194208) weaponsEffect *= 1.15;
    if (d >= 194409 && c.stock.rare > 0) weaponsEffect *= 1.08;
  }
  let support = a.supportUntil > g.hour ? 1.25 : 1;
  if (a.coverUntil > g.hour && target.weather === 'Clear') support *= 1.15;
  const priority = fieldPriority(g, a);
  if (attack && priority === 'offensive') support *= 1.2;
  if (!attack && priority === 'defense') support *= 1.18;
  let position = 1;
  if (a.stance === 'Cautious') position *= attack ? 0.82 : 1.12;
  if (a.stance === 'Assault') position *= attack ? 1.2 : 0.88;
  if (attack) {
    if (from.crossings[target.name] && a.bridgeUntil <= g.hour && a.trait !== 'Sappers')
      position *= 0.78;
    if (flanks >= 2) position *= 1.35;
    if (height[target.terrain] > height[from.terrain] && a.trait !== 'High-Ground Master')
      position *= 0.8;
    const sea = shoreSupport(g, a.nation, target);
    if (a.order?.mode === 'Transport') position *= sea.escort ? 0.85 : 0.58;
    if (sea.bombard) support *= 1.22;
  } else {
    position *= 1 + height[target.terrain] * 0.125 + target.sites.fort * 0.17 + a.dug * 0.06;
    if (target.name === 'Rastenburg' && wolf(g)) position *= 1.5;
  }
  return {
    trait: a.trait,
    weapons: (a.armor ? 'Armor · ' : '') + weaponName(a),
    ...leadership(g, a, target, attack, flanks),
    condition,
    weaponsEffect,
    readiness,
    position,
    support,
    reserves,
    combined: 1,
  };
}

function effectivePower(men: number, f: CombatBreakdown) {
  return (
    men *
    f.leadership *
    f.condition *
    f.weaponsEffect *
    f.readiness *
    f.reserves *
    f.position *
    f.support *
    f.combined
  );
}

export function power(g: Game, a: Army, target: Province, attack: boolean, flanks = 1) {
  return effectivePower(a.troops, combatFactors(g, a, target, attack, flanks, 1, 0));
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
  opposition: Army[] = [],
) {
  const total = strength(units);
  const capacity = frontage(p, fronts);
  const fraction = Math.min(1, capacity / Math.max(1, total));
  // Each doubling behind a full line adds another rotation of fresh troops.
  // Armor exposure is weighted by men so a scout detachment cannot trigger a full counter.
  const depthBonus = 1 + 0.42 * Math.log2(Math.max(1, total / capacity));
  const enemyArmor = strength(opposition.filter(armored)) / Math.max(1, strength(opposition));
  let allocated = 0,
    seen = 0;
  // Coordinated armor and foot columns require substantial, supplied elements
  // actually in contact. A token detachment cannot confer combined arms.
  const fit = units.filter(
    (a) =>
      fieldSupply(g, a) >= 40 && a.equipment >= 50 && !a.assembling && a.order?.mode !== 'Rail',
  );
  const tanks = fit.filter((a) => armored(a) && g.countries[a.nation].stock.oil > 0);
  const minimum = Math.max(2500, total * 0.15);
  const mixed = strength(tanks) >= minimum && strength(fit.filter((a) => !armored(a))) >= minimum;
  const fires = fit.some(
    (a) =>
      a.supportUntil > g.hour || (a.armament === 'guns' && g.countries[a.nation].stock.steel >= 1),
  );
  const air = p.weather === 'Clear' && fit.some((a) => a.coverUntil > g.hour);
  const combined = mixed ? 1.15 + (fires ? 0.1 : 0) + (air ? 0.1 : 0) : 1;
  const line = units.map((a) => {
    seen += a.troops;
    const committed = Math.round(seen * fraction) - allocated;
    allocated += committed;
    const breakdown = combatFactors(g, a, p, attacking, fronts, depthBonus, enemyArmor);
    if (fit.includes(a)) breakdown.combined = combined;
    return {
      a,
      committed,
      attacking,
      initial: a.troops,
      breakdown,
      power: effectivePower(committed, breakdown),
    };
  });
  return { line, combined, committed: allocated, power: line.reduce((s, x) => s + x.power, 0) };
}
type Line = ReturnType<typeof deployment>['line'];

function sampleLine(line: Line, hour: number): BattleLine {
  const committed = line.reduce((n, t) => n + t.committed, 0);
  return {
    committed,
    morale: Math.round(
      line.reduce((n, t) => n + t.committed * t.a.morale, 0) / Math.max(1, committed),
    ),
    armor: line.some((t) => armored(t.a)),
    barrage: line.some((t) => t.a.supportUntil > hour),
  };
}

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
  const joined: string[] = [];
  for (const force of record.forces) {
    force.present = false;
    force.power = 0;
    force.committed = 0;
  }
  for (const { a, initial, attacking, committed, power, breakdown } of line) {
    if (a.order?.battleStart === record.start && a.order.path.at(-1) === p.name)
      delete a.order.battleStart;
    let f = record.forces.find((t) => t.id === a.id);
    if (!f) {
      if (record.start !== g.hour) joined.push(a.id);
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
      breakdown,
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
  for (const [side, units] of [
    ['Attacking', attack],
    ['Defending', defenses],
  ] as const) {
    const combined = Math.max(...units.map((u) => u.breakdown.combined));
    if (combined > 1)
      factors.push(
        side +
          ' combined arms · +' +
          Math.round(100 * (combined - 1)) +
          '% for coordinated formations.',
      );
    const depth = units[0].breakdown.reserves;
    if (depth > 1)
      factors.push(side + ' reserves · +' + Math.round(100 * (depth - 1)) + '% sustained power.');
  }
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
    if (provisioned(g, a))
      factors.push(
        a.name +
          ' · forward stocks sustain the line for another ' +
          (a.fieldUntil! - g.hour) +
          'h.',
      );
    else if (a.supply < 80)
      factors.push(
        a.name + ' · supply shortages reduce power by ' + (a.supply < 40 ? 65 : 30) + '%.',
      );
    if (a.fatigue > 75) factors.push(a.name + ' · exhaustion reduces power by 40%.');
  }
  record.factors = factors;
  const losses = (attacking: boolean) =>
    record.forces.reduce((s, f) => s + (f.attacking === attacking ? f.losses : 0), 0);
  const point = {
    joined: joined.length ? joined : undefined,
    hour: g.hour,
    share: attackShare(record),
    attackers: losses(true),
    defenders: losses(false),
    fronts,
    weather: p.weather,
    stance: ours.length === 1 ? ours[0].a.stance : undefined,
    attack: sampleLine(attack, g.hour),
    defense: sampleLine(defenses, g.hour),
  };
  // Preserve turning points between scheduled six-hour reports.
  const last = record.history.at(-1);
  const previous = record.history.at(-2);
  if (
    last &&
    previous &&
    !joined.length &&
    !last.joined?.length &&
    (last.hour - record.start) % 6 !== 0 &&
    last.fronts === previous.fronts &&
    last.weather === previous.weather &&
    last.stance === previous.stance &&
    last.attack?.barrage === previous.attack?.barrage &&
    last.defense?.barrage === previous.defense?.barrage
  )
    record.history.pop();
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

// The staff estimate uses a midpoint roll and never advances the campaign RNG.
export function incomingFire(
  g: Game,
  { a, committed, power }: Pick<Line[number], 'a' | 'committed' | 'power'>,
  lineSize: number,
  firepower: number,
  roll: number,
) {
  const risk = a.stance === 'Assault' ? 1.24 : a.stance === 'Cautious' ? 0.78 : 1;
  const incoming = firepower / Math.max(1, lineSize);
  const protection = Math.max(0.08, power / Math.max(1, committed));
  const stress = incoming / protection;
  const exposure = combatRate(g) * committed;
  const pressure = exposure / Math.max(1, a.troops);
  const loss = Math.min(
    a.troops,
    Math.ceil(
      exposure *
        Math.min(0.07, ((0.00155 * incoming) / Math.sqrt(protection)) * (0.9 + roll * 0.2) * risk),
    ),
  );

  return { loss, pressure, exposure, stress };
}

// Resolve the exchange before retreats, movements or reporting. The reserve
// forecast runs this on private copies with midpoint rolls.
export function exchangeFire(
  g: Game,
  p: Province,
  attackers: Army[],
  defenders: Army[],
  roll: typeof chance,
) {
  const fronts = directions(attackers);
  const attack = deployment(g, attackers, p, true, fronts, defenders);
  const defense = deployment(g, defenders, p, false, fronts, attackers);
  const lines = [...attack.line, ...defense.line];
  const ratio = attack.power / Math.max(1, defense.power);
  const broken: Army[] = [];
  // Both sides fire with their opening strength. Distribute incoming fire across
  // the line, then apply each formation's resilience. No minimum return fire.
  const wears = new Map<string, number>();
  for (const { a, committed, attacking, power, breakdown } of lines) {
    const own = attacking ? attack : defense,
      opponent = attacking ? defense : attack;
    const { loss, pressure, exposure, stress } = incomingFire(
      g,
      { a, committed, power },
      own.committed,
      opponent.power,
      roll(g),
    );
    if (armored(a)) wears.set(a.nation, (wears.get(a.nation) ?? 0) + exposure / 300000);
    a.fighting = true;
    a.losses += loss;
    if (a.nation === g.player) g.ops.losses += loss;
    a.experience = clamp(a.experience + 0.09 * pressure);
    a.troops -= loss;
    a.equipment = clamp(a.equipment - 0.13 * Math.min(12, stress) * pressure);
    a.morale = clamp(
      a.morale -
        (Math.min(30, 0.2 * Math.sqrt(stress) + 0.6 * stress) *
          pressure *
          (!attacking && fronts > 1 ? 1.5 : 1)) /
          breakdown.cohesion,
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
  for (const [id, fuel] of wears) {
    const stock = g.countries[id].stock;
    stock.oil = Math.max(0, stock.oil - fuel);
  }
  return { lines, fronts, ratio, broken };
}

export function fight(g: Game, p: Province, attackers: Army[], defenders: Army[]) {
  for (const a of attackers) {
    if (a.nation !== g.player || !a.order) continue;
    if (a.order.coverBaseOnContact) {
      const base = a.order.coverBaseOnContact;
      a.order.coverBaseOnContact = undefined;
      if (a.coverUntil <= g.hour) {
        const error = sortie(g, base, a.at, 'Air cover');
        if (error) report(g, a.name + ' missed its planned fighter cover. ' + error);
      }
    }
    if (!a.order.barrageOnContact) continue;
    a.order.barrageOnContact = false;
    if (a.supportUntil > g.hour) continue;
    const error = useStores(g, a, 'shells');
    if (error) report(g, a.name + ' missed its planned barrage. ' + error);
  }
  const { lines, fronts, ratio, broken } = exchangeFire(g, p, attackers, defenders, chance);
  const record = encounter(g, p, lines, fronts);
  const attackBroken = attackers.every((a) => broken.includes(a));
  const withdrawn = new Set<Army>();
  if (!attackBroken)
    for (const a of defenders) {
      if (broken.includes(a)) continue;
      const movement = withdrawDefender(g, a, p, ratio);
      if (!movement) continue;
      withdrawn.add(a);
      if (record) (record.retreats ??= []).push(movement);
    }
  const defenseBroken = defenders.every((a) => broken.includes(a) || withdrawn.has(a));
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
  for (const a of g.armies) {
    if (a.order?.battleStart !== r.start || a.order.path.at(-1) !== r.place) continue;
    a.order = undefined;
    report(
      g,
      a.name + ' halted at ' + a.at + '. The battle of ' + r.place + ' is over.',
      false,
      a.id,
    );
  }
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
