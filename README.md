# Battleground · World War 1939

Run `npm ci` and `npm start` with Node 26. Open http://127.0.0.1:4200.
The game starts paused on 1 September 1939, with **Medium** difficulty and
**Long** pacing. Open **Campaign** in the top right to change either setting
while playing, or choose a nation to start again. Your troops wait for orders.
Germany's five opening marches into Poland are optional when you play Germany.

War Room sign-in checks both fields in the browser. On a shared device,
clear **Keep me signed in on this device** and use **Campaign → Sign out
of War Room** when finished. Signing out preserves saved campaigns.

## Play a quick battle

Choose **Quick battle** on the opening map or in **Battles**. Select the
sector at the top and use the flag to switch sides. Each exercise gives
you one batch of shells. Retry without changing the campaign or its saves.
The game keeps the lowest successful casualty count for each side and
sector on this device.

| Exercise | Germany | Poland |
| --- | --- | --- |
| Katowice · First contact | Win within 48h, under 8,000 casualties | Hold for 100h, under 18,000 casualties |
| Poznań · Race for relief | Win within 72h, under 16,000 casualties | Hold for 54h, under 23,000 casualties |

At **Poznań**, choose **Call reserves** to bring in one extra column.
As Germany, compare the faster armored corps with the infantry from
Breslau. Check how firing the barrage changes the time your spearhead
can hold. As Poland, a second attack is already on its way from Breslau.
Compare its arrival with the time your own relief column needs.

## Command a campaign battle

Select a battle marker, the first-contact alert or **Battles → Command battle**.
Your side is always on the left. The scene illustrates the terrain, weather
and forces in contact. The speaker enables optional battlefield sound.
The line shows each side's share of combat power. The stance table estimates
the next hour's losses using current conditions and the midpoint damage roll.
Select a formation, then choose a stance to give the order immediately.

**Watch battle** advances the whole campaign. You can also step one or six
hours at a time. Watch stops on a change of forces, a new low-morale warning
or battle resolution. Scrub the timeline or replay a finished engagement
with the campaign paused. Older records retain their original level of detail.

### Call reserves

In a live campaign battle, **Call reserves** looks up idle, manually
controlled formations within three road legs. They need at least 5,000
troops, 35% morale and 40% supply. Troops on duty keep their assignments.
Select a command to see the route, travel time, fuel, projected morale and
change in combat power. Compare movement modes and consider leaving a
rear guard before choosing **Dispatch**.

The **first break** estimate runs up to 96 hours of combat with the forces
already in contact. It uses midpoint damage rolls, current weather and
existing support. New orders, withdrawals and arrivals can change the
result. The power comparison uses today's line strength with and without
the new column at its estimated arrival time.

You can recall a reserve in transit. The column halts in its current sector.
Fuel already spent stays spent and any detached guard remains in place.
If the battle ends before relief arrives, the reserve halts automatically.
On contact, watch pauses and the timeline records who joined. Select a
flag below the graph to review the change in combat power that hour.

## Follow a campaign objective

Select the campaign title under the map detail controls at the start, or open
**Briefing** at any time. Choose a staff objective and select **Track**. The
map frames the relevant sectors. Gold numbers show work left to do and green
checks show conditions met. Select a marker to review that sector.

For example, as Germany, track **Open the corridor**. Compare the approaches to
Gdynia and Bydgoszcz before sending a column. Each preview shows travel time,
projected supply, combat odds and whether a command will remain behind. Select
a formation to inspect the full order. At Bydgoszcz, try **Plan both columns**
to compare a timed attack from two approaches. Check the timetable before
committing. The **Issue** button sends the order.

The tracker follows one objective through saves and can be removed with **×**.
The war log records when you meet, lose or recover it. Briefing retains the
first date you reached each objective. The normal campaign victory rules still
apply.

## Protect an attack from a counterattack

An assault uses the last friendly sector as its base. If an enemy strikes
that sector and nobody else can defend it, the attackers break off and turn
back to defend. A stationary garrison can keep the offensive going.

In **Move / Attack** or **Plans**, look for **Rear guard** on a road march.
Choose a division or corps to stay at the starting sector. Check the smaller
column's power and fuel estimate before committing. On a longer route the
guard stays at the start, so check the final approach separately.

This option needs an idle manual command with at least 40% supply and 35%
morale, able to spare a formation of at least 5,000 and retain at least 5,000.
Issuing the order detaches the guard immediately. Recalling the operation
leaves it in place. Use **Plan return** to reunite separated units.

## Movement and battle videos

