import {
  Army,
  Game,
  Kit,
  allied,
  atWar,
  clamp,
  fleetsOf,
  report,
  armyOf,
} from '../models/game.types';

import { openPort, trace } from './logistics.service';

export const equipment: Record<
  Kit,
  { name: string; icon: string; steel: number; days: number; amount: number; effect: string }
> = {
  shells: {
    name: 'Artillery shells',
    icon: 'Target',
    steel: 32,
    days: 4,
    amount: 3,
    effect: '+25% firepower for 3 days',
  },
  trucks: {
    name: 'Motor pool',
    icon: 'Truck',
    steel: 48,
    days: 6,
    amount: 2,
    effect: '+20 supply and +20% land speed for 7 days',
  },
  bridges: {
    name: 'Pontoon train',
    icon: 'Route',
    steel: 25,
    days: 4,
    amount: 1,
    effect: 'Cancel river penalties for 10 days',
  },
  parts: {
    name: 'Field workshop',
    icon: 'Wrench',
    steel: 42,
    days: 5,
    amount: 2,
    effect: 'Repair 15% equipment immediately',
  },
};
export const kits = Object.keys(equipment) as Kit[];

export function useStores(g: Game, a: Army, k: Kit) {
  const c = g.countries[g.player];
  if (a.nation !== g.player || !g.armies.includes(a)) return 'Select one of your formations.';
  if (!g.ops.stores[k]) return 'No units in stock. Start a batch in Production.';
  if (!a.supply) return 'No overland or sea route. Restore supply before dispatch.';
  if (k === 'trucks' && c.stock.oil < 18) return 'Motor pool needs 18 fuel.';
  if (k === 'parts') {
    if (a.equipment >= 100) return 'Equipment already at full strength.';
    a.equipment = clamp(a.equipment + 15);
  } else {
    const key = ({ shells: 'supportUntil', bridges: 'bridgeUntil', trucks: 'truckUntil' } as const)[
      k
    ];
    if (a[key] > g.hour) return 'Already deployed to this force.';
    a[key] = g.hour + 24 * { shells: 3, bridges: 10, trucks: 7 }[k];
    if (k === 'trucks') c.stock.oil -= 18;
  }
  g.ops.stores[k]--;
  report(g, equipment[k].name + ' dispatched to ' + a.name + '.');
  return '';
}

