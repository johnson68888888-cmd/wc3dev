// Every ground decal kind (scorch, blood, footprints, craters) in one InstancedMesh with one material, so they cost one
// pipeline: each kind owns a packed slot range (later ranges draw on top) and a colour node picked by instance index.

import { setInstance, uploadItem } from '@wc3dev/render';
import { attribute, Fn, float, fract, If, instanceIndex, uniform, varying, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { CRATER } from '../data/crater.ts';
import { FOOTPRINT } from '../data/footstep.ts';
import { IMPACT } from '../data/fx.ts';
import { SCORCH } from '../data/scorch.ts';
import { SPITTER } from '../data/zombies.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';

/** Slots per kind, in draw order. */
const SLOTS = {
  scorch: SCORCH.max,
  blood: IMPACT.decal.max,
  acid: SPITTER.stains,
  footprint: FOOTPRINT.max,
  crater: CRATER.max,
} as const;
export type DecalKind = keyof typeof SLOTS;
const KINDS = Object.keys(SLOTS) as DecalKind[];
const BASE = {} as Record<DecalKind, number>;
let total = 0;
for (const k of KINDS) {
  BASE[k] = 0;
  total += SLOTS[k];
}

/** Colour of one decal from its age (s) and a per-slot seed in 0..1; plane uv spans the decal. */
export type DecalColor = (age: THREE.Node<'float'>, seed: THREE.Node<'float'>) => THREE.Node<'vec4'>;

export interface DecalRing {
  /** Writes slot `slot` of this kind (matrix + birth time = now), shows the mesh and grows the drawn count to
   *  cover it. */
  stamp(slot: number, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number): void;
  /** Forgets every decal of this kind. */
  reset(): void;
}

const born = new THREE.InstancedBufferAttribute(new Float32Array(total).fill(-999), 1);
const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
geo.setAttribute('aBorn', born);
const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
material.polygonOffset = true;
material.polygonOffsetFactor = -4;
const mesh = new THREE.InstancedMesh(geo, material, total);
mesh.frustumCulled = false;
mesh.castShadow = false;
mesh.receiveShadow = false;
mesh.renderOrder = 1;
// hidden until the first stamp (warmUp still compiles it), then drawn only up to the highest slot used
mesh.visible = false;
mesh.count = 0;
scene.add(mesh);
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < total; i++) mesh.setMatrixAt(i, zero);

/** The shared batch (tests). */
export const DECALS = { mesh, born, base: BASE };

const colors: Partial<Record<DecalKind, DecalColor>> = {};
const used = {} as Record<DecalKind, number>;
for (const k of KINDS) used[k] = 0;
const index = varying(float(instanceIndex));
const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float'));

const starts = { scorch: uniform(0), blood: uniform(0), acid: uniform(0), footprint: uniform(0), crater: uniform(0) };

/** Keep implicit texture derivatives outside divergent control flow. Only craters need the Voronoi loop. */
function buildColor(): void {
  material.colorNode = Fn(() => {
    const out = vec4(0).toVar();
    for (const k of KINDS) {
      const fn = colors[k];
      if (!fn) continue;
      const seed = fract(index.sub(starts[k]).mul(0.618));
      const here = index.greaterThanEqual(starts[k]);
      if (k === 'crater') {
        If(here, () => {
          out.assign(fn(age, seed));
        });
      } else out.assign(here.select(fn(age, seed), out));
    }
    return out;
  })();
  material.needsUpdate = true;
}

/** Only move the suffix when a range grows or resets. Keep local slot numbers (shader seeds) and blend order. */
function resize(kind: DecalKind, size: number): void {
  const base = BASE[kind];
  const end = base + used[kind];
  const next = base + size;
  const n = mesh.count + next - end;
  const matrices = mesh.instanceMatrix;
  if (end < mesh.count) {
    matrices.array.copyWithin(next * 16, end * 16, mesh.count * 16);
    born.array.copyWithin(next, end, mesh.count);
    matrices.addUpdateRange(next * 16, (n - next) * 16);
    born.addUpdateRange(next, n - next);
    matrices.needsUpdate = born.needsUpdate = true;
  }
  const from = next > end ? end : n;
  const to = next > end ? next : mesh.count;
  born.array.fill(-999, from, to);
  for (let i = from; i < to; i++) mesh.setMatrixAt(i, zero);
  if (next > end + 1) {
    matrices.addUpdateRange(end * 16, (next - end) * 16);
    born.addUpdateRange(end, next - end);
  }
  mesh.count = n;
  mesh.visible = n > 0;
  used[kind] = size;
  let offset = 0;
  for (const k of KINDS) {
    BASE[k] = starts[k].value = offset;
    offset += used[k];
  }
}

/** The slot range of `kind` in the shared decal batch, drawn with `color`. */
export function createDecalRing(kind: DecalKind, color: DecalColor): DecalRing {
  colors[kind] = color;
  buildColor();
  return {
    stamp(slot, x, y, z, yaw, sx, sy, sz) {
      if (slot >= used[kind]) resize(kind, slot + 1);
      const i = BASE[kind] + slot;
      setInstance(mesh, i, x, y, z, yaw, sx, sy, sz);
      uploadItem(mesh.instanceMatrix, i);
      (born.array as Float32Array)[i] = GU.uTime.value;
      uploadItem(born, i);
    },
    reset() {
      if (used[kind]) resize(kind, 0);
    },
  };
}
