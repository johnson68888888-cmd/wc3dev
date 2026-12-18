// Building view: one model per live building, following sim state (construction, turret, fire, repairs).
import { angDiff, lerpAngle } from '@wc3dev/core';
import { jet, ModelInstances, release, SHADOW_LAYER } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { HORDE_ART } from '../data/horde-art.ts';
import { BUILDING_FX, DAMAGE_FX } from '../data/view.ts';
import { addFlame, removeFlame } from '../fire/flames.ts';
import { hpPush } from '../fx/bars.ts';
import { FX, fxDust, fxSparks, R } from '../fx/particles.ts';
import { sel } from '../input/selection.ts';
import { inView } from '../render/in-view.ts';
import { onDetail, scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { LAYOUT } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { siteUpdate, terrUpdate } from '../world/site.ts';
import { buildingDetail } from './building-lod.ts';
import { FLAME_MOUNTS, MODEL_KEYS, modelParts, modelTop } from './building-models.ts';
import { studyEffects } from './building-study-fx.ts';
import { BLD, type Building } from './buildings.ts';
import { defensesBegin, defensesEnd, drawDefense } from './defense-view.ts';
import { researchAt, researchProgress } from './research-state.ts';
import { cocoonScale, isHordeModel, siteCut } from './site-logic.ts';
import { type BuildingView, placePod, siteProp, waveFlags } from './site-props.ts';
import { fortSite, siteFrame, siteGive, siteSet, siteTake } from './site-view.ts';
import { wallsView } from './wall-models.ts';

const views = new Map<Building, BuildingView>();
const parts = (key: string) => [key, modelParts(key)] as const;
const models = new ModelInstances(new Map(MODEL_KEYS.filter((key) => !isHordeModel(key)).map(parts)), {
  capacity: 32,
  shadowLayer: SHADOW_LAYER,
});
// Living models also scale the shadow proxy as a cocoon grows or a building falls.
const POD = '#growthPod';
const livingParts = new Map(MODEL_KEYS.filter(isHordeModel).map(parts));
livingParts.set(POD, [siteProp('growthPod', 1)]);
const living = new ModelInstances(livingParts, {
  capacity: 16,
  shadowLayer: SHADOW_LAYER,
  floats: BUILDING_ASSETS ? [] : [HORDE_ART.growth],
});
scene.add(models.group, living.group);
if (BUILDING_ASSETS) onDetail(buildingDetail);
const _m = new THREE.Matrix4();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const seen = { ver: -1, terrVer: -1, mapVer: -1 };
const { turret: TURRET, repairSparks: SPARKS } = BUILDING_FX;
const modelKey = (b: Building): string => b.st.model ?? b.def.key;
function addFlames(v: BuildingView, key: string): void {
  for (const f of FLAME_MOUNTS[key] ?? []) addFlame(v.group, f.x, f.y, f.z, f.s, f.lit);
}
function create(b: Building): BuildingView {
  const key = modelKey(b);
  const batch = isHordeModel(key) ? living : models;
  const v: BuildingView = {
    batch,
    fall: HORDE_ART.collapse,
    growing: batch === living && !b.done,
    pod: batch === living && !b.done ? living.add(POD) : null,
    width: b.def.w,
    key,
    group: new THREE.Group(),
    slot: batch.add(key),
    top: null,
    topSlot: null,
    fire: null,
    site: b.done || batch === living ? null : siteTake(b.def.key),
    y: groundY(b.x, b.z),
    placed: false,
  };
  v.group.position.set(b.x, v.y, b.z);
  if (b.def.key === 'gate' && b.def.w === 1) v.group.rotation.y = Math.PI / 2;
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
  v.batch.remove(v.slot);
  v.key = modelKey(b);
  v.slot = v.batch.add(v.key);
  for (const c of [...v.group.children]) {
    if (c === v.top) continue;
    c.removeFromParent();
    release(c); // flames' per-mesh GPU state
  }
  v.fire = null;
  v.placed = false;
  addFlames(v, b.def.key);
}
function place(v: BuildingView): void {
  v.placed = true;
  v.group.updateMatrix();
  v.batch.set(v.slot, v.site || v.pod !== null ? HIDDEN : v.group.matrix);
  placePod(v, G.time);
  if (!v.top || v.topSlot === null) return;
  v.top.updateMatrix();
  models.set(v.topSlot, v.site ? HIDDEN : _m.multiplyMatrices(v.group.matrix, v.top.matrix));
}
function scaleLiving(v: BuildingView, s: number): void {
  if (!BUILDING_ASSETS) living.setFloat(v.slot, HORDE_ART.growth, s);
  const scale = Math.abs(s) || 1;
  v.group.scale.set(scale, s < 0 ? scale * scale : scale, scale);
  place(v);
}
function drop(b: Building, v: BuildingView): void {
  scene.remove(v.group);
  release(v.group);
  if (v.pod !== null) living.remove(v.pod);
  v.batch.remove(v.slot);
  if (v.topSlot !== null) models.remove(v.topSlot);
  if (v.site) siteGive(v.site);
  views.delete(b);
}
const falling: Building[] = [];
function prune(): void {
  falling.length = 0;
  for (const [b, v] of views) {
    if (b.alive && BLD[b.id] === b) continue;
    if (v.batch === living && BLD[b.id] === b && inView(b.x, b.z, b.def.w)) falling.push(b);
    else drop(b, v);
  }
}
function collapseFrame(dt: number): void {
  let n = 0;
  for (let i = 0; i < falling.length; i++) {
    const b = falling[i];
    const v = views.get(b) as BuildingView;
    v.fall -= dt;
    if (v.fall > 0) {
      const t = v.fall / HORDE_ART.collapse;
      scaleLiving(v, v.growing ? cocoonScale(b.prog) * t : -t);
      falling[n++] = b;
    } else drop(b, v);
  }
  falling.length = n;
}
function reground(): void {
  for (const [b, v] of views) {
    v.y = groundY(b.x, b.z);
    v.group.position.set(b.x, v.y, b.z);
    v.placed = false;
  }
}
function idle(b: Building, v: BuildingView): boolean {
  if (v.site || v.fire || b.rep > 0 || b.hp < b.mhp * BLD_RULES.ignite) return false;
  if (!v.top) return true;
  if (G.time - b.shotT < 1 / TURRET.recoilBack) return false;
  return v.top.position.y === TURRET.y && Math.abs(angDiff(v.top.rotation.y, b.aimYaw)) < TURRET.still;
}
/** Release the pod and reveal the reserved adult slot on the same tick. */
function growOrVent(b: Building, v: BuildingView, dt: number): boolean {
  if (v.growing) {
    v.growing = !b.done;
    if (b.done && v.pod !== null) {
      living.remove(v.pod);
      v.pod = null;
    }
    scaleLiving(v, b.done ? 0 : cocoonScale(b.prog));
    if (v.growing) return true;
  }
  if (b.def.lair && dt > 0 && inView(b.x, b.z, b.def.w) && R() < dt * HORDE_ART.mist.rate) {
    const [x, y, z] = HORDE_ART.vent;
    jet(FX.spores, b.x + x, v.y + y, b.z + z, 0, 1, 0, 1, HORDE_ART.mist);
  }
  return false;
}
function updateLayout(dt: number): void {
  if (seen.ver !== LAYOUT.ver) {
    seen.ver = LAYOUT.ver;
    prune();
    siteUpdate(BLD);
  }
  if (falling.length) collapseFrame(dt);
  if (seen.mapVer !== LAYOUT.mapVer) {
    seen.mapVer = LAYOUT.mapVer;
    reground();
  }
  if (seen.terrVer !== LAYOUT.terrVer) {
    seen.terrVer = LAYOUT.terrVer;
    terrUpdate();
  }
}
export function bView(dt: number): void {
  updateLayout(dt);
  waveFlags(G.time);
  wallsView();
  defensesBegin();
  for (const b of BLD) {
    drawDefense(b, dt);
    if (!b.alive || !b.seen) continue; // an enemy building shows once scouted
    if (b.def.wall && b.def.key !== 'gate') {
      wallSparks(b, dt);
      continue;
    }
    const v = views.get(b) ?? create(b);
    updateModel(b, v, dt);
  }
  defensesEnd();
  studyEffects(bldView);
  models.update();
  living.update();
  siteFrame();
}
function updateModel(b: Building, v: BuildingView, dt: number): void {
  if (fortSite(b, v)) {
    place(v);
    return;
  }
  if (v.key !== modelKey(b)) swapModel(b, v);
  if ((v.batch === living && growOrVent(b, v, dt)) || (v.placed && idle(b, v))) return;
  viewOne(b, v, dt);
  place(v);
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
  if (f < BLD_RULES.ignite && !v.fire) {
    const { area, y, size, perW } = BUILDING_FX.fire;
    const a = def.w * area;
    v.fire = addFlame(v.group, (R() - 0.5) * a, def.h * y, (R() - 0.5) * a, size + perW * def.w);
  }
}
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
/** Place the bar above the visible scaffold, model, turret or wall. */
function barBase(b: Building): number {
  const v = views.get(b);
  const g = v?.y ?? groundY(b.x, b.z);
  if (b.def.wall) return g + b.def.h;
  if (!b.done && isHordeModel(b.def.key)) return g + b.def.w * 0.68 * cocoonScale(b.prog);
  if (!b.done) return siteCut(modelTop(b.def.key), g, b.prog) + BUILDING_FX.site.above;
  const top = modelTop(modelKey(b));
  return g + (b.def.key === 'ballista' ? Math.max(top, TURRET.y + modelTop('ballistaTop')) : top);
}
export function bRenderBars(): void {
  const bar = BUILDING_FX.bar;
  for (const b of BLD) {
    if (!b.alive) continue;
    const hp = barShown(b);
    const job = G.research.length ? researchAt(b.id) : undefined;
    if (!hp && b.done && !job) continue;
    const y = barBase(b) + bar.y;
    const w = Math.min(bar.max, bar.size + b.def.w * bar.perW);
    if (hp) hpPush(b.x, y, b.z, w, b.hp / b.mhp);
    if (job) hpPush(b.x, y - bar.buildGap, b.z, w, researchProgress(job), true);
    if (!b.done) hpPush(b.x, y - bar.buildGap, b.z, w, b.prog, true);
  }
}
/** View of a building (tests): model group, turret and fire, or undefined. */
export function bldView(b: Building): BuildingView | undefined {
  return views.get(b);
}
