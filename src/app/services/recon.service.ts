import {
  Army,
  Game,
  Mission,
  Province,
  allied,
  atWar,
  chance,
  clamp,
  dateCode,
  fleetsOf,
  friendly,
  height,
  km,
  report,
  wolf,
} from '../models/game.types';
import { recordAttack } from './campaign-rules';
import { countHull } from './navy.service';

// Only a current air patrol identifies activity behind the line. Do not
// expose the rest of a convoy route or the opponent's industrial ledger.
export function observedLogistics(g: Game) {
  const reports: { site: string; detail: string }[] = [];
  for (const c of Object.values(g.countries)) {
    if (!atWar(g, g.player, c.id) || c.defeated) continue;
    const seen = (k: string) => g.sightings[k] > g.hour && g.land[k]?.owner === c.id;
    for (const q of c.trainingQueue ?? []) {
      if (!seen(q.site)) continue;
      const stage =
        q.days > q.duration * 0.66
          ? 'assembling'
          : q.days > q.duration * 0.33
            ? 'training'
            : 'final exercises';
      reports.push({
        site: q.site,
        detail: c.name + ' · ' + (q.armor ? 'Armored' : 'Infantry') + ' recruits · ' + stage,
      });
    }
    if (c.express)
      for (const k of c.express.path)
        if (seen(k)) {
          reports.push({
            site: k,
            detail:
              c.name +
              (k === c.express.path.at(-1)
                ? ' · Forward supply dump'
                : ' · Military transport route'),
          });
        }
    for (const a of g.armies)
      if (a.nation === c.id && a.field?.kind === 'repair' && seen(a.at))
        reports.push({ site: a.at, detail: c.name + ' · Field crews repairing the railway' });
  }
  return reports;
}

export function observation(g: Game, p: Province): string {
  if (g.sightings[p.name] > g.hour) return 'Air patrol';
  if (
    friendly(g, g.player, p.owner) ||
    p.links.some((key) => friendly(g, g.player, g.land[key].owner))
  )
    return 'Frontier';
  for (const a of g.armies) {
    if (a.nation !== g.player) continue;
    if (a.fighting && a.order?.path[0] === p.name) return 'Field contact';
    const from = g.land[a.at];
    if (a.at === p.name || from.links.includes(p.name)) return 'Field contact';
    const scout = ['Cavalry Screen', 'Mobile Vanguard', 'Physical Recon'].includes(a.trait);
    if (
      (scout || height[from.terrain] > height[p.terrain]) &&
      km(p, from) < (scout ? 225 : 175) &&
      p.weather !== 'Fog'
    )
      return scout ? 'Scouts' : 'High ground';
  }
  if (p.coast && p.weather !== 'Fog') {
    for (const f of fleetsOf(g, g.player)) {
      const station = g.land[f.at];
      if (!station) continue;
      if (f.at === p.name || km(p, station) < (countHull(f, 'Carrier') ? 650 : 350))
        return 'Naval patrol';
    }
  }
  return '';
}
export function visible(g: Game, target: Army) {
  return allied(g, g.player, target.nation) || !!observation(g, g.land[target.at]);
}

// A lost contact keeps the last field report. Never follow hidden movement or losses.
export function recordContacts(g: Game) {
  for (const [id, contact] of Object.entries(g.ops.contacts)) {
    if (
      g.hour - contact.hour > 168 ||
      allied(g, g.player, contact.nation) ||
      (observation(g, g.land[contact.at]) &&
        !g.armies.some((a) => a.id === id && a.at === contact.at))
    )
      delete g.ops.contacts[id];
  }
  for (const a of g.armies) {
    if (allied(g, g.player, a.nation)) continue;
    const source = observation(g, g.land[a.at]);
    if (source)
      g.ops.contacts[a.id] = {
        source,
        at: a.at,
        name: a.name,
        nation: a.nation,
        hour: g.hour,
        armor: a.armor,
        troops: a.troops,
      };
  }
}

export const missions: Mission[] = [
  'Recon',
  'Bombing',
  'Airlift',
  'Air cover',
  'V-1',
  'V-2',
  'Atomic',
];
export function unlocked(g: Game, m: Mission) {
  const d = dateCode(g),
    id = g.player;
  if (g.countries[id].defeated) return false;
  if (m === 'Atomic')
    return (['US', 'DE'].includes(id) && d >= 194507) || (id === 'SU' && d >= 194908);
  if (m === 'V-1' || m === 'V-2') return id === 'DE' && d >= (m === 'V-1' ? 194406 : 194409);
  return true;
}
export const isRocket = (m: Mission) => m === 'V-1' || m === 'V-2';
export function radius(g: Game, from: Province, m: Mission) {
  if (isRocket(m)) return from.sites.rocket ? (m === 'V-1' ? 250 : 320) : 0;
  const tier = from.sites.airbase;
  if (m === 'Air cover') return tier * 225;
  const heavy = ['GB', 'US'].includes(g.player) && dateCode(g) >= 194101;
  if (!tier || ((m === 'Atomic' || m === 'Bombing') && tier < 2)) return 0;
  return (
    tier *
    { Recon: 310, Bombing: heavy ? 460 : 245, Airlift: 250, Atomic: 490 }[
      m as 'Recon' | 'Bombing' | 'Airlift' | 'Atomic'
    ]
  );
}

