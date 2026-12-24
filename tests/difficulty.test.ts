import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { armyOf, Atlas, Game, atWar } from '../src/app/models/game.types';
import { campaign, tick } from '../src/app/services/game-engine.service';
import { authorized, canInvade, setRules } from '../src/app/services/campaign-rules';
import { assign } from '../src/app/services/logistics.service';
import { plan, posture } from '../src/app/services/planning.service';
import { negotiate, peace } from '../src/app/services/diplomacy.service';
import { sortie } from '../src/app/services/recon.service';
import { saveCampaign, loadCampaign } from '../src/app/services/campaign-storage';

const atlas: Atlas = JSON.parse(readFileSync('src/assets/theater.json', 'utf8'));
const offensives = (g: Game) =>
  g.armies.filter(
    (a) =>
      a.nation !== g.player && a.order && atWar(g, a.nation, g.land[a.order.path.at(-1)!].owner),
  );
function cross(g: Game, place = 'Poznań') {
  const a = g.armies[0];
  expect(assign(g, a, place, 'March')).toBe('');
  for (let legs = a.order!.path.length; legs && a.order && !a.fighting; legs--) {
    a.order.progress = 1;
    tick(g);
  }
}

describe('Computer rules of engagement', () => {
  it('waits for explicit orders and does not attack a quiet player on Easy or Medium', () => {
    for (const difficulty of ['Easy', 'Medium'] as const) {
      for (const id of ['DE', 'PL']) {
        const g = campaign(atlas, id, { difficulty });
        expect(g.armies.some((a) => a.order)).toBe(false);
        for (let i = 0; i < 30; i++) {
          tick(g, 24);
          expect(offensives(g)).toHaveLength(0);
        }
        expect(g.ops.battles).toHaveLength(0);
      }
    }
  });
  it('on Easy fights back locally but never orders an attack, even to retake lost ground', () => {
    const g = campaign(atlas, 'DE', { difficulty: 'Easy' });
    cross(g);
    expect(g.ops.losses).toBeGreaterThan(0);
    g.land.Kraków.owner = 'DE';
    expect(authorized(g, g.countries.PL, g.land.Kraków)).toBe(false);
    tick(g, 24);
    expect(offensives(g)).toHaveLength(0);
    expect(posture(g, g.countries.PL)).toBe('Territorial defense');
  });
  it('on Medium authorizes only the nation actually hit and only against the player', () => {
    const g = campaign(atlas);
    expect(g.difficulty).toBe('Medium');
    expect(assign(g, g.armies[0], 'Poznań', 'March')).toBe('');
    tick(g);
    g.armies[0].order = undefined;
    expect(canInvade(g, g.countries.PL, 'DE')).toBe(false);
    cross(g);
    expect(g.countries.PL.firstStrike).toEqual({ method: 'Land', place: 'Poznań', hour: 2 });
    expect(posture(g, g.countries.PL)).toContain('Counterattack');
    expect(canInvade(g, g.countries.PL, 'DE')).toBe(true);
    expect(canInvade(g, g.countries.FR, 'DE')).toBe(false);
    expect(canInvade(g, g.countries.GB, 'DE')).toBe(false);
    plan(g, g.countries.PL);
    expect(offensives(g).map((a) => a.nation)).toContain('PL');
    peace(g, g.countries.DE, g.countries.PL);
    expect(g.countries.PL.firstStrike).toBeUndefined();
    expect(offensives(g)).toHaveLength(0);
    expect(negotiate(g, 'PL', 'Declare war')).toBe('');
    expect(canInvade(g, g.countries.PL, 'DE')).toBe(false);
  });
  it('counts an uncontested occupation and a landing without waiting for a battle', () => {
    const g = campaign(atlas);
    cross(g, 'Częstochowa');
    expect(g.land.Częstochowa.owner).toBe('DE');
    expect(g.countries.PL.firstStrike?.place).toBe('Częstochowa');
    const h = campaign(atlas, 'GB');
    const ships = armyOf(h, 'GB')[0];
    expect(assign(h, ships, 'Königsberg', 'Transport')).toBe('');
    ships.order!.progress = 1;
    tick(h);
    expect(h.countries.DE.firstStrike?.method).toBe('Landing');
  });
  it('ignores declarations, reconnaissance and failed launches, but responds to a strike', () => {
    const g = campaign(atlas);
    expect(negotiate(g, 'CH', 'Declare war')).toBe('');
    expect(canInvade(g, g.countries.CH, 'DE')).toBe(false);
    expect(sortie(g, 'Berlin', 'Poznań', 'Recon')).toBe('');
    expect(sortie(g, 'Berlin', 'Poznań', 'Bombing')).toBeTruthy();
    expect(g.countries.PL.firstStrike).toBeUndefined();
    g.hour = 24;
    expect(sortie(g, 'Berlin', 'Poznań', 'Bombing')).toBe('');
    expect(g.countries.PL.firstStrike?.method).toBe('Bombing');
    expect(canInvade(g, g.countries.PL, 'DE')).toBe(true);
  });
  it('on Hard can strike first, respects neutral borders and stands down when difficulty drops', () => {
    const g = campaign(atlas, 'DE', { difficulty: 'Hard' });
    tick(g, 24);
    expect(offensives(g).length).toBeGreaterThan(0);
    expect(authorized(g, g.countries.PL, g.land.Bern)).toBe(false);
    setRules(g, { difficulty: 'Medium', pace: g.pace });
    expect(offensives(g)).toHaveLength(0);
    const h = campaign(atlas, 'PL', { difficulty: 'Hard' });
    expect(offensives(h)).toHaveLength(5);
    setRules(h, { difficulty: 'Easy', pace: h.pace });
    expect(offensives(h)).toHaveLength(0);
  });
  it('remembers attacks after a save and cancels a forbidden landing even on a legacy load', () => {
    let raw = '';
    vi.stubGlobal('localStorage', {
      setItem: (_key: string, data: string) => (raw = data),
      getItem: () => raw,
    });
    try {
      const g = campaign(atlas, 'DE', { difficulty: 'Easy' });
      cross(g);
      expect(saveCampaign(g)).toBe(true);
      const restored = loadCampaign(atlas)!;
      expect(restored.difficulty).toBe('Easy');
      expect(restored.pace).toBe('Long');
      setRules(restored, { difficulty: 'Medium', pace: 'Long' });
      expect(canInvade(restored, restored.countries.PL, 'DE')).toBe(true);
      const ships = armyOf(restored, 'GB')[0];
      expect(assign(restored, ships, 'Königsberg', 'Transport')).toBe('');
      saveCampaign(restored);
      const legacy = JSON.parse(raw);
      delete legacy.difficulty;
      delete legacy.pace;
      raw = JSON.stringify(legacy);
      const migrated = loadCampaign(atlas)!;
      expect(migrated.difficulty).toBe('Medium');
      expect(migrated.pace).toBe('Standard');
      expect(armyOf(migrated, 'GB')[0].order).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
