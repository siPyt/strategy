import {
  Game,
  Kit,
  Installation,
  Province,
  Resource,
  Country,
  Army,
  dateCode,
  report,
  clamp,
} from '../models/game.types';
import { stocks, makeArmy } from './game-data.service';
import { openPort, dailyFuel } from './logistics.service';
import { equipment } from './operations.service';

export const resources: Record<Resource, string> = {
  oil: 'Fuel',
  steel: 'Steel',
  coal: 'Coal',
  grain: 'Grain',
  rare: 'Rare metals',
  uranium: 'Uranium',
};
/** Historic WWII high-yield strategic oilfields and refinery centers (2× daily crude output). */
export const majorOilfields = new Set([
  'Baku',
  'Ploiești',
  'Abadan',
  'Palembang',
  'Balikpapan',
  'Maracaibo',
  'Houston',
  'Mosul',
  'Grozny',
  'Maikop',
]);
export const buildings: Record<Installation, [string, number, number, string]> = {
  depot: ['Supply depot', 24, 5, 'Raise local throughput and improve rail supply.'],
  fort: ['Fortifications', 38, 10, 'Strengthen defense against incoming attacks.'],
  airbase: ['Airbase', 32, 7, 'Launch reconnaissance, relief and strike sorties.'],
  refinery: ['Synthetic refinery', 60, 18, 'Convert two coal to fuel each day.'],
  radar: ['Radar & flak', 30, 8, 'Intercept bombers and reconnaissance aircraft.'],
  port: ['Naval port', 50, 15, 'Speed up convoy embarkation and evacuation.'],
  rocket: ['Rocket site', 95, 22, 'Launch German V-weapons within range.'],
};
export const capacity = (g: Game, c: Country) =>
  Math.round(
    c.industry *
      (c.support < 35 ? 0.55 : 1) *
      (1 -
        (0.7 * Object.values(g.land).filter((p) => p.core === c.id && p.owner !== c.id).length) /
          Object.values(g.land).filter((p) => p.core === c.id).length),
  );
export const afterConstruction = (g: Game, c: Country) =>
  capacity(g, c) - Object.values(g.land).filter((p) => p.owner === c.id && p.works).length * 12;
export const shipyardLoad = (g: Game, c: Country) =>
  (g.shipyard ?? []).filter((s) => s.nation === c.id).reduce((sum, s) => sum + s.ic, 0);
export const available = (g: Game, c: Country) =>
  Math.max(
    0,
    afterConstruction(g, c) - shipyardLoad(g, c) - (c.id === g.player ? g.ops.lines.length * 8 : 0),
  );

export function commission(g: Game, kit: Kit) {
  const c = g.countries[g.player],
    spec = equipment[kit];
  if (available(g, c) < 8) return 'A free production line requires 8 IC.';
  if (c.stock.steel < spec.steel) return 'Insufficient steel for this batch.';
  c.stock.steel -= spec.steel;
  g.ops.lines.push({ kit, days: spec.days });
  report(g, spec.name + ' ordered · ' + spec.days + ' days.');
  return '';
}

export function cancelBatch(g: Game, index: number) {
  const line = g.ops.lines[index];
  if (!line) return;
  const spec = equipment[line.kit];
  const refund = Math.floor((spec.steel * line.days) / spec.days);
  g.countries[g.player].stock.steel += refund;
  g.ops.lines.splice(index, 1);
  report(g, spec.name + ' canceled · ' + refund + ' steel returned.');
}

function manufacture(g: Game) {
  // A loss of national capacity pauses the newest batches first.
  const slots = Math.floor(afterConstruction(g, g.countries[g.player]) / 8);
  g.ops.lines = g.ops.lines.filter((line, index) => {
    if (index >= slots || --line.days > 0) return true;
    const spec = equipment[line.kit];
    g.ops.stores[line.kit] += spec.amount;
    g.ops.production++;
    report(g, spec.name + ' delivered · ' + spec.amount + ' in this batch.');
    return false;
  });
}

