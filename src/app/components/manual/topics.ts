import { startingForces } from '../../services/game-data.service';
import { corpsCost } from '../../services/economy.service';
import { navalForces, shipSpecs } from '../../services/navy.service';
import type { Desk } from '../staff/staff.component';

export type Destination =
  | Desk
  | 'Army'
  | 'Navy'
  | 'Industry'
  | 'Air ops'
  | 'Diplomacy'
  | 'Theaters'
  | 'Maneuvers'
  | 'Campaign'
  | 'Technology'
  | 'National report'
  | 'Scale'
  | 'Battlegrounds'
  | 'Choose nation';
export interface Topic {
  id: string;
  section: string;
  title: string;
  keywords: string;
  steps: string[];
  note: string;
  open: Destination;
  country?: string;
}

export const number = (n: number) => n.toLocaleString('en-US');

export const lessons: Topic[] = [
  {
    id: 'first',
    section: 'First campaign',
    title: '1 · Start here for your first campaign',
    keywords:
      'tutorial beginner basics first campaign getting started walkthrough learn play new player start here practice lesson',
    open: 'Campaign',
    steps: [
      'Save any campaign you want to keep. Open Campaign → Choose nation. Pick Germany for this exercise so the army names match. Choose Easy and Long.',
      'Leave Start with five invasion orders into Poland unchecked. Select Start campaign. Keep the clock paused while you give orders.',
      'Open Briefing to see your objectives. In this exercise you will move two armies past Katowice and learn when to stop for supplies.',
    ],
    note: 'Check the clock. It should read 1 September 1939, 06:00, paused. Easy opponents defend and reinforce. They cannot attack first or retake ground. The campaign has no deadline.',
  },
  {
    id: 'orient',
    section: 'First campaign',
    title: '2 · Find your two armies',
    keywords:
      'lesson practice locate first forces scale troops army group south army list rectangles map',
    open: 'Army',
    steps: [
      'Open Army → Field armies. Select Army Group South, based at Breslau with 420,000 troops. Find the 10th Army at Gleiwitz with 250,000.',
      'Zoom in on a friendly counter to see its smaller commands. Return to army level for this exercise. You can move both armies without detaching any units.',
      'Try Scale → Army span. Return to the map and open Supply to find the route home for each command. Look for any sector that would cut off a whole army if lost.',
    ],
    note: 'You have 670,000 soldiers in these two commands. Those troops are already in the field. If you want a separate reserve force, search “raise armies” for the cost and training time.',
  },
  {
    id: 'exercise',
    section: 'First campaign',
    title: '3 · Draw two lines of advance',
    keywords:
      'lesson exercise walkthrough example grand strategy first march axis waypoint operations',
    open: 'Plans',
    steps: [
      'Open Plans → Grand operations. Name the operation Southern Front. Set Start in to 7 days and Regroup to 3 days. Check Wait for my orders after each regroup.',
      'For Axis 1 choose Army Group South, March, waypoint Częstochowa, final objective Łódź.',
      'Select Add axis. For Axis 2 choose 10th Army, Motorized, waypoint Kraków, final objective Radom.',
      'Select Preview axes. Follow each arrow to the numbered phase objectives. Use the heading to return to the plan.',
    ],
    note: 'Check for 670,000 troops and two phases before issuing. If a command is missing, check for standing orders, combat, refitting or isolation. You can reopen this lesson with F1 and close it with Escape without leaving the plan.',
  },
  {
    id: 'wait',
    section: 'First campaign',
    title: '4 · Wait for the slower army',
    keywords: 'lesson example fast forward time clock phase manually release wait regroup hold',
    open: 'Plans',
    steps: [
      'Select Issue grand operation. The first seven days are for assembly. Use Run to phase end to advance at 24×. The clock may stop early for urgent reports. Read War log or Battles before continuing.',
      'Once both armies arrive, open Plans. Look for Regrouping. If one army arrives first, it waits on its objective. A delayed battle can change the arrival date.',
      'Open Supply before taking the next step. Look for the Kraków Army at Katowice under Encirclement planner. If it stayed there and you hold both approaches, it should now be isolated.',
    ],
    note: 'Do not release the next phase yet. Holding the captured sectors can be more valuable than moving both armies forward immediately.',
  },
  {
    id: 'consolidate',
    section: 'First campaign',
    title: '5 · Hold the line or continue',
    keywords: 'lesson finish next stage supplies guard progress exercise wait broken route',
    open: 'Supply',
    steps: [
      'Select the isolated army to see which sectors could reopen its supply. Check for a stationary guard at each. Send fresh troops to the captured sectors using Field orders if you intend to leave.',
      'Allow three days for regrouping. In Plans, Awaiting orders means the armies will hold until you give permission. Use that time to check morale, fatigue, fuel and supply. Save your progress.',
      'Select Release next phase when ready, then Run to phase end. Check Łódź and Radom. If the operation enters Review, read the reason and resolve it before selecting Retry phase.',
    ],
    note: 'For the next campaign, try Medium. An attack on Polish territory now permits a Polish counterattack. Leave a reserve behind your advancing armies and watch for a relief attack.',
  },
];
const guides: Topic[] = [
  {
    id: 'raise',
    section: 'Armies',
    title: 'Raise a new army',
    open: 'Industry',
    keywords:
      'raise armies recruit recruitment recruiting build create make get more troops soldiers military forces units enlist conscripts spawn mobilize mobilise deploy new army manpower reserves 50k cost requirements',
    steps: [
      'Open Industry in the army panel. On a phone, tap the army name on the map to open the panel first.',
      'Select Raise reserves. You spend ' +
        number(corpsCost.reserves) +
        ' reservists and ' +
        corpsCost.steel +
        ' steel. You must hold your capital and have ' +
        corpsCost.industry +
        ' free IC (industrial capacity).',
      'Your new Reserve Corps appears in the capital immediately. The game selects it for you. Find it again under Army → Field armies.',
    ],
    note: 'New troops start with 55% equipment and 60% morale. They can move immediately, but fight at 65% power during training. Search “training” for ways to shorten it.',
  },
  {
    id: 'rules',
    section: 'Campaign',
    title: 'Campaign rules at a glance',
    open: 'Campaign',
    keywords:
      'game rules how to play basics guide overview tutorial starting beginner first turn start objective goals instructions gameplay tracking marker staff objectives',
    steps: [
      'Open Campaign → Choose nation and select your country. Starting a new campaign replaces unsaved progress. The opening date is 1 September 1939.',
      'Open Briefing and choose a staff objective. Track shows its sectors on the map. Select a gold number or green check to review a sector. Use × beside the title to stop tracking.',
      'Compare arrival times, supply and combat forecasts. Select a formation to preview an order. For two land columns facing resistance or unknown strength, try Plan both columns to edit the timetable. Issue the order when ready.',
      'Check the war log if you lose a tracked objective. Briefing keeps the date you first reached it. Completing an objective does not end the war.',
      'Give orders while paused. Movement, contact and fighting resolve hourly. Weather, industry and army condition update daily.',
      'You can enter friendly territory or attack an enemy at war. Keep a supply route open and defend your capital.',
    ],
    note: 'New games start on Medium with Long pacing. Search “theater” if managing multiple fronts feels wide, “difficulty” for who can attack first, or “victory” for surrender conditions.',
  },
  {
    id: 'theaters',
    section: 'Campaign',
    title: 'Manage a wide-span world war (Theater Focus & AI Staff)',
    open: 'Theaters',
    keywords:
      'wide span global too big overwhelming micromanagement automate automation ai staff delegate theater focus theaters jump admiralty quartermaster auto reinforce converge multi-front',
    steps: [
      'Use the Theaters bar at the top of the Army panel (or press T) to jump the camera directly between your active theaters—Western Europe, Eastern Europe, Med & Africa, Asia, Pacific and Americas. Press N (or click Next action) to cycle straight to the next encircled pocket, threatened battle or idle frontier army.',
      'Open Theater AI (or Campaign → Theater command & AI delegation) and click Focus on the one theater you want to command personally. AI Staff automatically defends borders, calls local reserves and patrols sea lanes in every other theater without pausing your clock on minor distant skirmishes.',
      'For finer control, set each theater to Manual, AI Defend or AI Advance, click Delegate to AI Staff on individual armies, toggle Admiralty AI (automatic ASW patrols, raiding & repairs) and Quartermaster AI (automatic replacements for resting armies), or use Converge attack to march up to three nearby armies onto one objective at once.',
    ],
    note: 'Giving any manual movement, front or halt order to a delegated army or fleet immediately returns that unit to your personal command. AI Staff never declares new wars or crosses neutral borders.',
  },
  {
    id: 'move',
    section: 'Orders',
    title: 'Move an army or attack a sector',
    open: 'Army',
    keywords:
      'issue command orders invade troops march destination walk advance capture movement route path cannot move greyed out rear guard counterattack garrison',
    steps: [
      'Select a friendly rectangle, then Move / Attack. Pick a mode and tap a sector, or use Choose a destination.',
      'Check the route, arrival date, fuel, supply and warnings. Route via adds a friendly waypoint. Tap a leg to inspect its terrain.',
      'A counterattack on your last friendly sector can force an exposed column to break off its attack. For a road march, choose Rear guard to leave a division or corps at the starting point. Compare the revised combat power before issuing orders.',
      'Choose the Issue button for the selected mode, then resume time. Right-clicking a destination on the map issues an immediate order without a preview.',
    ],
    note: 'Only the final sector may be hostile. For neutral ground, negotiate staging rights or declare war. Search “maneuvers” to coordinate multi-army pincers, encirclements and amphibious landings.',
  },
  {
    id: 'maneuvers',
    section: 'Orders',
    title: 'Execute WWII military maneuvers & multi-army Strike Groups',
    open: 'Maneuvers',
    keywords:
      'cool military moves maneuvers pincer blitzkrieg spearhead kesselschlacht pocket amphibious landing shore bombardment strike group shift click multi army converge flank',
    steps: [
      'Select Military maneuvers right below Move / Attack (or press M). Your General Staff scans the live front to propose authentic WWII operations: Kesselschlacht supply-cut encirclements, 2-front pincers (+35% flank), Blitzkrieg armored spearheads (Assault +20% with pontoons, artillery & air support), joint naval-gunfire amphibious landings, strategic strait/oilfield strikes, and carrier or U-boat raids.',
      'Click Preview on map on any proposed move to see every converging land, sea and air arrow (plus red pocket rings) drawn directly on the world map, then click Execute move to issue all coordinated army, fleet and air orders in one click.',
      'To improvise your own multi-army move anywhere on the map, hold Shift and click 2–4 friendly armies (or click Add to Strike Group in the Army panel), then click any destination sector to preview all converging routes and launch a Synchronized strike so faster armor hits on the exact same hour as slower infantry.',
    ],
    note: 'Right-clicking a destination while a Strike Group of two or more armies is selected launches their coordinated advance immediately.',
  },
  {
    id: 'difficulty',
    section: 'Campaign',
    title: 'Who can attack first?',
    open: 'Campaign',
    keywords:
      'easy medium hard AI difficulty levels rules of engagement enemy aggression attacked invaded poland why did they attack me retaliation first strike defend defense only',
    steps: [
      'Easy commanders defend, reinforce and withdraw. They never attack, even to recover lost ground.',
      'On Medium, only the country you attack can counterattack you. Defenders can also reclaim home sectors you occupy. A march counts when it reaches hostile ground. A destructive air or missile strike counts at launch, even if intercepted.',
      'On Hard, existing enemies can attack first by land or sea. A computer-controlled Germany opens with orders to invade Poland.',
      'Open Campaign to change difficulty during play. Diplomacy shows each government’s plan and the first strike you made against it.',
    ],
    note: 'On Medium, a declaration, canceled march or reconnaissance flight alone does not trigger retaliation. A signed armistice clears the first strike.',
  },
  {
    id: 'reinforce',
    section: 'Armies',
    title: 'Reinforce a damaged army',
    open: 'Army',
    keywords:
      'reinforcements replace replacements troops casualties losses replenish refill repair equipment resupply manpower army strength refit',
    steps: [
      'Select the damaged army. Halt it outside combat and wait until reassembly finishes. Check that supply is at least 40%.',
      'Keep 20 steel and 10 free IC available. Choose Reinforce to refit for seven days.',
      'The formation gains up to 30,000 soldiers from reserves and 12 equipment points, capped at full strength.',
    ],
    note: 'In Long campaigns, resting forces with at least 60% supply and no hunger also draw replacements every 14 days. Each gets up to 2% of strength or 5,000 troops, whichever is lower. Each started thousand costs one steel. The last 20 steel are protected.',
  },
  {
    id: 'field-orders',
    section: 'Operations',
    title: 'Field orders · exploit a breakthrough or withdraw',
    keywords:
      'standing orders advance after arrival pursuit secure railway repair prepared withdrawal rear guard fall back defense in depth',
    open: 'Army',
    steps: [
      'Select a marching army and open Field orders. The heading shows its destination. Assign a job for arrival or select another column bound for the same objective. Grand plans control their own phases.',
      'Leave infantry to dig in or repair the railway. Repairs require at least 5,000 troops and 40% supply. Every full day of work costs two steel and removes five extra damage points, or ten with engineers or Sappers. Rail access resumes at 20% damage.',
      'Select a fresh column for a motorized advance into one adjacent enemy sector. Choose a minimum of 80% supply or 40% for a faster departure. The column waits for enough fuel, 45% morale, fatigue below 65% and an independent garrison of at least 5,000 supplied troops unless you waive the guard.',
      'For defense, select a halted army and a rear position with an independent supply route. Set the morale threshold. The army keeps fighting while it withdraws. A broken formation can still rout or surrender. A successful withdrawal preserves current morale, costs equipment and adds eight fatigue.',
    ],
    note: 'Follow-up arrows appear on the map for the selected army. A change of enemy control cancels the advance. Changing the movement order cancels its follow-up.',
  },
  {
    id: 'enemy-reserves',
    section: 'Intelligence',
    title: 'Find enemy reserves and transport routes',
    open: 'Intelligence',
    keywords:
      'recon patrol enemy mobilization enemy logistics traffic camps railway training reinforcements',
    steps: [
      'On Medium or Hard, enemy governments can train replacements when their front is short of troops. Recruits, factories and steel come from national resources. Capturing or cutting off a training site suspends work.',
      'Fly Recon over a hostile capital, depot or supply corridor. Open Intelligence → Enemy logistics while the patrol is active to see recruiting activity, supply dumps and railway crews.',
      'Use those reports to decide where to threaten the enemy supply road or whether to press an attack before fresh reserves arrive.',
    ],
    note: 'Logistics reports expire with air observation. Check a patrol’s duration before committing a reserve.',
  },
  {
    id: 'council',
    section: 'Campaign',
    title: 'War council · weekly strategy',
    open: 'Council',
    keywords: 'war council week review advance field headquarters priority strategy weekly report',
    steps: [
      'Press W or select War council. Leave time paused to review the campaign directive and threatened roads. Select a supply cut to inspect the map or open the encirclement planner to coordinate the wings.',
      'Pick an owned sector. Offensive gives +20% attack from that base and its linked sectors. Defense gives +18% defense and automatically digs in resting troops. Refit restores two equipment points daily at rest.',
      'Deploying costs 12 steel and 8 fuel. Allow three days until the next 06:00. The staff is committed for 14 days and draws daily upkeep while active. Both HQ and troops need 40% supply. Raids and heavy damage disrupt the base. Losing it costs a week to rebuild.',
      'Advance to the next weekly review. Normal urgent pauses still apply. Return with W after giving orders. The report compares actual changes in territory, battle losses, support, reserves and stores.',
    ],
    note: 'The Supply map outlines headquarters coverage in gold. On Medium and Hard, enemy staffs can concentrate on their own fronts and rearm field units. Their rules of engagement still apply.',
  },
  {
    id: 'supply-roads',
    section: 'Supply',
    title: 'Stock a forward dump and hold a mobile reserve',
    keywords:
      'express road trucks relief convoy counterattack watch reserve supplies overextension',
    open: 'Council',
    steps: [
      'Open War council → Supply roads. Pick a controlled destination. Each damaged foreign sector beyond the railhead makes the advance harder to supply. The road runs from a connected depot, capital or working port.',
      'Commit a motor pool. Every trip costs the displayed fuel, six grain and two steel. The road pauses if cut, bombed or out of supplies. Reopen the same route to resume. Losing the dump destroys remaining stocks.',
      'Select a priority formation. The dump holds 1,800 loads. Nearby commands below 80% supply draw enough for a day at a time. They fight at a minimum of 90% supply and conserve pocket rations. A dump cannot open an escape route.',
      'Assign a mobile reserve to a sector. It leaves only on contact, taking the indicated travel time under current conditions. Authorize a counterattack to retake the sector if it falls. New movement orders override standby.',
    ],
    note: 'On the Supply map, green marks an open express road, red marks a disruption and dashed blue outlines mark sectors watched by reserves.',
  },
  {
    id: 'mobilization',
    section: 'Industry',
    title: 'Raise forces · divisions, corps and armies',
    keywords:
      'build army forces armored infantry recruit divisions corps training queue mobilize depot',
    open: 'Council',
    steps: [
      'Open War council → Raise forces. Select a capital or controlled home depot, then choose infantry or armor and a formation of 15,000, 50,000 or 150,000 troops.',
      'Compare steel, training days and free industrial capacity. Begin training reserves the recruits, materials and factories immediately. Several formations can train together.',
      'Protect the training site. Control, at least 60% supply, working facilities and enough factories are required. Cancel to recover recruits and unused steel. Graduates enter the field fully equipped with 90% morale.',
    ],
    note: 'For an emergency, Industry → Raise reserves still creates a green corps at once. War council training takes place off the front.',
  },
  {
    id: 'commanders',
    section: 'Combat',
    title: 'Generals, armament and force ratios',
    keywords:
      'commander exchange commander leadership cohesion combat factors reserve depth specialist attachment rearmament',
    open: 'Council',
    steps: [
      'Open War council → Army & equipment. Compare officers and their specialties. Exchanging two staffs ties up both armies for three daily updates at 42% power. Weapons and experience stay with the troops.',
      'Order a specialist attachment for one army at a time. Halt in at least 40% supply outside combat to receive it. Heavy artillery needs steel. Anti-tank guns counter armor. Engineers excel in rough ground and river assaults. Tanks need fuel and open ground.',
      'Use armor and infantry together. Each must make up at least 15% of the troops and 2,500 people. Eligible formations need 40% supply and 50% equipment. A mixed force gains 15% power, another 10% with a barrage or heavy guns and 10% with fighter cover in clear weather.',
      'Open Compare combat factors before an attack or expand a command in Battles. Power starts with troops in line. Each doubling beyond full frontage adds 42 percentage points from reserve rotations. Cohesion divides morale pressure. Experience adds up to 45% power.',
    ],
    note: 'Armor consumes fuel in battle. Half equipment condition leaves about 44% of full power before other factors. Isolated units grow weaker as they use up rations. Use Supply to check escape routes before attacking.',
  },
  {
    id: 'flight-deck',
    section: 'Navy',
    title: 'Carrier air groups and interception',
    open: 'Navy',
    keywords:
      'aircraft launch bombers fighters air patrol intercept deck escorts carrier raid losses recovery',
    steps: [
      'Select a carrier fleet in Navy. Strike sends 80% of ready aircraft, Balanced 60%, Screen 35%. A quarter of each wave flies escort. The remaining ready fighters patrol over the ships.',
      'Dispatch Strike against a hostile coast. The fleet sails to within 450 km and launches offshore. Watch the aircraft fly out and return. Storms or blizzards over the target at impact recall the wave.',
      'Read the Admiralty action log. Fighters and anti-aircraft fire reduce the wave. Bombers attack the largest stationary enemy task force and its harbor. Aircraft that survive return to the decks. The fleet then withdraws.',
    ],
    note: 'Each carrier holds 60 aircraft. Below 30% hull it cannot launch. Aircraft replacements cost two steel each at base, up to three per port level per day. Allow 36 hours after a strike to rearm.',
  },
  {
    id: 'training',
    section: 'Armies',
    title: 'Train recruits and use officer schools',
    open: 'Briefing',
    keywords:
      'training time recruited soldiers reserves conscripts green experience cadre instructors recruit new corps stuck faster',
    steps: [
      'Open Army → Field armies to see remaining training days. At full officer cadre a new corps needs 180 days. Losing cadre lengthens future training.',
      'Keep the unit at 40% supply or higher and provide one steel per training day per corps. Training pauses when either is missing.',
      'While troops are training, open Briefing → Cabinet decisions → Officer schools. Expand schools spends 45 steel to cut 60 days from all current training.',
    ],
    note: 'Officer schools is a one-time decision. Commit instructors instead gives your forces 8 morale at the cost of 12 cadre.',
  },
  {
    id: 'starting',
    section: 'Armies',
    title: 'Find armies and see who commands them',
    open: 'Army',
    keywords:
      'army list find roster countries starting armies nations missing troops small minor neutral map where soldiers reserve commander general manpower',
    steps: [
      'All ' +
        Object.keys(startingForces).length +
        ' playable countries start with troops in the field. Search this manual for a country, commander or city to see its opening forces.',
      'Open Army → Field armies to see your current roster. Pick a command to center it. Next army cycles through your forces.',
      'Tap a commander’s name to see stance, experience, losses, stores and subordinate units. Manpower in the national report is the unused reserve.',
    ],
    note: 'A foreign counter can disappear outside observation. The starting roster is a scenario reference. For current sightings, open Intelligence.',
  },
  {
    id: 'split',
    section: 'Armies',
    title: 'Detach a division or regiment and rejoin',
    open: 'Army',
    keywords:
      'separate subunit split troops organize merge combine attach join parent formation detach division corps regiment battalion zoom rectangles smaller independent orders',
    steps: [
      'Halt a supplied army outside combat and wait for refitting to finish. Choose Corps, Division or Regiment above the map and select a subordinate rectangle.',
      'Choose Detach for independent orders. The unit needs 600 troops or more. Leave at least 5,000 in the army and a sibling in the parent formation.',
      'To rejoin, halt both forces in the same sector, in supply and outside combat. Open the detached commander and choose Rejoin parent formation.',
      'If they are apart, open the detached commander and choose Plan return. Compare the road routes, then choose Return and rejoin. The ordinary movement button leaves the unit independent. Keep headquarters in place until the unit arrives.',
    ],
    note: 'Detaching divides existing troops. A detached force cannot split again until it rejoins. Survivors bring their losses, fatigue and equipment condition back.',
  },
  {
    id: 'victory',
    section: 'Campaign',
    title: 'Win the campaign or prevent surrender',
    open: 'National report',
    keywords:
      'rules victory defeat win lose losing capitulation surrender capital captured occupation war support end game sandbox',
    steps: [
      'Capture the opposing capital. The country must also lose all field armies or fall to 15% war support or less.',
      'In Long mode the capital must stay occupied for 90 continuous days. Liberation resets the clock. A rear supply base can keep surviving forces supplied.',
      'Check the National report for your own support and Diplomacy for the enemy’s. Capitulation is checked daily. Defeating your final enemy as the victor opens the victory screen.',
    ],
    note: 'The campaign has no calendar deadline. Select Continue sandbox after victory to keep playing. Completing a staff objective alone does not end the war.',
  },
  {
    id: 'clock',
    section: 'Campaign',
    title: 'Control time, pauses and shortcuts',
    open: 'Campaign',
    keywords:
      'keyboard hotkeys speed fast forward slow play unpause resume paused clock stuck time controls day hour long standard pace rules',
    steps: [
      'Press Space to pause or resume. Use 1, 2 or 5 to set speed. Press period for one hour or Shift + period for up to one day.',
      'The clock stops for headquarters, dialogs and route previews. Close them before advancing. Campaign → Pause on urgent reports controls automatic stops.',
      'Use + and − to zoom, arrow keys to pan and R for Scale. Open this guide with ? or F1. Escape closes it.',
    ],
    note: 'Long pacing reduces hourly combat exposure to one third of Standard. After opening orders, each computer country can send a new offensive column every 14 days. Home defense and territorial recovery do not need that delay.',
  },
  {
    id: 'save',
    section: 'Campaign',
    title: 'Save, load or change countries',
    open: 'Campaign',
    keywords:
      'restart new game choose country nation switch reset resume continue autosave local storage progress restore',
    steps: [
      'Open Campaign in the top right. Save campaign writes your current game to the manual slot in this browser.',
      'Use Load campaign for your manual save. Load autosave restores the separate rolling checkpoint made every seven game days.',
      'To start over, select Choose nation, pick a country, difficulty and pace, then Start campaign. Playing Germany lets you opt into five opening orders against Poland.',
    ],
    note: 'Save before starting another campaign. Clearing site data can erase both saves. A new game will replace the weekly checkpoint after seven game days.',
  },
  {
    id: 'grand',
    section: 'Orders',
    title: 'Plan a grand strategic maneuver',
    open: 'Plans',
    keywords:
      'strategy maneuvers manoeuvres long campaign phases objectives advance axes waypoint timetable months wait simultaneous regroup strategic offensive weeks time fast forward',
    steps: [
      'Open Plans → Grand operations. Choose a start delay and how many days to regroup after each phase. Both can run from zero to ninety days. Add one axis per army, with an optional waypoint and a final objective deep beyond the front.',
      'Try Germany on Easy. Send Army Group South through Częstochowa to Łódź. Add the 10th Army through Kraków to Radom. Choose a week to prepare and three days to regroup. Preview axes shows each required halt on the map.',
      'Issue the operation. The staff synchronizes arrivals and waits for every army before regrouping. Commands that finish early hold their final position. Choose Wait for my orders to hold indefinitely after regrouping, then use Release next phase when ready.',
      'Run to phase end advances at 24×. Pause at any time. If orders change, a command is lost, or supply or access fails, review the operation. Resolve the problem and retry the phase, or cancel and plan a new route.',
    ],
    note: 'Plans use current borders and observed defenders. The estimated finish excludes combat and future weather. Field orders can replace an army’s assigned march and interrupt the grand operation. Saving keeps your orders and phase progress.',
  },
  {
    id: 'plans',
    section: 'Orders',
    title: 'Coordinate several armies and reserves',
    open: 'Plans',
    keywords:
      'plans operation synchronize attack together multiple command group reserve on contact after capture timed arrival preparation orders delay joint assault assembly artillery barrage rear guard',
    steps: [
      'Open Plans → Field orders, then New plan if needed. Choose an objective and up to ninety days of preparation. Select idle, supplied commands and assign each a movement mode.',
      'Timed arrival schedules departures toward a shared arrival. On contact sends a reserve when your troops engage there. After capture waits for friendly control.',
      'Rear guards detach when you issue the plan, even during preparation. Recalling the operation leaves each guard in place. Use Plan return or rejoin its parent when both are together and idle.',
      'Review approaches, projected fatigue and fuel. Choose Issue operation, then Show routes. Blue columns are waiting and red columns are moving.',
      'For a joint assault, assign at least two timed commands. Before issuing the operation, set Attack timing to wait 12, 24 or 48 hours from the first arrival. Until then each column follows its own route. Reserves stay back until their release condition is met.',
      'The assault starts together when the approaches are clear and every timed column has at least 40% supply, 45% morale and 25% equipment, with fatigue below 65%. A missed deadline or missing column cancels the assault. Reopen Plans to inspect delays or allow separate attacks.',
      'Use Artillery on contact to support one timed column for 72 hours. Keep a shell batch in stock and a supply route open until combat. The request costs nothing if there is no fight.',
    ],
    note: 'Waiting forces keep their entrenchment and use no motor fuel. Reserve orders expire 7 days after planned arrival on offense or 30 days on defense. Weather and traffic can separate arrivals.',
  },
  {
    id: 'halt',
    section: 'Orders',
    title: 'Halt, recall or cancel orders',
    open: 'Briefing',
    keywords:
      'stop abort cancel attack retreat recall opening germany invasion poland stand down defensive',
    steps: [
      'Select an army and choose Halt to cancel its land order. Choose Dig in to stop and begin entrenching instead.',
      'In Briefing, use Halt all unengaged land orders to stop idle or marching commands outside battle.',
      'For a single operation open Plans and choose Recall unengaged. Commands in combat retain their orders.',
    ],
    note: 'Once a sea crossing starts you cannot halt embarkation. Inspect the route before issuing Transport or Evacuate.',
  },
  {
    id: 'travel',
    section: 'Orders',
    title: 'Choose march, motorized, forced or rail',
    open: 'Army',
    keywords:
      'motorised trains transport speed fuel trucks railway coal traffic route slow blocked unavailable forced march',
    steps: [
      'March covers a base 22 km per day. Forced raises this to 31.9 km but increases fatigue and reduces combat power while moving.',
      'Motorized starts at 68 km per day. It needs 5 fuel and 25% equipment to start. If current fuel will run out, the estimate includes walking the rest of the way. Other fuel users and production can change the timing. At contact the road fuel cost stops. Armor still needs combat fuel.',
      'March, Motorized and Forced columns rest automatically at 65% fatigue and resume at 35%. The forecast includes these stops. Fed troops in supply keep their morale on the road. Watch for hunger, isolation and hostile action.',
      'Rail needs 20 coal and a free, friendly rail route. Avoid marshes and damage above 20%. A force in transit has no combat power and reassembles for three days on arrival.',
    ],
    note: 'Shared approaches and fatigue above 75% each halve movement speed. Below 80% supply a moving column pauses every fourth hour.',
  },
  {
    id: 'ports',
    section: 'Orders',
    title: 'Transport troops by sea or evacuate',
    open: 'Army',
    keywords:
      'navy naval ships sea crossing ferry invasion coastal harbor port embark evacuation amphibious transport convoy beaches',
    steps: [
      'Move to a port. Check the destination also has a port and both are open. Storms, active raids or damage of 80% or more close ports.',
      'Open Move / Attack and select Transport to cross to a friendly or hostile port. Evacuate returns to a port you own.',
      'Reserve 24 fuel per voyage. Confirm the order only when ready. You cannot cancel embarkation.',
    ],
    note: 'Evacuation leaves only 12% of equipment. An amphibious attacker fights at 58% of its usual power. Storms or raids can delay the crossing. Convoys follow the world sea lanes, so search “straits” before sailing past an enemy coast.',
  },
  {
    id: 'hold-front',
    section: 'Armies',
    title: 'Hold Front and deploy corps',
    open: 'Army',
    keywords:
      'living front hold front line defense gaps guards thin screen deploy corps pull back regroup map frontiers',
    steps: [
      'Select a supplied parent army outside combat. Halt its current march, then open Army → Hold Front. Choose the first and last sectors from the lists or use Pick ends on map. Both ends must be on the same continuous frontier you control against a country at war.',
      'Try Army Group South from Breslau to Gleiwitz. Check the proposed distribution through Oppeln. Each sector needs at least one corps. Choose Deploy front to divide the troops and start real marches. The first group stays under the original headquarters. Each group digs in when it reaches its post.',
      'Open Review front to see the guards in each sector. Choose a command to issue independent orders. A sector can be unguarded while troops are on the way. If the route falls, the march stops. The commander will not automatically recapture a lost post.',
      'Stand down stops deployment and leaves the corps separate. Regroup orders eligible units back to the parent and rejoins them on arrival. Halt independent orders first and keep the parent in place and supplied.',
      'On the political map a dashed front marks a thin or empty defense on your side. Recon shows red dashes for observed thin enemy positions. A screen is thin below 65% of local battle frontage. This warning estimates coverage. Combat still uses actual troops and approaches.',
      'Zoom out to group adjacent stationary forces sharing headquarters. Zoom in to see separate commands. Dashed arrows show planned movement. Broad arrows record your captures for seven days. Gold marks the selected formation’s vulnerable supply road and red encloses a pocket when its final connection fails.',
    ],
    note: 'Deploying and regrouping corps rest at 65% fatigue until they recover to 35%. A connected port can keep an army supplied even after its last road closes. An airlift buys time inside a pocket.',
  },
  {
    id: 'how-to-fight',
    section: 'Combat',
    title: 'How to fight and win battles · 5 golden rules',
    open: 'Army',
    keywords:
      'how to fight win battles tactics tutorial why am i losing attack guide combat tips coaching advisor odds win war strategy',
    steps: [
      'Preview before attacking: select an army and click Move / Attack (rather than blind right-click) to read the Tactical Assessment card (Favorable, Even, Risky or Unknown). If the sector is Unknown, click Fly Air Recon right on the card first.',
      'Attack from two directions, never one crowded road: Frontage limits a single approach to 180k troops on plains, 130k in hills, 105k in forest and 65k in mountains. Click Coordinate flank on the preview (or Send to flank mid-battle) to bring a second army from another neighboring sector for +35% flanking firepower, +35% wider frontage and 1.5× defender morale loss.',
      'Stack combined arms in one click: use the tactical buttons on the preview or live battle card to fire Artillery shells (+25% power for 3 days), lay a Pontoon train (cancels −22% river penalties), Bomb defenders from a level II airbase, or order Battleship/Cruiser Shore bombardment (+22% coastal power and 85% escorted amphibious landings).',
      'Use quick stances and break off bad fights early: switch to Assault +20% on the Army card to break wavering defenders, or Dig in + Cautious (+12% defense) to hold. Watch the green/red tug-of-war bar—if enemy reserves tip the odds against you, click Halt before 15% morale to stop in place instead of routing two sectors back.',
      'Encircle tough bastions instead of charging head-on: if an enemy is dug into mountains or forts, bypass them through neighboring sectors with Supply → Encirclement planner (or starve overseas garrisons with Navy → Raiding U-boats). Cut-off armies drop to 35% combat power and surrender when rations run out.',
    ],
    note: 'Click any ⚔ battle badge on the map or the battle bar in the Army panel to open the full Battles breakdown.',
  },
  {
    id: 'combined-arms',
    section: 'Combat',
    title: 'Combine artillery, air strikes and naval gunfire',
    open: 'Production',
    keywords:
      'combined arms modifiers bonuses multipliers artillery barrage air support shore bombardment amphibious landing multipliers numbers',
    steps: [
      'Flanking (+35% attack, +35% frontage, 1.5× morale pressure): attack the same sector simultaneously from two or more different neighboring sectors (each wing needs at least 2,500 troops and 5% of total attacking strength).',
      'Artillery & Pontoons: order batches in Industry → Equipment production. Deploy Artillery shells (+25% firepower for 3d), Pontoon trains (cancel −22% river crossing for 10d), Motor pools (+20 supply & +20% speed for 7d) or Field workshops (+15% equipment).',
      'Air Power: Recon reveals defenders for 72h; Bombing (Lv. II+ airbase) damages forts/depots, cuts defender troops and drops morale; Air cover grants +15% power in clear skies for 72h.',
      'Naval Gunfire & Escort: a friendly Fleet on Patrol or Bombard offshore raises amphibious Transport attack power from 58% to 85%, and Bombard adds another +22% gunfire bonus on any coastal sector.',
    ],
    note: 'Fueled armor has a base +58% on plains, +17% in hills or forest and −14% in mountain, ridge or marsh sectors. Without fuel the base multiplier falls to 0.5. Mud cuts attacking armor power by another 35%.',
  },
  {
    id: 'defend',
    section: 'Combat',
    title: 'Dig in and set a combat stance',
    open: 'Army',
    keywords:
      'defend defense defence fortification fort retreat assault cautious balanced entrenchment commander stance hold frontier border',
    steps: [
      'Select the force and choose Dig in. Entrenchment builds while resting, up to level 5. Each level adds 6% to the defensive modifier. Moving removes it.',
      'Tap the commander’s name to choose a formation stance. Cautious adds 12% defense and reduces attack by 18%. It also reduces casualties.',
      'Assault adds 20% attack and reduces defense by 12%, with heavier losses and fatigue. Balanced applies neither adjustment.',
    ],
    note: 'A fort adds 17% per level to the defensive modifier. Place reserves near vulnerable crossings and protect routes to the capital.',
  },
  {
    id: 'battle',
    section: 'Combat',
    title: 'Read a battle and plan a flank',
    open: 'Battles',
    keywords:
      'battle rules combat fighting damage losing casualties fronts frontage flanks troops numbers power terrain rivers weather engagement history replay quick battle Katowice stance artillery sound call reserves reinforcements race for relief first break',
    steps: [
      'Open Battles and choose an engagement. Review its cause, approaches, committed forces and power history. Expand each command to see losses and readiness.',
      'Choose Quick battle to practice at Katowice. Win in 48 hours as Germany or hold for 100 hours as Poland. Stay below the casualty limit. Use the flag to switch sides and the circular arrow to restart. Your campaign stays paused and unchanged.',
      'Choose Poznań for Race for relief. Germany must win within 72 hours with fewer than 16,000 casualties. Poland must hold for 54 hours with fewer than 23,000. Both can call one reserve column. Compare arrival times before you commit.',
      'For a campaign engagement, select the battle marker or choose Command battle in its report. Your line is on the left. Compare estimated casualties for the next hour. Select a stance to apply it to the chosen formation, or spend supplies on artillery or a river crossing.',
      'Call reserves shows idle manual commands within three road legs with at least 5,000 troops, 40% supply and 35% morale. Compare arrival times and combat power, choose a movement mode and decide whether to leave a rear guard. Dispatch sends the order.',
      'First break estimates which formation may break in the next 96 hours. It uses the current lines, weather and midpoint damage rolls. Other movements and new orders can change the result. The arriving column halts if recalled or if the battle ends. Its rear guard stays behind.',
      'Watch battle advances the entire campaign. Choose 1, 3 or 6 hours per step, or advance manually. Watch pauses when the forces change or a formation falls to 30% morale. Troops break below 15%. The speaker turns on optional battlefield sound.',
      'Drag the timeline to review earlier exchanges. Select an arrival flag to see who joined and how our share of power changed that hour. Replay uses recorded samples and never advances the clock. Return to live to give orders again. The illustration shows the forces and conditions in the sector.',
      'Under clear skies one approach fits 180,000 troops per side on plains or 65,000 in mountains. Fog and blizzards cut frontage by 20%. Excess troops stay behind the line.',
      'Coordinate attacks from different neighboring sectors. Each approach needs at least 2,500 troops and 5% of attacking strength to count. Two qualifying approaches give a 35% attack bonus.',
    ],
    note: 'Forces arriving in the same hour join a single exchange. Crossing a river normally reduces attack power by 22%. A pontoon train cancels that penalty.',
  },
  {
    id: 'encirclement',
    section: 'Supply',
    title: 'Plan an encirclement',
    open: 'Supply',
    keywords:
      'encircle surround trap pincer attack pocket close ring cut enemy supply lines flank double envelopment isolation surrender timed orders',
    steps: [
      'Open Supply and choose an observed enemy army in the Encirclement planner. If none appear, locate hostile armies with Recon. Show ring marks the projected pocket in red and numbers the sectors to take in gold.',
      'Try Germany on Easy with opening orders off. Select the Kraków Army at Katowice. Take Częstochowa and Kraków to close both routes while the army remains there.',
      'Choose a different idle command for each objective. Check the departure times, fuel and observed defenders. Issue timed orders to coordinate contact. Plans lets you review or recall each wing.',
      'Capture and hold every listed sector. If you cannot reach one yet, advance the front and check again. Supply tracks up to twelve operations. Select a sector under the planner to check the guard there. Removing a tracker leaves its orders in place.',
      'After the ring closes, select the isolated enemy again to identify sectors where one loss could reopen supply. Guard those sectors until the enemy breaks. Use Recon if contact is lost.',
    ],
    note: 'The planner finds a minimum set of sectors to take at current borders. It assumes the enemy has fuel. A working convoy can bypass a land blockade. A direct link to the base, a change of base, or a moving enemy can defeat the plan.',
  },
  {
    id: 'risks',
    section: 'Supply',
    title: 'Protect your supply routes',
    open: 'Supply',
    keywords:
      'supply risks vulnerable chokepoints bottlenecks guard cut off convoys flanks logistics rear isolation',
    steps: [
      'Open Supply and expand Supply risks when it appears beneath the planner. Each entry gives the troops that would lose all supply if that sector fell. A command may depend on several sectors, so avoid adding the totals.',
      'Select a sector to inspect it. Look for a frontier with no stationary guard. Move a reserve there, dig in or open an alternative road or convoy.',
      'Check the warnings under each phase in Grand operations. These estimates use the positions your armies would occupy after capturing that phase’s objectives.',
    ],
    note: 'The test removes one intermediate sector at a time and checks every alternate route. It excludes the army’s own position and its supply base. Multiple simultaneous losses may still cut a route.',
  },
  {
    id: 'supply',
    section: 'Supply',
    title: 'Restore supply and break an encirclement',
    open: 'Supply',
    keywords:
      'supply supplies logistics supply lines cut off pocket encircled surrounded surrender isolated rescue missing rations attrition convoy depot starving',
    steps: [
      'Open Supply. Look under Supply routes for the path to your national base and remaining rations. Select a cut-off command in the Encirclement planner.',
      'Compare the time left after marching, breaking out or sending outside relief. Taking any listed sector can restore supply. Leave time to fight. If no single sector works, advance in stages or reopen a convoy with fuel.',
      'Choose Preview to review the route before issuing orders. An emergency breakout doubles base marching speed but permanently abandons half your equipment on issue. A regular march preserves the equipment. Halt first if already moving.',
      'Air ops → Airlift costs 12 fuel and can restore up to three days of rations. It also reduces hunger by 35. Evacuate from an open port if no relief can arrive in time.',
    ],
    note: 'At zero supply an army consumes its pocket reserves. It can surrender when rations run out or morale falls below 15%. Low supply also cuts combat strength and can stop training.',
  },
  {
    id: 'morale',
    section: 'Supply',
    title: 'Recover morale and reduce fatigue',
    open: 'Army',
    keywords:
      'tired exhaustion hungry food grain starving fatigue morale rout retreat recover rest health casualties training',
    steps: [
      'Halt in a supplied sector outside combat. Check the morale, supply, fatigue and equipment bars under the commander.',
      'Keep supply at 40% or above and grain in stock. Hunger can cause casualties. Briefing may offer Emergency rations for 30 grain.',
      'Rest before another advance. Fatigue above 75% cuts combat power by 40%. Mud, blizzards, climbing and forced marches can prolong operations.',
      'Below 15% morale an army can break and retreat automatically. Survivors fall back one or two friendly sectors from their position toward supply. Attackers first pull back from the objective to their approach sector.',
      'Choose Show retreat in the alert or War log → Find army. The orange arrows replay the withdrawal. Army shows the morale when the force broke, its route and the hours until it can move again. The clock counts down at the normal campaign speed. Battles keeps the retreat in the field report.',
    ],
    note: 'Forces with no escape, no supply or too few survivors can surrender instead. Losing large formations can sharply reduce national support.',
  },
  {
    id: 'ic',
    section: 'Industry',
    title: 'Free up industrial capacity (IC)',
    open: 'Production',
    keywords:
      'ic factories industry industrial capacity production free increase need more insufficient low cost requirements build shortage',
    steps: [
      'Open Production to compare total capacity with free IC. Each construction project uses 12 IC and each equipment batch uses 8.',
      'Wait for construction or production to finish, or cancel a batch to release its line and recover part of the steel.',
      'Check Briefing → Factory shifts. Overtime trades 8 support for 24 IC. It requires at least 9 support and can be chosen only once.',
    ],
    note: 'Losing home territory reduces capacity. Below 35% war support the industry multiplier drops to 55%. Raising a new corps needs 15 free IC. Reinforcement needs 10.',
  },
  {
    id: 'resources',
    section: 'Industry',
    title: 'Manage steel, fuel, grain and manpower',
    open: 'National report',
    keywords:
      'get more resources production steel oil fuel stockpile material wheat food grain manpower reserves rare metals coal uranium income balance daily',
    steps: [
      'Open National report for stocks and daily changes. Map layers → Resources shows what each sector produces. Damage reduces output.',
      'Coal and free industrial capacity support steelmaking. Build a synthetic refinery to convert coal into fuel. Trade can bring in a partner’s surplus.',
      'Manpower is finite. Recruiting, replacing losses and construction draw from reserves. Engineers return when their project finishes. Prisoners return to reserves after the last war ends in an armistice.',
    ],
    note: 'If steel is low, check active training and combat. For fuel shortages, halt motorized marches and review sortie costs.',
  },
  {
    id: 'build',
    section: 'Industry',
    title: 'Build forts, depots, ports and airbases',
    open: 'Industry',
    keywords:
      'construct construction upgrade infrastructure engineering buildings airfield refinery radar flak level fortifications rocket site',
    steps: [
      'Open Industry. Under Engineering select a province you control. Each sector can run one construction project at a time.',
      'Choose an installation to start construction. Keep 12 free IC, 500 reservists and the displayed steel cost available. Ports need a coast.',
      'Check days remaining in Industry. Upgrades cost more steel and time. Level III unlocks in January 1941.',
    ],
    note: 'Choose a depot for throughput, a fort for defense or a radar site for interception. Losing a sector cancels work there.',
  },
  {
    id: 'stores',
    section: 'Industry',
    title: 'Produce and deploy support equipment',
    open: 'Production',
    keywords:
      'production support stores equipment supplies artillery shells pontoon river bridge parts field workshop trucks motor pool firepower batch repair',
    steps: [
      'Open Production and order a batch with the displayed steel and 8 free IC. When it finishes, the equipment enters field stores.',
      'Select a supplied formation and tap the commander’s name. Pick an item under Support stores to use it.',
      'Shells add 25% power for three days. A motor pool costs 18 fuel and improves supply and speed for seven days. Pontoons offset river penalties for ten days.',
    ],
    note: 'A field workshop immediately restores up to 15 equipment points. Manufacturing a batch alone does not equip an army.',
  },
  {
    id: 'peace',
    section: 'Diplomacy',
    title: 'Declare war or negotiate peace',
    open: 'Diplomacy',
    keywords:
      'foreign attack country declare war peace stop ceasefire end truce treaty armistice surrender non aggression pact neutral support diplomacy',
    steps: [
      'Open Diplomacy and select another active country. Review its military plan, coalition, alignment and support.',
      'Choose Declare war and confirm to start a conflict. Attacked neutrals mobilize and join the opposing coalition. Breaking a pact costs 15 support.',
      'To end a war, select the opponent and choose Seek armistice. At least one government must have 45% support or less.',
    ],
    note: 'An armistice creates a pact and clears that conflict’s retaliation record. Other wars can continue.',
  },
  {
    id: 'allies',
    section: 'Diplomacy',
    title: 'Gain allies, trade and staging rights',
    open: 'Diplomacy',
    keywords:
      'invite join coalition allies alliance axis neutral country neutral trade access staging influence lend lease readiness embargo pact',
    steps: [
      'Open Diplomacy and select a country at peace with you. Influence costs 2 support. Lend-lease sends 35 fuel and 35 steel. Envoys need five days before either action can be repeated there.',
      'To invite a neutral into your coalition, reach 55 alignment toward your side and 50% readiness. A neutral player can select a coalition member to join its side.',
      'Use Staging rights for access. A pact or favorable alignment can help. Trade exchanges surplus resources. An embargo ends trade.',
    ],
    note: 'Joining a coalition can bring you into its wars. On Medium, coalition membership alone does not authorize a counterattack.',
  },
  {
    id: 'air',
    section: 'Air ops',
    title: 'Launch air cover, airlifts and bombing',
    open: 'Air ops',
    keywords:
      'air planes aircraft aviation airforce sortie launch site bombing strike airlift drops air cover fighters range blocked bad weather wing',
    steps: [
      'Open Air ops, choose a mission and select a friendly launch site. Bombing needs a level II or III airbase. Check range and weather at both ends.',
      'Select a target. Airlift and Air cover require your troops there. Bombing requires hostile territory. Choose Launch when ready.',
      'An aircraft mission needs 12 fuel and at least 10% wing strength. Crews recover for 24 hours. Fog, storms and blizzards prevent takeoff.',
    ],
    note: 'Airlift reduces isolation by up to three days and hunger by 35 points. Air cover lasts 72 hours and gives a combat bonus in clear weather.',
  },
  {
    id: 'recon',
    section: 'Air ops',
    title: 'Find enemy armies with reconnaissance',
    open: 'Intelligence',
    keywords:
      'fog of war hidden invisible missing enemy troops map scout where see reveal sighting intel spying reconnaissance recon patrol contacts',
    steps: [
      'Select Map layers → Recon. Friendly frontiers, field contact, scouts and high ground can reveal units. Distant armies may be hidden.',
      'In Air ops, choose Recon, a launch site and a target in range. A patrol can reveal clear sectors for 72 hours.',
      'Open Intelligence for the contact source, location and time. Select a report to center the map there.',
    ],
    note: 'A dated contact shows the last known position. Reports can remain for seven days without revealing hidden movement.',
  },
  {
    id: 'tech',
    section: 'Air ops',
    title: 'Unlock technology, rockets and atomic missions',
    open: 'Technology',
    keywords:
      'technology research unlock tech timeline upgrades tanks armor jets missiles rockets v1 v2 v-1 v-2 atom atomic nuclear bomb uranium rare metals',
    steps: [
      'Open Campaign → Technology. Advances unlock automatically by date and country.',
      'Germany can build rocket sites in June 1944. V-1 unlocks that month and V-2 in September 1944. Each requires 8 rare metals and 12 fuel. Rocket crews recover for 48 hours.',
      'Atomic missions unlock for the US and Germany in July 1945 and the USSR in August 1949. They require 40 uranium, a level II or better airbase and a ready wing.',
    ],
    note: 'Missiles and atomic missions require a hostile target. On Medium an offensive launch can trigger retaliation even if intercepted.',
  },
  {
    id: 'map',
    section: 'Map',
    title: 'Read counters and zoom into formations',
    open: 'Army',
    keywords:
      'map zoom rectangle symbols numbers legend counter army groups corps divisions regiments units details land terrain controls',
    steps: [
      'Drag the map to pan. Pinch or scroll to zoom. The small map repositions the view. Center map returns to the opening scale.',
      'Select a friendly rectangle. A gold border marks the selected force. Crossed lines indicate infantry and an oval indicates armor. The number on an army counter counts divisions.',
      'Double-click or use the level buttons. Corps appear at 4×, divisions at 8× and regiments or support battalions at 16×.',
    ],
    note: 'Linked units move with their parent. To give separate orders, search “detach”. Map layers show terrain, supply, observation, resources and weather.',
  },
  {
    id: 'scale',
    section: 'Map',
    title: 'Measure distance and army size',
    open: 'Scale',
    keywords:
      'scale ruler miles kilometers km days distance far vastness how big thousands footprint span travel measure across europe',
    steps: [
      'Open Scale below the zoom buttons or press R. Army span connects your two most distant commands. Each full gold square represents 1,000 troops.',
      'Choose Across Europe and drag the day slider to compare a march with a truck column. Measure lets you choose any two sector centers.',
      'Use Escape to return to your previous map view. Measure issues no orders. For operational travel times, preview the route under Move / Attack.',
    ],
    note: 'The ruler measures true ground distance on the globe and ignores borders, weather and delays. Roads and railways are modeled. The Mercator map enlarges high latitudes, so Scandinavia and Canada look larger than they are.',
  },
];

