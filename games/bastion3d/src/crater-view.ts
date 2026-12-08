// Crater decals: instanced ring buffer of rim ring + cracked disc left by a boss impact; fades over CRATER.life.
import { uploadItem, voronoiEdge } from '@wc3dev/render';
import { attribute, float, length, smoothstep, uv, vec2, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { CRATER, craterSlot } from './data/crater.ts';
import { createDecalRing } from './decal-ring.ts';
import { groundY } from './heights.ts';
import { GU } from './uniforms.ts';

const { max: MAX, life: LIFE } = CRATER;
const seed = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);

function material(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -4;
  const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float'));
  const fade = smoothstep(0, CRATER.fadeIn, age).mul(smoothstep(LIFE - CRATER.fadeOut, LIFE, age).oneMinus());
  const r = length(uv().sub(0.5).mul(2));
  const inside = smoothstep(1, 0.92, r);
  const rim = smoothstep(1 - CRATER.rim, 1 - CRATER.rim * 0.4, r).mul(inside);
  const p = uv()
    .mul(CRATER.crackScale)
    .add(vec2(attribute<'float'>('aSeed', 'float').mul(17), 0));
  const cracks = smoothstep(0.07, 0.0, voronoiEdge(p)).mul(smoothstep(0.9, 0.2, r));
  const disc = float(CRATER.inner).mul(inside).max(rim);
  const a = disc.max(cracks).mul(fade).mul(CRATER.alpha);
  const c = float(CRATER.dark).mul(rim.max(0.4)).mul(cracks.oneMinus().mul(0.8).add(0.2));
  m.colorNode = vec4(c, c, c, a);
  return m;
}

const { stamp, reset } = createDecalRing({ max: MAX, material: material(), extraAttrs: { aSeed: seed } });

let stamped = 0;

/** A crater of `radius` m at (x, z); the oldest one is replaced when the pool is full. */
export function stampCrater(x: number, z: number, radius: number): void {
  const i = craterSlot(stamped, MAX);
  const d = radius * 2;
  stamp(i, x, groundY(x, z) + CRATER.y, z, (i * 2.399) % (Math.PI * 2), d, 1, d);
  stamped++;
  (seed.array as Float32Array)[i] = (i * 0.618) % 1;
  uploadItem(seed, i);
}

/** Clears every crater (new game, load, replay seek end). */
export function craterReset(): void {
  stamped = 0;
  reset();
}
