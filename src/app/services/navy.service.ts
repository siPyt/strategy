import {
  Country,
  Fleet,
  Game,
  Hull,
  NavalAction,
  NavalMission,
  Province,
  Ship,
  allied,
  atWar,
  chance,
  clamp,
  dateCode,
  fleetsOf,
  friendly,
  hulls,
  km,
  report,
} from '../models/game.types';
import { canInvade, combatRate, recordAttack } from './campaign-rules';
import { available } from './economy.service';
import { momentum } from './diplomacy.service';
import { blockedPassage, seaRoute } from './sea.service';
import {
  aboard,
  airGroup,
  cancelRaid,
  flyRaid,
  hangars,
  intercept,
  planRaid,
  replaceAircraft,
} from './carrier.service';
import { fleetDelegated } from './theater-command.service';

export interface HullSpec {
  code: 'CV' | 'BB' | 'CA' | 'DD' | 'SS';
  label: string;
  steel: number;
  ic: number;
  days: number;
  portTier: number;
  fuel: number;
  air: number;
  gun: number;
  torpedo: number;
  asw: number;
  aa: number;
  role: string;
}

export const shipSpecs: Record<Hull, HullSpec> = {
  Carrier: {
    code: 'CV',
    label: 'Aircraft carrier',
    steel: 130,
    ic: 18,
    days: 75,
    portTier: 1,
    fuel: 3.2,
    air: 48,
    gun: 6,
    torpedo: 0,
    asw: 10,
    aa: 20,
    role: 'Long-range air strikes on fleets and ports before gun range.',
  },
  Battleship: {
    code: 'BB',
    label: 'Battleship',
    steel: 125,
    ic: 18,
    days: 70,
    portTier: 1,
    fuel: 3.0,
    air: 0,
    gun: 46,
    torpedo: 0,
    asw: 0,
    aa: 22,
    role: 'Decisive surface gunnery and heavy coastal shore bombardment.',
  },
  Cruiser: {
    code: 'CA',
    label: 'Cruiser squadron',
    steel: 65,
    ic: 12,
    days: 40,
    portTier: 1,
    fuel: 1.6,
    air: 0,
    gun: 22,
    torpedo: 8,
    asw: 8,
    aa: 18,
    role: 'Fast commerce raider, carrier AA screen and coastal gunfire.',
  },
  Destroyer: {
    code: 'DD',
    label: 'Destroyer flotilla',
    steel: 36,
    ic: 8,
    days: 22,
    portTier: 1,
    fuel: 0.9,
    air: 0,
    gun: 9,
    torpedo: 14,
    asw: 34,
    aa: 12,
    role: 'Hunts U-boats, escorts supply convoys and screens capital ships.',
  },
  Submarine: {
    code: 'SS',
    label: 'Submarine flotilla',
    steel: 34,
    ic: 8,
    days: 20,
    portTier: 1,
    fuel: 0.6,
    air: 0,
    gun: 2,
    torpedo: 32,
    asw: 0,
    aa: 0,
    role: 'Stealthy wolfpacks that starve enemy convoys and ambush unscreened ships.',
  },
};

type RosterEntry = [
  name: string,
  commander: string,
  base: string,
  ships: [name: string, hull: Hull][],
];

