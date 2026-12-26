# @wc3dev/kernels

Hot-path kernels written in Rust (`rust/`), compiled to WebAssembly and inlined as base64 (`src/wasm-bytes.ts`,
generated). The module is instantiated synchronously once per thread at import (no top-level await, so classic
workers and file:// pages work). No game rules: callers pass rule numbers and grids.

```ts
import { createFlowKernel, OverlapKernel, fbmGrid, widePaths } from '@wc3dev/kernels';

const k = createFlowKernel(n);   // n × n multi-source Dijkstra (packages/rts flow-field.ts wraps it)
k.enter[c] = 1;                  // cost factor per cell (Infinity: never entered)
k.flags[padded(c)] = 2;          // (n + 2)² padded: 1 solid, 2 open
k.reset(); k.source(c0); k.spread();
k.dist; k.next;                  // getters: re-read after anything that may grow wasm memory
k.free();

const felled = widePaths(n, block, wide, { camp, half, band: [inner, outer, side], treeCost, pocket });
// block: 0 free, 1 tree, 3 water, 4 cliff (trees felled in place); wide: 1 = roomy cell joined to the camp

const f = fbmGrid(n, ox, oz, y, freq, octaves);  // core's fbm3 at every cell centre, bit for bit, 2 cells at a time

const o = new OverlapKernel(gridOptions, cap, wide);
o.build(count, xs, zs);          // snapshots Float32Array positions once, renewing views after memory growth
o.gather(x, z, r, n);            // matches core's grid order, including nested o.each calls
o.begin(); o.qx; o.qz; o.rad;    // write current positions and radii, separately from the indexed snapshot
o.run(n); o.at; o.overlaps; o.depth; // body i owns at[i]..at[i + 1] up to the number of bodies run() answered
o.free();
```

Creating a kernel may grow the wasm memory, which empties every typed array taken from it: create them when a map
loads, before the arrays others hold are renewed, never during a game. Kernels never allocate while they run.

Editing the Rust: `npm run wasm` (needs cargo and `rustup target add wasm32-unknown-unknown`) rebuilds
`src/wasm-bytes.ts`; `scripts/wasm.test.ts` fails while the committed module is older than the sources.
`cargo test` in `rust/` runs the native unit tests.

Measured (node): flow field over the bastion3d siege map 2.8 → 1.5 ms per rebuild (cloud CPU); noise over a whole map
32 → 15 ns per octave and cell (Ryzen 9700X). One call per noise value gains only ~10%: pass whole grids.
Overlaps of 2243 packed zombies: 79 µs a step (Ryzen 9700X), a siege step 0.67 → 0.49 ms against a gather each.
