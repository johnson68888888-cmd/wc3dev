# Status

Read at the start of every session; update before finishing.

## Now

- Migration step 1 done: npm workspaces, Vite 8 single-file builds (`dist/bastion3d.html`, `dist/boss.html`),
  TypeScript 7 (`allowJs`), Biome 2, Vitest 5, Playwright, CI workflow.
  - `lib/*` → `packages/{procgeo,kit,figure,rts,devtools}`; math / rng / noise → `packages/core` (TS, tested
    against the legacy values).
  - bastion3d sources are ES modules with explicit imports (`games/bastion3d/src/*.js`, still JS).
  - Cross-file mutable globals became `FLOW` (flow.js), `WALLS` (buildings.js), `invalidateSel()` (ui.js).
- Checks: `npm run check` green (8 Vitest tests); Playwright 3/3 (in-browser `#test-quick` 46/46).
  Full `#test` perf checks not verified (cloud has no GPU; run `PERF=1 npm run e2e` locally).

## Next

- Migration step 2: upgrade three 0.170 → latest (currently pinned at 0.170.0 on purpose, see CLAUDE.md §6);
  `packages/input` on Pointer Events replacing `input.js` + `touch.js`.

## Known issues / notes

- Every bastion3d module starts with `import './<previous>.js'` (marked legacy) to keep the old evaluation order;
  removed when sim / render are split (step 3). Don't reorder or remove those lines before that.
- Legacy files exceed the 300-line limit after formatting; they get split during steps 2–5.
- Biome warnings (optional chain, unused vars, template literals) remain in legacy code; errors are zero.
- Cloud sessions: no GPU (SwiftShader, slow). Run Playwright with the preinstalled browser:
  `PW_CHROMIUM=/opt/pw-browsers/chromium npm run e2e` (about 4 min). Google Fonts are blocked; tests stub them.