export const directives: Record<string, [string, string, string]> = {
  DE: [
    'The Polish corridor',
    'Secure a land route to East Prussia. Keep the forward armies supplied before advancing on Warsaw.',
    'Gdynia',
  ],
  PL: [
    'Hold the Vistula',
    'Slow the armored columns in the west. Preserve a reserve behind the Vistula to protect Warsaw.',
    'Warsaw',
  ],
  GB: [
    'Across the Channel',
    'Protect the expeditionary force. A working harbor in Flanders is its lifeline to Britain.',
    'Dover',
  ],
  FR: [
    'The eastern rampart',
    'Keep the fortified line intact and build a reserve for the roads through Belgium.',
    'Metz',
  ],
  IT: [
    'The Alpine approaches',
    'Build a defensive screen across the Alps and prepare your fleet for a widening war.',
    'Turin',
  ],
  SU: [
    'Defense in depth',
    'Establish a western supply base and a second defensive belt around the approaches to Moscow.',
    'Minsk',
  ],
  US: [
    'Two-ocean war',
    'Hold Pearl Harbor as the Pacific anchor and prepare an Atlantic port. Secure staging rights before committing troops overseas.',
    'Pearl-Harbor',
  ],
  ES: [
    'The Pyrenees',
    'Secure the northern passes and turn your tungsten reserves into diplomatic leverage.',
    'Bilbao',
  ],
  PT: [
    'Atlantic watch',
    'Develop the Atlantic ports and use exports to keep your army equipped.',
    'Porto',
  ],
  IE: [
    'Western approaches',
    'Prepare the west coast and secure food imports before committing to a coalition.',
    'Galway',
  ],
  SE: [
    'The ore route',
    'Guard the ore railhead. A northern supply base will shorten the winter march.',
    'Kiruna',
  ],
  NO: [
    'The northern harbors',
    'Build a coastal bastion at the ice-free northern harbor.',
    'Narvik',
  ],
  FI: [
    'The Karelian screen',
    'Use forests and winter cover to protect the approaches to Helsinki.',
    'Viipuri',
  ],
  DK: [
    'Baltic gates',
    'Secure the continental approach and prepare the coastal garrisons.',
    'Aarhus',
  ],
  NL: [
    'Waterline defense',
    'Protect the harbor and its vital fuel supply against a sudden crossing.',
    'Rotterdam',
  ],
  BE: [
    'The Meuse line',
    'Keep the eastern road closed and establish a fallback position at Brussels.',
    'Liège',
  ],
  LU: [
    'The steel district',
    'Strengthen the capital and secure an external source of food and fuel.',
    'Luxembourg',
  ],
  CH: [
    'National redoubt',
    'Reinforce the passes and stockpile rations for the alpine garrison.',
    'Zürich',
  ],
  SK: [
    'The mountain frontier',
    'Fortify the passes and keep the railway to the capital open.',
    'Žilina',
  ],
  HU: ['Danube crossings', 'Cover the western approaches and the bauxite supply.', 'Győr'],
  RO: [
    'The oil guard',
    'Protect the oilfields and secure the approaches through the Carpathians.',
    'Ploiești',
  ],
  BG: ['Black Sea approaches', 'Prepare the port for sustained operations on the coast.', 'Varna'],
  YU: [
    'The Adriatic route',
    'Strengthen the Dalmatian coast and keep its inland routes open.',
    'Split',
  ],
  GR: [
    'The northern shield',
    'Protect the northern approaches and preserve a route to the sea.',
    'Salonika',
  ],
  TR: [
    'Guard the straits',
    'Prepare defenses on the Bosphorus and maintain an overland supply corridor.',
    'Istanbul',
  ],
  EE: [
    'Baltic outposts',
    'Hold the southern approach and establish fortified fallback positions.',
    'Tartu',
  ],
  LV: [
    'The Daugava line',
    'Cover the river crossings and develop a protected supply route.',
    'Daugavpils',
  ],
  LT: [
    'The Baltic outlet',
    'Secure the coast and establish a supply hub near the frontier.',
    'Palanga',
  ],
  JP: [
    'The southern resource area',
    'Finish the China Incident before the oil runs out. Palembang and Balikpapan hold the fuel your fleet needs.',
    'Shanghai',
  ],
  CN: [
    'Trade space for time',
    'Hold Changsha and keep the Burma Road open through Kunming while the interior rearms.',
    'Changsha',
  ],
  MC: [
    'The Amur frontier',
    'Fortify the northern border while the Kwantung Army watches the Soviet Far East.',
    'Hailar',
  ],
  MN: [
    'Khalkhin Gol',
    'Hold the eastern steppe with Soviet support and keep the road to Ulan-Bator open.',
    'Khalkhin-Gol',
  ],
  TB: ['The roof of the world', 'Keep the passes closed and the capital provisioned.', 'Lhasa'],
  TH: [
    'Between empires',
    'Guard the southern isthmus where any invasion of Malaya must land.',
    'Songkhla',
  ],
  CA: [
    'The North Atlantic bridge',
    'Turn Halifax into the convoy port for Britain and train the expeditionary divisions.',
    'Halifax',
  ],
  AU: [
    'Defend the north',
    'Fortify Darwin and Port Moresby. They are the outer gates to the continent.',
    'Port-Moresby',
  ],
  NZ: [
    'Pacific outpost',
    'Keep the harbors open and prepare a division for service overseas.',
    'Auckland',
  ],
  ZA: [
    'The Cape route',
    'Protect the Cape harbors that carry the empire around Africa when the canals close.',
    'Cape-Town',
  ],
  MX: ['The oil coast', 'Protect the Gulf oilfields and the northern frontier.', 'Tampico'],
  CT: ['The isthmus', 'Guard the coasts on either side of the canal approaches.', 'Managua'],
  CU: ['The Florida Straits', 'Fortify the harbor that watches the Gulf shipping lanes.', 'Havana'],
  VE: ['Black gold', 'Protect the Maracaibo oilfields and their tanker harbor.', 'Maracaibo'],
  CO: ['The northern coast', 'Prepare the Caribbean harbor near the Panama Canal.', 'Cartagena'],
  PE: ['The Andean shield', 'Guard the highland mines and the Pacific coast.', 'Lima'],
  BR: [
    'The Atlantic narrows',
    'Fortify the northeastern bulge, the shortest crossing between the Americas and Africa.',
    'Recife',
  ],
  AR: ['The River Plate', 'Defend the estuary and the grain harbors.', 'Buenos-Aires'],
  CL: ['The long coast', 'Protect the copper and nitrate harbors of the north.', 'Antofagasta'],
  LR: ['Rubber coast', 'Keep the rubber plantations and harbor secure.', 'Monrovia'],
  IQ: [
    'The oil road',
    'Guard the northern oilfields and the pipeline to the Mediterranean.',
    'Mosul',
  ],
  IR: [
    'The Persian corridor',
    'Defend Abadan, the largest refinery in the world, and the railway north.',
    'Abadan',
  ],
  SA: ['The Gulf fields', 'Develop the new oilfield at Dhahran and guard the coast.', 'Dhahran'],
  AF: ['The Khyber', 'Hold the mountain passes on both frontiers.', 'Kabul'],
};

