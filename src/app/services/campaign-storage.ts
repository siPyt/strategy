import { Atlas, Game } from '../models/game.types';
import { operations, serviceRecord } from './game-data.service';
import { organize } from './formations.service';
import { authorized } from './planning.service';

const key = 'battleground.europe.campaign.v1';

// Geometry is immutable, so keep it out of browser storage.
export function saveCampaign(g: Game) {
  try {
    const land = Object.fromEntries(
      Object.entries(g.land).map(([name, p]) => {
        const { owner, damage, weather, sites, works, raidUntil } = p;
        return [name, { owner, damage, weather, sites, works, raidUntil }];
      }),
    );
    localStorage.setItem(key, JSON.stringify({ ...g, land }));
    return true;
  } catch {
    return false;
  }
}
export function loadCampaign(atlas: Atlas): Game | undefined {
  try {
    const g: Game = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!g?.countries[g.player] || !Number.isFinite(g.hour) || !Array.isArray(g.armies)) return;
    for (const [name, p] of Object.entries(atlas.provinces)) {
      if (!g.land[name]?.sites || !g.countries[g.land[name].owner]) return;
      g.land[name] = { ...g.land[name], ...p, name };
    }
    if (g.armies.some((a) => !g.land[a.at] || !g.countries[a.nation])) return;
    // The original save slot predates field stores, combat histories and unit experience.
    g.ops ??= operations();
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
    g.armies.forEach((a, i) => (a.formation ??= organize(a.name, a.strength, a.armor, i)));
    for (const c of Object.values(g.countries))
      c.invasions ??= c.id === 'DE' && c.wars.includes('PL') ? ['PL'] : [];
    for (const a of g.armies) {
      if (
        a.nation !== g.player &&
        a.order?.path.some((key) => !authorized(g, g.countries[a.nation], g.land[key]))
      ) {
        a.order = undefined;
        a.fighting = false;
        a.intent = 'Hold the frontier';
      }
    }
    return g;
  } catch {
    return;
  }
}
