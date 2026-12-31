# 2026.12.30-00004 · 30 December 2026

R31 lets players call reserves from a live battle. Compare the route,
time to contact, estimated first break and combat power before issuing
a march. Keep a guard at the origin, recall the column or take command
when it arrives. The timeline records arrivals and the change in power.
Added Race for relief at Poznań with separate attack and defense goals.
Reworked the battle layout for smaller displays and updated the field
manual. Tested dispatch, saves, fuel shortages, route closures, recall,
early battle resolution and both exercises. Followed the shared global,
TypeScript and Angular guides with the Expert Prompt Engineer, JavaScript
Game Developer and UI/UX Designer personas.

Kept mobile alerts clear of the army button beneath the objective row.
Verified War Room login on desktop and phone layouts. Added a check that
the right password with a different username keeps the campaign locked.

# 2026.12.30-00003 · 30 December 2026

R30 opens live battles from the map and contact alerts. Compare losses,
change stance, call in support or break off an attack. Watch pauses for
reinforcements and low morale. The animated field and replay show how
orders, weather and losses shaped the fight. Added optional battlefield
audio with the Sound skill. Quick battle lets players attack or defend
Katowice, retry and keep a personal best without affecting campaign saves.
Tested both sides, changing orders mid-battle and replaying saved battles.
Followed the shared global, TypeScript and Angular guides with the Expert
Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.30-00002 · 30 December 2026

R29 resolves counterattacks against exposed approaches before either side
can occupy a sector. A separate guard can defend while the assault continues.
Move / Attack and Plans now let players detach a division or corps on issue
and compare the remaining force, fuel and combat odds first. Updated phone
route framing and the field manual. Tested simultaneous battles, saved
detachments, recalls and six 22-day campaigns with and without counterattacks.
Followed the shared global, TypeScript and Angular guides with the Expert
Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.30-00001 · 30 December 2026

R28 makes staff objectives playable from the briefing and map. Track one
objective across saves, inspect every sector, compare independent approaches
and draft a timed attack. The war log records changes and the briefing keeps
the first completion date. Soviet garrisons, Chinese supply lines and British
and Italian port objectives now check local conditions. Updated the field
manual and tested the opening campaign on desktop and phone viewports.
Followed the shared global, TypeScript and Angular guides with the Expert
Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.27-00005 · 27 December 2026

Added optional joint assaults, readiness warnings, assembly deadlines and
artillery requests in Plans. Motorized forecasts include the march on foot
after fuel runs short. Columns stop paying for road travel when they arrive.
Detached formations can preview a return route and rejoin their parent on
arrival. Added the narrated lesson Time a joint assault, updated the field
manual and tested delayed attacks, saves and returns. Followed the shared
global, TypeScript and Angular guides with the Expert Prompt Engineer,
JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.27-00004 · 27 December 2026

Added nine narrated movement and battle videos with 117 timed steps. The
recordings follow orders in the game, including a corps marching to Dresden,
detaching and rejoining a division, selecting map counters, preparing a
multi-column attack and checking first contact at Poznań. The library supports
chapter seeking, captions, transcripts, speed selection, step pauses, session
bookmarks and MP4 downloads. Added player tests and updated the portable
manual. Followed the shared global, TypeScript and Angular guides with the
Expert Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.27-00003 · 27 December 2026

Armies can take a second objective, dig in or repair captured railways.
Field orders let players split a coordinated attack, set supply requirements
and decide whether to risk an open flank. Defenders can prepare a withdrawal
and must hold a viable road while disengaging. The map, reports and saved
campaigns preserve the orders and show why a command is waiting.

On Medium and Hard, opponents can preserve a losing force and pay to train
replacements. Air reconnaissance can reveal staging depots. Updated the field
manual, opening campaign example and regression tests. Followed the shared
global, TypeScript and Angular guides with the Expert Prompt Engineer,
JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.27-00002 · 27 December 2026

Added an express supply road and mobile reserve orders to the War council.
Damaged rail links on occupied ground now strain supply as armies advance.
Trucks move consumable stocks on a fixed route. Nearby troops can draw on
delivered supplies while isolated. Losing a road stops deliveries and losing
the forward dump destroys the stockpile. The Supply map and council show
exposed sectors, demand, available loads and response times. Players can order
a reserve to reinforce on contact and decide whether to authorize a counterattack.

