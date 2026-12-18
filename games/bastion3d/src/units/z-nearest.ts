// Nearest-zombie search for shooters and units (optional per-candidate filter): only zombies the asking faction may
// attack (sim/faction.ts canHit). No three / DOM.

import { ARMY } from '../data/army.ts';
import { ZOMBIE, ZRANK, ZT } from '../data/zombies.ts';
import { CAN_HIT, HUMAN, hitRow } from '../sim/faction.ts';
import { MAX_RAD, Z, ZSTATE, zGather, zHitD2, zHits } from '../zombies/zombies.ts';

/** Query point and range for zNearestScan, written by hot callers (a double passed to a call is a heap number). */
export const NQ = new Float64Array(3);
export const NQ_X = 0;
export const NQ_Z = 1;
export const NQ_RANGE = 2;
/** CAN_HIT row of the faction asking (an integer, so a plain module variable stays unboxed). */
let askRow = hitRow(HUMAN);
/** 1: the next zNearestScan ranks by focus (fewest seconds of health per damage per second) instead of distance. */
let focus = 0;
/** Sets how the next zNearestScan ranks: by distance (0) or focus (1); the scan resets it to distance. */
export function zFocus(on: boolean, hero = false): void {
  focus = on ? (hero ? 2 : 1) : 0;
}
/** Sets the faction the next zNearestScan asks for. */
export function zAskFor(f: number): void {
  askRow = hitRow(f);
}
/** Nearest living zombie faction f may attack, in range of its body, dormant ones ranked farther; -1 if none. */
export const zNearest = (x: number, z: number, range: number, f: number = HUMAN): number =>
  zNearestExcept(x, z, range, -1, null, f);
/**
 * Nearest zombie as zNearest, skipping `skip` and any `ok` rejects (null: all); `ok` must not search zombies itself.
 */
export function zNearestExcept(
  x: number,
  z: number,
  range: number,
  skip: number,
  ok: ((i: number) => boolean) | null = null,
  f: number = HUMAN,
): number {
  zAskFor(f);
  NQ[NQ_X] = x;
  NQ[NQ_Z] = z;
  NQ[NQ_RANGE] = range;
  return zNearestScan(skip, ok);
}
/**
 * zNearestExcept for the point and range in NQ and the faction set by zAskFor. `reach` and `ok` run only for
 * candidates beating the best so far. Neither may gather or search zombies. The
 * hits come from zGather and the loop is inline: a visitor callback gets its squared distance as a boxed double on
 * every call.
 */
export function zNearestScan(
  skip: number,
  ok: ((i: number) => boolean) | null,
  reach: ((i: number) => boolean) | null = null,
): number {
  const range = NQ[NQ_RANGE];
  const n = zGather(NQ[NQ_X], NQ[NQ_Z], range + MAX_RAD);
  const hits = zHits();
  const hd2 = zHitD2();
  let best = -1;
  let bd = Number.POSITIVE_INFINITY;
  for (let k = 0; k < n; k++) {
    const i = hits[k] as number;
    if (Z.state[i] === ZSTATE.dying || i === skip || CAN_HIT[askRow + Z.f[i]] === 0) continue;
    const d = Math.sqrt(hd2[k] as number) - ZT[Z.type[i]].rad;
    if (d > range) continue;
    const t = ZT[Z.type[i]];
    const near = focus === 1 ? (Z.hp[i] * t.atk) / t.dmg + d * ARMY.focusNear : d;
    const s = score(i, near);
    // the filter runs only for a candidate that beats the best so far: at most one ray per zombie per scan
    if (s < bd && (reach === null || reach(i)) && (ok === null || ok(i))) {
      bd = s;
      best = i;
    }
  }
  focus = 0;
  return best;
}

function score(i: number, near: number): number {
  return focus && Z.rank[i] === ZRANK.breaker
    ? -2
    : focus && Z.rank[i] === ZRANK.witch
      ? -1
      : Z.state[i] === ZSTATE.dormant
        ? near * ZOMBIE.dormantFar + ZOMBIE.dormantAdd
        : near;
}
