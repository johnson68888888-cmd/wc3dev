# Status

Current state only — history is in `git log`. Do not touch this file per change (it is a
merge-conflict hotspot): update it only when a change alters what it states (stack, budgets, numbers, known issues).
Systems and rules live elsewhere: package READMEs (API), `games/bastion3d/DESIGN.md` (index of `design/*.md`:
gameplay, numbers), `docs/HANDOFF.md` §3 (system map), `npm run codemap` (generated file index `docs/CODEMAP.md`,
untracked).

## Bastion on Godot

The Windows x64 game in [native/bastion](../native/bastion/README.md) is the production client in development.
Godot draws the game and handles input. A Rust worker runs the battle at 20 Hz. Campaigns, local opponents,
endless play, saves and replay are playable. The web game below is the frozen reference.

The [skill library](../native/bastion/client/skills/README.md) contains fifty reusable visual casts.
The [ten arts and ten summons](../native/bastion/client/skills/retinue/README.md) have separate lab tabs.
The summons also have optional orders and equipment for future heroes. Existing hero loadouts are unchanged.
Heroes can register a body and its equipment for reflections, supply a recorded route and pass hand, weapon
and target positions. The lab previews the same layers with actors, sound and a movable camera.
The [eight persistent auras](../native/bastion/client/skills/auras/README.md) follow a bearer and leave
cooling marks in the world. The lab can hold a bearer still or follow a running route.
[Six wing effects](../native/bastion/client/skills/flight/README.md) share a back socket on four heroes.
The lab can change the wearer and span at the same instant and replay each of six actions independently.

- At 1080p, budget P95 main work at 1 ms and frame interval difference at 1.5 ms. Allow 6 ms per mass step,
  10 ms with simultaneous calamities or eight towns, and 2 ms peak AI work. Measure GPU time separately.
- Live HUD pictures and terrain vertices use the worker pool. Uploads and forest placement span loading frames.
  The battlefield is prepared behind the menu. An early start and uncached map charts can still stall.
  Run `ui timings` for first HUD draws and frame intervals.
  Headless checks cover input and state. They cannot verify GPU timing or display changes.
- With a staged project, run `out/engine.exe --headless --path out --quit-after 60000 -- qa <empty-dir> campaign flow`
  from `native/bastion` for startup timings, ten returns, settings, results and saves. Use a fresh directory per run.
  Substitute `lineup flow` for navigation and damaged headers or `vault files` for settings write failures.

## Web reference

- **Stack**: npm workspaces, Vite 8 builds (`dist/<game>.html`, models in `dist/models/`), TypeScript 7 (native tsc),
  Biome 2, Vitest 5, Playwright, knip, CI (PRs and main: check + bench + build, several minutes; `e2e.yml`: 7 e2e jobs
  on main after merges, daily and on demand, a failure opens an `e2e-failure` issue, so run the e2e specs a change
  touches locally before merging); `dist/` is not committed (players use the Tauri exe, `npm run desktop`).
  three 0.188 WebGPURenderer + TSL only, no GLSL (`docs/notes/three.md`). Without a WebGPU adapter pages show
  「需要最新版浏览器」; `#webgl` runs the WebGL 2 backend.
- **`npm run check`** (`scripts/check.ts`) runs every step in parallel and prints one line when all pass (≈ 1 min on
  16 threads, seconds when little changed; the long whole-game sim tests run without the Vite module runner, see
  `vitest.config.ts`).
- **Size / shape rules** (Biome): functions ≤ 50 lines, files ≤ 300 lines (tests too), cognitive complexity ≤ 15,
  no import cycles, no parameter reassignment, no floating promises, sorted imports. The other CLAUDE.md rules are
  text scans in `scripts/docs.test.ts` (docs match the code) and `scripts/rules.test.ts` (code rules); each file's
  header lists what it checks.
- **Packages**: `core`, `input`, `procgeo`, `figure`, `sfx`, `rts`, `render`, `devtools`, `kernels`
  (Rust → WebAssembly flow field and wide-path search; API in each README). No `ui` package yet (CLAUDE.md §3): extract
  one when a second game shares a HUD component.
- **bastion3d**: sim is strict TS without DOM / three (`tsconfig.sim.json`, checked); every change goes through
  `command()`, the sim emits events that `present.ts` turns into fx / sound / UI (`data/event-fx.ts`); numbers in
  `data/*.ts`; seeded rng streams, fixed 20 Hz step, `stateHash()`, replay from seed + commands; save / load
  (IndexedDB in the browser, Rust-written files in the Tauri exe, `save-store.ts`). TSL shades procedural meshes
  and GLBs under `src/assets/` (`models/`, `buildings/`, `canyon/`, `thornwood/`, `legion/`, `camps/`, `sites/`).
  Buildings use 2K PBR textures and separate low-detail and shadow indices. The game keeps the 5 × 5 keep footprint
  and scales the mesh uniformly. Systems: `docs/HANDOFF.md` §3, rules and numbers: `DESIGN.md` and `design/`. `#nodraw`
  runs the game without rendering.

## Rendering facts (bastion3d unless noted)

- Adaptive quality: median frame time of 30 frames steps down pixel ratio and `DETAIL` levels (shadow map, forest
  LOD distance, grass) at budget × 1.2 (two steps above × 2), probes back up after 4 windows; the next visit starts
  at the level saved in localStorage. `#perf` shows the perf HUD.
- Near crowds share a filtered GPU matrix palette per appearance and one interleaved instance buffer.
  Every preset draws the Tripo models: zombies past `CROWD_LOD.zombieNear` and every shadow use a 1250-triangle
  index over the same vertices. Iron Canyon uses reduced geometry at every zoom. Its main meshes cast shadows with
  separate indices (`caldera/canyon-lod.ts`). Distant wolves also draw that index. The model lab alone loads the
  original Iron Canyon meshes and the Thornwood ones, except the crowned stag's (`thornwood/`), which matches use.
