import { Army, Game, Kit, clamp, report, armyOf } from '../models/game.types';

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
  const hold = (place: string) => Number(g.land[place].owner === c.id);
  const own = Object.values(g.land).filter((q) => q.owner === g.player);
  const fort = hold(key) * p.sites.fort;
  const first: Objective[] =
    g.player === 'DE'
      ? [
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
        ]
      : [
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

export const policies = [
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
  return policies.filter(
    (p) =>
      !(p.id in g.ops.decisions) &&
      (p.id === 'industry' ||
        (p.id === 'reserves'
          ? armyOf(g, g.player).some((a) => a.training)
          : armyOf(g, g.player).some((a) => a.hunger > 30 && a.supply))),
  );
}
export function enact(g: Game, id: string, first: boolean) {
  const p = decisions(g).find((d) => d.id === id);
  if (!p) return 'This decision is no longer available.';
  const c = g.countries[g.player],
    units = armyOf(g, g.player);
  if (id === 'industry') {
    if (first && c.support < 9) return 'Requires 9 support.';
    c.industry += first ? 24 : -8;
    c.support = clamp(c.support + (first ? -8 : 5));
  } else if (id === 'reserves') {
    if (first && c.stock.steel < 45) return 'Requires 45 steel.';
    if (first) {
      c.stock.steel -= 45;
      for (const a of units) a.training = Math.max(0, a.training - 60);
    } else {
      c.cadre = clamp(c.cadre - 12);
      for (const a of units) a.morale = clamp(a.morale + 8);
    }
  } else if (first) {
    if (c.stock.grain < 30) return 'Requires 30 grain.';
    c.stock.grain -= 30;
    for (const a of units) if (a.supply) a.hunger = 0;
  } else c.support = clamp(c.support + 2);
  g.ops.decisions[id] = p.options[first ? 0 : 1];
  report(g, p.title + ' · ' + g.ops.decisions[id]);
  return '';
}
