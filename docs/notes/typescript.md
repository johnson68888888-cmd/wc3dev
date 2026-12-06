# TypeScript 7 notes

- `tsc` is the native (Go) compiler: `npx tsc -p .` checks the whole repo in a few seconds; there is no emit
  (`noEmit`), Vite / Vitest / Node strip the types.
- `erasableSyntaxOnly` is on: no enums, namespaces or constructor parameter properties, so Node's built-in
  type stripping can run any file (`node scripts/x.ts`, the bench config's native imports).
- No JS left: Vite configs, `@wc3dev/devtools/vite` and `scripts/` are `.ts` and type-checked (`allowJs` is off).
- `--isolatedDeclarations` (explicit types on every export) needs `--declaration`; in tsc 7.0.2 it flags 479
  exports, mostly data tables built from expressions and module-level instances (`new X()`, `signal()`). Biome's
  `nursery/useExplicitType` has the same problem (272 hits, contextually typed callbacks too). Not adopted:
  `scripts/rules.test.ts` checks exported functions' return types by text scan instead.
- On top of `strict`: `noImplicitReturns`, `noUnusedLocals`, `noUnusedParameters` (no hits when turned on).
  `exactOptionalPropertyTypes` is off: it only flagged `x: maybeUndefined` passed to optional fields (5 hits).
- `noUncheckedIndexedAccess` is off on purpose (hot loops index typed arrays everywhere): `a[i]` is already
  `number` / `T`. Don't write `a[i] as number` or `(list[i] as T)`; casts are for narrowing, literal widening and
  branded ids only.
