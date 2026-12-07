// Soldier view: instanced crowds, selection rings (soldiers, building, a selected zombie), move-order marker.

import { lerp, lerpAngle } from '@wc3dev/core';
import { Crowd, FIG_PIV } from '@wc3dev/figure';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { ANIM } from './anim-mode.ts';
import { blobPush, hpPush } from './bars.ts';
import { inView } from './camera.ts';
import { crowdMat } from './crowd-mat.ts';
import type { UnitKey } from './data/units.ts';
import { UNIT_VIEW } from './data/view.ts';
import { ZT } from './data/zombies.ts';
import { groundY } from './heights.ts';
import { heroGlowU, heroMat } from './hero-mat.ts';
import { heroGeo } from './hero-model.ts';
import { heroCastMode, heroCastStep, heroCastTime, heroGlow } from './hero-view.ts';
import { PREFS } from './prefs.ts';
import { scene } from './render.ts';
import { sel, selZombieRow } from './selection.ts';
import { SIM_HZ } from './sim.ts';
import { rangerGeo, sniperGeo } from './soldier-models.ts';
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
  vary: 0.4,
  veins: false,
  rim: [0.14, 0.11, 0.06],
});
const solCrowds: Record<UnitKey, Crowd> = {
  ranger: new Crowd(rangerGeo, solMat, UNIT_VIEW.crowd),
  sniper: new Crowd(sniperGeo, solMat, UNIT_VIEW.crowd),
  hero: new Crowd(heroGeo, heroMat(), 1),
};
const allSolCrowds = Object.values(solCrowds);
for (const c of allSolCrowds) scene.add(c.group);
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
  for (const s of SOL) if (s.alive || s.dying) uDraw(s, a, lag);
  for (const b of sel.bs) if (b.alive) ring(b.x, b.z, b.def.w * UNIT_VIEW.ringPerW + UNIT_VIEW.ringPad);
  showInstances(ringMesh, ringN);
  enemyRingUpdate(a);
  for (const c of allSolCrowds) c.end();
}

function uDraw(s: Soldier, a: number, lag: number): void {
  const x = lerp(s.px, s.x, a);
  const z = lerp(s.pz, s.z, a);
  if (!inView(x, z, UNIT_VIEW.seen)) return;
  const t = s.def.tint;
  const shooting = s.mode === ANIM.attack;
  const mt = Math.max(0, (shooting ? Math.min(s.shotT, UNIT_VIEW.shotHold) : s.mt) - lag);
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
  m.vr = shooting ? 0 : s.vr;
  m.r = t[0];
  m.g = t[1];
  m.b = t[2];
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