Updated the field manual, regression checks and save handling. Followed the
shared global, TypeScript and Angular guides with the Expert Prompt Engineer,
JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.27-00001 · 27 December 2026

Added a weekly War council, field headquarters, commander exchanges, specialist
equipment production and parallel training for infantry and armored formations
from divisions through armies. Combat forecasts and reports show how leadership,
weapons, readiness, reserves, terrain and combined arms affect the result.
March orders plan rest. Supply previews identify forces at risk of encirclement.
Coordinated attacks can call for artillery and fighters at contact. Carrier groups
launch from offshore, intercept enemy waves, recover survivors and replenish at
base. The naval log separates air strikes, gunnery, torpedoes and ASW.

Updated the manual, save handling, AI planning and simulation and browser checks.
Followed the shared global, TypeScript and Angular guides with the Expert Prompt
Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.26-00001 · 26 December 2026

Added a WWII Supreme Headquarters War Room login gate (`login.component.ts`,
`auth.service.ts`, `app.component.ts`) requiring authorized credentials before
mounting the campaign simulation or map, with show/hide password toggle,
optional device session persistence, and a **Sign out of War Room** action in
the Campaign menu that locks the application while preserving saved campaigns.
Added unit (`auth.test.ts`) and desktop/mobile Playwright E2E coverage
(`login.spec.ts`). Followed the shared global, Angular and TypeScript guides
with the Expert Prompt Engineer, JavaScript Game Developer and UI/UX Designer
personas.

# 2026.12.25-00021 · 25 December 2026

Added two live objectives and a timed medal challenge to each of the 16
Battleground Series lessons. The briefing and map labels open order previews.
Exercises remember best times per difficulty and pace, pause for follow-up
orders and keep the original campaign separate from practice. Added coverage
for real movement, supply, combat, naval orders, retry, deadlines and recovery.

Kept order confirmation in reach on shorter screens, synchronized the naval
destination selector with the planned mission and reused maneuver, theater and
port calculations while the simulation is unchanged. Updated the field manual.
Followed the shared global, Angular and TypeScript guides with the Expert
Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.25-00020 · 25 December 2026

Added the live WWII Military Maneuvers planner (`maneuvers.service.ts`),
`Shift+Click` multi-army Strike Groups, 1-click Theater Jump pills (`T`),
priority `Next action` cycling (`N`), and optional Theater/Admiralty/
Quartermaster Staff delegation (`theater-command.service.ts`) so long
full-world campaigns stay 100% under manual grand-strategic control while
helping players discover, preview on the map and execute coordinated pincers,
Kesselschlacht encirclements, Blitzkrieg spearheads, joint naval-gunfire
amphibious landings, strategic strait/oilfield strikes and carrier/wolfpack
raids. Synchronized Field Manual video walkthroughs and `HOW_TO_PLAY.md`.
Followed the shared global, Angular and TypeScript guides with the Expert
Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.25-00019 · 25 December 2026

Eliminated UI and canvas overlaps across desktop, laptop (`1280×720` /
`1050×720`), tablet (`820×700`) and mobile (`390×844`) viewports: refined top
header flex/overflow breakpoints so stockpiles, clock, speed and `+1h` step
controls never collide or wrap onto map controls; constrained Navy `.fleet-card`
rows inside the command panel; lifted toast notifications above the bottom
Headquarters desks bar and into the open mobile map corridor; shifted and
centered the map scale bar clear of the left panel and bottom desks; added true
rotated bounding boxes and capital-first collision priority in `cartography.ts`,
shared 2D spiral collision avoidance across army, fleet, battle and sector
annotations in `counters.ts`, and a dedicated minimum-penalty post-arrow unit
pill pass in `battlegrounds.component.ts`; compacted mobile modal headers and
cleared Headquarters battle statistics rows. Followed the shared global,
Angular and TypeScript guides with the Expert Prompt Engineer, JavaScript Game
Developer and UI/UX Designer personas.

# 2026.12.25-00018 · 25 December 2026