export function sortie(g: Game, base: string, target: string, m: Mission) {
  const c = g.countries[g.player],
    from = g.land[base],
    p = g.land[target];
  if (!unlocked(g, m)) return 'Technology unavailable.';
  if (
    !from ||
    !p ||
    !friendly(g, g.player, from.owner) ||
    !radius(g, from, m) ||
    km(p, from) > radius(g, from, m)
  )
    return 'Select a compatible base and a target inside its radius.';
  if (from.raidUntil > g.hour) return 'This base is closed by air raids.';
  if (!['Recon', 'Airlift', 'Air cover'].includes(m) && !atWar(g, g.player, p.owner))
    return 'Strikes require a hostile target.';
  if (g.hour < c.airReady) return 'Mission crews are not ready.';
  if (m !== 'V-2' && [from, p].some((s) => ['Storm', 'Blizzard', 'Fog'].includes(s.weather)))
    return 'Adverse weather prevents launch.';
  if (c.stock.oil < 12 || (!isRocket(m) && c.wing < 10))
    return 'Requires 12 fuel and an operational wing.';
  if (m === 'Atomic' && c.stock.uranium < 40) return 'Requires 40 uranium.';
  if (isRocket(m) && c.stock.rare < 8) return 'Requires 8 rare metals.';
  const units = g.armies.filter((a) => a.at === target);
  if ((m === 'Airlift' || m === 'Air cover') && !units.some((a) => a.nation === c.id))
    return 'Select a province with your troops.';
  c.stock.oil -= 12;
  c.airReady = g.hour + (isRocket(m) ? 48 : 24);
  if (isRocket(m)) c.stock.rare -= 8;
  if (m === 'Atomic') c.stock.uranium -= 40;
  if (m === 'Bombing' || m === 'Atomic' || isRocket(m)) recordAttack(g, p, m);
  const jets = p.owner === 'DE' && dateCode(g) >= 194406;
  const intercept =
    p.sites.radar * 0.13 +
    (jets ? 0.3 : 0) +
    (p.owner === 'GB' && dateCode(g) >= 194005 ? 0.15 : 0);
  if (m !== 'V-2' && !friendly(g, c.id, p.owner) && chance(g) < intercept) {
    if (!isRocket(m)) c.wing = clamp(c.wing - 15);
    report(g, m + ' intercepted over ' + target + '.', true);
    return '';
  }
  if (m === 'Recon') {
    const zone = [target, ...p.links.filter((k) => km(p, g.land[k]) < 200)];
    const seen = zone.filter(
      (k) =>
        !(k === 'Rastenburg' && wolf(g)) &&
        g.land[k].weather === 'Clear' &&
        (k === target || g.land[k].terrain !== 'forest'),
    );
    seen.forEach((k) => (g.sightings[k] = g.hour + 72));
    if (seen.length) g.ops.sorties++;
    recordContacts(g);
    report(g, 'Recon over ' + target + ' · ' + seen.length + ' sectors observed for 72 hours.');
  } else if (m === 'Air cover') {
    for (const unit of units) if (unit.nation === c.id) unit.coverUntil = g.hour + 72;
    report(g, 'Fighter cover assigned to formations at ' + target + ' for 72 hours.');
  } else if (m === 'Airlift') {
    units
      .filter((a) => a.nation === c.id)
      .forEach((a) => {
        a.pocket = Math.max(0, a.pocket - 3);
        a.hunger = clamp(a.hunger - 35);
      });
    report(g, 'Relief supplies delivered to ' + target + '.');
  } else {
    const hit = m === 'Atomic' ? 85 : m === 'V-2' ? 35 : 20;
    p.damage = clamp(p.damage + hit);
    p.raidUntil = g.hour + hit * 2;
    for (const a of units) {
      a.morale = clamp(a.morale - hit / 2);
      a.troops = Math.round(a.troops * (1 - hit / 200));
    }
    const defender = g.countries[p.owner];
    defender.support = clamp(defender.support - hit / 5);
    report(g, m + ' strike disrupted operations in ' + target + '.', true);
  }
  return '';
}