Open **Army → Movement & battle videos**, or press **F1** and use the same
button above the topic list. The ten narrated recordings use a fresh German
campaign with opening orders off. The player has a lesson menu, chapter links,
adjustable speed, **Pause after each step** and a download button. Close the
manual to try an order in your campaign. Reopen the library in the same tab
to return to that step. The clock stays paused during training.

1. [Move a corps](src/assets/lessons/corps.mp4) from Breslau to Dresden and confirm arrival.
2. [Detach and reunite a division](src/assets/lessons/division.mp4) and inspect its regiments.
3. [Give orders on the map](src/assets/lessons/map.mp4) and compare transport modes.
4. [Send a corps and division together](src/assets/lessons/columns.mp4) and release a reserve on contact.
5. [Attack and read the battle](src/assets/lessons/attack.mp4) to compare combat strength and frontage.
6. [Coordinate a breakthrough](src/assets/lessons/breakthrough.mp4) and split duties after capture.
7. [Close an encirclement](src/assets/lessons/pocket.mp4) and track both wings.
8. [Deploy a front and fall back](src/assets/lessons/front.mp4) with a planned withdrawal.
9. [Train new formations](src/assets/lessons/reserves.mp4) and check the queue after a week.
10. [Time a joint assault](src/assets/lessons/assembly.mp4) and decide whether to wait for a delayed wing.

The videos use 720p MP4 with on-screen captions and synthesized English
narration. Only the selected recording loads. The in-game transcript and
portable manual use the chapter times in `src/app/components/manual/films.ts`.

## War council

Press **W** to plan while paused. **Advance to weekly review** resolves the same
hourly simulation as the clock. Respond to urgent reports, then press W to finish
the week. Compare stockpiles, battle casualties, prisoners and territorial changes.

- **Front priorities** deploys one headquarters for at least 14 days. Choose
  offensive support, defense or equipment repair. Protect the base and its route
  home. The Supply map shows its area. Attack previews identify visible troops
  that would lose their last supply route if the target fell.
- **Army & equipment** lets you exchange generals and order long-term specialist
  attachments. The commander's specialty, equipment condition, weapons, experience,
  support and reserves all affect combat. Expand **Compare combat factors** before
  marching and compare both sides in **Battles** after contact.
- **Raise forces** trains infantry or armored divisions, corps and armies at
  home depots. A cut supply line suspends training. **Industry → Raise reserves**
  is still available for an immediate green corps.
- **Supply roads** commits a motor pool to deliver loads to a forward dump.
  Use the Supply map to inspect the road and hold a mobile reserve at a nearby
  staging point. Decide whether to authorize a counterattack if the line falls.
  Trucks stop at a cut road. Troops can draw on the dump while awaiting relief.
- **Military maneuvers** can schedule infantry and armor together and call for
  artillery on contact. A substantial mix of both arms gives +15% power, up to
  +35% with artillery and clear-weather fighter cover. Check arrival morale and
  rest time. Marching columns bivouac at 65% fatigue and resume at 35%.
- In **Navy** choose how many aircraft to send and how many to hold on patrol.
  Bombers and escorts launch offshore. Follow them on the map and inspect losses
  in the Admiralty action log. Bring depleted air groups back to port for replacements.