Replaced legacy Europe-pixel weather thresholds with authentic global climate
and seasonal warfare (`weather.service.ts`): high-latitude northern and
southern winter blizzards, spring/autumn Eurasian Rasputitsa mud, Indo-Pacific
summer monsoon mud and typhoons, and dry arid North African/Arabian desert
skies (displayed on the Province panel). Added double-yield historic WWII
strategic oilfields (`Baku`, `Ploiești`, `Abadan`, `Palembang`, `Balikpapan`,
`Maracaibo`, `Houston`, `Mosul`, `Grozny`, `Maikop`), tailored major-power
theater directives (`US`, `JP`, `GB`, `SU`, `CN`, `IT`, `FR`, `DE`), six
nation-specific historical WWII Cabinet Decisions, AI converging 2-front
flanking, and AI offshore shore-bombardment support on a fast 6-hour Admiralty
cadence. Followed the shared global, Angular and TypeScript guides with the
Expert Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.25-00017 · 25 December 2026

Added the selectable, skippable and stoppable "Before you begin" condensed
7-chapter animated video overview (`intro.component.ts`, `demos.ts`), covering
every Field Manual system (time & victory, land/sea movement & attack previews,
flanking & combined arms, supply & encirclements, carriers/wolfpacks & straits,
industry & air missions, and diplomacy & Grand Operations), accessible from the
opening command panel card, footer, Campaign/Choose Nation menus and Field
Manual header. Followed the shared global, Angular and TypeScript guides with
the Expert Prompt Engineer, JavaScript Game Developer and UI/UX Designer
personas.

# 2026.12.25-00016 · 25 December 2026

Improved hands-on campaign playability: added 24× speed and +1d clock controls,
one-click Resume inside pause alerts, direct map destination clicking from Move
/ Attack, automatic amphibious Transport selection across sea lanes, Next idle
army cycling and live roster statuses, one-click neutral war declaration,
staging and air recon from the Province panel, sorted active wars in Diplomacy,
reserve echelon rotation behind narrow frontages, and gradual field entrenchment
erosion under sustained bombardment. Followed the shared global, Angular and
TypeScript guides with the Expert Prompt Engineer, JavaScript Game Developer
and UI/UX Designer personas.

# 2026.12.25-00015 · 25 December 2026

Embedded auto-playing video walkthroughs across all 101 Field Manual topics
(including Lesson 1 setup and all 52 Country rosters) with live timeline
scrubbers, sidebar `▶ Video` badges and inline `Watch step in video` buttons;
generated 14 self-contained CSS-animated SVG walkthroughs (`src/assets/demos/`)
embedded directly into `HOW_TO_PLAY.md`; added one-click `.json` save export and
import in the Campaign menu; and set `no-cache` headers on `index.html` in
`vercel.json`. Followed the shared global, Angular and TypeScript guides with
the Expert Prompt Engineer, JavaScript Game Developer and UI/UX Designer
personas.

# 2026.12.25-00014 · 25 December 2026

Added interactive animated tactical demonstrations (`demos.ts`,
`demo.component.ts`) across all 43 instructional lessons and guides in the
Field Manual, illustrating 2-army flanking, combined-arms multipliers, movement
modes, pocket encirclements, synchronized grand operations, Hold Front
entrenchment, carrier strikes and U-boat wolfpacks, controllable straits and
amphibious landings, air reconnaissance and bombing, industry and recruitment,
command echelons, morale/halting and campaign controls with Play/Pause, Replay
and clickable step chapters. Improved manual search phrase ranking and cleared
active combat flags immediately upon retreat. Followed the shared global,
Angular and TypeScript guides with the Expert Prompt Engineer, JavaScript Game
Developer and UI/UX Designer personas.

# 2026.12.25-00013 · 25 December 2026

Added the Tactical Combat Advisor (`combat-advisor.service.ts`), one-click
combined-arms buttons (Air Recon, Bombing, Fighter Cover, Artillery Barrage,
Pontoon Train, Motor Pool, Shore Bombardment and synchronized 2-army flanking),
quick stance toggles on the Army card, live battlefield tug-of-war markers on
the world map, and the How to Fight & Win combat academy in the field manual.
Followed the shared global, Angular and TypeScript guides with the Expert
Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.25-00012 · 25 December 2026

Fixed phantom non-combat morale collapse and backward retreats during long
world marches and sea transports. Road and ship columns now rest overnight
instead of exhausting themselves to rout thresholds in unopposed territory,
continental trunk corridors travel at operational pace, Long-campaign daily
fatigue morale drain scales with combat rate, active amphibious and allied
frontiers reveal enemy defenders, and the Army panel displays the opposing
force, defender count, combat share and battle report link. Followed the shared
global, Angular and TypeScript guides with the Expert Prompt Engineer,
JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.25-00011 · 25 December 2026

