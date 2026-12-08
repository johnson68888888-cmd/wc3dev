// Building view: one model per live building, following sim state (construction, turret, smoke, fire, repairs).
import { angDiff, lerpAngle } from '@wc3dev/core';
import { jet, ModelInstances, type ModelSlot, release, SHADOW_LAYER } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { hpPush } from './bars.ts';
import { FLAME_MOUNTS, MODEL_KEYS, modelParts } from './building-models.ts';
import { BLD, type Building } from './buildings.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { SMOKE } from './data/fx.ts';
import { BUILDING_FX, DAMAGE_FX } from './data/view.ts';
import { addFlame, type Flame, removeFlame } from './flames.ts';
import { G } from './game-state.ts';
import { LAYOUT } from './grid.ts';
import { groundY } from './heights.ts';
import { inView } from './in-view.ts';
import { FX, fxDust, fxSparks, R } from './particles.ts';
import { PREFS } from './prefs.ts';
import { scene } from './render.ts';
import { sel } from './selection.ts';
import { siteUpdate, terrUpdate } from './site.ts';
import { type SiteView, siteFrame, siteGive, siteSet, siteTake } from './site-view.ts';
import { wallsView } from './wall-models.ts';

/** View state per building object: anchor group (position, flames), model instance slots, ballista turret anchor,
 *  fire, smoke timer, current model key, ground height, whether the instances show the current state. */
interface BuildingView {
  key: string;
  group: THREE.Group;
  slot: ModelSlot;
  top: THREE.Group | null;
  topSlot: ModelSlot | null;
  fire: Flame | null;
  smokeT: number;
  /** construction view while the building is a site (the instance hides meanwhile) */
  site: SiteView | null;
  y: number;
  placed: boolean;
}
const views = new Map<Building, BuildingView>();
/** Every building model instanced per (model, material), its shadow cast by one merged proxy per model (on the
 *  moon's SHADOW_LAYER): a built-up base costs a few draw calls per model kind. */
const models = new ModelInstances(new Map(MODEL_KEYS.map((k) => [k, modelParts(k)])), { shadowLayer: SHADOW_LAYER });
scene.add(models.group);
const _m = new THREE.Matrix4();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const seen = { ver: -1, terrVer: -1, mapVer: -1 };
const { turret: TURRET, repairSparks: SPARKS } = BUILDING_FX;

function modelKey(b: Building): string {
  return b.st.model ?? b.def.key;
}
function addFlames(v: BuildingView, key: string): void {
  for (const f of FLAME_MOUNTS[key] ?? []) addFlame(v.group, f.x, f.y, f.z, f.s, f.lit);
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
    site: b.done ? null : siteTake(b.def.key),
    y: groundY(b.x, b.z),
    placed: false,
  };
  v.group.position.set(b.x, v.y, b.z);
  scene.add(v.group);
  if (b.def.key === 'ballista') {
    v.top = new THREE.Group();
    v.top.position.y = TURRET.y;
    v.group.add(v.top);
    v.topSlot = models.add('ballistaTop');
  }
  if (b.done) addFlames(v, b.def.key);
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
  v.placed = false;
  addFlames(v, b.def.key);
}
/** Instance matrices follow the anchor and the turret. */
function place(v: BuildingView): void {
  v.placed = true;
  v.group.updateMatrix();
  models.set(v.slot, v.site ? HIDDEN : v.group.matrix);
  if (!v.top || v.topSlot === null) return;
  v.top.updateMatrix();
  models.set(v.topSlot, v.site ? HIDDEN : _m.multiplyMatrices(v.group.matrix, v.top.matrix));
}
function prune(): void {
  for (const [b, v] of views) {
    if (b.alive && BLD[b.id] === b) continue;
    scene.remove(v.group);
    release(v.group); // flames' per-mesh GPU state
    models.remove(v.slot);
    if (v.topSlot !== null) models.remove(v.topSlot);
    if (v.site) siteGive(v.site);
    views.delete(b);
  }
}
/** A new map: ground heights moved under every building. */
function reground(): void {
  for (const [b, v] of views) {
    v.y = groundY(b.x, b.z);
    v.group.position.set(b.x, v.y, b.z);
    v.placed = false;
  }
}
/** Nothing to animate: built, unhurt enough to smoke, no fire or repairs, turret settled and recoiled. */
function idle(b: Building, v: BuildingView): boolean {
  if (v.site || v.fire || b.rep > 0 || b.hp < b.mhp * DAMAGE_FX.smoke) return false;
  if (!v.top) return true;
  if (G.time - b.shotT < 1 / TURRET.recoilBack) return false;
  return v.top.position.y === TURRET.y && Math.abs(angDiff(v.top.rotation.y, b.aimYaw)) < TURRET.still;
}