export const navalForces: Record<string, RosterEntry[]> = {
  US: [
    [
      'U.S. Pacific Fleet',
      'Adm. Chester Nimitz',
      'Pearl-Harbor',
      [
        ['USS Enterprise (CV-6)', 'Carrier'],
        ['USS Lexington (CV-2)', 'Carrier'],
        ['USS Saratoga (CV-3)', 'Carrier'],
        ['USS Arizona (BB-39)', 'Battleship'],
        ['USS Pennsylvania (BB-38)', 'Battleship'],
        ['USS California (BB-44)', 'Battleship'],
        ['USS Indianapolis (CA-35)', 'Cruiser'],
        ['Destroyer Flotilla 1', 'Destroyer'],
        ['Pacific Submarines', 'Submarine'],
      ],
    ],
    [
      'U.S. Atlantic Fleet',
      'Adm. Ernest King',
      'New-York',
      [
        ['USS Yorktown (CV-5)', 'Carrier'],
        ['USS Ranger (CV-4)', 'Carrier'],
        ['USS Texas (BB-35)', 'Battleship'],
        ['USS New York (BB-34)', 'Battleship'],
        ['USS Augusta (CA-31)', 'Cruiser'],
        ['Atlantic Escort Group', 'Destroyer'],
        ['Atlantic Destroyer Screen', 'Destroyer'],
      ],
    ],
    [
      'U.S. Asiatic Fleet',
      'Adm. Thomas Hart',
      'Manila',
      [
        ['USS Houston (CA-30)', 'Cruiser'],
        ['Destroyer Division 59', 'Destroyer'],
        ['Asiatic Submarines', 'Submarine'],
      ],
    ],
  ],
  JP: [
    [
      '1st Air Fleet · Kidō Butai',
      'VAdm. Chūichi Nagumo',
      'Hiroshima',
      [
        ['IJN Akagi', 'Carrier'],
        ['IJN Kaga', 'Carrier'],
        ['IJN Sōryū', 'Carrier'],
        ['IJN Hiryū', 'Carrier'],
        ['IJN Hiei', 'Battleship'],
        ['IJN Kirishima', 'Battleship'],
        ['IJN Tone', 'Cruiser'],
        ['1st Destroyer Squadron', 'Destroyer'],
      ],
    ],
    [
      'Combined Fleet',
      'Adm. Isoroku Yamamoto',
      'Tokyo',
      [
        ['IJN Nagato', 'Battleship'],
        ['IJN Mutsu', 'Battleship'],
        ['IJN Kongō', 'Battleship'],
        ['IJN Haruna', 'Battleship'],
        ['IJN Atago', 'Cruiser'],
        ['2nd Destroyer Squadron', 'Destroyer'],
        ['6th Submarine Fleet (I-Boats)', 'Submarine'],
      ],
    ],
    [
      'China Area Fleet',
      'VAdm. Koshirō Oikawa',
      'Shanghai',
      [
        ['IJN Myōkō', 'Cruiser'],
        ['IJN Mogami', 'Cruiser'],
        ['3rd Destroyer Squadron', 'Destroyer'],
      ],
    ],
    [
      'South Seas Force · 4th Fleet',
      'VAdm. Nobutake Kondō',
      'Truk',
      [
        ['IJN Ryūjō', 'Carrier'],
        ['IJN Takao', 'Cruiser'],
        ['4th Destroyer Squadron', 'Destroyer'],
        ['South Seas Submarines', 'Submarine'],
      ],
    ],
  ],
  GB: [
    [
      'Home Fleet',
      'Adm. John Tovey',
      'Inverness',
      [
        ['HMS Ark Royal', 'Carrier'],
        ['HMS Furious', 'Carrier'],
        ['HMS Hood', 'Battleship'],
        ['HMS Nelson', 'Battleship'],
        ['HMS Rodney', 'Battleship'],
        ['HMS Norfolk', 'Cruiser'],
        ['HMS Sheffield', 'Cruiser'],
        ['Home Fleet Destroyers', 'Destroyer'],
      ],
    ],
    [
      'Mediterranean Fleet',
      'Adm. Andrew Cunningham',
      'Alexandria',
      [
        ['HMS Eagle', 'Carrier'],
        ['HMS Warspite', 'Battleship'],
        ['HMS Malaya', 'Battleship'],
        ['HMS Ajax', 'Cruiser'],
        ['Med Destroyer Flotilla', 'Destroyer'],
        ['1st Submarine Flotilla', 'Submarine'],
      ],
    ],
    [
      'Force H',
      'VAdm. James Somerville',
      'Gibraltar',
      [
        ['HMS Renown', 'Battleship'],
        ['HMS Exeter', 'Cruiser'],
        ['Force H Destroyers', 'Destroyer'],
      ],
    ],
    [
      'Western Approaches Command',
      'Adm. Max Horton',
      'Liverpool',
      [
        ['HMS Belfast', 'Cruiser'],
        ['Western Escort Group', 'Destroyer'],
        ['North Atlantic Escort Group', 'Destroyer'],
      ],
    ],
    [
      'Eastern Fleet · China Station',
      'Adm. Tom Phillips',
      'Singapore',
      [
        ['HMS Hermes', 'Carrier'],
        ['HMS Repulse', 'Battleship'],
        ['HMS Cornwall', 'Cruiser'],
        ['Eastern Destroyers', 'Destroyer'],
      ],
    ],
  ],
  DE: [
    [
      'Kriegsmarine Surface Fleet',
      'Adm. Erich Raeder',
      'Wilhelmshaven',
      [
        ['KM Scharnhorst', 'Battleship'],
        ['KM Gneisenau', 'Battleship'],
        ['KM Admiral Hipper', 'Cruiser'],
        ['1. Zerstörerflottille', 'Destroyer'],
      ],
    ],
    [
      'Panzerschiff Raiders',
      'Kpt. Hans Langsdorff',
      'Hamburg',
      [
        ['KM Admiral Graf Spee', 'Cruiser'],
        ['KM Deutschland', 'Cruiser'],
        ['2. Zerstörerflottille', 'Destroyer'],
      ],
    ],
    [
      'U-Bootwaffe · BdU',
      'KAdm. Karl Dönitz',
      'Wilhelmshaven',
      [
        ['1. U-Flottille (U-47)', 'Submarine'],
        ['2. U-Flottille (Saltzwedel)', 'Submarine'],
        ['7. U-Flottille (Wolfpack)', 'Submarine'],
      ],
    ],
  ],
  IT: [
    [
      'Regia Marina Battle Fleet',
      'Adm. Inigo Campioni',
      'Taranto',
      [
        ['RN Conte di Cavour', 'Battleship'],
        ['RN Giulio Cesare', 'Battleship'],
        ['RN Zara', 'Cruiser'],
        ['RN Pola', 'Cruiser'],
        ['Squadriglia Cacciatorpediniere', 'Destroyer'],
        [' Sommergibili Mediterranei', 'Submarine'],
      ],
    ],
  ],
  FR: [
    [
      'Force de Raid',
      'Adm. Marcel Gensoul',
      'Brest-FR',
      [
        ['MN Dunkerque', 'Battleship'],
        ['MN Strasbourg', 'Battleship'],
        ['MN Béarn', 'Carrier'],
        ['Contre-Torpilleurs', 'Destroyer'],
      ],
    ],
    [
      'Flotte de la Méditerranée',
      'Adm. François Darlan',
      'Marseille',
      [
        ['MN Bretagne', 'Battleship'],
        ['MN Algérie', 'Cruiser'],
        ['Escadre de Toulon', 'Destroyer'],
        ['Sous-Marins', 'Submarine'],
      ],
    ],
  ],
  SU: [
    [
      'Red Banner Baltic Fleet',
      'VAdm. Vladimir Tributs',
      'Leningrad',
      [
        ['SN Oktyabrskaya Revolutsiya', 'Battleship'],
        ['SN Kirov', 'Cruiser'],
        ['Baltic Submarines', 'Submarine'],
      ],
    ],
    [
      'Black Sea Fleet',
      'VAdm. Filipp Oktyabrsky',
      'Sevastopol',
      [
        ['SN Parizhskaya Kommuna', 'Battleship'],
        ['SN Voroshilov', 'Cruiser'],
        ['Black Sea Destroyers', 'Destroyer'],
      ],
    ],
    [
      'Soviet Pacific Fleet',
      'VAdm. Ivan Yumashev',
      'Vladivostok',
      [
        ['Pacific Destroyer Division', 'Destroyer'],
        ['Vladivostok Submarines', 'Submarine'],
      ],
    ],
  ],
  CA: [
    [
      'Royal Canadian Navy Escorts',
      'RAdm. Percy Nelles',
      'Halifax',
      [
        ['Halifax Escort Force', 'Destroyer'],
        ['Newfoundland Corvette Group', 'Destroyer'],
      ],
    ],
  ],
  AU: [
    [
      'Royal Australian Navy Squadron',
      'RAdm. John Crace',
      'Sydney',
      [
        ['HMAS Canberra', 'Cruiser'],
        ['HMAS Sydney', 'Cruiser'],
        ['RAN Destroyer Flotilla', 'Destroyer'],
      ],
    ],
  ],
  NL: [
    [
      'East Indies Squadron',
      'RAdm. Karel Doorman',
      'Surabaya',
      [
        ['HNLMS De Ruyter', 'Cruiser'],
        ['HNLMS Java', 'Cruiser'],
        ['ABDA Destroyers', 'Destroyer'],
        ['O-Class Submarines', 'Submarine'],
      ],
    ],
  ],
};

