// The crowd around every walking zombie, found in one kernel call per step (Rust, SIMD) instead of a hash query each:
// zombie-move.ts pushes overlapping bodies apart with it.
import { BODY } from '../data/girth.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { sizeOf } from './stand.ts';
import { crowd, SEP_R, Z, ZSTATE } from './zombies.ts';

const { active: ACTIVE, dying: DYING } = ZSTATE;
const { boss: BOSS } = ZTYPE;
/** Room each size takes among zombies: what the search radius finds from either side. */
const ROOM = BODY.map((r, k) => (k < ZT.length ? r : Math.min(r, SEP_R)));
/** Radius of zombie i among its own kind. */
export const roomOf = (i: number): number => ROOM[sizeOf(i)];

/** Rows at crowdBegin: after a spawn or removal the lists name other zombies. */
export let crowdRows = 0;

/** Finds the overlaps of every active zombie, after this step's corpses are gone. A zombie without a list (it may
 *  wake during the step, or the kernel ran out of room) has NaN for qx, which never matches its position. */
export function crowdBegin(): void {
  crowd.begin();
  const { qx, qz, rad } = crowd;
  const n = Z.n;
  if (n >= 256) {
    qx.set(Z.x);
    qz.set(Z.z);
  } else
    for (let i = 0; i < n; i++) {
      qx[i] = Z.x[i];
      qz[i] = Z.z[i];
    }
  for (let i = 0; i < n; i++) {
    const type = Z.type[i];
    const state = Z.state[i];
    // written in the branches: a double picked by ?: was boxed here (33 KB a step with full garrisons)
    if (state === DYING) rad[i] = -1;
    else if (Z.host[i] || Z.rank[i] || Z.duty[i]) rad[i] = ROOM[sizeOf(i)];
    else rad[i] = ROOM[type];
    if (state !== ACTIVE || type === BOSS) qx[i] = Number.NaN;
  }
  for (let i = crowd.run(n); i < n; i++) qx[i] = Number.NaN;
  crowdRows = n;
}
