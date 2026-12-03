// zombie horde simulation (structure of arrays), spatial hash, steering, attacks, rendering.
import './fx.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { angDiff, clamp, TAU } from '@wc3dev/core';
import { crowdMat } from './util.js';
import { camera } from './render.js';
import { blockedAt, cellIdx, cx2w, gBld, gBlock, HALF, N } from './world.js';
import { fDist, fNext } from './flow.js';
import { Crowd, FPIV, ZGEO, ZPIV } from './models.js';
import { blobPush, fxBlood, fxDecal, fxDust, hpPush, R, Snd } from './fx.js';
import { bDamage, BLD } from './buildings.js';
import { SOL, uDamage } from './units.js';
import { bossStep, G, onBossDeath } from './game.js';
const MAXZ = 4200;
export const ZT = [
  { name: '行尸', hp: 40, spd: 1.7, dmg: 8, bdmg: 8, atk: 1.3, rad: 0.34, stride: 1.7, sc: [1.02, 1.26] },
  { name: '疾尸', hp: 25, spd: 4.6, dmg: 5, bdmg: 5, atk: 0.8, rad: 0.32, stride: 2.7, sc: [0.98, 1.12] },
  { name: '胖尸', hp: 320, spd: 1.2, dmg: 45, bdmg: 45, atk: 2.0, rad: 0.78, stride: 1.7, sc: [1.05, 1.22] },
  { name: '尸王', hp: 8000, spd: 1.6, dmg: 150, bdmg: 240, atk: 2.4, rad: 1.6, stride: 2.6, sc: [1, 1] },
];
export const Z = {
  n: 0,
  x: new Float32Array(MAXZ),
  z: new Float32Array(MAXZ),
  vx: new Float32Array(MAXZ),
  vz: new Float32Array(MAXZ),
  yaw: new Float32Array(MAXZ),
  hp: new Float32Array(MAXZ),
  mhp: new Float32Array(MAXZ),
  type: new Uint8Array(MAXZ),
  state: new Uint8Array(MAXZ),
  mode: new Uint8Array(MAXZ),
  ph: new Float32Array(MAXZ),
  mt: new Float32Array(MAXZ),
  vr: new Float32Array(MAXZ),
  sc: new Float32Array(MAXZ),
  tint: new Float32Array(MAXZ * 3),
  id: new Int32Array(MAXZ),
  tgt: new Int32Array(MAXZ),
  think: new Float32Array(MAXZ),
  wakeT: new Float32Array(MAXZ),
  hitT: new Float32Array(MAXZ),
  wave: new Uint8Array(MAXZ),
};
const Z_ARR = [
  'x',
  'z',
  'vx',
  'vz',
  'yaw',
  'hp',
  'mhp',
  'type',
  'state',
  'mode',
  'ph',
  'mt',
  'vr',
  'sc',
  'id',
  'tgt',
  'think',
  'wakeT',
  'hitT',
  'wave',
].map((k) => Z[k]);
let zNextId = 1;
export const ZS = { live: 0, active: 0, dormant: 0, byType: [0, 0, 0, 0] }; // counts (updated every frame)
// state: 0 dormant, 1 active, 2 dying.  mode (animation): 0 move, 1 attack, 2 die, 3 idle
export function zSpawn(type, x, z, active = true, wave = 0) {
  if (Z.n >= MAXZ) return -1;
  const i = Z.n++,
    T = ZT[type];
  Z.x[i] = x;
  Z.z[i] = z;
  Z.vx[i] = 0;
  Z.vz[i] = 0;
  Z.yaw[i] = R() * TAU;
  Z.type[i] = type;
  Z.mhp[i] = Z.hp[i] = type === 3 ? T.hp * G.diff : T.hp;
  Z.state[i] = active ? 1 : 0;
  Z.mode[i] = active ? 0 : 3;
  Z.ph[i] = R() * TAU;
  Z.mt[i] = 0;
  Z.vr[i] = R();
  Z.sc[i] = T.sc[0] + R() * (T.sc[1] - T.sc[0]);
  Z.id[i] = zNextId++;
  Z.tgt[i] = -1;
  Z.think[i] = R() * 0.3;
  Z.wakeT[i] = 0;
  Z.hitT[i] = -99;
  Z.wave[i] = wave;
  const k = i * 3,
    v = 0.95 + R() * 0.45;
  if (type === 1) {
    Z.tint[k] = v * 1.15;
    Z.tint[k + 1] = v * 0.92;
    Z.tint[k + 2] = v * 0.9;
  } else if (type === 2) {
    Z.tint[k] = v * 1.05;
    Z.tint[k + 1] = v * 1.1;
    Z.tint[k + 2] = v * 0.85;
  } else {
    const g = R() * 0.25;
    Z.tint[k] = v * (0.95 + g * 0.3);
    Z.tint[k + 1] = v * (1 + g * 0.2);
    Z.tint[k + 2] = v * (0.95 - g * 0.3);
  }
  return i;
}
function zRemove(i) {
  const j = --Z.n;
  if (i === j) return;
  for (const A of Z_ARR) A[i] = A[j];
  Z.tint[i * 3] = Z.tint[j * 3];
  Z.tint[i * 3 + 1] = Z.tint[j * 3 + 1];
  Z.tint[i * 3 + 2] = Z.tint[j * 3 + 2];
}
export function zIndexOf(id) {
  for (let i = 0; i < Z.n; i++) if (Z.id[i] === id) return i;
  return -1;
}

