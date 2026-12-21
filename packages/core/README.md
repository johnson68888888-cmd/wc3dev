# @wc3dev/core

Pure TypeScript, no three.js, no DOM (runs in Node and Workers).

- Math: `clamp`, `lerp`, `smooth`, `TAU`, `hypot(x, y)`, `simSin`, `simCos`, `angDiff(a, b)`, `lerpAngle(a, b, t)`,
  `rearm(cd, period, dt)` (cooldown after firing); `crossed(t, dt, period)` (step crosses a period multiple);
  `noise3(x, y, z)`, `fbm3(x, y, z, octaves = 4)`.
- `rng(seed): Rng` mulberry32, `r()` in [0, 1), `r.state` read/write for save; `rngStream(seed, name)` per subsystem.
- `createStepLoop(hz = 20, maxSteps = 8)` → `{ step, dt, alpha, advance(sec, run(dt, step)) → n, reset(step = 0) }`.
- `createCommands(table, onReject?)` → `{ push, check(world, cmd), flush(world, step), run, exec, log, clear,
  restore(log) }`; `exec(world, cmd)` validates and applies unlogged (in-step AI deciders a replay recomputes); table
  entry `{ validate?(w, c) → string | null, apply(w, c) }`; `replayer(log)(step, push)` re-feeds a log.
- `createEvents(cap)` → `{ kind, x, y, z, v, id, n, emit(kind, x, y, z, v, id), clear() }` numeric columns.
- `createPacked(schema, cap)` → columns as properties + `{ n, cap, add() → i | -1, remove(i), clear(), save(),
  load(s) }`; rows 0..n-1 live, remove moves the last row in; schema value: ctor or `[ctor, perRow]`.
- `createSaveSlots<T extends { v }>(db, version)` → `{ put(slot, save) → SaveFault | null, read(slot) → { save } |
  SaveFault, get(slot) → T | undefined, remove(slot) }` IndexedDB, structured clone; never rejects. `SaveFault =
  { problem: 'unavailable' | 'full' | 'none' | 'version' | 'broken' | 'error', detail }`; `saveFault(err)` classifies
  a thrown error, `savedOr(read)` → the save or undefined.
- `createGridHash({ cell, minX, minZ, cols, rows })` → `{ build(n, xs, zs), each(x, z, r, fn(i, d2), limit?),
  gather(x, z, r, limit?) → count, hits, hitD2 }`; positions copied at build; each is re-entrant, gather is not.
- `createMinHeap(cap = 64)` → `{ size, topKey, push(key, value), pop() → value, clear() }` float32 keys, int32 values.
- `createBucketQueue(cap = 64, span = 64)` → same API, O(1), pops by floor(key) only; for Dijkstra with costs ≥ 1.
- `createShake(decay, freq, scale)` → `{ off, add(a), step(dt, t) }` camera shake offset from noise.
- `createHasher()` → `{ num, str, arr(typed, n?), hex() }` FNV-1a state hash.
- `Id<'tag'>` branded entity id type (`next++ as Id<'unit'>` where issued): ids of different kinds don't mix.
- Text: t`第${n}波` → the Chinese source, or the active language's entry keyed `第{0}波` (`textKey`); `tr(source)`
  for an id that is also a label; `addTable(lang, table)`, `currentLang()`, `useLang(lang)` (tests); `LANGS`;
  `LANG_KEY` is the localStorage key (`?lang=en` overrides it), `saveLang(lang)` writes it; `LANG_NAMES`; type
  `Lang`.
- `withKeys(table)` → copy whose entries carry their property name as `key` (typed `Keyed<T>`): data tables
  (`as const satisfies Record<string, Omit<Def, 'key'>>`) don't repeat the key, `Def.key` can be `keyof typeof TABLE`.

```ts
import { createCommands, createStepLoop, rngStream } from '@wc3dev/core';
const loop = createStepLoop(20);
const cmds = createCommands({ build: { validate: (w, c) => (w.gold < 10 ? 'gold' : null), apply: build } });
const r = rngStream(seed, 'waves');
loop.advance(frameSec, (dt, step) => { cmds.flush(world, step); simulate(world, dt, r); });
```
