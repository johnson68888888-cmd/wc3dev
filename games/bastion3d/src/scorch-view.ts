// Scorch decals: one instanced ring buffer of dark blots stamped under a tree that catches fire; they grow in over the
// burn, stay long after the tree is felled and wear off faster in rain.
import { attribute, smoothstep, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SCORCH } from './data/scorch.ts';
import { createDecalRing } from './decal-ring.ts';
import { cellX, cellZ } from './grid.ts';
import { groundY } from './heights.ts';
import { ringSlot } from './present-logic.ts';
import { GU } from './uniforms.ts';

const { max: MAX, life: LIFE } = SCORCH;

function material(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float')).mul(GU.uWet.mul(SCORCH.rain - 1).add(1));
  const grow = smoothstep(0, SCORCH.grow, age).mul(0.7).add(0.3);
  const fade = smoothstep(LIFE - SCORCH.fadeOut, LIFE, age).oneMinus();
  const p = uv().sub(0.5).mul(2).div(grow);
  const blot = smoothstep(1, 0.35, p.dot(p));
  m.colorNode = vec4(SCORCH.dark, SCORCH.dark, SCORCH.dark, blot.mul(fade).mul(SCORCH.alpha));
  return m;
}

const { stamp, reset } = createDecalRing({ max: MAX, material: material() });

let next = 0;

/** Tree cell c caught fire: a scorch mark at its centre. */
export function scorchStamp(c: number): void {
  const i = ringSlot(next++, MAX);
  const x = cellX(c);
  const z = cellZ(c);
  stamp(i, x, groundY(x, z) + SCORCH.y, z, 0, SCORCH.r * 2, 1, SCORCH.r * 2);
}

/** New map or loaded save: all marks gone. */
export function scorchReset(): void {
  next = 0;
  reset();
}
