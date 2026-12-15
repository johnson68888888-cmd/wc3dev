// Rubble ring of destroyed buildings: sinking rocks, or bodies drawn in the existing walker crowd.
import { TAU } from '@wc3dev/core';
import type { Crowd } from '@wc3dev/figure';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { RUBBLE } from '../data/fx.ts';
import { HORDE_ART } from '../data/horde-art.ts';
import { RUBBLE_SEC } from '../data/rules.ts';
import { CORPSE_SINK } from '../data/view.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { onFxStep } from '../fx/fx.ts';
import { DISC, R, randDisc, randIn } from '../fx/particles.ts';
import { inView } from '../render/in-view.ts';
import { M } from '../render/materials.ts';
import { scene } from '../render/render.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';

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
const bodies = new Uint8Array(MAX);
let bodyCount = 0;
let next = 0;
let used = 0;
let rockCount = 0;

/** End a live slot on expiry or before reusing it. Never submit a rock draw for a corpse-only heap. */
function retire(i: number): void {
  if (bodies[i]) bodyCount--;
  else {
    rockCount--;
    setInstance(mesh, i, 0, 0, 0, 0, 0);
  }
}

function place(i: number, t: number): void {
  const k = Math.min(1, (1 - t) / FADE);
  const s = size[i] * k;
  setInstance(mesh, i, px[i], py[i] - SINK * size[i] * t, pz[i], yaw[i], s, s * 0.7, s);
}

/** With rubble off, bodies last as long as ordinary dead walkers without blocking any cells. */
export function fxRubble(x: number, z: number, heapSize: number, flesh = false): void {
  const dur = RUBBLE_SEC[G.rules.rubble] || (flesh ? ZOMBIE.corpseT : 0);
  if (dur <= 0) return;
  const n = Math.max(RUBBLE.min, Math.round(RUBBLE.perM * heapSize));
  for (let j = 0; j < n; j++) {
    const i = next;
    if (age[i] < lifeOf[i]) retire(i);
    next = (next + 1) % MAX;
    used = Math.max(used, next || MAX);
    randDisc(x, z, heapSize * RUBBLE.spread);
    px[i] = DISC.x;
    pz[i] = DISC.z;
    size[i] = flesh ? randIn(HORDE_ART.corpse.scale) : heapSize * (RUBBLE.s0 + R() * (RUBBLE.s1 - RUBBLE.s0));
    py[i] = groundY(px[i], pz[i]) + size[i] * 0.2;
    yaw[i] = R() * TAU;
    age[i] = 0;
    lifeOf[i] = dur;
    bodies[i] = Number(flesh);
    if (flesh) {
      // A later rock can extend the draw range across this slot. Unused three matrices start at identity.
      setInstance(mesh, i, 0, 0, 0, 0, 0);
      bodyCount++;
    } else {
      rockCount++;
      place(i, 0);
    }
  }
  showInstances(mesh, rockCount ? used : 0);
}

/** Drops every heap (new map / loaded game). */
export function rubbleViewReset(): void {
  for (let i = 0; i < used; i++) setInstance(mesh, i, 0, 0, 0, 0, 0);
  bodies.fill(0);
  bodyCount = 0;
  age.fill(LIFE);
  lifeOf.fill(LIFE);
  next = 0;
  used = 0;
  rockCount = 0;
  showInstances(mesh, 0);
}

onFxStep((dt) => {
  if (!rockCount && !bodyCount) return;
  for (let i = 0; i < used; i++) {
    const dur = lifeOf[i];
    if (age[i] >= dur || !Number.isFinite(dur)) continue;
    age[i] += dt;
    if (age[i] >= dur) retire(i);
    else if (!bodies[i]) place(i, age[i] / dur);
  }
  showInstances(mesh, rockCount ? used : 0);
});

/** Append after live zombies, so a full crowd drops only scenery. Hold the fallen pose until the heap sinks. */
export function drawRemains(c: Crowd): void {
  if (!bodyCount) return;
  const d = HORDE_ART.corpse;
  const m = c.next;
  for (let i = 0; i < used; i++) {
    if (!bodies[i] || age[i] >= lifeOf[i] || !inView(px[i], pz[i], size[i])) continue;
    const t = age[i] / lifeOf[i];
    m.x = px[i];
    m.y = py[i] - t * d.sink;
    m.z = pz[i];
    m.yaw = yaw[i];
    m.s = size[i] * Math.min(1, (1 - t) / FADE);
    m.mode = ANIM.die;
    m.mt = CORPSE_SINK.after;
    m.vr = yaw[i] / TAU;
    m.r = d.tint[0];
    m.g = d.tint[1];
    m.b = d.tint[2];
    m.ph = m.b0 = m.b1 = m.b2 = m.b3 = 0;
    c.add();
  }
}
