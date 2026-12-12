# Status

Current state only — history is in `git log`. Card (AI pipeline) sessions do not touch this file per card (it is a
merge-conflict hotspot): update it only when a change alters what it states (stack, budgets, numbers, known issues).
Systems and rules live elsewhere: package READMEs (API), `games/bastion3d/DESIGN.md` (gameplay, numbers),
`docs/HANDOFF.md` §3 (system map), `npm run codemap` (generated file index `docs/CODEMAP.md`, untracked).

## Now

Work now is optimisation and new content.

- **Stack**: npm workspaces, Vite 8 single-file builds (`dist/<game>.html`), TypeScript 7 (native tsc), Biome 2,
  Vitest 5, Playwright, knip, CI (PRs: check + bench, ≈ 1 min; `e2e.yml`: 4 e2e jobs on main after merges, daily
  and on demand, a failure opens an `e2e-failure` issue, so run the e2e specs a change touches locally before
  merging); main builds `dist/` and deploys it to GitHub Pages (`pages.yml`); `dist/` is not committed.
  three 0.187 WebGPURenderer + TSL only, no GLSL (`docs/notes/three.md`). Without a WebGPU adapter pages show
  「需要最新版浏览器」; `#webgl` runs the WebGL 2 backend.
- **`npm run check`** (`scripts/check.ts`) runs every step in parallel and prints one line when all pass.
- **Size / shape rules** (Biome): functions ≤ 50 lines, files ≤ 300 lines (tests too), cognitive complexity ≤ 15,
  no import cycles, no parameter reassignment, no floating promises, sorted imports. The other CLAUDE.md rules are
  text scans in `scripts/docs.test.ts` (docs match the code) and `scripts/rules.test.ts` (code rules); each file's
  header lists what it checks.
- **Packages**: `core`, `input`, `procgeo`, `kit`, `figure`, `brute`, `sfx`, `rts`, `render`, `devtools`, `kernels`
  (Rust → WebAssembly flow field and wide-path search; API in each README). No `ui` package yet (CLAUDE.md §3): extract
  one when a second game shares a HUD component.
- **bastion3d**: sim is strict TS without DOM / three (`tsconfig.sim.json`, checked); every change goes through
  `command()`, the sim emits events that `present.ts` turns into fx / sound / UI (`data/event-fx.ts`); numbers in
  `data/*.ts`; seeded rng streams, fixed 20 Hz step, `stateHash()`, replay from seed + commands; save / load
  (structured clone, IndexedDB); every model is procedural (figure / kit / procgeo) and shaded in TSL. Systems:
  `docs/HANDOFF.md` §3, rules and numbers: `DESIGN.md`. `#nodraw` runs the game without rendering.
- **boss**: TS modules on the shared packages (`brute`, `sfx`, `render`), Preact controls.
- **_template**: small coin game on the target stack; `npm run new-game <name>` copies it and wires
  CLAUDE.md and CI, so `npm run check` passes at once.

## Rendering facts (bastion3d unless noted)

- Adaptive quality: median frame time of 30 frames steps down pixel ratio and `DETAIL` levels (shadow map, forest
  LOD distance, grass) at budget × 1.2 (two steps above × 2), probes back up after 4 windows; the next visit starts
  at the level saved in localStorage. `#perf` shows the perf HUD.
- Crowds: 11-part hierarchical GPU skeletal FK with one interleaved instance buffer (6 vertex buffers ≤ 8);
  zombies use three LODs (`CROWD_LOD`), soldiers cast shadows via LOD 2 proxies.
- Every game warms up its pipelines before the loop (`warmUp`): no compiles during play. Pipelines after load
  (software WebGL): bastion3d 76, boss viewer 32; per-material numbers are uniforms, so materials of one kind share a
  program, and load time is shader compile, JS is under 0.5 s of it.

## Numbers

Tested by the bastion3d smoke test (`budget › …`, 640 × 400, WebGL 2 backend), one page in this order (re-measure:
`BUDGET_LOG=1 PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test -g budgets --trace off`):

| Scenario | Draw calls | Triangles | Budget |
|---|---|---|---|
| Opening view, full detail | 87 | 3.42 M | desktop |
| Opening view, cheapest step | 73 | 1.64 M | phone 150 / 3 M |
| + 60 buildings, 30 soldiers, 300 zombies, the boss, cheapest | 119 | 2.53 M | phone 150 / 3 M |
| + 3200 more zombies (≈ 3500), cheapest | 123 | 2.61 M | phone 150 / 3 M |

