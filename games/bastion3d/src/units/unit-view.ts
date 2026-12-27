// Soldier view: instanced Tripo crowds (coarse shadow casters), smooth view-side pose blending, selection rings.
import { lerp, lerpAngle } from '@wc3dev/core';
import { Crowd } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { wyrmRender } from '../boss/wyrm-view.ts';
import { garrisonRender } from '../buildings/garrison-view.ts';
import { rallyFlags } from '../buildings/rally-view.ts';
import { drawHire, drawPact } from '../caldera/field-view.ts';
import { beginHires, endHires } from '../caldera/hire-formation.ts';
import { type FieldHire, isHire } from '../data/frontier.ts';
import type { CrowdKey } from '../data/hero-glb.ts';
import { GLB_HEROES } from '../data/hero-glb.ts';
import { isGiant } from '../data/lords.ts';
import { POSE_BLEND, SOL_FLINCH } from '../data/pose.ts';
import { MINISTRY } from '../data/priest.ts';
import { SUMMON_FX } from '../data/summon-fx.ts';

import { bodyScale } from '../data/unit-boost.ts';
import { UNIT_VIEW } from '../data/view-units.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { markerStep, queueLines } from '../fx/order-marker.ts';
import { glbHeroDraw, glbHeroesBegin, glbHeroesEnd } from '../heroes/hero-glb-view.ts';
import { heroCastStep } from '../heroes/hero-view.ts';
import { sel } from '../input/selection.ts';
import { CAM } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { detail, scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { inStasis, stasis } from '../sim/stasis.ts';
import { nightLook } from '../weather/night-view.ts';
import { groundY } from '../world/heights.ts';
import { emerging } from './exit-view.ts';
import { footstep, footstepsFrame, hireStep } from './footstep-view.ts';
import { GUEST_VIEW } from './guest-view.ts';
import { SOLDIER_LIFT } from './lift.ts';
import { drawRings } from './ring-view.ts';
import { fireThrowPhase, guardSwing, shotEnvelope, strikePhase } from './soldier-clock.ts';
import { formationDetail, loadSoldierFigures } from './soldier-glb.ts';
import { torchFrame } from './soldier-torch.ts';
import { SOL, type Soldier } from './units.ts';

const { rise: RISE } = SUMMON_FX;
// The installed figures replace this placeholder geometry and material before the first frame.
const soldiers = (): Crowd =>
  new Crowd(new THREE.BufferGeometry(), new THREE.MeshStandardNodeMaterial(), UNIT_VIEW.crowd, { shadow: false });
const solCrowds: Record<CrowdKey, Crowd> = {
  mortar: soldiers(),
  priest: soldiers(),
  ranger: soldiers(),
  sniper: soldiers(),
  guardsman: soldiers(),
  firebearer: soldiers(),
};
export const loadSoldierModels = (): Promise<void> => loadSoldierFigures(solCrowds);
const allSolCrowds = Object.values(solCrowds);
for (const c of allSolCrowds) scene.add(c.group);

import { STYLE_BY_KEY } from './soldier-style.ts';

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
// Every unfrozen unit on the screen advances by exactly the same display interval.
let walkIn = 0;
let walkOut = 0;
let atkIn = 0;
let atkOut = 0;
function blendFrame(dt: number): void {
  walkIn = 1 - Math.exp(-dt * POSE_BLEND.walkIn);
  walkOut = 1 - Math.exp(-dt * POSE_BLEND.walkOut);
  atkIn = 1 - Math.exp(-dt * POSE_BLEND.atkIn);
  atkOut = 1 - Math.exp(-dt * POSE_BLEND.atkOut);
}
// Settle subpixel tails. Float32 rounding can otherwise keep both animation clips active forever.
function easeWeight(current: number, target: number, factor: number): number {
  const next = current + (target - current) * factor;
  return Math.abs(next - target) < 1 / 65536 ? target : next;
}
function easeSlot(k: number, wantW: number, wantA: number): void {
  if (wantW !== bWalk[k]) bWalk[k] = easeWeight(bWalk[k], wantW, wantW ? walkIn : walkOut);
  if (wantA !== bAtk[k]) bAtk[k] = easeWeight(bAtk[k], wantA, wantA ? atkIn : atkOut);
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
  } else if (dt > 0) easeSlot(k, wantW, wantA);
  if (wantA && !s.def.melee && s.shotT === 0) {
    bWalk[k] = 0;
    bAtk[k] = 1;
  }
  return shotEnvelope(Math.max(0, s.shotT - lag), s.def.key === 'sniper');
}
// Only timed on explicit request from the siege lab. Keep clocks out of the soldier loop.
export const armyProbe = {
  active: false,
  ms: 0,
  soldierMs: 0,
  guestMs: 0,
  ringMs: 0,
  culled: 0,
  inView,
  radius: UNIT_VIEW.seen,
};
let stoppedAt = 0;
/** Per display frame (dt real seconds, gdt game seconds, a = loop.alpha): soldier crowds, rings, markers. */
export function uRender(dt: number, gdt: number, a: number): void {
  const start = armyProbe.active ? performance.now() : 0;
  armyProbe.culled = 0;
  drawFormation(dt, gdt, a);
  const bodies = armyProbe.active ? performance.now() : 0;
  GUEST_VIEW.frame(gdt, a);
  const guests = armyProbe.active ? performance.now() : 0;
  wyrmRender(gdt, a);
  garrisonRender(solCrowds, STYLE_BY_KEY, gdt);
  const rings = armyProbe.active ? performance.now() : 0;
  drawRings(a);
  if (armyProbe.active) {
    armyProbe.soldierMs = bodies - start;
    armyProbe.guestMs = guests - bodies;
    armyProbe.ringMs = performance.now() - rings;
  }
  torchFrame(SOL, a, CAM.tx, CAM.tz, nightLook());
  queueLines(sel.units);
  rallyFlags(sel.bs);
  for (const c of allSolCrowds) c.end();
  endHires(CAM.dist, detail.lod);
  formationDetail(CAM.dist, detail.lod);
  glbHeroesEnd();
  if (armyProbe.active) armyProbe.ms = performance.now() - start;
}
function drawFormation(dt: number, gdt: number, a: number): void {
  const lag = (1 - a) / SIM_HZ;
  blendFrame(dt);
  markerStep(dt);
  const field = stasis();
  SOLDIER_LIFT.begin?.();
  const { still } = SOLDIER_LIFT;
  if (!field && !still) stoppedAt = GU.uTime.value;
  heroCastStep(inStasis(field, SOL[G.hero.slot]) ? 0 : dt);
  for (const c of allSolCrowds) c.begin();
  glbHeroesBegin(gdt, a, SIM_HZ);
  beginHires();
  footstepsFrame();
  for (const s of SOL) {
    if (!s.alive && !s.dying) continue;
    // whoever brought a guest draws it (guest-view.ts)
    if (s.def.guest) {
      hireStep(s, lerp(s.px, s.x, a), lerp(s.pz, s.z, a));
      continue;
    }
    if (inStasis(field, s) || still?.(s)) uDraw(s, 0, 1, 0, true);
    else uDraw(s, dt, a, lag, false);
  }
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
  return s.def.hero
    ? GLB_HEROES[s.def.key as keyof typeof GLB_HEROES].perSc * s.def.sc + 0.49
    : UNIT_VIEW.barY * bodyScale(s.def);
}
function showHealth(s: Soldier) {
  return PREFS.hpBars === 'always' || (PREFS.hpBars === 'hero' ? s.def.hero : s.hp < s.def.hp);
}
function uDraw(s: Soldier, dt: number, a: number, lag: number, frozen: boolean): void {
  const key = s.def.key;
  if (isGiant(key)) {
    deployed(s, a, lag, frozen);
    return;
  }
  const x = lerp(s.px, s.x, a);
  const recoil = updateBlend(s, dt, lag);
  const z = lerp(s.pz, s.z, a) - emerging(s);
  if (s.def.hero) {
    HERO_AT.x = x;
    HERO_AT.z = z;
  }
  if (!inView(x, z, UNIT_VIEW.seen)) {
    if (armyProbe.active) armyProbe.culled++;
    return;
  }
  const lift = SOLDIER_LIFT.of?.(s) ?? 0;
  const y = groundY(x, z) + lift;
  const sunk = s.ttlMax > 0 ? riseDepth(s.ttlMax - s.ttl - lag) : 0;
  if (!sunk) blobPush(x, y, z, UNIT_VIEW.blob * bodyScale(s.def));
  if (key === 'hero' || key === 'iron' || key === 'blademaster' || key === 'lichking' || key === 'ghoul')
    glbHeroDraw(key, s, x, y - sunk, z, lerpAngle(s.pyaw, s.yaw, a), frozen);
  else if (isHire(key)) drawHire(key as FieldHire, s, x, y, z, a, lag, frozen, bWalk[s.slot], bAtk[s.slot], stoppedAt);
  else if (Object.hasOwn(solCrowds, key))
    crowdDraw(s, solCrowds[key as CrowdKey], x, y - sunk, z, a, lag, recoil, frozen);
  if (!s.alive || sunk) return;
  footstep(s, x, z, lift);
  if (showHealth(s)) hpPush(x, y + barHeight(s), z, UNIT_VIEW.barW, s.hp / s.def.hp);
}
function deployed(s: Soldier, a: number, lag: number, frozen: boolean): void {
  const x = lerp(s.px, s.x, a);
  const z = lerp(s.pz, s.z, a);
  if (drawPact(s, x, groundY(x, z), z, a, lag, frozen) && !frozen) hireStep(s, x, z);
}
