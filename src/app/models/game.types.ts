import { geodesic } from './world';
import type { SeaGrid } from '../services/sea.service';

export type Side = 'Axis' | 'Allies' | 'Neutral';
export const difficulties = ['Easy', 'Medium', 'Hard'] as const;
export type Difficulty = (typeof difficulties)[number];
export const paces = ['Long', 'Standard'] as const;
export type Pace = (typeof paces)[number];
export interface CampaignRules {
  difficulty: Difficulty;
  pace: Pace;
}
export type Resource = 'grain' | 'steel' | 'coal' | 'oil' | 'rare' | 'uranium';
export type Weather = 'Clear' | 'Storm' | 'Fog' | 'Mud' | 'Blizzard';
export type Terrain = 'plains' | 'forest' | 'hills' | 'ridge' | 'mountain' | 'marsh';
export type Installation = 'fort' | 'port' | 'depot' | 'airbase' | 'radar' | 'refinery' | 'rocket';
export type Mode =
  'March' | 'Motorized' | 'Forced' | 'Rail' | 'Transport' | 'Evacuate' | 'Breakout';
export type Mission = 'Recon' | 'Bombing' | 'Airlift' | 'Air cover' | 'V-1' | 'V-2' | 'Atomic';
export const hulls = ['Carrier', 'Battleship', 'Cruiser', 'Destroyer', 'Submarine'] as const;
export type Hull = (typeof hulls)[number];
export const navalMissions = [
  'Patrol',
  'Raiding',
  'Strike',
  'Bombard',
  'Intercept',
  'Rebase',
  'Repair',
] as const;
export type NavalMission = (typeof navalMissions)[number];
export interface Ship {
  id: string;
  name: string;
  hull: Hull;
  strength: number;
}
export interface Fleet {
  aircraft?: number;
  airPlan?: 'Strike' | 'Balanced' | 'Screen';
  raid?: CarrierRaid;
  id: string;
  nation: string;
  name: string;
  commander: string;
  base: string;
  at: string;
  mission: NavalMission;
  target?: string;
  progress?: number;
  duration?: number;
  readyAt: number;
  lastStrike?: string;
  lastBombardment?: string;
  ships: Ship[];
  sunk: number;
  auto?: boolean;
}
export interface CarrierRaid {
  launch: number;
  impact: number;
  recover: number;
  returnAt: number;
  station: number;
  bombers: number;
  escorts: number;
  through?: number;
  lost: number;
}
export interface ShipyardSlip {
  id: string;
  nation: string;
  port: string;
  name: string;
  hull: Hull;
  ic: number;
  days: number;
}
export interface NavalAction {
  phases?: string[];
  hour: number;
  at: string;
  title: string;
  attacker: string;
  defender: string;
  summary: string;
  sunk: string[];
}
export type Stance = 'Cautious' | 'Balanced' | 'Assault';
export const theaterIds = [
  'west-europe',
  'east-europe',
  'med-africa',
  'asia',
  'pacific',
  'americas',
] as const;
export type TheaterId = (typeof theaterIds)[number];
export type TheaterPosture = 'manual' | 'defend' | 'advance';
export type Kit = 'shells' | 'trucks' | 'bridges' | 'parts';
export interface Battle {
  place: string;
  retreats?: string[];
  cause?: string;
  factors?: string[];
  start: number;
  last: number;
  result: 'Engaged' | 'Won' | 'Lost' | 'Disengaged';
  attacking: boolean;
  fronts: number;
  river: string;
  conditions: string;
  forces: Combatant[];
  frontage: number;
  history: BattleSample[];
}
export interface BattleSample {
  joined?: string[];
  stance?: Stance;
  hour: number;
  share: number;
  attackers: number;
  defenders: number;
  fronts: number;
  weather?: Weather;
  attack?: BattleLine;
  defense?: BattleLine;
}
export interface BattleLine {
  committed: number;
  morale: number;
  armor: boolean;
  barrage: boolean;
}
export interface Combatant {
  breakdown?: CombatBreakdown;
  attacking: boolean;
  approach: string;
  committed: number;
  present: boolean;
  fatigue: number;
  id: string;
  name: string;
  nation: string;
  commander: string;
  initial: number;
  losses: number;
  power: number;
  morale: number;
  equipment: number;
  supply: number;
  stance: Stance;
}
export interface Contact {
  at: string;
  hour: number;
  nation: string;
  name: string;
  troops: number;
  armor: boolean;
  source: string;
}
export interface Encirclement {
  armyId: string;
  name: string;
  enemy: string;
  target: string;
  started: number;
  objectives: string[];
  closedAt?: number;
  reopenedAt?: number;
  prisoners?: number;
}
export interface AxisOrder {
  id: string;
  mode: 'March' | 'Motorized' | 'Forced';
  via: string;
  objective: string;
}
export interface GrandOperation {
  id: string;
  name: string;
  started: number;
  phase: number;
  ready: number;
  restDays: number;
  manualRelease?: boolean;
  state: 'Assembling' | 'Advancing' | 'Regrouping' | 'Awaiting orders' | 'Review' | 'Complete';
  note: string;
  axes: (AxisOrder & {
    origin: string;
    stops: string[];
    owners: string[];
    path: string[];
    name: string;
  })[];
}
export interface Operations {
  mobilization?: Muster[];
  council?: { opening: WeekSnapshot; last?: WeekReview };
  advances?: { from: string; to: string; hour: number }[];
  operations?: GrandOperation[];
  rings?: Encirclement[];
  navalActions?: NavalAction[];
  shipsSunk?: number;
  theaterAI?: Partial<Record<TheaterId, TheaterPosture>>;
  focusTheater?: TheaterId;
  autoNavy?: boolean;
  autoReinforce?: boolean;
  stores: Record<Kit, number>;
  lines: { kit: Kit; days: number }[];
  battles: Battle[];
  contacts: Record<string, Contact>;
  completed: Record<string, number>;
  tracked?: { id: string; met: boolean };
  losses: number;
  victories: number;
  defeats: number;
  captured: number;
  sorties: number;
  production: number;
  decisions: Record<string, string>;
}
export interface Muster {
  site: string;
  size: number;
  armor: boolean;
  days: number;
  duration: number;
  steel: number;
  ic: number;
}
export interface WeekSnapshot {
  hour: number;
  land: string[];
  stock: Record<Resource, number>;
  support: number;
  reserve: number;
  losses: number;
  captured: number;
  production: number;
  victories: number;
  defeats: number;
}
export interface WeekReview extends Omit<WeekSnapshot, 'land'> {
  gained: string[];
  lost: string[];
  end: number;
}
export type Priority = 'offensive' | 'defense' | 'refit';
export interface FieldHQ {
  at: string;
  priority: Priority;
  ready: number;
  lockedUntil: number;
  supply: number;
  shortage?: boolean;
}
export type Armament = 'guns' | 'antitank' | 'engineers' | 'tanks';
export interface CombatBreakdown {
  combined: number;
  trait: string;
  weapons: string;
  leadership: number;
  cohesion: number;
  condition: number;
  weaponsEffect: number;
  readiness: number;
  reserves: number;
  position: number;
  support: number;
}
export type Layer = 'Political' | 'Supply' | 'Terrain' | 'Resources' | 'Weather' | 'Recon';
export type Action =
  | 'Declare war'
  | 'Armistice'
  | 'Invite'
  | 'Pact'
  | 'Staging'
  | 'Trade'
  | 'Embargo'
  | 'Lend-lease'
  | 'Influence';
