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
- `vitest.config.ts` runs the same way for the long whole-game sim tests in its `LONG` (left out of `check:quick`)
  and for shorter tests that step the sim for seconds in its `NATIVE`: the full suite went from 302 s to 194 s on a
  4-core machine (3 workers) with the same 2913 tests. Add a test there only if its imports need no Vite (no `.tsx`,
  `?url`, `import.meta.glob` or asset files).
- A native file costs ≈ 0.8 s more to import than one through Vite (every file re-reads and type-strips its whole
  graph; Node's compile cache did not help on Node 22), so `NATIVE` only pays off for tests that run for seconds.
  Running every file natively was no faster than running none; the 54 files with the largest gain took the full
  suite from ≈ 208 s to ≈ 186 s (4 workers, mean of two runs each, 2026-12-19). `pool: 'threads'` (+ 8 %) and
  `pool: 'vmForks'` (slower, and some tests fail) lost to the default forks.
- Projects start in name order (`long`, `native`, `vite`), so the longest files start first; `maxWorkers` is every
  core (Vitest's default leaves one free: 241 s → 214 s on 4 cores).
