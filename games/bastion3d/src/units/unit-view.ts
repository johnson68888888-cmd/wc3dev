// Soldier view: instanced crowds (with LOD 1 shadow proxies), smooth view-side pose blending, selection rings.
import { lerp, lerpAngle } from '@wc3dev/core';
import { Crowd } from '@wc3dev/figure';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { wyrmRender } from '../boss/wyrm-view.ts';
import type { Building } from '../buildings/buildings.ts';
import { garrisonRender } from '../buildings/garrison-view.ts';
import { rallyFlags } from '../buildings/rally-view.ts';
import type { CrowdKey } from '../data/hero-glb.ts';
import { GLB_HEROES } from '../data/hero-glb.ts';
import { POSE_BLEND, SOL_FLINCH, SOL_STYLE } from '../data/pose.ts';
import { MINISTRY } from '../data/priest.ts';
import { SUMMON_FX } from '../data/summon-fx.ts';
import type { UnitKey } from '../data/units.ts';
import { UNIT_VIEW } from '../data/view-units.ts';
import { ZT } from '../data/zombies.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { markerStep, queueLines } from '../fx/order-marker.ts';
import { glbHeroDraw, glbHeroesBegin, glbHeroesEnd } from '../heroes/hero-glb-view.ts';
import { heroGlowU, heroMats } from '../heroes/hero-mat.ts';
import { heroCastStep, heroGlow } from '../heroes/hero-view.ts';
import { sel, selZombieRow } from '../input/selection.ts';
import { CAM } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { inStasis, stasis } from '../sim/stasis.ts';
import { nightLook } from '../weather/night-view.ts';
import { groundY } from '../world/heights.ts';
import { Z } from '../zombies/zombies.ts';
import { emerging } from './exit-view.ts';
import { firebearerGeo, firebearerLo } from './firebearer-model.ts';
import { fireThrowPhase } from './firebearer-pose.ts';
import { footstep, footstepsFrame } from './footstep-view.ts';
import { guardPose, guardSwing } from './guard-pose.ts';
import { GUARD_RIG, guardsmanGeo, guardsmanLo } from './guardsman-model.ts';
import { selectionRing } from './selection-ring.ts';
import { loadSoldierFigures } from './soldier-glb.ts';
import { soldierMat } from './soldier-mat.ts';
import { rangerGeo, rangerLo, sniperGeo, sniperLo } from './soldier-models.ts';
import { shotEnvelope, strikePhase } from './soldier-pose.ts';
import { torchFrame } from './soldier-torch.ts';
import { SOL, type Soldier } from './units.ts';