The historical examples for the truck route and reserve orders are the
[Red Ball Express](https://www.nationalww2museum.org/war/articles/red-ball-express)
and the [relief of Bastogne](https://achh.army.mil/history/book-wwii-iiicorpssurgbastogne/).
The simulation uses its own load sizes, travel times and combat modifiers.

### Try an opening campaign

Start as Germany on Medium with opening orders off. Pause and open **Military
maneuvers → All theaters**. Compare the available spearheads before assigning the XIX Panzer
Corps. Both of these plans need that corps, so committing to one rules out
the other until you release it.

- **Open the corridor at Gdynia.** Coordinate with Army Group North. A quick
  capture can reconnect East Prussia. Check the Supply map after the advance
  and leave a mobile reserve close enough to defend the road. A corps ordered
  to reinforce from the far side of a broken corridor may never get there.
- **Attack Poznań.** Coordinate with Army Group South. Check the defenders'
  anti-tank guns and compare both approaches. Keep a batch of shells and the
  supporting air wing available until contact. If only one column arrives, it
  has to fight alone until the other joins.

While the columns are on their way to Poznań, select **Army Group South →
Field orders → Repair railway**. Use **Other commands at this objective** to
switch to **XIX Panzer Corps**. Choose **Łódź** and order the advance.
**Prepared** waits for 80% supply. **Rapid** accepts 40%. Both require fuel,
rested troops and a garrison of at least 5,000 unless you explicitly allow
the column to leave the road unguarded. The order covers one more objective.

To preserve a defending army, open **Field orders → Defense in depth**.
Choose a supplied exit and a morale threshold of 55%, 40% or 25%. The rear
guard keeps fighting while the army disengages. Cutting the road or breaking
the defenders can prevent escape. On Medium and Hard, enemy commanders can
also withdraw and train replacements. Fly reconnaissance over their depots
and check **Intelligence** for signs of recruitment.

After contact, compare **Battles** with the forecast and check the next
objective's projected supply. If the advance would outrun the trucks, wait
for rail repairs, shorten the supply road or build up the forward dump.
Use **Raise forces** early enough for the new formation to train while the
first operation is underway.

The campaign covers the whole world: 52 nations, 580 sectors, 1,192 road and
rail corridors and 298 harbors on one map that wraps around the globe. Japan,
China, Manchukuo, Australia, New Zealand, Canada, the whole United States with
Alaska, Hawaii and the Philippines, Latin America, Africa, the Middle East and
the colonial empires of 1939 are all playable or contestable.

## The Battleground Series

Select **Battlegrounds** at the bottom of the screen or press **B**. Sixteen
illustrated campaigns, from Fall Weiss in 1939 to August Storm in 1945, play
out phase by phase on the game's own map with animated attacks, landings, air
strikes, supply lines, encirclements and retreats.

### Play a field drill

Use **Play drill** on the opening Army card or choose **Start drill** in any
of the 16 lessons. Each exercise stages a local front on the September 1939
map using your current pace and difficulty. Deployments, garrisons, borders
and opponents are adjusted to practise the maneuver.

1. Select a numbered objective in the briefing or on the map. Review the
   suggested order, then issue it or choose your own force and route.
2. Run the clock. Holding a sector requires a supplied, stationary command.
   Digging in requires level 2. Naval strikes and bombardments count when
   they hit. Patrols and fleet bases must still be in position at the finish.
3. Meet both objectives together. The clock stops at the winning hour or
   deadline. The report shows completion times and the medal earned.

For a first run, try **Fall Weiss**. Preview and issue both motorized orders
before starting the clock. For a naval challenge, try **Midway**. The clock
pauses after rebasing so you can dispatch the strike on Wake.

Open the drill title to retry, change exercises or **Return to campaign**.
Your campaign waits in the same tab. If tab storage is available, reloading
during practice restores the campaign and ends the drill. Exercises never
write to the manual or weekly save slots. The series shows the fastest wins
on this device for the current difficulty and pace.

| # | Campaign | Theater | Strategy it teaches |
| --- | --- | --- | --- |
| 1 | Fall Weiss · Poland 1939 | Europe | Converging thrusts, bypassing a salient, guarding the flank |
| 2 | Khalkhin Gol 1939 | Asia | Building supply first, pin and envelop |
| 3 | The Winter War 1939–40 | Europe | Forest and winter defense, cutting road-bound columns |
| 4 | Weserübung · Norway 1940 | Europe | Seizing ports, simultaneous landings |
| 5 | Fall Gelb · France 1940 | Europe | The feint, the Ardennes, evacuation |
| 6 | Battle of the Atlantic 1939–43 | Europe | U-boat wolfpacks, ASW destroyer escorts, carrier hunts |
| 7 | The Desert War 1940–42 | Africa | Supply range, fortress harbors, sea lanes |
| 8 | Barbarossa 1941 | Eastern Front | Encirclement, space, mud and rail reserves |
| 9 | Pearl Harbor and the Southern Operation | Pacific | Carrier strikes, simultaneity, straits, oil |
| 10 | Midway 1942 | Pacific | Carrier reconnaissance, concentration, distance |
| 11 | Guadalcanal 1942–43 | Pacific | Island supply contests and attrition |
| 12 | Stalingrad 1942–43 | Eastern Front | Weak coalition flanks, airlift limits, breakout timing |
| 13 | Overlord 1944 | Europe | Deception, harbors, breakout |
| 14 | Bagration 1944 | Eastern Front | Deep operations on multiple axes |
| 15 | Island Hopping 1943–45 | Pacific | Shore bombardment, submarine blockade, air base range |
| 16 | August Storm 1945 | Asia | Converging fronts against an overextended defense |

## Naval warfare, carriers, wolfpacks and shipyards

Open **Navy** or click a blue anchor fleet badge on the map to command historical
task forces and named warships:

- **United States**: U.S. Pacific Fleet (*USS Enterprise*, *Lexington*, *Saratoga*,
  *Arizona*, *Pennsylvania*, *California* at Pearl Harbor), U.S. Atlantic Fleet
  (*Yorktown*, *Ranger*, *Texas* at New York) and U.S. Asiatic Fleet (Manila).
- **Japan**: 1st Air Fleet · Kidō Butai (*IJN Akagi*, *Kaga*, *Sōryū*, *Hiryū* at
  Hiroshima), Combined Fleet (*Nagato*, *Mutsu*, *Kongō*, *Haruna* at Tokyo), China
  Area Fleet (Shanghai) and 4th Fleet (Truk).
- **Germany**: Kriegsmarine Surface Fleet (*KM Scharnhorst*, *Gneisenau*, *Admiral
  Hipper*), Panzerschiff Raiders (*Admiral Graf Spee*, *Deutschland*) and Karl
  Dönitz’s *U-Bootwaffe* wolfpacks.
- **United Kingdom**: Home Fleet (*HMS Ark Royal*, *Hood*, *Nelson*, *Rodney* at
  Inverness), Mediterranean Fleet (*Warspite*, *Eagle* at Alexandria), Force H
  (*Renown* at Gibraltar), Western Approaches Escorts (Liverpool) and Eastern Fleet
  (*Repulse*, *Hermes* at Singapore), alongside Italian, French, Soviet, Canadian,
  Australian and Dutch squadrons.

| Naval mission | Effect |
| --- | --- |
| Patrol | Guards sea lanes, escorts convoys and landings, hunts enemy raiders with ASW destroyers and spots coastal forces |
| Raiding | U-boats and surface raiders cut enemy convoy supply (up to −35%) and drain hostile fuel and grain stocks |
| Strike | Aircraft carriers strike enemy fleets and ports beyond gun range, then rearm for 36 hours |
| Bombard | Battleships and cruisers shell enemy coasts (+22% friendly land attack power and escorted amphibious landings) |
| Intercept | Steams at flank speed to force a three-phase naval battle (carrier air → gunnery → torpedoes & ASW) |
| Rebase / Repair | Transfers to a friendly port up to 9,500 km away along open straits, or repairs damaged hulls in dockyard |

Use **Naval shipyard** in the **Navy** tab to lay down new Aircraft Carriers (`CV`),
Battleships (`BB`), Cruisers (`CA`), Destroyers (`DD`) and Submarines (`SS`)—including
*KM Bismarck*, *USS Hornet*, *USS Iowa*, *IJN Shōkaku*, *IJN Yamato*, *HMS King
George V* and *HMS Illustrious*. Upgrading a port to level II or III shortens
construction time and accelerates repairs.

## How to fight and win battles

1. **Preview with Move / Attack**: Read the **Tactical Assessment** card (`Favorable`,
   `Even`, `Risky` or `Unknown`). If enemy strength is `Unknown`, use the one-click
   **Fly Air Recon** button before marching blind.
2. **Flank from two sectors instead of crowding one road**: Single-road **Frontage**
   caps how many troops can fire at once (`180k` plains, `130k` hills, `105k` forest,
   `65k` mountains). Use **Coordinate flank** (or **Send to flank** mid-battle) so a
   second army attacks from another neighboring sector—unlocking **+35% flanking
   firepower**, **+35% wider frontage** and **1.5× enemy morale loss**.
3. **Stack Combined Arms in one click**: Right from the attack preview or active
   battle card, trigger **Artillery shells (+25%)**, **Pontoon train** (cancels `−22%`
   river crossings), **Bomb defenders** (Lv. II+ airbase), **Fighter cover (+15%)**
   and **Shore bombardment (+22% coastal power + escorted 85% amphibious landings)**.
4. **Control Stance & Halt early if outnumbered**: Toggle **Assault +20%** directly on
   the **Army** card to finish a breakthrough, or **Dig in + Cautious (+12% defense)**
   to hold a line. Watch the green/red **battle tug-of-war bar** on the map and Army
   card—click **Halt** before `15%` morale to break off cleanly instead of routing.
5. **Encircle fortresses**: Bypass entrenched mountain/fort defenders using **Supply →
   Encirclement planner** or starve overseas ports with **Navy → Raiding** wolfpacks.
   Isolated armies lose `65%` combat power and surrender when rations run out.

## World map, sea lanes and straits

Zoom out with **−** to see the globe. The map is a Mercator projection centred
on 39°E and wraps east–west at 141°W, the Alaska–Yukon frontier, so the
Atlantic, Europe, Asia and the Pacific stay continuous. Keep dragging east past
Hawaii and you arrive in the Americas. All gameplay distances are geodesic.

Convoys sail a one-degree ocean grid. Seven narrows are commanded by a sector:

| Strait | Commanding sector | Closing it |
| --- | --- | --- |
| Strait of Gibraltar | Gibraltar | London to Alexandria grows from about 6,000 km to 22,800 km |
| Suez Canal | Suez | Bombay to London grows from 12,400 km to 20,700 km |
| Panama Canal | Panama | New York to San Francisco grows from 10,300 km to 25,600 km |
| Turkish Straits | Istanbul | Seals the Black Sea |
| Danish Straits | Copenhagen | Seals the Baltic |
| Singapore Strait | Singapore | Forces the long way round Sumatra |
| Bab-el-Mandeb | Aden | Closes the Red Sea from the south |

A strait is closed to you while a country at war with you holds its sector.
Diamonds on the map show who holds each one; a red ring means it is closed to
you. Sea supply costs 12 for a short crossing plus one per 1,000 km beyond
2,000 km, up to 30.

Japan, Manchukuo and China begin at war with each other but outside the two
coalitions. Japan holds 15 Chinese sectors. The dominions are at war with
Germany. Victories shift neutral alignment, weighted by distance from the
battle, so a German victory in Poland barely moves Japan.

## Field manual and starting armies

Select **Before you begin** (in the command panel welcome bar, bottom footer,
Campaign menu or Field manual header) to watch a **condensed 7-chapter animated
video overview** covering time controls, land & sea orders, flanking & combined
arms, supply & encirclements, carriers & wolfpacks, industry & air missions,
and diplomacy—with selectable chapters, **Pause / Play**, **Stop** whenever you
want, and **Skip** if you already know the rules.

Follow the [first campaign walkthrough](HOW_TO_PLAY.md#first-campaign) or
search the [complete field manual](HOW_TO_PLAY.md). Run `npm run manual`
after changing the in-game instructions or starting forces. The test suite
compares the portable guide with the text and rosters used in the game.

Open **How to play** or press **F1** or **?**. Every instructional lesson and
guide includes an interactive **Animated Tactical Demonstration** at the top of
the page—showing step-by-step map maneuvers, converging arrows, battle
tug-of-war bars and the exact UI buttons clicked on the command panel, complete
with **Play / Pause**, **Replay** and clickable chapter tabs. Search for an
order, a rule, a commander or a country. **Choose nation** shows the troops in
the field and reserves separately for all 52 countries. Finland starts with
144,000 under Mannerheim at Helsinki and another 410,000 in reserve.
Intelligence and map counters depend on observation once the campaign starts.

Search **raise armies** to check your country's current resources. To form a
corps, hold your capital and use **Industry → Raise reserves** with 50,000
reservists, 90 steel and 15 free industrial capacity. The corps appears at
the capital and needs training.

## Difficulty and campaign length

| Difficulty | What computer commanders may do |
| --- | --- |
| Easy | Defend their positions, reinforce, withdraw and evacuate. They never enter hostile sectors, even to retake lost ground. |
| Medium | Defend until you attack their country. Only that country can counterattack you. It can also recover its own land under your occupation. |
| Hard | Attack first on land or by sea against existing enemies. A computer-controlled Germany opens the campaign against Poland. Neutral borders still apply. |

Land and naval attacks count when your troops reach enemy territory, including
unguarded sectors. Offensive air and missile missions count at launch, even if
intercepted. Reconnaissance, declarations, canceled marches and liberating your
own home territory do not trigger retaliation. The first strike is recorded across
difficulty changes and cleared by an armistice. See **Diplomacy** or **Briefing**
for each country's position. Lowering difficulty cancels prohibited enemy orders.

In **Long** campaigns, hourly combat exposure is one third of Standard. After
opening orders each computer nation can send one new offensive column every
14 days. Defense and recovery of home ground have no such delay. Every 14 days,
resting formations with at least 60% supply and no hunger can draw up to 2% of
authorized strength, capped at 5,000 soldiers. Each thousand replacements or
fraction thereof uses one steel, with 20 steel kept in reserve.

A country in Long mode can relocate supply to a remaining home sector. Its
capital must be occupied for 90 continuous days and its support must fall to 15%
or lower or its army must be eliminated before it capitulates. Liberation resets
the clock. **Standard** uses the original battle pace, immediate capital checks
and manual reinforcement. Neither pace has an end date. Continue after victory
to stay in the same world.

## Commanding an army

Choose a nation from the flag panel. The campaign menu offers a manual save and a
separate rolling autosave every seven game days. Both are local to the browser.
Saves predating difficulty use Medium and Standard. Existing player orders remain
in place. Inspect **Briefing** to halt unengaged land orders before resuming.

| Control | Effect |
| --- | --- |
| Space, 1, 2, 5 | Pause, resume or set speed |
| Period or Shift + Period | Advance one hour or up to one day. Urgent reports pause time by default. |
| Wheel, pinch, + and − | Zoom from 1× to 40× |
| R or Scale | Pause to view your army's spread, compare travel or measure a route. Escape restores the previous camera. |
| Double-click a friendly counter or select a level above the map | Open corps at 4×, divisions at 8× and regiments or support battalions at 16× |
| Move / Attack | Select a destination, optionally route through a friendly sector, inspect the terrain and compare movement modes |
| Right-click a destination | Send a quick march or motorized order immediately |

Select a smaller rectangle to inspect its troops and parent formation. Linked
counters show the command hierarchy. They travel together until detached. Halt a
supplied formation outside combat, select the subordinate unit and choose **Detach for
independent orders**. Halt both forces in supply in the same sector to rejoin.
Survivors return to the parent with their losses, fatigue and equipment condition.
If the detachment is away, open its commander card and choose **Plan return**.
Review the route, choose March, Forced or Motorized and select **Return and rejoin**.
That detachment marches home alone. If the parent leaves or the meeting point
falls, the return order stops. If the parent surrenders, survivors stay independent.

## Holding a front

Select a supplied army at rest and choose **Army → Hold Front**. Choose the
first and last sectors from the lists or **Pick ends on map**. With Germany's
opening orders off, try Army Group South from Breslau to Gleiwitz via Oppeln.
Review the troop counts and routes, then choose **Deploy front**. Headquarters
retains troops at the first post. Detached corps march to the other posts, rest
when exhausted and dig in on arrival. **Review front** shows uncovered sectors.
**Stand down** leaves the corps separate. **Regroup** brings them back to
headquarters with their remaining troops. Keep headquarters in place during recall.

On the political map the line follows current control. A dashed stretch means
defenders fill less than 65% of the estimated frontage. This is a map estimate
and has no effect on combat. Recon marks observed weak enemy sectors in red.
Select a formation to see a vulnerable supply road in gold. A red perimeter
and a ration countdown mark isolation. Planned movements use dashed arrows.
Broad arrows mark your completed land captures and fade over seven game days.

## Reading the scale of the theater

Open **Scale** below the zoom controls. **Army span** groups your field troops
at their current positions. Each full gold square represents 1,000 people.
The line connects your two farthest commands. The opening German deployment
has 1,652,000 troops across seven commands spanning about 658 miles.

**Across Europe** traces the modeled road network from Lisbon to Baku. Drag
the day slider to compare foot travel at 22 km/day with a motor column at
68 km/day. **Measure** lets you select any two sector centers. The ruler ignores
borders and delays, issues no orders and reports direct distance when there
is no connected road. For real operational forecasts use **Move / Attack**.
Distances are approximate and measured on the globe.

## Planning an operation

Open **Plans → Field orders**. A land operation can coordinate multiple formations
against one objective. Select the forces, set each movement mode and choose up to
ninety days of preparation. A unit already moving must halt before joining a new plan.
Issuing a plan replaces the selected opening orders and leaves other commands alone.

| Release condition | What the formation does |
| --- | --- |
| Timed arrival | Rests until its calculated departure, then moves toward the shared objective |
| On contact | Waits for a confirmed battle involving your forces at the objective, then starts moving |
| After capture | Waits for friendly control of the objective before marching |

For example, in a fresh German campaign, choose Poznań, add the 7th Panzer Division
to Army Group South, then assign the 10th Army **On contact**. Review the two timed
approaches, the reserve's separate travel time, projected fatigue and fuel, then issue
the operation. **Show routes** isolates those columns on the map. Blue lines indicate
waiting units and red lines show marches. **Recall unengaged** cancels orders for
columns outside combat.

### Timing a joint assault

With two or more timed columns and an enemy objective, set **Attack timing**.
The default **Attack on arrival** favors speed. With a **12, 24 or 48 hour**
limit, the first arrival starts the countdown. Early columns hold on their own
approaches and defend against attacks there. Each needs at least 40% supply,
45% morale and 25% equipment, with fatigue below 65%. Check the staff warnings
before issuing orders. A reserve released on contact or after capture stays
out of this count.

Reopen **Plans** to see which column is delayed and how long remains. Use
**Allow separate attacks** to lift the hold. A missing timed column or a
missed deadline calls off the operation and pauses the game for new orders.

Use **Artillery on contact** to request support for one timed column. Keep
one shell batch available and maintain its supply route. The battery uses
the batch when combat begins and gives that column 25% extra firepower for
72 hours. The request leaves shells available for other battles until then.

Compare the two approaches to Poznań in the example above. A joint attack
can bring both infantry and armor into the opening exchange. Sending the
first column straight in can save time if the defenders are weak. Compare
the projected frontage, combined arms and condition of each column at contact.
Motorized estimates show when current fuel would run out and include the
slower march on foot. Resupply and other demands can change that point.
Once in combat, a column stops burning travel fuel. Combat fuel still applies.

Waiting units keep their entrenchment and consume no motor fuel. Changes in traffic,
weather, access or combat can split the planned arrival times. A defensive relief
order stops if its destination falls. Offensive reserve watches expire seven days
after the planned arrival and defensive watches expire after thirty days.

## Grand operations

Choose **Plans → Grand operations** to coordinate several armies over weeks
or months. Each axis has a command, movement mode, optional waypoint and
final objective. The staff plots a land route that accounts for terrain,
political access and observed defenders. Each waypoint and hostile sector
becomes a separate phase objective. **Preview axes** shows numbered stops.

For a two-phase example, start as Germany on Easy without opening orders.

| Command | Movement | Waypoint | Final objective |
| --- | --- | --- | --- |
| Army Group South | March | Częstochowa | Łódź |
| 10th Army | Motorized | Kraków | Radom |

Set seven days of preparation and three days to regroup. The staff times
departures to coordinate contact. The second phase waits until both armies
arrive and complete that rest. You can allow up to 90 days for preparation
and another 90 between phases. **Wait for my orders after each regroup**
holds the line indefinitely until you select **Release next phase**.

**Run to phase end** advances the hourly simulation at 24×. Pause at any time.
Urgent reports interrupt the clock when automatic pauses are enabled. A lost
command, closed route or conflicting order can interrupt the operation.
Review the cause in Plans and retry or cancel. Saving preserves phase progress,
including a hold for orders. Estimates exclude combat delays and future weather.

## Encirclement and relief

1. Start as Germany on Easy with opening orders off. Open **Supply** and
   select **Kraków Army · Katowice**. **Show ring** marks the projected pocket
   in red and the two sectors to take in gold. Select the heading to return.
2. Assign different commands to Częstochowa and Kraków. The planner uses
   the fastest combination that covers the most reachable objectives. Check
   fuel, opposition and departure times, then issue the timed orders. Review
   or recall either wing in **Plans**. Orders aim for simultaneous contact.
   Fighting on either approach can delay capture.
3. Return to **Supply** as the campaign advances. The last twelve operations
   retain their original objectives across saves. Check the guards and watch
   for relief. If the target leaves observation, send Recon. Removing a
   tracker leaves the orders intact.
4. To rescue your own isolated army, compare the ration deadline with the
   preview times for marching out, emergency breakout and outside relief.
   Breakout doubles base marching speed and permanently abandons half the
   equipment on issue. Allow time to fight at the objective. A successful
   airlift can restore up to three days of rations. Reopening supply resets
   the isolation clock immediately.

The planner finds a minimum set of sectors separating the target from its
current base. It includes allied access and convoy routes and assumes enemy
fuel is available. A direct connection to the base can prevent isolation.
Recheck the plan after territory changes, a port reopens or a base relocates.

## Reading the battle report

All forces reaching a sector in the same hour participate in a single exchange.
The **Battles** desk records the reason for contact, the forces committed on both
sides and the change in effective combat power. Expand each command to inspect
casualties and readiness. Samples are kept at six-hour intervals and at the latest
hour of contact.

If morale drops below 15%, the army can rout. Surviving troops automatically
retreat one or two friendly sectors from their position toward supply. An
attacker first withdraws from the objective to its approach sector. The game
resolves this immediately. **Show retreat** replays the withdrawal on the map
without advancing time. Open **War log → Find army** to locate the survivors.
While they regroup, **Army** shows the route, morale at the break and hours
until movement resumes. The battle report retains the route after recovery.
Older saves can link an unambiguous army name to its current position, but
only new retreats have a recorded path.

Terrain and visibility limit frontage. Under clear skies, up to 180,000 troops per
side can fight on a single plains approach, compared with 65,000 in mountains.
Additional approaches open room for more troops. An approach needs at least 2,500
troops and 5% of the attacking strength to count toward a flank. This prevents a
small scouting party from granting an entire army a flanking advantage.

## How decisions are made

- Computer commanders weigh visible pressure, nearby reserves, terrain, supply
  and defender strength before issuing orders allowed by the difficulty setting.
- Every six hours during combat, computer commanders compare the estimated time
  until the defenders break with relief travel times. They can send available
  reserves, protect a road to the capital or keep their existing positions.
- The planner compares travel time across a network of 1,192 corridors. Roads follow
  modeled approaches through the relief. A route preview forecasts a copy of the
  column hour by hour with current weather, traffic and supply conditions. It tracks
  fatigue, scheduled rest delays and expiring support. Combat, future changes in
  ownership, weather and fuel shortages can change arrival times.
- **Supply** traces the route to the capital, including port connections when needed.
  **Production** reserves industrial capacity and steel for finite equipment batches.
  Deploy field stores and choose a stance from the commander's panel.
- **Recon** shades territory beyond current observation. Dated contacts last at most
  seven days. **Intelligence** lists the source of each sighting. **Battles** records
  the forces, last observed balance, attack directions, conditions and losses at contact.

## Build and checks

- `npm run build` produces the static app in `dist/battleground/browser`, configured in vercel.json and Capacitor.
- `npm test` checks the simulation with coverage.
- `npm run test:browser` requires Chrome and checks both desktop and phone layouts.
  Set `PLAYWRIGHT_BASE_URL` to a locally served production build to run the same checks against it.

## Deploying to Vercel

Vercel builds the commit on GitHub. Compare the hash in the clone log with
`git rev-parse --short HEAD` before retrying a failed deployment. Redeploying an
older revision will reuse its old files. Use Node 26.x in Vercel project settings.
See the [deployment fix and verification notes](DEPLOYMENT.md).

The Angular standalone app uses Ionic and an HTML canvas. All simulation data stays on device.
The 580 operational sectors, September borders, colonial possessions, initial alliances,
formation names and strengths are gameplay approximations. Smaller American and Arabian
states are grouped with a neighbor. Corps and divisions are generated from army strength.
Movement and combat resolve by sector. Smaller units can receive independent orders on that
same network. Convoys and industry are abstracted. Native mobile projects are not included.

## Assets

The campaign uses public-domain [Natural Earth](https://www.naturalearthdata.com/) 1:10m
countries, rivers, lakes and [shaded relief](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/).
The processed map is checked in. To rebuild it, put ne_10m_admin_0_countries.zip,
ne_10m_rivers_lake_centerlines.zip, ne_10m_lakes.zip and SR_HR.tif in .cache/map.
Add ne_10m_rivers_europe.zip and ne_10m_populated_places_simple.zip. Run
`python tools/theater.py`, `python tools/frontiers.py` and `python tools/terrain.py` in order from the project root
with NumPy, SciPy, Shapely 2.1+, pyshp and Rasterio installed.

The terrain compiler caches [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
and produces 138 fine elevation sheets for Europe and the Mediterranean, 312 coarse sheets for
the rest of the world and an atlas with river detail, settlements and road profiles. The world
compiler also writes the sea-lane grid and strait tags into the theater. Elevations use modern
data. The road and rail network is modeled,
and woodland and wetland symbols illustrate sector terrain. See the
[map credits](src/assets/terrain-credits.txt) for the contributing surveys.

The army banner in `src/assets/images/column.png` is fictional artwork generated with
the built-in imagegen tool. Its prompt follows.

> Create a very wide cinematic landscape black and white silver-gelatin archival 1939 newsreel photograph for a strategy game panel background. On the far right side a column of three helmeted infantry soldiers in wool overcoats, canvas field packs, walking away from the camera across rough fields, seen from behind, at right in the foreground with their upper bodies and helmet silhouettes clear against the light grey misty sky. In the right midground a 1939 Panzer III tank, moving away in a cloud of road dust. Soft layers of hills and tall trees receding into a cloudy horizon. The left half must be empty, dark out of focus smoke and landscape shadow with no figures. High contrast, moody atmospheric texture, realistic period documentary photography and fine film grain. Compose as a 3:1 panoramic strip, all important content in the middle horizontal third of the image on the RIGHT. No borders or frame, no lettering, no flags or insignia, no color, no faces, no graphics.
