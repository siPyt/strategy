import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas, armyOf, fleetsOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { assign, route } from '../src/app/services/logistics.service';
import { planNavy } from '../src/app/services/navy.service';
import { plan } from '../src/app/services/planning.service';
import {
  activeTheaters,
  armyPosture,
  autoReinforcePlayer,
  convergeTheaterAttack,
  entrenchTheater,
  fleetDelegated,
  focusOnTheater,
  primaryTheater,
  priorityQueue,
  sectorTheater,
  setTheaterPosture,
} from '../src/app/services/theater-command.service';
import {
  discoverManeuvers,
  executeManeuver,
  launchStrikeGroup,
  previewStrikeGroup,
} from '../src/app/services/maneuvers.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));

describe('Theater Command & AI Staff delegation for wide-span campaigns', () => {
  it('classifies global sectors into six WWII strategic theaters and lists active multi-continent fronts', () => {
    const gb = campaign(atlas, 'GB');
    expect(sectorTheater(gb.land.London)).toBe('west-europe');
    expect(sectorTheater(gb.land.Warsaw)).toBe('east-europe');
    expect(sectorTheater(gb.land.Cairo)).toBe('med-africa');
    expect(sectorTheater(gb.land.Calcutta ?? gb.land.Delhi ?? gb.land.Singapore)).toBe('asia');
    expect(sectorTheater(gb.land.Tokyo)).toBe('pacific');
    expect(sectorTheater(gb.land.Washington)).toBe('americas');

    const theaters = activeTheaters(gb);
    expect(theaters.length).toBeGreaterThanOrEqual(3);
    expect(primaryTheater(gb, 'GB')).toBe('west-europe');
    expect(primaryTheater(gb, 'JP')).toBe('asia');
    expect(primaryTheater(gb, 'DE')).toBe('west-europe');
  });

  it('supports Focus Mode so one theater stays manual while AI Staff defends and patrols all other theaters', () => {
    const gb = campaign(atlas, 'GB');
    focusOnTheater(gb, 'med-africa', 'defend');
    expect(gb.ops.focusTheater).toBe('med-africa');

    for (const a of armyOf(gb, 'GB')) {
      const t = sectorTheater(gb.land[a.at]);
      expect(armyPosture(gb, a)).toBe(t === 'med-africa' ? 'manual' : 'defend');
    }
    for (const f of fleetsOf(gb, 'GB')) {
      const t = sectorTheater(gb.land[f.at]);
      expect(fleetDelegated(gb, f)).toBe(t !== 'med-africa');
    }

    plan(gb, gb.countries.GB);
    planNavy(gb, gb.countries.GB);
    // Home armies outside Med & Africa adopt AI Staff defensive intents without touching Med & Africa.
    const homeArmy = armyOf(gb, 'GB').find((a) => sectorTheater(gb.land[a.at]) === 'west-europe')!;
    expect(homeArmy.intent).toMatch(/AI Staff/);
    const medArmy = armyOf(gb, 'GB').find((a) => sectorTheater(gb.land[a.at]) === 'med-africa');
    if (medArmy) expect(medArmy.intent).toBeUndefined();

    // Restoring global manual clears all theater delegation.
    focusOnTheater(gb, undefined);
    expect(gb.ops.focusTheater).toBeUndefined();
    expect(armyPosture(gb, homeArmy)).toBe('manual');
  });

  it('runs AI Advance offensives, Admiralty AI repairs/raids, Quartermaster auto-reinforce and 1-click convergence', () => {
    const de = campaign(atlas, 'DE');
    de.countries.DE.invasions.push('PL');
    // Batch entrench Western Europe
    const dug = entrenchTheater(de, 'west-europe');
    expect(dug).toBeGreaterThan(0);

    // 1-click multi-army convergence on Katowice
    const sent = convergeTheaterAttack(de, 'west-europe', 'Katowice', 2);
    expect(sent).toBe(2);
    const marching = armyOf(de, 'DE').filter((a) => a.order?.path.at(-1) === 'Katowice');
    expect(marching).toHaveLength(2);

    // Delegating an individual idle army lets AI Staff advance on authorized Polish objectives
    const idle = armyOf(de, 'DE').find((a) => !a.order)!;
    idle.auto = true;
    setTheaterPosture(de, sectorTheater(de.land[idle.at]), 'advance');
    tick(de, 24);
    expect(idle.order || idle.intent?.startsWith('AI Staff')).toBeTruthy();

    // Issuing a manual order clears per-army auto flag
    idle.order = undefined;
    idle.auto = false;
    setTheaterPosture(de, sectorTheater(de.land[idle.at]), 'manual');
    const neighbor = de.land[idle.at].links.find((k) => de.land[k].owner === 'DE')!;
    expect(assign(de, idle, neighbor, 'March')).toBe('');
    expect(armyPosture(de, idle)).toBe('manual');

    // Admiralty AI sends damaged player fleets to repair
    de.ops.autoNavy = true;
    const fleet = fleetsOf(de, 'DE')[0];
    for (const s of fleet.ships) s.strength = 40;
    planNavy(de, de.countries.DE);
    expect(fleet.mission).toBe('Repair');

    // Quartermaster AI automatically reinforces depleted resting supplied armies
    de.ops.autoReinforce = true;
    const bruised = armyOf(de, 'DE').find((a) => !a.order && !a.fighting)!;
    const before = bruised.troops;
    bruised.troops = Math.floor(bruised.strength * 0.6);
    de.countries.DE.stock.steel = 120;
    de.countries.DE.reserve = 200000;
    autoReinforcePlayer(de);
    expect(bruised.troops).toBeGreaterThan(Math.floor(bruised.strength * 0.6));
    expect(bruised.troops).toBeLessThanOrEqual(before);

    // Priority queue surfaces unsupplied pockets ahead of regular idle armies
    const pocketed = armyOf(de, 'DE')[0];
    pocketed.supply = 0;
    expect(priorityQueue(de)[0]).toBe(pocketed);
  });

  it('discovers live WWII military maneuvers (pincers, blitzkrieg, amphibious/naval) and coordinates multi-army Strike Groups', () => {
    const de = campaign(atlas, 'DE');
    const moves = discoverManeuvers(de);
    expect(moves.length).toBeGreaterThanOrEqual(3);
    const kinds = new Set(moves.map((m) => m.kind));
    expect(kinds.has('pincer') || kinds.has('encirclement')).toBe(true);
    expect(kinds.has('blitzkrieg') || kinds.has('naval')).toBe(true);

    // Execute a 2-front pincer maneuver in one click
    const pincerMove = moves.find((m) => m.kind === 'pincer') ?? moves[0];
    expect(executeManeuver(de, pincerMove)).toBe('');

    // Build a custom 2-army Strike Group (Breslau + Gleiwitz -> Katowice) and launch a synchronized flanking strike
    const fresh = campaign(atlas, 'DE');
    const sharedTarget = 'Katowice';
    const south = armyOf(fresh, 'DE').filter(
      (a) => route(fresh, 'DE', a.at, sharedTarget, false, a, 'March').length > 0,
    );
    const ids = south.slice(0, 2).map((a) => a.id);
    const sp = previewStrikeGroup(fresh, ids, sharedTarget);
    expect(typeof sp).not.toBe('string');
    if (typeof sp !== 'string') {
      expect(sp.axes.length).toBe(2);
      expect(sp.fronts).toBeGreaterThanOrEqual(1);
      expect(sp.canSync).toBe(true);
    }
    expect(launchStrikeGroup(fresh, ids, sharedTarget, true)).toBe('');
    const scheduled = ids.map((id) => armyOf(fresh, 'DE').find((a) => a.id === id)!);
    expect(scheduled.every((a) => !!a.order?.schedule)).toBe(true);
    expect(scheduled[0].order!.schedule!.arrival).toBe(scheduled[1].order!.schedule!.arrival);
  });
});