// The world war: the globe, the sea lanes and the war in Asia.
const world: Topic[] = [
  {
    id: 'world',
    section: 'World war',
    title: 'Navigate the world map',
    open: 'Army',
    keywords:
      'world globe whole earth map wrap seam pacific americas asia australia japan china usa zoom out minimap continents',
    steps: [
      'Zoom out with the minus button or scroll until the whole globe is in view. The minimap shows the world and your current view.',
      'Keep dragging east past Japan and Hawaii. The map wraps around the globe at 141°W, the Alaska–Yukon frontier, so the Pacific continues into the Americas.',
      'Region names mark colonies such as British India, French Indochina and the Dutch East Indies while their home power holds them. Zoom in for sector names and terrain.',
      'All 52 nations of 1939 are on the map. Choose nation lists every country, its commanders and its troops in the field and in reserve.',
    ],
    note: 'The world has 580 sectors and 1,192 road and rail corridors. Distances, travel times and air ranges always use true ground distance, not the size drawn on the map.',
  },
  {
    id: 'straits',
    section: 'World war',
    title: 'Sail the sea lanes and command the straits',
    open: 'Army',
    keywords:
      'sea lanes straits strait canal suez panama gibraltar bosporus dardanelles danish singapore malacca bab el mandeb chokepoint blockade convoy route closed naval shipping',
    steps: [
      'Convoys sail a world ocean network around the coasts. The Move / Attack preview shows the sailing distance, such as London to Alexandria through Gibraltar or around Africa.',
      'Seven narrows control the sea lanes: the Strait of Gibraltar, the Suez Canal, the Panama Canal, the Turkish Straits, the Danish Straits, the Singapore Strait and Bab-el-Mandeb.',
      'A diamond marks each strait in the colors of the power that holds the commanding sector. A red ring means the strait is closed to you because a country at war with you holds it.',
      'Capture the commanding sector, such as Gibraltar, Suez or Singapore, to close the strait to your enemies. Closing the Turkish or Danish Straits seals the Black Sea or the Baltic completely.',
      'Sea supply costs 12 supply for a short crossing and one more for every 1,000 km beyond 2,000 km, up to 30. A closed strait can force a much longer voyage or cut an overseas army off.',
    ],
    note: 'Italian East Africa is the classic trap. Its short sea route runs through the British-held Suez Canal, which closes the day Italy and Britain go to war.',
  },
  {
    id: 'pacific',
    section: 'World war',
    title: 'Fight the war in the Pacific and China',
    open: 'Diplomacy',
    keywords:
      'pacific china japan japanese chinese manchukuo manchuria sino war 1937 kwantung pearl harbor hawaii philippines islands carriers mongolia khalkhin gol burma road',
    steps: [
      'Japan and China have been at war since 1937. Japan holds 15 Chinese sectors at the start, from Beijing to Guangzhou, plus Korea, Formosa, Manchukuo and the Pacific mandates.',
      'Japan, Manchukuo and China stand outside both coalitions in 1939. Axis victories pull neutrals toward the Axis, but a battle far away counts for as little as a sixth. If Japan joins a coalition, it enters all of that coalition’s wars.',
      'On Medium a computer nation counterattacks only after you attack it, so the Sino-Japanese front stays quiet unless you play one side. Choose Hard to watch the computer fight it.',
      'Japanese armies on the mainland are supplied across the Korea Strait from Fukuoka and Hiroshima. China depends on the land route through Kunming and Burma. Cut those links to starve an army.',
    ],
    note: 'Soviet troops stand at Khalkhin-Gol under the Mongolian mutual assistance pact. The USSR and Japan are not at war in September 1939.',
  },
  {
    id: 'empires',
    section: 'World war',
    title: 'Defend an empire across the oceans',
    open: 'Supply',
    keywords:
      'empire colonies colonial british india egypt malaya french africa indochina dutch indies belgian congo portuguese dominions commonwealth canada australia new zealand south africa overseas',
    steps: [
      'Colonies are home sectors of their power. British India, Egypt and Malaya are British. Algeria, Syria and Indochina are French. The Dutch East Indies, the Belgian Congo, Libya and Italian East Africa belong to their empires.',
      'An overseas army traces supply by convoy to a home harbor connected by land to the capital. Railways across your own homeland cost little supply; occupied and foreign sectors cost the full price of an exposed line. Open Supply to see the route.',
      'Canada, Australia, New Zealand and South Africa are separate Allied nations. They are at war with Germany from the start, as they were within ten days of the invasion of Poland.',
      'In Long campaigns a country whose capital falls moves its supply base to its best remaining home sector. An empire can fight on from an overseas base.',
    ],
    note: 'Every sector produces its resource each day. Oil from Abadan, Palembang, Balikpapan, Maracaibo or Ploiești can decide how long your motorized columns keep moving.',
  },
  {
    id: 'powers',
    section: 'World war',
    title: 'Choose a world power',
    open: 'Choose nation',
    keywords:
      'which nation to play best country beginner japan usa united states china britain ussr italy strategy guide opening plan',
    steps: [
      'Germany: the classic opening. Five optional orders open the war on Poland. Watch the Danish Straits for the Baltic.',
      'Britain: an empire on every ocean. Hold Gibraltar, Suez and Singapore, and supply the Western Desert Force at Matruh and the Indian Army at Delhi.',
      'Japan: seven armies from Manchukuo to Canton and a Naval Landing Force at Hiroshima. Oil is the problem. Palembang and Balikpapan are the solution.',
      'United States: neutral, with nine commands from Washington to Manila. The Panama Canal links your two oceans. You must declare war before you can attack.',
      'China: 9 million reservists and a capital at Chongqing. Trade space for time, hold Changsha and keep Kunming open.',
      'USSR: two fronts. The Far Eastern Front at Khabarovsk and the 1st Army Group in Mongolia watch the Kwantung Army while the west faces Germany.',
    ],
    note: 'Each country’s Briefing gives its strategic objective. Search a country name for its starting armies.',
  },
  {
    id: 'battlegrounds',
    section: 'World war',
    title: 'Study the Battleground Series',
    open: 'Battlegrounds',
    keywords:
      'battleground series battles history illustrated campaigns examples tutorial strategy lessons poland france barbarossa stalingrad midway pearl harbor normandy el alamein guadalcanal drill practice',
    steps: [
      'Select Battlegrounds at the bottom of the screen or press B. Sixteen campaigns run from Fall Weiss in 1939 to August Storm in 1945, including the Battle of the Atlantic, Pearl Harbor, Midway and Island Hopping.',
      'Each campaign plays as phases on the world map. Arrows show attacks, sea crossings, air strikes, supply and retreats. Red hatching marks encircled forces and gold outlines mark held anchors.',
      'Use Play or the arrow keys to step through the phases. Each phase explains what happened and why. The last phase gives the outcome.',
      'Select Start drill to practise two objectives on a staged September 1939 map. Play drill on the opening Army card goes straight to an exercise.',
      'Select a numbered target in the briefing, along the top of the map or on the map itself. Review the suggested route or naval mission and confirm the order. You can also choose your own units and tactics.',
      'Start the clock. Keep a supplied force at each land objective. Dig in needs level 2. For Midway, wait for the fleet to rebase before dispatching the strike.',
      'Meet both objectives at once to earn gold, silver or bronze. Open the drill title to check deadlines, retry, browse all drills or return to your campaign. Best times are kept on this device for each difficulty and pace.',
    ],
    note: 'Practice uses your current rules with local changes to deployments and opponents. Your campaign waits in the current tab. Drills leave manual and weekly saves untouched.',
  },
];

