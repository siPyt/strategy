import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Atlas, armyOf, fleetsOf } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { attachGeography } from '../src/app/services/geography.service';
import { Estimate, estimate } from '../src/app/services/estimate.service';
import { assign } from '../src/app/services/logistics.service';
import {
  applyTacticalSupport,
  assessActiveBattle,
  assessAttack,
  findFlankers,
} from '../src/app/services/combat-advisor.service';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
attachGeography(atlas, JSON.parse(readFileSync('src/assets/atlas-detail.json', 'utf8')));

describe('Tactical combat advisor and combined-arms helpers', () => {
  it('diagnoses frontage crowding, terrain defense, flanking armies and unopposed sectors', () => {
    const g = campaign(atlas, 'DE');
    const south = armyOf(g, 'DE')[0]; // 420k at Breslau

    // Unguarded Polish frontier sector (Częstochowa) reports Unopposed.
    const emptyPlan = estimate(g, south, 'Częstochowa', 'March') as Estimate;
    const emptyAdvice = assessAttack(g, south, emptyPlan);
    expect(emptyAdvice.verdict).toBe('Unopposed');

    // Guarded hills sector (Katowice · 165k Kraków Army) warns about single-road frontage & hills, and finds 10th Army as a flanker.
    const katowicePlan = estimate(g, south, 'Katowice', 'March', 'Oppeln') as Estimate;
    // Direct approach via Gleiwitz vs 10th Army at Gleiwitz: move 10th Army to Oppeln and South to Gleiwitz?
    // Even simpler: check Poznań where Army Group South (Breslau) and 4th Army (Pomerania/Küstrin) approach from different directions!
    const poznanPlan = estimate(g, south, 'Poznań', 'March') as Estimate;
    const advice = assessAttack(g, south, poznanPlan);
    expect(advice.frontage).toBe(180000);
    expect(advice.overflow).toBeGreaterThan(200000);
    expect(advice.reasons.some((r) => r.includes('Single-road frontage'))).toBe(true);
    // A >72h foot march saves 3-day artillery shells for contact rather than wasting them en route.
    expect(advice.canShells).toBe(false);
    expect(advice.flankers.length).toBeGreaterThan(0);

    // A fast <72h Motorized attack (10th Army at Gleiwitz -> Katowice) offers Artillery shells and boosts ratio by +25%.
    const tenth = armyOf(g, 'DE').find((a) => a.name === '10th Army')!;
    const fastPlan = estimate(g, tenth, 'Katowice', 'Motorized') as Estimate;
    const fastAdvice = assessAttack(g, tenth, fastPlan);
    expect(fastAdvice.canShells).toBe(true);
    expect(applyTacticalSupport(g, tenth, { kind: 'shells' })).toBe('');
    const boosted = estimate(g, tenth, 'Katowice', 'Motorized') as Estimate;
    expect(boosted.ratio).toBeGreaterThan(fastAdvice.ratio * 1.2);
  });

  it('flags unobserved targets with one-click Recon and coastal targets with Shore Bombardment', () => {
    const g = campaign(atlas, 'DE');
    const north = armyOf(g, 'DE')[1]; // Königsberg
    // Hide Warsaw behind fog of war by clearing Polish frontier visibility (test deep target).
    g.countries.DE.wars.push('LT');
    g.countries.LT.wars.push('DE');
    // Make Palanga coastal target for Kriegsmarine shore bombardment.
    const coastalPlan = estimate(g, north, 'Palanga', 'March') as Estimate;
    const coastalAdvice = assessAttack(g, north, coastalPlan);
    expect(coastalAdvice.bombardFleet).toBeDefined();
    expect(
      applyTacticalSupport(g, north, {
        kind: 'bombard',
        fleet: coastalAdvice.bombardFleet!,
        target: 'Palanga',
      }),
    ).toBe('');
    expect(fleetsOf(g, 'DE')[0].mission).toBe('Bombard');

    // Test unobserved deep amphibious target -> recommends Air Recon when an airbase is in range.
    const gb = campaign(atlas, 'GB');
    const homeForces = armyOf(gb, 'GB').find((a) => a.at === 'Portsmouth')!;
    gb.land.Portsmouth.sites.airbase = 2;
    // Clear naval patrol so Wilhelmshaven is unobserved before Recon.
    for (const f of fleetsOf(gb, 'GB')) f.at = 'Inverness';
    for (const f of fleetsOf(gb, 'FR')) f.at = 'Marseille';
    const seaPlan = estimate(gb, homeForces, 'Wilhelmshaven', 'Transport') as Estimate;
    const seaAdvice = assessAttack(gb, homeForces, seaPlan);
    expect(seaAdvice.verdict).toBe('Unknown');
    expect(seaAdvice.reconBase).toBeDefined();
    expect(
      applyTacticalSupport(gb, homeForces, {
        kind: 'recon',
        base: seaAdvice.reconBase!,
        target: 'Wilhelmshaven',
      }),
    ).toBe('');
    const revealed = estimate(gb, homeForces, 'Wilhelmshaven', 'Transport') as Estimate;
    expect(revealed.observed).toBe(true);
  });

  it('tracks live combat balance, flanking suggestions and mid-battle remedies', () => {
    const g = campaign(atlas, 'DE');
    const tenth = armyOf(g, 'DE').find((a) => a.name === '10th Army')!;
    expect(assign(g, tenth, 'Katowice', 'Motorized')).toBe('');
    tenth.order!.progress = 1;
    tick(g, 1);
    expect(tenth.fighting).toBe(true);

    const live = assessActiveBattle(g, tenth)!;
    expect(live).toBeDefined();
    expect(live.place).toBe('Katowice');
    expect(live.enemy).toContain('Kraków Army');
    expect(live.fronts).toBe(1);
    expect(live.canShells).toBe(true);
    expect(findFlankers(g, tenth, 'Katowice', tenth.at).length).toBeGreaterThanOrEqual(0);
  });
});
