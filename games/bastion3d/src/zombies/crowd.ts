// The crowd around every walking zombie, found in one kernel call per step (Rust, SIMD) instead of a hash query each:
// zombie-move.ts pushes overlapping bodies apart with it.
import { createOverlapKernel, type OverlapKernel } from '@wc3dev/kernels';
import { BODY } from '../data/girth.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { sizeOf } from './stand.ts';
import { MAXZ, Z, ZSTATE, zGrid } from './zombies.ts';

const { active: ACTIVE, dying: DYING } = ZSTATE;
const { boss: BOSS } = ZTYPE;
/** Largest small-zombie radius: every overlap with them lies within rad + SEP_R. The boss is left out (a wider
 *  query for every zombie would cost); it shoves small zombies aside itself (boss.ts walk). */
export const SEP_R = Math.max(ZT[ZTYPE.walker].rad, ZT[ZTYPE.runner].rad, ZT[ZTYPE.fat].rad);
/** Room each size takes among zombies: what the search radius finds from either side. */
const ROOM = BODY.map((r, k) => (k < ZT.length ? r : Math.min(r, SEP_R)));
/** Radius of zombie i among its own kind. */
export const roomOf = (i: number): number => ROOM[sizeOf(i)];

let grid = zGrid();
/** Each zombie's overlaps (OverlapKernel, by row), as of crowdBegin. */
export let crowd: OverlapKernel = createOverlapKernel(grid.o, MAXZ, SEP_R);
/** Rows at crowdBegin: after a spawn or removal the lists name other zombies. */
export let crowdRows = 0;

/** Sizes the kernel for the map (after zGridInit, before flowInit: it may grow the wasm memory, which replaces the
 *  flow field's arrays). */
export function crowdInit(): void {
  if (grid === zGrid()) return;
  crowd.free();
  grid = zGrid();
  crowd = createOverlapKernel(grid.o, MAXZ, SEP_R);
}

/** Finds the overlaps of every active zombie, after this step's corpses are gone. A zombie without a list (it may
 *  wake during the step, or the kernel ran out of room) has NaN for qx, which never matches its position. */
export function crowdBegin(): void {
  crowd.begin();
  const { qx, qz, rad } = crowd;
  const n = Z.n;
  for (let i = 0; i < n; i++) {
    const type = Z.type[i];
    const state = Z.state[i];
    // written in the branches: a double picked by ?: was boxed here (33 KB a step with full garrisons)
    if (state === DYING) rad[i] = -1;
    else rad[i] = ROOM[sizeOf(i)];
    if (state === ACTIVE && type !== BOSS) qx[i] = Z.x[i];
    else qx[i] = Number.NaN;
    qz[i] = Z.z[i];
  }
  for (let i = crowd.run(grid, grid.count, n); i < n; i++) qx[i] = Number.NaN;
  crowdRows = n;
}
