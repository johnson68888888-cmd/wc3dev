# Architecture rules

Read before working on simulation, state, commands, save/load or workers.

## Layers (dependencies point down only)

```
games/*                  composition: data tables + system list + view + UI
ui / devtools / input    read state, issue commands
render / */view          read state, consume events, draw
*/sim (rts/sim, ...)     generic simulation systems
core                     no three, no DOM
```

No import cycles between modules (Biome `noImportCycles`, part of `npm run check`): shared state lives in leaf
modules (`game-state.ts`, `boss-state.ts`, `grid.ts` in bastion3d) that systems import; orchestration modules
(`game.ts`, `sim.ts`) import systems, never the reverse.

Sim code compiles under its own tsconfig (`lib` without DOM, no three types) so it provably runs in Node and Workers:
`games/<game>/tsconfig.sim.json` lists the sim entry files (`lib: esnext + webworker`) and is part of `npm run check`.

## Data flow: input → command → simulation → state / events → presentation

- **Command**: the only way anything (player, AI, UI, tests, replays) changes game state. Plain serializable data,
  e.g. `{ t: 'build', key, x, z }`. Each command type defines `validate` and `apply` in one place. Outside the sim
  graph (`tsconfig.sim.json`), sim exports are read-only; `scripts/rules.test.ts` fails on writes to them (dev
  scenario builders such as fixtures and selftests excepted). Page-session state (bastion3d `SESSION`: started,
  speed) lives in the view, not in the saved game state.
- **System**: the simulation is an ordered list of systems called from one place (`sim.ts`): `(world, dt) => void`
  (template `SYSTEMS`), or `(dt) => void` over the system's own module state (bastion3d `simStep`). Each system owns
  its data. New gameplay = new system; do not edit unrelated systems.
- **Event**: things that happen (hit, death, built, fired) go into the per-step event queue. Effects, sounds and UI
  messages are produced by the presentation layer from events. Simulation code never calls fx, audio or UI.
