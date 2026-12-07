// Soldier view: instanced crowds (with LOD 1 shadow proxies), smooth view-side pose blending, selection rings, marker.

import { lerp, lerpAngle } from '@wc3dev/core';
import { Crowd, FIG_PIV } from '@wc3dev/figure';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { ANIM } from './anim-mode.ts';
import { blobPush, hpPush } from './bars.ts';
import { inView } from './camera.ts';
import { crowdMat } from './crowd-mat.ts';
import { POSE_BLEND, SOL_STYLE } from './data/pose.ts';
import type { UnitKey } from './data/units.ts';
import { UNIT_VIEW } from './data/view.ts';
import { ZT } from './data/zombies.ts';
import { groundY } from './heights.ts';
import { heroGlowU, heroMat } from './hero-mat.ts';
import { heroGeo, heroLo } from './hero-model.ts';
import { heroCastMode, heroCastStep, heroCastTime, heroGlow } from './hero-view.ts';
import { PREFS } from './prefs.ts';
import { scene } from './render.ts';
import { sel, selZombieRow } from './selection.ts';
import { SIM_HZ } from './sim.ts';
import { rangerGeo, rangerLo, sniperGeo, sniperLo } from './soldier-models.ts';
import { SOL, type Soldier } from './units.ts';
import { Z } from './zombies.ts';

const { marker: MARK, ring: RING } = UNIT_VIEW;
let markerT = 1;
const marker = new THREE.Mesh(
  new THREE.RingGeometry(MARK.inner, MARK.outer, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(...MARK.color), transparent: true, depthWrite: false }),
);
marker.visible = false;
scene.add(marker);
export function fxMarker(x: number, z: number): void {
  marker.position.set(x, groundY(x, z) + MARK.y, z);
  markerT = 0;
  marker.visible = true;
}
function markerStep(dt: number): void {
  if (markerT >= 1) {
    marker.visible = false;
    return;
  }
  markerT += dt * MARK.rate;
  marker.scale.setScalar(1 + markerT * MARK.grow);
  marker.material.opacity = 1 - markerT;
}
const solMat = crowdMat({
  kind: 'soldier',
  piv: FIG_PIV,
  atk: UNIT_VIEW.shotPose,
  ns: 9,
  bump: 0.002,
  vary: 0.35,
  veins: false,
  rim: [0.14, 0.11, 0.07],
  eye: [2.0, 1.15, 0.3],
});
const solCrowds: Record<UnitKey, Crowd> = {
  ranger: new Crowd(rangerGeo, solMat, UNIT_VIEW.crowd, { shadow: rangerLo }),
  sniper: new Crowd(sniperGeo, solMat, UNIT_VIEW.crowd, { shadow: sniperLo }),
  hero: new Crowd(heroGeo, heroMat(), 1, { shadow: heroLo }),
};
const allSolCrowds = Object.values(solCrowds);
for (const c of allSolCrowds) scene.add(c.group);

const STYLE_BY_KEY: Record<UnitKey, number> = {
  ranger: SOL_STYLE.crossbow,
  sniper: SOL_STYLE.rifle,
  hero: SOL_STYLE.hero,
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

/** Updates smooth walk / attack blend weights for `s` and computes its current shot recoil impulse (0..1). */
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
  const st = Math.max(0, s.shotT - lag);
  if (st > 1.2) return 0;
  const rise = Math.min(1, st / POSE_BLEND.recoilRise);
  const decay = s.def.key === 'sniper' ? POSE_BLEND.recoilRifle : POSE_BLEND.recoilCrossbow;
  return rise * Math.exp(-Math.max(0, st - POSE_BLEND.recoilRise) * decay);
}

const RING_MAX = RING.max;
const ringMesh = new THREE.InstancedMesh(
  new THREE.RingGeometry(RING.inner, RING.outer, 32).rotateX(-Math.PI / 2),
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
const enemyRing = new THREE.Mesh(
  ringMesh.geometry,
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RING.color).setRGB(...UNIT_VIEW.enemyRing.color),
    transparent: true,
    opacity: RING.opacity,
    depthWrite: false,
  }),
);
enemyRing.renderOrder = 3;
enemyRing.visible = false;
scene.add(enemyRing);
/** The red ring follows the selected zombie. */
function enemyRingUpdate(a: number): void {
  const i = sel.z ? selZombieRow(sel.z) : -1;
  enemyRing.visible = i >= 0;
  if (i < 0) return;
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  enemyRing.position.set(x, groundY(x, z) + RING.y, z);
  enemyRing.scale.setScalar(ZT[Z.type[i]].rad * Z.sc[i] * UNIT_VIEW.enemyRing.perRad);
}
let ringN = 0;
/** Selection ring of radius scale `r` at (x, z), while the pool has room. */
function ring(x: number, z: number, r: number): void {
  if (ringN >= RING_MAX) return;
  setInstance(ringMesh, ringN++, x, groundY(x, z) + RING.y, z, 0, r);
}

/** Per display frame (dt real seconds, a = loop.alpha): soldier crowds, selection rings, order marker. */
export function uRender(dt: number, a: number): void {
  const lag = (1 - a) / SIM_HZ;
  markerStep(dt);
  heroCastStep(dt);
  heroGlowU.value = heroGlow();
  for (const c of allSolCrowds) c.begin();
  ringN = 0;
  for (const s of SOL) if (s.alive || s.dying) uDraw(s, dt, a, lag);
  for (const b of sel.bs) if (b.alive) ring(b.x, b.z, b.def.w * UNIT_VIEW.ringPerW + UNIT_VIEW.ringPad);
  showInstances(ringMesh, ringN);
  enemyRingUpdate(a);
  for (const c of allSolCrowds) c.end();
}

function uDraw(s: Soldier, dt: number, a: number, lag: number): void {
  const recoil = updateBlend(s, dt, lag);
  const x = lerp(s.px, s.x, a);
  const z = lerp(s.pz, s.z, a);
  if (!inView(x, z, UNIT_VIEW.seen)) return;
  const t = s.def.tint;
  const mt = Math.max(0, s.mt - lag);
  blobPush(x, z, UNIT_VIEW.blob);
  const cr = solCrowds[s.def.key];
  const m = cr.next;
  const y = groundY(x, z);
  m.x = x;
  m.y = y;
  m.z = z;
  m.yaw = lerpAngle(s.pyaw, s.yaw, a);
  m.s = s.def.sc;
  m.ph = lerp(s.pph, s.ph, a);
  m.mode = s.mode;
  m.mt = mt;
  m.vr = s.vr;
  m.r = t[0];
  m.g = t[1];
  m.b = t[2];
  m.b0 = bWalk[s.slot];
  m.b1 = bAtk[s.slot];
  m.b2 = recoil;
  m.b3 = STYLE_BY_KEY[s.def.key];
  if (s.def.hero && s.alive && heroCastMode() >= 0) {
    m.mode = heroCastMode();
    m.mt = heroCastTime();
  }
  cr.add();
  if (!s.alive) return;
  if (PREFS.hpBars === 'always' || (PREFS.hpBars === 'hero' ? s.def.hero : s.hp < s.def.hp))
    hpPush(x, y + UNIT_VIEW.barY, z, UNIT_VIEW.barW, s.hp / s.def.hp);
  if (sel.units.has(s)) ring(x, z, 1);
}
