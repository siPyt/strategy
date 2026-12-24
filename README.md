# Battleground · Europe 1939

Run `npm ci` and `npm start` with Node 24. Open http://127.0.0.1:4200.
The game starts paused on 1 September, with German orders already plotted.
Use the nation selector to start as any of 28 commands. Space toggles time.
Select a counter, choose Move / Attack and a destination, or right-click a province.
Use the campaign menu to save or load one browser-local campaign.

## Build and checks

- `npm run build` produces the static app in `dist/battleground/browser`, configured in vercel.json and Capacitor.
- `npm test` checks the simulation with coverage.
- `npm run test:browser` requires Chrome and checks both desktop and phone layouts.

## Deploying to Vercel

Vercel builds the commit on GitHub. Compare the hash in the clone log with
`git rev-parse --short HEAD` before retrying a failed deployment. Redeploying an
older revision will reuse its old Angular template. This project selects Node 24.x
in package.json and installs the locked dependencies with `npm ci`.

The Angular standalone app uses Ionic and an HTML canvas. All simulation data stays on device.
The 231 operational sectors, September borders, strengths and initial alliances are gameplay approximations.
The US operates from a staging inset. Convoys and industry are abstracted, and computer commanders
use local front heuristics. Native mobile projects are not included.

## Assets

The campaign uses public-domain [Natural Earth](https://www.naturalearthdata.com/) 1:10m
countries, rivers, lakes and [shaded relief](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/).
The processed map is checked in. To rebuild it, put ne_10m_admin_0_countries.zip,
ne_10m_rivers_lake_centerlines.zip, ne_10m_lakes.zip and SR_HR.tif in .cache/map.
Run tools/theater.py with NumPy, SciPy, Shapely 2.1+, pyshp and Rasterio.

The army banner in `src/assets/images/column.png` is fictional artwork generated with
the built-in imagegen tool. Its prompt follows.

> Create a very wide cinematic landscape black and white silver-gelatin archival 1939 newsreel photograph for a strategy game panel background. On the far right side a column of three helmeted infantry soldiers in wool overcoats, canvas field packs, walking away from the camera across rough fields, seen from behind, at right in the foreground with their upper bodies and helmet silhouettes clear against the light grey misty sky. In the right midground a 1939 Panzer III tank, moving away in a cloud of road dust. Soft layers of hills and tall trees receding into a cloudy horizon. The left half must be empty, dark out of focus smoke and landscape shadow with no figures. High contrast, moody atmospheric texture, realistic period documentary photography and fine film grain. Compose as a 3:1 panoramic strip, all important content in the middle horizontal third of the image on the RIGHT. No borders or frame, no lettering, no flags or insignia, no color, no faces, no graphics.