- Every game warms up its pipelines before the loop (`warmUp`): no compiles during play. Pipelines after load
  (local WebGPU): bastion3d 123 of 199 shaders. A match opens 4.6 s after the first start of a new build, 3.5 s after
  later ones, 0.2 s from a rested menu (RX 9070 XT, `npm run loadtime`); the desktop client takes 5.9 s, 4.3 to 5 s and
  0.5 s (`npm run loadtime:client`).

## Numbers

Tested by the bastion3d smoke test (`budget › …`, 640 × 400, WebGPU on AMD RDNA 4), one page in this order.
Re-measure with `BUDGET_LOG=1 PERF=1 npx playwright test games/bastion3d/e2e/smoke.spec.ts -g budgets`.

| Scenario | Draw calls | Triangles | Budget |
|---|---|---|---|
| Opening view, full detail | 90 | 2.79 M | desktop 300 / 10 M |
| Opening view, cheapest step | 64 | 1.40 M | cheapest 150 / 3 M |
| + 60 buildings, 30 soldiers, 300 zombies, the boss, cheapest | 122 | 2.20 M | cheapest 150 / 3 M |
| + 3200 more zombies (≈ 3500), cheapest | 122 | 2.41 M | cheapest 150 / 3 M |

The siege rows vary between runs as zombies move. Construction sites
(`sites › …`, same setup, own page): opening 62 → + 10 house sites 69 → + 10 tower sites 73 calls, nothing
compiled; sites are instanced per model kind and part with a per-instance cut height (`cutModel`).

Sim (`npm run bench`, Node): siege with 3000 active zombies ≈ 0.75 ms per 20 Hz step (zombie separation ≈ 45 %);
flow rebuild ≈ 1.5 ms (Rust kernel; ≈ 2.8 ms in TS); the same siege fought by 60 soldiers and a geared hero ≈ 1.1 ms
(soldier scans go through `soldier-grid.ts` above 16 soldiers). Budget ≤ 4 ms per step, flow rebuild included
(`docs/rules/performance.md`; the bench fails above it, medians, × the runner's `machineScale()`).
Allocation: a siege step with 3000 zombies allocates ≈ 1 KB (`npm run alloc:sim`); with 60 soldiers and a hero with
three legends ≈ 8 KB, shots in flight (Node 22); the bench fails over 12 KB. The L4 deputy's siege is over that since
the horde legion (≈ 15.5 KB at ed132ac, 18.6 KB after round 10, CI), so the bench job is red: open item in the
to-do list. Per frame
(`npm run alloc -- <game>`, software GL, 3000-zombie horde) ≈ 0.3 MB, mostly three's render. Software GL draws about
one frame a second, so these are upper bounds; steady state needs a real GPU.
Balance (`npm run playtest -- --seeds 1-8 --diffs 0.6,1,1.5,2.2,2.5`, round 10): the scripted player wins 8/8 on 简单 and
0/8 on the other four. Losses fall on waves 8–9 on 普通, 6–7 on 困难, 3–6 on 噩梦 and 4–6 on 地狱. It plays
separately from the in-game deputy; whole L4 campaigns are recorded in `design/castle.md`.
Melee soldiers on a walking order acquire zombies within
`SOLDIER.meleeAcquire` and close in.
Re-run it after any change to waves, zombies, towers, heroes or the economy.

## Tests

- `npm run check`: Biome, tsc (+ sim tsconfigs), knip, Vitest. `npm run bench` (bastion3d) fails over a sim
  step time or allocation budget. CI also runs `npm run build`. `playtest.test.ts` plays one whole 简单 game.
- Playwright (~4.5 min locally; page errors, console errors and `THREE.*` warnings fail them): bastion3d smoke,
  siege and horde budget (≤ 80 pipelines at load, none compiled during play), input, determinism, replay, save / load,
  GPU leak.

## Next

1. Sim in a Worker: deferred until a step goes over budget (`docs/rules/architecture.md`, Workers).
2. Check the WebGPU backend on a real GPU (`#test`, `@perf`) after rendering changes — the cloud only runs the WebGL 2
   backend. Weak PCs are not a target.
3. Zombie crowd via TSL compute: deferred like the Worker (CPU profile of the horde scenario: sim ≈ 3.8 ms, three's
   render ≈ 4.7 ms).
4. bastion3d backlog, prioritised:
   `docs/bastion3d_review_and_roadmap.md`.

## Known issues / notes

- Packed stores stay fast-property objects in V8 only while nothing is added to them after `createPacked`: an extra
  property on the zombie store turned it into a dictionary and doubled the siege step. Keep counters beside the
  store (`Z_IDS`, `SOL_IDS`).
- The siege step's allocation depends on V8's inlining choices (varies run to run): hot code that may run out of
  line passes integers or indices, never doubles (`blockedCell`).
- Behaviour-preserving sim refactors: before changing, add a temporary test that dumps `stateHash()` every 100
  steps of a long scripted game (both difficulties, waves called early) to a file; diff it after the change. Keep it
  out of git (`.git/info/exclude`) and behind `test.skipIf(!process.env.GOLD)`, so `npm run check` stays fast.
- Playwright tests run serially (parallel SwiftShader browsers time out in CI).
- Cloud sessions: no GPU (SwiftShader, slow); `requestAdapter()` is null, so open games with `#webgl`. Run Playwright
  with `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test games/bastion3d --trace off`.
- A budget e2e that stalls on a frame prints the page's JS stack (`expectInBudget`). The usual cause is pipelines
  rebuilt for objects hidden since load, e.g. warmUp run with a light set the game never uses.