// ---------------------------------------------------------------- spatial hash (2 m cells over the map)
const HC = 2,
  HN = N / HC,
  HNN = HN * HN;
const hStart = new Int32Array(HNN + 1),
  hFill = new Int32Array(HNN),
  hList = new Int32Array(MAXZ),
  hKey = new Int32Array(MAXZ);
const hk = (x, z) => clamp(Math.floor((x + HALF) / HC), 0, HN - 1) + clamp(Math.floor((z + HALF) / HC), 0, HN - 1) * HN;
function hashBuild() {
  hStart.fill(0);
  for (let i = 0; i < Z.n; i++) {
    const k = hk(Z.x[i], Z.z[i]);
    hKey[i] = k;
    hStart[k + 1]++;
  }
  for (let k = 1; k <= HNN; k++) hStart[k] += hStart[k - 1];
  hFill.set(hStart.subarray(0, HNN));
  for (let i = 0; i < Z.n; i++) hList[hFill[hKey[i]]++] = i;
}
// Calls fn(i, d2) for every zombie (any state) whose position is within r of (x,z). Indices may be stale (>= Z.n) after removals.
export function zEach(x, z, r, fn) {
  const x0 = clamp(Math.floor((x - r + HALF) / HC), 0, HN - 1),
    x1 = clamp(Math.floor((x + r + HALF) / HC), 0, HN - 1);
  const z0 = clamp(Math.floor((z - r + HALF) / HC), 0, HN - 1),
    z1 = clamp(Math.floor((z + r + HALF) / HC), 0, HN - 1),
    rr = r * r;
  for (let cz = z0; cz <= z1; cz++)
    for (let cx = x0; cx <= x1; cx++) {
      const k = cz * HN + cx;
      for (let q = hStart[k]; q < hStart[k + 1]; q++) {
        const i = hList[q];
        if (i >= Z.n) continue;
        const dx = Z.x[i] - x,
          dz = Z.z[i] - z,
          d2 = dx * dx + dz * dz;
        if (d2 <= rr) fn(i, d2);
      }
    }
}
// nearest living zombie within range (prefers awake ones by treating dormant as 30% farther)
export function zNearest(x, z, range) {
  return zNearestExcept(x, z, range, -1);
}
export function zNearestExcept(x, z, range, skip) {
  let best = -1,
    bd = Infinity;
  zEach(x, z, range + 1.6, (i, d2) => {
    if (Z.state[i] === 2 || i === skip) return;
    const d = Math.sqrt(d2) - ZT[Z.type[i]].rad;
    if (d > range) return;
    const s = Z.state[i] === 0 ? d * 1.3 + 2 : d;
    if (s < bd) {
      bd = s;
      best = i;
    }
  });
  return best;
}
function zCountNear(x, z, r) {
  let n = 0;
  zEach(x, z, r, (i) => {
    if (Z.state[i] < 2) n++;
  });
  return n;
}

