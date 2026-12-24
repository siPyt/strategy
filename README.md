# Battleground · Europe 1939

Run `npm ci` and `npm start` with Node 24. Open http://127.0.0.1:4200.
The game starts paused on 1 September 1939. Five German commands have standing
orders to enter Poland. To keep them on home ground, open **Briefing** and choose
**Halt all unengaged land orders** before starting the clock.

## Commanding an army

Choose a nation from the flag panel. The campaign menu saves or loads one campaign on
this device. Loading an earlier save adds its subordinate formations and cancels any
computer orders that conflict with the new rules for entering foreign territory.

| Control | Effect |
| --- | --- |
| Space, 1, 2, 5 | Pause, resume or set speed |
| Period or Shift + Period | Advance one hour or up to one day. Urgent reports pause time by default. |
| Wheel, pinch, + and − | Zoom from 1× to 40× |
| Double-click a friendly counter or select a level above the map | Open corps at 4×, divisions at 8× and regiments or support battalions at 16× |
| Move / Attack | Select a destination, optionally route through a friendly sector, inspect the terrain and compare movement modes |
| Right-click a destination | Send a quick march or motorized order immediately |

Select a smaller rectangle to inspect its troops and parent formation. Linked
counters show the command hierarchy. They travel together until detached. Halt a
supplied formation outside combat, select the subordinate unit and choose **Detach for
independent orders**. Halt both forces in supply in the same sector to rejoin.
Survivors return to the parent with their losses, fatigue and equipment condition.

## Planning an operation

Open **Plans** in headquarters. A land operation can coordinate multiple formations
against one objective. Select the forces, set each movement mode and choose up to
seven days of preparation. A unit already moving must halt before joining a new plan.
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

Waiting units keep their entrenchment and consume no motor fuel. Changes in traffic,
weather, access or combat can split the planned arrival times. A defensive relief
order stops if its destination falls. Offensive reserve watches expire seven days
after the planned arrival and defensive watches expire after thirty days.

## Reading the battle report

All forces reaching a sector in the same hour participate in a single exchange.
The **Battles** desk records the reason for contact, the forces committed on both
sides and the change in effective combat power. Expand each command to inspect
casualties and readiness. Samples are kept at six-hour intervals and at the latest
hour of contact.

Terrain and visibility limit frontage. Under clear skies, up to 180,000 troops per
side can fight on a single plains approach, compared with 65,000 in mountains.
Additional approaches open room for more troops. An approach needs at least 2,500
troops and 5% of the attacking strength to count toward a flank. This prevents a
small scouting party from granting an entire army a flanking advantage.

## How decisions are made

- War status and permission to invade are separate. The computer defends its home
  territory and can try to recover occupied sectors. It weighs visible pressure,
  nearby reserves, terrain, supply and the strength of the defenders before issuing
  orders. Germany has the opening offensive mandate against Poland.
- Every six hours during combat, computer commanders compare the estimated time
  until the defenders break with relief travel times. They can send available
  reserves, protect a road to the capital or keep their existing positions.
- The planner compares travel time across a network of 536 corridors. Roads follow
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
older revision will reuse its old Angular template. This project selects Node 24.x
in package.json and installs the locked dependencies with `npm ci`.

The Angular standalone app uses Ionic and an HTML canvas. All simulation data stays on device.
The 231 operational sectors, September borders, initial alliances, formation names
and strengths are gameplay approximations. Corps and divisions are generated from
army strength. Movement and combat resolve by sector. Smaller units can receive
independent orders on that same network. The US operates from a staging inset.
Convoys and industry are abstracted. Native mobile projects are not included.

## Assets

The campaign uses public-domain [Natural Earth](https://www.naturalearthdata.com/) 1:10m
countries, rivers, lakes and [shaded relief](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/).
The processed map is checked in. To rebuild it, put ne_10m_admin_0_countries.zip,
ne_10m_rivers_lake_centerlines.zip, ne_10m_lakes.zip and SR_HR.tif in .cache/map.
Add ne_10m_rivers_europe.zip and ne_10m_populated_places_simple.zip. Run
`python tools/theater.py` followed by `python tools/terrain.py` from the project root
with NumPy, SciPy, Shapely 2.1+, pyshp and Rasterio installed.

The terrain compiler caches [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
and produces 91 local elevation sheets and an atlas with river detail, settlements and
road profiles. Elevations use modern data. The road and rail network is modeled,
and woodland and wetland symbols illustrate sector terrain. See the
[map credits](src/assets/terrain-credits.txt) for the contributing surveys.

The army banner in `src/assets/images/column.png` is fictional artwork generated with
the built-in imagegen tool. Its prompt follows.

> Create a very wide cinematic landscape black and white silver-gelatin archival 1939 newsreel photograph for a strategy game panel background. On the far right side a column of three helmeted infantry soldiers in wool overcoats, canvas field packs, walking away from the camera across rough fields, seen from behind, at right in the foreground with their upper bodies and helmet silhouettes clear against the light grey misty sky. In the right midground a 1939 Panzer III tank, moving away in a cloud of road dust. Soft layers of hills and tall trees receding into a cloudy horizon. The left half must be empty, dark out of focus smoke and landscape shadow with no figures. High contrast, moody atmospheric texture, realistic period documentary photography and fine film grain. Compose as a 3:1 panoramic strip, all important content in the middle horizontal third of the image on the RIGHT. No borders or frame, no lettering, no flags or insignia, no color, no faces, no graphics.