const buildQueues: Record<string, Partial<Record<Hull, string[]>>> = {
  US: {
    Carrier: ['USS Hornet', 'USS Wasp', 'USS Essex', 'USS Intrepid', 'USS Lexington II'],
    Battleship: [
      'USS North Carolina',
      'USS Washington',
      'USS South Dakota',
      'USS Iowa',
      'USS Missouri',
    ],
    Cruiser: ['USS Baltimore', 'USS Helena', 'USS Cleveland', 'USS San Francisco'],
    Destroyer: ['Fletcher Squadron', 'Benson Escort Group', 'Gearing Squadron'],
    Submarine: ['Gato Wolfpack', 'Balao Submarine Group', 'Tench Flotilla'],
  },
  JP: {
    Carrier: ['IJN Shōkaku', 'IJN Zuikaku', 'IJN Taihō', 'IJN Junyō', 'IJN Shinano'],
    Battleship: ['IJN Yamato', 'IJN Musashi'],
    Cruiser: ['IJN Chikuma', 'IJN Chōkai', 'IJN Suzuya', 'IJN Yahagi'],
    Destroyer: ['Kagerō Squadron', 'Yūgumo Squadron', 'Shimakaze Flotilla'],
    Submarine: ['I-19 Submarine Pack', 'I-25 Long-Range Group', 'I-400 Squadron'],
  },
  DE: {
    Carrier: ['KM Graf Zeppelin', 'KM Jade'],
    Battleship: ['KM Bismarck', 'KM Tirpitz'],
    Cruiser: ['KM Prinz Eugen', 'KM Blücher', 'KM Lützow'],
    Destroyer: ['Narvik Zerstörerflottille', 'Type 1936A Flottille'],
    Submarine: ['Type VII-C Wolfpack', 'Type IX-C Atlantic Pack', 'Type XXI Elektroboot Pack'],
  },
  GB: {
    Carrier: ['HMS Illustrious', 'HMS Formidable', 'HMS Victorious', 'HMS Indomitable'],
    Battleship: ['HMS King George V', 'HMS Prince of Wales', 'HMS Duke of York', 'HMS Vanguard'],
    Cruiser: ['HMS Edinburgh', 'HMS Fiji', 'HMS Dido'],
    Destroyer: ['Tribal Flotilla', 'Western Flower Corvettes', 'Battle-Class Escorts'],
    Submarine: ['T-Class Flotilla', 'U-Class Mediterranean Pack'],
  },
  IT: {
    Battleship: ['RN Littorio', 'RN Vittorio Veneto', 'RN Roma'],
    Carrier: ['RN Aquila'],
  },
  FR: {
    Battleship: ['MN Richelieu', 'MN Jean Bart'],
  },
};

export function initialFleets(land: Record<string, { coast?: boolean }>): Fleet[] {
  const out: Fleet[] = [];
  for (const [nation, entries] of Object.entries(navalForces)) {
    entries.forEach(([name, commander, base, ships], idx) => {
      if (!land[base]) return;
      out.push({
        id: `${nation}-F${idx + 1}`,
        nation,
        name,
        commander,
        base,
        at: base,
        mission: 'Patrol',
        readyAt: 0,
        sunk: 0,
        ships: ships.map(([shipName, hull], sIdx) => ({
          id: `${nation}-F${idx + 1}-S${sIdx + 1}`,
          name: shipName.trim(),
          hull,
          strength: 100,
        })),
      });
    });
  }
  return out;
}

export const fleetPort = (p: Province | undefined, g: Game) =>
  !!p && p.sites.port > 0 && p.damage < 85;

export function countHull(f: Fleet, hull: Hull) {
  return f.ships.filter((s) => s.hull === hull).length;
}

export function fleetSummary(f: Fleet) {
  return hulls
    .map((h) => {
      const n = countHull(f, h);
      return n ? `${n} ${shipSpecs[h].code}` : '';
    })
    .filter(Boolean)
    .join(' · ');
}

export function fleetHealth(f: Fleet) {
  if (!f.ships.length) return 0;
  return Math.round(f.ships.reduce((s, x) => s + x.strength, 0) / f.ships.length);
}

export function fleetFuel(f: Fleet) {
  return Number(f.ships.reduce((s, x) => s + shipSpecs[x.hull].fuel, 0).toFixed(1));
}

export function isSubPack(f: Fleet) {
  return f.ships.length > 0 && f.ships.every((s) => s.hull === 'Submarine');
}

export function navalRadius(g: Game, f: Fleet, mission: NavalMission = f.mission) {
  if (mission === 'Rebase') return 9500;
  if (mission === 'Repair') return 0;
  const extended = f.ships.some((s) => s.hull === 'Carrier' || s.hull === 'Submarine') ? 1800 : 0;
  const oilers = dateCode(g) >= 194208 ? 1400 : 0;
  return 3800 + extended + oilers;
}

export function fleetScore(g: Game, f: Fleet) {
  const radar = dateCode(g) >= 194208 && ['US', 'GB'].includes(f.nation) ? 1.25 : 1;
  let air = 0,
    gun = 0,
    torpedo = 0,
    asw = 0,
    aa = 0;
  for (const s of f.ships) {
    const k = s.strength / 100;
    const spec = shipSpecs[s.hull];
    air += spec.air;
    gun += spec.gun * k;
    torpedo += spec.torpedo * k;
    asw += spec.asw * k * radar;
    aa += spec.aa * k * radar;
  }
  if (air) air *= airGroup(f).ready / hangars(f);
  return { air, gun, torpedo, asw, aa, total: air * 1.25 + gun + torpedo * 0.9 + asw * 0.5 };
}

export function visibleFleet(g: Game, f: Fleet) {
  if (!f.ships.length) return false;
  if (allied(g, g.player, f.nation)) return true;
  const p = g.land[f.at];
  if (!p) return false;
  if (p.owner === g.player || g.sightings[p.name] > g.hour) return true;
  return (
    g.armies.some((a) => a.nation === g.player && km(g.land[a.at], p) < 280) ||
    fleetsOf(g, g.player).some(
      (own) => km(g.land[own.at], p) < (countHull(own, 'Carrier') > 0 ? 700 : 400),
    )
  );
}

