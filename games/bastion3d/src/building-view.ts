// Building view: one model per live building, following sim state (construction, turret, smoke, fire, repairs).
import { lerpAngle } from '@wc3dev/core';
import { ModelInstances, type ModelSlot, release, SHADOW_LAYER } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { hpPush } from './bars.ts';
import { MODEL_KEYS, modelParts } from './building-models.ts';
import { BLD, type Building } from './buildings.ts';
import { inView } from './camera.ts';
import { DAMAGE_FX } from './data/view.ts';
import { addFlame, type Flame, removeFlame } from './flames.ts';
import { G } from './game-state.ts';
import { LAYOUT } from './grid.ts';
import { emit, FX, fxDust, fxSparks, R } from './particles.ts';
import { scene } from './render.ts';
import { sel } from './selection.ts';
import { siteUpdate, terrTex } from './site.ts';
import { wallsRebuild } from './wall-models.ts';

/** View state per building object: anchor group (position, flames), model instance slots, ballista turret anchor,
 *  fire, smoke timer, current model key. */
interface BuildingView {
  key: string;
  group: THREE.Group;
  slot: ModelSlot;
  top: THREE.Group | null;
  topSlot: ModelSlot | null;
  fire: Flame | null;
  smokeT: number;
}
const views = new Map<Building, BuildingView>();
/** Every building model instanced per (model, material), its shadow cast by one merged proxy per model (on the
 *  moon's SHADOW_LAYER): a built-up base costs a few draw calls per model kind. */
const models = new ModelInstances(new Map(MODEL_KEYS.map((k) => [k, modelParts(k)])), { shadowLayer: SHADOW_LAYER });
scene.add(models.group);
const _m = new THREE.Matrix4();
const seen = { ver: -1, terrVer: -1, wallVer: -1 };

function modelKey(b: Building): string {
  return b.st.model ?? b.def.key;
}
function addFlames(v: BuildingView, key: string): void {
  if (key === 'cc') {
    addFlame(v.group, 1.2, 0.8, 2.6, 0.7);
    addFlame(v.group, -1.2, 0.8, 2.6, 0.7);
  }
  if (key === 'tower') addFlame(v.group, 0.75, 5.7, 0.75, 0.45, false);
}
function create(b: Building): BuildingView {
  const key = modelKey(b);
  const v: BuildingView = {
    key,
    group: new THREE.Group(),
    slot: models.add(key),
    top: null,
    topSlot: null,
    fire: null,
    smokeT: 0,
  };
  scene.add(v.group);
  if (b.def.key === 'ballista') {
    v.top = new THREE.Group();
    v.top.position.y = 1.1;
    v.group.add(v.top);
    v.topSlot = models.add('ballistaTop');
  }
  addFlames(v, b.def.key);
  views.set(b, v);
  return v;
}
/** Upgrades swap the model and keep the turret; flames are rebuilt. */
function swapModel(b: Building, v: BuildingView): void {
  models.remove(v.slot);
  v.key = modelKey(b);
  v.slot = models.add(v.key);
  for (const c of [...v.group.children]) {
    if (c === v.top) continue;
    c.removeFromParent();
    release(c); // flames' per-mesh GPU state
  }
  v.fire = null;
  if (b.def.key === 'tower') addFlames(v, 'tower');
}
/** Instance matrices follow the anchor and the turret. */
function place(v: BuildingView): void {
  v.group.updateMatrix();
  models.set(v.slot, v.group.matrix);
  if (!v.top || v.topSlot === null) return;
  v.top.updateMatrix();
  models.set(v.topSlot, _m.multiplyMatrices(v.group.matrix, v.top.matrix));
}
function prune(): void {
  for (const [b, v] of views) {
    if (b.alive && BLD[b.id] === b) continue;
    scene.remove(v.group);
    release(v.group); // flames' per-mesh GPU state
    models.remove(v.slot);
    if (v.topSlot !== null) models.remove(v.topSlot);
    views.delete(b);
  }
}

