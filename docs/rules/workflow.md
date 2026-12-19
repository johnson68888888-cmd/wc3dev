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
| Remote Claude Code session on the user's PC | Everything that needs the real GPU: looking at the game, screenshots, frame time (`npm run gpu-perf`, `@perf` tests), building and checking the exe (`npm run desktop`) |
| Codex (when it has credits) | Whole new features, through the mailbox `docs/collab/` |
| Neon | Analyses, trial changes on its own branch |

- Real-GPU work goes straight to the remote session as a message, not through the mailbox. The mailbox is only for
  Codex.
- A change that needs a real-GPU look is merged once `npm run check` and `npm run build` pass; the GPU check follows
  and its findings come back as a new change.

## Screenshot acceptance (UI and art)

- UI and art changes are accepted by fixed-scene screenshots compared against the previous version. The session
  with the GPU takes them, generates difference images and checks the changed ones itself; only shots with a real
  difference go to the user.
- Until the comparison tool lands (roadmap 五), take before and after shots of the same scenes by hand.

## Two levels of checks

- **While working**: `npm run check:quick` (target under a minute): Biome, TypeScript, knip, the tests that import a
  file changed since the merge base with `origin/main`, and the repo rule tests. The whole-game native runs and
  browser tests are left out. A change to one system runs a handful of test files (≈ 15 s); a change to a shared data
  table such as `data/zombies.ts` reaches most tests, and editing `package.json` or a Vite or Vitest config runs them
  all.
- **Before merging or pushing to `main`**: the full `npm run check` and `npm run build`, unchanged. CI runs the same
  check, the benchmarks, the build and the browser smoke tests on every PR and push. `check:quick` never replaces
  them.