// ---------------------------------------------------------------- damage / waking
function zWake(i) {
  if (Z.state[i] !== 0) return;
  Z.state[i] = 1;
  Z.mode[i] = 0;
  Z.think[i] = 0;
  // alarm the rest of the group (staggered)
  zEach(Z.x[i], Z.z[i], 8, (j) => {
    if (Z.state[j] === 0 && Z.wakeT[j] <= 0) Z.wakeT[j] = 0.25 + R() * 1.2;
  });
  if (R() < 0.3) Snd.groan();
}
export function zDamage(i, dmg, sx, sz) {
  if (i < 0 || i >= Z.n || Z.state[i] === 2) return false;
  Z.hp[i] -= dmg;
  Z.hitT[i] = G.time;
  if (Z.state[i] === 0) zWake(i);
  if (Z.type[i] !== 3) fxBlood(Z.x[i], 1.2 * Z.sc[i], Z.z[i], dmg > 30 ? 6 : 3, 1.5);
  else fxBlood(Z.x[i], 3.2, Z.z[i], 4, 3);
  if (Z.hp[i] <= 0) {
    zKill(i);
    return true;
  }
  return false;
}
export function zDamageArea(x, z, r, dmg) {
  let k = 0;
  zEach(x, z, r + 1.6, (i, d2) => {
    if (Z.state[i] === 2) return;
    if (Math.sqrt(d2) - ZT[Z.type[i]].rad <= r) {
      zDamage(i, dmg, x, z);
      k++;
    }
  });
  return k;
}
export function zKill(i) {
  fxDecal(Z.x[i], Z.z[i], Z.type[i] === 2 ? 2.6 : Z.type[i] === 3 ? 5 : 1.3 + R() * 0.6);
  Z.state[i] = 2;
  Z.mode[i] = 2;
  Z.mt[i] = 0;
  Z.hp[i] = 0;
  G.kills++;
  fxBlood(Z.x[i], 1.0, Z.z[i], Z.type[i] === 2 ? 26 : 10, Z.type[i] === 2 ? 3.5 : 2.2);
  if (Z.type[i] === 2) {
    fxDust(Z.x[i], Z.z[i], 10, 1.5, 0.8);
    Snd.thump(0.5);
  }
  if (Z.type[i] === 3) onBossDeath(i);
}