export function quote(g: Game, p: Province, site: Installation) {
  const tier = p.sites[site] + 1;
  const [name, steel, days] = buildings[site];
  return {
    name,
    tier,
    steel: steel * tier,
    days: Math.ceil(days * tier * (dateCode(g) >= 194307 && site === 'airbase' ? 0.5 : 1)),
  };
}

export function build(g: Game, p: Province, site: Installation) {
  const c = g.countries[g.player],
    q = quote(g, p, site);
  if (p.owner !== g.player || p.works)
    return 'Select a controlled province with no ongoing construction.';
  if (q.tier > 3) return 'Already at maximum level.';
  if (q.tier === 3 && dateCode(g) < 194101) return 'Level III unlocks in January 1941.';
  if (site === 'port' && !p.coast) return 'A coastal site is required.';
  if (site === 'rocket' && (g.player !== 'DE' || dateCode(g) < 194406))
    return 'German rocket sites unlock in June 1944.';
  if (c.stock.steel < q.steel || c.reserve < 500 || available(g, c) < 12)
    return 'Insufficient steel, manpower or industrial capacity.';
  c.reserve -= 500;
  c.stock.steel -= q.steel;
  p.works = { site, remaining: q.days };
  report(g, q.name + ' construction started in ' + p.name + '.');
  return '';
}

export function reinforce(g: Game, a: Army) {
  const c = g.countries[a.nation];
  if (a.order || a.fighting || a.supply < 40 || a.assembling)
    return 'Halt in supply and outside combat to reinforce.';
  if (c.stock.steel < 20 || available(g, c) < 10)
    return 'Requires 20 steel and 10 free industrial capacity.';
  if (a.equipment >= 100 && a.troops >= a.strength) return 'Already at full strength.';
  const troops = Math.min(a.strength - a.troops, 30000, c.reserve);
  if (troops <= 0 && a.equipment >= 100) return 'No manpower in reserve.';
  c.reserve -= troops;
  a.troops += troops;
  c.stock.steel -= 20;
  a.equipment = clamp(a.equipment + 12);
  a.assembling = 7;
  report(g, a.name + ' is refitting for 7 days.');
  return '';
}

export const corpsCost = { reserves: 50000, steel: 90, industry: 15 } as const;

// The manual and the order both check the same stockpiles and uncommitted IC.
export function recruitment(g: Game) {
  const c = g.countries[g.player];
  const capitalHeld = g.land[c.capital].owner === c.id;
  const resources = [
    { name: 'Reserves', held: c.reserve, need: corpsCost.reserves },
    { name: 'Steel', held: Math.floor(c.stock.steel), need: corpsCost.steel },
    { name: 'Free IC', held: available(g, c), need: corpsCost.industry },
  ];
  const ready = capitalHeld && resources.every((r) => r.held >= r.need);
  return {
    capital: c.capital,
    capitalHeld,
    resources,
    ready,
    training: Math.round(180 + 1.8 * (100 - c.cadre)),
  };
}

export function recruit(g: Game) {
  const c = g.countries[g.player];
  const check = recruitment(g);
  if (!check.ready) return 'Requires the capital, 50k reserves, 90 steel and 15 free IC.';
  c.reserve -= corpsCost.reserves;
  c.stock.steel -= corpsCost.steel;
  const n = ++c.recruits;
  const commander = 'Reserve staff ' + n;
  const a = makeArmy(
    c.id,
    ['Reserve Corps ' + n, commander, c.capital, corpsCost.reserves / 1000, 'Green Conscripts'],
    100 + n,
  );
  a.training = check.training;
  a.equipment = 55;
  a.morale = 60;
  g.armies.push(a);
  report(g, 'Reserve Corps ' + n + ' formed in ' + c.capital + '.');
  return '';
}

