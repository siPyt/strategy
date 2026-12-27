import { Fleet, Game, Province, atWar, report } from '../models/game.types';

export const airPlans = ['Strike', 'Balanced', 'Screen'] as const;
const strikeShare = { Strike: 0.8, Balanced: 0.6, Screen: 0.35 };

export const hangars = (f: Fleet) => f.ships.filter((s) => s.hull === 'Carrier').length * 60;
export const aboard = (f: Fleet) => Math.min(hangars(f), f.aircraft ?? hangars(f));

/** Damaged decks restrict launches. Below 30% a carrier can only shelter aircraft. */
export function airGroup(f: Fleet) {
  const planes = aboard(f);
  const ready = Math.min(
    planes,
    f.ships.reduce(
      (n, s) => n + (s.hull === 'Carrier' && s.strength >= 30 ? Math.floor(0.6 * s.strength) : 0),
      0,
    ),
  );
  const wave = Math.floor(ready * strikeShare[f.airPlan ?? 'Balanced']);
  const escorts = Math.floor(wave / 4);
  return { planes, ready, bombers: wave - escorts, escorts, patrol: ready - wave };
}

export function planRaid(g: Game, f: Fleet, distance: number) {
  const sailing = Math.max(0, Math.ceil((distance - 450) / 50));
  const flight = Math.max(2, Math.ceil(Math.min(distance, 450) / 150));
  const launch = g.hour + Math.max(1, sailing);
  const impact = launch + flight;
  f.duration = impact - g.hour;
  f.raid = {
    launch,
    impact,
    recover: impact + flight,
    returnAt: impact + flight + sailing,
    station: distance ? Math.max(0, 1 - 450 / distance) : 0,
    bombers: 0,
    escorts: 0,
    lost: 0,
  };
}

export function cancelRaid(f: Fleet) {
  if (!f.raid) return;
  const r = f.raid;
  f.aircraft = Math.min(hangars(f), aboard(f) + r.bombers + r.escorts - r.lost);
  f.raid = undefined;
  f.progress = f.duration = undefined;
  f.target = undefined;
  f.mission = 'Patrol';
}

export function raidPhase(g: Game, f: Fleet) {
  const r = f.raid!;
  if (g.hour < r.launch) return 'Sailing to launch position';
  if (g.hour < r.impact) return 'Strike inbound';
  if (g.hour < r.recover) return 'Aircraft returning';
  return 'Withdrawing';
}

export function strikeGrounded(p: Province) {
  return p.weather === 'Storm' || p.weather === 'Blizzard';
}

/** The hulls wait offshore. The wave, combat patrol and returning survivors
 * are mutually exclusive pools, including through a mid-sortie save. */
export function flyRaid(g: Game, f: Fleet, strike: (g: Game, f: Fleet, p: Province) => void) {
  const r = f.raid!,
    p = g.land[f.target!];
  const notify = (message: string) => {
    if (f.nation === g.player) report(g, f.name + ' · ' + message);
  };
  if (g.hour < r.launch) {
    f.progress =
      r.station * (1 - (r.launch - g.hour) / Math.max(1, f.duration! - (r.impact - r.launch)));
    return;
  }
  if (g.hour === r.launch) {
    const group = airGroup(f);
    // The carriers launch offshore. Check weather over the target at impact.
    if (!group.bombers || !atWar(g, f.nation, p.owner)) {
      notify('Launch scrubbed at ' + p.name + '. No flight window or hostile target.');
      r.returnAt = g.hour + Math.max(1, f.duration! - (r.impact - r.launch));
      r.impact = r.recover = g.hour;
    } else {
      r.bombers = group.bombers;
      r.escorts = group.escorts;
      f.aircraft = group.planes - r.bombers - r.escorts;
      f.readyAt = r.impact + 36;
      notify(
        'Launched ' + r.bombers + ' bombers and ' + r.escorts + ' escorts toward ' + p.name + '.',
      );
    }
  }
  if (g.hour === r.impact && r.bombers) {
    if (atWar(g, f.nation, p.owner) && !strikeGrounded(p)) strike(g, f, p);
    else notify('Strike recalled over ' + p.name + ' due to weather or a change in control.');
  }
  if (g.hour === r.recover && r.bombers) {
    const survivors = r.bombers + r.escorts - r.lost;
    const recovered = Math.min(survivors, hangars(f) - aboard(f));
    f.aircraft = aboard(f) + recovered;
    notify(recovered + ' aircraft recovered. ' + (r.lost + survivors - recovered) + ' lost.');
    r.bombers = r.escorts = r.lost = 0;
  }
  f.progress = r.station * Math.min(1, (r.returnAt - g.hour) / Math.max(1, r.returnAt - r.recover));
  if (g.hour >= r.returnAt) cancelRaid(f);
}

/** Allocate anti-aircraft fire and interceptors against one wave, never once
 * per ship or per target. Screen fighters and airborne escorts take losses too. */
export function intercept(bombers: number, escorts: number, aa: number, patrol: number) {
  const fighters = Math.max(0, patrol - escorts * 0.85);
  const bomberLoss = Math.min(bombers, Math.round(aa * 0.075 + fighters * 0.34));
  const escortLoss = Math.min(escorts, Math.round(patrol * 0.16 + aa * 0.025));
  const patrolLoss = Math.min(patrol, Math.round(escorts * 0.38 + bombers * 0.045));
  const through = Math.max(
    0,
    Math.round(
      (bombers - bomberLoss) * (1 - Math.min(0.6, (fighters / Math.max(1, bombers)) * 0.4)),
    ),
  );
  return { through, lost: bomberLoss + escortLoss, patrolLoss };
}

export function replaceAircraft(g: Game, f: Fleet, port: Province) {
  if (!hangars(f)) return;
  const c = g.countries[f.nation];
  const n = Math.min(hangars(f) - aboard(f), port.sites.port * 3, Math.floor(c.stock.steel / 2));
  if (n <= 0) return;
  c.stock.steel -= 2 * n;
  f.aircraft = aboard(f) + n;
}
