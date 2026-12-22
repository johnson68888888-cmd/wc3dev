// Who a round is played against: dummies that stand, a crowd that comes on, woundedTroop friends.
import { ZTYPE } from '../../data/zombies.ts';
import { HUMAN } from '../../sim/faction.ts';
import { TIDES } from '../../tide/court.ts';
import { uSpawn } from '../../units/units.ts';
import { Z, type ZType, zSpawn } from '../../zombies/zombies.ts';
import type { Target } from './rounds.ts';
import { SHORE } from './shore-fixture.ts';

const DUMMY = 3000;

/** A target `far` metres ahead of the actor, `side` to its right. */
export function put(far: number, side: number, still: boolean, hp = DUMMY, type: ZType = ZTYPE.walker): number {
  const i = zSpawn(type, SHORE.x + far, SHORE.z + side);
  Z.hp[i] = Z.mhp[i] = hp;
  Z.yaw[i] = -Math.PI / 2;
  if (still) TIDES.held.add(Z.id[i]);
  return Z.id[i];
}
export function targets(kind: Target, far: number): number {
  if (kind === 'one') return put(far, 0, true);
  if (kind === 'row') {
    const near = Math.min(far, 5);
    const first = put(near, 0, true);
    for (let k = 1; k < 6; k++) put(near + k * 2.2, (k % 2) * 0.5 - 0.25, true);
    return first;
  }
  if (kind === 'pack') {
    const mid = put(far, 0, true);
    for (let k = 1; k < 15; k++) {
      const [a, d] = [k * 2.4, 1 + Math.sqrt(k) * 1.05];
      put(far + Math.cos(a) * d, Math.sin(a) * d, true, DUMMY, k % 6 ? ZTYPE.walker : ZTYPE.fat);
    }
    return mid;
  }
  if (kind === 'walk') {
    let first = 0;
    for (let k = 0; k < 9; k++) {
      const id = put(far + 3 + (k % 3) * 1.6, Math.floor(k / 3) * 2 - 2, false, 420);
      first ||= id;
    }
    return first;
  }
  let first = 0;
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785;
    const id = put(Math.cos(a) * 3.2, Math.sin(a) * 3.2, false, 420);
    first ||= id;
  }
  return first;
}
export function woundedTroop(): void {
  const share = [0.25, 0.45, 1, 0.6, 0.35];
  for (const [k, part] of share.entries()) {
    const s = uSpawn('guardsman', SHORE.x + 4 + (k % 3) * 2.6, SHORE.z - 3 + k * 1.6, HUMAN);
    s.yaw = s.pyaw = -Math.PI / 2;
    s.hp = s.def.hp * part;
  }
}
