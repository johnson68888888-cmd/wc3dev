# Vitest 5 notes

## Benchmarks
- No global `bench` export any more. Benchmarks live in a test and use the context fixture:
  ```ts
  test('name', async ({ bench }) => {
    await bench('label', fn).run({ time: 3000 });
  }, 60_000);
  ```
  `bench.compare(bench('a', f), bench('b', g))` returns results for `expect(a).toBeFasterThan(b)`.
- Results table only prints with `--reporter=verbose`.
- The Vite module runner turns every imported binding into an export getter; in hot loops that roughly
  doubled our sim step (6.8 ms vs 1.9 ms). `vitest.bench.config.ts` sets
  `test.experimental.viteModuleRunner: false` so Node imports the `.ts` files natively (type stripping).
  That only works for erasable TS syntax (no enums / parameter properties), which Biome and our style already avoid.
- `vitest.config.ts` runs the long whole-game sim tests (`LONG`, left out of `check:quick`) and every shorter test that
  steps the sim for a second or more (`NATIVE`; both in `scripts/test-lists.ts`) the same way, 2–4× faster. Add a test
  there only if its imports need no Vite (no `.tsx`, `?url`, `import.meta.glob` or asset files) and it mocks nothing.
- Natively imported files load from bundles: `scripts/test-bundle.ts` bundles all of them with rolldown when Vitest
  starts (0.2 s together), and `scripts/test-bundle-hook.ts` answers a test file's import with its bundle. Importing
  the sim falls from 340 ms (400 modules read and type-stripped) to 35 ms a file. Whole suite on 16 threads,
  2026-12-25: 107 s → 77 s, 1309 → 922 s of test time. Failures still show the source line (source maps).
- `pool: 'threads'` (+ 8 %) and `pool: 'vmForks'` (slower, and some tests fail) lost to the default forks.
- Every other file runs in `shared` (`isolate: false`: worker processes take file after file and keep node_modules
  loaded; `scripts/vitest-page.ts` resets the module registry, so each file still gets fresh game modules) or, when
  its text matches `OWN_MARKS` (mocks, fake clocks, page globals, memory readings), in `own` with a process per file.
  A file that only fails in the full run leaks or sees leaked state: widen `OWN_MARKS`. 20.6 s → 14 s for these files
  on 16 threads.
- `?url` imports of models go through the `modelUrls` plugin: Vitest's transform cache otherwise reads and hashes
  every imported file, 160 MB of `.glb`, as text on its main thread (`own` alone: 9.8 s → 6.2 s).
- Whole suite on 16 threads with the three changes: 44.4 s → 38.4 s, 690 → 569 CPU seconds (2867 tests); 35 s after
  the shorter soak siege and the faster map generation.
- Projects start in name order (`long`, `native`, `own`, `shared`), so the longest files start first; `maxWorkers` is
  every core (Vitest's default leaves one free: 241 s → 214 s on 4 cores).
- `npm run check` skips test files unchanged since they passed (`scripts/test-cache.ts`, passed on to
  `vitest.config.ts` as `VITEST_SKIP_LIST`). The skip list and the check for edits during a run share their initial
  snapshot. CI neither reads nor writes test results. `npx vitest run` runs everything.
- On Node 26 and newer, local checks let Vitest's workers reuse Node's compiled modules across runs. Even
  `npm run check -- --all` can reuse compiled code, but always runs every test. Set `NODE_DISABLE_COMPILE_CACHE=1`
  to compare without it. CI leaves the compile cache off because the first run is slower.
- Heap readings in a test: take the least of ≈ 20 windows. V8's background compiler adds hundreds of KB to some.
- `npm run check` with nothing changed takes about 5 s. A test that reaches `node:fs` runs every time: keep file access
  out of modules that slow tests import, or list a module that only writes reports in `NAMED_ONLY`
  (`scripts/test-cache.ts`).
