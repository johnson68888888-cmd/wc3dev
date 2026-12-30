# wc3dev: 尸潮孤城 3D (Three.js WebGPU)

An original Warcraft III–style 3D colony survival game for PC: build a camp by day, hold it against zombie waves by
night, and defeat the 尸王 in the last wave. Players use the offline Tauri exe; the web build also runs in
the latest desktop browsers. Characters, buildings, landmarks and props are glb models made with
Tripo (originals in `art/`); the ground, distant forest and effects are generated in code.

> **New to the code? Read first**: [`docs/HANDOFF.md`](docs/HANDOFF.md) (handoff: architecture, systems, known
> issues) and [`CONTRIBUTING.md`](CONTRIBUTING.md) (branch / PR flow, CI, balance checks, code conventions).

Development rules: [`CLAUDE.md`](CLAUDE.md). Current state: [`docs/STATUS.md`](docs/STATUS.md). File index:
`npm run codemap` (writes `docs/CODEMAP.md`).

| Folder | Contents |
|---|---|
| `games/bastion3d/` | 尸潮孤城 3D: colony survival + zombie tower defence, 3000 zombies on screen |
| `packages/` | Shared packages, each with a README: core / input / render / procgeo / figure / sfx / rts / kernels (Rust → WebAssembly hot loops) / devtools |
| `dist/` | `npm run build` output (untracked): the page and its models, packed into the offline exe |

## Game features

The full feature list, rules and numbers are in the design docs (Chinese):
[`games/bastion3d/DESIGN.md`](games/bastion3d/DESIGN.md) is the index, with one file per system under
`games/bastion3d/design/`. Each batch of changes is in [`CHANGELOG.md`](CHANGELOG.md).

## Commands

```
npm install
npm run dev      # bastion3d dev server (hot reload); open the address the terminal prints
npm run build    # dist/<game>.html with its models in dist/models/
npm run preview  # opens that build in a browser (it fetches its models, so not from disk)
npm run desktop  # build, then the Windows exe dist/尸潮孤城-Tauri.exe (needs cargo)
npm run check    # Biome + TypeScript + knip + Vitest in parallel; one line when everything passes
npm run check:quick   # while working: the same static checks, only tests touched by your changes (under a minute)
npm run check:native  # the Godot game without Rust or art: source rules, its tests in scripts/, docs (seconds)
npm run fix      # Biome fixes and formatting, then re-flows comments and Markdown over 120 characters
npm run test     # Vitest only (file names optional)
npm run e2e      # Playwright smoke tests (build first)
npm run bench    # sim performance benchmarks (Node)
npm run horde:series  # run Bastion3d campaigns and record horde economy, production and combat
npm run wasm     # recompile packages/kernels to WebAssembly after editing its Rust (needs cargo and wasm32)
npm run codemap  # writes docs/CODEMAP.md (file index of first-line purpose comments, untracked)
npm run alloc -- bastion3d   # JS allocation per frame
npm run alloc:sim -- <module.ts> <setup> <step>   # allocation per sim step (Node)
npm run loadtime   # real GPU: click start to playing, first and later starts; fails over a limit
npm run loadtime:client # the same for the desktop client, with a data folder of its own
npm run shots      # real GPU: shoot the fixed scenes and list those that differ from the baselines
npm run shots:update  # the same, then make the changed shots the new baselines
npm run stress:siege -- --case breach --replay # 10k horde, five calamities, boosted army and both tower lines
npm run gpu-perf   # real GPU (Vulkan) frame time of a 3000-zombie siege per quality tier; PERF=1 @perf tests share it
npm run playtest -- --seeds 1-8          # scripted player plays whole games: per-difficulty, per-wave stats (balance)
```

Page hash switches (bastion3d): `#perf` performance panel, `#webgl` WebGL 2 backend (machines without WebGPU),
`#nodraw` runs the game without drawing, `#debug=path` pathfinding overlay, `#test` (in-browser self-test with
performance, needs a GPU) / `#test-quick`.
