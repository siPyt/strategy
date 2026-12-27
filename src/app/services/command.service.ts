import { Army, Armament, Game, Priority, Province, height, report } from '../models/game.types';

// A commander brings a doctrine, not a nationality bonus. Cohesion divides morale
// pressure, so even a specialist on the defensive can buy time for relief.
export const commands: Record<
  string,
  [attack: number, defense: number, cohesion: number, specialty: string]
> = {
  'Senior Strategist': [
    1.16,
    1.12,
    1.22,
    'Coordinates large forces. +15% power above 180,000 troops.',
  ],
  'Relentless Assault': [1.32, 0.9, 1.14, 'Less fatigue on the offensive.'],
  'Panzer Spearhead': [1.22, 0.94, 1.1, '+30% attacking with fueled armor on open ground.'],
  'Operational Genius': [1.24, 1.12, 1.14, '+28% on a flanking attack.'],
  'Mobile Vanguard': [1.18, 0.97, 1.12, '+24% attacking on open ground.'],
  'Prepared Defense': [0.92, 1.24, 1.11, '+16% when dug in on defense.'],
  'Counter-Stroke Tactician': [
    1.12,
    1.12,
    1.1,
    '+25% when flanking or counterattacking on home soil.',
  ],
  'Cavalry Screen': [0.96, 1.06, 1.02, '+18% on open ground.'],
  'Pocket Holdout': [0.94, 1.14, 1.22, '+28% when below 40% supply.'],
  'Static Fortification': [0.78, 1.18, 1.15, '+35% defending a fort.'],
  'Armored Counter-Attack': [1.25, 1.02, 1.09, '+24% attacking on home soil.'],
  'High-Ground Master': [1.02, 1.1, 1.1, 'No uphill penalty and +24% in hills or higher.'],
  'High-Ground Defense': [0.95, 1.14, 1.08, '+30% defending hills or higher.'],
  'Ordered Withdrawal': [0.96, 1.12, 1.18, 'Regroups at 47 morale after routing.'],
  'Harsh Terrain March': [1.04, 1, 1.08, '+22% in rough terrain.'],
  'Master Coordinator': [1.18, 1.1, 1.12, '+24% on landings and flanking attacks.'],
  'Methodical Preparation': [1.02, 1.2, 1.14, '+20% with a barrage or prepared defenses.'],
  'Steady Morale': [1, 1.07, 1.35, 'Resists hunger and morale shocks.'],
  'Physical Recon': [1.06, 1.02, 1.05, '+24% in fog or forest.'],
  'Mobile Warfare Specialist': [1.18, 1, 1.1, '+20% on open ground.'],
  'Strategic Logistics': [1.06, 1.08, 1.1, '+20% at 80% supply or better.'],
  'Deep Operations': [1.21, 1.05, 1.15, '+30% on flanking attacks.'],
  'Kessel Breaker': [1.21, 0.98, 1.15, '+30% in forest, marsh or isolation.'],
  'Artillery Shock': [1.19, 1.05, 1.02, '+20% against forts or with heavy artillery.'],
  'Supreme Quartermaster': [1.1, 1.12, 1.18, '+22% at 80% supply or better.'],
  'Relentless Pursuit': [1.25, 0.92, 1.1, 'Routed enemies lose another 12 morale.'],
  'Soldiers’ General': [1.06, 1.12, 1.28, 'Improves rest and morale recovery.'],
  'Winter Forest': [1, 1.08, 1.14, '+32% in forest or blizzards.'],
  'National Redoubt': [0.86, 1.2, 1.2, '+25% defending home soil.'],
  Sappers: [1.05, 1, 1, 'Ignores crossing penalties.'],
  'Green Conscripts': [0.9, 0.95, 0.86, 'Inexperienced reserve staff.'],
};
export const commandProfile = (trait: string) =>
  commands[trait] ?? [1, 1, 1, 'Local command without a specialty.'];

function specialty(g: Game, a: Army, p: Province, attack: boolean, fronts: number) {
  const open = p.terrain === 'plains' && p.weather !== 'Mud' && p.weather !== 'Blizzard';
  const flank = attack && fronts > 1;
  const home = p.core === a.nation;
  const high = height[p.terrain] >= 2;
  switch (a.trait) {
    case 'Senior Strategist':
      return a.troops > 180000 ? 1.15 : 1;
    case 'Panzer Spearhead':
      return attack && open && a.armor && g.countries[a.nation].stock.oil > 0 ? 1.3 : 1;
    case 'Operational Genius':
      return flank ? 1.28 : 1;
    case 'Mobile Vanguard':
      return attack && open ? 1.24 : 1;
    case 'Prepared Defense':
      return !attack && a.dug ? 1.16 : 1;
    case 'Counter-Stroke Tactician':
      return flank || (home && attack) ? 1.25 : 1;
    case 'Cavalry Screen':
      return open ? 1.18 : 1;
    case 'Pocket Holdout':
      return a.supply < 40 ? 1.28 : 1;
    case 'Static Fortification':
      return !attack && p.sites.fort ? 1.35 : 1;
    case 'Armored Counter-Attack':
      return home && attack ? 1.24 : 1;
    case 'High-Ground Master':
      return high ? 1.24 : 1;
    case 'High-Ground Defense':
      return high && !attack ? 1.3 : 1;
    case 'Harsh Terrain March':
      return p.terrain !== 'plains' ? 1.22 : 1;
    case 'Master Coordinator':
      return flank || (attack && a.order?.mode === 'Transport') ? 1.24 : 1;
    case 'Methodical Preparation':
      return a.supportUntil > g.hour || (!attack && a.dug) ? 1.2 : 1;
    case 'Physical Recon':
      return p.weather === 'Fog' || p.terrain === 'forest' ? 1.24 : 1;
    case 'Mobile Warfare Specialist':
      return open ? 1.2 : 1;
    case 'Strategic Logistics':
      return a.supply >= 80 ? 1.2 : 1;
    case 'Deep Operations':
      return flank ? 1.3 : 1;
    case 'Kessel Breaker':
      return !a.supply || ['forest', 'marsh'].includes(p.terrain) ? 1.3 : 1;
    case 'Artillery Shock':
      return (attack && p.sites.fort) || a.armament === 'guns' ? 1.2 : 1;
    case 'Supreme Quartermaster':
      return a.supply >= 80 ? 1.22 : 1;
    case 'Winter Forest':
      return p.terrain === 'forest' || p.weather === 'Blizzard' ? 1.32 : 1;
    case 'National Redoubt':
      return home && !attack ? 1.25 : 1;
    default:
      return 1;
  }
}

