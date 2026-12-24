// The guards that come out with a calamity: its breeding has paid for them, they keep about it wherever it goes, and
// when it falls they go on as any of the horde.
import { hordeTier } from '../ai/horde-state.ts';
import type { Calamity } from '../calamity/calamity.ts';
import { through, worldX, worldZ } from '../calamity/lens.ts';
import { HUNTERS } from '../calamity/roll.ts';
import { KINDS } from '../data/calamity-nests.ts';
import { HARD } from '../data/calamity-war.ts';
import { ZTYPE } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { losFree, nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { Z, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { before } from './seal.ts';
import type { Cradle } from './state.ts';

/** Z.duty from here on: a guard of the calamity whose kind is so much more. */
export const ESCORT = 250;
/** Metres round its lord within which a guard stands at ease. */
const NEAR = 6;
/** Every so many of them, in turn. */
const RANKS = [ZTYPE.fat, ZTYPE.walker, ZTYPE.runner, ZTYPE.walker, ZTYPE.runner] as const;

export function musterGuards(c: Cradle): void {
  c.guards = [];
  const count = HARD.guards[hordeTier()];
  for (let k = 0; k < count; k++) {
    const at = before(c, 2 + (k % 3) * 1.4);
    const side = ((k % 2 ? 1 : -1) * (3 + Math.floor(k / 2) * 1.2)) % 10;
    const cell = nearestFree(cellIdx(at.x + Math.cos(c.yaw) * side, at.z - Math.sin(c.yaw) * side));
    if (cell < 0) continue;
    const i = zSpawn(RANKS[k % RANKS.length], cellX(cell), cellZ(cell), true, Math.max(1, G.wave));
    if (i < 0) return;
    Z.duty[i] = ESCORT + KINDS.indexOf(c.kind);
    c.guards.push(Z.id[i]);
  }
}
/** They serve nobody any more. */
export function relieve(c: Cradle): void {
  for (const id of c.guards) {
    const i = zRowOf(id, -1);
    if (i >= 0) Z.duty[i] = 0;
  }
  c.guards = [];
}
const lordOf = (i: number): Calamity | undefined => {
  const c = G.unsealed.cradles.find((o) => o.kind === KINDS[Z.duty[i] - ESCORT]);
  return c && HUNTERS.find((m) => m.who === c.who);
};
/** Row `i`, a guard with nobody to fight, keeps about its lord; false: it goes the way of the horde. */
export function escortStep(i: number, st: Float64Array): boolean {
  if (Z.tgt[i] !== -1) return false;
  const lord = lordOf(i);
  if (!lord) return false;
  const [x, z] = through(lord.hand.lens, () => [worldX(lord.x), worldZ(lord.z)]);
  const [dx, dz] = [x - Z.x[i], z - Z.z[i]];
  const d = Math.hypot(dx, dz);
  st[0] = st[1] = 0;
  if (d < NEAR) return true;
  if (!losFree(Z.x[i], Z.z[i], x, z, Z.f[i])) return lord.duty?.post.how === 'hold';
  st[0] = dx / d;
  st[1] = dz / d;
  return true;
}
