# Code map

One line per file. Keep in sync when adding, removing or renaming files.

## Root
- `package.json` workspaces + scripts: `dev`, `build`, `check` (Biome + tsc + Vitest), `e2e` (Playwright), `fix`
- `biome.json` lint / format · `tsconfig.json` (allowJs during migration) · `vitest.config.ts` · `playwright.config.ts`
- `e2e-utils.ts` Playwright helpers: `distUrl(name, hash)`, `watchErrors(page)`
- `.github/workflows/ci.yml` check + build + Playwright smoke on every push
- `dist/<game>.html` built single-file games (committed so they can be opened directly)

## packages
- `packages/core/src/commands.test.ts` Tests: commands.
- `packages/core/src/commands.ts` Commands: the only way state changes; validated, applied at step boundaries, recorded for replay.
- `packages/core/src/events.test.ts` Tests: events.
- `packages/core/src/events.ts` Per-step numeric event queue: sim emits, presentation drains.
- `packages/core/src/hash.test.ts` Tests: hash.
- `packages/core/src/hash.ts` State hashing (FNV-1a) for replay and save/load tests.
- `packages/core/src/index.ts` @wc3dev/core public API: math, rng, noise, step loop, commands, events, SoA, hashes. No three.js, no DOM.
- `packages/core/src/math.test.ts` Tests: math helpers and seeded rng.
- `packages/core/src/math.ts` Scalar math helpers and a seeded random number generator.
- `packages/core/src/noise.test.ts` Tests: noise matches the legacy implementation (generated content depends on it).
- `packages/core/src/noise.ts` 3D simplex noise and fractal sum, deterministic (fixed permutation seed).
- `packages/core/src/pool.ts` Object pool for hot paths.
- `packages/core/src/soa.test.ts` Tests: soa.
- `packages/core/src/soa.ts` Structure-of-arrays entity store with a free list, growable.
- `packages/core/src/spatial-hash.test.ts` Tests: spatial-hash.
- `packages/core/src/spatial-hash.ts` Uniform-grid spatial hash rebuilt per step by counting sort.
- `packages/core/src/step-loop.test.ts` Tests: step-loop.
- `packages/core/src/step-loop.ts` Fixed-step simulation clock with render interpolation alpha.
- `packages/devtools/src/index.js` @wc3dev/devtools public API (browser side).
- `packages/devtools/src/snap.js` dev helper: save what the WebGL canvas shows to <repo>/.snaps/<name>.png through the dev server (POST /__snap)
- `packages/devtools/vite.js` Shared Vite config for games: single-file build to <repo>/dist/<name>.html, dev snapshot endpoint.
- `packages/figure/src/index.js` parametric humanoid builder for GPU-animated crowds.
- `packages/input/src/index.ts` @wc3dev/input public API.
- `packages/input/src/gestures.ts` Pure gesture recognizer: pointer samples in, press / tap / drag / longpress / pinch out. No DOM.
- `packages/input/src/gestures.test.ts` Tests: gesture recognizer.
- `packages/input/src/bindings.ts` Action map: action name -> triggers from any device (key / mouse / touch / wheel).
- `packages/input/src/bindings.test.ts` Tests: action map indexing.
- `packages/input/src/input.ts` DOM side: Pointer Events, keyboard and wheel on one element, routed to action handlers.
- `packages/kit/src/index.js` procedural building / prop kit. Collects geometry per material and merges it into one mesh per material.
- `packages/procgeo/src/index.js` procedural geometry: tubes, blobs, rough boxes, roofs, beams, rags, crowd tagging, rig helpers.
- `packages/procgeo/src/procgeo.test.js` Tests: procedural geometry builders.
- `packages/rts/src/ghost.js` RTS placement preview: the real model drawn in place with a green / red glowing overlay and a
- `packages/rts/src/index.js` @wc3dev/rts public API.

