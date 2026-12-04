# Status

Read at the start of every session; update before finishing.

## Now

- Migration steps 1–2 done: npm workspaces, Vite 8 single-file builds (`dist/bastion3d.html`, `dist/boss.html`),
  TypeScript 7, Biome 2, Vitest 5, Playwright, CI; `lib/*` → `packages/*`; three 0.187 (`docs/notes/three.md`);
  `packages/input` (Pointer Events + action map, `data/bindings.ts`).
- Migration step 3 done for bastion3d (sim / render split):
  - The sim is strict TS with no DOM / three: `grid`, `flow`, `zombies` + `zombie-step`, `units` + `unit-step`,
    `buildings` + `building-step`, `upgrade`, `repair`, `projectiles`, `boss`, `waves`, `game`, `sim`.
    `tsconfig.sim.json` (part of `npm run check`) proves it compiles without DOM / three types.
  - Every state change goes through `command()` (`commands.ts`, recorded log); the sim emits events (`events.ts`)
    that `present.js` turns into fx / sound / UI. Views redraw on `LAYOUT` version bumps.
  - Numbers in `data/*.ts` (buildings, units, zombies, boss, waves / economy in `data/game.ts`).
  - Determinism: seeded rng streams (`sim-rng.ts`), fixed 20 Hz step, `stateHash()`; replay from seed + command log.
  - Save / load: structured-clone snapshot (`save.ts`, version 2), IndexedDB slot, K / L, autosave on hide,
    menu offers to continue.
  - Views interpolate zombies, soldiers and the boss between the previous and the current step (`px` / `pz` /
    `pyaw` / `pph`, `loop.alpha`); timers lag by the same amount; arrows extrapolate so they land with the hit.
  - `#nodraw` hash mode runs the full game without `composer.render()` (fast e2e in the cloud).
- Tests: `npm run check` green (22 files, 64 Vitest tests: rules, replay, save / load, restart without leaks);
  Playwright 7/7 (smoke, `#test-quick`, mouse+keyboard, touch, determinism, replay, save / load; about 3.2 min).
- Perf: `npm run bench` — siege with 3000 active zombies costs about 1.5 ms per 20 Hz sim step in Node
  (≈ 30 ms of sim per game second; zombie steering ≈ 90 %). Budget: ≤ 4 ms per step (`docs/rules/performance.md`).

## Next

1. Move the sim into a Worker (commands in, events + SoA buffers out); the view already only reads sim state.
2. Migration step 4: WebGPURenderer + TSL (crowd animation, ground, baking; zombies via compute), adaptive quality,
   perf HUD.
3. Migration step 5: HUD and menus in Preact (`ui.js`, `controls.js` UI parts).
4. Step 6: `boss/` onto shared packages; `games/_template`.

## Known issues / notes

- Legacy view files over 300 lines: `models.js` 1175, `fx.js` 741, `world.js` 667, `util.js` 392, `bake.js` 392,
  `ui.js` 380. Split them while porting to TSL / Preact (steps 4–5), not before.
- View code is still JS (`*.js`); 14 Biome warnings remain there, errors are zero.
- Behaviour-preserving sim refactors: before changing, add a temporary test that dumps `stateHash()` every 100
  steps of a long scripted game (both difficulties, waves called early) to a file; diff it after the change.
- Playwright touch input via CDP: Chrome drops the click of a tap that follows a drag within milliseconds; the
  test helpers pause 500 ms after a drag. Tests run serially: parallel SwiftShader browsers time out in CI.
- Cloud sessions: no GPU (SwiftShader, slow). Run Playwright with the preinstalled browser:
  `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test games/bastion3d --trace off`
  (one test: `-g touch`). Google Fonts are blocked; tests stub them.
