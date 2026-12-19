# Testing and delivery rules

Read before writing tests or changing what a game builds.

- One Vitest test per gameplay rule, next to the code (`*.test.ts`): drive the sim with commands and assert state,
  never touch rendering; expected values come from the data tables, never hard-coded numbers (balancing never edits
  tests).
- Replay test (same seed + same commands → same state hash), save/load test, restart-without-leaks test.
- Playwright: smoke (load, start a game, no console errors), mouse and keyboard interaction, key screenshots;
  performance tests carry the `@perf` tag and run only on machines with a GPU.
- Screenshot comparison against the stored baselines: `npm run shots` (`docs/rules/workflow.md`, real GPU only).
- Cloud environments have no GPU: run only logic tests and smoke tests.
- Local runs with a GPU drive the real GPU, 6 browsers in parallel (about a minute); `SOFT_GL=1` runs as CI does
  (SwiftShader, one browser). Tests run in any order and side by side, so each opens its own page and writes its own
  files. A test above 15 s goes into `LONG` in `playwright.config.ts`, which starts first, or is split.
- A test that looks at logic, layout or input only opens the page with `#nodraw`: no drawing, no textures.
- `npm run build` outputs `dist/<game>.html` (code, styles, icons and fonts inlined) and the models it fetches in
  `dist/models/`. Browser tests and measuring scripts open it through `pageUrl` (`scripts/serve.ts`), never `file://`.
  The model lab builds (`build:lab`, `build:buildings`) stay one file each and open from disk.
- One commit does one thing; its message says what changed and why (later sessions learn the history from `git log`).
- For Codex's own commits, set the Git author and committer to `Codex <noreply@openai.com>` for that command.
  Use the selected model label shown in Codex for the `Co-Authored-By` name, for example
  `Co-Authored-By: Codex GPT-6.3 Astra Max <noreply@openai.com>`. Omit the model if its label is unknown.
  Keep the user's Git configuration and other contributors' attribution intact.
