# @wc3dev/kernels
Hot-path kernels written in Rust (`rust/`), compiled to WebAssembly and inlined as base64 (`src/wasm-bytes.ts`,
generated). The module is instantiated synchronously once per thread at import (no top-level await, so classic
workers and file:// pages work). No game rules: callers pass rule numbers and grids.
```ts
import { createFlowKernel, MarchGrid, OverlapKernel, SpacingGrid, fbmGrid, terraces, widePaths } from '@wc3dev/kernels';
terraces(n, levels, forbidden, {close, open, inset, topOpen, minArea, passes}); // levels 0..2, radii 0..63
const k = createFlowKernel(n);   // n × n multi-source Dijkstra (packages/rts flow-field.ts wraps it)
k.enter[c] = 1;                  // cost factor per cell (Infinity: never entered)
k.flags[padded(c)] = 2;          // (n + 2)² padded: 1 solid, 2 open
k.reset(); k.source(c0); k.spread(); // repair later: k.change(c, cost, flags), supply every source again, spread
k.dist; k.next;                  // getters: re-read after anything that may grow wasm memory
k.free();
const felled = widePaths(n, block, wide, { camp, half, band: [inner, outer, side], treeCost, pocket });
// block: 0 free, 1 tree, 3 water, 4 cliff (trees felled in place); wide: 1 = roomy cell joined to the camp
const f = fbmGrid(n, ox, oz, y, freq, octaves);  // core's fbm3 at every cell centre, bit for bit, 2 cells at a time
const routes = new MarchGrid(n); // at most 1024 per side. Optional smoothing and % progress bias.
routes.open.set(walkable); routes.commit(radius, 8); routes.orders.set(pairs); // start and goal indices
const done = routes.run(pairCount); // up to MarchGrid.batch. Read this prefix, resubmit the rest.
routes.paths; routes.free(); // count (-1 on failure) then turns in reverse order per result
const bodies = new SpacingGrid(width, cell, cap, shareByClass);
bodies.rows.set(discs); bodies.index(count); // x, z, radius, class per disc
const push = bodies.push(i, x, z, radius, group, range, minSq); // dx, dz in slot order
bodies.move(i, x + push[0], z + push[1], radius, group); bodies.free();
const o = new OverlapKernel(gridOptions, cap, wide, edge); // edge optional: width of a centred, unit-cell shot mask
o.build(count, xs, zs);          // snapshots Float32Array positions once, renewing views after memory growth
o.gather(x, z, r, n);            // matches core's grid order, including nested o.each calls
const v = o.sight!; v.mask.set(block); v.x.set(xs); v.z.set(zs);  // live centres for rays; distance uses snapshot
v.commit();                     // after mask edits, before using the optional shooter slot to reuse proven shadows
v.scan(x,z,r,shift,1.5,0.5,1,2,12,slot); // v.hits are sorted offsets, -1 on overflow; shift bounds motion, 1,2 block
o.begin(); o.qx; o.qz; o.rad;    // write current positions and radii, separately from the indexed snapshot
o.run(n); o.at; o.overlaps; o.depth; // body i owns at[i]..at[i + 1] up to the number of bodies run() answered
o.sweep(n); const row = o.row(n-1); // descending alternative: read at[row]..at[row+1] before the next row
o.free();
```
Creating a kernel may grow the wasm memory, which empties every typed array taken from it: create them when a map
loads, before the arrays others hold are renewed, never during a game. Kernels never allocate while they run.
Editing the Rust: `npm run wasm` (needs cargo and `rustup target add wasm32-unknown-unknown`) rebuilds
`src/wasm-bytes.ts`; `scripts/wasm.test.ts` fails while the committed module is older than the sources.