- **HUD re-render**: HUD components follow plain state (game state, `SESSION`, prefs) through the `tick` signal that
  `refresh()` bumps (bastion3d `hud/state.ts`). @preact/signals skips a component that reads any signal when only its
  parent re-renders, so such a component that also shows plain state reads `tick.value` itself (else its marks go
  stale: the top bar's speed buttons once did).
- **Entities**: large homogeneous sets use the `core` store `createPacked` (rows 0..n-1 all live, swap-remove: fastest
  to scan; bastion3d zombies). Few complex entities (buildings,
  soldiers) are plain objects. Entities reference each other by integer id only, typed as a core `Id<'kind'>`
  brand (bastion3d `ids.ts`), so ids of different kinds and row indices don't mix. A packed row moves when another
  is removed: a reference held across steps keeps the id and its last row, and checks the row before use (bastion3d
  `zRowOf`: if it moved, an id -> row index kept by spawn / remove answers, no scan).
- **AI factions** (bastion3d `ai/`): a brain senses, scores candidates (`ai/utility.ts`) and acts only through the
  command table, with `CMD.exec` (validate + apply, not logged): it runs inside `simStep` and a replay recomputes
  it, so logging it would apply it twice. Commands carry their faction (`f`); each command has one owning faction
  (the player unless `guardCommands` names another, e.g. `horde` for the commander) and refuses any other; the
  player's commands are the only ones logged. Player priority: each player command marks the buildings and cells it
  touched for that step (`ai/touch.ts`); a brain leaves them alone next step and drops its own intents there. AI
  state lives in `G.factions` (saved, hashed); `ai/brain.ts` and `ai/utility.ts` know no faction or game rule.
- **Fighters on either side** (a wild boss that can be hired): strike through one key for zombies, soldiers and
  buildings (bastion3d `units/foes.ts`), and answer the army's and the horde's questions as a house of guests
  (`units/guest.ts` `addHouse`). A blow that lands later is plain data in a saved list (`sky/war.ts` `LateBlow`), never
  a closure.
- A number a player reads comes from the table the rule reads: write `${FX.shield.taunt} 米` in the text, never the
  digits again. Texts that stay whole sentences (the moves of the legion and the court, horde buildings,
  map layers) are held to their data by `data/words.test.ts`.
- State, kind and mode codes stored as numbers (typed-array columns, grid cells, event payloads) are named in one
  `as const` object next to their store (bastion3d `ZSTATE`, `ZTYPE`, `CELL`, `ANIM`), never written as bare digits.

## One table for what a fighter is worth (bastion3d)

- Every fighter of the horde and the wild has one row in `src/data/foe-stats.ts`, with every field of `FoeStats` filled
  in: hp, damage to soldiers and buildings, range, rate, speed, armour, both damage types, body and weight. Values are
  absolute. Never "× of another unit", and never a number that lives in a rank's or a skill's file. Neutral halls and
  hired guests keep their `CourtStats` rows. Every kind of row extends `Worth` (`src/data/fighter.ts`): one name per
  number (`spd`, `atkType`, `armorType`), the same in a power's own table (`UNIT`, `KIN`).
- A guard's rank, its `ZRANK` name and its army key stand on one line of its power's `roster`. Ask what somebody is
  (`isFiend(guardOf(rank))`), never whether a rank is above another: the next power's ranks are higher.
- Read a live zombie's row with `foeOf(i)`, a kind's with `foeRow(type, rank, host)`. Never read `ZT[type]` for the
  numbers of somebody who may have a rank or an actor: that is the body it borrows, not its worth.
- Growth has one home, `src/zombies/zombie-power.ts`: `zOutfit` (health on spawning), `zPow` / `zBldPow` (hits),
  `zArmor`, `zWalkK`. Difficulty, night, waves and camp tiers multiply there, once each.
- A new kind of fighter: add its row, its rank (`ZRANK`) or actor (`HOST`), then its moves. `src/data/foes.test.ts`
  fails while a row is missing, incomplete, or a number is declared a second time.

## Determinism

- Fixed step (default 20 Hz); time comes from the step counter. No `Math.random`, `Date.now`, `performance.now` in sim
  (`scripts/rules.test.ts` scans every file the sim entries in `tsconfig.sim.json` import).
- Seeded RNG from `core`, one stream per subsystem, so adding a random call doesn't shift other systems.
- Same seed + same commands ⇒ same state hash. Tested by replay tests; basis for save/load and bug repro.
- Saves are plain data with a format version `v`; bump the game's `SAVE_VERSION` when the shape or meaning changes.
  `createSaveSlots(db, version)` reads a save of another version as absent, so no "continue" leads to a failed load.
- Rendering runs at display rate and interpolates positions / headings between two sim steps: the sim keeps a
  previous-step copy (`px` / `pz` / `pyaw` ...) written at the start of each step; views lerp by `loop.alpha`.
- Rules must not depend on the step rate: cooldowns carry their overshoot (`rearm` from `core`), events fire on
  threshold crossings (`u0 < t && u1 >= t`), never on exact equality.

## Workers

- The sim runs on a fixed clock and must pass the sim tsconfig. Small bastion3d games start on the main
  thread. After founding, a large army, many attackers or sustained step cost triggers one handoff to the
  battle Worker (`app/battle.ts`, thresholds in `data/settings.ts`). The lab, replay playback and ordinary
  test fixtures keep a local world. Use `__dbg.battle.configure('worker')` before a test to exercise the handoff.
- The Worker owns combat, commands and saves after handoff. The page interpolates the last two poses.
  Send orders through the command channel. Wait for acceptance before applying side effects. Ask the owner
  for saves and replay hashes. The display copy omits simulation-only state such as pending path nodes.
- Transfer the live columns by `postMessage` in two reusable buffers. Include new display state in
  `parallel/frame.ts` and test its round trip. Single-file hosting cannot set the COOP/COEP headers
  required by SharedArrayBuffer.
- Refresh the recovery checkpoint at least every 30 seconds of game time. The host can request it earlier
  under load. Send the picture first and transfer only the snapshot's own arrays. The host keeps the
  command log. Post the step and log cursor immediately before the payload on the same ordered port.
  Keep the latest complete, matching payload event unread until recovery. On failure replay the
  suffix, including commands accepted during pause, then retry outstanding orders. The ten-minute
  browser test in `e2e/determinism-battle-recovery.spec.ts` reports the cost and checks the hash and the log.
- Work that would block a frame and need not touch the live game runs in a Worker on its own copy of the sim modules
  (bastion3d `preview-worker.ts` lays out lobby maps); import with `?worker&inline` (single file), list the worker in
  the sim tsconfig.

## Resource lifetime

- Whoever creates a three object (geometry, material, texture, render target) disposes it. Views keep an
  entity → view map and free its instance slots when the entity goes (bastion3d `building-view.ts`); crowds and
  projectiles are instance lists refilled per frame; short-lived effects reuse fixed pools (particles, lights).
- Meshes that leave the scene for good go through `release(root)` (packages/render): WebGPURenderer keeps per-object
  uniform buffers until the object's `dispose` event, and shared cached geometry would otherwise keep them (and the
  meshes) alive. Shared geometry / materials are not disposed.
- Restart / level change leaks nothing: an e2e test (`bastion3d/e2e/leak.spec.ts`) plays rounds and switches maps,
  and checks that `renderer.info.memory` (geometries, attributes, textures, uniform buffers, render targets) stays
  the same.
- Map-sized data: grids are module `let` exports reassigned on a new map (ES live bindings, no getters on hot paths);
  views keep their materials and size textures for the largest map, so a map change rebuilds data, not shaders.
- Terrain height lives in the sim (cell heights, a corner-height field, `groundY(x, z)`) so rules (flat ground to build,
  projectile arcs) and views agree. Event y, `inView` and `toScreen` are heights above the ground; views add groundY.