/** Per display frame: models follow building state. `dt` 0 when paused. */
export function bView(dt: number): void {
  if (seen.ver !== LAYOUT.ver) {
    seen.ver = LAYOUT.ver;
    prune();
    siteUpdate(BLD);
  }
  if (seen.terrVer !== LAYOUT.terrVer) {
    seen.terrVer = LAYOUT.terrVer;
    terrTex.needsUpdate = true;
  }
  if (seen.wallVer !== LAYOUT.wallVer) {
    seen.wallVer = LAYOUT.wallVer;
    wallsRebuild();
  }
  for (const b of BLD) {
    if (!b.alive) continue;
    if (b.def.wall) {
      wallSparks(b, dt);
      continue;
    }
    const v = views.get(b) ?? create(b);
    if (v.key !== modelKey(b)) swapModel(b, v);
    viewOne(b, v, dt);
    place(v);
  }
  models.update();
}
function viewOne(b: Building, v: BuildingView, dt: number): void {
  const def = b.def;
  v.group.position.set(b.x, b.done ? 0 : -def.h * (1 - b.prog) * 0.85, b.z);
  if (!b.done) {
    if (R() < dt * 6) fxDust(b.x + (R() - 0.5) * def.w, b.z + (R() - 0.5) * def.w, 1, 0.6, 0.6);
    return;
  }
  if (v.top) {
    v.top.rotation.y = lerpAngle(v.top.rotation.y, b.aimYaw, Math.min(1, dt * 6));
    v.top.position.y = 1.1 - 0.05 * Math.max(0, 1 - (G.time - b.shotT) * 3);
  }
  const f = b.hp / b.mhp;
  if (v.fire && f > DAMAGE_FX.douse) {
    removeFlame(v.fire);
    v.fire = null;
  }
  if (b.rep > 0 && R() < dt * 5 && inView(b.x, 1, b.z, def.w)) {
    fxSparks(b.x + (R() - 0.5) * def.w * 0.8, def.h * (0.3 + R() * 0.5), b.z + (R() - 0.5) * def.w * 0.8, 3, 2.5);
  }
  if (f >= DAMAGE_FX.smoke) return;
  smoke(b, v, f, dt);
  if (f < DAMAGE_FX.ignite && !v.fire) {
    const w = def.w;
    v.fire = addFlame(v.group, (R() - 0.5) * w * 0.4, def.h * 0.45, (R() - 0.5) * w * 0.4, 0.9 + w * 0.15);
  }
}
function smoke(b: Building, v: BuildingView, f: number, dt: number): void {
  v.smokeT -= dt;
  if (v.smokeT > 0) return;
  v.smokeT = 0.12 + f * 0.4;
  const w = b.def.w;
  const x = b.x + (R() - 0.5) * w * 0.6;
  const z = b.z + (R() - 0.5) * w * 0.6;
  emit(FX.smoke, x, b.def.h * 0.6, z, (R() - 0.5) * 0.3, 1.2 + R(), (R() - 0.5) * 0.3, 3 + R() * 2, 1.2 + R());
}
/** Walls have no per-building model; repairs still spark. */
function wallSparks(b: Building, dt: number): void {
  if (b.rep <= 0 || R() >= dt * 1.5 || !inView(b.x, 1, b.z, 1)) return;
  fxSparks(b.x + (R() - 0.5) * 0.8, 1.4, b.z + (R() - 0.5) * 0.8, 3, 2.5);
}
export function bRenderBars(): void {
  for (const b of BLD) {
    if (!b.alive) continue;
    if ((b.hp < b.mhp && (G.time - b.hitT < 5 || !b.done || b.rep > 0)) || sel.b === b)
      hpPush(b.x, b.def.h + 0.6, b.z, Math.min(3, 0.8 + b.def.w * 0.45), b.hp / b.mhp);
  }
}
/** View of a building (tests): model group, turret and fire, or undefined. */
export function bldView(b: Building): BuildingView | undefined {
  return views.get(b);
}
