import {
  Atlas,
  FieldOrder,
  Game,
  Muster,
  assemblyLimits,
  difficulties,
  paces,
} from '../models/game.types';
import { operations, serviceRecord } from './game-data.service';
import { organize } from './formations.service';
import { enforceRules } from './campaign-rules';
import { registerSea } from './sea.service';
import { initialFleets } from './navy.service';
import { snapshot } from './council.service';
import { armaments, priorities } from './command.service';
import { objectives, trackObjective } from './operations.service';

const key = 'battleground.world.campaign.v2';
type Slot = 'manual' | 'weekly';
const slotKey = (slot: Slot) => (slot === 'manual' ? key : key + '.weekly');

// Geometry is immutable, so keep it out of browser storage.
export function serializeCampaign(g: Game): string {
  const land = Object.fromEntries(
    Object.entries(g.land).map(([name, p]) => {
      const { owner, damage, weather, sites, works, raidUntil } = p;
      return [name, { owner, damage, weather, sites, works, raidUntil }];
    }),
  );
  return JSON.stringify({ ...g, land });
}
export function saveCampaign(g: Game, slot: Slot = 'manual') {
  try {
    localStorage.setItem(slotKey(slot), serializeCampaign(g));
    return true;
  } catch {
    return false;
  }
}
export function parseCampaign(atlas: Atlas, raw: string | null): Game | undefined {
  try {
    const g: Game = JSON.parse(raw ?? 'null');
    if (!g?.countries[g.player] || !Number.isFinite(g.hour) || !Array.isArray(g.armies)) return;
    if (!difficulties.includes(g.difficulty)) g.difficulty = 'Medium';
    if (!paces.includes(g.pace)) g.pace = 'Standard';
    registerSea(atlas.sea);
    for (const [name, p] of Object.entries(atlas.provinces)) {
      if (!g.land[name]?.sites || !g.countries[g.land[name].owner]) return;
      g.land[name] = { ...g.land[name], ...p, name };
    }
    if (g.armies.some((a) => !g.land[a.at] || !g.countries[a.nation])) return;
    // The original save slot predates field stores, combat histories and unit experience.
    g.ops ??= operations();
    g.ops.council ??= { opening: snapshot(g) };
    if (!Array.isArray(g.ops.council.opening?.land) || !g.ops.council.opening.stock) return;
    if (g.armies.some((a) => a.armament && !Object.hasOwn(armaments, a.armament))) return;
    const validOrder = (f: FieldOrder, site: string) => {
      if (!g.land[site] || site !== f.site) return false;
      if (f.kind === 'repair') return Number.isInteger(f.worked) && f.worked >= 0 && f.worked < 24;
      if (f.kind === 'hold') return true;
      if (!g.land[site].links.includes(f.to)) return false;
      if (f.kind === 'advance')
        return (
          !!g.countries[f.enemy] && [40, 80].includes(f.minimum) && typeof f.unguarded === 'boolean'
        );
      return (
        f.kind === 'withdraw' &&
        [25, 40, 55].includes(f.threshold) &&
        (f.finish === undefined || Number.isInteger(f.finish))
      );
    };
    for (const a of g.armies) {
      const s = a.order?.schedule,
        rally = s?.assembly;
      if (
        rally &&
        (a.nation !== g.player ||
          !s?.group ||
          !s.enemy ||
          !g.countries[s.enemy] ||
          !assemblyLimits.includes(rally.limit) ||
          !Number.isInteger(rally.required) ||
          rally.required < 2 ||
          (rally.until !== undefined && !Number.isSafeInteger(rally.until)) ||
          !a.order?.path?.length ||
          !a.order.path.every((k) => g.land[k]))
      )
        return;
      if (a.field && (a.order || !validOrder(a.field, a.at))) return;
      if (
        a.order?.after &&
        (a.order.after.kind === 'withdraw' || !validOrder(a.order.after, a.order.path.at(-1)!))
      )
        return;
    }
    const validQueue = (list?: Muster[]) =>
      list === undefined ||
      (Array.isArray(list) &&
        list.every(
          (q) =>
            g.land[q.site] &&
            [15000, 50000, 150000].includes(q.size) &&
            typeof q.armor === 'boolean' &&
            q.days <= q.duration &&
            [q.duration, q.days, q.steel, q.ic].every((n) => Number.isSafeInteger(n) && n > 0),
        ));
    if (!validQueue(g.ops.mobilization)) return;
    if (
      g.armies.some(
        (a) =>
          a.watch && (!g.land[a.watch.sector] || !['March', 'Motorized'].includes(a.watch.mode)),
      )
    )
      return;
    for (const c of Object.values(g.countries)) {
      if (!validQueue(c.trainingQueue)) return;
      const r = c.express;
      if (
        r &&
        (!Array.isArray(r.path) ||
          r.path.length < 2 ||
          r.path.some(
            (key, i) => !g.land[key] || (i > 0 && !g.land[r.path[i - 1]].links.includes(key)),
          ) ||
          !Number.isFinite(r.stock) ||
          r.stock < 0 ||
          r.hours < 1 ||
          r.fuel < 1)
      )
        return;
      const h = c.headquarters;
      if (h && (!g.land[h.at] || !Object.hasOwn(priorities, h.priority))) return;
      if (c.program && !Object.hasOwn(armaments, c.program.kit)) return;
    }
    for (const battle of g.ops.battles) {
      battle.frontage ??= 0;
      battle.history ??= [];
      battle.forces.forEach((force, i) => {
        force.attacking ??= i === 0;
        force.committed ??= force.initial - force.losses;
        force.approach ??= '';
        force.present ??= true;
        force.fatigue ??= 0;
      });
    }
    g.armies = g.armies.map((a) => ({ ...serviceRecord(), ...a }));
    // Older reports saved only a name and destination. Link the surviving
    // command when unambiguous, without guessing the path or break morale.
    for (const entry of g.log) {
      if (entry.armyId || !entry.message.includes(' routed to ')) continue;
      const [name, destination] = entry.message.split(' routed to ');
      const matches = g.armies.filter((a) => a.nation === g.player && a.name === name);
      if (matches.length === 1 && g.land[destination.slice(0, -1)]) entry.armyId = matches[0].id;
    }
    g.armies.forEach((a, i) => (a.formation ??= organize(a.name, a.strength, a.armor, i)));
    g.fleets ??= initialFleets(g.land);
    g.shipyard ??= [];
    for (const c of Object.values(g.countries))
      c.invasions ??= c.id === 'DE' && c.wars.includes('PL') ? ['PL'] : [];
    enforceRules(g);
    if (g.ops.tracked) {
      const goal = objectives(g).find((o) => o.id === g.ops.tracked?.id);
      trackObjective(g, goal);
    }
    return g;
  } catch {
    return;
  }
}
export function loadCampaign(atlas: Atlas, slot: Slot = 'manual'): Game | undefined {
  return parseCampaign(atlas, localStorage.getItem(slotKey(slot)));
}
export function importCampaign(atlas: Atlas, raw: string): Game | undefined {
  const g = parseCampaign(atlas, raw);
  if (g) saveCampaign(g, 'manual');
  return g;
}
