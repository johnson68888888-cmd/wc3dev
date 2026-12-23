// The army only ever aims at the horde's table, so a calamity stands in it with a row of its own: what that one
// suffers it suffers. Nobody walks through its trunk.
import type { Nature } from '../data/calamity.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { FLOW_F } from '../sim/faction.ts';
import { SOL } from '../units/units.ts';
import { Z, zRemove, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { LENS, ownX, ownZ, worldX, worldZ } from './lens.ts';

const HULL = 1e7;
interface Bearer {
  x: number;
  z: number;
  yaw: number;
  readonly nature: Pick<Nature, 'trunk'>;
  readonly down: boolean;
  readonly buried: boolean;
  take(dmg: number): void;
}
const rows = new Map<Bearer, number>();
export const isHusk = (i: number): boolean => {
  for (const id of rows.values()) if (id === Z.id[i]) return true;
  return false;
};
function raise(b: Bearer): number {
  const i = zSpawn(ZTYPE.fat, worldX(b.x), worldZ(b.z));
  Z.rank[i] = ZRANK.stag;
  Z.f[i] = FLOW_F;
  Z.hp[i] = Z.mhp[i] = HULL;
  rows.set(b, Z.id[i]);
  return i;
}
/** Hands `b` its wounds and keeps its row under its chest. */
export function bear(b: Bearer): void {
  const id = rows.get(b);
  let i = id === undefined ? -1 : zRowOf(id, -1);
  if (b.down || b.buried) {
    if (i >= 0) zRemove(i);
    rows.delete(b);
    return;
  }
  if (i < 0) i = raise(b);
  const taken = HULL - Z.hp[i];
  Z.hp[i] = HULL;
  const { head } = b.nature.trunk;
  Z.x[i] = worldX(b.x + Math.sin(b.yaw) * head * 0.55);
  Z.z[i] = worldZ(b.z + Math.cos(b.yaw) * head * 0.55);
  Z.yaw[i] = b.yaw;
  Z.stun[i] = Z.slow[i] = 0;
  if (taken > 0) b.take(taken);
}
export function shedHusks(): void {
  rows.clear();
}
/** Pushes soldiers out of the trunk of `b`. */
export function partCrowd(b: Bearer): void {
  if (b.down || b.buried) return;
  const { tail, head, body } = b.nature.trunk;
  const [dx, dz] = [Math.sin(b.yaw), Math.cos(b.yaw)];
  for (const s of SOL) {
    if (!s.alive) continue;
    const [x, z] = [ownX(s.x) - b.x, ownZ(s.z) - b.z];
    const along = Math.min(head, Math.max(tail, x * dx + z * dz));
    const [ox, oz] = [x - dx * along, z - dz * along];
    const d = Math.hypot(ox, oz) || 0.01;
    const deep = (body - d) * LENS.k + 0.35;
    if (deep <= 0) continue;
    s.x += (ox / d) * Math.min(deep, 0.12);
    s.z += (oz / d) * Math.min(deep, 0.12);
  }
}