const { ring: RING } = UNIT_VIEW;
const { rise: RISE } = SUMMON_FX;
const solMat = soldierMat();
const HM = heroMats({
  guard: { pose: guardPose, piv: GUARD_RIG.piv },
});
const solCrowds: Record<CrowdKey, Crowd> = {
  mortar: new Crowd(firebearerGeo, solMat, UNIT_VIEW.crowd, { shadow: firebearerLo }),
  priest: new Crowd(rangerGeo, solMat, UNIT_VIEW.crowd, { shadow: rangerLo }),
  ranger: new Crowd(rangerGeo, solMat, UNIT_VIEW.crowd, { shadow: rangerLo }),
  sniper: new Crowd(sniperGeo, solMat, UNIT_VIEW.crowd, { shadow: sniperLo }),
  guardsman: new Crowd(guardsmanGeo, HM.guard, UNIT_VIEW.crowd, { shadow: guardsmanLo }),
  firebearer: new Crowd(firebearerGeo, solMat, UNIT_VIEW.crowd, { shadow: firebearerLo }),
};
export const loadSoldierModels = (): Promise<void> => loadSoldierFigures(solCrowds);
const allSolCrowds = Object.values(solCrowds);
for (const c of allSolCrowds) scene.add(c.group);
const STYLE_BY_KEY: Record<UnitKey, number> = {
  mortar: SOL_STYLE.rifle,
  priest: SOL_STYLE.priest,
  ranger: SOL_STYLE.crossbow,
  sniper: SOL_STYLE.rifle,
  hero: SOL_STYLE.hero,
  iron: SOL_STYLE.hero,
  blademaster: SOL_STYLE.hero,
  lichking: SOL_STYLE.hero,
  ghoul: SOL_STYLE.guardsman,
  guardsman: SOL_STYLE.guardsman,
  firebearer: SOL_STYLE.firebearer,
};
// Preallocated per-slot view blend state (zero per-frame heap allocation; sim state stays untouched)
let blendCap = 64;
let bId = new Int32Array(blendCap);
let bWalk = new Float32Array(blendCap);
let bAtk = new Float32Array(blendCap);
function ensureBlend(slot: number): void {
  if (slot < blendCap) return;
  while (blendCap <= slot) blendCap *= 2;
  const nId = new Int32Array(blendCap);
  const nWalk = new Float32Array(blendCap);
  const nAtk = new Float32Array(blendCap);
  nId.set(bId);
  nWalk.set(bWalk);
  nAtk.set(bAtk);
  bId = nId;
  bWalk = nWalk;
  bAtk = nAtk;
}
/** Updates smooth walk / attack blend weights for `s` and computes its shot and recovery weights. */
function updateBlend(s: Soldier, dt: number, lag: number): number {
  const k = s.slot;
  ensureBlend(k);
  const wantW = s.mode === ANIM.move ? 1 : 0;
  const wantA = s.mode === ANIM.attack ? 1 : 0;
  if (bId[k] !== s.id) {
    bId[k] = s.id;
    bWalk[k] = wantW;
    bAtk[k] = wantA;
  } else if (dt > 0) {
    const rw = wantW > bWalk[k] ? POSE_BLEND.walkIn : POSE_BLEND.walkOut;
    const ra = wantA > bAtk[k] ? POSE_BLEND.atkIn : POSE_BLEND.atkOut;
    bWalk[k] += (wantW - bWalk[k]) * (1 - Math.exp(-dt * rw));
    bAtk[k] += (wantA - bAtk[k]) * (1 - Math.exp(-dt * ra));
  }
  if (wantA && !s.def.melee && s.shotT === 0) {
    bWalk[k] = 0;
    bAtk[k] = 1;
  }
  return shotEnvelope(Math.max(0, s.shotT - lag), s.def.key === 'sniper');
}
const RING_MAX = RING.max;
const ringMesh = new THREE.InstancedMesh(
  selectionRing(false),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RING.color),
    transparent: true,
    opacity: RING.opacity,
    depthWrite: false,
  }),
  RING_MAX,
);
ringMesh.frustumCulled = false;
showInstances(ringMesh, 0);
ringMesh.renderOrder = 3;
scene.add(ringMesh);
const dashedRing = new THREE.InstancedMesh(selectionRing(true), ringMesh.material, RING_MAX);
dashedRing.frustumCulled = false;
showInstances(dashedRing, 0);
dashedRing.renderOrder = ringMesh.renderOrder;
scene.add(dashedRing);
// the same shader as the selection rings, so no pipeline of its own
const enemyRing = new THREE.InstancedMesh(
  ringMesh.geometry,
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RING.color).setRGB(...UNIT_VIEW.enemyRing.color),
    transparent: true,
    opacity: RING.opacity,
    depthWrite: false,
  }),
  RING_MAX,
);
enemyRing.frustumCulled = false;
showInstances(enemyRing, 0);
enemyRing.renderOrder = 3;
scene.add(enemyRing);
/** A red ring follows the selected zombie. */
function zombieRing(a: number): void {
  const i = sel.z ? selZombieRow(sel.z) : -1;
  if (i < 0) return;
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  ring(x, z, ZT[Z.type[i]].rad * Z.sc[i] * UNIT_VIEW.enemyRing.perRad, 'enemy');
}
const RINGS = { own: ringMesh, ai: dashedRing, enemy: enemyRing };
const ringKind = (o: Building | Soldier): keyof typeof RINGS =>
  !isAlly(HUMAN, o.f) ? 'enemy' : o.f !== HUMAN || o.ai ? 'ai' : 'own';
