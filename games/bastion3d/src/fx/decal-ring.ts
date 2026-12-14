// Every ground decal kind (scorch, blood, footprints, craters) in one InstancedMesh with one material, so they cost one
// pipeline: each kind owns a fixed slot range (later ranges draw on top) and a colour node picked by instance index.
import { setInstance, uploadItem } from '@wc3dev/render';
import { attribute, float, fract, instanceIndex, varying, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { CRATER } from '../data/crater.ts';
import { FOOTPRINT } from '../data/footstep.ts';
import { IMPACT } from '../data/fx.ts';
import { SCORCH } from '../data/scorch.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';

/** Slots per kind, in draw order. */
const SLOTS = { scorch: SCORCH.max, blood: IMPACT.decal.max, footprint: FOOTPRINT.max, crater: CRATER.max } as const;
export type DecalKind = keyof typeof SLOTS;
const KINDS = Object.keys(SLOTS) as DecalKind[];
const BASE = {} as Record<DecalKind, number>;
let total = 0;
for (const k of KINDS) {
  BASE[k] = total;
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

/** Rebuilds the colour node from every registered kind (before the first draw compiles it). */
function buildColor(): void {
  let node: THREE.Node<'vec4'> = vec4(0);
  for (let j = KINDS.length - 1; j >= 0; j--) {
    const k = KINDS[j];
    const fn = colors[k];
    if (!fn) continue;
    const c = fn(age, fract(index.sub(BASE[k]).mul(0.618)));
    node = j === KINDS.length - 1 ? c : index.lessThan(BASE[k] + SLOTS[k]).select(c, node);
  }
  material.colorNode = node;
  material.needsUpdate = true;
}

function refresh(): void {
  let n = 0;
  for (const k of KINDS) if (used[k] > 0) n = BASE[k] + used[k];
  mesh.count = n;
  mesh.visible = n > 0;
}

/** The slot range of `kind` in the shared decal batch, drawn with `color`. */
export function createDecalRing(kind: DecalKind, color: DecalColor): DecalRing {
  colors[kind] = color;
  buildColor();
  const base = BASE[kind];
  const max = SLOTS[kind];
  return {
    stamp(slot, x, y, z, yaw, sx, sy, sz) {
      if (slot >= used[kind]) used[kind] = slot + 1;
      refresh();
      const i = base + slot;
      setInstance(mesh, i, x, y, z, yaw, sx, sy, sz);
      uploadItem(mesh.instanceMatrix, i);
      (born.array as Float32Array)[i] = GU.uTime.value;
      uploadItem(born, i);
    },
    reset() {
      used[kind] = 0;
      refresh();
      (born.array as Float32Array).fill(-999, base, base + max);
      born.needsUpdate = true;
      for (let i = base; i < base + max; i++) mesh.setMatrixAt(i, zero);
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