/** Issue a naval mission along open sea lanes, checking straits, fuel and hull capabilities. */
export function orderFleet(g: Game, f: Fleet, mission: NavalMission, destination = f.base): string {
  const c = g.countries[f.nation];
  if (!c || c.defeated || !f.ships.length) return 'Fleet unavailable.';
  if (f.raid && g.hour >= f.raid.launch)
    return g.hour < f.readyAt
      ? 'Carrier air groups rearming or in flight.'
      : 'Withdrawing from launch position.';
  const base = g.land[f.base];
  if (!base || !friendly(g, f.nation, base.owner) || !fleetPort(base, g))
    return 'Home naval base is closed or lost.';
  if (mission === 'Repair') {
    const back = f.at === f.base ? 0 : (seaRoute(g, f.nation, f.at, f.base)?.distance ?? 0);
    cancelRaid(f);
    f.mission = 'Repair';
    if (back > 50) {
      f.target = f.base;
      f.duration = Math.max(4, Math.ceil(back / 50));
      f.progress = 0;
    } else {
      f.at = f.base;
      f.target = undefined;
      f.progress = undefined;
      f.duration = undefined;
    }
    return '';
  }
  const dest = g.land[destination];
  if (!dest || !dest.coast) return 'Select a coastal harbor or sea approach.';
  if (mission === 'Rebase') {
    if (!friendly(g, f.nation, dest.owner) || !fleetPort(dest, g))
      return 'Rebase requires a friendly working port.';
    if (dest.name === f.base && f.at === f.base) return 'Already based at ' + dest.name + '.';
  }
  if (mission === 'Strike' && !countHull(f, 'Carrier'))
    return 'Carrier strike requires an operational aircraft carrier.';
  if (mission === 'Strike' && g.hour < f.readyAt)
    return `Carrier air groups rearming (${f.readyAt - g.hour}h left).`;
  if (mission === 'Strike' && !airGroup(f).bombers)
    return 'No operational strike aircraft. Repair and replenish at a friendly port.';
  if (mission === 'Strike' && ['Storm', 'Blizzard'].includes(dest.weather))
    return 'Severe storm prevents carrier flight operations.';
  if (mission === 'Bombard' && !countHull(f, 'Battleship') && !countHull(f, 'Cruiser'))
    return 'Shore bombardment requires battleships or cruisers.';
  if ((mission === 'Strike' || mission === 'Bombard') && !atWar(g, f.nation, dest.owner))
    return mission + ' requires an enemy coastal target.';
  if (
    mission === 'Intercept' &&
    !atWar(g, f.nation, dest.owner) &&
    !(g.fleets ?? []).some(
      (e) => e.ships.length > 0 && e.at === dest.name && atWar(g, f.nation, e.nation),
    )
  )
    return 'Select enemy waters or a spotted hostile fleet.';

  const fromBase =
    f.base === dest.name ? { distance: 0, straits: [] } : seaRoute(g, f.nation, f.base, dest.name);
  if (!fromBase) {
    const shut = blockedPassage(g, f.nation, f.base, dest.name);
    return shut.length
      ? 'Sea passage blocked at ' + shut.join(', ') + '.'
      : 'No open sea lane to ' + dest.name + '.';
  }
  const limit = navalRadius(g, f, mission);
  if (fromBase.distance > limit)
    return `Out of operational range (${Math.round(fromBase.distance)} / ${limit} km). Rebase closer first.`;

  const leg = f.at === dest.name ? { distance: 0 } : seaRoute(g, f.nation, f.at, dest.name);
  if (!leg) return 'No open sea passage from current station.';
  const needFuel =
    mission === 'Strike' ? 12 : mission === 'Bombard' ? 8 : Math.min(10, fleetFuel(f));
  if (c.stock.oil < needFuel) return `Requires ${Math.ceil(needFuel)} fuel.`;
  c.stock.oil -= mission === 'Strike' || mission === 'Bombard' ? needFuel : needFuel * 0.4;

  if (
    f.nation === g.player &&
    ['Strike', 'Bombard', 'Raiding', 'Intercept'].includes(mission) &&
    atWar(g, f.nation, dest.owner)
  )
    recordAttack(g, dest, 'Naval');

  cancelRaid(f);
  f.mission = mission;
  if (mission === 'Strike') {
    f.target = dest.name;
    f.progress = 0;
    planRaid(g, f, leg.distance);
  } else if (leg.distance < 40) {
    f.at = dest.name;
    f.target = undefined;
    f.progress = undefined;
    f.duration = undefined;
    onStationArrival(g, f);
  } else {
    const speed = mission === 'Intercept' ? 58 : 50;
    f.target = dest.name;
    f.duration = Math.max(3, Math.ceil(leg.distance / speed));
    f.progress = 0;
  }
  if (f.nation === g.player)
    report(g, `${f.name} ordered to ${mission.toLowerCase()} at ${dest.name}.`);
  return '';
}

function recordNavalAction(g: Game, action: NavalAction) {
  const list = (g.ops.navalActions ??= []);
  list.unshift(action);
  list.length = Math.min(24, list.length);
}

function applyDamage(
  g: Game,
  target: Fleet,
  rawDamage: number,
  preferCapital: boolean,
  sunkList: string[],
  victor: Fleet,
) {
  if (rawDamage <= 0 || !target.ships.length) return;
  const weight = (s: Ship) =>
    preferCapital
      ? s.hull === 'Carrier'
        ? 5
        : s.hull === 'Battleship'
          ? 4
          : s.hull === 'Cruiser'
            ? 2.2
            : 1.2
      : s.hull === 'Destroyer' || s.hull === 'Cruiser'
        ? 2.5
        : 1.5;
  let pool = rawDamage;
  // Distribute salvoes across two or three ships so battles damage screens and flagships realistically.
  const hits = Math.min(target.ships.length, Math.max(1, Math.ceil(rawDamage / 38)));
  const ordered = [...target.ships].sort((a, b) => weight(b) - weight(a));
  for (let i = 0; i < hits && pool > 0; i++) {
    const ship = ordered[i % ordered.length];
    const armor = ship.hull === 'Battleship' ? 0.72 : ship.hull === 'Carrier' ? 0.88 : 1;
    const share = (pool / (hits - i)) * armor * (0.85 + chance(g) * 0.3);
    pool -= pool / (hits - i);
    ship.strength = Math.round(ship.strength - share);
  }
  for (const dead of target.ships.filter((s) => s.strength <= 0)) {
    sunkList.push(`${dead.name} (${shipSpecs[dead.hull].code})`);
    victor.sunk++;
    if (victor.nation === g.player) g.ops.shipsSunk = (g.ops.shipsSunk ?? 0) + 1;
    const owner = g.countries[target.nation];
    if (dead.hull === 'Carrier' || dead.hull === 'Battleship') {
      owner.support = clamp(owner.support - 4);
      momentum(g, victor.nation, 4, target.at);
    }
  }
  target.ships = target.ships.filter((s) => s.strength > 0);
  if (target.aircraft !== undefined) target.aircraft = aboard(target);
}

