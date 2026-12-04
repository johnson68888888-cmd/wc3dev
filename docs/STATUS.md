# Status

Read at the start of every session; update before finishing.

## Now

- Migration step 1 done: npm workspaces, Vite 8 single-file builds (`dist/bastion3d.html`, `dist/boss.html`),
  TypeScript 7 (`allowJs`), Biome 2, Vitest 5, Playwright, CI workflow.
  - `lib/*` → `packages/{procgeo,kit,figure,rts,devtools}`; math / rng / noise → `packages/core` (TS, tested
    against the legacy values).
  - bastion3d sources are ES modules with explicit imports (`games/bastion3d/src/*.js`, still JS).
  - Cross-file mutable globals became `FLOW` (flow.js), `WALLS` (buildings.js), `invalidateSel()` (ui.js).
- Migration step 2 done: three 0.187 (notes: `docs/notes/three.md`); `packages/input` (Pointer Events gesture
  recognizer + action map). bastion3d: `data/bindings.ts` (one table for keys / mouse / touch), `controls.js`
  (handlers), `place.js` (placement + click selection, was `input.js`); `touch.js` removed. Minimap uses its own
  `createInput`. No mouse* / touch* listeners left.
- Checks: `npm run check` green (20 Vitest tests); Playwright 5/5 (serial, `workers: 1`): smoke, `#test-quick`
  46/46, boss, mouse+keyboard and touch interaction tests (`controls.spec.ts`). Full `#test` perf checks not
  verified (no GPU in the cloud; run `PERF=1 npm run e2e` locally).

## Next

- Migration step 3: sim / render split — commands / events / systems / SoA storage; numbers into `data/*.ts`;
  move the in-browser `#test` rules to Vitest; replay + save tests. Controls then issue commands instead of
  mutating `sel` / `place` / `G` directly.

## Known issues / notes

- Every bastion3d module starts with `import './<previous>.js'` (marked legacy) to keep the old evaluation order;
  removed when sim / render are split (step 3). Don't reorder or remove those lines before that.
- Legacy files exceed the 300-line limit after formatting; they get split during steps 2–5.
- Biome warnings (optional chain, unused vars, template literals) remain in legacy code; errors are zero.
- Playwright touch input via CDP: Chrome drops the click of a tap that follows a drag within milliseconds; the
  test helpers pause 500 ms after a drag. Tests run serially: parallel SwiftShader browsers time out in CI.
- Cloud sessions: no GPU (SwiftShader, slow). Run Playwright with the preinstalled browser:
  `PW_CHROMIUM=/opt/pw-browsers/chromium npm run e2e` (about 6 min; one test: `npx playwright test -g touch`). Google Fonts are blocked; tests stub them.
