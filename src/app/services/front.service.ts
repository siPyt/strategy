import { Army, Game, Mode, Province, atWar, friendly, km, report } from '../models/game.types';
import { detach, reunite } from './formations.service';
import { assign, trace } from './logistics.service';

// A transport link over water is a route, but it cannot support a continuous line.
export function borders(p: Province) {
  return p.boundaries
    ? [...new Set(p.boundaries.map(([neighbor]) => neighbor).filter(Boolean))]
    : p.links;
}

export function frontier(g: Game, a: Army) {
  return Object.values(g.land)
    .filter(
      (p) => p.owner === a.nation && borders(p).some((k) => atWar(g, a.nation, g.land[k].owner)),
    )
    .sort((p, q) => km(g.land[a.at], p) - km(g.land[a.at], q));
}

// Extend along the frontier itself. A shortcut through the interior would leave a gap.
export function stretches(sectors: Province[], start: string, limit: number) {
  const paths = new Map<string, string[]>();
  const eligible = new Map(sectors.map((p) => [p.name, p]));
  if (!eligible.has(start) || limit < 1) return paths;
  paths.set(start, [start]);
  for (const [key, path] of paths) {
    if (path.length >= limit) continue;
    for (const k of borders(eligible.get(key)!)) {
      if (!paths.has(k) && eligible.has(k)) paths.set(k, [...path, k]);
    }
  }
  return paths;
}

export function headquarters(g: Game, a: Army) {
  return a.attachment ? g.armies.find((b) => b.id === a.attachment!.parent) : a;
}

// Recall only this detachment. Its siblings may be holding other sectors.
export function returnToParent(g: Game, child: Army, target: string, mode: Mode, via = '') {
  const parent = headquarters(g, child);
  if (
    !child.attachment ||
    !parent ||
    parent.nation !== g.player ||
    child.nation !== g.player ||
    !g.armies.includes(child)
  )
    return 'Parent command unavailable.';
  if (parent.at !== target || !friendly(g, g.player, g.land[target].owner))
    return 'The meeting point has changed. Check headquarters again.';
  if (!['March', 'Motorized', 'Forced'].includes(mode)) return 'Choose a road route to rejoin.';
  if ([child, parent].some((a) => a.front || a.post || a.field || a.watch))
    return 'Stand down front, reserve and field orders before regrouping.';
  if ([child, parent].some((a) => a.order || a.fighting || a.assembling || !a.supply))
    return 'Halt both commands in supply outside combat before regrouping.';
  const issue = assign(g, child, target, mode, via);
  if (issue) return issue;
  child.order!.deployment = 'Regroup';
  child.auto = false;
  report(
    g,
    child.name +
      ' returning to ' +
      parent.name +
      '. Keep headquarters at ' +
      target +
      ' until arrival.',
  );
  return '';
}

export function frontUnits(g: Game, hq: Army) {
  return g.armies.filter((b) => b === hq || b.attachment?.parent === hq.id);
}

export interface FrontPlan {
  line: string[];
  posts: { key: string; troops: number; corps: string[]; route: string[] }[];
}

export function corpsCount(a: Army) {
  return a.formation.level === 'Army' ? a.formation.children.length : 1;
}

