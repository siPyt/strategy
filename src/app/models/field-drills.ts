// Short exercises use the September simulation with a staged local front.
// Units here are suggestions. The player can complete a task with another command.
export type DrillOrder =
  | {
      kind: 'Secure' | 'Dig in';
      mode: 'Motorized' | 'Transport' | 'Rail';
      unit: string;
      place: string;
    }
  | { kind: 'Strike' | 'Rebase' | 'Patrol' | 'Bombard'; unit: string; place: string };

export interface DrillPlan {
  days: [gold: number, silver: number, deadline: number];
  orders: [DrillOrder, DrillOrder];
  advice: string;
  enemy?: string;
  control?: Record<string, string[]>;
  deploy?: Record<string, string>;
  /** Local defenders, in thousands of troops. */
  garrison?: Record<string, number>;
}

const advance = (unit: string, place: string): DrillOrder => ({
  kind: 'Secure',
  unit,
  place,
  mode: 'Motorized',
});
const land = (unit: string, place: string): DrillOrder => ({
  kind: 'Secure',
  unit,
  place,
  mode: 'Transport',
});

const east = ['Białystok', 'Nowogródek', 'Wilno'];
export const drills: Record<string, DrillPlan> = {
  'fall-weiss': {
    days: [4, 7, 12],
    orders: [advance('DE0', 'Częstochowa'), advance('DE2', 'Gdynia')],
    advice:
      'Bypass the army at Poznań. Send armor north from Pomerania while Army Group South pushes east from Breslau. Issue both orders before starting the clock.',
  },
  'khalkhin-gol': {
    days: [8, 11, 18],
    orders: [
      { kind: 'Dig in', unit: 'SU5', place: 'Khalkhin-Gol', mode: 'Motorized' },
      advance('SU4', 'Hailar'),
    ],
    advice:
      'Anchor the river line with the 1st Army Group. Send the Far Eastern Front from Chita around the northern flank. A motor pool helps on the long approach.',
    enemy: 'MC',
    deploy: { SU4: 'Chita' },
  },
  'winter-war': {
    days: [6, 9, 14],
    orders: [
      { kind: 'Dig in', unit: 'FI0', place: 'Viipuri', mode: 'Rail' },
      { kind: 'Dig in', unit: 'FI0/I', place: 'Oulu', mode: 'Motorized' },
    ],
    advice:
      'The first corps is detached at Tampere. Send it north while the main army moves east. Use Dig in after each arrival, then wait for the next morning to deepen both positions.',
    enemy: 'SU',
  },
  weserubung: {
    days: [10, 13, 18],
    orders: [land('DE0', 'Bergen'), land('DE3', 'Trondheim')],
    advice:
      'Two transports can sail at once from Hamburg and Rostock. Seize the western ports before the defenders at Oslo can reinforce them. Storms can delay the crossing.',
    enemy: 'NO',
    deploy: { DE0: 'Hamburg', DE3: 'Rostock' },
  },
  'sickle-cut': {
    days: [10, 14, 20],
    orders: [advance('DE6', 'Liège'), advance('DE3', 'Ardennes')],
    advice:
      'Split the advance from Cologne. The northern thrust draws attention away from the wooded southern road. If the defense stiffens, bring up Army Group C from Saarbrücken.',
    enemy: 'BE',
    garrison: { Liège: 45 },
    deploy: { DE6: 'Cologne', DE3: 'Cologne' },
  },
  atlantic: {
    days: [2, 4, 7],
    orders: [
      { kind: 'Patrol', unit: 'GB-F4', place: 'Brest-FR' },
      { kind: 'Strike', unit: 'GB-F1', place: 'Wilhelmshaven' },
    ],
    advice:
      'Send the destroyers from Liverpool to cover the convoy route off Brest. Keep them on patrol while the Home Fleet launches a carrier strike on the German naval base.',
  },
  desert: {
    days: [12, 19, 28],
    orders: [{ kind: 'Bombard', unit: 'GB-F2', place: 'Tobruk' }, advance('GB6', 'Tobruk')],
    advice:
      'Bring the Mediterranean Fleet into range before the assault. The Indian Army is forward at Matruh. Add the Western Desert Force, shells and fighter cover to break the coastal fort.',
    enemy: 'IT',
    deploy: { GB6: 'Matruh' },
  },
  barbarossa: {
    days: [8, 13, 21],
    orders: [advance('DE0', 'Minsk'), advance('DE1', 'Vitebsk')],
    advice:
      'Press east from Nowogródek and Wilno. Keep the narrow route through Białystok open to supply both columns. Soviet reserves are assembling at Bryansk.',
    enemy: 'SU',
    control: { DE: east },
    deploy: { DE0: 'Nowogródek', DE1: 'Wilno', SU0: 'Bryansk', SU1: 'Kiev' },
  },
  'pearl-harbor': {
    days: [9, 13, 20],
    orders: [{ kind: 'Strike', unit: 'JP-F1', place: 'Pearl-Harbor' }, land('JP7', 'Guam')],
    advice:
      'The carrier force is forward at Wake. Strike Pearl Harbor while the landing force sails from Truk to Guam. Launch both before the US can concentrate its fleets.',
    enemy: 'US',
    control: { JP: ['Wake'] },
    deploy: { 'JP-F1': 'Wake', JP7: 'Truk' },
  },
  midway: {
    days: [5, 8, 12],
    orders: [
      { kind: 'Rebase', unit: 'US-F1', place: 'Midway' },
      { kind: 'Strike', unit: 'US-F1', place: 'Wake' },
    ],
    advice:
      'Move the Pacific Fleet from Pearl Harbor to Midway. Wait until the base changes, then strike the enemy carriers at Wake. A second order at sea replaces the first.',
    enemy: 'JP',
    control: { JP: ['Wake'] },
    deploy: { 'JP-F1': 'Wake' },
  },
  guadalcanal: {
    days: [11, 15, 21],
    orders: [{ kind: 'Patrol', unit: 'AU-F1', place: 'Guadalcanal' }, land('AU0', 'Guadalcanal')],
    advice:
      'Cover the allied harbor with the Australian squadron from Sydney. Transport I Australian Corps from Rabaul. Its supply line must stay open after it lands.',
    enemy: 'JP',
    deploy: { AU0: 'Rabaul' },
  },
  stalingrad: {
    days: [9, 14, 22],
    orders: [advance('SU0', 'Voronezh'), advance('SU1', 'Rostov')],
    advice:
      'Leave the German spearhead in Stalingrad. Close its two exits with the Belorussian Front from Saratov and the Ukrainian Front from Maikop. Watch the supply overlay.',
    enemy: 'DE',
    control: {
      DE: [
        ...east,
        'Minsk',
        'Gomel',
        'Kursk',
        'Kharkov',
        'Donbas',
        'Voronezh',
        'Rostov',
        'Stalingrad',
      ],
    },
    deploy: { SU0: 'Saratov', SU1: 'Maikop', DE4: 'Stalingrad' },
  },
  overlord: {
    days: [8, 12, 19],
    orders: [land('GB0', 'Rouen'), land('GB3', 'Brest-FR')],
    advice:
      'The Channel ports are under German control. Land the Expeditionary Force from Dover and Southern Command from Portsmouth. Recon the two harbors before committing reserves.',
    control: { DE: ['Rouen', 'Brest-FR', 'Dunkirk'] },
    garrison: { Rouen: 25 },
    deploy: { GB0: 'Dover', 'FR-F1': 'Nantes' },
  },
  bagration: {
    days: [11, 15, 21],
    orders: [advance('SU0', 'Vitebsk'), advance('SU1', 'Minsk')],
    advice:
      'Drive through the northern shoulder from Smolensk while the Ukrainian Front cuts in from Zhitomir. Artillery helps on the defended approach to Minsk.',
    enemy: 'DE',
    control: { DE: [...east, 'Minsk', 'Vitebsk'] },
    deploy: { SU0: 'Smolensk', DE4: 'Minsk' },
  },
  'island-hopping': {
    days: [11, 16, 24],
    orders: [{ kind: 'Bombard', unit: 'US-F1', place: 'Kwajalein' }, land('US8', 'Kwajalein')],
    advice:
      'The Marines are staged at Wake. Send the Pacific Fleet to bombard the island and launch the transport while the ships are under way. Prolonged shelling can close the port.',
    enemy: 'JP',
    deploy: { US8: 'Wake' },
    garrison: { Kwajalein: 5 },
  },
  'august-storm': {
    days: [16, 21, 28],
    orders: [advance('SU5', 'Qiqihar'), advance('SU4', 'Mudanjiang')],
    advice:
      'Converge on Manchukuo from Mongolia and the Pacific. Send trucks to the smaller 1st Army Group before the long western drive. Watch the fuel reserve on both routes.',
    enemy: 'MC',
    garrison: { Mudanjiang: 34 },
  },
};
