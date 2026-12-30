# Workflow rules

How the user, cloud Claude, the remote Claude Code session on the user's PC, Codex and Neon split the work, when
to stop and ask the user, and which checks run when. Set by the user on 2026-12-19.

## When to ask the user

- **Decide and report**: a choice that can be undone (UI layout, numbers and balance, how to build something,
  naming, file layout) takes the recommended option. Finish the work, merge it, then report what was chosen, the
  options not taken and how to change it. The user corrects it afterwards if needed.
- **Stop and ask first** only for these three:
  - **Money**: anything that spends money or paid credits beyond routine Tripo generation for an approved asset
    (a paid service, a plan, a large batch of credits).
  - **Can't be undone**: deleting what git cannot bring back (raw Tripo originals outside the repo, the user's save
    files, data on the user's machine, remote branches someone else still uses).
  - **Gameplay direction**: a change to what the game is (new modes, factions, win or loss rules, removing a
    feature, difficulty direction), not tuning inside the current design.
- Options in a report are written out as what they are, never as 甲 / 乙 / 丙 or A / B labels.

## Who does what

| Who | Does |
|---|---|
| Cloud Claude | Code, docs, data, logic and smoke tests (no GPU), PRs merged into `main` |
| Remote Claude Code session on the user's PC | Everything that needs the real GPU: looking at the game, screenshots, frame time (`npm run gpu-perf`, `@perf` tests), load time (`npm run loadtime`), building and checking the exe (`npm run desktop`) |
| Codex (when it has credits) | Whole new features, through the mailbox `docs/collab/` |
| Neon | Analyses, trial changes on its own branch |

- Real-GPU work goes straight to the remote session as a message, not through the mailbox. The mailbox is only for
  Codex.
- A change that needs a real-GPU look is merged once its checks pass (see "Levels of checks"); the GPU check follows
  and its findings come back as a new change.

## Screenshot acceptance (UI and art)

- UI and art changes are accepted by fixed-scene screenshots compared against the previous version. The session
  with the GPU takes them, generates difference images and checks the changed ones itself; only shots with a real
  difference go to the user.
- **Every UI or art change**: run `npm run shots` on the PC with the GPU before merging (half a minute, three
  browsers at once). It shoots 26 fixed scenes (launcher, loading, ops console, unit / hero / building panels, tech
  pages, every building, site and camp close up, each awakened hero's strike, the battlefield at low / mid / high /
  ultra, the 3000 horde) and compares each with `games/bastion3d/e2e/baselines/`. A new building or hero appears in
  these by itself. Each line gives the changed share of the picture and of its worst 32 × 32 px square. A shot above
  either limit (`LIMIT` in `scripts/shot-diff.ts`) is listed and the command exits with 1. Runs of the same build draw
  the same pixels, so a difference is a real change, or a scene that carries something over from the load (fix the
  scene).
- **Look at every listed shot**: `shots/compare/<name>-before.webp`, `-now.webp` and `-diff.webp` (changed pixels
  red). A change you did not intend is a bug: fix it and run again. Show the user the before and now pictures of the
  intended ones only.
- **After an intended change**: `npm run shots:update`, and commit the new baselines with the change. Without names
  it replaces the listed shots only; `npm run shots:update -- menu console` replaces those two whatever the size of
  the change. Names work with `npm run shots` too, and `--no-build` reuses the last build.
- A change merged without a GPU gets its run afterwards from the remote session, which commits the baselines.
- Baselines come from the user's PC (RX 9070 XT). On another GPU, shoot your own from `main` first; do not commit them.
- A new page or panel gets a shot: add it to `SCENE_SHOTS` and `SCENES` in `games/bastion3d/e2e/shot-scenes.ts`. The
  page clock is held (`scripts/page-clock.ts`), so advance time with `stepFrames`, never with a timeout.

## Levels of checks

- **Godot game**: `npm run check:native` and the Rust tests. GitHub runs them on every PR. The web suites are paused
  (user, 2026-12-31). The rest of this section is for a severe fix to the web game.
- **Both commands leave out test files that cannot have changed**: `scripts/test-cache.ts` keeps, per test file, a hash
  of it, everything it imports, the installed packages and the Vitest setup; a file that passed in that state is not
  run again. Tests that read files or start programs (repo rules, CSS, design docs, models) always run. Local checks
  reuse TypeScript and knip caches. With warm caches on the 16-thread PC, an unchanged run takes about 2–3 s.
  `-- --all` and CI run every test and bypass the TypeScript and knip caches. Use this after a change to the machine
  itself or when a result looks wrong.
- **While working**: `npm run check:quick`: Biome, TypeScript, knip and the tests without the long whole-game runs
  (`LONG` in `scripts/test-lists.ts`).
- **Before merging or pushing to `main`**: the full `npm run check` and `npm run build`. CI runs every test, the
  benchmarks and the build (`ci.yml`) and the browser tests (`e2e.yml`) only when started by hand. `check:quick` never
  replaces them. Add `-- --timings` to either check command to print wall time by stage; the stages still run in
  parallel.
