import { Army, Atlas, CampaignRules, Game, Operations, Resource, Side } from '../models/game.types';
import { defaults } from './campaign-rules';
import { organize } from './formations.service';

export function operations(): Operations {
  return {
    stores: { shells: 3, trucks: 2, bridges: 1, parts: 2 },
    lines: [],
    battles: [],
    contacts: {},
    completed: {},
    losses: 0,
    victories: 0,
    defeats: 0,
    captured: 0,
    sorties: 0,
    production: 0,
    decisions: {},
  };
}

export const serviceRecord = () => ({
  stance: 'Balanced' as const,
  experience: 0,
  bridgeUntil: 0,
  truckUntil: 0,
  coverUntil: 0,
  losses: 0,
  victories: 0,
});

type Nation = [string, string, string, Side, string, number, number, number, string?];
// Name, capital, government, coalition, map pigment, reserve (thousands), IC, alignment, commander.
const nations: Record<string, Nation> = {
  DE: ['Germany', 'Berlin', 'OKW', 'Axis', '#b0b6a5', 4800, 280, -100],
  PL: ['Poland', 'Warsaw', 'Ignacy Mościcki', 'Allies', '#e2b0a0', 1300, 79, 100],
  FR: ['France', 'Paris', 'Édouard Daladier', 'Allies', '#a6bdca', 3500, 195, 100],
  GB: ['United Kingdom', 'London', 'Neville Chamberlain', 'Allies', '#cbb69b', 2800, 240, 100],
  IT: ['Italy', 'Rome', 'Benito Mussolini', 'Axis', '#b8c69b', 2400, 128, -75],
  SU: ['USSR', 'Moscow', 'Joseph Stalin', 'Neutral', '#cba18e', 9200, 330, 0],
  US: ['United States', 'Washington', 'Franklin D. Roosevelt', 'Neutral', '#adc2be', 8500, 490, 30],
  ES: [
    'Spain',
    'Madrid',
    'Francisco Franco',
    'Neutral',
    '#dac386',
    1100,
    84,
    -30,
    'Agustín Muñoz Grandes',
  ],
  PT: [
    'Portugal',
    'Lisbon',
    'António de Oliveira Salazar',
    'Neutral',
    '#b2bea3',
    390,
    38,
    35,
    'Luís Domingues',
  ],
  IE: ['Ireland', 'Dublin', 'Éamon de Valera', 'Neutral', '#b3c19e', 130, 22, 5, 'Daniel McKenna'],
  SE: [
    'Sweden',
    'Stockholm',
    'Per Albin Hansson',
    'Neutral',
    '#d0c398',
    460,
    68,
    2,
    'Olof Thörnell',
  ],
  NO: ['Norway', 'Oslo', 'Johan Nygaardsvold', 'Neutral', '#c3c4aa', 240, 39, 14, 'Otto Ruge'],
  FI: [
    'Finland',
    'Helsinki',
    'Kyösti Kallio',
    'Neutral',
    '#d3cbb0',
    410,
    47,
    0,
    'Carl Gustaf Mannerheim',
  ],
  DK: [
    'Denmark',
    'Copenhagen',
    'Thorvald Stauning',
    'Neutral',
    '#dcc598',
    170,
    32,
    5,
    'William Wain Prior',
  ],
  NL: [
    'Netherlands',
    'Amsterdam',
    'Queen Wilhelmina',
    'Neutral',
    '#e2be89',
    420,
    70,
    20,
    'Henri Winkelman',
  ],
  BE: [
    'Belgium',
    'Brussels',
    'Leopold III',
    'Neutral',
    '#dbc98b',
    530,
    71,
    25,
    'Raoul Van Overstraeten',
  ],
  LU: ['Luxembourg', 'Luxembourg', 'Charlotte', 'Neutral', '#beccac', 12, 16, 15, 'Émile Speller'],
  CH: ['Switzerland', 'Bern', 'Federal Council', 'Neutral', '#ceaf99', 400, 61, 0, 'Henri Guisan'],
  SK: ['Slovakia', 'Bratislava', 'Jozef Tiso', 'Axis', '#d3c298', 170, 29, -80, 'Ferdinand Čatloš'],
  HU: ['Hungary', 'Budapest', 'Miklós Horthy', 'Neutral', '#b8bf9f', 620, 60, -43, 'Henrik Werth'],
  RO: ['Romania', 'Bucharest', 'Carol II', 'Neutral', '#dec493', 890, 85, -10, 'Ion Antonescu'],
  BG: ['Bulgaria', 'Sofia', 'Boris III', 'Neutral', '#c7c29b', 430, 40, -15, 'Nikola Mihov'],
  YU: ['Yugoslavia', 'Belgrade', 'Prince Paul', 'Neutral', '#c7c3af', 950, 62, 2, 'Dušan Simović'],
  GR: [
    'Greece',
    'Athens',
    'Ioannis Metaxas',
    'Neutral',
    '#b3c6be',
    460,
    51,
    21,
    'Alexandros Papagos',
  ],
  TR: ['Turkey', 'Ankara', 'İsmet İnönü', 'Neutral', '#d3b492', 1280, 72, 2, 'Fevzi Çakmak'],
  EE: ['Estonia', 'Tallinn', 'Konstantin Päts', 'Neutral', '#d3c8a1', 90, 20, 2, 'Johan Laidoner'],
  LV: ['Latvia', 'Riga', 'Kārlis Ulmanis', 'Neutral', '#c7b799', 140, 23, 3, 'Krišjānis Berķis'],
  LT: [
    'Lithuania',
    'Kaunas',
    'Antanas Smetona',
    'Neutral',
    '#d6ca99',
    160,
    21,
    0,
    'Stasys Raštikis',
  ],
};

