# @wc3dev/rts

RTS building blocks. View entry `@wc3dev/rts`: the placement preview (real model + green / red glow + footprint
cells). Sim entry `@wc3dev/rts/sim` (no three / DOM): grid pathfinding, cell shapes, unit orders.

```ts
import { PlacementGhost } from '@wc3dev/rts';
const ghost = new PlacementGhost(scene, { time: uniforms.uTime, ground? }); // each frame while placing:
ghost.begin();
ghost.model(key, () => makeModel(key), x, z, ok); // cached real model + glowing overlay
ghost.inst(key, geo, mat, x, z, ok, ry); // instanced copies (wall drag lines)
ghost.cell(cx, cz, 1, cellOk); // footprint squares, red where blocked
ghost.end(); // ghost.hide() when placement ends
```

Sim: an n × n grid, cell `c = iz * n + ix`, 8-way steps that never cut past a `solid` corner; allocation-free.
```ts
import { createFlowField, createGridAStar, DIRS4, nearestOpen } from '@wc3dev/rts/sim';
const rules = { n, solid: (c) => block[c] !== 0, enter: (c) => cost(c), open: (c) => walkable(c) };
const field = createFlowField(rules); // dist / next (re-read after a new field: wasm memory may grow); free() when done
field.readAll(); field.reset(); for (const c of goals) field.source(c); field.spread(); // readCell(c): c changed
const astar = createGridAStar(rules); // over non-solid cells, octile heuristic
if (astar.search(s, t, 40000)) walk(astar.cells(s, t, reuse)); // cells after s up to t
nearestOpen(rules, c, 11, ok?); // nearest non-solid cell (passing ok) within 11 rings, or -1
for (const [dx, dz] of DIRS4) visit(ix + dx, iz + dz); // straight neighbours +x, -x, +z, -z
const regions = createGridRegions(rules); regions.update(); // regions.id[a] === regions.id[b]: b is reachable
const { id, size } = labelPatches(n, (c) => level[c]); // 4-connected equal-key patches (key < 0: none)
line4(ax, az, bx, bz, xzPairs): count // 4-connected cells a → b; eachDiscCell(n, ix, iz, r, fn): dx² + dz² ≤ r²
each4(n, c, fn), some4(n, c, pred), someAround(n, c, pred) // on-grid 4-neighbours; 3 × 3 block around c
```

Unit orders (WC3): `ORDER_RULES[kind]`: picks enemies itself (`acquire`), walks (`walk`), ends (`ends`: queue next).
```ts
import { newOrder, ORDER_RULES, orderArrived, orderLostTarget, POINT_ORDERS } from '@wc3dev/rts/sim';
import { type HaltOrder, type PointOrder, setOrder, setTarget } from '@wc3dev/rts/sim';
const o = newOrder(x, z); // stop; kinds: stop move attack target hold patrol (POINT_ORDERS: given at a point)
setOrder(o, 'patrol', tx, tz, x, z); setTarget(o, enemyId);
if (atEnd && orderArrived(o)) walkTo(o.x, o.z); // patrol turned around; move / attack became stop
if (targetGone) orderLostTarget(o);
```
