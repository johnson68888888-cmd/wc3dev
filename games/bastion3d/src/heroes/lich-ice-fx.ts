// 3D Glacial Ice & Necromantic VFX pools: erupting ice spires, tumbling crystal shards, rising frost wisps,
// the runeblade cryo cleave arcs, and live 3D Ice Crystal Prisons encasing frozen zombies.
// All meshes join `scene` at module load so warmUp() compiles every shader once (0 late compiles).
import { FxInstances, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { ZT } from '../data/zombies.ts';
import { GLOW } from '../fx/glows.ts';
import { R } from '../fx/particles.ts';
import { inView } from '../render/in-view.ts';
import { prop } from '../render/prop.ts';
import { scene } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import { zFogFrame, zHiddenByFogFast } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { icePrisonGeo, prisonMat, spireMat } from './lich-ice-mats.ts';

const spireShape = (t: number, k: Float32Array): void => {
  const rise = t < 0.12 ? t / 0.12 : 1;
  const pop = rise < 1 ? rise * (1.28 - 0.28 * rise) : 1;
  const melt = t > 0.72 ? (1 - t) / 0.28 : 1;
  k[0] = (0.55 + 0.45 * pop) * (0.4 + 0.6 * melt);
  k[1] = pop * melt;
  k[2] = k[0];
};

const shardShape = (t: number, k: Float32Array): void => {
  const s = Math.sin(Math.min(1, t) * Math.PI);
  k[0] = k[1] = k[2] = 0.35 + 0.85 * s;
};

const icePool = (name: string, size: number, max: number): FxInstances => {
  const { geo, mat } = prop(name, size, true);
  const pool = new FxInstances(geo, spireMat(mat), max, spireShape);
  pool.mesh.receiveShadow = true;
  scene.add(pool.mesh);
  return pool;
};
/** One tall leaning spike, and a low splintered crown of shards. */
const iceSpires = icePool('iceSpire', 1.6, 80);
iceSpires.mesh.castShadow = true; // the crowns are low and many: theirs would double the triangles for little
const iceCrowns = icePool('iceThicket', 1.25, 100);
/** The spike for every third piece; the crowd between them stays low. */
const iceKind = (k: number): FxInstances => (k % 3 ? iceCrowns : iceSpires);

const shardGeo = prop('iceShard', 0.33).geo;
const iceShards = new FxInstances(shardGeo, GLOW.shard, 220, shardShape);
iceShards.mesh.renderOrder = 3;
scene.add(iceShards.mesh);

const frostSlashes = new FxInstances(
  new THREE.RingGeometry(0.65, 1.45, 20, 1, -Math.PI * 0.65, Math.PI * 1.3).rotateX(-Math.PI / 2),
  GLOW.slash,
  12,
);
frostSlashes.mesh.renderOrder = 3;
scene.add(frostSlashes.mesh);

const MAX_FROZEN_CAGES = 64;
const frozenCages = new THREE.InstancedMesh(icePrisonGeo(), prisonMat(), MAX_FROZEN_CAGES);
frozenCages.frustumCulled = false;
frozenCages.renderOrder = 2;
showInstances(frozenCages, 0);
scene.add(frozenCages);

// Flat scratch arrays tracking active frozen zombie ids & positions so thawing/dying prisons burst into flying shards
const prevId = new Int32Array(MAX_FROZEN_CAGES);
const prevX = new Float32Array(MAX_FROZEN_CAGES);
const prevZ = new Float32Array(MAX_FROZEN_CAGES);
let prevCount = 0;
const curId = new Int32Array(MAX_FROZEN_CAGES);
const curX = new Float32Array(MAX_FROZEN_CAGES);
const curZ = new Float32Array(MAX_FROZEN_CAGES);

/** Explosive burst of sparkling faceted cyan-white ice shards (replaces fire sparks on Lich abilities). */
export function fxIceShards(x: number, y: number, z: number, n: number, spd = 4.6, up = 2.8): void {
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const v = (0.35 + R() * 0.75) * spd;
    const sc = 0.55 + R() * 0.95;
    iceShards.fire({
      x: x + (R() - 0.5) * 0.5,
      y: y + R() * 0.4,
      z: z + (R() - 0.5) * 0.5,
      dx: Math.cos(a),
      dy: (R() - 0.5) * 1.4,
      dz: Math.sin(a),
      sx: sc,
      sy: sc,
      sz: sc,
      vx: Math.cos(a) * v,
      vy: up * (0.4 + R() * 0.8),
      vz: Math.sin(a) * v,
      life: 0.45 + R() * 0.42,
    });
  }
}

/** Gently rising icy soul-motes for Death Aura, Raise Dead and Frost Wyrm flight trail. */
export function fxFrostWisps(x: number, y: number, z: number, n: number, spread = 1.6): void {
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const d = Math.sqrt(R()) * spread;
    const sc = 0.4 + R() * 0.55;
    iceShards.fire({
      x: x + Math.cos(a) * d,
      y: y + R() * 0.35,
      z: z + Math.sin(a) * d,
      dx: Math.cos(a),
      dy: 0.6,
      dz: Math.sin(a),
      sx: sc,
      sy: sc * 1.15,
      sz: sc,
      vx: Math.cos(a) * 0.35,
      vy: 1.05 + R() * 0.95,
      vz: Math.sin(a) * 0.35,
      life: 0.65 + R() * 0.55,
    });
  }
}

