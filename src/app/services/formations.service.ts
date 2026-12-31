import { Arm, Army, Echelon, Formation, Game, report } from '../models/game.types';
export const levels: Echelon[] = ['Army', 'Corps', 'Division', 'Regiment'];
export const zoomLevel = (z: number): Echelon =>
  z < 4 ? 'Army' : z < 8 ? 'Corps' : z < 16 ? 'Division' : 'Regiment';
export const detailZoom = { Army: 2.85, Corps: 5.8, Division: 11, Regiment: 24 };

const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const regiments: Arm[] = ['Infantry', 'Infantry', 'Artillery', 'Engineers', 'Recon'];
const armorGroup: Arm[] = ['Armor', 'Motorized', 'Artillery', 'Engineers', 'Recon'];
const number = (n: number) =>
  n +
  (n % 100 >= 11 && n % 100 <= 13
    ? 'th'
    : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'));

// Round cumulative boundaries, not individual units. This conserves even the last soldier.
function split(total: number, weights: number[]) {
  const sum = weights.reduce((n, w) => n + w, 0);
  let current = 0,
    weighted = 0;
  return weights.map((w) => {
    weighted += w;
    const end = Math.round((total * weighted) / sum),
      size = end - current;
    current = end;
    return size;
  });
}

export function organize(name: string, size: number, armor: boolean, serial: number): Formation {
  const arm: Arm = armor ? 'Armor' : 'Infantry';
  const root: Formation = { name, code: 'HQ', level: 'Army', arm, size, children: [] };
  const divisions = Math.max(1, Math.ceil(size / 13500));
  const groups = Math.min(6, Math.ceil(divisions / 4));
  const sizes = split(
    size,
    Array.from({ length: divisions }, (_, i) => [1, 0.97, 0.86, 1.05][i % 4]),
  );
  let rank = 0;
  for (let i = 0; i < groups; i++) {
    const code = roman[i],
      count = Math.round(((i + 1) * divisions) / groups) - rank;
    const corps: Formation = {
      name: code + (armor ? ' Armored' : ' Army') + ' Corps',
      code,
      arm,
      level: 'Corps',
      size: 0,
      children: [],
    };
    for (let d = 0; d < count; d++, rank++) {
      const n = serial * 40 + rank + 1;
      const branch = armor
        ? d % 3 === 1
          ? 'Motorized'
          : 'Armor'
        : d === 3 && i % 2
          ? 'Motorized'
          : 'Infantry';
      const division: Formation = {
        name: number(n) + ' ' + branch + ' Division',
        code: code + '.' + n,
        arm: branch,
        level: 'Division',
        size: sizes[rank],
        children: [],
      };
      const arms = branch === 'Infantry' ? regiments : armorGroup;
      split(division.size, [32, 31, 19, 10, 8]).forEach((strength, r) => {
        const type = branch === 'Motorized' && r === 0 ? 'Motorized' : arms[r];
        division.children.push({
          code: division.code + '.' + (r + 1),
          name: number((n - 1) * 5 + r + 1) + ' ' + type + (r < 3 ? ' Regiment' : ' Battalion'),
          arm: type,
          level: 'Regiment',
          size: strength,
          children: [],
        });
      });
      corps.size += division.size;
      corps.children.push(division);
    }
    root.children.push(corps);
  }
  return root;
}

export interface Subunit {
  unit: Formation;
  troops: number;
  parent?: Formation;
}
export function organization(a: Army) {
  const result: Subunit[] = [];
  function visit(unit: Formation, troops: number, parent?: Formation) {
    result.push({ unit, troops, parent });
    const sizes = split(
      troops,
      unit.children.map((c) => c.size),
    );
    unit.children.forEach((c, i) => visit(c, sizes[i], unit));
  }
  visit(a.formation, a.troops);
  return result;
}
export function elements(a: Army, level: Echelon) {
  if (level === 'Army' || levels.indexOf(level) <= levels.indexOf(a.formation.level))
    return [{ unit: a.formation, troops: a.troops }];
  return organization(a).filter((s) => s.unit.level === level);
}
function recalculate(f: Formation): number {
  if (f.children.length) f.size = f.children.reduce((sum, c) => sum + recalculate(c), 0);
  return f.size;
}
function idle(a: Army) {
  return !a.order && !a.fighting && !a.assembling && a.supply > 0;
}

export function detachmentError(g: Game, a: Army, leaf?: Subunit) {
  if (!leaf?.parent || a.nation !== g.player || !g.armies.includes(a))
    return 'Select a subordinate formation.';
  if (!idle(a)) return 'Halt outside combat with a supply route before separating forces.';
  if (a.front || a.post || a.watch || a.field)
    return 'Release front, reserve and field orders before detaching.';
  if (a.attachment) return 'Rejoin your parent before reorganizing.';
  const { parent, unit, troops } = leaf;
  if (
    g.armies.some(
      (b) =>
        b.attachment?.parent === a.id &&
        (b.attachment.slot === unit.code || b.attachment.slot.startsWith(unit.code + '.')),
    )
  )
    return 'Rejoin the detached subunits of this formation first.';
  if (parent.children.length === 1 || a.troops - troops < 5000 || troops < 600)
    return 'Retain a command nucleus and at least 600 troops in the detachment.';
  return '';
}

export function detach(g: Game, a: Army, code: string): Army | string {
  const leaf = organization(a).find((s) => s.unit.code === code);
  const error = detachmentError(g, a, leaf);
  if (error || !leaf?.parent) return error;
  const { parent, unit, troops } = leaf;
  const index = parent.children.indexOf(unit);
  parent.children.splice(index, 1);
  const child: Army = {
    ...a,
    auto: false,
    intent: undefined,
    armament: undefined,
    watch: undefined,
    field: undefined,
    front: undefined,
    post: undefined,
    id: a.id + '/' + code,
    name: unit.name,
    commander: unit.level + ' staff',
    attachment: { parent: a.id, slot: parent.code, index },
    formation: unit,
    strength: unit.size,
    troops,
    armor: unit.arm === 'Armor',
    trait:
      unit.arm === 'Recon'
        ? 'Cavalry Screen'
        : unit.arm === 'Artillery'
          ? 'Artillery Shock'
          : unit.arm === 'Engineers'
            ? 'Sappers'
            : 'Independent command',
    losses: 0,
    victories: 0,
    chain: [...a.chain],
    dug: 0,
  };
  a.strength = recalculate(a.formation);
  a.troops -= troops;
  g.armies.push(child);
  report(g, child.name + ' detached from ' + a.name + ' at ' + a.at + '.');
  return child;
}
export function reunite(g: Game, child: Army): Army | string {
  const link = child.attachment,
    parent = g.armies.find((a) => a.id === link?.parent);
  if (!link || !parent || parent.nation !== g.player || !g.armies.includes(child))
    return 'Parent command unavailable.';
  if (!idle(child) || !idle(parent) || child.at !== parent.at)
    return 'Halt both formations in supply at ' + parent.at + '.';
  if ([child, parent].some((a) => a.front || a.post || a.field || a.watch))
    return 'Stand down front, reserve and field orders before regrouping.';
  const slot = organization(parent).find((s) => s.unit.code === link.slot)?.unit;
  if (!slot) return 'The original formation is no longer available.';
  slot.children.splice(link.index, 0, child.formation);
  if (child.formation.level === 'Corps')
    slot.children.sort((a, b) => roman.indexOf(a.code) - roman.indexOf(b.code));
  for (const k of ['morale', 'experience', 'equipment', 'fatigue', 'hunger'] as const)
    parent[k] =
      (parent[k] * parent.troops + child[k] * child.troops) / (parent.troops + child.troops);
  parent.strength = recalculate(parent.formation);
  parent.troops += child.troops;
  parent.losses += child.losses;
  parent.victories += child.victories;
  parent.dug = Math.min(parent.dug, child.dug);
  g.armies.splice(g.armies.indexOf(child), 1);
  report(g, child.name + ' rejoined ' + parent.name + '.');
  return parent;
}
