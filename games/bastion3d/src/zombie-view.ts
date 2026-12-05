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
const allCrowds = [zCrowds, zCrowdsLo, zCrowdsLo2].flat(2);
/** Per-frame view numbers shared by the per-zombie draw (no closure per frame). */
const fv = { a: 1, lag: 0, near2: 0, far2: 0, cx: 0, cy2: 0, cz: 0 };

/** `a` = loop.alpha: 0 shows the previous step, 1 the current one; timers lag by the same amount. */
export function zRender(a: number): void {
  fv.a = a;
  fv.lag = (1 - a) / SIM_HZ;
  // LOD radii shrink with the detail level, like the forest LOD
  fv.near2 = (CROWD_LOD.zombieNear * detail.lod) ** 2;
  fv.far2 = (CROWD_LOD.zombieFar * detail.lod) ** 2;
  fv.cx = camera.position.x;
  fv.cy2 = camera.position.y ** 2 * 0.25;
  fv.cz = camera.position.z;
  for (const c of allCrowds) c.begin();
  for (let i = 0; i < Z.n; i++) if (Z.type[i] !== 3) zDraw(i);
  for (const c of allCrowds) c.end();
}

/** Near crowd while it has room, then far, then distant, by (height-weighted) distance to the camera. */
function pickCrowd(type: number, v: number, d2: number): Crowd {
  if (d2 > fv.far2) return zCrowdsLo2[type][v];
  const near = zCrowds[type][v];
  return d2 > fv.near2 || near.n >= near.max ? zCrowdsLo[type][v] : near;
}

function zDraw(i: number): void {
  const a = fv.a;
  const type = Z.type[i];
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  if (!inView(x, 1, z, 2.5)) return;
  const mt = Math.max(0, Z.mt[i] - fv.lag);
  const dead = Z.state[i] === 2;
  // big corpses sink into the ground after lying a while
  const y = dead && type === 2 ? -Math.max(0, mt - 2.4) * 0.3 : 0;
  const d2 = (x - fv.cx) ** 2 + fv.cy2 + (z - fv.cz) ** 2;
  const cr = pickCrowd(type, ZGEO[type].length > 1 && Z.vr[i] > 0.5 ? 1 : 0, d2);
  if (!dead || mt < 2.4) blobPush(x, z, ZT[type].rad * 1.5 * Z.sc[i]);
  const yaw = lerpAngle(Z.pyaw[i], Z.yaw[i], a);
  const ph = lerp(Z.pph[i], Z.ph[i], a);
  const k = i * 3;
  cr.push(x, y, z, yaw, Z.sc[i], ph, Z.mode[i], mt, Z.vr[i], Z.tint[k], Z.tint[k + 1], Z.tint[k + 2]);
  if (!dead && Z.hp[i] < Z.mhp[i] && G.time - Z.hitT[i] < 4)
    hpPush(x, (type === 2 ? 2.3 : 2.0) * Z.sc[i], z, type === 2 ? 1.1 : 0.7, Z.hp[i] / Z.mhp[i]);
}
