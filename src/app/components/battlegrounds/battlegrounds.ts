// The Battleground Series: illustrated campaigns of the Second World War,
// drawn on the game's own sectors. Each phase shows arrows of movement,
// territory changes and encircled forces, and each entry ends with the
// lessons a commander can apply and a drill to practise them in the game.

export type Force = 'axis' | 'allies' | 'soviet' | 'japan' | 'china' | 'finland';
export type Stroke = 'attack' | 'sea' | 'air' | 'retreat' | 'supply';
export interface Arrow {
  from: string;
  to: string;
  force: Force;
  kind?: Stroke;
  label?: string;
}
export interface Phase {
  title: string;
  date: string;
  text: string;
  arrows: Arrow[];
  /** Sectors that change hands at the end of this phase. */
  captures?: Record<string, string>;
  /** Sectors holding encircled or besieged forces. */
  pocket?: string[];
  /** Sectors held as a defensive anchor. */
  hold?: string[];
}
export interface Battleground {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  theater: 'Europe' | 'Eastern Front' | 'Africa' | 'Pacific' | 'Asia';
  /** Sector owners at the start. Keys beginning with @ apply to every sector of that core nation. */
  control?: Record<string, string>;
  phases: Phase[];
  outcome: string;
  lessons: string[];
  drill: { nation: string; steps: string[]; focus: string[] };
}

export const forceColor: Record<Force, string> = {
  axis: '#2f3539',
  allies: '#1d5a9c',
  soviet: '#b3261e',
  japan: '#c25a00',
  china: '#2a7a52',
  finland: '#3f6f8f',
};
export const forceName: Record<Force, string> = {
  axis: 'Axis',
  allies: 'Western Allies',
  soviet: 'Soviet',
  japan: 'Japanese',
  china: 'Chinese',
  finland: 'Finnish',
};

const list = (owner: string, ...names: string[]) =>
  Object.fromEntries(names.map((n) => [n, owner]));

// The German empire at its height in the east, summer 1942.
const east1942 = {
  '@PL': 'DE',
  '@LT': 'DE',
  '@LV': 'DE',
  '@EE': 'DE',
  ...list(
    'DE',
    'Minsk',
    'Vitebsk',
    'Smolensk',
    'Gomel',
    'Kiev',
    'Zhitomir',
    'Krivoy-Rog',
    'Donbas',
    'Kharkov',
    'Kursk',
    'Bryansk',
    'Pskov',
    'Novgorod',
    'Sevastopol',
  ),
  Odessa: 'RO',
  Chișinău: 'RO',
};
// Japan's conquests by mid-1942.
const pacific1942 = list(
  'JP',
  'Manila',
  'Cebu',
  'Mindanao',
  'Guam',
  'Wake',
  'Hong-Kong',
  'Singapore',
  'Kuala-Lumpur',
  'Kota-Bharu',
  'Kuching',
  'Jesselton',
  'Batavia',
  'Surabaya',
  'Palembang',
  'Medan',
  'Padang',
  'Pontianak',
  'Balikpapan',
  'Celebes',
  'Ambon',
  'Kupang',
  'Dili',
  'Hollandia',
  'Rangoon',
  'Mandalay',
  'Myitkyina',
  'Rabaul',
  'Lae',
  'Tarawa',
  'Hanoi',
  'Hue',
  'Saigon',
  'Vientiane',
  'Port-Blair',
  'Nanning',
);
const occupied1944 = {
  '@FR': 'DE',
  '@BE': 'DE',
  '@NL': 'DE',
  '@LU': 'DE',
  '@DK': 'DE',
  '@NO': 'DE',
  Corsica: 'FR',
  Algiers: 'FR',
  Oran: 'FR',
  Tunis: 'FR',
  Casablanca: 'FR',
};

