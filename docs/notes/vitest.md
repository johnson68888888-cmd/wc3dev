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
- `vitest.config.ts` runs the same way for the long whole-game sim tests listed in its `NATIVE` (a second Vitest
  project): the full suite went from 302 s to 194 s on a 4-core machine (3 workers) with the same 2913 tests. Add a
  test there only if its imports need no Vite (no `.tsx`, `?url`, `import.meta.glob` or asset files).