export interface Point {
  x: number;
  y: number;
}
export type Corridor = [
  length: number,
  summit: number,
  climb: number,
  descent: number,
  vertices: number[],
  elevations?: number[],
];
export interface Geography {
  heights: Record<string, number>;
  edges: Record<string, Corridor>;
  sheets: string[];
  marks?: Record<string, number[]>;
  towns: [string, number, number, number][];
  streams: [string, number, number, string][];
}
export type Arm = 'Infantry' | 'Armor' | 'Motorized' | 'Artillery' | 'Recon' | 'Engineers';
export type Echelon = 'Army' | 'Corps' | 'Division' | 'Regiment';
export interface Formation {
  code: string;
  name: string;
  level: Echelon;
  arm: Arm;
  size: number;
  children: Formation[];
}
export interface Attachment {
  parent: string;
  slot: string;
  index: number;
}
export interface Sector extends Point {
  // Oriented polylines. The empty neighbor denotes a coast or map boundary.
  boundaries?: Boundary[];
  elevation?: number;
  lon?: number;
  lat?: number;
  roads?: Record<string, Corridor>;
  crossings: Record<string, string>;
  path: string;
  links: string[];
  terrain: Terrain;
  resource: Resource;
  core: string;
  coast: boolean;
}
export type Boundary = [neighbor: string, points: number[]];
export interface Atlas {
  detail?: Geography;
  bounds?: number[];
  sea?: SeaGrid;
  provinces: Record<string, Sector>;
  outer: string;
  lakes: string;
  rivers: string;
  borders: Record<string, string>;
}
export interface Province extends Sector {
  name: string;
  owner: string;
  damage: number;
  weather: Weather;
  sites: Record<Installation, number>;
  works?: { site: Installation; remaining: number };
  raidUntil: number;
}
export interface SupplyRoad {
  path: string[];
  hours: number;
  fuel: number;
  arrival?: number;
  blocked?: string;
  stock: number;
  delivered: number;
  priority?: string;
}
export interface Country {
  trainingQueue?: Muster[];
  express?: SupplyRoad;
  headquarters?: FieldHQ;
  rebuildingUntil?: number;
  program?: { army: string; kit: Armament; ic: number; days: number };
  firstStrike?: { place: string; hour: number; method: 'Land' | 'Landing' | 'Naval' | Mission };
  capitalLostAt?: number;
  nextOffensive?: number;
  invasions: string[];
  id: string;
  name: string;
  capital: string;
  leader: string;
  side: Side;
  color: string;
  support: number;
  cadre: number;
  pows: number;
  captured: string[];
  reserve: number;
  industry: number;
  stock: Record<Resource, number>;
  daily: Record<Resource, number>;
  readiness: number;
  lean: number;
  wars: string[];
  access: string[];
  trade: string[];
  pact: string[];
  embargo: string[];
  defeated: boolean;
  diplomacyAt: number;
  wing: number;
  airReady: number;
  recruits: number;
}
export type Release = 'Timed' | 'Contact' | 'Secured';
export const assemblyLimits = [12, 24, 48] as const;
export type AssemblyLimit = (typeof assemblyLimits)[number];
export interface Schedule {
  assembly?: { required: number; limit: AssemblyLimit; until?: number; delay?: string };
  operation?: string;
  group: string;
  release: Release;
  waiting: boolean;
  issued: number;
  depart: number;
  arrival: number;
  expires: number;
  enemy?: string;
}
export type FieldOrder =
  | { kind: 'hold'; site: string }
  | { kind: 'repair'; site: string; worked: number; delay?: string }
  | {
      kind: 'advance';
      site: string;
      to: string;
      enemy: string;
      minimum: 40 | 80;
      unguarded: boolean;
      delay?: string;
    }
  | { kind: 'withdraw'; site: string; to: string; threshold: 25 | 40 | 55; finish?: number };
