import { Army, Atlas, CampaignRules, Game, Operations, Resource, Side } from '../models/game.types';
import { defaults } from './campaign-rules';
import { organize } from './formations.service';
import { registerSea } from './sea.service';
import { initialFleets } from './navy.service';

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
  // The wider war. Smaller American and Arabian states are grouped with a
  // neighbor as single commands for playability.
  // The Sino-Japanese War is fought outside the European coalitions. A string
  // of Axis victories can still tip Japan into the Axis, and with it into war
  // with every Axis enemy.
  JP: ['Japan', 'Tokyo', 'Nobuyuki Abe', 'Neutral', '#d9a28c', 4100, 210, -45],
  MC: ['Manchukuo', 'Hsinking', 'Puyi', 'Neutral', '#d8c193', 300, 35, -60, 'Zhang Haipeng'],
  CN: ['China', 'Chongqing', 'Chiang Kai-shek', 'Neutral', '#c9ab8f', 9000, 90, 50],
  MN: [
    'Mongolia',
    'Ulan-Bator',
    'Khorloogiin Choibalsan',
    'Neutral',
    '#cdbe97',
    70,
    6,
    10,
    'Jamyangiin Lkhagvasuren',
  ],
  TB: ['Tibet', 'Lhasa', 'Reting Rinpoche', 'Neutral', '#d9cba9', 30, 3, 0, 'Tsarong Dzasa'],
  TH: [
    'Thailand',
    'Bangkok',
    'Plaek Phibunsongkhram',
    'Neutral',
    '#bcc7a6',
    250,
    16,
    -20,
    'Phin Choonhavan',
  ],
  CA: ['Canada', 'Ottawa', 'W. L. Mackenzie King', 'Allies', '#c4aa9e', 600, 45, 90],
  AU: ['Australia', 'Canberra', 'Robert Menzies', 'Allies', '#c8b38b', 500, 38, 90],
  NZ: ['New Zealand', 'Wellington', 'Michael Joseph Savage', 'Allies', '#b9c3a3', 140, 12, 90],
  ZA: [
    'South Africa',
    'Pretoria',
    'Jan Smuts',
    'Allies',
    '#cbbf94',
    250,
    22,
    60,
    'Pierre van Ryneveld',
  ],
  MX: [
    'Mexico',
    'Mexico-City',
    'Lázaro Cárdenas',
    'Neutral',
    '#c5b998',
    400,
    28,
    20,
    'Manuel Ávila Camacho',
  ],
  CT: [
    'Central America',
    'Guatemala',
    'Jorge Ubico',
    'Neutral',
    '#cdbfa2',
    120,
    8,
    25,
    'Anastasio Somoza García',
  ],
  CU: [
    'Cuba',
    'Havana',
    'Federico Laredo Brú',
    'Neutral',
    '#c9c2a4',
    90,
    8,
    35,
    'Fulgencio Batista',
  ],
  VE: [
    'Venezuela',
    'Caracas',
    'Eleazar López Contreras',
    'Neutral',
    '#d1bf97',
    70,
    12,
    15,
    'Isaías Medina Angarita',
  ],
  CO: ['Colombia', 'Bogota', 'Eduardo Santos', 'Neutral', '#c8b691', 160, 12, 20, 'General Staff'],
  PE: ['Peru', 'Lima', 'Óscar Benavides', 'Neutral', '#d4bf98', 140, 10, 5, 'Eloy Ureta'],
  BR: ['Brazil', 'Rio', 'Getúlio Vargas', 'Neutral', '#a9bf9a', 900, 45, 10, 'Eurico Gaspar Dutra'],
  AR: [
    'Argentina',
    'Buenos-Aires',
    'Roberto Ortiz',
    'Neutral',
    '#b8c8c6',
    500,
    40,
    -10,
    'General Staff',
  ],
  CL: [
    'Chile',
    'Santiago',
    'Pedro Aguirre Cerda',
    'Neutral',
    '#cbb4a0',
    150,
    14,
    5,
    'General Staff',
  ],
  LR: ['Liberia', 'Monrovia', 'Edwin Barclay', 'Neutral', '#c8c0a0', 20, 3, 20, 'Frontier Force'],
  IQ: [
    'Iraq',
    'Baghdad',
    'Nuri al-Said',
    'Neutral',
    '#d2bb92',
    120,
    10,
    10,
    'Salah al-Din al-Sabbagh',
  ],
  IR: [
    'Iran',
    'Tehran',
    'Reza Shah Pahlavi',
    'Neutral',
    '#bfc6a2',
    260,
    16,
    -5,
    'Ahmad Amir-Ahmadi',
  ],
  SA: [
    'Saudi Arabia',
    'Riyadh',
    'Ibn Saud',
    'Neutral',
    '#d6c494',
    100,
    6,
    5,
    'Faisal bin Abdulaziz',
  ],
  AF: [
    'Afghanistan',
    'Kabul',
    'Mohammed Zahir Shah',
    'Neutral',
    '#c4b59b',
    120,
    6,
    0,
    'Shah Mahmud Khan',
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
    ['Army of Africa', 'Charles Noguès', 'Algiers', 160, 'Prepared Defense'],
    ['Army of the Levant', 'Eugène Mittelhauser', 'Damascus', 80, 'Prepared Defense'],
    ['Indochina Army', 'Georges Catroux', 'Hanoi', 60, 'Harsh Terrain March'],
  ],
  GB: [
    ['Expeditionary Force', 'Alan Brooke', 'Dunkirk', 265, 'Master Coordinator'],
    ['Home Forces', 'Bernard Montgomery', 'London', 65, 'Methodical Preparation'],
    ['Northern Command', 'Harold Alexander', 'Edinburgh', 35, 'Steady Morale'],
    ['Southern Command', 'Archibald Wavell', 'Portsmouth', 32, 'Physical Recon'],
    ['Western Desert Force', 'Richard O’Connor', 'Matruh', 36, 'Mobile Warfare Specialist', true],
    ['Army of the Nile', 'Henry Maitland Wilson', 'Cairo', 55, 'Steady Morale'],
    ['Indian Army', 'Robert Cassels', 'Delhi', 205, 'Strategic Logistics'],
    ['Burma Corps', 'William Slim', 'Mandalay', 25, 'Steady Morale'],
    ['Malaya Command', 'Lionel Bond', 'Singapore', 30, 'Prepared Defense'],
    ['East Africa Force', 'Alan Cunningham', 'Nairobi', 25, 'Harsh Terrain March'],
  ],
  IT: [
    ['1st Army', 'Giovanni Messe', 'Turin', 260, 'Mobile Warfare Specialist', true],
    ['Eastern Army', 'Pietro Badoglio', 'Trieste', 230, 'High-Ground Defense'],
    ['Central Army', 'Rodolfo Graziani', 'Rome', 210, 'Harsh Terrain March'],
    ['5th Army', 'Italo Gariboldi', 'Tripoli', 90, 'Prepared Defense'],
    ['10th Army', 'Mario Berti', 'Tobruk', 100, 'Harsh Terrain March'],
    ['East Africa Command', 'Amedeo of Aosta', 'Addis-Ababa', 250, 'High-Ground Defense'],
  ],
  SU: [
    ['Belorussian Front', 'Georgy Zhukov', 'Minsk', 510, 'Deep Operations', true],
    ['Ukrainian Front', 'Konstantin Rokossovsky', 'Zhitomir', 455, 'Kessel Breaker'],
    ['Western Reserve', 'Aleksandr Vasilevsky', 'Moscow', 420, 'Strategic Logistics'],
    ['Leningrad Front', 'Ivan Konev', 'Leningrad', 365, 'Artillery Shock'],
    ['Far Eastern Front', 'Grigori Shtern', 'Khabarovsk', 420, 'Prepared Defense'],
    ['1st Army Group', 'Ivan Fedyuninsky', 'Khalkhin-Gol', 57, 'Deep Operations', true],
  ],
  US: [
    ['First Army', 'Dwight D. Eisenhower', 'Washington', 160, 'Supreme Quartermaster'],
    ['Third Army', 'George S. Patton', 'Boston', 85, 'Relentless Pursuit', true],
    ['Second Army', 'Omar Bradley', 'New-York', 110, 'Soldiers’ General'],
    ['Fourth Army', 'John L. DeWitt', 'San-Francisco', 90, 'Prepared Defense'],
    ['Hawaiian Department', 'Walter Short', 'Pearl-Harbor', 43, 'Prepared Defense'],
    ['Philippine Department', 'Douglas MacArthur', 'Manila', 110, 'Pocket Holdout'],
    ['Panama Canal Department', 'Daniel Van Voorhis', 'Panama', 28, 'Prepared Defense'],
    ['Alaska Defense Command', 'Simon B. Buckner Jr.', 'Anchorage', 22, 'Winter Forest'],
    ['1st Marine Brigade', 'Holland Smith', 'San-Diego', 30, 'Master Coordinator'],
  ],
  JP: [
    ['Kwantung Army', 'Kenkichi Ueda', 'Hsinking', 360, 'Prepared Defense'],
    ['North China Area Army', 'Hajime Sugiyama', 'Beijing', 320, 'Relentless Assault'],
    ['Central China Army', 'Toshizō Nishio', 'Nanjing', 300, 'Senior Strategist'],
    ['11th Army', 'Yasuji Okamura', 'Wuhan', 230, 'Relentless Assault'],
    ['21st Army', 'Rikichi Andō', 'Guangzhou', 120, 'Harsh Terrain March'],
    ['Korea Army', 'Kōtarō Nakamura', 'Seoul', 90, 'Prepared Defense'],
    ['Home Army', 'Tomoyuki Yamashita', 'Tokyo', 180, 'Mobile Warfare Specialist', true],
    ['Naval Landing Force', 'Isoroku Yamamoto', 'Hiroshima', 60, 'Master Coordinator'],
  ],
  CN: [
    ['Central Army', 'Chen Cheng', 'Chongqing', 300, 'Strategic Logistics'],
    ['9th War Area', 'Xue Yue', 'Changsha', 420, 'Pocket Holdout'],
    ['1st War Area', 'Wei Lihuang', 'Zhengzhou', 380, 'Prepared Defense'],
    ['5th War Area', 'Li Zongren', 'Guilin', 350, 'Counter-Stroke Tactician'],
    ['Eighth Route Army', 'Zhu De', 'Yanan', 220, 'Cavalry Screen'],
    ['Yunnan Army', 'Long Yun', 'Kunming', 150, 'High-Ground Master'],
  ],
  CA: [
    ['1st Canadian Division', 'Andrew McNaughton', 'Halifax', 60, 'Methodical Preparation'],
    ['Pacific Command', 'Kenneth Stuart', 'Vancouver', 25, 'Prepared Defense'],
  ],
  AU: [
    ['I Australian Corps', 'Thomas Blamey', 'Sydney', 80, 'Steady Morale'],
    ['Northern Force', 'Leslie Morshead', 'Darwin', 22, 'Pocket Holdout'],
    ['New Guinea Force', 'Sydney Rowell', 'Port-Moresby', 12, 'Harsh Terrain March'],
  ],
  NZ: [['2nd NZ Division', 'Bernard Freyberg', 'Wellington', 30, 'Relentless Assault']],
  NL: [
    ['National Army', 'Henri Winkelman', 'Amsterdam', 147, 'Prepared Defense'],
    ['KNIL', 'Hein ter Poorten', 'Batavia', 85, 'Harsh Terrain March'],
  ],
  BE: [
    ['National Army', 'Raoul Van Overstraeten', 'Brussels', 186, 'Prepared Defense'],
    ['Force Publique', 'Auguste Gilliaert', 'Stanleyville', 18, 'Harsh Terrain March'],
  ],
  ES: [
    ['National Army', 'Agustín Muñoz Grandes', 'Madrid', 385, 'Prepared Defense'],
    ['Army of Africa', 'Luis Orgaz Yoldi', 'Tetouan', 60, 'Harsh Terrain March'],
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
    armament:
      trait === 'Artillery Shock' || trait === 'Relentless Assault'
        ? 'guns'
        : trait === 'Static Fortification' || trait === 'Counter-Stroke Tactician'
          ? 'antitank'
          : trait === 'Kessel Breaker' || trait === 'High-Ground Master'
            ? 'engineers'
            : trait === 'Panzer Spearhead' || trait === 'Deep Operations'
              ? 'tanks'
              : undefined,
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
  registerSea(atlas.sea);
  const g: Game = {
    difficulty: rules.difficulty ?? defaults.difficulty,
    pace: rules.pace ?? defaults.pace,
    ops: operations(),
    countries: {},
    land: {},
    armies: [],
    fleets: initialFleets(atlas.provinces),
    shipyard: [],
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
    const bastion =
      p.core === 'CH' ||
      [
        'Metz',
        'Strasbourg',
        'Belfort',
        'Singapore',
        'Gibraltar',
        'Malta',
        'Manila',
        'Tobruk',
      ].includes(name);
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
              'Pearl-Harbor',
              'Manila',
              'Singapore',
              'Malta',
              'Darwin',
              'Truk',
              'Saipan',
              'Fukuoka',
              'Mukden',
              'Alexandria',
              'San-Francisco',
            ].includes(name)
          ? 1
          : 0,
      fort: bastion ? 2 : capital ? 1 : 0,
      depot: capital
        ? 2
        : [
              'Königsberg',
              'Ruhr',
              'Breslau',
              'Lyon',
              'Kiev',
              'Milan',
              'Dover',
              'Pearl-Harbor',
              'Singapore',
              'Alexandria',
              'Bombay',
              'Mukden',
              'Nanjing',
              'Khabarovsk',
              'Tripoli',
            ].includes(name)
          ? 1
          : 0,
      // Chain Home covered only the British Isles in 1939.
      radar:
        p.core === 'GB' && p.coast && (p.lat ?? 55) > 49.5 && Math.abs((p.lon ?? 0) + 4) < 7
          ? 1
          : 0,
      port: p.coast ? 1 : 0,
      refinery: ['Ruhr', 'Leipzig', 'Abadan', 'Palembang', 'Houston', 'Curacao', 'Haifa'].includes(
        name,
      )
        ? 1
        : 0,
      rocket: 0,
    };
    g.land[name] = { ...p, name, sites, owner: p.core, damage: 0, weather: 'Clear', raidUntil: 0 };
  }
  // Japan held the coast and the great river valley of China by September 1939.
  for (const name of occupiedByJapan) if (g.land[name]) g.land[name].owner = 'JP';
  const war = (a: string, b: string) => {
    if (!g.countries[a] || !g.countries[b]) return;
    g.countries[a].wars.push(b);
    g.countries[b].wars.push(a);
  };
  for (const id of ['PL', 'FR', 'GB']) war('DE', id);
  // The dominions declared war on Germany within ten days of the invasion.
  for (const id of ['AU', 'NZ', 'ZA', 'CA']) war('DE', id);
  // The Second Sino-Japanese War had been fought since July 1937.
  war('JP', 'CN');
  war('MC', 'CN');
  // Soviet forces were stationed in Mongolia under the 1936 mutual assistance pact.
  if (g.countries.SU && g.countries.MN) {
    g.countries.SU.access.push('MN');
    g.countries.SU.pact.push('MN');
    g.countries.MN.pact.push('SU');
  }
  // The Kwantung Army garrisoned Manchukuo.
  if (g.countries.JP && g.countries.MC) {
    g.countries.JP.access.push('MC');
    g.countries.MC.access.push('JP');
    g.countries.JP.pact.push('MC');
    g.countries.MC.pact.push('JP');
  }
  for (const c of Object.values(g.countries)) if (c.wars.length) c.readiness = 85;
  return g;
}

export const occupiedByJapan = [
  'Beijing',
  'Tianjin',
  'Jinan',
  'Qingdao',
  'Xuzhou',
  'Nanjing',
  'Shanghai',
  'Hangzhou',
  'Xiamen',
  'Guangzhou',
  'Wuhan',
  'Nanchang',
  'Taiyuan',
  'Hohhot',
  'Hainan',
];