export interface ObjectiveSector {
  place: string;
  done: boolean;
  status: string;
  action?: 'Industry' | 'Supply';
}

export interface Objective {
  id: string;
  title: string;
  detail: string;
  place: string;
  progress: number;
  goal: number;
  sectors: ObjectiveSector[];
  action?: 'Production' | 'Air ops' | 'Battles' | 'Supply' | 'Navy';
}

// The briefing, map and simulation all use these same live checks. Completion
// dates are milestones and must never substitute for current control.
export function objectives(g: Game): Objective[] {
  const c = g.countries[g.player];
  const units = armyOf(g, c.id);
  const key = directives[c.id][2];
  const hold = (place: string): ObjectiveSector => {
    const owner = g.land[place].owner;
    return {
      place,
      done: owner === c.id,
      status: owner === c.id ? 'Held' : g.countries[owner].name,
    };
  };
  const hub = (place: string, port = false): ObjectiveSector => {
    const sector = hold(place);
    if (!sector.done) return sector;
    const p = g.land[place];
    const done = port ? openPort(p, g) : p.damage < 80;
    let status = Math.floor(p.damage) + '% damage';
    if (port && p.damage < 80) {
      if (done) status = 'Open';
      else if (!p.sites.port) status = 'No port';
      else status = p.raidUntil > g.hour ? 'Raided' : 'Storm';
    }
    return { place, done, status, action: 'Industry' };
  };
  const supplied = (place: string): ObjectiveSector => {
    const sector = hold(place);
    if (!sector.done) return sector;
    const supply = trace(g, { nation: c.id, at: place, trait: '', truckUntil: 0 }).supply;
    return {
      place,
      done: supply > 0,
      status: supply ? supply + '% supply' : 'Cut off',
      action: 'Supply',
    };
  };
  const garrison = (place: string): ObjectiveSector => {
    const sector = hold(place);
    if (!sector.done) return sector;
    const defenders = units.filter(
      (a) => a.at === place && a.troops > 0 && !a.order && !a.rout && !a.assembling,
    );
    if (!defenders.length) return { place, done: false, status: 'No garrison' };
    const supply = Math.max(...defenders.map((a) => a.supply));
    return { place, done: supply >= 80, status: supply + '% supply', action: 'Supply' };
  };
  const mission = (
    id: string,
    title: string,
    detail: string,
    sectors: ObjectiveSector[],
    goal = sectors.length,
    progress = sectors.filter((s) => s.done).length,
  ): Objective => ({
    id,
    title,
    detail,
    sectors,
    goal,
    progress: Math.min(goal, progress),
    place: sectors.find((s) => !s.done)?.place ?? sectors[0]?.place ?? '',
  });
  const control = (id: string, title: string, detail: string, ...places: string[]) =>
    mission(id, title, detail, places.map(hold));
  const build = (id: string, title: string, site: 'fort' | 'depot'): Objective => {
    const sector = hold(key);
    const level = sector.done ? g.land[key].sites[site] : 0;
    const fort = site === 'fort';
    const reserve = units.some((a) => a.supply >= 80);
    const detail = fort
      ? 'Hold ' + key + ' with level II fortifications.'
      : 'Hold a level II depot at ' +
        key +
        ' and keep one command at 80% supply or better. ' +
        (reserve ? 'Reserve supplied.' : 'Reserve needs supply.');
    if (sector.done) {
      sector.status = (fort ? 'Fort ' : 'Depot ') + level + ' / 2';
      sector.done = level >= 2;
      sector.action = 'Industry';
    }
    const progress = Math.min(2, level) + Number(!fort && reserve);
    return mission(id, title, detail, [sector], fort ? 2 : 3, progress);
  };

  let first: Objective[];
  switch (c.id) {
    case 'DE':
      first = [
        control(
          'access',
          'Open the corridor',
          'Control Gdynia and Bydgoszcz at the same time.',
          key,
          'Bydgoszcz',
        ),
        control(
          'east',
          'Reach the Vistula',
          'Control Poznań and Łódź to support the advance.',
          'Poznań',
          'Łódź',
        ),
        control('center', 'Take Warsaw', 'Occupy the Polish capital.', 'Warsaw'),
      ];
      break;
    case 'US': {
      const fleets = fleetsOf(g, c.id).length;
      const hubs = ['Washington', 'New-York', 'San-Francisco'].map((place) => hub(place));
      const progress =
        hubs.filter((s) => s.done).length + Number(fleets >= 3) + Number(g.ops.production > 0);
      first = [
        control(
          'us-shield',
          'Pacific & Canal shield',
          'Hold Pearl Harbor, Midway and the Panama Canal simultaneously.',
          'Pearl-Harbor',
          'Midway',
          'Panama',
        ),
        control(
          'us-westpac',
          'Western Pacific lifeline',
          'Hold or liberate Manila and Wake Island.',
          'Manila',
          'Wake',
        ),
        {
          ...mission(
            'us-arsenal',
            'Two-ocean arsenal',
            'Keep all three cities below 80% damage. Active fleets ' +
              fleets +
              ' / 3 · Production batches ' +
              g.ops.production +
              ' / 1.',
            hubs,
            5,
            progress,
          ),
          action: fleets < 3 ? 'Navy' : 'Production',
        },
      ];
      break;
    }
    case 'JP':
      first = [
        control(
          'jp-china',
          'Consolidate the China coast',
          'Control Shanghai, Nanjing, Guangzhou and Wuhan simultaneously.',
          'Shanghai',
          'Nanjing',
          'Guangzhou',
          'Wuhan',
        ),
        control(
          'jp-oil',
          'The Southern Resource Area',
          'Capture the strategic oil centers at Palembang and Balikpapan.',
          'Palembang',
          'Balikpapan',
        ),
        control(
          'jp-ring',
          'Outer Pacific perimeter',
          'Hold Tokyo, Hiroshima and Truk lagoon as carrier anchors.',
          'Tokyo',
          'Hiroshima',
          'Truk',
        ),
      ];
      break;
    case 'GB':
      first = [
        control(
          'gb-straits',
          'Command the imperial straits',
          'Hold Gibraltar, Suez and Singapore simultaneously.',
          'Gibraltar',
          'Suez',
          'Singapore',
        ),
        mission(
          'gb-lifelines',
          'Atlantic & Mediterranean ports',
          'Keep London, Liverpool and Alexandria open below 80% damage.',
          ['London', 'Liverpool', 'Alexandria'].map((place) => hub(place, true)),
        ),
        mission(
          'gb-desert',
          'Victory in the Western Desert',
          'Hold Matruh, Tobruk and Tripoli with British or allied forces.',
          ['Matruh', 'Tobruk', 'Tripoli'].map((place) => ({
            ...hold(place),
            done: allied(g, c.id, g.land[place].owner),
          })),
        ),
      ];
      break;
    case 'SU':
      first = [
        control(
          'su-west',
          'Western defense belt',
          'Hold Leningrad, Minsk, Kiev and Moscow simultaneously.',
          'Leningrad',
          'Minsk',
          'Kiev',
          'Moscow',
        ),
        control(
          'su-volga',
          'Volga & Caucasus lifeline',
          'Hold Moscow, Stalingrad and the Baku oilfields.',
          'Moscow',
          'Stalingrad',
          'Baku',
        ),
        mission(
          'su-east',
          'Far Eastern watch',
          'Station a garrison with at least 80% supply in each of Vladivostok and Khabarovsk.',
          ['Vladivostok', 'Khabarovsk'].map(garrison),
        ),
      ];
      break;
    case 'CN':
      first = [
        control(
          'cn-interior',
          'Bastion of the interior',
          'Hold Chongqing, Changsha and Xian against encirclement.',
          'Chongqing',
          'Changsha',
          'Xian',
        ),
        mission(
          'cn-burma',
          'Keep the southwest lifeline open',
          'Hold Kunming and Chengdu in supply.',
          ['Kunming', 'Chengdu'].map(supplied),
        ),
        mission(
          'cn-coast',
          'Reclaim a major eastern hub',
          'Liberate any one of Nanjing, Shanghai or Guangzhou.',
          ['Nanjing', 'Shanghai', 'Guangzhou'].map(hold),
          1,
        ),
      ];
      break;
    case 'IT':
      first = [
        mission(
          'it-mare',
          'Mare Nostrum',
          'Hold Rome, Taranto and Tripoli with open harbors.',
          ['Rome', 'Taranto', 'Tripoli'].map((place) => hub(place, true)),
        ),
        control(
          'it-egypt',
          'March on Suez',
          'Capture Matruh and Alexandria.',
          'Matruh',
          'Alexandria',
        ),
        control(
          'it-balkans',
          'Eastern Mediterranean reach',
          'Control Tirana and Athens.',
          'Tirana',
          'Athens',
        ),
      ];
      break;
    case 'FR':
      first = [
        control(
          'fr-rampart',
          'The Maginot & Meuse rampart',
          'Hold Metz, Reims and Paris simultaneously.',
          'Metz',
          'Reims',
          'Paris',
        ),
        control(
          'fr-med',
          'Mediterranean empire link',
          'Hold Marseille, Algiers and Tunis.',
          'Marseille',
          'Algiers',
          'Tunis',
        ),
        build('fr-fort', 'Fortify Metz', 'fort'),
      ];
      break;
    default: {
      const lost = Object.values(g.land).filter((p) => p.core === c.id && p.owner !== c.id);
      first = [
        build('outpost', 'Fortify ' + key, 'fort'),
        { ...build('corridor', 'Prepare the reserve', 'depot'), action: 'Supply' },
        mission(
          'core',
          'Hold the homeland',
          'Control all core territory on or after day 30. ' +
            (lost.length ? 'Sectors to recover · ' + lost.length : 'All core territory held.'),
          lost.length ? lost.map((p) => hold(p.name)) : [hold(c.capital)],
          30,
          lost.length ? 0 : Math.floor(g.hour / 24),
        ),
      ];
    }
  }
  return [
    ...first,
    {
      ...mission(
        'air',
        'Eyes on the frontier',
        'Complete two reconnaissance flights that observe at least one sector each.',
        [],
        2,
        g.ops.sorties,
      ),
      action: 'Air ops',
    },
    {
      ...mission(
        'works',
        'Equip the field armies',
        'Deliver three production batches to army stores.',
        [],
        3,
        g.ops.production,
      ),
      action: 'Production',
    },
    {
      ...mission(
        'trained',
        'Seasoned command',
        'Win three field engagements.',
        [],
        3,
        g.ops.victories,
      ),
      action: 'Battles',
    },
  ];
}

