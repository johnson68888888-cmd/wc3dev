// Rubble heaps of destroyed buildings: lumpy rocks in a ring-buffered InstancedMesh that sink and shrink away. View
// only.
import { TAU } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { RUBBLE } from './data/fx.ts';
import { RUBBLE_SEC } from './data/rules.ts';
import { onFxStep } from './fx.ts';
import { G } from './game-state.ts';
import { groundY } from './heights.ts';
import { M } from './materials.ts';
import { R } from './particles.ts';
import { scene } from './render.ts';

const { max: MAX, life: LIFE, sink: SINK, fade: FADE } = RUBBLE;
const mesh = new THREE.InstancedMesh(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 10, 8), M.rock, MAX);
mesh.frustumCulled = false;
mesh.castShadow = true;
mesh.receiveShadow = true;
// hidden until the first heap (warmUp still compiles it)
showInstances(mesh, 0);
scene.add(mesh);

const px = new Float32Array(MAX);
const pz = new Float32Array(MAX);
const py = new Float32Array(MAX);
const size = new Float32Array(MAX);
const yaw = new Float32Array(MAX);
const age = new Float32Array(MAX).fill(LIFE);
const lifeOf = new Float32Array(MAX).fill(LIFE);
let next = 0;
let used = 0;
let active = false;

function place(i: number, t: number): void {
  const k = Math.min(1, (1 - t) / FADE);
  const s = size[i] * k;
  setInstance(mesh, i, px[i], py[i] - SINK * size[i] * t, pz[i], yaw[i], s, s * 0.7, s);
}

/** A heap about `heapSize` m wide at (x, z), resting on the ground (skipped when rubble rule is 'off'). */
export function fxRubble(x: number, z: number, heapSize: number): void {
  const dur = RUBBLE_SEC[G.rules.rubble];
  if (dur <= 0) return;
  const n = Math.max(RUBBLE.min, Math.round(RUBBLE.perM * heapSize));
  for (let j = 0; j < n; j++) {
    const i = next;
    next = (next + 1) % MAX;
    used = Math.max(used, next || MAX);
    const a = R() * TAU;
    const d = Math.sqrt(R()) * heapSize * RUBBLE.spread;
    px[i] = x + Math.cos(a) * d;
    pz[i] = z + Math.sin(a) * d;
    size[i] = heapSize * (RUBBLE.s0 + R() * (RUBBLE.s1 - RUBBLE.s0));
    py[i] = groundY(px[i], pz[i]) + size[i] * 0.2;
    yaw[i] = R() * TAU;
    age[i] = 0;
    lifeOf[i] = dur;
    place(i, 0);
  }
  active = true;
  showInstances(mesh, used);
}

/** Drops every heap (new map / loaded game). */
export function rubbleViewReset(): void {
  for (let i = 0; i < used; i++) setInstance(mesh, i, 0, 0, 0, 0, 0);
  age.fill(LIFE);
  lifeOf.fill(LIFE);
  next = 0;
  used = 0;
  active = false;
  showInstances(mesh, 0);
}

onFxStep((dt) => {
  if (!active) return;
  let live = 0;
  for (let i = 0; i < used; i++) {
    const dur = lifeOf[i];
    if (age[i] >= dur) continue;
    if (!Number.isFinite(dur)) {
      live++;
      continue;
    }
    age[i] += dt;
    if (age[i] >= dur) setInstance(mesh, i, 0, 0, 0, 0, 0);
    else {
      place(i, age[i] / dur);
      live++;
    }
  }
  active = live > 0;
  showInstances(mesh, active ? used : 0);
});