export interface Order {
  /** En route to an existing battle. Released on contact or when the battle ends. */
  battleStart?: number;
  after?: FieldOrder;
  followThrough?: string;
  barrageOnContact?: boolean;
  coverBaseOnContact?: string;
  deployment?: 'Hold' | 'Regroup';
  resting?: boolean;
  relief?: string;
  schedule?: Schedule;
  mode: Mode;
  path: string[];
  elapsed: number;
  progress: number;
  duration: number;
}
// A column can reach its final approach while the attack is still on hold.
export const inAssault = (o: Order | undefined) => o?.progress === 1 && !o.schedule?.waiting;
export interface Army {
  field?: FieldOrder;
  /** A reserve waits for confirmed contact. Field loads last for one day. */
  watch?: { sector: string; mode: 'March' | 'Motorized'; counter: boolean };
  fieldUntil?: number;
  armament?: Armament;
  rout?: { path: string[]; morale: number; hour: number };
  auto?: boolean;
  front?: string[];
  post?: string;
  formation: Formation;
  attachment?: Attachment;
  intent?: string;
  stance: Stance;
  experience: number;
  bridgeUntil: number;
  truckUntil: number;
  coverUntil: number;
  losses: number;
  victories: number;
  id: string;
  nation: string;
  name: string;
  commander: string;
  trait: string;
  armor: boolean;
  at: string;
  troops: number;
  strength: number;
  morale: number;
  fatigue: number;
  supply: number;
  equipment: number;
  hunger: number;
  pocket: number;
  rationHour?: number;
  reserveDays: number;
  dug: number;
  assembling: number;
  training: number;
  order?: Order;
  fighting: boolean;
  supportUntil: number;
  chain: string[];
  captor?: string;
}
export interface Dispatch {
  armyId?: string;
  hour: number;
  message: string;
  urgent: boolean;
}
export interface Game extends CampaignRules {
  ops: Operations;
  countries: Record<string, Country>;
  land: Record<string, Province>;
  armies: Army[];
  fleets: Fleet[];
  shipyard: ShipyardSlip[];
  player: string;
  hour: number;
  log: Dispatch[];
  sightings: Record<string, number>;
  outcome: string;
  seed: number;
}
export const height = { plains: 0, marsh: 0, forest: 1, hills: 2, ridge: 3, mountain: 4 };
export const clamp = (n: number, max = 100) => Math.max(0, Math.min(max, n));
/** Ground distance in kilometres between two map positions. */
export const km = (a: Point, b: Point) => geodesic(a, b);
/** Straight-line distance in map units or screen pixels, for drawing only. */
export const span = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const now = (g: Game) => new Date(Date.UTC(1939, 8, 1, 6 + g.hour));
export const dateCode = (g: Game) => {
  const d = now(g);
  return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1;
};
export const armyOf = (g: Game, id: string) => g.armies.filter((a) => a.nation === id);
export const fleetsOf = (g: Game, id: string) =>
  (g.fleets ?? []).filter((f) => f.nation === id && f.ships.length > 0);
