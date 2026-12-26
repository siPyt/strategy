import { Atlas, CampaignRules, Game } from '../models/game.types';
import { parseCampaign, serializeCampaign } from './campaign-storage';
import { FieldDrill, medalFor } from './drill.service';

const suspended = 'battleground.drills.return.v1';
const recordKey = (id: string, rules: CampaignRules) =>
  ['battleground.drills.v1', rules.difficulty, rules.pace, id].join('.');

// Use a tab-local fallback for refreshes without touching the player's save slots.
export function suspendCampaign(game: Game) {
  try {
    sessionStorage.setItem(suspended, serializeCampaign(game));
    return true;
  } catch {
    return false;
  }
}

export function takeSuspendedCampaign(atlas: Atlas) {
  try {
    const raw = sessionStorage.getItem(suspended);
    if (!raw) return;
    sessionStorage.removeItem(suspended);
    return parseCampaign(atlas, raw);
  } catch {
    return;
  }
}

export function bestTime(id: string, rules: CampaignRules) {
  try {
    const hour = Number(localStorage.getItem(recordKey(id, rules)));
    if (Number.isSafeInteger(hour) && hour > 0 && medalFor(id, hour)) return hour;
  } catch {
    // Practice works without browser storage.
  }
}

export function recordDrill(run: FieldDrill) {
  const { game, battle, result } = run;
  if (!result || result === 'Time expired' || result === 'Defeat') return;
  const previous = bestTime(battle.id, game);
  if (previous && previous <= game.hour) return;
  try {
    localStorage.setItem(recordKey(battle.id, game), String(game.hour));
    return 'Personal best';
  } catch {
    return 'Record could not be saved';
  }
}