// Simulate the actual detachments on one private roster. Commit only after every
// route has been validated, keeping the original HQ object selected in the UI.
export function holdFront(
  g: Game,
  a: Army,
  start: string,
  end: string,
  issue = false,
  expected?: string[],
): FrontPlan | string {
  if (a.nation !== g.player || !g.armies.includes(a) || a.attachment)
    return 'Choose a parent command.';
  if (a.front) return 'Stand down the existing line first.';
  if (a.field || a.watch) return 'Release reserve or field orders before deploying a front.';
  if (frontUnits(g, a).some((b) => b.order?.deployment === 'Regroup'))
    return 'Wait for the returning corps to rejoin headquarters.';
  if (a.order || a.fighting || a.assembling || a.morale < 15 || !a.supply)
    return 'Halt the army in supply outside combat before deploying.';
  const count = corpsCount(a);
  const line = stretches(frontier(g, a), start, count).get(end);
  if (!line) return 'Select a continuous stretch of your frontier within reach of the corps.';
  if (expected && (line.length !== expected.length || line.some((k, i) => k !== expected[i])))
    return 'Frontier changed. Review the new deployment.';
  const hq = structuredClone(a);
  const copy: Game = { ...g, log: [], armies: g.armies.map((b) => (b === a ? hq : b)) };
  const assignments = [{ unit: hq, key: start }];
  // Split in reverse so earlier slots and the original corps order survive a reunion.
  for (let i = count - 1; i > 0; i--) {
    const key = line[i % line.length];
    if (key === start) continue;
    const child = detach(copy, hq, a.formation.children[i].code);
    if (typeof child === 'string') return child;
    assignments.push({ unit: child, key });
  }
  const posts = line.map((key) => ({
    key,
    troops: 0,
    corps: [] as string[],
    route: [] as string[],
  }));
  for (const { unit, key } of assignments) {
    if (!trace(copy, { ...unit, at: key }).supply) return 'No supply route to ' + key + '.';
    if (unit.at !== key) {
      const error = assign(copy, unit, key, 'March');
      if (error) return key + ' · ' + error;
      unit.order!.deployment = 'Hold';
    } else unit.dug = Math.max(1, unit.dug);
    unit.post = key;
    const post = posts.find((p) => p.key === key)!;
    post.troops += unit.troops;
    post.route = unit.order?.path ?? [];
    const root = unit.formation;
    post.corps.push(...(root.level === 'Army' ? root.children.map((c) => c.code) : [root.code]));
  }
  for (const post of posts.slice(1)) post.corps.reverse();
  if (issue) {
    Object.assign(a, hq, { front: line, field: undefined, watch: undefined });
    g.armies.push(...assignments.slice(1).map((s) => s.unit));
    report(g, a.name + ' · Hold Front · ' + line.join(' → ') + '. Corps dig in on arrival.');
  }
  return { line, posts };
}

export function standDown(g: Game, hq: Army) {
  if (!hq.front || hq.nation !== g.player) return;
  for (const a of frontUnits(g, hq)) {
    if (a.order?.deployment === 'Hold' && !a.fighting) a.order = undefined;
    a.post = undefined;
  }
  hq.front = undefined;
  report(g, hq.name + ' stood down. Corps remain in the field.');
}

// Recall is a real march. Never overwrite an independent order or march into a
// sector taken by the enemy while the corps is returning.
export function regroup(g: Game, hq: Army) {
  const children = frontUnits(g, hq).filter((a) => a !== hq);
  if (hq.nation !== g.player || hq.attachment || !children.length) return 'No corps to recall.';
  for (const a of [hq, ...children]) {
    if (a.field || a.watch) return 'Release field and reserve orders before regrouping.';
    if (a.fighting || a.assembling || !a.supply || (a.order && a.order.deployment !== 'Hold'))
      return 'Halt independent orders and restore supply outside combat first.';
    if (a.at !== hq.at) {
      const error = assign(g, { ...a }, hq.at, 'March');
      if (error || !friendly(g, hq.nation, g.land[hq.at].owner))
        return 'No friendly route from ' + a.at + '.';
    }
  }
  standDown(g, hq);
  for (const a of children.sort((a, b) => a.attachment!.index - b.attachment!.index)) {
    if (a.at === hq.at) reunite(g, a);
    else {
      assign(g, a, hq.at, 'March');
      a.order!.deployment = 'Regroup';
    }
  }
  report(
    g,
    hq.name + ' · Regroup at ' + hq.at + '. Keep headquarters in place until all units arrive.',
  );
  return '';
}

export function deploymentArrived(g: Game, a: Army, kind: 'Hold' | 'Regroup') {
  if (kind === 'Hold' && a.post === a.at) a.dug = Math.max(1, a.dug);
  if (kind === 'Regroup') {
    const result = reunite(g, a);
    if (typeof result === 'string') report(g, a.name + ' reached ' + a.at + '. ' + result, true);
  }
}

// A recent capture is public to the player who made it. No unseen enemy routes
// or orders are stored in this visual history.
export const trailHours = 168;
export function recordAdvance(g: Game, a: Army, to: string) {
  if (a.nation !== g.player) return;
  const history = (g.ops.advances ??= []);
  history.push({ from: a.at, to, hour: g.hour });
  if (history.length > 48) history.shift();
}
