// Zombie view: instanced crowds (near / far LOD), view frustum test, blob shadows and health bars.

import { lerp, lerpAngle } from '@wc3dev/core';
import { Crowd, type CrowdOpts, FIG_PIV } from '@wc3dev/figure';
import * as THREE from 'three';
import { blobPush, hpPush } from './bars.ts';
import { crowdMat } from './crowd-mat.ts';
import { FPIV, ZGEO } from './crowd-models.ts';
import { CROWD_LOD } from './data/view.ts';
import { ZT } from './data/zombies.ts';
import { G } from './game-state.ts';
import { camera, detail, scene } from './render.ts';
import { SIM_HZ } from './sim.ts';
import { MAXZ, Z } from './zombies.ts';

const zMats = [
  crowdMat({ kind: 'zombie', piv: FIG_PIV, atk: ZT[0].atk, ns: 7, bump: 0.008, rim: [0.06, 0.1, 0.045] }),
  crowdMat({ kind: 'runner', piv: FIG_PIV, atk: ZT[1].atk, ns: 7, bump: 0.008, rim: [0.1, 0.065, 0.04] }),
  crowdMat({ kind: 'zombie', piv: FPIV, atk: ZT[2].atk, ns: 4, bump: 0.012, rim: [0.06, 0.11, 0.04] }),
];
const crowd = (geo: THREE.BufferGeometry, t: number, max: number, opts: CrowdOpts): Crowd => {
  const c = new Crowd(geo, zMats[t], max, opts);
  scene.add(c.group);
  return c;
};
// near zombies cast shadows with the far LOD geometry
const zCrowds = ZGEO.map((vs, t) => vs.map((v) => crowd(v.hi, t, [1000, 800, 400][t], { shadow: v.lo })));
// far and distant LODs: low-poly, no shadow casting
const lo = (key: 'lo' | 'lo2'): Crowd[][] =>
  ZGEO.map((vs, t) => vs.map((v) => crowd(v[key], t, [MAXZ, 2000, 800][t], { shadow: false })));
const zCrowdsLo = lo('lo');
const zCrowdsLo2 = lo('lo2');
const _frus = new THREE.Frustum();
const _pm = new THREE.Matrix4();
const _sph = new THREE.Sphere();
export function frustumUpdate(): void {
  _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frus.setFromProjectionMatrix(_pm);
}
export function inView(x: number, y: number, z: number, r: number): boolean {
  _sph.center.set(x, y, z);
  _sph.radius = r;
  return _frus.intersectsSphere(_sph);
}
/** `a` = loop.alpha: 0 shows the previous step, 1 the current one; timers lag by the same amount. */
export function zRender(a: number): void {
  const lag = (1 - a) / SIM_HZ;
  for (const vs of zCrowds) for (const c of vs) c.begin();
  for (const vs of zCrowdsLo) for (const c of vs) c.begin();
  for (const vs of zCrowdsLo2) for (const c of vs) c.begin();
  // LOD radii shrink with the detail level, like the forest LOD
  const near2 = (CROWD_LOD.zombieNear * detail.lod) ** 2;
  const far2 = (CROWD_LOD.zombieFar * detail.lod) ** 2;
  const cpx = camera.position.x;
  const cpy = camera.position.y;
  const cpz = camera.position.z;
  for (let i = 0; i < Z.n; i++) {
    const type = Z.type[i];
    if (type === 3) continue;
    const x = lerp(Z.px[i], Z.x[i], a);
    const z = lerp(Z.pz[i], Z.z[i], a);
    const mt = Math.max(0, Z.mt[i] - lag);
    if (!inView(x, 1, z, 2.5)) continue;
    const k = i * 3;
    const st = Z.state[i];
    let y = 0;
    if (st === 2 && type === 2) y = -Math.max(0, mt - 2.4) * 0.3;
    const d2 = (x - cpx) ** 2 + cpy * cpy * 0.25 + (z - cpz) ** 2;
    const v = ZGEO[type].length > 1 && Z.vr[i] > 0.5 ? 1 : 0;
    const far = d2 > near2;
    let cr = d2 > far2 ? zCrowdsLo2[type][v] : far ? zCrowdsLo[type][v] : zCrowds[type][v];
    if (!far && cr.n >= cr.max) cr = zCrowdsLo[type][v];
    if (st < 2 || mt < 2.4) blobPush(x, z, ZT[type].rad * 1.5 * Z.sc[i]);
    const yaw = lerpAngle(Z.pyaw[i], Z.yaw[i], a);
    const ph = lerp(Z.pph[i], Z.ph[i], a);
    cr.push(x, y, z, yaw, Z.sc[i], ph, Z.mode[i], mt, Z.vr[i], Z.tint[k], Z.tint[k + 1], Z.tint[k + 2]);
    if (st < 2 && Z.hp[i] < Z.mhp[i] && G.time - Z.hitT[i] < 4)
      hpPush(x, (type === 2 ? 2.3 : 2.0) * Z.sc[i], z, type === 2 ? 1.1 : 0.7, Z.hp[i] / Z.mhp[i]);
  }
  for (const vs of zCrowds) for (const c of vs) c.end();
  for (const vs of zCrowdsLo) for (const c of vs) c.end();
  for (const vs of zCrowdsLo2) for (const c of vs) c.end();
}