/**
 * Resolve a naval engagement in three doctrinal phases:
 * 1. Carrier air strikes beyond gun range
 * 2. Battleship & cruiser gunnery duel
 * 3. Submarine & destroyer torpedo / ASW screen
 */
export function resolveNavalBattle(
  g: Game,
  attacker: Fleet,
  defender: Fleet,
  airOnly = false,
): NavalAction | undefined {
  if (!attacker.ships.length || !defender.ships.length) return;
  const place = defender.at;
  const p = g.land[place];
  const storm = p?.weather === 'Storm' || p?.weather === 'Blizzard';
  const a = fleetScore(g, attacker),
    d = fleetScore(g, defender);
  const sunk: string[] = [];
  const scale = combatRate(g) === 1 ? 1 : 0.75;

  const phases: string[] = [];
  const damage = (f: Fleet) => f.ships.reduce((sum, s) => sum + s.strength, 0);
  // Both decks launch before damage is applied. A fleet already recovering a
  // wave can scramble its remaining fighters, but cannot launch a second wave.
  if (!storm) {
    const aGroup = airGroup(attacker),
      dGroup = airGroup(defender);
    const prepare = (fleet: Fleet, enemy: Fleet, aa: number, strike: boolean) => {
      const group = fleet === attacker ? aGroup : dGroup;
      const screen = enemy === attacker ? aGroup : dGroup;
      const airborne = strike && fleet.raid?.bombers ? fleet.raid : undefined;
      if (!airborne && (fleet.raid || fleet.readyAt > g.hour || !group.bombers)) return 0;
      const { bombers, escorts } = airborne ?? group;
      const patrol = enemy.raid ? screen.ready : screen.patrol;
      const result = intercept(bombers, escorts, aa, patrol);
      if (airborne) {
        airborne.lost = result.lost;
        airborne.through = result.through;
      } else {
        fleet.aircraft = Math.max(0, aboard(fleet) - result.lost);
        fleet.readyAt = g.hour + 36;
      }
      if (result.patrolLoss) enemy.aircraft = Math.max(0, aboard(enemy) - result.patrolLoss);
      phases.push(
        fleet.name +
          ' launched ' +
          bombers +
          ' bombers and ' +
          escorts +
          ' escorts. ' +
          patrol +
          ' fighters intercepted. ' +
          result.through +
          ' bombers reached the target. ' +
          result.lost +
          ' attackers and ' +
          result.patrolLoss +
          ' interceptors lost.',
      );
      return result.through * 1.42 * scale * (strike ? 0.7 : 1);
    };
    const aStrike = prepare(attacker, defender, d.aa, airOnly);
    const dStrike = airOnly ? 0 : prepare(defender, attacker, a.aa, false);
    const own = damage(attacker),
      foe = damage(defender);
    applyDamage(g, defender, aStrike, true, sunk, attacker);
    applyDamage(g, attacker, dStrike, true, sunk, defender);
    if (aStrike || dStrike)
      phases.push(
        'Air strikes · ' +
          (own - damage(attacker)) +
          ' attacker and ' +
          (foe - damage(defender)) +
          ' defender hull points lost.',
      );
  } else phases.push('Flight operations grounded by weather.');

  if (!airOnly && attacker.ships.length && defender.ships.length) {
    const a2 = fleetScore(g, attacker),
      d2 = fleetScore(g, defender);
    let own = damage(attacker),
      foe = damage(defender);
    // Phase 2: Surface gunnery (pure submarine packs stay submerged).
    if (!isSubPack(attacker) && !isSubPack(defender)) {
      applyDamage(g, defender, a2.gun * 0.68 * scale, false, sunk, attacker);
      applyDamage(g, attacker, d2.gun * 0.68 * scale, false, sunk, defender);
    }
    phases.push(
      'Gunnery · ' +
        (own - damage(attacker)) +
        ' attacker and ' +
        (foe - damage(defender)) +
        ' defender hull points lost.',
    );
    own = damage(attacker);
    foe = damage(defender);
    // Phase 3: Torpedoes vs ASW destroyer screens.
    const a3 = fleetScore(g, attacker),
      d3 = fleetScore(g, defender);
    const aScreen = Math.min(0.75, countHull(attacker, 'Destroyer') * 0.28);
    const dScreen = Math.min(0.75, countHull(defender, 'Destroyer') * 0.28);
    const aTorp = a3.torpedo * (1 - dScreen) * 0.72 * scale;
    const dTorp = d3.torpedo * (1 - aScreen) * 0.72 * scale;
    applyDamage(g, defender, aTorp, true, sunk, attacker);
    applyDamage(g, attacker, dTorp, true, sunk, defender);
    // ASW counter-attack directly hunts enemy submarines.
    if (countHull(defender, 'Submarine') && a3.asw > 0) {
      for (const sub of defender.ships.filter((s) => s.hull === 'Submarine'))
        sub.strength = Math.round(
          sub.strength - (a3.asw * 0.55 * scale) / countHull(defender, 'Submarine'),
        );
      for (const dead of defender.ships.filter((s) => s.strength <= 0)) {
        sunk.push(`${dead.name} (SS)`);
        attacker.sunk++;
        if (attacker.nation === g.player) g.ops.shipsSunk = (g.ops.shipsSunk ?? 0) + 1;
      }
      defender.ships = defender.ships.filter((s) => s.strength > 0);
    }
    if (countHull(attacker, 'Submarine') && d3.asw > 0) {
      for (const sub of attacker.ships.filter((s) => s.hull === 'Submarine'))
        sub.strength = Math.round(
          sub.strength - (d3.asw * 0.55 * scale) / countHull(attacker, 'Submarine'),
        );
      for (const dead of attacker.ships.filter((s) => s.strength <= 0)) {
        sunk.push(`${dead.name} (SS)`);
        defender.sunk++;
        if (defender.nation === g.player) g.ops.shipsSunk = (g.ops.shipsSunk ?? 0) + 1;
      }
      attacker.ships = attacker.ships.filter((s) => s.strength > 0);
    }
    phases.push(
      'Torpedoes and ASW · ' +
        (own - damage(attacker)) +
        ' attacker and ' +
        (foe - damage(defender)) +
        ' defender hull points lost.',
    );
  }

  for (const f of [attacker, defender]) {
    if (f.ships.length && fleetHealth(f) < 45) orderFleet(g, f, 'Repair');
  }

  const title = airOnly
    ? `Carrier strike on ${place}`
    : isSubPack(attacker) || isSubPack(defender)
      ? `Convoy & ASW action off ${place}`
      : `Naval battle off ${place}`;
  const summary = sunk.length
    ? `Sunk: ${sunk.join(', ')}.`
    : airOnly
      ? 'Air attack against ' + defender.name + '. No ships sunk.'
      : `${attacker.name} and ${defender.name} exchanged damage off ${place}.`;
  const action: NavalAction = {
    hour: g.hour,
    at: place,
    title,
    attacker: `${attacker.name} (${attacker.nation})`,
    defender: `${defender.name} (${defender.nation})`,
    summary,
    phases,
    sunk,
  };
  recordNavalAction(g, action);
  if (attacker.nation === g.player || defender.nation === g.player || sunk.length > 0)
    report(
      g,
      `${title} · ${attacker.name} engaged ${defender.name}. ${summary}`,
      attacker.nation === g.player || defender.nation === g.player,
    );
  return action;
}

