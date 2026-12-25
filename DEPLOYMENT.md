# Deploying Battleground to Vercel

## Why revision 26a24a3 failed

The clone line in each reported deployment identified the same Git revision,
`26a24a3`. Its install completed. Building those files locally reproduced
Angular error TS2345 in `src/app/components/map/map.component.ts`. TypeScript
inferred that every occupied area had the extra properties of an army counter
or formation marker. The new encirclement labels only provide a rectangle.

Commit `6e4ff90` declared the array as `Box[]`. All three kinds of map item
provide the required position, width and height. The compiler can now check
those properties without requiring a label to contain a field army. The
earlier `GamePage.date` error was a separate problem in an older revision.
The campaign header now renders the date from the current simulation hour.

## What changed in the build

- The project follows the **Node 26.x** selection in Vercel. The old
  `engines.node` value selected 24.x even when the dashboard said 26.x.
  Use Node 26 locally as well. The previous Windows installation of 24.14.0
  is too old for this Angular CLI. See the [Vercel version settings](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).
- Angular 22, TypeScript 6, Capacitor 9 and Vitest 5 replace the older toolchain.
  The lockfile removes both reported deprecated glob versions. On the verified
  install, npm reported zero vulnerabilities, down from 24 in the earlier log.
- The game explicitly enables zone change detection and eager updates for
  the game page and map. Browser tests verify that the asynchronous map load
  finishes and that the clock and orders keep updating.
- The Vercel commands unset the unsupported `npm_config_cache_dir` variable
  in either capitalization before invoking npm. They retain npm's normal cache
  settings, audit and warnings.
- The project records version-specific script approvals for the file watcher,
  esbuild, LMDB and MessagePack native bindings. Review new versions with
  `npm install-scripts ls` when refreshing the lockfile. See [npm script approvals](https://docs.npmjs.com/cli/v11/commands/npm-approve-scripts/).
- A separate deprecation notice for `dts-resolver@3.0.0` comes from Angular's
  pinned `rolldown-plugin-dts`. The install and production build both complete.
  Leave that dependency to the upstream toolchain and recheck on upgrade.

## Check the revision and deploy

1. From the project root, run `git status -sb`, `git rev-parse --short HEAD`
   and `git ls-remote --heads origin main`. Compare the short hash to the
   beginning of the remote hash. A local commit has no effect on GitHub until
   the repository owner pushes it.
2. The owner can publish committed changes with `git push origin main`.
   In Vercel, open the **new deployment** and check its Clone line. Rebuilding
   the deployment labeled `26a24a3` checks out the old code again.
3. Use the repository root and its `vercel.json`. The commands run
   `npm ci` and `npm run build`. The static output is
   `dist/battleground/browser`. Check that the deployment opens the map,
   then open **How to play** and **Plans → Grand operations**.
4. If a new revision fails, record its hash and the first error in the
   **Build** section, including the source file and line. The installation
   summary alone cannot identify an Angular compiler error.

## Reproduce locally

Use Node 26 and Chrome.

```sh
node --version
npm ci
npm run build
npm test
npm run test:browser
```

The production files include `index.html`, `assets/theater.json`,
`assets/atlas-detail.json` and `assets/images/column.png`. To run browser
checks against an already served build, set `PLAYWRIGHT_BASE_URL` to that
server's address before invoking the browser tests. The checks use desktop
and phone viewports. They do not publish anything.
