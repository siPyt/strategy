export type DemoKind =
  | 'setup'
  | 'flank'
  | 'combined'
  | 'move'
  | 'encircle'
  | 'operations'
  | 'front'
  | 'navy'
  | 'straits'
  | 'air'
  | 'industry'
  | 'echelons'
  | 'morale'
  | 'campaign';

export interface DemoScene {
  label: string;
  caption: string;
  uiButton: string;
  clickAt: number; // 0..1 normalized scene time when the cursor clicks the UI button
  cursorFrom: [number, number]; // normalized 0..1 canvas coordinates
  cursorTo: [number, number];
}

export interface DemoSpec {
  kind: DemoKind;
  badge: string;
  durationMs: number;
  scenes: DemoScene[];
}

const catalog: Record<DemoKind, DemoSpec> = {
  setup: {
    kind: 'setup',
    badge: 'Tactical Demo · First Campaign Setup & Briefing',
    durationMs: 4300,
    scenes: [
      {
        label: '1 · Germany · Easy & Long',
        caption:
          'Open Campaign → Choose nation. Pick Germany on Easy difficulty and Long pacing so opponents defend while you learn.',
        uiButton: 'Germany · Easy / Long',
        clickAt: 0.28,
        cursorFrom: [0.25, 0.42],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Start paused (no orders)',
        caption:
          'Leave "Start with five invasion orders" unchecked and click Start campaign. Keep the clock paused at 06:00 while planning.',
        uiButton: 'Start campaign (Paused)',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Check Briefing objectives',
        caption:
          'Open Briefing to inspect your objectives and locate Army Group South (Breslau) and 10th Army (Gleiwitz) facing Katowice.',
        uiButton: 'Open Briefing',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  flank: {
    kind: 'flank',
    badge: 'Tactical Demo · Frontage & 2-Army Flanking',
    durationMs: 4400,
    scenes: [
      {
        label: '1 · Single-road bottleneck',
        caption:
          'One 420k army on a single hills road can only commit 130k troops (0.68:1 odds). Excess troops wait behind.',
        uiButton: 'Move / Attack → Poznań',
        clickAt: 0.28,
        cursorFrom: [0.18, 0.68],
        cursorTo: [0.8, 0.26],
      },
      {
        label: '2 · Open a 2nd front',
        caption:
          'Click Coordinate flank to bring a 2nd army from another neighboring sector (+35% flank power & wider frontage).',
        uiButton: 'Coordinate flank (+35%)',
        clickAt: 0.3,
        cursorFrom: [0.76, 0.28],
        cursorTo: [0.8, 0.44],
      },
      {
        label: '3 · Assault & breakthrough',
        caption:
          'Toggle Assault +20%. Converging fire overwhelms defender morale (<15%), forcing a retreat and capturing the sector.',
        uiButton: 'Assault +20%',
        clickAt: 0.25,
        cursorFrom: [0.8, 0.44],
        cursorTo: [0.8, 0.62],
      },
    ],
  },
  combined: {
    kind: 'combined',
    badge: 'Tactical Demo · Combined Arms Multipliers',
    durationMs: 4300,
    scenes: [
      {
        label: '1 · River & fort penalty',
        caption:
          'Attacking across a river into fortifications cuts firepower by 22% and boosts defenders (+37%).',
        uiButton: 'Inspect Tactical Card',
        clickAt: 0.3,
        cursorFrom: [0.22, 0.62],
        cursorTo: [0.79, 0.25],
      },
      {
        label: '2 · Pontoons & artillery',
        caption:
          'Click Pontoon train to cancel the −22% river crossing, then fire Artillery shells for +25% firepower.',
        uiButton: 'Artillery shells (+25%)',
        clickAt: 0.32,
        cursorFrom: [0.79, 0.25],
        cursorTo: [0.79, 0.44],
      },
      {
        label: '3 · Air & shore gunfire',
        caption:
          'Add Level II Airbase Bombing and offshore Battleship Bombardment (+22%) to turn 0.72:1 into 1.85:1!',
        uiButton: 'Shore bombardment (+22%)',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.44],
        cursorTo: [0.79, 0.62],
      },
    ],
  },
  move: {
    kind: 'move',
    badge: 'Tactical Demo · Movement Modes & Preview',
    durationMs: 4200,
    scenes: [
      {
        label: '1 · Select & preview route',
        caption:
          'Click a friendly counter, choose Move / Attack and select a destination to inspect arrival time, elevation and supply.',
        uiButton: 'Move / Attack',
        clickAt: 0.3,
        cursorFrom: [0.2, 0.55],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Compare travel modes',
        caption:
          'March walks at 22 km/day; Motorized drives at 68 km/day using fuel; Rail redeploys fast over intact friendly tracks.',
        uiButton: 'Motorized · 68 km/day',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Issue & advance clock',
        caption:
          'Click Issue order and unpause (Space or 1×/2×). Your column advances along the corridor and seizes the objective.',
        uiButton: 'Issue motorized order',
        clickAt: 0.24,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  encircle: {
    kind: 'encircle',
    badge: 'Tactical Demo · Pocket Encirclement & Supply Cut',
    durationMs: 4500,
    scenes: [
      {
        label: '1 · Spot supply bottleneck',
        caption:
          'Open Supply → Encirclement planner and click Show ring. Gold sectors mark the roads keeping the enemy supplied.',
        uiButton: 'Supply → Show ring',
        clickAt: 0.28,
        cursorFrom: [0.35, 0.72],
        cursorTo: [0.79, 0.27],
      },
      {
        label: '2 · Synchronized pincers',
        caption:
          'Send two separate armies to seize Częstochowa and Kraków together, severing every road to the enemy base.',
        uiButton: 'Issue 2 timed orders',
        clickAt: 0.26,
        cursorFrom: [0.79, 0.27],
        cursorTo: [0.79, 0.46],
      },
      {
        label: '3 · Isolation & surrender',
        caption:
          'A red ring marks 0% supply (−65% combat power). Once pocket rations tick down to 0d, the trapped army surrenders!',
        uiButton: 'Hold pocket guards',
        clickAt: 0.3,
        cursorFrom: [0.79, 0.46],
        cursorTo: [0.44, 0.48],
      },
    ],
  },
  operations: {
    kind: 'operations',
    badge: 'Tactical Demo · Synchronized Multi-Phase Operations',
    durationMs: 4400,
    scenes: [
      {
        label: '1 · Plot parallel axes',
        caption:
          'In Plans → Grand operations, assign each army a waypoint (Phase 1) and deep objective (Phase 2).',
        uiButton: 'Plans → Preview axes',
        clickAt: 0.28,
        cursorFrom: [0.24, 0.64],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Timed arrival',
        caption:
          'The slower foot army marches first while the fast motorized wing waits in blue so both strike Phase 1 together.',
        uiButton: 'Run to phase end (24×)',
        clickAt: 0.25,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Regroup & release Phase 2',
        caption:
          'Both wings rest and resupply on the phase line, then advance together onto Łódź and Radom on your command.',
        uiButton: 'Release next phase',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  front: {
    kind: 'front',
    badge: 'Tactical Demo · Hold Front & Entrenchment',
    durationMs: 4300,
    scenes: [
      {
        label: '1 · Select frontier stretch',
        caption:
          'Select a supplied parent army at rest and open Hold Front. Pick the first and last frontier sectors to cover.',
        uiButton: 'Army → Hold Front',
        clickAt: 0.28,
        cursorFrom: [0.22, 0.56],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Deploy corps & dig in',
        caption:
          'Click Deploy front. Corps split off, march to each post and build Entrenchment 1→5 (+30% defense), closing thin gaps.',
        uiButton: 'Deploy front',
        clickAt: 0.26,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Repel attack & regroup',
        caption:
          'Set Cautious (+12% defense) to hold the fortified line, or click Regroup to recall detached corps back to HQ.',
        uiButton: 'Cautious +12% def',
        clickAt: 0.3,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.62],
      },
    ],
  },
  navy: {
    kind: 'navy',
    badge: 'Tactical Demo · Carriers, Wolfpacks & Shipyards',
    durationMs: 4500,
    scenes: [
      {
        label: '1 · Carrier air strike',
        caption:
          'Open Navy, select a Carrier Task Force (CV) and dispatch Strike to hit enemy fleets and harbors beyond gun range.',
        uiButton: 'Navy → Dispatch Strike',
        clickAt: 0.26,
        cursorFrom: [0.2, 0.52],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Wolfpacks vs ASW escorts',
        caption:
          'U-boat Raiding cuts enemy convoy supply (−35%) until Destroyer Patrol escorts hunt the submarines with sonar & depth charges.',
        uiButton: 'Patrol · ASW Escort',
        clickAt: 0.3,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Shipyard & bombardment',
        caption:
          'Lay down new Carriers & Battleships in Naval shipyard, and use Bombard (+22%) to support amphibious landings.',
        uiButton: 'Lay down Battleship',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  straits: {
    kind: 'straits',
    badge: 'Tactical Demo · Global Sea Lanes, Straits & Landings',
    durationMs: 4400,
    scenes: [
      {
        label: '1 · Controlling a strait',
        caption:
          'Seven diamond chokepoints (Gibraltar, Suez, Panama, Singapore…) stay open to allies and seal shut to enemies!',
        uiButton: 'Capture Gibraltar',
        clickAt: 0.3,
        cursorFrom: [0.26, 0.48],
        cursorTo: [0.42, 0.5],
      },
      {
        label: '2 · Escorted landing',
        caption:
          'Station a Fleet offshore first (85% landing power + 22% gunfire), then send an army via Move / Attack → Transport.',
        uiButton: 'Transport · 24 fuel',
        clickAt: 0.28,
        cursorFrom: [0.42, 0.5],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Seam-wrapped globe',
        caption:
          'Pan continuously across the 141°W Pacific seam from San Francisco and Pearl Harbor to Midway, Manila and Tokyo.',
        uiButton: 'Rebase → Pearl Harbor',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  air: {
    kind: 'air',
    badge: 'Tactical Demo · Air Recon, Bombing & Fighter Cover',
    durationMs: 4300,
    scenes: [
      {
        label: '1 · Recon lifts fog of war',
        caption:
          'Choose Air ops → Recon and click a target inside the dashed range circle to reveal hidden defenders for 72 hours.',
        uiButton: 'Launch Recon · 12 fuel',
        clickAt: 0.26,
        cursorFrom: [0.22, 0.58],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Level II bombing strike',
        caption:
          'From a Level II+ airbase, Bombing damages enemy depots/ports, cuts troop strength and lowers defender morale.',
        uiButton: 'Launch Bombing',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Fighter air cover',
        caption:
          'Assign Air cover over your attacking or defending army for +15% combat firepower in clear skies.',
        uiButton: 'Launch Air cover (+15%)',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  industry: {
    kind: 'industry',
    badge: 'Tactical Demo · Industry, Recruiting & Reinforcing',
    durationMs: 4300,
    scenes: [
      {
        label: '1 · Build depots & airbases',
        caption:
          'Open Industry, pick a controlled sector and build a Depot or Airbase (12 IC & 500 engineers) to boost supply & range.',
        uiButton: 'Build Supply depot',
        clickAt: 0.28,
        cursorFrom: [0.28, 0.52],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Raise a new corps',
        caption:
          'With your capital held, 50k reserves, 90 steel and 15 free IC, click Raise reserves to form a new Corps.',
        uiButton: 'Raise reserves · 50k',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Reinforce damaged armies',
        caption:
          'Halt a battered army in >=40% supply outside combat and click Reinforce (20 steel · 7d) to restore up to 30k troops.',
        uiButton: 'Reinforce · +30k troops',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  echelons: {
    kind: 'echelons',
    badge: 'Tactical Demo · Command Hierarchy, Detach & Scale',
    durationMs: 4300,
    scenes: [
      {
        label: '1 · Zoom into subunits',
        caption:
          'Double-click an Army or pick Corps (4×), Division (8×) or Regiment (16×) above the map to inspect its command tree.',
        uiButton: 'Show Division (XX)',
        clickAt: 0.28,
        cursorFrom: [0.32, 0.48],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Detach independent unit',
        caption:
          'Halt the parent army, pick a Division or Corps and click Detach for independent orders to guard a flank or road.',
        uiButton: 'Detach subunit',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Measure theater scale',
        caption:
          'Click Scale (R) to view 1,000-troop gold blocks and compare foot vs truck travel days across any two cities.',
        uiButton: 'Theater scale (R)',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  morale: {
    kind: 'morale',
    badge: 'Tactical Demo · Morale, Halting Early & Recovery',
    durationMs: 4300,
    scenes: [
      {
        label: '1 · Watch combat morale',
        caption:
          'Fighting against bad odds drains morale and raises fatigue (>75% fatigue cuts combat power by 40%).',
        uiButton: 'Check tug-of-war bar',
        clickAt: 0.3,
        cursorFrom: [0.3, 0.5],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Halt before 15% rout',
        caption:
          'Click Halt before morale hits 15% to stop safely in your approach sector instead of breaking and routing two sectors back!',
        uiButton: 'Halt attack safely',
        clickAt: 0.26,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Rest & resupply',
        caption:
          'Halted in >=40% supply with grain in stock, your army sheds 12% fatigue and regains +5% morale every day.',
        uiButton: 'Dig in & rest',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
  campaign: {
    kind: 'campaign',
    badge: 'Tactical Demo · Time Controls, Diplomacy & Victory',
    durationMs: 4300,
    scenes: [
      {
        label: '1 · Pause, plan & step time',
        caption:
          'Give orders while Paused (Space), step +1h (.) or +1d (Shift+.), and let urgent contact alerts pause the clock for you.',
        uiButton: 'Pause / +1h step',
        clickAt: 0.26,
        cursorFrom: [0.3, 0.3],
        cursorTo: [0.79, 0.26],
      },
      {
        label: '2 · Diplomacy & coalitions',
        caption:
          'Use Influence, Lend-lease and Staging rights on neutrals, or Declare war when your armies are positioned on the border.',
        uiButton: 'Diplomacy → Staging',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.26],
        cursorTo: [0.79, 0.45],
      },
      {
        label: '3 · Capital & Battlegrounds',
        caption:
          'Capture the enemy capital and break war support (<=15%) for victory—or press B anytime to study 16 WWII Battlegrounds!',
        uiButton: 'Battlegrounds (B)',
        clickAt: 0.28,
        cursorFrom: [0.79, 0.45],
        cursorTo: [0.79, 0.63],
      },
    ],
  },
};

const topicMap: Record<string, DemoKind> = {
  council: 'campaign',
  'field-orders': 'operations',
  'enemy-reserves': 'front',
  'supply-roads': 'front',
  mobilization: 'industry',
  commanders: 'combined',
  'flight-deck': 'navy',
  // Combat
  'how-to-fight': 'flank',
  battle: 'flank',
  'combined-arms': 'combined',
  stores: 'combined',
  defend: 'front',
  // First campaign & operations
  first: 'setup',
  orient: 'echelons',
  exercise: 'operations',
  wait: 'operations',
  consolidate: 'encircle',
  grand: 'operations',
  plans: 'operations',
  // Movement & orders
  move: 'move',
  travel: 'move',
  halt: 'morale',
  ports: 'straits',
  // Armies & map
  'hold-front': 'front',
  split: 'echelons',
  map: 'echelons',
  scale: 'echelons',
  starting: 'echelons',
  // Supply & morale
  encirclement: 'encircle',
  supply: 'encircle',
  risks: 'encircle',
  morale: 'morale',
  // Naval & world
  navy: 'navy',
  navies: 'navy',
  straits: 'straits',
  world: 'straits',
  pacific: 'navy',
  empires: 'straits',
  powers: 'campaign',
  battlegrounds: 'campaign',
  // Air
  air: 'air',
  recon: 'air',
  tech: 'air',
  // Industry
  raise: 'industry',
  reinforce: 'industry',
  training: 'industry',
  ic: 'industry',
  resources: 'industry',
  build: 'industry',
  // Campaign & diplomacy
  maneuvers: 'flank',
  rules: 'campaign',
  theaters: 'operations',
  difficulty: 'campaign',
  victory: 'campaign',
  clock: 'campaign',
  save: 'campaign',
  peace: 'campaign',
  allies: 'campaign',
};

const navalCountries = new Set(['US', 'JP', 'GB', 'IT', 'FR', 'CA', 'AU', 'NZ', 'NL']);
const armorCountries = new Set(['DE', 'SU']);
const straitCountries = new Set(['ES', 'PT', 'TR', 'DK', 'EG', 'PA', 'NO', 'GR']);

export function demoForTopic(id: string): DemoSpec | undefined {
  const kind = topicMap[id];
  if (kind) return catalog[kind];
  if (id.startsWith('start-')) {
    const code = id.slice(6);
    if (navalCountries.has(code)) return catalog.navy;
    if (armorCountries.has(code)) return catalog.flank;
    if (straitCountries.has(code)) return catalog.straits;
    return catalog.front;
  }
  return undefined;
}

export function allDemoSpecs(): DemoSpec[] {
  return Object.values(catalog);
}

export interface IntroChapter {
  id: string;
  short: string;
  title: string;
  topicId: string;
  summary: string;
  takeaways: string[];
}

export const introChapters: IntroChapter[] = [
  {
    id: 'goal',
    short: '1 · Goal & Clock',
    title: '1 · Pause freely, control time & win the war',
    topicId: 'rules',
    summary:
      'The campaign starts paused on 1 September 1939. Take all the time you want to inspect the map and issue orders before unpausing.',
    takeaways: [
      'Space pauses/resumes; 1×, 2×, 5×, 24× set speed; +1h and +1d step hour or day.',
      'Urgent battle alerts pause the clock automatically (click Resume right in the alert).',
      'Capture enemy capitals and reduce war support to ≤15% (or eliminate their armies) to win.',
    ],
  },
  {
    id: 'move',
    short: '2 · Move & Preview',
    title: '2 · Move armies on land or sea & preview every attack',
    topicId: 'move',
    summary:
      'Select any friendly counter, click Move / Attack, and click a destination sector on the map to see arrival time, supply and combat odds before committing.',
    takeaways: [
      'March walks (22 km/d); Motorized drives fast (68 km/d, uses fuel); Rail redeploys over friendly tracks.',
      'Clicking across water between two open ports automatically previews naval Transport (24 fuel).',
      'Right-clicking a nearby land sector issues a quick order immediately.',
    ],
  },
  {
    id: 'combat',
    short: '3 · Win Battles',
    title: '3 · Flank from 2 directions & stack combined arms',
    topicId: 'how-to-fight',
    summary:
      'Single roads cap how many troops can fire at once (Frontage). Winning tough battles comes from attacking from two sectors and stacking support.',
    takeaways: [
      'Click Coordinate flank on the preview to attack from a 2nd sector (+35% power, +35% frontage, 1.5× morale shock).',
      'Use one-click tactical buttons: Artillery shells (+25%), Pontoon bridges, Air bombing/cover (+15%) & Shore gunfire (+22%).',
      'Switch to Assault +20% to break defenders—or click Halt before 15% morale so your army stops safely instead of routing!',
    ],
  },
  {
    id: 'supply',
    short: '4 · Supply & Pockets',
    title: '4 · Guard supply lines, Hold Front & encircle enemies',
    topicId: 'encirclement',
    summary:
      'Every army traces supply over friendly roads, rails or sea convoys back to your capital. Cut an enemy’s roads and they starve and surrender.',
    takeaways: [
      'Use Army → Hold Front to spread corps along a border and Dig in (+30% defense at level 5).',
      'Open Supply → Encirclement planner and click Show ring to pinch off enemy supply bottlenecks.',
      'Isolated armies at 0% supply fight at −65% power and surrender once pocket rations hit 0 days.',
    ],
  },
  {
    id: 'navy',
    short: '5 · Navy & Straits',
    title: '5 · Command carriers, battleships, U-boats & world straits',
    topicId: 'navy',
    summary:
      'Open Navy (or click any ⚓ fleet badge) to rule the Atlantic, Mediterranean and Pacific across a seam-wrapped world map.',
    takeaways: [
      'Carrier Strike hits fleets/ports beyond gun range; Bombard (+22%) & Patrol escort amphibious landings.',
      'U-boat Raiding cuts enemy convoy supply (−35%) until hunted by ASW Destroyer Patrols.',
      'Capture the 7 diamond straits (Gibraltar, Suez, Panama, Singapore…) to seal sea lanes to enemies, and build warships in Shipyards.',
    ],
  },
  {
    id: 'industry',
    short: '6 · Industry & Air',
    title: '6 · Build bases, raise new armies & fly air missions',
    topicId: 'raise',
    summary:
      'Turn industrial capacity (IC), steel, fuel and manpower into new corps, forward airbases/depots, support equipment and air superiority.',
    takeaways: [
      'Industry → Raise reserves forms a new 50k Corps at your capital; Reinforce restores battered armies.',
      'Production manufactures Artillery shells, Pontoon trains, Motor pools & Field workshops.',
      'Air ops flies Recon (lifts fog of war for 72h), Bombing (Lv. II+ airbase), Air cover (+15%) and pocket Airlifts.',
    ],
  },
  {
    id: 'diplomacy',
    short: '7 · Diplomacy & Plans',
    title: '7 · Declare war, synchronize Grand Operations & run drills',
    topicId: 'grand',
    summary:
      'Playing a neutral power like the United States? Use Diplomacy (or click any foreign sector) to enter the war, coordinate multi-army plans, or study historical battles.',
    takeaways: [
      'Click any neutral sector (or Diplomacy) to Declare war, gain Allies, Trade or request Staging rights.',
      'Too many fronts across the globe? Click Theater AI → Focus one theater so AI Staff defends & patrols the rest (press T to jump theaters, N for Next action).',
      'Open Plans → Grand operations for multi-army phase lines, press B for 16 historical Battlegrounds, or press F1 anytime!',
    ],
  },
];