The siege rows vary by up to ± 8 calls between runs (zombies move between software frames). Construction sites
(`sites › …`, same setup, own page): opening 87 → + 10 house sites 96 → + 10 tower sites 100 calls, nothing
compiled; sites are instanced per model kind and part with a per-instance cut height (`cutModel`).

Sim (`npm run bench`, Node): siege with 3000 active zombies ≈ 0.75 ms per 20 Hz step (zombie separation ≈ 45 %);
flow rebuild ≈ 1.5 ms (Rust kernel; ≈ 2.8 ms in TS); the same siege fought by 60 soldiers and a geared hero ≈ 1.1 ms
(soldier scans go through `soldier-grid.ts` above 16 soldiers). Budget ≤ 4 ms per step, flow rebuild included
(`docs/rules/performance.md`; the bench fails above it, medians, × the runner's `machineScale()`).
Allocation: a siege step with 3000 zombies allocates ≈ 1 KB (`npm run alloc:sim`); with 60 soldiers and a hero with
three legends ≈ 8 KB, shots in flight (Node 22); the bench fails over 12 KB. Per frame (`npm run alloc -- <game>`,
software GL, 3000-zombie horde) ≈ 0.3 MB, mostly three's render. Software GL draws about one frame a second, so these
are upper bounds; steady state needs a real GPU.
Balance (`npm run playtest`, 32 games): seeds 1-8 with regen, mana and hero attributes, the
bot wins 简单 / 普通 / 困难 / 噩梦 8 / 7 / 7 / 6 of 8 (main before them: 8 / 6 / 8 / 5); losses come in the final wave
(9); the champion waves (3, 6) are the mid-game spikes. `--variant iron` plays the 铸铁守卫 instead (seeds 1-8: 简单 / 普通 / 困难
8/8, 噩梦 3/8; the 守夜人 on the same seeds 8/8, 8/8, 8/8, 2/8). Melee soldiers on a walking order acquire zombies within
`SOLDIER.meleeAcquire` and close in.
Re-run it after any change to waves, zombies, towers, heroes or the economy.

## Tests

- `npm run check`: Biome, tsc (+ sim tsconfigs), knip, Vitest. `npm run bench` (bastion3d, template) fails over a sim
  step time or allocation budget. CI also runs `npm run build`. `playtest.test.ts` plays one whole 简单 game.
- Playwright (~4.5 min locally; page errors, console errors and `THREE.*` warnings fail them): bastion3d smoke,
  siege and horde budget (≤ 80 pipelines at load, none compiled during play), input, determinism, replay, save / load,
  GPU leak; boss and template smoke.

## Next

1. Sim in a Worker: deferred until a step goes over budget (`docs/rules/architecture.md`, Workers).
2. Tune `DETAIL` levels on real phones; check the WebGPU backend on a real GPU (`#test`, `@perf`) — the cloud only
   runs the WebGL 2 backend.
3. Zombie crowd via TSL compute: deferred like the Worker (CPU profile of the horde scenario: sim ≈ 3.8 ms, three's
   render ≈ 4.7 ms).

## Known issues / notes

- Packed stores stay fast-property objects in V8 only while nothing is added to them after `createPacked`: an extra
  property on the zombie store turned it into a dictionary and doubled the siege step. Keep counters beside the
  store (`Z_IDS`, `SOL_IDS`).
- The siege step's allocation depends on V8's inlining choices (varies run to run): hot code that may run out of
  line passes integers or indices, never doubles (`blockedCell`).
- Behaviour-preserving sim refactors: before changing, add a temporary test that dumps `stateHash()` every 100
  steps of a long scripted game (both difficulties, waves called early) to a file; diff it after the change. Keep it
  out of git (`.git/info/exclude`) and behind `test.skipIf(!process.env.GOLD)`, so `npm run check` stays fast.
- Playwright touch input via CDP: the test helpers pause 500 ms after a drag; tests run serially (parallel
  SwiftShader browsers time out in CI).
- Cloud sessions: no GPU (SwiftShader, slow); `requestAdapter()` is null, so open games with `#webgl`. Run Playwright
  with `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test games/bastion3d --trace off` (`-g touch`).
- A budget e2e that stalls on a frame prints the page's JS stack (`expectInBudget`). The usual cause is pipelines
  rebuilt for objects hidden since load, e.g. warmUp run with a light set the game never uses.