// Slow replacement drafts keep rested formations viable across several winters.
// Never spend the last 20 steel or reinforce a marching or isolated force.
export function fieldReplacements(g: Game) {
  let total = 0;
  let steel = 0;
  for (const a of g.armies) {
    if (a.order || a.fighting || a.assembling || a.supply < 60 || a.hunger > 0) continue;
    const c = g.countries[a.nation];
    const men = Math.min(
      a.strength - a.troops,
      Math.floor(a.strength * 0.02),
      5000,
      c.reserve,
      Math.floor(c.stock.steel - 20) * 1000,
    );
    if (men <= 0) continue;
    const cost = Math.ceil(men / 1000);
    a.troops += men;
    c.reserve -= men;
    c.stock.steel -= cost;
    if (a.nation === g.player) {
      total += men;
      steel += cost;
    }
  }
  if (total)
    report(
      g,
      total.toLocaleString('en-US') +
        ' reservists joined resting formations · ' +
        steel +
        ' steel used.',
    );
}

export function economy(g: Game, apply = true) {
  if (apply && g.ops.lines.length) manufacture(g);
  const countries = Object.values(g.countries);
  for (const c of countries) c.daily = stocks();
  for (const p of Object.values(g.land)) {
    const c = g.countries[p.owner],
      delta = c.daily;
    const baseYield =
      p.resource === 'uranium'
        ? 0.2
        : p.resource === 'rare'
          ? 1
          : p.resource === 'oil' && majorOilfields.has(p.name)
            ? 8
            : 4;
    delta[p.resource] += baseYield * (1 - p.damage / 100);
    const convert = Math.min(Math.max(0, c.stock.coal + delta.coal) / 2, p.sites.refinery);
    delta.coal -= convert * 2;
    delta.oil += convert * (dateCode(g) >= 194101 ? 4 : 2);
    if (!apply) continue;
    p.damage = clamp(p.damage - (p.sites.depot ? 5 : 2));
    if (p.works && --p.works.remaining <= 0) {
      const site = p.works.site;
      p.sites[site]++;
      c.reserve += 500;
      p.works = undefined;
      if (c.id === g.player) report(g, buildings[site][0] + ' completed in ' + p.name + '.');
    }
  }
  for (const a of g.armies) {
    const delta = g.countries[a.nation].daily;
    delta.grain -= a.troops / 80000;
    if (a.fighting) delta.steel -= (1.5 * a.troops) / 100000;
  }
  for (const c of countries) {
    if (c.defeated) continue;
    // Local provisioning can feed a small peacetime garrison even in a
    // single-sector country with no grain export industry.
    if (!c.wars.length && g.land[c.capital].owner === c.id)
      c.daily.grain += Math.min(0.5, Math.max(0, -c.daily.grain));
    if (
      (c.id === 'GB' || c.id === 'US') &&
      Object.values(g.land).some((p) => p.owner === c.id && openPort(p, g))
    ) {
      c.daily.oil += 5;
      c.daily.grain += 4;
      c.daily.uranium += 0.15;
    }
    for (const id of c.trade) {
      const other = g.countries[id];
      if (other.defeated || c.embargo.includes(id)) continue;
      const resource = (Object.keys(other.daily) as Resource[]).sort(
        (a, b) => other.daily[b] - other.daily[a],
      )[0];
      const amount = Math.min(3, Math.max(0, other.daily[resource] / 3));
      c.daily[resource] += amount;
      other.daily[resource] -= amount;
    }
  }
  for (const c of countries) {
    const smelt = Math.min(Math.max(0, c.stock.coal + c.daily.coal), available(g, c) / 50);
    c.daily.steel += smelt * 0.65;
    c.daily.coal -= smelt;
    if (apply) {
      for (const k of Object.keys(c.stock) as Resource[])
        c.stock[k] = Math.max(0, c.stock[k] + c.daily[k]);
      c.wing = clamp(c.wing + (c.stock.rare >= 1 ? 1 : 0.1));
    }
  }
  // Vehicles already draw fuel every hour. Include demand in the daily outlook only.
  for (const a of g.armies)
    if (a.order?.mode === 'Motorized' && !a.order.schedule?.waiting)
      g.countries[a.nation].daily.oil -= dailyFuel(a);
}
