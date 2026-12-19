# @wc3dev/devtools

- Browser: `await devSnap(renderer.domElement, 'name')` saves the canvas to `<repo>/.snaps/name.png` via the dev
  server (`POST /__snap`). Full canvas resolution, works while the browser pane is hidden.
- Browser: `const perf = perfHud(renderer)` returns a HUD only when the URL hash has `perf` (else null). Per frame:
  `perf?.span('sim', ms)` for named spans, then `perf?.frame(msSinceLastFrame)`; shows fps, frame ms (max), spans,
  draw calls, triangles and pixel ratio. It turns `renderer.info.autoReset` off and resets after reading.
  `#perf-hud` carries `data-calls` / `data-tris` (last frame) for e2e budget checks (`frameStats` in e2e-utils).
- Browser: `const { ms, max, tris, calls } = await frameCost(renderer, 40)`: mean / worst animation-frame interval of
  the running game loop (the HUD's frame ms; never draws itself, first 5 dropped), last frame's triangles and calls.
- Browser: `errorOverlay(loadTimeoutMs, context?)` from the entry's first import (a game's `errors.ts`): uncaught
  errors, rejections and a slow load (no `window.__ready` yet; removed when it comes) are shown in a styled
  `<pre id="err">`. `context(): string` (seed, commands…) is appended under the errors with a 复制报告 button.
- `gameConfig` defines `__BUILD_ID__` (short git hash, `dev` outside git) for the crash report.
- Node: `import { gameConfig } from '@wc3dev/devtools/vite'`; a game's `vite.config.ts` is
  `export default gameConfig(import.meta.dirname)` → build to `<repo>/dist/<game>.html`, dev snapshot
  endpoint. A second argument (`/\.glb$/`) names the assets kept out of the HTML, in `dist/models/`.
- Node: `simAllocBytes({ module, setup, step, warm? })` from `@wc3dev/devtools/bench` → `{ bytes, top }`:
  sampled bytes per sim step, and the heaviest sites as text (assertion message)
  (`npm run alloc:sim` in a child process on a Vite bundle); `*.bench.ts` assert it under a budget.
  `machineScale()` → ≥ 1, this machine's slowness against the fastest CI runner (a reference workload timed here): time
  budgets × it.