// ---------------------------------------------------------------- simulation
function soldierNear(x, z, r) {
  const rr = r * r;
  for (const s of SOL) if (s.alive && (s.x - x) ** 2 + (s.z - z) ** 2 < rr) return true;
  return false;
}
function nearestSoldier(x, z, r) {
  let best = -1,
    bd = r * r;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive) continue;
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}
// distance from a point to a cell square
export function distToCell(x, z, c) {
  const cx = cx2w(c % N),
    cz = cx2w((c / N) | 0);
  const dx = Math.max(Math.abs(x - cx) - 0.5, 0),
    dz = Math.max(Math.abs(z - cz) - 0.5, 0);
  return Math.hypot(dx, dz);
}
const Z_SOL_RANGE = 7;
export function zUpdate(dt) {
  hashBuild();
  const t = G.time;
  ZS.live = 0;
  ZS.active = 0;
  ZS.dormant = 0;
  ZS.byType.fill(0);
  for (let i = Z.n - 1; i >= 0; i--) {
    const st = Z.state[i],
      type = Z.type[i],
      T = ZT[type];
    if (st === 2) {
      Z.mt[i] += dt;
      if (Z.mt[i] > (type === 3 ? 6 : 3.4)) zRemove(i);
      continue;
    }
    ZS.live++;
    ZS.byType[type]++;
    if (st === 0) {
      ZS.dormant++;
      Z.mt[i] += dt;
      if (Z.wakeT[i] > 0) {
        Z.wakeT[i] -= dt;
        if (Z.wakeT[i] <= 0) zWake(i);
        continue;
      }
      Z.think[i] -= dt;
      if (Z.think[i] <= 0) {
        Z.think[i] = 0.5 + R() * 0.5;
        const c = cellIdx(Z.x[i], Z.z[i]);
        if ((c >= 0 && fDist[c] < 14) || soldierNear(Z.x[i], Z.z[i], 11)) zWake(i);
      }
      continue;
    }
    ZS.active++;
    if (type === 3) {
      bossStep(i, dt);
      continue;
    }
    const x = Z.x[i],
      z = Z.z[i];
    // --- choose what to do
    Z.think[i] -= dt;
    if (Z.think[i] <= 0) {
      Z.think[i] = 0.25 + R() * 0.25;
      Z.tgt[i] = nearestSoldier(x, z, Z_SOL_RANGE);
    }
    let dx = 0,
      dz = 0,
      atkB = null,
      atkU = null,
      idle = false;
    const tg = Z.tgt[i] >= 0 ? SOL[Z.tgt[i]] : null;
    if (tg && tg.alive) {
      const ex = tg.x - x,
        ez = tg.z - z,
        d = Math.hypot(ex, ez) + 1e-6;
      if (d < T.rad + 0.75) atkU = tg;
      else {
        dx = ex / d;
        dz = ez / d;
      }
      Z.yaw[i] += angDiff(Z.yaw[i], Math.atan2(ex, ez)) * Math.min(1, dt * 8);
    } else {
      Z.tgt[i] = -1;
      const c = cellIdx(x, z);
      if (c < 0) {
        dx = -x;
        dz = -z;
        const d = Math.hypot(dx, dz) + 1e-6;
        dx /= d;
        dz /= d;
      } else if (gBlock[c] === 2) {
        atkB = BLD[gBld[c]];
      } // standing on a building cell (placed on top of it)
      else {
        const nx = fNext[c];
        if (nx < 0) idle = true;
        else if (gBlock[nx] === 2) {
          const b = BLD[gBld[nx]];
          if (distToCell(x, z, nx) < T.rad + 0.3) atkB = b;
          else {
            dx = cx2w(nx % N) - x;
            dz = cx2w((nx / N) | 0) - z;
          }
        } else {
          // aim at the next cell; look one more step ahead to cut zig-zags in open ground
          let tx = cx2w(nx % N),
            tz = cx2w((nx / N) | 0);
          const n2 = fNext[nx];
          if (n2 >= 0 && gBlock[n2] === 0) {
            tx = (tx + cx2w(n2 % N)) * 0.5;
            tz = (tz + cx2w((n2 / N) | 0)) * 0.5;
          }
          dx = tx - x;
          dz = tz - z;
        }
        const d = Math.hypot(dx, dz);
        if (d > 1e-6) {
          dx /= d;
          dz /= d;
        }
      }
      if (atkB) {
        const bx = atkB.x - x,
          bz = atkB.z - z;
        Z.yaw[i] += angDiff(Z.yaw[i], Math.atan2(bx, bz)) * Math.min(1, dt * 8);
      }
    }
    // --- attack
    if (atkB || atkU) {
      if (Z.mode[i] !== 1) {
        Z.mode[i] = 1;
        Z.mt[i] = 0;
      }
      const u0 = (Z.mt[i] / T.atk + Z.vr[i]) % 1;
      Z.mt[i] += dt;
      const u1 = (Z.mt[i] / T.atk + Z.vr[i]) % 1;
      if (u0 < 0.55 && (u1 >= 0.55 || u1 < u0)) {
        if (atkU) uDamage(atkU, T.dmg);
        else if (atkB && atkB.alive) bDamage(atkB, T.bdmg);
      }
      Z.vx[i] *= 0.5;
      Z.vz[i] *= 0.5;
    } else {
      if (Z.mode[i] === 1) {
        Z.mode[i] = 0;
        Z.mt[i] = 0;
      }
      Z.mode[i] = idle ? 3 : 0;
      const sp = idle ? 0 : T.spd,
        a = Math.min(1, dt * 7);
      Z.vx[i] += (dx * sp - Z.vx[i]) * a;
      Z.vz[i] += (dz * sp - Z.vz[i]) * a;
      const v = Math.hypot(Z.vx[i], Z.vz[i]);
      if (v > 0.2) Z.yaw[i] += angDiff(Z.yaw[i], Math.atan2(Z.vx[i], Z.vz[i])) * Math.min(1, dt * 6);
    }
    // --- separation (position based)
    let px = 0,
      pz = 0;
    const rad = T.rad;
    zEach(x, z, rad + 0.8, (j, d2) => {
      if (j === i || Z.state[j] === 2) return;
      const rr = rad + ZT[Z.type[j]].rad;
      if (d2 >= rr * rr) return;
      const d = Math.sqrt(d2) + 1e-4,
        push = ((rr - d) / d) * (Z.type[j] === 3 ? 1 : 0.5);
      px += (x - Z.x[j]) * push;
      pz += (z - Z.z[j]) * push;
    });
    const pl = Math.hypot(px, pz),
      pmax = 3 * dt + 0.02;
    if (pl > pmax) {
      px *= pmax / pl;
      pz *= pmax / pl;
    }
    // --- integrate with sliding collision against blocked cells
    const mx = Z.vx[i] * dt + px,
      mz = Z.vz[i] * dt + pz;
    let nx = x + mx,
      nz = z;
    if (blockedAt(nx + Math.sign(mx) * rad, nz + rad * 0.7) || blockedAt(nx + Math.sign(mx) * rad, nz - rad * 0.7))
      nx = x;
    nz = z + mz;
    if (blockedAt(nx + rad * 0.7, nz + Math.sign(mz) * rad) || blockedAt(nx - rad * 0.7, nz + Math.sign(mz) * rad))
      nz = z;
    // if we ended up inside a blocked cell (building placed on us), step out
    if (blockedAt(nx, nz) && !blockedAt(x, z)) {
      nx = x;
      nz = z;
    }
    const moved = Math.hypot(nx - x, nz - z);
    Z.x[i] = nx;
    Z.z[i] = nz;
    if (Z.mode[i] === 0) Z.ph[i] += (moved * TAU) / T.stride;
    else if (Z.mode[i] === 3) Z.mt[i] += dt;
  }
}

