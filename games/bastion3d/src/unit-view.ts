// Soldier view: instanced crowds, selection rings, move-order marker.

import { lerp, lerpAngle } from '@wc3dev/core';
import { Crowd, FIG_PIV } from '@wc3dev/figure';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { ANIM } from './anim-mode.ts';
import { blobPush, hpPush } from './bars.ts';
import { inView } from './camera.ts';
import { crowdMat } from './crowd-mat.ts';
import { scene } from './render.ts';
import { sel } from './selection.ts';
import { SIM_HZ } from './sim.ts';
import { rangerGeo, sniperGeo } from './soldier-models.ts';
import { SOL, type Soldier } from './units.ts';

let markerT = 9;
const marker = new THREE.Mesh(
  new THREE.RingGeometry(0.55, 0.75, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.2, 0.5), transparent: true, depthWrite: false }),
);
marker.visible = false;
scene.add(marker);
export function fxMarker(x: number, z: number): void {
  marker.position.set(x, 0.08, z);
  markerT = 0;
  marker.visible = true;
}
function markerStep(dt: number): void {
  if (markerT >= 1) {
    marker.visible = false;
    return;
  }
  markerT += dt * 1.6;
  marker.scale.setScalar(1 + markerT * 0.6);
  marker.material.opacity = 1 - markerT;
}
const solMat = crowdMat({
  kind: 'soldier',
  piv: FIG_PIV,
  atk: 0.9,
  ns: 9,
  bump: 0.002,
  vary: 0.4,
  veins: false,
  rim: [0.14, 0.11, 0.06],
});
const solCrowds: Record<string, Crowd> = {
  ranger: new Crowd(rangerGeo, solMat, 400),
  sniper: new Crowd(sniperGeo, solMat, 400),
};
for (const c of Object.values(solCrowds)) scene.add(c.group);
const RING_MAX = 400;
const ringMesh = new THREE.InstancedMesh(
  new THREE.RingGeometry(0.42, 0.52, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.5, 2.0, 0.45),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  }),
  RING_MAX,
);
ringMesh.frustumCulled = false;
showInstances(ringMesh, 0);
ringMesh.renderOrder = 3;
scene.add(ringMesh);
let ringN = 0;
/** Selection ring of radius scale `r` at (x, z), while the pool has room. */
function ring(x: number, z: number, r: number): void {
  if (ringN >= RING_MAX) return;
  setInstance(ringMesh, ringN++, x, 0.06, z, 0, r);
}

/** Per display frame (dt real seconds, a = loop.alpha): soldier crowds, selection rings, order marker. */
export function uRender(dt: number, a: number): void {
  const lag = (1 - a) / SIM_HZ;
  markerStep(dt);
  for (const k in solCrowds) solCrowds[k].begin();
  ringN = 0;
  for (const s of SOL) if (s.alive || s.dying) uDraw(s, a, lag);
  if (sel.b?.alive) ring(sel.b.x, sel.b.z, sel.b.def.w * 0.95 + 0.4);
  showInstances(ringMesh, ringN);
  for (const k in solCrowds) solCrowds[k].end();
}

function uDraw(s: Soldier, a: number, lag: number): void {
  const x = lerp(s.px, s.x, a);
  const z = lerp(s.pz, s.z, a);
  if (!inView(x, 1, z, 2)) return;
  const t = s.def.tint;
  const shooting = s.mode === ANIM.attack;
  const mt = Math.max(0, (shooting ? Math.min(s.shotT, 0.85) : s.mt) - lag);
  blobPush(x, z, 0.5);
  const cr = solCrowds[s.def.key];
  const m = cr.next;
  m.x = x;
  m.y = 0;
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
  cr.add();
  if (!s.alive) return;
  if (s.hp < s.def.hp) hpPush(x, 2.05, z, 0.8, s.hp / s.def.hp);
  if (sel.units.has(s)) ring(x, z, 1);
}