const naval: Topic[] = [
  {
    id: 'navy',
    section: 'Naval war',
    title: 'Command fleets, carriers and U-boat wolfpacks',
    open: 'Navy',
    keywords:
      'navy naval fleet fleets warships carriers aircraft carrier battleship cruiser destroyer submarine u-boat wolfpack patrol raiding strike bombard intercept rebase sea battle escort asw',
    steps: [
      'Open Navy or click a blue anchor fleet badge on the map. Every fleet operates from a friendly naval port along the world sea-lane grid and respects closed enemy straits.',
      'Patrol guards sea lanes around a harbor, escorts friendly supply convoys and amphibious transports, hunts enemy raiders with destroyers and spots coastal forces.',
      'Raiding dispatches U-boat wolfpacks or surface raiders to starve enemy overseas supply lines and drain hostile fuel and grain stocks unless driven off by ASW escorts.',
      'Strike requires an operational aircraft carrier. Carrier air wings hit enemy fleets in harbor or at sea beyond gun range, damage port works and return to base to rearm for 36 hours.',
      'Bombard puts battleships and cruisers offshore to shell enemy coastal defenses (+22% friendly land attack power and escorted amphibious landings). Intercept seeks a decisive fleet battle; Rebase shifts the fleet to a new friendly port up to 9,500 km away.',
    ],
    note: 'Naval battles resolve in three phases: carrier air strikes beyond gun range, battleship and cruiser gunnery, then submarine and destroyer torpedoes against ASW screens.',
  },
  {
    id: 'navies',
    section: 'Naval war',
    title: 'Build warships and play the four great navies',
    open: 'Navy',
    keywords:
      'shipyard lay down build ships bismarck tirpitz yamato enterprise akagi kido butai hood ark royal kriegsmarine royal navy us navy imperial japanese navy dockyard',
    steps: [
      'In Navy → Naval shipyard, choose any controlled working port to lay down Aircraft Carriers (CV), Battleships (BB), Cruisers (CA), Destroyers (DD) or Submarines (SS) using steel and free IC. Upgrading a port to level II or III shortens build times and speeds hull repairs.',
      'United States: U.S. Pacific Fleet (Enterprise, Lexington, Saratoga, Arizona at Pearl Harbor), Atlantic Fleet (Yorktown, Ranger at New York) and Asiatic Fleet (Manila). Use Panama to shift fleets between oceans and lay down Essex carriers and Iowa battleships.',
      'Japan: Kidō Butai (Akagi, Kaga, Sōryū, Hiryū at Hiroshima), Combined Fleet (Nagato, Mutsu, Kongō at Tokyo), China Area Fleet (Shanghai) and 4th Fleet (Truk). Strike enemy fleets early and secure Palembang oil to keep your task forces steaming.',
      'Germany: Kriegsmarine Surface Fleet (Scharnhorst, Gneisenau), Panzerschiff Raiders (Admiral Graf Spee) and Dönitz’s U-Bootwaffe wolfpacks. Raid Liverpool and Gibraltar sea lanes while laying down Bismarck and Type VII-C packs.',
      'Great Britain: Home Fleet (Hood, Nelson, Ark Royal at Inverness), Mediterranean Fleet (Warspite, Eagle at Alexandria), Force H (Gibraltar), Western Approaches escorts (Liverpool) and Eastern Fleet (Singapore). Keep Destroyer patrols on your imperial lifelines.',
    ],
    note: 'Battered fleets below 45% hull strength automatically withdraw to their base port for dockyard repair.',
  },
];