function executeCarrierStrike(g: Game, f: Fleet, p: Province) {
  const wave = f.raid!;
  const enemy = g.fleets
    .filter((e) => e.ships.length && !e.target && e.at === p.name && atWar(g, f.nation, e.nation))
    .sort((a, b) => fleetScore(g, b).total - fleetScore(g, a).total)[0];
  // One wave has a finite bomb load. Commit most of it to the largest task
  // force present and divert the remainder to harbor installations.
  const action = enemy ? resolveNavalBattle(g, f, enemy, true) : undefined;
  if (!enemy) {
    const patrol = Math.min(24, p.sites.airbase * 6);
    const result = intercept(wave.bombers, wave.escorts, p.sites.radar * 22, patrol);
    wave.lost = result.lost;
    wave.through = result.through;
  }
  const hit = Math.min(35, Math.round((wave.through ?? 0) * (enemy ? 0.18 : 0.6)));
  if (hit) {
    f.lastStrike = p.name;
    p.damage = clamp(p.damage + hit);
    p.raidUntil = Math.max(p.raidUntil, g.hour + 36);
    for (const unit of g.armies.filter((a) => a.at === p.name && atWar(g, f.nation, a.nation))) {
      unit.morale = clamp(unit.morale - hit * 0.35);
      unit.troops = Math.round(unit.troops * (1 - hit / 350));
    }
  }
  const message = hit ? 'Harbor damage +' + hit + ' · closed for 36h.' : 'No hits on the harbor.';
  if (action) action.phases!.push(message);
  else {
    recordNavalAction(g, {
      hour: g.hour,
      at: p.name,
      title: 'Carrier strike on ' + p.name,
      attacker: f.name,
      defender: p.name,
      sunk: [],
      summary: message,
      phases: [
        wave.bombers +
          ' bombers and ' +
          wave.escorts +
          ' escorts flew against shore defenses. ' +
          wave.lost +
          ' aircraft lost.',
      ],
    });
    if (f.nation === g.player || p.owner === g.player)
      report(g, 'Carrier strike on ' + p.name + ' · ' + message, true);
  }
}

function onStationArrival(g: Game, f: Fleet) {
  if (f.mission === 'Rebase') {
    f.base = f.at;
    f.mission = 'Patrol';
    return;
  }
  if (f.mission === 'Strike') {
    // Pre-council saves may already be sailing under a legacy strike order.
    f.target = f.at;
    planRaid(g, f, 0);
    return;
  }
  const enemies = (g.fleets ?? []).filter(
    (e) =>
      e.ships.length > 0 &&
      !e.target &&
      atWar(g, f.nation, e.nation) &&
      (e.at === f.at || (f.mission === 'Intercept' && km(g.land[e.at], g.land[f.at]) < 450)),
  );
  if (enemies.length) resolveNavalBattle(g, f, enemies[0], false);
}

function relocateLostBases(g: Game) {
  for (const f of g.fleets ?? []) {
    if (!f.ships.length) continue;
    const base = g.land[f.base];
    if (base && friendly(g, f.nation, base.owner) && base.sites.port > 0) continue;
    const fallback = Object.values(g.land)
      .filter((p) => friendly(g, f.nation, p.owner) && fleetPort(p, g))
      .sort((a, b) => km(g.land[f.at], a) - km(g.land[f.at], b))[0];
    if (fallback) {
      cancelRaid(f);
      f.base = fallback.name;
      f.at = fallback.name;
      f.target = undefined;
      f.progress = undefined;
      f.mission = 'Patrol';
      if (f.nation === g.player) report(g, `${f.name} relocated base to ${fallback.name}.`, true);
    }
  }
}

