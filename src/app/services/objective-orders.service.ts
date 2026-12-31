import { Army, Game, armyOf, atWar, friendly, km } from '../models/game.types';
import { attackOutlook, Verdict } from './combat-advisor.service';
import { estimate } from './estimate.service';
import { Directive, unavailable } from './orders.service';
import { armyPosture } from './theater-command.service';
import { canCover } from './field-orders.service';

export interface ObjectiveApproach {
  army: Army;
  mode: 'March' | 'Motorized' | 'Transport';
  verdict?: Verdict;
  hours: number;
  supply: number;
  leavesGap: boolean;
}

export interface ObjectiveOptions {
  approaches: ObjectiveApproach[];
  inbound: Army[];
  joint?: Directive;
  reason?: string;
  diplomacy?: boolean;
}

/** Only suggest free commands. Selecting a forecast still uses the regular
 * order preview, including reconnaissance, fuel and retaliation warnings. */
export function objectiveOptions(g: Game, place: string): ObjectiveOptions {
  const p = g.land[place];
  if (!p) return { approaches: [], inbound: [], reason: 'Select a sector on the campaign map.' };
  const own = armyOf(g, g.player);
  const inbound = own.filter((a) => a.order?.path.at(-1) === place);
  const approaches: ObjectiveApproach[] = [];
  if (p.owner !== g.player && !atWar(g, g.player, p.owner)) {
    const reason = friendly(g, g.player, p.owner)
      ? 'Friendly control. Stationing troops here will not transfer ownership.'
      : 'No state of war. Check diplomatic relations before planning an attack.';
    return { approaches, inbound, reason, diplomacy: true };
  }

  const free = own
    .filter((a) => a.at !== place && !a.order && !unavailable(a) && armyPosture(g, a) === 'manual')
    .sort((a, b) => km(g.land[a.at], p) - km(g.land[b.at], p));
  // Bound the forecast work for large, heavily subdivided armies. Look past
  // unreachable neighbors and compare the two closest viable commands.
  for (const army of free) {
    const modes: ObjectiveApproach['mode'][] = army.armor ? ['Motorized', 'March'] : ['March'];
    if (p.sites.port && g.land[army.at].sites.port) modes.push('Transport');
    for (const mode of modes) {
      const forecast = estimate(g, army, place, mode);
      if (typeof forecast === 'string') continue;
      const leavesGap = !canCover(g, army);
      const verdict = forecast.hostile ? attackOutlook(forecast).verdict : undefined;
      approaches.push({
        army,
        mode,
        hours: forecast.hours,
        supply: forecast.supply,
        leavesGap,
        verdict,
      });
      break;
    }
    if (approaches.length === 2) break;
  }
  approaches.sort((a, b) => a.hours - b.hours);
  const reason =
    approaches.length || inbound.length
      ? undefined
      : free.length
        ? 'No direct route. Secure a neighboring sector or check ports and fuel for sea transport.'
        : 'No free, supplied manual commands. Check existing orders and reserves.';
  const columns: Directive['columns'] = [];
  for (const { army, mode, verdict } of approaches) {
    if (mode !== 'Transport' && verdict && verdict !== 'Unopposed')
      columns.push({ id: army.id, mode, release: 'Timed' });
  }
  const joint = columns.length === 2 ? { target: place, preparation: 0, columns } : undefined;
  return { approaches, inbound, reason, joint };
}
