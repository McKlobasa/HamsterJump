# Hamster Jump: notes for working on this project

One-touch climbing game (Three.js, no framework). Same deploy setup as Campfire (same owner).

## Layout

- `public/`: the whole site, served as is. Edit these files directly; there is no build step.
  - `rules.js`: gameplay with no graphics. Every tunable number is in `RULES`, difficulty is in `addCircle`, story zones are `ZONES`.
  - `models.js`: low-poly hamster, fruit, scenery. `view.js`: Three.js scene, camera, sky, animation.
  - `sound.js`: synthesised sounds. `main.js`: input, score, loop. `story.js`: hamster names and gravestone lines.
  - `vendor/three.min.js`: only the Three.js parts the game imports. To use another Three.js class, add it to
    `three-parts.js`, then run `npm install` and `npm run build:three`.
- `wrangler.jsonc`: Cloudflare Workers static-assets config (serves `./public`, name `hamsterjump`).

On 25 December (the player's own date) every hamster wears a Santa cap: `isChristmas` in `models.js`.

Above heaven, a foot kicks the hamster out (`BOOT_AT`), then come the snack dimension and the sofa, and at `TOP` a hand
starts the next, harder lap (`startLap`, `stepRide`).

## Testing

- `node test/bot.mjs` checks circles are reachable and simulates players with imprecise timing.
- `node test/bounce.mjs` checks that falls from under 10 m bounce back and higher ones still end the run.
- `node test/christmas.mjs <outdir>` checks the Santa caps appear on 25 December only.
- `node test/play.mjs <outdir>` and `node test/shots.mjs <outdir>` drive the page in a browser with Playwright
  (loaded from `/opt/node-tools`). `window.HAMSTER_TEST` hands them the clock.

## Deploying

Push to `main` → Cloudflare Workers Builds runs `npx wrangler deploy`.