/** Hourly fleet movement and daily commerce warfare, repairs, shipyards and AI naval patrols. */
export function tickNavy(g: Game) {
  if (!g.fleets) return;
  for (const f of g.fleets) {
    if (!f.ships.length || g.countries[f.nation]?.defeated) continue;
    if (f.raid) {
      flyRaid(g, f, executeCarrierStrike);
      continue;
    }
    if (f.target && f.duration) {
      f.progress = (f.progress ?? 0) + 1 / f.duration;
      if (f.progress >= 0.999999) {
        f.at = f.target;
        f.target = undefined;
        f.progress = undefined;
        f.duration = undefined;
        onStationArrival(g, f);
      }
    }
  }
  if (g.hour % 24 !== 0) return;

  relocateLostBases(g);
  advanceShipyard(g);

  // Daily dockyard repair, shore bombardment pressure and convoy raiding vs ASW escorts.
  for (const f of g.fleets) {
    if (!f.ships.length || f.target) continue;
    const c = g.countries[f.nation];
    if (c.defeated) continue;
    const atPort = g.land[f.at];
    if (
      (f.mission === 'Repair' || (f.mission === 'Patrol' && f.at === f.base)) &&
      atPort &&
      friendly(g, f.nation, atPort.owner) &&
      fleetPort(atPort, g)
    ) {
      replaceAircraft(g, f, atPort);
      const rate = f.mission === 'Repair' ? 7 + atPort.sites.port * 3 : 2 + atPort.sites.port;
      let repaired = false;
      for (const s of f.ships) {
        if (s.strength < 100) {
          s.strength = clamp(s.strength + rate);
          repaired = true;
        }
      }
      if (repaired && c.stock.steel > 5) c.stock.steel = Math.max(0, c.stock.steel - 1);
      if (f.mission === 'Repair' && f.ships.every((s) => s.strength >= 98)) f.mission = 'Patrol';
    }

    if (f.mission === 'Bombard' && atPort && atWar(g, f.nation, atPort.owner) && c.stock.oil >= 2) {
      f.lastBombardment = atPort.name;
      c.stock.oil -= 2;
      const gun = fleetScore(g, f).gun;
      atPort.damage = clamp(atPort.damage + Math.min(10, Math.round(gun * 0.1)));
    }

    if (f.mission === 'Raiding' && atPort && c.stock.oil >= 1) {
      c.stock.oil -= 1;
      const escorts = g.fleets.filter(
        (e) =>
          e.ships.length > 0 &&
          !e.target &&
          e.mission === 'Patrol' &&
          atWar(g, f.nation, e.nation) &&
          km(g.land[e.at], atPort) < 1650,
      );
      if (escorts.length && chance(g) < 0.35) {
        resolveNavalBattle(g, escorts[0], f, false);
        continue;
      }
      // Commerce raiding drains hostile maritime stocks near the raided sea lane.
      const victims = Object.values(g.countries).filter(
        (v) =>
          !v.defeated &&
          atWar(g, f.nation, v.id) &&
          Object.values(g.land).some((q) => q.owner === v.id && q.coast && km(q, atPort) < 1800),
      );
      for (const victim of victims) {
        const power = fleetScore(g, f);
        const escortShield = escorts
          .filter((e) => allied(g, victim.id, e.nation))
          .reduce((sum, e) => sum + fleetScore(g, e).asw, 0);
        const net = Math.max(0, power.torpedo + power.gun * 0.4 - escortShield * 0.75);
        if (net <= 4) continue;
        const loss = Math.min(8, Number((net * 0.12).toFixed(1)));
        victim.stock.oil = Math.max(0, victim.stock.oil - loss);
        victim.stock.grain = Math.max(0, victim.stock.grain - loss);
      }
    }
  }

  if (g.hour % 6 === 0 || g.hour === 1) {
    for (const c of Object.values(g.countries)) planNavy(g, c);
  }
}

function withinSea(g: Game, nation: string, a: string, b: string, limit: number) {
  if (a === b) return true;
  if (km(g.land[a], g.land[b]) > limit) return false;
  const d = seaRoute(g, nation, a, b)?.distance;
  return d !== undefined && d <= limit * 1.35;
}

/** Convoy supply penalty (0..35) inflicted by uncountered enemy raiders along a sea route. */
export function convoyRaidPenalty(g: Game, nation: string, landing: Province, port: Province) {
  if (!g.fleets?.length) return 0;
  let subRaid = 0,
    surfRaid = 0,
    aswEscort = 0,
    surfEscort = 0;
  for (const f of g.fleets) {
    if (!f.ships.length || f.target) continue;
    const nearRoute =
      withinSea(g, f.nation, f.at, landing.name, 1150) ||
      withinSea(g, f.nation, f.at, port.name, 1150);
    if (!nearRoute) continue;
    if (f.mission === 'Raiding' && atWar(g, nation, f.nation)) {
      const s = fleetScore(g, f);
      subRaid += s.torpedo;
      surfRaid += s.gun * 0.45;
    } else if (f.mission === 'Patrol' && allied(g, nation, f.nation)) {
      const s = fleetScore(g, f);
      aswEscort += s.asw;
      surfEscort += s.gun * 0.4 + s.air * 0.5;
    }
  }
  const net = Math.max(0, subRaid - aswEscort * 1.05) + Math.max(0, surfRaid - surfEscort * 0.85);
  return Math.min(35, Math.max(0, Math.round(net * 0.42)));
}

/** Friendly shore bombardment / naval gunfire bonus on a coastal battlefield. */
export function shoreSupport(g: Game, nation: string, target: Province) {
  if (!target.coast || !g.fleets?.length) return { bombard: false, escort: false };
  let bombard = false,
    escort = false;
  for (const f of g.fleets) {
    if (!f.ships.length || f.target || !allied(g, nation, f.nation)) continue;
    if (f.mission === 'Bombard' && f.at === target.name && fleetScore(g, f).gun >= 15)
      bombard = true;
    if (
      (f.mission === 'Patrol' || f.mission === 'Bombard') &&
      withinSea(g, f.nation, f.at, target.name, 650)
    )
      escort = true;
  }
  return { bombard, escort };
}

/** Hostile naval interdiction of unescorted troop transports at sea. */
export function transportInterdicted(g: Game, nation: string, origin: Province, end: Province) {
  if (!g.fleets?.length) return false;
  const escorted = g.fleets.some(
    (f) =>
      f.ships.length > 0 &&
      !f.target &&
      (f.mission === 'Patrol' || f.mission === 'Bombard') &&
      allied(g, nation, f.nation) &&
      (withinSea(g, f.nation, f.at, origin.name, 750) ||
        withinSea(g, f.nation, f.at, end.name, 750)),
  );
  if (escorted) return false;
  return g.fleets.some(
    (f) =>
      f.ships.length > 0 &&
      !f.target &&
      (f.mission === 'Patrol' || f.mission === 'Raiding' || f.mission === 'Intercept') &&
      atWar(g, nation, f.nation) &&
      (withinSea(g, f.nation, f.at, origin.name, 850) ||
        withinSea(g, f.nation, f.at, end.name, 850)),
  );
}

