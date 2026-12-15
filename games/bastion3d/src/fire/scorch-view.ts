// Scorch decals: one instanced ring buffer of dark blots stamped under a tree that catches fire; they grow in over the
// burn, stay long after the tree is felled and wear off faster in rain.
import { smoothstep, uv, vec4 } from 'three/tsl';
import { SCORCH } from '../data/scorch.ts';
import { createDecalRing, type DecalColor } from '../fx/decal-ring.ts';
import { ringSlot } from '../fx/present-logic.ts';
import { GU } from '../render/uniforms.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';

const { max: MAX, life: LIFE } = SCORCH;

const color: DecalColor = (t) => {
  const age = t.mul(GU.uWet.mul(SCORCH.rain - 1).add(1));
  const grow = smoothstep(0, SCORCH.grow, age).mul(0.7).add(0.3);
  const fade = smoothstep(LIFE - SCORCH.fadeOut, LIFE, age).oneMinus();
  const p = uv().sub(0.5).mul(2).div(grow);
  const blot = smoothstep(1, 0.35, p.dot(p));
  return vec4(SCORCH.dark, SCORCH.dark, SCORCH.dark, blot.mul(fade).mul(SCORCH.alpha));
};

const { stamp, reset } = createDecalRing('scorch', color);

let next = 0;

/** Tree cell c caught fire: a scorch mark at its centre. */
export function scorchStamp(c: number): void {
  scorchAt(cellX(c), cellZ(c), SCORCH.r * 2);
}

/** A tree or a collapsed flesh building leaves a blot the width of its footprint. */
export function scorchAt(x: number, z: number, width: number): void {
  const i = ringSlot(next++, MAX);
  stamp(i, x, groundY(x, z) + SCORCH.y, z, 0, width, 1, width);
}

/** New map or loaded save: all marks gone. */
export function scorchReset(): void {
  next = 0;
  reset();
}