## games/bastion3d
- `games/bastion3d/index.html` page: CSS, HUD markup, error overlay, loads `src/main.js`
- `games/bastion3d/DESIGN.md` gameplay, numbers, controls, tech notes (Chinese)
- `games/bastion3d/e2e/smoke.spec.ts` Playwright smoke tests for bastion3d (run against dist/bastion3d.html).
- `games/bastion3d/e2e/controls.spec.ts` Playwright: real mouse / keyboard / touch drive selection, orders, camera, building.
- `games/bastion3d/e2e/determinism.spec.ts` Playwright: same seed + commands give the same state hash; replaying the command log reproduces a game.
- `games/bastion3d/e2e/save.spec.ts` Playwright: K saves to IndexedDB, L loads, the menu offers to continue after a reload.
- `games/bastion3d/src/bake.js` procedural texture baking on the GPU (albedo + height + roughness -> albedo / normal maps)
- `games/bastion3d/src/boss-view.js` boss animation following the sim, footstep / breath effects, death fall, health bar.
- `games/bastion3d/src/boss.js` boss sim: targets, attack / roar timing, flow-field walking.
- `games/bastion3d/src/building-models.js` procedural building models (Kit), cached per model key.
- `games/bastion3d/src/building-view.js` one model per live building following sim state (construction, turret, smoke, fire); site / territory / wall redraw on LAYOUT changes.
- `games/bastion3d/src/buildings.js` building sim: placement, construction, towers, sawmills, territory, damage, destruction.
- `games/bastion3d/src/combat.test.ts` Vitest: towers / soldiers kill, dormant waking, infection, training, defeat.
- `games/bastion3d/src/commands.ts` player command table (build, demolish, order, rally, train, repair, upgrade, callWave).
- `games/bastion3d/src/controls.js` handlers for every action in data/bindings.ts (mouse, touch, keyboard), touch confirm bar.
- `games/bastion3d/src/cost-text.ts` cost formatting for HUD text and command reasons.
- `games/bastion3d/src/data/bindings.ts` action map: each action's keyboard, mouse and touch triggers.
- `games/bastion3d/src/data/buildings.ts` building numbers: BDEF, build order, upgrade levels, repair base, wall upgrade cost.
- `games/bastion3d/src/data/units.ts` soldier numbers (UDEF): cost, hp, weapon, training time.
- `games/bastion3d/src/data/zombies.ts` zombie type numbers (ZT) and boss behaviour (BOSS_DEF).
- `games/bastion3d/src/economy.test.ts` Vitest: income tick, houses, placement limits, sawmill trees.
- `games/bastion3d/src/events.ts` sim event kinds and the shared event buffer (sim emits, present.js consumes).
- `games/bastion3d/src/flow.js` zombie flow field (multi-source Dijkstra from player buildings) and A* for soldiers.
- `games/bastion3d/src/fx.js` particles, shock rings, debris, projectile arrows, health bars, flames, synthesized sound.
- `games/bastion3d/src/game.js` game sim: state, economy, dormant clusters, waves, boss spawn, win / lose, new game.
- `games/bastion3d/src/grid.test.ts` Vitest: camp clear, border forest, wood near camp.
- `games/bastion3d/src/grid.ts` map grid (cells, forest layout, territory, layout version); no three / DOM.
- `games/bastion3d/src/main.js` init, menu wiring, frame loop (fixed steps + rendering), debug handle.
- `games/bastion3d/src/models.js` instanced crowd models (zombies, soldiers) and the procedural boss.
- `games/bastion3d/src/pathing.test.ts` Vitest: walkers reach the camp, detour through gaps, break closed rings.
- `games/bastion3d/src/place.js` building placement (ghost preview, wall lines, commit) and click selection.
- `games/bastion3d/src/present.js` turns sim events into effects, sounds, camera shake and messages.
- `games/bastion3d/src/projectiles.ts` projectile sim: flight toward a zombie, hit or splash on arrival.
- `games/bastion3d/src/render.js` renderer, lights, sky, post-processing, RTS camera.
- `games/bastion3d/src/repair.test.ts` Vitest: repair cost, timed repair, wall runs, repair-all.
- `games/bastion3d/src/save-store.ts` IndexedDB slot store for saves (structured clone, no encoding).
- `games/bastion3d/src/save.test.ts` Vitest: a loaded save continues exactly like the original game; version check.
- `games/bastion3d/src/save.ts` save / load: structured-clone snapshot of the whole sim (IndexedDB / postMessage ready).
- `games/bastion3d/src/selection.ts` UI selection (units, building) and pruning of dead / replaced entries.
- `games/bastion3d/src/selftest.js` in-browser view and performance checks (#test / #test-quick); results in window.__TEST.
- `games/bastion3d/src/session.js` session flow: new game, quick save / load (K / L), autosave when the page is hidden.
- `games/bastion3d/src/sim-rng.ts` seeded random streams for the sim (waves, zombies, units, buildings).
- `games/bastion3d/src/sim.test.ts` Vitest: a seeded game runs headless in Node and is deterministic.
- `games/bastion3d/src/sim.ts` fixed-step simulation: simStep and replayGame (seed + command log).
- `games/bastion3d/src/state-hash.ts` hash of the whole sim state (determinism and replay tests).
- `games/bastion3d/src/test-fixtures.ts` helpers for rule tests and selftest: freshGame, runSim, freeNear, findSpot, wallRing.
- `games/bastion3d/src/ui.js` HUD: resources, wave timer, build bar, selection panel, minimap, messages, end screen.
- `games/bastion3d/src/unit-view.js` soldier crowds, selection rings, move-order marker.
- `games/bastion3d/src/units.js` soldier sim: orders, A* movement, shooting, death and infection, barracks training.
- `games/bastion3d/src/upgrade.js` upgrade and repair rules (levels in data/buildings.ts).
- `games/bastion3d/src/upgrade.test.ts` Vitest: tower levels, wall runs to stone, demolish refunds.
- `games/bastion3d/src/util.js` game globals, shared shaders and materials.
- `games/bastion3d/src/wall-models.js` wall geometry and instanced meshes, rebuilt when walls change.
- `games/bastion3d/src/waves.test.ts` Vitest: wave size and edge spawn, final wave, boss, victory.
- `games/bastion3d/src/world.js` ground, splat / site maps, tree meshes, props, territory texture (view of grid.ts).
- `games/bastion3d/src/zombie-view.js` zombie crowds (near / far LOD), frustum test (inView), blob shadows, health bars.
- `games/bastion3d/src/zombie-step.ts` zombie step: waking, flow-field steering, attacks, separation, sliding movement.
- `games/bastion3d/src/zombies.ts` zombie store (structure of arrays), spatial queries, damage and waking.

## games/boss
- `games/boss/index.html` procedural boss viewer, one inline module (legacy, migration step 6)
- `games/boss/e2e/smoke.spec.ts` Playwright smoke test