/** Lay down a new warship or submarine flotilla at a controlled naval dockyard. */
export function buildShip(g: Game, portName: string, hull: Hull): string {
  const c = g.countries[g.player],
    p = g.land[portName],
    spec = shipSpecs[hull];
  if (!p || p.owner !== c.id || !fleetPort(p, g)) return 'Select a controlled working naval port.';
  if (p.sites.port < spec.portTier)
    return `${spec.label} requires a level ${spec.portTier === 2 ? 'II' : 'I'} naval port.`;
  if (c.stock.steel < spec.steel) return `Requires ${spec.steel} steel.`;
  if (available(g, c) < spec.ic) return `Requires ${spec.ic} free industrial capacity.`;
  c.stock.steel -= spec.steel;
  const existing = new Set([
    ...fleetsOf(g, c.id).flatMap((f) => f.ships.map((s) => s.name)),
    ...(g.shipyard ?? []).filter((s) => s.nation === c.id).map((s) => s.name),
  ]);
  const historical = buildQueues[c.id]?.[hull]?.find((n) => !existing.has(n));
  const serial = existing.size + 1;
  const name = historical ?? `${c.id} ${spec.label} ${serial}`;
  const days = Math.max(10, Math.ceil(spec.days * (1 - (p.sites.port - 1) * 0.18)));
  (g.shipyard ??= []).push({
    id: `${c.id}-SY-${g.hour}-${serial}`,
    nation: c.id,
    port: portName,
    name,
    hull,
    ic: spec.ic,
    days,
  });
  report(g, `${name} (${spec.code}) laid down at ${portName} · ${days} days.`);
  return '';
}

export function advanceShipyard(g: Game) {
  if (!g.shipyard?.length) return;
  g.shipyard = g.shipyard.filter((slip) => {
    const p = g.land[slip.port];
    if (!p || p.owner !== slip.nation) return false;
    if (p.damage >= 80) return true;
    if (--slip.days > 0) return true;
    let fleet = fleetsOf(g, slip.nation).find((f) => f.base === slip.port);
    if (!fleet) {
      const count = fleetsOf(g, slip.nation).length + 1;
      fleet = {
        id: `${slip.nation}-F${count + g.hour}`,
        nation: slip.nation,
        name: `${slip.port} Task Force`,
        commander: g.countries[slip.nation].leader,
        base: slip.port,
        at: slip.port,
        mission: 'Patrol',
        readyAt: 0,
        sunk: 0,
        ships: [],
      };
      g.fleets.push(fleet);
    }
    if (slip.hull === 'Carrier') fleet.aircraft = aboard(fleet) + 60;
    fleet.ships.push({
      id: slip.id,
      name: slip.name,
      hull: slip.hull,
      strength: 100,
    });
    if (slip.nation === g.player)
      report(g, `${slip.name} commissioned into ${fleet.name} at ${slip.port}.`, true);
    return false;
  });
}

/** Computer Admiralty: defends home waters on all difficulties; raids and strikes when authorized. */
export function planNavy(g: Game, c: Country) {
  const isPlayer = c.id === g.player;
  if (c.defeated || !c.wars.length) return;
  if (isPlayer && !g.ops.autoNavy && !g.ops.theaterAI && !g.fleets?.some((f) => f.auto)) return;
  const fleets = fleetsOf(g, c.id).filter((f) => !isPlayer || fleetDelegated(g, f));
  if (!fleets.length) return;
  const ports = Object.values(g.land).filter((p) => p.coast);
  for (const f of fleets) {
    if (f.target || f.mission === 'Repair') continue;
    if (fleetHealth(f) < 55) {
      orderFleet(g, f, 'Repair');
      continue;
    }
    // Hunt enemy raiders near our home ports first (permitted on every difficulty).
    const homeRaider = (g.fleets ?? []).find(
      (e) =>
        e.ships.length > 0 &&
        e.mission === 'Raiding' &&
        atWar(g, c.id, e.nation) &&
        km(g.land[e.at], g.land[f.base]) < 2200,
    );
    if (homeRaider && !isSubPack(f) && countHull(f, 'Destroyer') > 0) {
      if (!orderFleet(g, f, 'Patrol', homeRaider.at)) continue;
    }
    if (!isPlayer && g.difficulty === 'Easy') continue;

    // Submarine wolfpacks raid hostile convoy terminals when offensive action is authorized.
    if (isSubPack(f) && c.stock.oil > 25) {
      const target = ports
        .filter((p) => p.sites.port > 0 && canInvade(g, c, p.owner))
        .sort(
          (a, b) => b.sites.port - a.sites.port || km(g.land[f.base], a) - km(g.land[f.base], b),
        )
        .find((p) => {
          const r = seaRoute(g, c.id, f.base, p.name);
          return !!r && r.distance <= navalRadius(g, f, 'Raiding');
        });
      if (target && f.at !== target.name) {
        orderFleet(g, f, 'Raiding', target.name);
        continue;
      }
    }

    // Carrier task forces launch strikes on enemy naval bases within radius.
    if (countHull(f, 'Carrier') >= 2 && g.hour >= f.readyAt && c.stock.oil > 60) {
      const strikeTarget = ports
        .filter(
          (p) =>
            p.sites.port > 0 &&
            canInvade(g, c, p.owner) &&
            !['Storm', 'Blizzard'].includes(p.weather),
        )
        .sort((a, b) => km(g.land[f.base], a) - km(g.land[f.base], b))
        .find((p) => {
          const r = seaRoute(g, c.id, f.base, p.name);
          return !!r && r.distance <= navalRadius(g, f, 'Strike');
        });
      if (strikeTarget) {
        orderFleet(g, f, 'Strike', strikeTarget.name);
        continue;
      }
    }

    // Surface battle squadrons provide offshore gunfire & landing escort for coastal offensives.
    if (!isSubPack(f) && fleetScore(g, f).gun >= 15 && c.stock.oil > 35) {
      const limit = navalRadius(g, f, 'Bombard');
      const basePort = g.land[f.base];
      const targetNames = new Set(
        g.armies
          .filter((a) => a.nation === c.id && a.order?.path.length)
          .map((a) => a.order!.path.at(-1)!),
      );
      if (targetNames.size) {
        const coastalAttack = ports.find(
          (p) =>
            targetNames.has(p.name) &&
            atWar(g, c.id, p.owner) &&
            km(basePort, p) <= limit &&
            (seaRoute(g, c.id, f.base, p.name)?.distance ?? Infinity) <= limit,
        );
        if (coastalAttack && (f.at !== coastalAttack.name || f.mission !== 'Bombard')) {
          orderFleet(g, f, 'Bombard', coastalAttack.name);
        }
      }
    }
  }
}