Added full WWII naval warfare for the United States, Japan, Germany, Britain
and supporting maritime powers: 19 historical fleets with named aircraft
carriers, battleships, cruisers, destroyer escorts and submarine wolfpacks,
three-phase naval combat (carrier air, surface gunnery, torpedoes vs ASW
screens), convoy raiding and escort, carrier harbor strikes, shore bombardment,
naval shipyards, clickable map fleet badges and sea tracks, Battle of the
Atlantic in the Battleground Series, and Naval war instructions in the manual.
Followed the shared global, Angular and TypeScript guides with the Expert
Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.25-00010 · 25 December 2026

Expanded the campaign to the whole world on a seam-wrapped Mercator map with
52 nations, 580 sectors, 1,192 corridors, 1939 colonial empires,
Japanese-occupied China and the Commonwealth dominions. Added a world ocean
grid for convoys with seven straits that close to the enemies of whoever holds
them, geodesic distances, cheap interior rail supply and distance-weighted
diplomatic momentum. Added the Battleground Series of fifteen illustrated
campaigns with lessons and drills, and World war topics in the field manual.
Followed the shared global, Angular and TypeScript guides with the Expert
Prompt Engineer, JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.24-00009 · 24 December 2026

Added Hold Front orders, corps deployment and recall, living front lines,
pocket outlines, supply warnings and fading capture arrows. Recorded retreat
paths, morale at the break and recovery time. Added map replays and links
from the War log. Updated the field manual and map compiler. Followed the
shared global, Angular and TypeScript guides with the Expert Prompt Engineer,
JavaScript Game Developer and UI/UX Designer personas.

# 2026.12.24-00008 · 24 December 2026

Added five linked lessons, a generated how-to document and projected supply
risks. Updated the Angular build and testing tools, adopted Node 26 for Vercel
and recorded the deployment fix. Followed the shared global, Angular and
TypeScript guides with the Expert Prompt Engineer and JavaScript Game Developer
personas.

# 2026.12.24-00007 · 24 December 2026

Added grand operations with multiple axes, numbered map previews, staged
advances, synchronized contact, up to ninety days to prepare and regroup,
optional holds for orders, and a clock that stops at the phase boundary.
Followed the shared global, Angular and TypeScript guides with the Expert
Prompt Engineer and JavaScript Game Developer personas.

# 2026.12.24-00006 · 24 December 2026

Added searchable instructions, live recruitment checks and field army rosters
for every country. Added a map for encirclements, coordinated orders, persistent
operation tracking, hourly rations and relief and breakout previews. Verified
the map label fix in the production build. Followed the shared global, Angular
and TypeScript guides with the Expert Prompt Engineer and JavaScript Game
Developer personas.

# 2026.12.24-00005 · 24 December 2026

Added three difficulty modes, optional German opening orders, long campaigns,
rear supply bases, replacement drafts and separate weekly autosaves. Added a
theater ruler, troop blocks, mileage, supply distances and a day-by-day travel
comparison. Followed the shared global, Angular and TypeScript guides with
the Expert Prompt Engineer and JavaScript Game Developer personas.

# 2026.12.24-00004 · 24 December 2026

Added timed operations, conditional reserves, an operation map and computer relief
decisions. Combined simultaneous arrivals into sector battles with limited frontage,
per-command casualty reports, combat explanations and balance history. Added desktop,
phone and simulation regression checks. Followed the shared global, Angular and
TypeScript guides with the Expert Prompt Engineer and JavaScript Game Developer personas.

# 2026.12.24-00003 · 24 December 2026

Added nested command counters, independent detachments, physical terrain and route
profiles, defensive planning, and staff reports. Updated the desktop and phone checks
to cover issuing orders, inspecting formations and pausing on contact. Followed the
shared global, Angular and TypeScript guides and the JavaScript Game Developer persona.

# 2026.12.24-00002 · 24 December 2026

Pinned Node 24 and the locked dependency installation for Vercel and verified the
starting date. Used the shared global and Angular guides with the Expert Prompt
Engineer and JavaScript Game Developer personas.

# 2026.12.24-00001 · 24 December 2026

Built the Ionic and Angular campaign from revision 11. Added local saves, 28 commands,
231 strategic provinces, an interactive map and tests. Followed the shared global,
TypeScript and Angular instructions with the Expert Prompt Engineer and JavaScript Game Developer personas.
