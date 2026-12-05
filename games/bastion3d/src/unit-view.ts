// Soldier view: instanced crowds, selection rings, move-order marker.

import { lerp, lerpAngle } from '@wc3dev/core';
import { Crowd, FIG_PIV } from '@wc3dev/figure';
import * as THREE from 'three';
import { _dummy, blobPush, hpPush } from './bars.ts';
import { crowdMat } from './crowd-mat.ts';
import { rangerGeo, sniperGeo } from './crowd-models.ts';
import { scene } from './render.ts';
import { sel } from './selection.ts';
import { SIM_HZ } from './sim.ts';
import { SOL } from './units.ts';
import { inView } from './zombie-view.ts';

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
const ringMax = 400;
const ringMesh = new THREE.InstancedMesh(
  new THREE.RingGeometry(0.42, 0.52, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.5, 2.0, 0.45),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  }),
  ringMax,
);
ringMesh.frustumCulled = false;
ringMesh.count = 0;
ringMesh.renderOrder = 3;
scene.add(ringMesh);
/** Per display frame (dt real seconds, a = loop.alpha): soldier crowds, selection rings, order marker. */
export function uRender(dt: number, a: number): void {
  const lag = (1 - a) / SIM_HZ;
  markerStep(dt);
  for (const k in solCrowds) solCrowds[k].begin();
  let rn = 0;
  for (const s of SOL) {
    if (!s.alive && !s.dying) continue;
    const x = lerp(s.px, s.x, a);
    const z = lerp(s.pz, s.z, a);
    if (!inView(x, 1, z, 2)) continue;
    const t = s.def.tint;
    const mt = Math.max(0, (s.mode === 1 ? Math.min(s.shotT, 0.85) : s.mt) - lag);
    blobPush(x, z, 0.5);
    solCrowds[s.def.key].push(
      x,
      0,
      z,
      lerpAngle(s.pyaw, s.yaw, a),
      s.def.sc,
      lerp(s.pph, s.ph, a),
      s.mode,
      mt,
      s.mode === 1 ? 0 : s.vr,
      t[0],
      t[1],
      t[2],
    );
    if (s.alive) {
      if (s.hp < s.def.hp) hpPush(x, 2.05, z, 0.8, s.hp / s.def.hp);
      if (sel.units.has(s) && rn < ringMax) {
        _dummy.position.set(x, 0.06, z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        ringMesh.setMatrixAt(rn++, _dummy.matrix);
      }
    }
  }
  if (sel.b?.alive && rn < ringMax) {
    const w = sel.b.def.w;
    _dummy.position.set(sel.b.x, 0.06, sel.b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(w * 0.95 + 0.4);
    _dummy.updateMatrix();
    ringMesh.setMatrixAt(rn++, _dummy.matrix);
  }
  ringMesh.count = rn;
  ringMesh.instanceMatrix.needsUpdate = true;
  for (const k in solCrowds) solCrowds[k].end();
}