const countryNames: Record<string, string> = {
  SU: 'Russia Soviet Union Russian',
  US: 'USA America American',
  GB: 'Britain British England UK India Empire',
  FI: 'Finnish Suomi',
  NO: 'Norwegian',
  SE: 'Swedish',
  DK: 'Danish Greenland',
  PL: 'Polish',
  DE: 'German',
  NL: 'Holland Dutch Indies',
  CH: 'Swiss',
  FR: 'French Indochina Algeria',
  IT: 'Italian Libya Ethiopia',
  ES: 'Spanish',
  GR: 'Greek',
  JP: 'Japanese Nippon',
  CN: 'Chinese Nationalist Kuomintang',
  MC: 'Manchuria',
  AU: 'Australian',
  CA: 'Canadian',
  NZ: 'Kiwi',
  ZA: 'South African',
  MX: 'Mexican',
  BR: 'Brazilian',
  AR: 'Argentine',
  TH: 'Siam Thai',
  IR: 'Persia Persian',
  MN: 'Mongolian',
};

const roster: Topic[] = Object.values(startingForces)
  .sort((a, b) => a.country.localeCompare(b.country))
  .map((s) => ({
    id: 'start-' + s.id,
    section: 'Countries',
    title: s.country + ' · Starting forces',
    country: s.id,
    open: 'Choose nation',
    keywords: [
      s.id,
      countryNames[s.id],
      s.capital,
      'army armies soldiers roster initial fielded troops manpower reserves',
      ...s.commands.flatMap((u) => [u.commander, u.at, u.name, u.trait, number(u.troops)]),
      ...(navalForces[s.id] ?? []).flatMap(([fname, adm, port, ships]) => [
        fname,
        adm,
        port,
        ...ships.flatMap(([sname, hull]) => [sname, hull, shipSpecs[hull].code]),
      ]),
    ].join(' '),
    steps: [],
    note: 'These are starting strengths in the 1939 scenario. Use Intelligence to check sightings during your campaign.',
  }));

export const topics = [...lessons, ...guides, ...world, ...naval, ...roster];
export const sections = Array.from(new Set(topics.map((t) => t.section)));
