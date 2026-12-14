// Footprint decals: one instanced ring buffer of dark ovals that fade in at a step and out over FOOTPRINT.life s.
import { smoothstep, uv, vec4 } from 'three/tsl';
import { FOOTPRINT } from '../data/footstep.ts';
import { createDecalRing, type DecalColor } from '../fx/decal-ring.ts';
import { groundY } from '../world/heights.ts';

const { max: MAX, life: LIFE } = FOOTPRINT;

const color: DecalColor = (age) => {
  const fade = smoothstep(0, FOOTPRINT.fadeIn, age).mul(smoothstep(LIFE - FOOTPRINT.fadeOut, LIFE, age).oneMinus());
  const p = uv().sub(0.5).mul(2);
  const oval = smoothstep(1, 0.6, p.dot(p));
  return vec4(FOOTPRINT.dark, FOOTPRINT.dark, FOOTPRINT.dark, oval.mul(fade).mul(FOOTPRINT.alpha));
};

const { stamp, reset } = createDecalRing('footprint', color);

let next = 0;
let right = false;

/** Drops every print (new map / loaded game). */
export function footprintReset(): void {
  next = 0;
  right = false;
  reset();
}

/** A footprint at (x, z) for a walker heading `yaw`; feet alternate sides. */
export function stampPrint(x: number, z: number, yaw: number, hero: boolean): void {
  const i = next++ % MAX;
  right = !right;
  const k = hero ? FOOTPRINT.heavy : 1;
  const off = (right ? 1 : -1) * FOOTPRINT.side * k;
  const px = x + Math.cos(yaw) * off;
  const pz = z - Math.sin(yaw) * off;
  stamp(i, px, groundY(px, pz) + FOOTPRINT.y, pz, yaw, FOOTPRINT.w * k, 1, FOOTPRINT.len * k);
}