export function trackObjective(g: Game, objective?: Objective) {
  if (objective && objective.progress >= objective.goal) g.ops.completed[objective.id] ??= g.hour;
  g.ops.tracked = objective
    ? { id: objective.id, met: objective.progress >= objective.goal }
    : undefined;
}

export function resolveObjectives(g: Game, trackedOnly = false) {
  if (g.countries[g.player].defeated) return;
  const tracked = g.ops.tracked;
  if (trackedOnly && !tracked) return;
  for (const o of objectives(g)) {
    const watching = tracked?.id === o.id;
    if (trackedOnly && !watching) continue;
    const met = o.progress >= o.goal;
    const first = met && !(o.id in g.ops.completed);
    if (first) g.ops.completed[o.id] = g.hour;
    if (watching && tracked.met !== met) {
      tracked.met = met;
      const status = !met ? 'Objective lost' : first ? 'Objective reached' : 'Objective restored';
      report(g, status + ' · ' + o.title + '.', true);
    } else if (first) {
      report(g, o.title + ' · Staff objective reached.');
    }
  }
}

export interface Policy {
  id: string;
  nation?: string;
  title: string;
  body: string;
  options: [string, string];
}

export const policies: Policy[] = [
  {
    id: 'arsenal-us',
    nation: 'US',
    title: 'Arsenal of Democracy & Two-Ocean Act',
    body: 'Congress debates converting civilian Detroit factories and expanding the naval slipways.',
    options: [
      'War Production Board · +60 IC, +100 steel, −5 support',
      'Two-Ocean Navy Act · +24 IC, +75 steel, +45 fuel',
    ],
  },
  {
    id: 'ultra-gb',
    nation: 'GB',
    title: 'Bletchley Park Ultra & Empire Convoy Plan',
    body: 'Admiralty cryptanalysts and Commonwealth air schools request priority funding.',
    options: [
      'Ultra Signals · reveal hostile coasts for 7 days, +35 steel',
      'Empire Air & Home Guard · +120k reserves, +20% air wing',
    ],
  },
  {
    id: 'speer-de',
    nation: 'DE',
    title: 'Armaments Rationalization & Synthetic Fuel',
    body: 'OKW must weigh assembly-line standardization against synthetic fuel reserves for the Panzers.',
    options: [
      'Armaments Drive · +36 IC, +70 steel, −5 support',
      'Panzer Fuel Allocation · +60 fuel, +2 Motor pools, −25 coal',
    ],
  },
  {
    id: 'kido-jp',
    nation: 'JP',
    title: 'Imperial Naval Aviation & Southern Plan',
    body: 'Combined Fleet headquarters urges expanding carrier air groups before oil reserves tighten.',
    options: [
      'Kidō Butai Air Expansion · +25% air wing, +50 fuel, +6 morale, −30 steel',
      'Zaibatsu War Mobilization · +32 IC, +70 steel, −5 support',
    ],
  },
  {
    id: 'urals-su',
    nation: 'SU',
    title: 'Stavka Ural Factory Relocation & Siberian Reserves',
    body: 'Heavy tank plants can be moved east by rail while Far Eastern divisions stand ready.',
    options: [
      'Evacuate Plants to the Urals · +45 IC, +85 steel, −20 coal',
      'Call Up Siberian Guards · +160k reserves, +8 army morale, −30 grain',
    ],
  },
  {
    id: 'burma-cn',
    nation: 'CN',
    title: 'The Burma Road & Protracted War Doctrine',
    body: 'Mountain truck convoys through Kunming compete with interior guerrilla mobilization.',
    options: [
      'Expand Kunming–Burma Convoys · +55 steel, +35 fuel, +2 Artillery shells',
      'Protracted War Mobilization · +200k reserves, +10 army morale',
    ],
  },
  {
    id: 'industry',
    title: 'Factory shifts',
    body: 'The works can run through the night. Extra output will cost public support.',
    options: ['Overtime · +24 IC, −8 support', 'Shorter shifts · +5 support, −8 IC'],
  },
  {
    id: 'reserves',
    title: 'Officer schools',
    body: 'Experienced instructors are needed at the front and in the academies.',
    options: [
      'Expand schools · −45 steel, shorten current training by 60 days',
      'Commit instructors · +8 army morale, −12 cadre',
    ],
  },
  {
    id: 'relief',
    title: 'Emergency rations',
    body: 'Quartermasters request a release from the national granaries to feed hungry troops.',
    options: ['Send 30 grain · relieve hunger in connected armies', 'Keep reserves · +2 support'],
  },
];
export function decisions(g: Game) {
  return policies.filter((p) => {
    if (p.id in g.ops.decisions) return false;
    if (p.nation) return p.nation === g.player;
    if (p.id === 'industry') return true;
    if (p.id === 'reserves') return armyOf(g, g.player).some((a) => a.training);
    return armyOf(g, g.player).some((a) => a.hunger > 30 && a.supply);
  });
}
export function enact(g: Game, id: string, first: boolean) {
  const p = decisions(g).find((d) => d.id === id);
  if (!p) return 'This decision is no longer available.';
  const c = g.countries[g.player],
    units = armyOf(g, g.player);
  switch (id) {
    case 'arsenal-us':
      if (first) {
        if (c.support < 6) return 'Requires 6 support.';
        c.industry += 60;
        c.stock.steel += 100;
        c.support = clamp(c.support - 5);
      } else {
        c.industry += 24;
        c.stock.steel += 75;
        c.stock.oil += 45;
      }
      break;
    case 'ultra-gb':
      if (first) {
        for (const s of Object.values(g.land))
          if (s.coast && atWar(g, c.id, s.owner)) g.sightings[s.name] = g.hour + 168;
        c.stock.steel += 35;
      } else {
        c.reserve += 120000;
        c.wing = clamp(c.wing + 20);
      }
      break;
    case 'speer-de':
      if (first) {
        if (c.support < 6) return 'Requires 6 support.';
        c.industry += 36;
        c.stock.steel += 70;
        c.support = clamp(c.support - 5);
      } else {
        if (c.stock.coal < 25) return 'Requires 25 coal.';
        c.stock.coal -= 25;
        c.stock.oil += 60;
        g.ops.stores.trucks += 2;
      }
      break;
    case 'kido-jp':
      if (first) {
        if (c.stock.steel < 30) return 'Requires 30 steel.';
        c.stock.steel -= 30;
        c.wing = clamp(c.wing + 25);
        c.stock.oil += 50;
        for (const a of units) a.morale = clamp(a.morale + 6);
      } else {
        if (c.support < 6) return 'Requires 6 support.';
        c.industry += 32;
        c.stock.steel += 70;
        c.support = clamp(c.support - 5);
      }
      break;
    case 'urals-su':
      if (first) {
        if (c.stock.coal < 20) return 'Requires 20 coal.';
        c.stock.coal -= 20;
        c.industry += 45;
        c.stock.steel += 85;
      } else {
        if (c.stock.grain < 30) return 'Requires 30 grain.';
        c.stock.grain -= 30;
        c.reserve += 160000;
        for (const a of units) a.morale = clamp(a.morale + 8);
      }
      break;
    case 'burma-cn':
      if (first) {
        c.stock.steel += 55;
        c.stock.oil += 35;
        g.ops.stores.shells += 2;
      } else {
        c.reserve += 200000;
        for (const a of units) a.morale = clamp(a.morale + 10);
      }
      break;
    case 'industry':
      if (first && c.support < 9) return 'Requires 9 support.';
      c.industry += first ? 24 : -8;
      c.support = clamp(c.support + (first ? -8 : 5));
      break;
    case 'reserves':
      if (first && c.stock.steel < 45) return 'Requires 45 steel.';
      if (first) {
        c.stock.steel -= 45;
        for (const a of units) a.training = Math.max(0, a.training - 60);
      } else {
        c.cadre = clamp(c.cadre - 12);
        for (const a of units) a.morale = clamp(a.morale + 8);
      }
      break;
    default:
      if (first) {
        if (c.stock.grain < 30) return 'Requires 30 grain.';
        c.stock.grain -= 30;
        for (const a of units) if (a.supply) a.hunger = 0;
      } else c.support = clamp(c.support + 2);
  }
  g.ops.decisions[id] = p.options[first ? 0 : 1];
  report(g, p.title + ' · ' + g.ops.decisions[id]);
  return '';
}