/** Per display frame: models follow building state. `dt` 0 when paused. */
export function bView(dt: number): void {
  if (seen.ver !== LAYOUT.ver) {
    seen.ver = LAYOUT.ver;
    prune();
    siteUpdate(BLD);
  }
  if (seen.mapVer !== LAYOUT.mapVer) {
    seen.mapVer = LAYOUT.mapVer;
    reground();
  }
  if (seen.terrVer !== LAYOUT.terrVer) {
    seen.terrVer = LAYOUT.terrVer;
    terrUpdate();
  }
  wallsView();
  for (const b of BLD) {
    if (!b.alive) continue;
    if (b.def.wall) {
      wallSparks(b, dt);
      continue;
    }
    const v = views.get(b) ?? create(b);
    if (v.key !== modelKey(b)) swapModel(b, v);
    if (v.placed && idle(b, v)) continue;
    viewOne(b, v, dt);
    place(v);
  }
  models.update();
  siteFrame();
}
function viewOne(b: Building, v: BuildingView, dt: number): void {
  const def = b.def;
  const g = v.y;
  if (v.site && b.done) {
    siteGive(v.site);
    v.site = null;
    addFlames(v, b.def.key); // braziers light up once built
  }
  if (v.site) {
    siteSet(v.site, b.x, g, b.z, b.prog);
    const d = BUILDING_FX.siteDust;
    if (R() < dt * d.rate) fxDust(b.x + (R() - 0.5) * def.w, b.z + (R() - 0.5) * def.w, 1, d.spd, d.size);
    return;
  }
  if (v.top) {
    v.top.rotation.y = lerpAngle(v.top.rotation.y, b.aimYaw, Math.min(1, dt * TURRET.aim));
    v.top.position.y = TURRET.y - TURRET.recoil * Math.max(0, 1 - (G.time - b.shotT) * TURRET.recoilBack);
  }
  const f = b.hp / b.mhp;
  if (v.fire && f > DAMAGE_FX.douse) {
    removeFlame(v.fire);
    v.fire = null;
  }
  if (b.rep > 0 && R() < dt * SPARKS.rate && inView(b.x, b.z, def.w)) {
    const a = def.w * SPARKS.area;
    const y = g + def.h * (SPARKS.yMin + R() * SPARKS.yRange);
    fxSparks(b.x + (R() - 0.5) * a, y, b.z + (R() - 0.5) * a, SPARKS.n, SPARKS.spd);
  }
  if (f >= DAMAGE_FX.smoke) return;
  smoke(b, v, f, dt, g);
  if (f < BLD_RULES.ignite && !v.fire) {
    const { area, y, size, perW } = BUILDING_FX.fire;
    const a = def.w * area;
    v.fire = addFlame(v.group, (R() - 0.5) * a, def.h * y, (R() - 0.5) * a, size + perW * def.w);
  }
}
function smoke(b: Building, v: BuildingView, f: number, dt: number, g: number): void {
  v.smokeT -= dt;
  if (v.smokeT > 0) return;
  v.smokeT = SMOKE.every + f * SMOKE.everyPerHp;
  const a = b.def.w * SMOKE.area;
  jet(FX.smoke, b.x + (R() - 0.5) * a, g + b.def.h * SMOKE.y, b.z + (R() - 0.5) * a, 0, 1, 0, 1, SMOKE.jet);
}
/** Walls have no per-building model; repairs still spark. */
function wallSparks(b: Building, dt: number): void {
  if (b.rep <= 0 || R() >= dt * SPARKS.wallRate || !inView(b.x, b.z, 1)) return;
  const a = SPARKS.area;
  fxSparks(b.x + (R() - 0.5) * a, groundY(b.x, b.z) + SPARKS.wallY, b.z + (R() - 0.5) * a, SPARKS.n, SPARKS.spd);
}
/** Selected buildings always show their bar; otherwise the health bar setting decides (hurt: hit lately, being
 *  built or repaired). */
function barShown(b: Building): boolean {
  if (sel.bs.has(b) || PREFS.hpBars === 'always') return true;
  return PREFS.hpBars === 'hurt' && b.hp < b.mhp && (G.time - b.hitT < BUILDING_FX.bar.hitT || !b.done || b.rep > 0);
}
export function bRenderBars(): void {
  const bar = BUILDING_FX.bar;
  for (const b of BLD) {
    if (!b.alive) continue;
    if (barShown(b))
      hpPush(
        b.x,
        (views.get(b)?.y ?? groundY(b.x, b.z)) + b.def.h + bar.y,
        b.z,
        Math.min(bar.max, bar.size + b.def.w * bar.perW),
        b.hp / b.mhp,
      );
  }
}
/** View of a building (tests): model group, turret and fire, or undefined. */
export function bldView(b: Building): BuildingView | undefined {
  return views.get(b);
}
