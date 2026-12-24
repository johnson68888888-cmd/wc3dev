// The bodies of the calamities and their servants in the horde's table. Each has a row there: the army aims at it,
// what it suffers its owner suffers, and with its last life the owner falls. The row never acts by itself; the owner
// carries it along. Nobody walks through a trunk.
import { GUARD_RANK } from '../data/hall-posts.ts';
import { ZTYPE } from '../data/zombies.ts';
import { SOL } from '../units/units.ts';
import { scaleOf } from '../zombies/hall-camp.ts';
import { Z, zRemove, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { as } from './hand.ts';
import { LENS, ownX, ownZ, worldX, worldZ } from './lens.ts';
import { nudge } from './prey.ts';
import { type Actor, actorIn } from './roll.ts';

const { fround, sin, cos, hypot, min, max } = Math;
/** Lowest rank of the house: whoever is asked about every row looks at this first. */
export const LOWEST = GUARD_RANK.M33;
export const isOurs = (i: number): boolean => Z.rank[i] >= LOWEST && !!actorIn(Z.id[i]);

function raise(b: Actor): number {
  const i = zSpawn(ZTYPE.fat, worldX(b.x), worldZ(b.z));
  if (i < 0) return -1;
  b.key = Z.id[i];
  b.shown = fround(b.hp);
  Z.f[i] = b.hand.f;
  Z.hp[i] = b.hp;
  return i;
}
function bury(b: Actor): void {
  const i = zRowOf(b.key, -1);
  if (i >= 0) zRemove(i);
  b.key = 0;
}
/** Hands `b` its wounds and keeps its row under its chest. */
export function bear(b: Actor): void {
  if (b.down || b.buried) {
    if (b.key) bury(b);
    return;
  }
  let i = b.key ? zRowOf(b.key, -1) : -1;
  if (i < 0) i = raise(b);
  if (i < 0) return;
  settle(b, i);
  const taken = b.shown - Z.hp[i];
  if (taken > 0) b.take(taken);
  Z.hp[i] = max(1, b.hp);
  b.shown = Z.hp[i];
}
function settle(b: Actor, i: number): void {
  const { head } = b.trunk;
  Z.rank[i] = GUARD_RANK[b.guard];
  Z.mhp[i] = b.full;
  Z.sc[i] = scaleOf(b.guard);
  Z.x[i] = worldX(b.x + sin(b.yaw) * head * 0.55);
  Z.z[i] = worldZ(b.z + cos(b.yaw) * head * 0.55);
  Z.yaw[i] = b.yaw;
  Z.vx[i] = Z.vz[i] = 0;
  Z.stun[i] = 0;
}
/** Row `i` has been killed: its owner falls with it, and leaves it to the crowd's dead. */
export function fell(i: number): boolean {
  const b = Z.rank[i] >= LOWEST ? actorIn(Z.id[i]) : undefined;
  if (!b) return false;
  b.key = 0;
  as(b.hand, () => b.take(b.hp));
  return true;
}
/** Pushes soldiers out of the trunk of `b`. Runs for every soldier each step: nothing is allocated in the loop. */
export function partCrowd(b: Actor): void {
  if (b.down || b.buried) return;
  const { tail, head, body } = b.trunk;
  const [dx, dz] = [sin(b.yaw), cos(b.yaw)];
  const far = max(-tail, head) + body + 0.35 / LENS.k;
  for (const s of SOL) {
    if (!s.alive) continue;
    const x = ownX(s.x) - b.x;
    const z = ownZ(s.z) - b.z;
    if (x * x + z * z > far * far) continue;
    const along = min(head, max(tail, x * dx + z * dz));
    const ox = x - dx * along;
    const oz = z - dz * along;
    const d = hypot(ox, oz) || 0.01;
    const by = min((body - d) * LENS.k + 0.35, 0.12);
    if (by > 0) nudge(s, (ox / d) * by, (oz / d) * by);
  }
}
