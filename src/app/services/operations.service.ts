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

export interface Objective {
  id: string;
  title: string;
  detail: string;
  place: string;
  progress: number;
  goal: number;
}
export function objectives(g: Game): Objective[] {
  const c = g.countries[g.player],
    units = armyOf(g, g.player);
  const [, , key] = directives[g.player],
    p = g.land[key];
  const hold = (place: string) => Number(g.land[place]?.owner === c.id);
  const holdAllied = (place: string) => Number(allied(g, c.id, g.land[place]?.owner ?? ''));
  const openHub = (place: string) =>
    Number(g.land[place]?.owner === c.id && g.land[place].damage < 80);
  const own = Object.values(g.land).filter((q) => q.owner === g.player);
  const fort = hold(key) * p.sites.fort;

  let first: Objective[];
  switch (g.player) {
    case 'DE':
      first = [
        {
          id: 'access',
          title: 'Open the corridor',
          detail: 'Control Gdynia and Bydgoszcz at the same time.',
          place: key,
          progress: hold(key) + hold('Bydgoszcz'),
          goal: 2,
        },
        {
          id: 'east',
          title: 'Reach the Vistula',
          detail: 'Control Poznań and Łódź to support the advance.',
          place: 'Łódź',
          progress: hold('Poznań') + hold('Łódź'),
          goal: 2,
        },
        {
          id: 'center',
          title: 'Take Warsaw',
          detail: 'Occupy the Polish capital.',
          place: 'Warsaw',
          progress: hold('Warsaw'),
          goal: 1,
        },
      ];
      break;
    case 'US':
      first = [
        {
          id: 'us-shield',
          title: 'Pacific & Canal shield',
          detail: 'Hold Pearl Harbor, Midway and the Panama Canal simultaneously.',
          place: 'Pearl-Harbor',
          progress: hold('Pearl-Harbor') + hold('Midway') + hold('Panama'),
          goal: 3,
        },
        {
          id: 'us-westpac',
          title: 'Western Pacific lifeline',
          detail: 'Hold or liberate Manila and Wake Island.',
          place: 'Manila',
          progress: hold('Manila') + hold('Wake'),
          goal: 2,
        },
        {
          id: 'us-arsenal',
          title: 'Two-ocean arsenal',
          detail:
            'Keep Washington, New York and San Francisco intact with at least 3 active fleets and 1 new production batch.',
          place: 'New-York',
          progress:
            openHub('Washington') +
            openHub('New-York') +
            openHub('San-Francisco') +
            Number(fleetsOf(g, 'US').length >= 3 && g.ops.production >= 1),
          goal: 4,
        },
      ];
      break;
    case 'JP':
      first = [
        {
          id: 'jp-china',
          title: 'Consolidate the China coast',
          detail: 'Control Shanghai, Nanjing, Guangzhou and Wuhan simultaneously.',
          place: 'Wuhan',
          progress: hold('Shanghai') + hold('Nanjing') + hold('Guangzhou') + hold('Wuhan'),
          goal: 4,
        },
        {
          id: 'jp-oil',
          title: 'The Southern Resource Area',
          detail: 'Capture the strategic oil centers at Palembang and Balikpapan.',
          place: 'Palembang',
          progress: hold('Palembang') + hold('Balikpapan'),
          goal: 2,
        },
        {
          id: 'jp-ring',
          title: 'Outer Pacific perimeter',
          detail: 'Hold Tokyo, Hiroshima and Truk lagoon as carrier anchors.',
          place: 'Truk',
          progress: hold('Tokyo') + hold('Hiroshima') + hold('Truk'),
          goal: 3,
        },
      ];
      break;
    case 'GB':
      first = [
        {
          id: 'gb-straits',
          title: 'Command the imperial straits',
          detail: 'Hold Gibraltar, Suez and Singapore simultaneously.',
          place: 'Suez',
          progress: hold('Gibraltar') + hold('Suez') + hold('Singapore'),
          goal: 3,
        },
        {
          id: 'gb-lifelines',
          title: 'Atlantic & Mediterranean ports',
          detail: 'Keep London, Liverpool and Alexandria open below 80% damage.',
          place: 'Liverpool',
          progress: openHub('London') + openHub('Liverpool') + openHub('Alexandria'),
          goal: 3,
        },
        {
          id: 'gb-desert',
          title: 'Victory in the Western Desert',
          detail: 'Secure Matruh, Tobruk and Tripoli along the North African coast.',
          place: 'Tobruk',
          progress: holdAllied('Matruh') + holdAllied('Tobruk') + holdAllied('Tripoli'),
          goal: 3,
        },
      ];
      break;
    case 'SU':
      first = [
        {
          id: 'su-west',
          title: 'Western defense belt',
          detail: 'Hold Leningrad, Minsk, Kiev and Moscow simultaneously.',
          place: 'Moscow',
          progress: hold('Leningrad') + hold('Minsk') + hold('Kiev') + hold('Moscow'),
          goal: 4,
        },
        {
          id: 'su-volga',
          title: 'Volga & Caucasus lifeline',
          detail: 'Hold Moscow, Stalingrad and the Baku oilfields.',
          place: 'Baku',
          progress: hold('Moscow') + hold('Stalingrad') + hold('Baku'),
          goal: 3,
        },
        {
          id: 'su-east',
          title: 'Far Eastern watch',
          detail: 'Hold Vladivostok and Khabarovsk with supplied garrisons.',
          place: 'Vladivostok',
          progress:
            hold('Vladivostok') + hold('Khabarovsk') + Number(units.some((a) => a.supply >= 80)),
          goal: 3,
        },
      ];
      break;
    case 'CN':
      first = [
        {
          id: 'cn-interior',
          title: 'Bastion of the interior',
          detail: 'Hold Chongqing, Changsha and Xian against encirclement.',
          place: 'Changsha',
          progress: hold('Chongqing') + hold('Changsha') + hold('Xian'),
          goal: 3,
        },
        {
          id: 'cn-burma',
          title: 'Keep the southwest lifeline open',
          detail: 'Hold Kunming and Chengdu in supply.',
          place: 'Kunming',
          progress: hold('Kunming') + hold('Chengdu'),
          goal: 2,
        },
        {
          id: 'cn-coast',
          title: 'Reclaim a major eastern hub',
          detail: 'Liberate Nanjing, Shanghai or Guangzhou.',
          place: 'Nanjing',
          progress: Math.min(1, hold('Nanjing') + hold('Shanghai') + hold('Guangzhou')),
          goal: 1,
        },
      ];
      break;
    case 'IT':
      first = [
        {
          id: 'it-mare',
          title: 'Mare Nostrum',
          detail: 'Hold Rome, Taranto and Tripoli with open harbors.',
          place: 'Taranto',
          progress: openHub('Rome') + openHub('Taranto') + hold('Tripoli'),
          goal: 3,
        },
        {
          id: 'it-egypt',
          title: 'March on Suez',
          detail: 'Capture Matruh and Alexandria.',
          place: 'Alexandria',
          progress: hold('Matruh') + hold('Alexandria'),
          goal: 2,
        },
        {
          id: 'it-balkans',
          title: 'Eastern Mediterranean reach',
          detail: 'Control Tirana and Athens.',
          place: 'Athens',
          progress: hold('Tirana') + hold('Athens'),
          goal: 2,
        },
      ];
      break;
    case 'FR':
      first = [
        {
          id: 'fr-rampart',
          title: 'The Maginot & Meuse rampart',
          detail: 'Hold Metz, Reims and Paris simultaneously.',
          place: 'Metz',
          progress: hold('Metz') + hold('Reims') + hold('Paris'),
          goal: 3,
        },
        {
          id: 'fr-med',
          title: 'Mediterranean empire link',
          detail: 'Hold Marseille, Algiers and Tunis.',
          place: 'Algiers',
          progress: hold('Marseille') + hold('Algiers') + hold('Tunis'),
          goal: 3,
        },
        {
          id: 'fr-fort',
          title: 'Fortify Metz',
          detail: 'Hold Metz with level II fortifications.',
          place: 'Metz',
          progress: hold('Metz') * g.land.Metz.sites.fort,
          goal: 2,
        },
      ];
      break;
    default:
      first = [
        {
          id: 'outpost',
          title: 'Fortify ' + key,
          detail: 'Hold the sector with level II defenses.',
          place: key,
          progress: fort,
          goal: 2,
        },
        {
          id: 'corridor',
          title: 'Prepare the reserve',
          detail:
            'Hold a level II depot at ' +
            key +
            ' and keep at least one field army supplied at 80% or better.',
          place: key,
          progress:
            hold(key) * Math.min(p.sites.depot, 2) + Number(units.some((a) => a.supply >= 80)),
          goal: 3,
        },
        {
          id: 'core',
          title: 'Hold the homeland',
          detail: 'Retain all core territory on or after day 30.',
          place: c.capital,
          progress:
            own.filter((q) => q.core === c.id).length ===
            Object.values(g.land).filter((q) => q.core === c.id).length
              ? Math.floor(g.hour / 24)
              : 0,
          goal: 30,
        },
      ];
  }
  return [
    ...first,
    {
      id: 'air',
      title: 'Eyes on the frontier',
      detail: 'Complete two successful reconnaissance sorties.',
      place: c.capital,
      progress: g.ops.sorties,
      goal: 2,
    },
    {
      id: 'works',
      title: 'Equip the field armies',
      detail: 'Deliver three production batches to army stores.',
      place: c.capital,
      progress: g.ops.production,
      goal: 3,
    },
    {
      id: 'trained',
      title: 'Seasoned command',
      detail: 'Win three field engagements.',
      place: '',
      progress: g.ops.victories,
      goal: 3,
    },
  ];
}

export function resolveObjectives(g: Game) {
  const c = g.countries[g.player];
  if (c.defeated) return;
  for (const o of objectives(g)) {
    if (o.progress < o.goal || o.id in g.ops.completed) continue;
    g.ops.completed[o.id] = g.hour;
    report(g, o.title + ' · Staff objective reached.');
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
