// One local flow per camp, shared by all returning guards. Only the next cells survive a layout change check.
import { createFlowField } from '@wc3dev/rts/sim';
import { CAMPS } from '../data/camps.ts';
import { G } from '../sim/game-state.ts';
import { pathHop } from '../world/flow.ts';
import { CELL, cellIdx, gBlock, LAYOUT, N } from '../world/grid.ts';
import { MAXZ, Z } from './zombies.ts';

const R = Math.ceil(CAMPS.alert.r + CAMPS.detour);
const side = 2 * R + 1;
const mid = R * side + R;
const blocked = new Uint8Array(side * side);
const field = createFlowField({
  n: side,
  solid: (j) => blocked[j] !== 0,
  open: (j) => blocked[j] === 0,
  enter: () => 1,
});

const routes: { ver: number; next: Int16Array }[] = [];

/** Reserve space on placement / load. The fields are derived from the layout, never saved. */
export function prepareGuardRoutes(): void {
  while (routes.length < G.camps.length) routes.push({ ver: -1, next: new Int16Array(side * side) });
  for (const route of routes) route.ver = -1;
  version.fill(-1);
}

function rebuild(home: number, next: Int16Array): void {
  const x = home % N;
  const z = Math.floor(home / N);
  for (let j = 0; j < blocked.length; j++) {
    const ix = x + (j % side) - R;
    const iz = z + Math.floor(j / side) - R;
    blocked[j] = +(ix < 0 || ix >= N || iz < 0 || iz >= N || gBlock[iz * N + ix] !== CELL.free);
  }
  field.readAll();
  field.reset();
  // Any open cell inside the sleep radius is home, even if a building now covers the centre.
  const r = Math.floor(CAMPS.home);
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      const j = mid + dz * side + dx;
      if (!blocked[j] && dx * dx + dz * dz < CAMPS.home ** 2) field.source(j);
    }
  field.spread();
  next.set(field.next);
}

// A lake or ridge can force a detour beyond the local field. Cache the A* hop (including no route) until a
// cell crossing or layout edit. Both endpoints are part of the key, so packed row swaps are harmless.
const version = new Int32Array(MAXZ).fill(-1);
const start = new Int32Array(MAXZ);
const goal = new Int32Array(MAXZ);
const hop = new Int32Array(MAXZ);

function detour(i: number, from: number, home: number): number {
  if (version[i] !== LAYOUT.ver || start[i] !== from || goal[i] !== home) {
    version[i] = LAYOUT.ver;
    start[i] = from;
    goal[i] = home;
    hop[i] = pathHop(from, home);
  }
  return hop[i];
}

/** Next world cell toward guard i's camp, or -1 when cut off. */
export function guardNext(i: number): number {
  const k = Z.camp[i] - 1;
  const c = G.camps[k];
  const from = cellIdx(Z.x[i], Z.z[i]);
  const home = cellIdx(c.x, c.z);
  const x = (from % N) - (home % N);
  const z = Math.floor(from / N) - Math.floor(home / N);
  if (from < 0) return -1;
  if (Math.abs(x) > R || Math.abs(z) > R) return detour(i, from, home);
  const route = routes[k];
  if (route.ver !== LAYOUT.ver) {
    rebuild(home, route.next);
    route.ver = LAYOUT.ver;
  }
  const j = mid + z * side + x;
  const n = route.next[j];
  if (n < 0) return gBlock[from] === CELL.free && x * x + z * z < CAMPS.home ** 2 ? from : detour(i, from, home);
  return home + (n % side) - R + (Math.floor(n / side) - R) * N;
}
