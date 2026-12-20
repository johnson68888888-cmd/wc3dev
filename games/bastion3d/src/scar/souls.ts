// Life drawn out of the ground: strands of soul vapour on a curved path, with faint mist round them.
import { Vector3 } from 'three/webgpu';
import { AIR } from '../data/scars.ts';
import { dice } from '../fx/cards.ts';
import { AIRBORNE } from './stage.ts';

const LINKS = 4;
const dir = new Vector3();
const here = new Vector3();
const there = new Vector3();

/** The point `u` of the way along the strand's own arc. */
function path(
  out: Vector3,
  x: number,
  y: number,
  z: number,
  tx: number,
  ty: number,
  tz: number,
  u: number,
  seed: number,
): Vector3 {
  const bend = Math.sin(Math.PI * u) * (0.7 + 0.9 * dice(seed, 81));
  const a = u * 4.2 + seed * 2.4;
  // it leaves the ground steeply, then is pulled across
  const go = u * u * (1.7 - 0.7 * u);
  const climb = u * (1.35 - 0.35 * u);
  return out.set(x + (tx - x) * go + bend * Math.cos(a), y + (ty - y) * climb, z + (tz - z) * go + bend * Math.sin(a));
}

/** A strand whose head is `t` 0..1 of the way from the ground at (x, y, z) to its target; its tail follows. */
export function wring(
  x: number,
  y: number,
  z: number,
  tx: number,
  ty: number,
  tz: number,
  t: number,
  power: number,
  wide: number,
  seed: number,
): void {
  if (t <= 0 || t >= 1.45) return;
  const { wisp, mist } = AIRBORNE;
  wisp.tint(AIR.soul[0] * power, AIR.soul[1] * power, AIR.soul[2] * power);
  for (let j = 0; j < LINKS; j++) {
    const u = t - j * 0.13;
    if (u <= 0.02 || u >= 1) continue;
    path(here, x, y, z, tx, ty, tz, Math.max(0, u - 0.1), seed);
    path(there, x, y, z, tx, ty, tz, Math.min(1, u + 0.1), seed);
    dir.subVectors(there, here);
    const long = dir.length();
    if (long < 0.01) continue;
    dir.divideScalar(long);
    here.add(there).multiplyScalar(0.5);
    const show = Math.min(1, u * 5) * Math.min(1, (1 - u) * 4) * (1 - j * 0.2);
    const w = wide * (1.15 - 0.5 * u) * (1 - j * 0.1);
    wisp.along(here.x, here.y, here.z, w, long * 1.5 + 0.25, dir, seed * 3.7 + j, show);
  }
  if (t < 0.02 || t > 1) return;
  mist.tint(...AIR.shade);
  path(here, x, y, z, tx, ty, tz, t * 0.6, seed);
  mist.face(here.x, here.y, here.z, wide * 1.6, wide * 1.5, seed * 1.9, t * 0.9);
}
