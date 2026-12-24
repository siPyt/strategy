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
    'Atlantic passage',
    'Prepare an eastern port for expeditionary service. Secure staging rights before committing troops overseas.',
    'Boston',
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
};

export interface Objective {
  id: string;
  title: string;
  detail: string;
  place: string;
  progress: number;
  goal: number;
  reward: string;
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
            reward: '+2 motor pools',
          },
          {
            id: 'east',
            title: 'Reach the Vistula',
            detail: 'Control Poznań and Łódź to support the advance.',
            place: 'Łódź',
            progress: hold('Poznań') + hold('Łódź'),
            goal: 2,
            reward: '+3 artillery stocks',
          },
          {
            id: 'center',
            title: 'Take Warsaw',
            detail: 'Occupy the Polish capital.',
            place: 'Warsaw',
            progress: hold('Warsaw'),
            goal: 1,
            reward: '+5 war support',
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
            reward: '+2 motor pools',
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
            reward: '+3 artillery stocks',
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
            reward: '+5 war support',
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
      reward: '+2 workshops',
    },
    {
      id: 'works',
      title: 'Equip the field armies',
      detail: 'Deliver three production batches to army stores.',
      place: c.capital,
      progress: g.ops.production,
      goal: 3,
      reward: '+60 steel',
    },
    {
      id: 'trained',
      title: 'Seasoned command',
      detail: 'Win three field engagements.',
      place: '',
      progress: g.ops.victories,
      goal: 3,
      reward: '+5 war support',
    },
  ];
}

export function resolveObjectives(g: Game) {
  const c = g.countries[g.player];
  if (c.defeated) return;
  for (const o of objectives(g)) {
    if (o.progress < o.goal || o.id in g.ops.completed) continue;
    g.ops.completed[o.id] = g.hour;
    switch (o.id) {
      case 'access':
      case 'outpost':
        g.ops.stores.trucks += 2;
        break;
      case 'east':
      case 'corridor':
        g.ops.stores.shells += 3;
        break;
      case 'air':
        g.ops.stores.parts += 2;
        break;
      case 'works':
        c.stock.steel += 60;
        break;
      default:
        c.support = clamp(c.support + 5);
    }
    report(g, o.title + ' completed · ' + o.reward + '.');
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