const ringN = { own: 0, ai: 0, enemy: 0 };
function ring(x: number, z: number, r: number, kind: keyof typeof RINGS): void {
  if (ringN[kind] >= RING_MAX) return;
  setInstance(RINGS[kind], ringN[kind]++, x, groundY(x, z) + RING.y, z, 0, r);
}
function buildingRing(b: Building): void {
  if (!b.alive) return;
  const kind = ringKind(b);
  const r = b.def.w * UNIT_VIEW.ringPerW + UNIT_VIEW.ringPad;
  if (!b.def.depth) ring(b.x, b.z, r, kind);
  else if (ringN[kind] < RING_MAX)
    setInstance(
      RINGS[kind],
      ringN[kind]++,
      b.x,
      groundY(b.x, b.z) + RING.y,
      b.z,
      0,
      r,
      1,
      b.def.depth * UNIT_VIEW.ringPerW + UNIT_VIEW.ringPad,
    );
}
let stoppedAt = 0;
/** Per display frame (dt real seconds, gdt game seconds, a = loop.alpha): soldier crowds, rings, markers. */
export function uRender(dt: number, gdt: number, a: number): void {
  const lag = (1 - a) / SIM_HZ;
  markerStep(dt);
  const field = stasis();
  if (!field) stoppedAt = GU.uTime.value;
  heroCastStep(inStasis(field, SOL[G.hero.slot]) ? 0 : dt);
  heroGlowU.value = heroGlow();
  for (const c of allSolCrowds) c.begin();
  glbHeroesBegin(gdt, a, SIM_HZ);
  ringN.own = ringN.ai = ringN.enemy = 0;
  footstepsFrame();
  for (const s of SOL) {
    if (!s.alive && !s.dying) continue;
    if (inStasis(field, s)) uDraw(s, 0, 1, 0, true);
    else uDraw(s, dt, a, lag, false);
  }
  wyrmRender(gdt, a);
  garrisonRender(solCrowds, STYLE_BY_KEY, gdt);
  if (sel.bs.size) sel.bs.forEach(buildingRing);
  zombieRing(a);
  showInstances(ringMesh, ringN.own);
  showInstances(dashedRing, ringN.ai);
  showInstances(enemyRing, ringN.enemy);
  torchFrame(SOL, a, CAM.tx, CAM.tz, nightLook());
  queueLines(sel.units);
  rallyFlags(sel.bs);
  for (const c of allSolCrowds) c.end();
  glbHeroesEnd();
}
function attackBlend(s: Soldier, st: number, recoil: number): number {
  if (s.def.melee) return guardSwing(st, s.cd);
  return s.def.key === 'firebearer' ? fireThrowPhase(st, s.cd) : recoil;
}
/** How deep in the ground a ghoul `age` s after its raising still stands (view only). */
function riseDepth(age: number): number {
  const k = Math.min(1, Math.max(0, (age - RISE.from) / RISE.time));
  return RISE.depth * (1 - k) ** 2 * (1 + 0.6 * k);
}
/** Where the hero was last drawn (effects that stay on the hero). */
export const HERO_AT = { x: 0, z: 0 };
function crowdDraw(
  s: Soldier,
  cr: Crowd,
  x: number,
  y: number,
  z: number,
  a: number,
  lag: number,
  recoil: number,
  frozen: boolean,
): void {
  const t = s.def.tint;
  const m = cr.next;
  m.x = x;
  m.y = y;
  m.z = z;
  m.yaw = lerpAngle(s.pyaw, s.yaw, a);
  m.s = s.def.sc;
  m.ph = lerp(s.pph, s.ph, a);
  m.mode = s.mode;
  // The actual cooldown includes temporary haste. Hold just before contact while waiting for aim.
  const elapsed = Math.max(0, s.shotT - lag);
  m.mt = s.mode === ANIM.die ? Math.max(0, s.mt - lag) : strikePhase(s.shotT, s.cd, lag);
  // Cancel the GPU idle clock while walk and attack retain their last simulation pose.
  m.vr = s.vr + (frozen ? (stoppedAt - GU.uTime.value) / 6 : 0);
  m.r = t[0];
  m.g = t[1];
  m.b = t[2];
  m.b0 = bWalk[s.slot];
  m.b1 = bAtk[s.slot];
  if (s.def.key === 'priest' && s.alive && s.healReady > 0) {
    const age = G.time - lag + MINISTRY.interval - s.healReady;
    if (age >= 0 && age < 0.75 && elapsed > age) {
      m.mode = ANIM.attack;
      m.mt = 0.26 + age * 0.96;
      m.b1 = Math.min(1, age * 12, (0.75 - age) * 8);
      m.b0 *= 1 - m.b1;
    }
  }
  m.b2 = attackBlend(s, elapsed, recoil);
  const hit = s.alive && !frozen ? Math.max(0, 1 - (G.time - lag - s.hitT) / SOL_FLINCH.time) : 0;
  m.b3 = STYLE_BY_KEY[s.def.key] + Math.min(hit, 0.999) * SOL_FLINCH.encode;
  cr.add();
}
function barHeight(s: Soldier): number {
  return s.def.hero ? GLB_HEROES[s.def.key as keyof typeof GLB_HEROES].perSc * s.def.sc + 0.49 : UNIT_VIEW.barY;
}
function uDraw(s: Soldier, dt: number, a: number, lag: number, frozen: boolean): void {
  const recoil = updateBlend(s, dt, lag);
  const x = lerp(s.px, s.x, a);
  const z = lerp(s.pz, s.z, a) - emerging(s);
  if (s.def.hero) {
    HERO_AT.x = x;
    HERO_AT.z = z;
  }
  if (!inView(x, z, UNIT_VIEW.seen)) return;
  const y = groundY(x, z);
  const sunk = s.ttlMax > 0 ? riseDepth(s.ttlMax - s.ttl - lag) : 0;
  if (!sunk) blobPush(x, y, z, UNIT_VIEW.blob);
  const key = s.def.key;
  if (key === 'hero' || key === 'iron' || key === 'blademaster' || key === 'lichking' || key === 'ghoul')
    glbHeroDraw(key, s, x, y - sunk, z, lerpAngle(s.pyaw, s.yaw, a), frozen);
  else crowdDraw(s, solCrowds[key], x, y - sunk, z, a, lag, recoil, frozen);
  if (!s.alive || sunk) return;
  footstep(s, x, z);
  if (PREFS.hpBars === 'always' || (PREFS.hpBars === 'hero' ? s.def.hero : s.hp < s.def.hp))
    hpPush(x, y + barHeight(s), z, UNIT_VIEW.barW, s.hp / s.def.hp);
  if (sel.units.has(s)) ring(x, z, 1, ringKind(s));
}