export function leadership(g: Game, a: Army, p: Province, attack: boolean, fronts: number) {
  const profile = commandProfile(a.trait);
  return {
    leadership: profile[attack ? 0 : 1] * specialty(g, a, p, attack, fronts),
    cohesion: profile[2],
  };
}

export const provisioned = (g: Game, a: Army) => (a.fieldUntil ?? 0) > g.hour;
export const fieldSupply = (g: Game, a: Army) =>
  provisioned(g, a) ? Math.max(a.supply, 90) : a.supply;

export function canTransfer(a: Army) {
  if (a.field) return false;
  return (
    !a.attachment &&
    !a.fighting &&
    !a.order &&
    !a.assembling &&
    !a.front &&
    !a.watch &&
    a.supply >= 40
  );
}

/** Transfer the staff with its general. Troops keep their own experience and weapons. */
export function exchangeCommand(g: Game, a: Army, b: Army) {
  if (
    a === b ||
    ![a, b].every((u) => g.armies.includes(u) && u.nation === g.player && canTransfer(u))
  )
    return 'Choose two separate field armies at rest in supply, outside combat and front duties.';
  [a.commander, b.commander] = [b.commander, a.commander];
  [a.trait, b.trait] = [b.trait, a.trait];
  a.assembling = b.assembling = 3;
  report(
    g,
    a.commander +
      ' takes ' +
      a.name +
      ' and ' +
      b.commander +
      ' takes ' +
      b.name +
      '. Both staffs reorganize for three days.',
  );
  return '';
}

export const armaments: Record<
  Armament,
  { name: string; steel: number; days: number; detail: string }
> = {
  guns: {
    name: 'Heavy artillery',
    steel: 40,
    days: 14,
    detail: '+30% attacking, +50% against forts, +12% defending. Requires steel.',
  },
  antitank: {
    name: 'Anti-tank guns',
    steel: 28,
    days: 10,
    detail: '+8% power, rising to +68% against a fully armored force.',
  },
  engineers: {
    name: 'Assault engineers',
    steel: 32,
    days: 12,
    detail: '+38% in rough terrain or attacking across rivers, +8% elsewhere.',
  },
  tanks: {
    name: 'Tank battalions',
    steel: 55,
    days: 21,
    detail: '+45% on clear plains, +10% elsewhere. Requires fuel and attracts anti-tank fire.',
  },
};
export const weaponName = (a: Army) => (a.armament ? armaments[a.armament].name : 'Standard issue');
export const armored = (a: Army) => a.armor || a.armament === 'tanks';

/** Attached equipment is only as useful as the formation's serviceable share. */
export function weaponEffect(g: Game, a: Army, p: Province, attack: boolean, enemyArmor: number) {
  const stock = g.countries[a.nation].stock;
  const open = p.terrain === 'plains' && p.weather === 'Clear';
  let bonus = 0;
  switch (a.armament) {
    case 'guns':
      if (stock.steel >= 1) bonus = !attack ? 0.12 : p.sites.fort ? 0.5 : 0.3;
      break;
    case 'antitank':
      bonus = 0.08 + 0.6 * enemyArmor;
      break;
    case 'engineers':
      bonus = p.terrain !== 'plains' || (attack && g.land[a.at].crossings[p.name]) ? 0.38 : 0.08;
      break;
    case 'tanks':
      if (stock.oil > 0) bonus = open ? 0.45 : 0.1;
      break;
  }
  return 1 + (bonus * a.equipment) / 100;
}

export const priorities: Record<
  Priority,
  { name: string; detail: string; oil: number; steel: number }
> = {
  offensive: { name: 'Offensive', detail: '+20% attack from covered sectors.', oil: 4, steel: 2 },
  defense: {
    name: 'Defense',
    detail: '+18% defense. Resting troops dig in automatically.',
    oil: 1,
    steel: 2,
  },
  refit: {
    name: 'Refit',
    detail: 'Resting troops repair 2 equipment points per day.',
    oil: 2,
    steel: 4,
  },
};

export function fieldPriority(g: Game, a: Army) {
  const hq = g.countries[a.nation].headquarters;
  if (!hq || g.hour < hq.ready || hq.shortage || a.supply < 40 || hq.supply < 40) return;
  const base = g.land[hq.at];
  if (
    base.owner === a.nation &&
    base.raidUntil <= g.hour &&
    base.damage < 80 &&
    (base.name === a.at || base.links.includes(a.at))
  )
    return hq.priority;
}