type Formation = [string, string, string, number, string, boolean?];
const formations: Record<string, Formation[]> = {
  DE: [
    ['Army Group South', 'Gerd von Rundstedt', 'Breslau', 420, 'Senior Strategist'],
    ['Army Group North', 'Fedor von Bock', 'Allenstein', 310, 'Relentless Assault'],
    ['XIX Panzer Corps', 'Heinz Guderian', 'Pomerania', 145, 'Panzer Spearhead', true],
    ['10th Army', 'Erich von Manstein', 'Gleiwitz', 250, 'Operational Genius', true],
    ['7th Panzer Division', 'Erwin Rommel', 'Küstrin', 92, 'Mobile Vanguard', true],
    ['Army Group C', 'Wilhelm von Leeb', 'Saarbrücken', 260, 'Prepared Defense'],
    ['1st Army', 'Erwin von Witzleben', 'Ruhr', 175, 'Prepared Defense'],
  ],
  PL: [
    ['Poznań Army', 'Tadeusz Kutrzeba', 'Poznań', 150, 'Counter-Stroke Tactician'],
    ['Modlin Army', 'Władysław Anders', 'Mława', 99, 'Cavalry Screen'],
    ['Warsaw Army', 'Kazimierz Sosnkowski', 'Warsaw', 180, 'Pocket Holdout'],
    ['Kraków Army', 'Antoni Szylling', 'Katowice', 165, 'Prepared Defense'],
    ['Pomorze Army', 'Władysław Bortnowski', 'Bydgoszcz', 120, 'Prepared Defense'],
  ],
  FR: [
    ['1st Army', 'Maurice Gamelin', 'Metz', 280, 'Static Fortification'],
    ['Armored Reserve', 'Charles de Gaulle', 'Reims', 130, 'Armored Counter-Attack', true],
    ['Alpine Army', 'Alphonse Juin', 'Grenoble', 190, 'High-Ground Master'],
    ['2nd Army', 'Maxime Weygand', 'Belfort', 285, 'Ordered Withdrawal'],
  ],
  GB: [
    ['Expeditionary Force', 'Alan Brooke', 'Dunkirk', 265, 'Master Coordinator'],
    ['Home Forces', 'Bernard Montgomery', 'London', 65, 'Methodical Preparation'],
    ['Northern Command', 'Harold Alexander', 'Edinburgh', 35, 'Steady Morale'],
    ['Southern Command', 'Archibald Wavell', 'Portsmouth', 32, 'Physical Recon'],
  ],
  IT: [
    ['1st Army', 'Giovanni Messe', 'Turin', 260, 'Mobile Warfare Specialist', true],
    ['Eastern Army', 'Pietro Badoglio', 'Trieste', 230, 'High-Ground Defense'],
    ['Central Army', 'Rodolfo Graziani', 'Rome', 210, 'Harsh Terrain March'],
  ],
  SU: [
    ['Belorussian Front', 'Georgy Zhukov', 'Minsk', 510, 'Deep Operations', true],
    ['Ukrainian Front', 'Konstantin Rokossovsky', 'Zhitomir', 455, 'Kessel Breaker'],
    ['Western Reserve', 'Aleksandr Vasilevsky', 'Moscow', 420, 'Strategic Logistics'],
    ['Leningrad Front', 'Ivan Konev', 'Leningrad', 365, 'Artillery Shock'],
  ],
  US: [
    ['First Army', 'Dwight D. Eisenhower', 'Washington', 160, 'Supreme Quartermaster'],
    ['Third Army', 'George S. Patton', 'Boston', 85, 'Relentless Pursuit', true],
    ['Second Army', 'Omar Bradley', 'New-York', 110, 'Soldiers’ General'],
  ],
};