export const battlegrounds: Battleground[] = [
  {
    id: 'fall-weiss',
    title: 'Fall Weiss',
    subtitle: 'The invasion of Poland',
    date: '1 September – 6 October 1939',
    theater: 'Europe',
    phases: [
      {
        title: 'Twin pincers',
        date: '1–7 September',
        text: 'Germany attacks from three sides at once. Guderian cuts the Polish Corridor to reach East Prussia while Army Group South drives on Łódź and the 14th Army takes Kraków. The Poznań Army, strong but out on a limb, is bypassed rather than attacked.',
        arrows: [
          { from: 'Pomerania', to: 'Bydgoszcz', force: 'axis', label: 'XIX Panzer Corps' },
          { from: 'Allenstein', to: 'Mława', force: 'axis', label: 'Army Group North' },
          { from: 'Breslau', to: 'Łódź', force: 'axis', label: 'Army Group South' },
          { from: 'Oppeln', to: 'Częstochowa', force: 'axis', label: '10th Army' },
          { from: 'Gleiwitz', to: 'Kraków', force: 'axis', label: '14th Army' },
        ],
        captures: list('DE', 'Bydgoszcz', 'Częstochowa', 'Katowice', 'Kraków'),
        hold: ['Poznań'],
      },
      {
        title: 'Battle of the Bzura',
        date: '8–19 September',
        text: 'Panzers reach the outskirts of Warsaw on 8 September. Kutrzeba turns the bypassed Poznań Army south into the flank of the 8th Army on the Bzura, the largest Polish counterstroke of the campaign. German reserves swing round and the attackers are themselves encircled.',
        arrows: [
          { from: 'Poznań', to: 'Łódź', force: 'allies', label: 'Kutrzeba strikes the flank' },
          { from: 'Łódź', to: 'Warsaw', force: 'axis', label: '4th Panzer Division' },
          { from: 'Mława', to: 'Warsaw', force: 'axis' },
          { from: 'Białystok', to: 'Brest', force: 'axis', label: 'Guderian swings east' },
        ],
        captures: list('DE', 'Łódź', 'Radom', 'Mława', 'Białystok', 'Brest'),
        pocket: ['Poznań'],
      },
      {
        title: 'The second front',
        date: '17 September – 6 October',
        text: 'The Red Army crosses the eastern frontier under the secret protocol of the Molotov–Ribbentrop Pact. With no line left to fall back on, Warsaw surrenders on 28 September and the last field army capitulates at Kock.',
        arrows: [
          { from: 'Minsk', to: 'Wilno', force: 'soviet', label: 'Belorussian Front' },
          { from: 'Minsk', to: 'Nowogródek', force: 'soviet' },
          { from: 'Zhitomir', to: 'Łuck', force: 'soviet', label: 'Ukrainian Front' },
          { from: 'Zhitomir', to: 'Lwów', force: 'soviet' },
        ],
        captures: {
          ...list('DE', 'Warsaw', 'Lublin', 'Poznań', 'Gdynia'),
          ...list('SU', 'Wilno', 'Nowogródek', 'Pińsk', 'Łuck', 'Lwów', 'Stanisławów'),
        },
      },
    ],
    outcome:
      'Poland falls in five weeks. Germany loses about 16,000 killed; Poland loses its army and its independence.',
    lessons: [
      'Concentrate on a few decisive axes. Three converging thrusts overloaded a defense spread along a 1,600 km frontier.',
      'An army left in a salient is a gift. Bypass it, cut its roads and let it starve rather than attacking it head-on.',
      'Every deep thrust exposes a flank. Follow armor with a reserve that can answer a counterattack like the Bzura.',
      'A second front breaks a defense faster than any single battle. Coordinate allies and timing.',
    ],
    drill: {
      nation: 'DE',
      steps: [
        'Start as Germany on Medium with the opening orders unchecked.',
        'Plans → Grand operations: Army Group South marches via Częstochowa to Łódź; 10th Army goes motorized via Kraków to Radom; set 7 days to prepare.',
        'Supply → Encirclement planner on the Poznań Army shows the sectors that cut it off. Take them before you assault it.',
        'Give the 7th Panzer Division an On contact order at Łódź so it answers any Bzura-style counterattack.',
      ],
      focus: ['Poznań', 'Warsaw', 'Kraków', 'Gdynia', 'Brest', 'Lwów'],
    },
  },
  {
    id: 'khalkhin-gol',
    title: 'Khalkhin Gol',
    subtitle: 'Zhukov on the Mongolian steppe',
    date: 'May – September 1939',
    theater: 'Asia',
    phases: [
      {
        title: 'Border war',
        date: 'May – July',
        text: 'The Kwantung Army pushes across the Khalkhin Gol river to claim the disputed frontier. The Soviet garrison is 650 km from the nearest railhead, so Zhukov spends the summer building a truck supply line that the Japanese staff believes impossible.',
        arrows: [
          { from: 'Hailar', to: 'Khalkhin-Gol', force: 'japan', label: '23rd Division' },
          {
            from: 'Chita',
            to: 'Khalkhin-Gol',
            force: 'soviet',
            kind: 'supply',
            label: '4,000 trucks from the railhead',
          },
          { from: 'Ulan-Bator', to: 'Khalkhin-Gol', force: 'soviet', kind: 'supply' },
        ],
        hold: ['Khalkhin-Gol'],
      },
      {
        title: 'Double envelopment',
        date: '20–31 August',
        text: 'With 500 tanks and three times the artillery, Zhukov pins the Japanese centre with infantry and swings armored wings round both flanks. The pocket closes in four days and the 23rd Division is destroyed.',
        arrows: [
          {
            from: 'Ulan-Bator',
            to: 'Khalkhin-Gol',
            force: 'soviet',
            label: 'Infantry pin the centre',
          },
          { from: 'Chita', to: 'Hailar', force: 'soviet', label: 'Northern armored wing' },
          { from: 'Kobdo', to: 'Khalkhin-Gol', force: 'soviet', kind: 'supply' },
        ],
        pocket: ['Khalkhin-Gol'],
      },
      {
        title: 'Japan looks south',
        date: 'September 1939 – 1941',
        text: 'A ceasefire takes effect on 16 September, the day before the Red Army enters Poland. Japan abandons the Strike North doctrine. The neutrality pact of April 1941 frees Siberian divisions for Moscow and sends Japan toward the oil of the south.',
        arrows: [
          { from: 'Shanghai', to: 'Hanoi', force: 'japan', kind: 'sea', label: 'Strike South' },
          {
            from: 'Khabarovsk',
            to: 'Moscow',
            force: 'soviet',
            kind: 'supply',
            label: 'Siberian reserves move west',
          },
        ],
      },
    ],
    outcome:
      'About 8,000 Japanese and 10,000 Soviet dead. The battle shaped the strategic direction of the Pacific war.',
    lessons: [
      'Build the supply line before the offensive. Fuel and ammunition decided the battle long before the tanks moved.',
      'Pin with infantry and envelop with armor. The pocket destroys an army that a frontal attack would only push back.',
      'A defeat on one frontier changes where an empire fights next. Watch how a neighbor’s defeat shifts every nation’s alignment.',
    ],
    drill: {
      nation: 'SU',
      steps: [
        'Start as the USSR. The 1st Army Group begins at Khalkhin-Gol and the Far Eastern Front at Khabarovsk.',
        'Industry → Production: build a Motor pool and Artillery shells, then deliver them from Army → Stores before you attack.',
        'Open Supply and read the route home from Khalkhin-Gol. Long supply chains cost readiness every day.',
        'Diplomacy shows Mongolia under a mutual assistance pact. Your armies can stand on Mongolian ground with staging access.',
      ],
      focus: ['Khalkhin-Gol', 'Hailar', 'Chita', 'Ulan-Bator', 'Qiqihar'],
    },
  },
  {
    id: 'winter-war',
    title: 'The Winter War',
    subtitle: 'Finland against the Red Army',
    date: '30 November 1939 – 13 March 1940',
    theater: 'Europe',
    phases: [
      {
        title: 'Four columns',
        date: '30 November',
        text: 'The Red Army invades on four axes, expecting to reach Helsinki in two weeks. The main blow falls on the Mannerheim Line across the Karelian Isthmus. Further north, columns try to cut Finland at its narrow waist.',
        arrows: [
          { from: 'Leningrad', to: 'Viipuri', force: 'soviet', label: '7th Army' },
          { from: 'Karelia', to: 'Oulu', force: 'soviet', label: '9th Army · cut the waist' },
          { from: 'Murmansk', to: 'Petsamo', force: 'soviet', label: '14th Army' },
        ],
        captures: list('SU', 'Petsamo'),
        hold: ['Viipuri'],
      },
      {
        title: 'Motti',
        date: 'December – January',
        text: 'Road-bound Soviet divisions stretch for kilometres through frozen forest. Finnish ski troops cut each column into isolated pockets, called motti, and destroy them one at a time at Suomussalmi and on the Raate road.',
        arrows: [
          { from: 'Tampere', to: 'Oulu', force: 'finland', label: 'Ski battalions' },
          { from: 'Helsinki', to: 'Viipuri', force: 'finland', kind: 'supply' },
        ],
        pocket: ['Oulu'],
        hold: ['Viipuri'],
      },
      {
        title: 'Breaking the line',
        date: 'February – March 1940',
        text: 'Timoshenko reorganizes and masses artillery against a narrow sector of the Mannerheim Line. It breaks on 11 February. Finland signs the Moscow Peace, ceding Karelia but keeping its independence.',
        arrows: [
          { from: 'Leningrad', to: 'Viipuri', force: 'soviet', label: 'Massed artillery' },
          { from: 'Viipuri', to: 'Helsinki', force: 'finland', kind: 'retreat' },
        ],
        captures: list('SU', 'Viipuri'),
      },
    ],
    outcome:
      'Finland loses about 25,000 dead and Karelia. Soviet losses exceed 125,000 dead, a weakness noted in Berlin.',
    lessons: [
      'Forest, marsh and blizzard multiply the defender. Movement slows by more than a quarter and exposure drains troops.',
      'Columns confined to roads can be cut and starved. Isolation does more damage than any single assault.',
      'Fortified lines fall to concentration. Mass artillery on a narrow front instead of attacking everywhere.',
    ],
    drill: {
      nation: 'FI',
      steps: [
        'Start as Finland. Mannerheim’s National Army begins at Helsinki.',
        'Move a corps to Viipuri and let it dig in. Army → Hold Front from Viipuri toward Oulu spreads corps along the frontier.',
        'Read the Weather layer. Blizzards and forests slow an attacker and cost troops without winter training.',
        'Diplomacy: sign trade agreements before the winter so stocks of grain and fuel last.',
      ],
      focus: ['Viipuri', 'Helsinki', 'Oulu', 'Leningrad', 'Petsamo', 'Karelia'],
    },
  },
  {
    id: 'weserubung',
    title: 'Weserübung',
    subtitle: 'Denmark and Norway',
    date: '9 April – 10 June 1940',
    theater: 'Europe',
    control: list('DE', '@PL'),
    phases: [
      {
        title: 'Every port at once',
        date: '9 April',
        text: 'German troops land simultaneously in Oslo, Bergen, Trondheim and Narvik, carried in warships to beat the Royal Navy. Denmark is occupied in six hours. Holding the harbors decides who can reinforce.',
        arrows: [
          { from: 'Rostock', to: 'Copenhagen', force: 'axis', kind: 'sea' },
          { from: 'Hamburg', to: 'Aarhus', force: 'axis' },
          { from: 'Hamburg', to: 'Oslo', force: 'axis', kind: 'sea' },
          { from: 'Wilhelmshaven', to: 'Bergen', force: 'axis', kind: 'sea' },
          { from: 'Wilhelmshaven', to: 'Trondheim', force: 'axis', kind: 'sea' },
          {
            from: 'Wilhelmshaven',
            to: 'Narvik',
            force: 'axis',
            kind: 'sea',
            label: 'Dietl’s mountain troops',
          },
        ],
        captures: list(
          'DE',
          'Copenhagen',
          'Aarhus',
          'Aalborg',
          'Oslo',
          'Bergen',
          'Trondheim',
          'Narvik',
        ),
      },
      {
        title: 'The race to reinforce',
        date: 'April – May',
        text: 'British and French troops land at Namsos, Åndalsnes and around Narvik. German columns push north from Oslo to relieve Trondheim, and Allied forces in central Norway are evacuated within three weeks.',
        arrows: [
          { from: 'Edinburgh', to: 'Narvik', force: 'allies', kind: 'sea' },
          { from: 'Inverness', to: 'Trondheim', force: 'allies', kind: 'sea' },
          { from: 'Oslo', to: 'Trondheim', force: 'axis', label: 'Overland relief' },
          { from: 'Oslo', to: 'Rjukan', force: 'axis' },
        ],
        captures: list('DE', 'Rjukan'),
        pocket: ['Narvik'],
      },
      {
        title: 'Evacuation',
        date: 'June',
        text: 'Allied troops retake Narvik on 28 May, but the collapse of France forces their withdrawal. Germany gains the Atlantic bases and the iron ore route from Sweden.',
        arrows: [{ from: 'Narvik', to: 'Edinburgh', force: 'allies', kind: 'retreat' }],
        captures: list('DE', 'Narvik', 'Tromsø'),
      },
    ],
    outcome:
      'Norway falls in two months. The Kriegsmarine loses half its destroyers; Germany ties down 300,000 troops for the rest of the war.',
    lessons: [
      'Seize the ports first. Every later reinforcement depends on harbors you own.',
      'Surprise and simultaneity: several small landings at once can paralyze a defender.',
      'Landings without control of the sea become evacuations. Plan the way home before you sail.',
    ],
    drill: {
      nation: 'DE',
      steps: [
        'Start as Germany. Diplomacy → Declare war on Norway, then on Denmark.',
        'Select a formation in Hamburg → Move / Attack → Transport → Oslo. Convoys need 24 fuel and two open, intact ports.',
        'Watch the Danish Straits marker near Copenhagen. Whoever holds Copenhagen controls the Baltic exit.',
        'As Britain, practise Evacuate from a Norwegian port back to a home port.',
      ],
      focus: ['Oslo', 'Bergen', 'Trondheim', 'Narvik', 'Copenhagen', 'Edinburgh'],
    },
  },
  {
    id: 'sickle-cut',
    title: 'Fall Gelb',
    subtitle: 'The sickle cut through the Ardennes',
    date: '10 May – 22 June 1940',
    theater: 'Europe',
    control: list('DE', '@PL'),
    phases: [
      {
        title: 'The bait in the north',
        date: '10–14 May',
        text: 'Army Group B invades the Netherlands and Belgium with paratroopers and armor. As planned, the best Anglo-French armies wheel north into Belgium to meet it on the Dyle line.',
        arrows: [
          { from: 'Ruhr', to: 'Amsterdam', force: 'axis', label: 'Army Group B' },
          { from: 'Cologne', to: 'Liège', force: 'axis' },
          { from: 'Lille', to: 'Brussels', force: 'allies', label: 'BEF and 1st Army advance' },
          { from: 'Dunkirk', to: 'Antwerp', force: 'allies', label: '7th Army' },
        ],
        captures: list('DE', 'Amsterdam', 'Rotterdam', 'Groningen', 'Arnhem'),
      },
      {
        title: 'Through the Ardennes',
        date: '13–20 May',
        text: 'Seven panzer divisions thread the Ardennes forest, judged impassable to armor and lightly held. Guderian crosses the Meuse at Sedan and races 300 km west to the Channel, cutting the Allied armies in Belgium off from France.',
        arrows: [
          { from: 'Cologne', to: 'Ardennes', force: 'axis', label: 'Panzer Group Kleist' },
          { from: 'Ardennes', to: 'Reims', force: 'axis', label: 'Sedan crossing' },
          { from: 'Reims', to: 'Lille', force: 'axis', label: 'Race to the sea' },
        ],
        captures: list('DE', 'Ardennes', 'Luxembourg', 'Liège', 'Brussels', 'Reims', 'Lille'),
        pocket: ['Antwerp', 'Dunkirk'],
      },
      {
        title: 'Dunkirk and the fall of France',
        date: '26 May – 22 June',
        text: 'Operation Dynamo lifts 338,000 men from Dunkirk. Germany turns south, outflanks the Maginot Line and takes Paris on 14 June. France signs an armistice at Compiègne.',
        arrows: [
          {
            from: 'Dunkirk',
            to: 'Dover',
            force: 'allies',
            kind: 'retreat',
            label: 'Operation Dynamo',
          },
          { from: 'Reims', to: 'Paris', force: 'axis' },
          { from: 'Reims', to: 'Dijon', force: 'axis', label: 'Behind the Maginot Line' },
        ],
        captures: list('DE', 'Paris', 'Antwerp', 'Dunkirk', 'Rouen', 'Dijon', 'Metz', 'Strasbourg'),
      },
    ],
    outcome: 'France falls in six weeks. The British army escapes without its equipment.',
    lessons: [
      'Show the enemy what he expects and strike where he is thin. A feint fixes reserves far from the real blow.',
      'Rough terrain that the enemy ignores is an opportunity. Check observed weak sectors in Recon.',
      'Fortifications that can be bypassed are wasted troops. Hold Front shows uncovered sectors as dashed lines.',
      'An army saved is worth more than its equipment. Evacuate before the pocket closes.',
    ],
    drill: {
      nation: 'DE',
      steps: [
        'Start as Germany. Diplomacy → Declare war on Belgium and the Netherlands to open the northern route.',
        'Plans → Grand operations: 1st Army marches via Liège to Brussels; 10th Army goes motorized via the Ardennes to Reims.',
        'Give Army Group C a Hold Front order around Saarbrücken to fix the Maginot garrisons.',
        'As Britain, select the Expeditionary Force at Dunkirk and use Evacuate to Dover when the panzers reach Lille.',
      ],
      focus: ['Amsterdam', 'Brussels', 'Ardennes', 'Reims', 'Dunkirk', 'Paris'],
    },
  },
  {
    id: 'atlantic',
    title: 'Battle of the Atlantic',
    subtitle: 'Wolfpacks, Bismarck and the convoy lifeline',
    date: 'September 1939 – May 1943',
    theater: 'Europe',
    control: {
      '@PL': 'DE',
      '@DK': 'DE',
      '@NO': 'DE',
      '@NL': 'DE',
      '@BE': 'DE',
      ...list('DE', 'Paris', 'Dunkirk', 'Rouen', 'Brest-FR', 'Nantes', 'Bordeaux'),
    },
    phases: [
      {
        title: 'Raiders and the French bases',
        date: '1939 – 1940',
        text: 'Dönitz’s U-boats and surface raiders strike Britain’s Atlantic lifelines. Once France falls, U-boat pens at Brest and Bordeaux put wolfpacks directly onto the ocean approaches to Liverpool and Gibraltar.',
        arrows: [
          {
            from: 'Wilhelmshaven',
            to: 'Liverpool',
            force: 'axis',
            kind: 'sea',
            label: 'U-Bootwaffe wolfpacks',
          },
          { from: 'Brest-FR', to: 'Gibraltar', force: 'axis', kind: 'sea' },
          {
            from: 'Halifax',
            to: 'Liverpool',
            force: 'allies',
            kind: 'supply',
            label: 'HX & SC convoys',
          },
        ],
        hold: ['Liverpool', 'Gibraltar'],
      },
      {
        title: 'Hunt for the Bismarck',
        date: 'May 1941',
        text: 'Bismarck and Prinz Eugen break out toward the Atlantic convoys and sink HMS Hood. Swordfish torpedo bombers from HMS Ark Royal cripple Bismarck’s steering, allowing the Home Fleet and Force H to sink her.',
        arrows: [
          {
            from: 'Wilhelmshaven',
            to: 'Reykjavík',
            force: 'axis',
            kind: 'sea',
            label: 'Bismarck & Prinz Eugen',
          },
          {
            from: 'Inverness',
            to: 'Brest-FR',
            force: 'allies',
            kind: 'sea',
            label: 'Home Fleet · Tovey',
          },
          {
            from: 'Gibraltar',
            to: 'Brest-FR',
            force: 'allies',
            kind: 'air',
            label: 'Force H · Ark Royal',
          },
        ],
      },
      {
        title: 'Black May and sea control',
        date: '1942 – May 1943',
        text: 'Wolfpacks raid the American coast after December 1941, but Allied destroyer escort groups, escort carriers, centimetric ASW radar and air patrols from Iceland and Northern Ireland break the U-boat offensive in May 1943.',
        arrows: [
          {
            from: 'Brest-FR',
            to: 'New-York',
            force: 'axis',
            kind: 'sea',
            label: 'Operation Drumbeat',
          },
          {
            from: 'New-York',
            to: 'Liverpool',
            force: 'allies',
            kind: 'supply',
            label: 'Escorted troopships',
          },
          {
            from: 'Halifax',
            to: 'Liverpool',
            force: 'allies',
            kind: 'sea',
            label: 'RCN & Western Approaches',
          },
          {
            from: 'Reykjavík',
            to: 'Liverpool',
            force: 'allies',
            kind: 'air',
            label: 'Closing the Mid-Atlantic Gap',
          },
        ],
        hold: ['Halifax', 'Liverpool'],
      },
    ],
    outcome:
      'Germany loses 780 U-boats; Allied convoys carry millions of troops and supplies across the Atlantic for Overlord.',
    lessons: [
      'Unescorted sea lanes starve overseas armies. Keep Destroyer Patrol fleets on vital convoy terminals.',
      'Carriers find and cripple surface raiders beyond battleship gun range.',
      'Forward naval bases multiply submarine reach. Deny Atlantic and Mediterranean harbors to raiders.',
    ],
    drill: {
      nation: 'GB',
      steps: [
        'Start as the United Kingdom. Open Navy to inspect the Home Fleet at Inverness, Western Approaches Command at Liverpool and Force H at Gibraltar.',
        'Keep Western Approaches Command on Patrol at Liverpool to shield convoys against German U-Bootwaffe raiders.',
        'Order the Home Fleet (HMS Ark Royal, HMS Hood, HMS Nelson) to Strike or Intercept Wilhelmshaven.',
        'In Naval shipyard, lay down a Destroyer flotilla at Portsmouth or Liverpool to strengthen your ASW screen.',
      ],
      focus: ['Inverness', 'Liverpool', 'Wilhelmshaven', 'Brest-FR', 'Gibraltar', 'Halifax'],
    },
  },
  {
    id: 'desert',
    title: 'The Desert War',
    subtitle: 'From Compass to El Alamein',
    date: 'December 1940 – November 1942',
    theater: 'Africa',
    phases: [
      {
        title: 'Operation Compass',
        date: 'December 1940 – February 1941',
        text: 'O’Connor’s Western Desert Force, 36,000 men, attacks an Italian army of 150,000. Swinging inland through the open desert, it destroys the 10th Army at Bardia, Tobruk and Beda Fomm.',
        arrows: [
          { from: 'Matruh', to: 'Tobruk', force: 'allies', label: 'Western Desert Force' },
          {
            from: 'Tobruk',
            to: 'Benghazi',
            force: 'allies',
            label: 'Across the desert to Beda Fomm',
          },
        ],
        captures: list('GB', 'Tobruk', 'Benghazi'),
      },
      {
        title: 'Rommel and the siege of Tobruk',
        date: 'March – November 1941',
        text: 'The Afrika Korps arrives and drives the British back to Egypt, but Tobruk holds out for 241 days. The Royal Navy feeds it by night from Alexandria, and its harbor denies the Axis a port near the front.',
        arrows: [
          { from: 'Tripoli', to: 'Sirte', force: 'axis', label: 'Afrika Korps' },
          { from: 'Sirte', to: 'Benghazi', force: 'axis' },
          { from: 'Benghazi', to: 'Matruh', force: 'axis', label: 'Bypassing Tobruk' },
          {
            from: 'Alexandria',
            to: 'Tobruk',
            force: 'allies',
            kind: 'sea',
            label: 'The Tobruk Ferry',
          },
        ],
        captures: list('IT', 'Benghazi'),
        pocket: ['Tobruk'],
      },
      {
        title: 'El Alamein',
        date: 'May – November 1942',
        text: 'Rommel takes Tobruk and reaches El Alamein, 100 km from Alexandria, at the end of a 2,000 km supply line. Malta strikes his convoys. Montgomery attacks in October between the sea and the Qattara Depression, where no flank can be turned.',
        arrows: [
          { from: 'Tobruk', to: 'Alamein', force: 'axis', label: 'Panzer Army Africa' },
          {
            from: 'Malta',
            to: 'Tripoli',
            force: 'allies',
            kind: 'air',
            label: 'Malta strikes the convoys',
          },
          { from: 'Alamein', to: 'Matruh', force: 'allies', label: '8th Army' },
          { from: 'Matruh', to: 'Tobruk', force: 'allies' },
        ],
        captures: list('GB', 'Tobruk', 'Benghazi', 'Sirte'),
        hold: ['Alamein'],
      },
    ],
    outcome:
      'After Alamein and the Torch landings, the Axis armies in Africa surrender in Tunisia in May 1943.',
    lessons: [
      'In the desert, supply range decides everything. Each advance stretches the convoy route and costs readiness.',
      'A fortified harbor behind the enemy front is a dagger. Feed it by sea and it ties down whole divisions.',
      'Choose a battlefield where the enemy cannot outflank you. Alamein had the sea on one side and impassable ground on the other.',
      'Strike the enemy’s sea lanes. Malta and the Suez Canal shaped the war in Africa as much as tanks did.',
    ],
    drill: {
      nation: 'GB',
      steps: [
        'Start as Britain. The Western Desert Force begins at Matruh, the Army of the Nile at Cairo.',
        'Diplomacy → Declare war on Italy. Select the Western Desert Force → Move / Attack Tobruk, Motorized. Read the route forecast’s supply risks.',
        'Industry → Production: a Motor pool adds supply and speed for a week. Deliver it before a long desert advance.',
        'Watch the Suez Canal and Strait of Gibraltar markers. If an enemy holds either, convoys to Egypt must sail round Africa.',
      ],
      focus: ['Tripoli', 'Benghazi', 'Tobruk', 'Alamein', 'Alexandria', 'Malta'],
    },
  },
  {
    id: 'barbarossa',
    title: 'Barbarossa',
    subtitle: 'The invasion of the Soviet Union and the Kiev pocket',
    date: '22 June – December 1941',
    theater: 'Eastern Front',
    control: {
      '@PL': 'DE',
      '@LT': 'SU',
      '@LV': 'SU',
      '@EE': 'SU',
      ...list(
        'SU',
        'Wilno',
        'Nowogródek',
        'Pińsk',
        'Łuck',
        'Lwów',
        'Stanisławów',
        'Brest',
        'Białystok',
        'Chișinău',
      ),
    },
    phases: [
      {
        title: 'Three army groups',
        date: '22 June – 9 July',
        text: 'Three million Axis soldiers attack along a 2,900 km front. Army Group Centre’s panzer groups close a vast pocket at Białystok and Minsk; 340,000 Soviet soldiers are captured.',
        arrows: [
          { from: 'Königsberg', to: 'Kaunas', force: 'axis', label: 'Army Group North' },
          { from: 'Kaunas', to: 'Riga', force: 'axis' },
          { from: 'Warsaw', to: 'Brest', force: 'axis', label: 'Army Group Centre' },
          { from: 'Brest', to: 'Minsk', force: 'axis' },
          { from: 'Lublin', to: 'Łuck', force: 'axis', label: 'Army Group South' },
        ],
        captures: list(
          'DE',
          'Brest',
          'Białystok',
          'Wilno',
          'Kaunas',
          'Riga',
          'Łuck',
          'Lwów',
          'Minsk',
        ),
        pocket: ['Minsk'],
      },
      {
        title: 'Smolensk and the turn south',
        date: 'July – August',
        text: 'Another pocket closes at Smolensk, 370 km from Moscow. Instead of continuing east, Hitler turns Guderian’s panzers south to destroy the Soviet armies defending Kiev.',
        arrows: [
          { from: 'Minsk', to: 'Smolensk', force: 'axis' },
          { from: 'Smolensk', to: 'Gomel', force: 'axis', label: 'Guderian turns south' },
          { from: 'Łuck', to: 'Zhitomir', force: 'axis', label: 'Kleist' },
          { from: 'Riga', to: 'Pskov', force: 'axis' },
        ],
        captures: list('DE', 'Smolensk', 'Vitebsk', 'Gomel', 'Zhitomir', 'Pskov'),
      },
      {
        title: 'The Kiev pocket',
        date: '25 August – 26 September',
        text: 'Guderian from the north and Kleist from the south meet 200 km east of Kiev. Stalin forbids a withdrawal and 665,000 men are captured, the largest encirclement in military history.',
        arrows: [
          { from: 'Gomel', to: 'Kiev', force: 'axis', label: 'Northern pincer' },
          { from: 'Krivoy-Rog', to: 'Kiev', force: 'axis', label: 'Southern pincer' },
        ],
        captures: list('DE', 'Krivoy-Rog', 'Kiev'),
        pocket: ['Kiev'],
      },
      {
        title: 'Typhoon stalls',
        date: 'October – December',
        text: 'The drive on Moscow bogs down in autumn mud, then freezes. Zhukov counterattacks on 5 December with fresh divisions brought 9,000 km by rail from Siberia, released by intelligence that Japan would strike south.',
        arrows: [
          { from: 'Smolensk', to: 'Bryansk', force: 'axis', label: 'Operation Typhoon' },
          { from: 'Bryansk', to: 'Tula', force: 'axis' },
          {
            from: 'Khabarovsk',
            to: 'Moscow',
            force: 'soviet',
            kind: 'supply',
            label: 'Siberian divisions by rail',
          },
          { from: 'Moscow', to: 'Smolensk', force: 'soviet', label: 'Zhukov’s counteroffensive' },
        ],
        captures: list('DE', 'Bryansk'),
        hold: ['Moscow', 'Leningrad'],
      },
    ],
    outcome:
      'The Soviet Union loses four million men in 1941 but survives. Germany is committed to a long war it cannot win.',
    lessons: [
      'Encirclement is the most destructive operation. The planner finds the smallest set of sectors that cut an army off.',
      'Space, mud and winter wear down the attacker. Mud cuts motor speed by 65% and blizzards drain troops.',
      'A strategic reserve moved by rail can turn a battle thousands of kilometres away.',
      'Forbidding a retreat turns a defeat into a catastrophe. Compare breakout time with remaining rations.',
    ],
    drill: {
      nation: 'DE',
      steps: [
        'Start as Germany. The Soviet Union is neutral; declaring war brings the whole Red Army against you.',
        'Supply → Encirclement planner: choose a Soviet army and Show ring to see the two sectors that close the pocket.',
        'Assign different armies to each objective so both wings arrive together. Fighting on either approach can delay the capture.',
        'From October, read the Weather layer before ordering motorized advances.',
      ],
      focus: ['Warsaw', 'Minsk', 'Smolensk', 'Kiev', 'Moscow', 'Leningrad'],
    },
  },
  {
    id: 'pearl-harbor',
    title: 'Pearl Harbor and the Southern Operation',
    subtitle: 'Six months of Japanese conquest',
    date: '7 December 1941 – May 1942',
    theater: 'Pacific',
    control: list('JP', 'Hanoi', 'Hue', 'Saigon', 'Vientiane', 'Nanning'),
    phases: [
      {
        title: 'Five targets in one day',
        date: '7–8 December',
        text: 'Six carriers that sailed from the Kurils strike the US Pacific Fleet at Pearl Harbor. Within hours Japanese forces land in Malaya and Thailand, bomb the Philippines from Formosa and attack Hong Kong, Guam and Wake.',
        arrows: [
          {
            from: 'Kurils',
            to: 'Pearl-Harbor',
            force: 'japan',
            kind: 'air',
            label: 'Kidō Butai · six carriers',
          },
          { from: 'Saigon', to: 'Kota-Bharu', force: 'japan', kind: 'sea', label: '25th Army' },
          { from: 'Hainan', to: 'Songkhla', force: 'japan', kind: 'sea' },
          { from: 'Taipei', to: 'Manila', force: 'japan', kind: 'air' },
          { from: 'Guangzhou', to: 'Hong-Kong', force: 'japan' },
          { from: 'Saipan', to: 'Guam', force: 'japan', kind: 'sea' },
          { from: 'Kwajalein', to: 'Wake', force: 'japan', kind: 'sea' },
        ],
        captures: list('JP', 'Guam', 'Songkhla', 'Kota-Bharu'),
      },
      {
        title: 'Malaya and the Philippines',
        date: 'December – February',
        text: 'Yamashita’s 25th Army drives 1,000 km down the Malay Peninsula in 55 days and takes Singapore, the bastion of the British Empire in Asia, with 80,000 prisoners. MacArthur’s army withdraws into the Bataan peninsula.',
        arrows: [
          { from: 'Kota-Bharu', to: 'Kuala-Lumpur', force: 'japan', label: 'Bicycle blitzkrieg' },
          { from: 'Kuala-Lumpur', to: 'Singapore', force: 'japan' },
          { from: 'Kaohsiung', to: 'Manila', force: 'japan', kind: 'sea', label: '14th Army' },
        ],
        captures: list('JP', 'Hong-Kong', 'Kuala-Lumpur', 'Singapore', 'Wake'),
        pocket: ['Manila'],
      },
      {
        title: 'The oil of the Indies',
        date: 'January – May 1942',
        text: 'With Singapore taken, the Singapore Strait is closed to the Allies. Paratroopers seize the Palembang refineries, landings take Borneo’s oil at Balikpapan, and Java falls in March. Rangoon falls and the Burma Road to China is cut.',
        arrows: [
          {
            from: 'Singapore',
            to: 'Palembang',
            force: 'japan',
            kind: 'air',
            label: 'Paratroopers',
          },
          { from: 'Mindanao', to: 'Balikpapan', force: 'japan', kind: 'sea' },
          { from: 'Balikpapan', to: 'Surabaya', force: 'japan', kind: 'sea' },
          { from: 'Palembang', to: 'Batavia', force: 'japan' },
          { from: 'Bangkok', to: 'Rangoon', force: 'japan', label: '15th Army' },
          { from: 'Truk', to: 'Rabaul', force: 'japan', kind: 'sea' },
        ],
        captures: list(
          'JP',
          'Manila',
          'Palembang',
          'Balikpapan',
          'Celebes',
          'Ambon',
          'Batavia',
          'Surabaya',
          'Medan',
          'Kuching',
          'Jesselton',
          'Rabaul',
          'Rangoon',
        ),
      },
    ],
    outcome:
      'Japan conquers the resources it went to war for, but the American carriers were at sea on 7 December.',
    lessons: [
      'Simultaneous blows across a whole theater paralyze the defender. Plan with timed arrivals so every landing lands together.',
      'Take the chokepoints. An enemy who holds Singapore closes the strait to your convoys and forces long detours.',
      'Wars are fought for resources. Oil sectors produce the fuel every motorized column and convoy burns.',
      'A strike that misses the enemy’s most important asset buys time, not victory.',
    ],
    drill: {
      nation: 'JP',
      steps: [
        'Start as Japan, on Hard if you want the computer to fight back across the Pacific.',
        'Diplomacy → Declare war on the United Kingdom and the United States. On Medium only nations you attack may counterattack.',
        'Open Navy → select 1st Air Fleet · Kidō Butai (Akagi, Kaga, Sōryū, Hiryū at Hiroshima). Rebase to Truk or Taipei, then launch a Carrier Strike on Manila or Pearl Harbor.',
        'Select the Naval Landing Force at Hiroshima → Move / Attack → Transport → Kota-Bharu, take Singapore to close the strait, and lay down IJN Yamato or Shōkaku in the shipyard.',
      ],
      focus: ['Pearl-Harbor', 'Manila', 'Singapore', 'Batavia', 'Hong-Kong', 'Rangoon'],
    },
  },
  {
    id: 'midway',
    title: 'Midway',
    subtitle: 'The turning point in the Pacific',
    date: '4–7 June 1942',
    theater: 'Pacific',
    control: pacific1942,
    phases: [
      {
        title: 'Two thrusts',
        date: 'May – June',
        text: 'Yamamoto sends four carriers to take Midway and lure the US fleet to destruction, with a diversion into the Aleutians. American codebreakers read the plan, and Nimitz positions three carriers northeast of Midway.',
        arrows: [
          { from: 'Saipan', to: 'Midway', force: 'japan', kind: 'sea', label: 'Invasion force' },
          {
            from: 'Kurils',
            to: 'Dutch-Harbor',
            force: 'japan',
            kind: 'sea',
            label: 'Aleutian diversion',
          },
          {
            from: 'Pearl-Harbor',
            to: 'Midway',
            force: 'allies',
            kind: 'sea',
            label: 'Task Forces 16 and 17',
          },
        ],
        hold: ['Midway'],
      },
      {
        title: 'Four carriers lost',
        date: '4 June',
        text: 'US dive bombers catch the Japanese carriers rearming their aircraft and sink three in six minutes, then a fourth. The invasion force turns back. Only the Aleutian islands of Attu and Kiska fall.',
        arrows: [
          { from: 'Midway', to: 'Saipan', force: 'japan', kind: 'retreat' },
          {
            from: 'Pearl-Harbor',
            to: 'Midway',
            force: 'allies',
            kind: 'air',
            label: 'Dive bombers',
          },
          { from: 'Kurils', to: 'Attu', force: 'japan', kind: 'sea' },
        ],
        captures: list('JP', 'Attu'),
      },
    ],
    outcome:
      'Japan loses four fleet carriers and its best aircrews. The initiative passes to the United States.',
    lessons: [
      'Intelligence is a weapon. Reconnaissance reveals concentrations the enemy believes are hidden.',
      'Concentrate. The Aleutian diversion drew away carriers that might have decided the battle.',
      'Distance favors the defender. Midway is 2,100 km from Pearl Harbor but 4,000 km from Japanese bases.',
    ],
    drill: {
      nation: 'US',
      steps: [
        'Start as the United States. Open Navy to inspect the U.S. Pacific Fleet (Enterprise, Lexington, Saratoga) at Pearl Harbor.',
        'Rebase or Patrol with the U.S. Pacific Fleet to Midway so carrier reconnaissance spots enemy task forces 650 km out.',
        'When at war with Japan, dispatch Carrier Strike against enemy carriers and ports beyond battleship gun range.',
        'In Naval shipyard at Pearl Harbor or New York, lay down USS Hornet or USS North Carolina to expand your task forces.',
      ],
      focus: ['Midway', 'Pearl-Harbor', 'Wake', 'Saipan', 'Dutch-Harbor', 'Attu'],
    },
  },
  {
    id: 'guadalcanal',
    title: 'Guadalcanal',
    subtitle: 'The battle for supply',
    date: 'August 1942 – February 1943',
    theater: 'Pacific',
    control: { ...pacific1942, Guadalcanal: 'JP' },
    phases: [
      {
        title: 'Landing at Lunga',
        date: '7 August 1942',
        text: 'The 1st Marine Division lands on Guadalcanal and seizes an unfinished Japanese airfield, renamed Henderson Field. It threatens the sea lane between the United States and Australia.',
        arrows: [
          {
            from: 'Noumea',
            to: 'Guadalcanal',
            force: 'allies',
            kind: 'sea',
            label: '1st Marine Division',
          },
          { from: 'Fiji', to: 'Noumea', force: 'allies', kind: 'supply' },
        ],
        captures: list('US', 'Guadalcanal'),
      },
      {
        title: 'The Tokyo Express',
        date: 'August – November',
        text: 'Henderson Field rules the surrounding sea by day. By night, Japanese destroyers run troops down the Slot from Rabaul. Seven naval battles and repeated ground assaults fail to retake the airfield.',
        arrows: [
          {
            from: 'Rabaul',
            to: 'Guadalcanal',
            force: 'japan',
            kind: 'sea',
            label: 'Night destroyer runs',
          },
          { from: 'Truk', to: 'Guadalcanal', force: 'japan', kind: 'sea' },
          {
            from: 'Noumea',
            to: 'Guadalcanal',
            force: 'allies',
            kind: 'supply',
            label: 'Convoys to Henderson Field',
          },
        ],
        hold: ['Guadalcanal'],
      },
      {
        title: 'Attrition',
        date: 'December 1942 – February 1943',
        text: 'Japan cannot replace its losses in ships, aircraft and pilots. It evacuates 10,000 starving survivors in February. Australian and American troops push along the New Guinea coast toward Lae.',
        arrows: [
          {
            from: 'Guadalcanal',
            to: 'Rabaul',
            force: 'japan',
            kind: 'retreat',
            label: 'Operation Ke',
          },
          { from: 'Port-Moresby', to: 'Lae', force: 'allies', label: 'New Guinea' },
        ],
        pocket: ['Rabaul'],
      },
    ],
    outcome:
      'Japan loses 24,000 soldiers, two-thirds of them to disease and hunger, and never regains the initiative.',
    lessons: [
      'Island campaigns are supply contests. Whoever keeps the convoys running feeds the garrison.',
      'An airfield controls the sea and sky around it. Build and protect airbases in contested regions.',
      'Attrition favors the side with industry. Compare production and reserves before committing to a long fight.',
    ],
    drill: {
      nation: 'AU',
      steps: [
        'Start as Australia. New Guinea Force begins at Port Moresby and Northern Force at Darwin.',
        'Industry → Construction: build a depot and an airbase where you expect to fight.',
        'Select Port Moresby and open Supply to see how its supply depends on the sea route to Australia.',
        'Practise Transport from Sydney to Port Moresby and back. Every convoy needs fuel.',
      ],
      focus: ['Guadalcanal', 'Rabaul', 'Port-Moresby', 'Noumea', 'Truk', 'Lae'],
    },
  },
  {
    id: 'stalingrad',
    title: 'Stalingrad',
    subtitle: 'Case Blue and Operation Uranus',
    date: 'June 1942 – February 1943',
    theater: 'Eastern Front',
    control: east1942,
    phases: [
      {
        title: 'Case Blue',
        date: 'June – August',
        text: 'Germany’s summer offensive splits in two: Army Group A drives into the Caucasus for oil while the 6th Army heads for Stalingrad on the Volga. The flanks along the Don are left to Romanian, Italian and Hungarian armies.',
        arrows: [
          { from: 'Kharkov', to: 'Voronezh', force: 'axis' },
          { from: 'Donbas', to: 'Stalingrad', force: 'axis', label: '6th Army · Paulus' },
          { from: 'Rostov', to: 'Maikop', force: 'axis', label: 'Army Group A to the oil' },
        ],
        captures: list('DE', 'Rostov', 'Kuban', 'Maikop'),
      },
      {
        title: 'Into the city',
        date: 'September – October',
        text: 'The 6th Army fights block by block. Chuikov’s 62nd Army clings to the west bank, reinforced across the Volga every night. Germany pours its best divisions into the ruins while its flanks thin out.',
        arrows: [
          { from: 'Rostov', to: 'Stalingrad', force: 'axis' },
          {
            from: 'Saratov',
            to: 'Stalingrad',
            force: 'soviet',
            kind: 'supply',
            label: 'Across the Volga by night',
          },
        ],
        hold: ['Stalingrad'],
      },
      {
        title: 'Operation Uranus',
        date: '19–23 November',
        text: 'Soviet fronts strike the weak Romanian armies north and south of the city. The pincers meet at Kalach after four days and trap about 290,000 Axis soldiers.',
        arrows: [
          { from: 'Voronezh', to: 'Stalingrad', force: 'soviet', label: 'Southwestern Front' },
          { from: 'Grozny', to: 'Stalingrad', force: 'soviet', label: 'Stalingrad Front' },
        ],
        pocket: ['Stalingrad'],
      },
      {
        title: 'Winter Storm and the airlift',
        date: 'December 1942 – 2 February 1943',
        text: 'The Luftwaffe delivers a fraction of the supplies promised. Manstein’s relief attack comes within 48 km before it is stopped, and Paulus is not allowed to break out. The 6th Army surrenders on 2 February.',
        arrows: [
          { from: 'Kuban', to: 'Stalingrad', force: 'axis', label: 'Manstein’s relief' },
          { from: 'Rostov', to: 'Stalingrad', force: 'axis', kind: 'air', label: 'Airlift' },
          { from: 'Voronezh', to: 'Rostov', force: 'soviet', label: 'Little Saturn' },
        ],
        captures: list('SU', 'Stalingrad'),
      },
    ],
    outcome:
      'About 91,000 survivors go into captivity; fewer than 6,000 return. The Wehrmacht never recovers its strength in the east.',
    lessons: [
      'Never feed your best army into a city while weak allies hold the flanks. Strike the weakest link of a coalition.',
      'An airlift buys a few days of rations, not victory. Plan the relief or breakout before the pocket closes.',
      'Time the breakout against the ration clock. Breakout doubles marching speed but abandons half the equipment.',
      'Two pincers aimed at one point behind the enemy can destroy an army that frontal attacks only wear down.',
    ],
    drill: {
      nation: 'SU',
      steps: [
        'Start as the USSR. Your fronts begin around Minsk, Zhitomir, Moscow and Leningrad.',
        'When an enemy army sits in one of your sectors, open Supply → Encirclement planner and Show ring.',
        'Issue timed orders for both pincers so they arrive together. Watch for relief columns.',
        'As the encircled side, compare outside relief, marching out and emergency breakout against the ration countdown. Air ops → Airlift adds up to three days.',
      ],
      focus: ['Stalingrad', 'Voronezh', 'Rostov', 'Saratov', 'Kuban', 'Grozny'],
    },
  },
  {
    id: 'overlord',
    title: 'Overlord',
    subtitle: 'Normandy and the liberation of France',
    date: '6 June – September 1944',
    theater: 'Europe',
    control: occupied1944,
    phases: [
      {
        title: 'Fortitude and D-Day',
        date: '6 June',
        text: 'A phantom army in Kent convinces Germany the main landing will come at the Pas-de-Calais. 156,000 men land in Normandy on the first day; the 15th Army waits near Calais for weeks.',
        arrows: [
          {
            from: 'Dover',
            to: 'Dunkirk',
            force: 'allies',
            kind: 'air',
            label: 'Phantom army · deception',
          },
          {
            from: 'Portsmouth',
            to: 'Rouen',
            force: 'allies',
            kind: 'sea',
            label: 'D-Day · Normandy beaches',
          },
          { from: 'Plymouth', to: 'Rouen', force: 'allies', kind: 'sea' },
        ],
        captures: list('GB', 'Rouen'),
        hold: ['Dunkirk'],
      },
      {
        title: 'Cobra and Falaise',
        date: 'July – August',
        text: 'After seven weeks in the hedgerows, Operation Cobra breaks the German line. Patton’s Third Army pours through the gap and swings east; the German armies in Normandy are trapped in the Falaise pocket.',
        arrows: [
          { from: 'Rouen', to: 'Nantes', force: 'allies', label: 'Patton breaks out' },
          { from: 'Nantes', to: 'Orléans', force: 'allies' },
          { from: 'Orléans', to: 'Paris', force: 'allies' },
        ],
        captures: list('US', 'Nantes', 'Orléans', 'Brest-FR'),
        pocket: ['Rouen'],
      },
      {
        title: 'Liberation',
        date: 'August – September',
        text: 'Paris rises and is liberated on 25 August. A second landing on the Riviera drives up the Rhône. Brussels and Antwerp fall in early September, but the Allies outrun their supply from the Normandy beaches.',
        arrows: [
          { from: 'Paris', to: 'Brussels', force: 'allies' },
          {
            from: 'Corsica',
            to: 'Marseille',
            force: 'allies',
            kind: 'sea',
            label: 'Operation Dragoon',
          },
          { from: 'Marseille', to: 'Lyon', force: 'allies' },
        ],
        captures: {
          ...list(
            'FR',
            'Paris',
            'Lyon',
            'Marseille',
            'Reims',
            'Lille',
            'Dijon',
            'Bordeaux',
            'Toulouse',
          ),
          ...list('BE', 'Brussels', 'Antwerp'),
        },
      },
    ],
    outcome:
      'France is liberated by September, but the Allied advance stalls on the German frontier for lack of a working port.',
    lessons: [
      'Deception pins reserves where they do no harm. Let the enemy guard the obvious target.',
      'Every invasion needs a harbor. Convoys and supply require intact, open ports.',
      'Break out with motorized forces and turn the breakthrough into an encirclement.',
      'Outrunning supply stops the fastest army. Check supply risks before each advance.',
    ],
    drill: {
      nation: 'GB',
      steps: [
        'Start as Britain. Home Forces begin at London, Southern Command at Portsmouth.',
        'Air ops → Recon over the French coast to find weakly held sectors.',
        'Select a formation at Portsmouth → Move / Attack → Transport to a hostile French harbor. The landing counts as an attack.',
        'After landing, open Supply. Until you hold a working port, supply comes by sea and storms delay it.',
      ],
      focus: ['Portsmouth', 'Rouen', 'Paris', 'Dunkirk', 'Brussels', 'Brest-FR'],
    },
  },
  {
    id: 'bagration',
    title: 'Bagration',
    subtitle: 'The destruction of Army Group Centre',
    date: '22 June – 19 August 1944',
    theater: 'Eastern Front',
    control: {
      '@PL': 'DE',
      '@LT': 'DE',
      '@LV': 'DE',
      '@EE': 'DE',
      ...list(
        'DE',
        'Minsk',
        'Vitebsk',
        'Pińsk',
        'Brest',
        'Wilno',
        'Białystok',
        'Nowogródek',
        'Łuck',
        'Lwów',
      ),
    },
    phases: [
      {
        title: 'Breakthrough on four fronts',
        date: '22–28 June',
        text: 'Three years to the day after Barbarossa, four Soviet fronts attack Belorussia. Germany expected the blow in Ukraine. Rokossovsky attacks through the Pripet Marshes, terrain thought impassable to armor.',
        arrows: [
          { from: 'Smolensk', to: 'Vitebsk', force: 'soviet', label: '1st Baltic Front' },
          { from: 'Smolensk', to: 'Minsk', force: 'soviet', label: '3rd Belorussian Front' },
          { from: 'Gomel', to: 'Pińsk', force: 'soviet', label: 'Rokossovsky through the marshes' },
          { from: 'Gomel', to: 'Minsk', force: 'soviet' },
        ],
        captures: list('SU', 'Vitebsk'),
      },
      {
        title: 'The Minsk pocket',
        date: '3 July',
        text: 'The pincers meet at Minsk, trapping 100,000 men of the 4th Army. Army Group Centre loses 28 divisions in two weeks.',
        arrows: [],
        captures: list('SU', 'Minsk', 'Pińsk'),
        pocket: ['Minsk'],
      },
      {
        title: 'To the Vistula',
        date: 'July – August',
        text: 'Mobile groups race west 500 km to the Vistula and the borders of East Prussia. The advance halts outside Warsaw as the Home Army rises in the city.',
        arrows: [
          { from: 'Minsk', to: 'Wilno', force: 'soviet' },
          { from: 'Minsk', to: 'Brest', force: 'soviet' },
          { from: 'Brest', to: 'Lublin', force: 'soviet' },
          { from: 'Wilno', to: 'Kaunas', force: 'soviet' },
        ],
        captures: list('SU', 'Wilno', 'Brest', 'Białystok', 'Lublin', 'Kaunas', 'Nowogródek'),
        hold: ['Warsaw'],
      },
    ],
    outcome: 'Germany loses about 400,000 men, its worst defeat of the war.',
    lessons: [
      'Deep operations: break through on several axes at once and exploit with mobile groups before the enemy can react.',
      'Attack where the enemy does not expect you. Some commanders move through forest and marsh without penalty.',
      'Destroying an enemy army group in a pocket matters more than any city.',
    ],
    drill: {
      nation: 'SU',
      steps: [
        'Start as the USSR. Note the Ukrainian Front’s Kessel Breaker trait: forest and marsh do not slow it.',
        'Plans → Grand operations: up to several axes, each with a waypoint and a final objective.',
        'Check Wait for my orders after each regroup to hold the line between phases.',
        'Use Run to phase end to advance the simulation until the next phase line.',
      ],
      focus: ['Vitebsk', 'Minsk', 'Pińsk', 'Brest', 'Wilno', 'Warsaw'],
    },
  },
  {
    id: 'island-hopping',
    title: 'Island Hopping',
    subtitle: 'Across the Central Pacific',
    date: 'November 1943 – June 1945',
    theater: 'Pacific',
    control: pacific1942,
    phases: [
      {
        title: 'Tarawa and the Marshalls',
        date: 'November 1943 – February 1944',
        text: 'The Central Pacific drive opens with a bloody assault on Tarawa, then takes Kwajalein in the Marshalls. Each island becomes an airfield and anchorage for the next jump.',
        arrows: [
          {
            from: 'Pearl-Harbor',
            to: 'Tarawa',
            force: 'allies',
            kind: 'sea',
            label: '2nd Marine Division',
          },
          { from: 'Tarawa', to: 'Kwajalein', force: 'allies', kind: 'sea' },
        ],
        captures: list('US', 'Tarawa', 'Kwajalein'),
      },
      {
        title: 'Bypass the fortresses',
        date: 'February – August 1944',
        text: 'Instead of assaulting Truk and Rabaul, carrier strikes wreck them and the fleet sails past. The Marianas fall, putting Tokyo within B-29 range. Bypassed garrisons wither without supply.',
        arrows: [
          {
            from: 'Kwajalein',
            to: 'Truk',
            force: 'allies',
            kind: 'air',
            label: 'Operation Hailstone',
          },
          { from: 'Kwajalein', to: 'Saipan', force: 'allies', kind: 'sea' },
          { from: 'Saipan', to: 'Guam', force: 'allies', kind: 'sea' },
        ],
        captures: list('US', 'Saipan', 'Guam'),
        pocket: ['Truk', 'Rabaul'],
      },
      {
        title: 'Iwo Jima and Okinawa',
        date: 'February – June 1945',
        text: 'Iwo Jima gives the bombers an emergency field halfway to Japan. Okinawa, 550 km from Kyushu, is the last stepping stone. B-29s from the Marianas burn Japan’s cities.',
        arrows: [
          { from: 'Saipan', to: 'Iwo-Jima', force: 'allies', kind: 'sea' },
          { from: 'Manila', to: 'Okinawa', force: 'allies', kind: 'sea' },
          { from: 'Saipan', to: 'Tokyo', force: 'allies', kind: 'air', label: 'B-29 raids' },
        ],
        captures: list('US', 'Iwo-Jima', 'Okinawa', 'Manila'),
      },
    ],
    outcome:
      'In 20 months the front moves 6,000 km closer to Japan while 100,000 Japanese troops sit cut off on bypassed islands.',
    lessons: [
      'Leapfrog strongpoints. Cut an island garrison’s sea supply and it starves without a battle.',
      'Each conquest should extend your reach. Air base range determines the next objective.',
      'Amphibious campaigns run on fuel and convoys. Watch your oil stocks before each landing.',
    ],
    drill: {
      nation: 'US',
      steps: [
        'Start as the United States. Move the 1st Marine Brigade from San Diego to Pearl Harbor across the Pacific map seam.',
        'Open Navy → dispatch the U.S. Pacific Fleet to Bombard an enemy island before your amphibious Transport arrives (+22% attack power and escorted landing).',
        'Send Pacific Submarines on Raiding missions off Truk or Formosa to starve bypassed island garrisons.',
        'Build a forward airbase and upgrade naval ports to level II so damaged carriers and battleships repair faster.',
      ],
      focus: ['Tarawa', 'Kwajalein', 'Truk', 'Saipan', 'Iwo-Jima', 'Okinawa'],
    },
  },
  {
    id: 'august-storm',
    title: 'August Storm',
    subtitle: 'The Soviet invasion of Manchuria',
    date: '9–20 August 1945',
    theater: 'Asia',
    control: {
      ...pacific1942,
      Saipan: 'US',
      Guam: 'US',
      Okinawa: 'US',
      'Iwo-Jima': 'US',
      Manila: 'US',
    },
    phases: [
      {
        title: 'Three fronts converge',
        date: '9 August',
        text: 'A million and a half Soviet troops, many moved 9,000 km from Europe on the Trans-Siberian railway, attack on three fronts. The Trans-Baikal Front crosses the Greater Khingan range, judged impassable to tanks.',
        arrows: [
          {
            from: 'Khalkhin-Gol',
            to: 'Hsinking',
            force: 'soviet',
            label: '6th Guards Tank Army over the Khingan',
          },
          { from: 'Chita', to: 'Hailar', force: 'soviet' },
          {
            from: 'Blagoveshchensk',
            to: 'Harbin',
            force: 'soviet',
            label: '2nd Far Eastern Front',
          },
          {
            from: 'Vladivostok',
            to: 'Mudanjiang',
            force: 'soviet',
            label: '1st Far Eastern Front',
          },
          { from: 'Sakhalin', to: 'Karafuto', force: 'soviet' },
        ],
        captures: list('SU', 'Hailar', 'Mudanjiang', 'Qiqihar'),
      },
      {
        title: 'Collapse',
        date: '10–20 August',
        text: 'The Kwantung Army, stripped of its best divisions for the Pacific, cannot hold a front 4,000 km long. Soviet columns take Harbin, Hsinking and Mukden, land in Korea and seize the Kurils.',
        arrows: [
          { from: 'Mudanjiang', to: 'Harbin', force: 'soviet' },
          { from: 'Hsinking', to: 'Mukden', force: 'soviet' },
          { from: 'Mukden', to: 'Dairen', force: 'soviet' },
          { from: 'Vladivostok', to: 'Hungnam', force: 'soviet', kind: 'sea' },
          { from: 'Kamchatka', to: 'Kurils', force: 'soviet', kind: 'sea' },
        ],
        captures: list(
          'SU',
          'Harbin',
          'Hsinking',
          'Mukden',
          'Jehol',
          'Dairen',
          'Karafuto',
          'Kurils',
          'Hungnam',
          'Pyongyang',
        ),
      },
    ],
    outcome:
      'Japan surrenders on 15 August. The Kwantung Army loses 80,000 killed and 600,000 prisoners.',
    lessons: [
      'A front too long to hold breaks wherever it is struck. Frontage limits how many troops can fight per approach.',
      'Converging axes from different directions overwhelm a defender who cannot shift reserves fast enough.',
      'Rail moves armies across continents. The Trans-Siberian railway turned the European war into a Far Eastern offensive.',
    ],
    drill: {
      nation: 'SU',
      steps: [
        'Start as the USSR. The Far Eastern Front begins at Khabarovsk and the 1st Army Group at Khalkhin-Gol.',
        'Scale → Across Europe and Measure show how far the Far East lies from Moscow.',
        'Move a European army east by Rail. Rail needs an intact friendly line and 20 coal.',
        'Plans → Grand operations: build converging axes from Khalkhin-Gol, Chita and Vladivostok.',
      ],
      focus: ['Khalkhin-Gol', 'Hailar', 'Harbin', 'Hsinking', 'Mukden', 'Vladivostok'],
    },
  },
];

/** Every sector a battle refers to, for framing and validation. */
export function sectorsOf(b: Battleground) {
  const names = new Set<string>(b.drill.focus);
  for (const p of b.phases) {
    for (const a of p.arrows) names.add(a.from).add(a.to);
    for (const k of [...(p.pocket ?? []), ...(p.hold ?? []), ...Object.keys(p.captures ?? {})])
      names.add(k);
  }
  return [...names];
}
