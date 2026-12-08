// Blood pools on the ground: instanced decal ring; fade in fast, out over a minute and a half.
import { TAU } from '@wc3dev/core';
import { attribute, smoothstep, texture, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TX } from './bake.ts';
import { IMPACT } from './data/fx.ts';
import { createDecalRing } from './decal-ring.ts';
import { groundY } from './heights.ts';
import { R } from './particles.ts';
import { GU } from './uniforms.ts';

const { decal: DECAL } = IMPACT;

function material(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float'));
  const fade = smoothstep(0, DECAL.fadeIn, age).mul(smoothstep(...DECAL.fadeOut, age).oneMinus());
  const t = texture(TX.blood.alb, uv());
  m.colorNode = vec4(t.rgb.mul(t.rgb).mul(DECAL.dark), smoothstep(0.3, 0.6, t.a).mul(fade).mul(DECAL.alpha));
  return m;
}

const { stamp, reset } = createDecalRing({ max: DECAL.max, material: material() });
let stamped = 0;

/** A blood pool of size `s` m at (x, z); the oldest one is replaced when the pool is full. */
export function fxDecal(x: number, z: number, s: number): void {
  const [a0, a1] = DECAL.aspect;
  stamp(stamped++ % DECAL.max, x, groundY(x, z) + DECAL.y, z, R() * TAU, s, 1, s * (a0 + R() * (a1 - a0)));
}

/** Clears every pool (new game, load, replay seek end). */
export function bloodReset(): void {
  stamped = 0;
  reset();
}
