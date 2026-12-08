# Writing code and docs for AI

## Read less

- Every file starts with a one-line purpose. Package `README.md` ≤ 40 lines (API signatures + one example); use a
  package via its README and types, not its code.
- `docs/CODEMAP.md`: one line per file, updated on add / delete / rename; check it before opening files, no wide
  searches.
- Files ≤ 300 lines, functions ≤ 50 (Biome; tests and e2e too); split by feature, file named after it
  (`repair.ts`, `flow-field.ts`).
- Types are the docs: public functions declare full parameter and return types; comments say only why.
- Build output, lockfiles and large files go in `.ignore` (out of search results).

## Edit precisely

- All numbers in `data/*.ts` tables (balancing = one data line); UI colours are CSS palette variables (`:root`); a
  test flags a colour repeated within a game.
- One thing per line, Biome-formatted (width 120).
- One name per concept and one concept per name (exported names unique per game and across `packages`, tested). No
  commented-out code, dead functions or old interfaces: an API change updates all callers in the same commit.
- No `any`; entity ids are branded types.

## Verify fast

- `npm run check` prints only failures (file:line + expected / actual), else a one-line summary.
- Run the changed part first (`npx vitest run <file>`, `npx playwright test -g <name>`), everything before commit.
- Assert on state (game state JSON) first; screenshots only for visual changes, small.
- New games: `npm run new-game <name>` from `games/_template`.

## Coding

- Explicit ES module import / export; no shared globals, file-order reliance or values via `window.xxx` (debug
  handles excepted).
- Sim and rendering are separate; players, AI, UI and tests change state only via commands; the view turns events
  into effects and sounds (`docs/rules/architecture.md`).
- Input only via Pointer Events and the `packages/input` action map; one action's keyboard / mouse / touch forms in
  one place.
- Shaders only in TSL; hot paths (per frame / step) do not allocate (`docs/rules/performance.md`).
- Prefer: WebGPU / TSL compute, Worker + OffscreenCanvas, `<dialog>`, popover, View Transitions, CSS nesting,
  container queries, `:has()`, ES2025+.
- Language: UI text and `DESIGN.md` Chinese; code, comments, README, notes, commits English.

## Docs

- Same commit as the code: changed API / rule / flow / numbers also update README, `docs/rules`, `docs/notes`,
  `STATUS.md`, `CODEMAP.md`, `CLAUDE.md`.
- Present state only (history is `git log`); delete outdated, duplicate or finished text; always-loaded files stay
  short.
- Rules in checkable form; automatable checks go into `npm run check` (`scripts/docs.test.ts`,
  `scripts/rules.test.ts`, each game's `design.test.ts` checks `DESIGN.md` numbers).
