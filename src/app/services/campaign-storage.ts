import { Atlas, Game } from '../models/game.types';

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
      g.land[name] = { ...p, ...g.land[name], name };
    }
    if (g.armies.some((a) => !g.land[a.at] || !g.countries[a.nation])) return;
    return g;
  } catch {
    return;
  }
}