// The nation picker and manual use public opening records. They never read
// another nation's current positions or losses outside observation.
function openingForces(id: string, nation: Nation) {
  const [country, capital, , , , reserve, , , commander] = nation;
  const list: Formation[] = formations[id] ?? [
    [
      id === 'CH' ? 'Alpine Army' : 'National Army',
      commander!,
      capital,
      Math.round(reserve * 0.35),
      id === 'CH' ? 'National Redoubt' : id === 'FI' ? 'Winter Forest' : 'Prepared Defense',
    ],
  ];
  const commands = list.map(([name, commander, at, size, trait]) => ({
    name,
    commander,
    at,
    troops: size * 1000,
    trait,
  }));
  return {
    id,
    country,
    capital,
    list,
    commands,
    reserves: reserve * 1000,
    troops: commands.reduce((n, f) => n + f.troops, 0),
  };
}
export const startingForces = Object.fromEntries(
  Object.entries(nations).map(([id, nation]) => [id, openingForces(id, nation)]),
);

export function makeArmy(nation: string, data: Formation, serial: number): Army {
  const [name, commander, at, size, trait, armor = false] = data;
  return {
    ...serviceRecord(),
    formation: organize(name, size * 1000, armor, serial),
    nation,
    name,
    id: nation + serial,
    commander,
    trait,
    armor,
    at,
    troops: size * 1000,
    strength: size * 1000,
    morale: 92 - (serial % 4) * 3,
    fatigue: 12 + (serial % 5) * 3,
    equipment: 96,
    supply: 100,
    hunger: 0,
    pocket: 0,
    reserveDays: 8 + (serial % 6),
    dug: 0,
    assembling: 0,
    training: 0,
    fighting: false,
    supportUntil: 0,
    chain: [],
  };
}

export function stocks(value = 0): Record<Resource, number> {
  return { oil: value, steel: value, coal: value, grain: value, rare: value, uranium: value };
}

export function initialState(
  atlas: Atlas,
  player = 'DE',
  rules: Partial<CampaignRules> = {},
): Game {
  const g: Game = {
    difficulty: rules.difficulty ?? defaults.difficulty,
    pace: rules.pace ?? defaults.pace,
    ops: operations(),
    countries: {},
    land: {},
    armies: [],
    player,
    hour: 0,
    log: [],
    sightings: {},
    outcome: '',
    seed: 19390901,
  };
  for (const [id, entry] of Object.entries(nations)) {
    const [name, capital, leader, side, color, , industry, lean] = entry;
    g.countries[id] = {
      id,
      name,
      capital,
      leader,
      side,
      color,
      reserve: startingForces[id].reserves,
      industry,
      lean,
      support: id === 'DE' ? 82 : 76,
      cadre: 100,
      pows: 0,
      captured: [],
      readiness: side === 'Neutral' ? 20 : 85,
      stock: {
        oil: Math.round(industry * 2.2),
        steel: industry * 3,
        coal: industry * 3,
        grain: industry * 4,
        rare: industry / 3,
        uranium: 0,
      },
      daily: stocks(),
      wars: [],
      invasions: [],
      access: [],
      trade: [],
      pact: [],
      embargo: [],
      defeated: false,
      diplomacyAt: 0,
      wing: 100,
      airReady: 0,
      recruits: 0,
    };
    startingForces[id].list.forEach((f, i) => g.armies.push(makeArmy(id, f, i)));
  }
  for (const [name, p] of Object.entries(atlas.provinces)) {
    const capital = g.countries[p.core].capital === name;
    const bastion = p.core === 'CH' || ['Metz', 'Strasbourg', 'Belfort'].includes(name);
    const sites = {
      airbase: capital
        ? 2
        : [
              'Königsberg',
              'Pomerania',
              'Breslau',
              'Dover',
              'Lille',
              'Minsk',
              'Milan',
              'Kiev',
              'Boston',
            ].includes(name)
          ? 1
          : 0,
      fort: bastion ? 2 : capital ? 1 : 0,
      depot: capital
        ? 2
        : ['Königsberg', 'Ruhr', 'Breslau', 'Lyon', 'Kiev', 'Milan', 'Dover'].includes(name)
          ? 1
          : 0,
      radar: p.core === 'GB' && p.coast ? 1 : 0,
      port: p.coast ? 1 : 0,
      refinery: ['Ruhr', 'Leipzig'].includes(name) ? 1 : 0,
      rocket: 0,
    };
    g.land[name] = { ...p, name, sites, owner: p.core, damage: 0, weather: 'Clear', raidUntil: 0 };
  }
  for (const id of ['PL', 'FR', 'GB']) {
    g.countries.DE.wars.push(id);
    g.countries[id].wars.push('DE');
  }
  return g;
}