export const atWar = (g: Game, a: string, b: string) => g.countries[a].wars.includes(b);
export const allied = (g: Game, a: string, b: string) =>
  a === b || (g.countries[a].side !== 'Neutral' && g.countries[a].side === g.countries[b].side);
export const friendly = (g: Game, a: string, b: string) =>
  allied(g, a, b) || g.countries[a].access.includes(b);
export function report(g: Game, message: string, urgent = false, armyId?: string) {
  g.log.unshift({ hour: g.hour, message, urgent, armyId });
  g.log.length = Math.min(100, g.log.length);
}
export function chance(g: Game) {
  g.seed = (Math.imul(1664525, g.seed) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
export const wolf = (g: Game) =>
  dateCode(g) >= 194106 && g.land['Rastenburg'].owner === 'DE' && !g.countries['DE'].defeated;
export const tech = [
  [193909, 'Early armor, piston aircraft and rail logistics'],
  [194005, 'British radar network and Spitfire Mk II'],
  [194009, 'Soviet T-34 and KV-1 armor'],
  [194101, 'Panzer IV upgrades, synthetic fuel and heavy bombers'],
  [194106, 'Wolf’s Lair headquarters in Rastenburg'],
  [194208, 'Tiger I, M4 Sherman, centimetric ASW radar and fast carriers'],
  [194307, 'Panther tanks, rapid airfields and motor supply'],
  [194406, 'V-1 flying bomb and Me 262 jet fighter'],
  [194409, 'V-2 ballistic rocket and late heavy armor'],
  [194507, 'US and German atomic weapons'],
  [194908, 'Soviet atomic weapons · final technology'],
] as const;
