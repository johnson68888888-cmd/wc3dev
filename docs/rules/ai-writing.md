# Writing code and docs for AI

Read before writing code or docs: the repo is read and edited only by AI sessions, so every rule here saves tokens,
keeps edits precise or makes verification fast.

## Read less

- Every file starts with a one-line purpose; each package `README.md` ≤ 40 lines: exported API signatures and one
  example. Using a package means reading its README and types, not its implementation.
- `docs/CODEMAP.md` has one line per file (path + purpose); update it when adding, deleting or renaming a file. Look
  there before opening files; no wide searches.
- Files ≤ 300 lines, functions ≤ 50 lines (Biome enforces it, tests and e2e included); split by feature and name the
  file after it (`repair.ts`, `flow-field.ts`) so where to edit is obvious.
- Types are the docs: public functions declare full parameter and return types, names explain themselves, comments
  say only "why", never "what".
- Build output, lockfiles and large files go in `.ignore` so they stay out of search results.

## Edit precisely

- All numbers live in `data/*.ts` tables: balancing is a one-line data edit. UI colours are CSS palette variables
  (`:root`); a test flags a colour repeated within a game.
- One thing per line, formatted by Biome (line width 120); no very long lines: edits must match whole text, and long
  lines waste tokens and invite mistakes.
- One name per concept across the repo, one concept per name (exported names are unique within a game and across
  `packages`, tested). No commented-out code, dead functions or old interfaces: an API change updates every caller in
  the same commit.
- No `any`; entity ids are branded types. Type errors surface at compile time, far cheaper than debugging at runtime.

## Verify fast

- `npm run check` prints only failures (file:line + expected / actual) and a one-line summary when all pass.
- Everything runs on its own: `npx vitest run <file>`, `npx playwright test -g <name>`; run what you changed first,
  everything before committing.
- Assert on state first (read the game state JSON); screenshots only when the picture changes, at small sizes.
- New games come from `games/_template` via `npm run new-game <name>`, never from scratch.

## Coding rules

- ES modules with explicit import / export; no shared global scope, no reliance on file-name order, no passing values
  through `window.xxx` (debug handles excepted).
- Simulation and rendering are separate; players, AI, UI and tests change state only through commands; effects and
  sounds are produced by the view consuming events (details in `docs/rules/architecture.md`).
- Input uses only Pointer Events through the `packages/input` action map; the keyboard, mouse and touch forms of one
  action are defined in one place.
- Shaders only in TSL. Hot paths (per frame / per step) do not allocate (details in `docs/rules/performance.md`).
- Platform features to prefer: WebGPU / TSL compute, Worker + OffscreenCanvas, `<dialog>`, popover, View
  Transitions, CSS nesting, container queries, `:has()`, ES2025+ (iterator helpers, Set methods,
  `Promise.withResolvers`, `Object.groupBy`, top-level await).
- Language: UI text and `DESIGN.md` in Chinese; code, comments, README, notes and commit messages in English.

## Docs

- Docs change in the same commit as the code: a changed API, rule, flow or number also updates README /
  `docs/rules` / `docs/notes` / `STATUS.md` / `CODEMAP.md` and `CLAUDE.md`.
- Write only the present, not history (history is `git log`); delete outdated, duplicate or finished content; files
  loaded every session stay as short as possible.
- Write rules in a checkable form; whatever can be checked automatically goes into `npm run check` (e.g.
  `scripts/docs.test.ts`, `scripts/rules.test.ts`; each game's `design.test.ts` checks that numbers in `DESIGN.md`
  match the data tables).