/** Erupts a dramatic ring of 3D glacial ice spires around (x, z) plus a towering central crystal burst. */
export function fxIceRing(x: number, z: number, r: number, count: number, scale = 1.05, life = 1.35): void {
  const gy = groundY(x, z);
  iceSpires.fire({ x, y: gy, z, dx: 0, dy: 0, dz: 1, sx: scale * 1.35, sy: scale * 1.45, sz: scale * 1.35, life });
  const baseA = R() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const a = baseA + (i / count) * Math.PI * 2 + (R() - 0.5) * 0.25;
    const dist = r * (0.58 + R() * 0.36);
    const sx = x + Math.cos(a) * dist;
    const sz = z + Math.sin(a) * dist;
    const sc = scale * (0.72 + R() * 0.5);
    iceKind(i).fire({
      x: sx,
      y: groundY(sx, sz),
      z: sz,
      dx: Math.cos(a),
      dy: 0,
      dz: Math.sin(a),
      sx: sc,
      sy: sc * (0.85 + R() * 0.45),
      sz: sc,
      life: life * (0.82 + R() * 0.3),
    });
  }
}

/** Ice of `size` at (x, z), leaning `lean` towards `yaw`, standing `life` s: a spike for `k` 0, 3, 6…, else a crown. */
export function fxIceSpike(
  x: number,
  z: number,
  yaw: number,
  lean: number,
  size: number,
  life: number,
  k: number,
): void {
  const tall = size * (1 + 0.5 * R());
  iceKind(k).fire({
    x,
    y: groundY(x, z) - 0.05,
    z,
    dx: Math.sin(yaw),
    dy: -lean,
    dz: Math.cos(yaw),
    sx: size,
    sy: tall,
    sz: size,
    life,
  });
}

/** Localized 3D ice spike burst + the runeblade cryo crescent slash at (x, z). */
export function fxIceBurst(x: number, z: number, scale = 0.88, slash = false): void {
  const y = groundY(x, z);
  const a = R() * Math.PI * 2;
  iceSpires.fire({
    x,
    y,
    z,
    dx: Math.cos(a),
    dy: 0,
    dz: Math.sin(a),
    sx: scale,
    sy: scale * 1.15,
    sz: scale,
    life: 0.95,
  });
  if (slash) {
    frostSlashes.fire({
      x,
      y: y + 1.05,
      z,
      dx: Math.cos(a),
      dy: 0.25,
      dz: Math.sin(a),
      sx: 1.25,
      sy: 1,
      sz: 1.25,
      life: 0.36,
    });
  }
}

function emitShatters(curCount: number): void {
  for (let p = 0; p < prevCount; p++) {
    const id = prevId[p];
    let still = false;
    for (let c = 0; c < curCount; c++) {
      if (curId[c] === id) {
        still = true;
        break;
      }
    }
    if (!still) {
      const x = prevX[p];
      const z = prevZ[p];
      fxIceShards(x, groundY(x, z) + 0.9, z, 8, 4.4, 2.8);
    }
  }
  prevId.set(curId.subarray(0, curCount));
  prevX.set(curX.subarray(0, curCount));
  prevZ.set(curZ.subarray(0, curCount));
  prevCount = curCount;
}

/** Syncs live 3D translucent Ice Crystal Prisons onto every currently frozen zombie in view. */
function syncFrozenCages(): void {
  const arr = frozenCages.instanceMatrix.array as Float32Array;
  const fog = zFogFrame();
  let k = 0;
  for (let i = 0; i < Z.n && k < MAX_FROZEN_CAGES; i++) {
    if (Z.state[i] === ZSTATE.dying || Z.stun[i] <= 0 || Z.slow[i] <= 0) continue;
    const x = Z.x[i];
    const z = Z.z[i];
    if (!inView(x, z, 6) || (fog && zHiddenByFogFast(i))) continue;
    const id = Z.id[i];
    const rad = ZT[Z.type[i]].rad * Z.sc[i];
    const vary = 0.92 + ((id * 37) % 19) * 0.012;
    const sx = Math.max(0.75, rad * 1.65);
    const sy = Math.max(0.85, Z.sc[i] * 1.05 * vary);
    const a = (id * 1.618) % (Math.PI * 2);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const o = k * 16;
    arr[o] = c * sx;
    arr[o + 1] = 0;
    arr[o + 2] = -s * sx;
    arr[o + 3] = 0;
    arr[o + 4] = 0;
    arr[o + 5] = sy;
    arr[o + 6] = 0;
    arr[o + 7] = 0;
    arr[o + 8] = s * sx;
    arr[o + 9] = 0;
    arr[o + 10] = c * sx;
    arr[o + 11] = 0;
    arr[o + 12] = x;
    arr[o + 13] = groundY(x, z);
    arr[o + 14] = z;
    arr[o + 15] = 1;
    curId[k] = id;
    curX[k] = x;
    curZ[k] = z;
    k++;
  }
  emitShatters(k);
  showInstances(frozenCages, k);
}

/** Clears all active ice crystal pools and prisons on new game. */
export function lichIceReset(): void {
  iceSpires.clear();
  iceCrowns.clear();
  iceShards.clear();
  frostSlashes.clear();
  prevCount = 0;
  showInstances(frozenCages, 0);
}

/** Advances all 3D ice FX pools and updates frozen zombie ice cages. */
export function lichIceStep(dt: number): void {
  iceSpires.step(dt);
  iceCrowns.step(dt);
  iceShards.step(dt);
  frostSlashes.step(dt);
  syncFrozenCages();
}