// ---------------------------------------------------------------- rendering
const zMats = [
  crowdMat({ kind: 0, piv: ZPIV, atk: ZT[0].atk, ns: 7, bump: 0.008, rim: [0.06, 0.1, 0.045] }),
  crowdMat({ kind: 2, piv: ZPIV, atk: ZT[1].atk, ns: 7, bump: 0.008, rim: [0.1, 0.065, 0.04] }),
  crowdMat({ kind: 0, piv: FPIV, atk: ZT[2].atk, ns: 4, bump: 0.012, rim: [0.06, 0.11, 0.04] }),
];
const zCrowds = ZGEO.map((vs, t) => vs.map((v) => new Crowd(v.hi, zMats[t], [1000, 800, 400][t])));
// far LOD: low-poly, no shadow casting
const zCrowdsLo = ZGEO.map((vs, t) => vs.map((v) => new Crowd(v.lo, zMats[t], [MAXZ, 2000, 800][t])));
for (const vs of zCrowdsLo) for (const c of vs) c.mesh.castShadow = false;
const Z_LOD2 = 34 * 34;
const _frus = new THREE.Frustum(),
  _pm = new THREE.Matrix4(),
  _sph = new THREE.Sphere();
export function frustumUpdate() {
  _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frus.setFromProjectionMatrix(_pm);
}
export function inView(x, y, z, r) {
  _sph.center.set(x, y, z);
  _sph.radius = r;
  return _frus.intersectsSphere(_sph);
}
export function zRender() {
  for (const vs of zCrowds) for (const c of vs) c.begin();
  for (const vs of zCrowdsLo) for (const c of vs) c.begin();
  const cpx = camera.position.x,
    cpy = camera.position.y,
    cpz = camera.position.z;
  for (let i = 0; i < Z.n; i++) {
    const type = Z.type[i];
    if (type === 3) continue;
    const x = Z.x[i],
      z = Z.z[i];
    if (!inView(x, 1, z, 2.5)) continue;
    const k = i * 3,
      st = Z.state[i];
    let y = 0;
    if (st === 2 && type === 2) y = -Math.max(0, Z.mt[i] - 2.4) * 0.3;
    const far = (x - cpx) ** 2 + cpy * cpy * 0.25 + (z - cpz) ** 2 > Z_LOD2;
    const v = ZGEO[type].length > 1 && Z.vr[i] > 0.5 ? 1 : 0;
    let cr = far ? zCrowdsLo[type][v] : zCrowds[type][v];
    if (!far && cr.n >= cr.max) cr = zCrowdsLo[type][v];
    if (st < 2 || Z.mt[i] < 2.4) blobPush(x, z, ZT[type].rad * 1.5 * Z.sc[i]);
    cr.push(x, y, z, Z.yaw[i], Z.sc[i], Z.ph[i], Z.mode[i], Z.mt[i], Z.vr[i], Z.tint[k], Z.tint[k + 1], Z.tint[k + 2]);
    if (st < 2 && Z.hp[i] < Z.mhp[i] && G.time - Z.hitT[i] < 4)
      hpPush(x, (type === 2 ? 2.3 : 2.0) * Z.sc[i], z, type === 2 ? 1.1 : 0.7, Z.hp[i] / Z.mhp[i]);
  }
  for (const vs of zCrowds) for (const c of vs) c.end();
  for (const vs of zCrowdsLo) for (const c of vs) c.end();
}
