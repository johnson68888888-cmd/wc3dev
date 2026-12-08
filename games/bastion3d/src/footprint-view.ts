// Footprint decals: one instanced ring buffer of dark ovals that fade in at a step and out over FOOTPRINT.life s.
import { attribute, smoothstep, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FOOTPRINT } from './data/footstep.ts';
import { createDecalRing } from './decal-ring.ts';
import { groundY } from './heights.ts';
import { GU } from './uniforms.ts';

const { max: MAX, life: LIFE } = FOOTPRINT;

function material(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -3;
  const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float'));
  const fade = smoothstep(0, FOOTPRINT.fadeIn, age).mul(smoothstep(LIFE - FOOTPRINT.fadeOut, LIFE, age).oneMinus());
  const p = uv().sub(0.5).mul(2);
  const oval = smoothstep(1, 0.6, p.dot(p));
  m.colorNode = vec4(FOOTPRINT.dark, FOOTPRINT.dark, FOOTPRINT.dark, oval.mul(fade).mul(FOOTPRINT.alpha));
  return m;
}

const { stamp, reset } = createDecalRing({ max: MAX, material: material() });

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
