// Building flames: one instanced batch of camera-facing quads, embers, a pool of flickering lights on the nearest, and
// a ground light pool under every lit flame (light-pool.ts).
import { noise3 } from '@wc3dev/core';
import { Flames, jet } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { EMBER } from '../data/fx.ts';
import { FLAMES } from '../data/view.ts';
import { FX, R } from '../fx/particles.ts';
import { camera, scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { nightLook } from '../weather/night-view.ts';
import { crowdShares } from './flame-crowd.ts';
import { poolBegin, poolEnd, poolPush, poolRadius } from './light-pool.ts';

const batch = new Flames(GU.uTime, FLAMES.max, FLAMES.w, FLAMES.h);
scene.add(batch.mesh);

export interface Flame {
  /** Empty node at the flame's base: follows its building, leaves the scene with it. */
  anchor: THREE.Object3D;
  /** Lights the ground (light-pool.ts); gets a pool light when it is among the nearest lit flames. */
  lit: boolean;
  /** Half-width in metres for broad hearths sharing a single light and ember stream. */
  spread?: number;
  s: number;
  seed: number;
  /** Set by removeFlame / release (dispose event): dropped on the next stepFlames. */
  removed: boolean;
}
const flames: Flame[] = [];
/** Per flame i (order of `flames`): world xyz at [3i..]; parent local transform (pos, quat, scale) at [10i..]. */
let wpos = new Float64Array(64 * 3);
let sig = new Float64Array(64 * 10);
/** The ground pools need rewriting: a flame came, went or moved. */
let poolDirty = true;
const lights = Array.from({ length: FLAMES.lights }, () => {
  const L = new THREE.PointLight(FLAMES.color, 0, FLAMES.range, 1.5);
  scene.add(L);
  return L;
});

/**
 * Adds a flame to `parent`; it is dropped after removeFlame or once `parent` is released (`release` from
 * @wc3dev/render). `parent` must sit directly in the scene (or under static ancestors): its world matrix is
 * refreshed only when its own position / rotation / scale change.
 */
export function addFlame(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, lit = true): Flame {
  const anchor = new THREE.Object3D();
  anchor.position.set(x, y - FLAMES.sink * s, z);
  parent.add(anchor);
  const f: Flame = { anchor, lit, s, seed: R() * 10, removed: false };
  anchor.addEventListener('dispose', () => {
    f.removed = true;
  });
  grow(flames.length + 1);
  sig.fill(Number.NaN, flames.length * 10, flames.length * 10 + 10); // NaN never matches: first step computes it
  flames.push(f);
  poolDirty = true;
  return f;
}
export function removeFlame(f: Flame): void {
  f.removed = true;
  f.anchor.removeFromParent();
}

/** One unlit flame for this frame only (burning ground), drawn with the batch. */
export function pushFlame(x: number, y: number, z: number, s: number, seed: number): void {
  batch.push(x, y, z, s, seed, camera.position);
}

const _wp = new THREE.Vector3();
const _v = new THREE.Vector3();

function grow(n: number): void {
  if (n * 3 <= wpos.length) return;
  const w = new Float64Array(wpos.length * 2);
  w.set(wpos);
  wpos = w;
  const g = new Float64Array(sig.length * 2);
  g.set(sig);
  sig = g;
}

/** Recomputes flame i's world position when its parent's local transform differs from the cached one. */
function refresh(i: number, f: Flame): void {
  const p = f.anchor.parent;
  if (!p) return;
  const o = i * 10;
  const { position: t, quaternion: q, scale: c } = p;
  if (
    sig[o] === t.x &&
    sig[o + 1] === t.y &&
    sig[o + 2] === t.z &&
    sig[o + 3] === q.x &&
    sig[o + 4] === q.y &&
    sig[o + 5] === q.z &&
    sig[o + 6] === q.w &&
    sig[o + 7] === c.x &&
    sig[o + 8] === c.y &&
    sig[o + 9] === c.z
  )
    return;
  sig.set([t.x, t.y, t.z, q.x, q.y, q.z, q.w, c.x, c.y, c.z], o);
  poolDirty = true;
  p.updateWorldMatrix(true, false);
  _v.copy(f.anchor.position).applyMatrix4(p.matrixWorld);
  wpos[i * 3] = _v.x;
  wpos[i * 3 + 1] = _v.y;
  wpos[i * 3 + 2] = _v.z;
}

/** Candidates for the pool lights: the nearest lit flames, a few per light (placeLights spaces them out). */
const pick = new Int32Array(FLAMES.lights * FLAMES.candidates);
const pickD = new Float64Array(FLAMES.lights * FLAMES.candidates);
let picked = 0;
/** Keeps the nearest lit flames sorted by distance; ties keep insertion order. */
function consider(i: number, d: number): void {
  if (picked === pick.length && d >= pickD[picked - 1]) return;
  let k = picked < pick.length ? picked++ : picked - 1;
  while (k > 0 && pickD[k - 1] > d) {
    pick[k] = pick[k - 1];
    pickD[k] = pickD[k - 1];
    k--;
  }
  pick[k] = i;
  pickD[k] = d;
}

/** Candidates (indices into pick) that got a light, nearest first. */
const lit = new Int32Array(FLAMES.lights);
/** Picks the nearest candidates at least FLAMES.gap m apart, so a cluster of fires holds one light, not all of them;
 *  returns how many. */
function spaced(): number {
  let n = 0;
  const g2 = FLAMES.gap * FLAMES.gap;
  for (let k = 0; k < picked && n < lit.length; k++) {
    const i = pick[k];
    let near = false;
    for (let m = 0; m < n && !near; m++) {
      const j = pick[lit[m]];
      near = (wpos[i * 3] - wpos[j * 3]) ** 2 + (wpos[i * 3 + 2] - wpos[j * 3 + 2]) ** 2 < g2;
    }
    if (!near) lit[n++] = k;
  }
  return n;
}

/** Lend the most distant slots for one frame without changing the light count or recompiling the scene. */
export function borrowFirelight(source: THREE.PointLight, slot: number): void {
  const light = lights[lights.length - 1 - slot];
  light.position.copy(source.position);
  light.color.copy(source.color);
  light.distance = source.distance;
  light.intensity = source.intensity;
  light.decay = source.decay;
}

/** Gives each pool light to one of the nearest spaced-out lit flames (single pass over the cached positions). */
function placeLights(t: number): void {
  const tod = FLAMES.dayScale + (1 - FLAMES.dayScale) * nightLook();
  const n = spaced();
  for (let k = 0; k < lights.length; k++) {
    const L = lights[k];
    if (k >= n) {
      L.intensity = 0;
      continue;
    }
    L.color.setHex(FLAMES.color);
    L.decay = 1.5;
    const i = pick[lit[k]];
    const f = flames[i];
    L.position.set(wpos[i * 3], wpos[i * 3 + 1] + FLAMES.lightY * f.s, wpos[i * 3 + 2]);
    L.distance = FLAMES.range * f.s;
    L.intensity =
      FLAMES.intensity * tod * f.s * (1 - FLAMES.flicker + FLAMES.flicker * noise3(t * FLAMES.flickerHz, f.seed, 0));
  }
}

function embers(s: number): void {
  if (R() >= EMBER.odds) return;
  const a = EMBER.area;
  const y = _wp.y + EMBER.y * s + EMBER.lift;
  jet(FX.embers, _wp.x + (R() - 0.5) * a, y, _wp.z + (R() - 0.5) * a, 0, 1, 0, 1, EMBER.jet);
}

/** Per frame: drops removed flames, draws the rest facing the camera, sheds embers, moves the light pool, rewrites
 *  the ground pools when the flames changed. */
export function stepFlames(): void {
  const cam = camera.position;
  const t = GU.uTime.value;
  picked = 0;
  let w = 0;
  for (let i = 0; i < flames.length; i++) {
    const f = flames[i];
    if (f.removed) {
      poolDirty = true;
      continue;
    }
    if (w !== i) {
      wpos.copyWithin(w * 3, i * 3, i * 3 + 3);
      sig.copyWithin(w * 10, i * 10, i * 10 + 10);
      flames[w] = f;
    }
    refresh(w, f);
    const x = wpos[w * 3];
    const y = wpos[w * 3 + 1];
    const z = wpos[w * 3 + 2];
    _wp.set(x, y, z);
    batch.push(x, y, z, f.s, f.seed, cam, f.spread ? 0.31 : 1);
    embers(f.s);
    if (f.lit) {
      const d = (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2;
      consider(w, d);
      if (f.spread && d < FLAMES.hearthRange ** 2) {
        batch.push(x - f.spread, y, z + f.spread * 0.36, f.s * 0.61, f.seed + 1.1, cam, 0.04);
        batch.push(x + f.spread, y, z - f.spread * 0.36, f.s * 0.73, f.seed + 3.2, cam, 0.08);
      }
    }
    w++;
  }
  flames.length = w;
  batch.end();
  placeLights(t);
  if (poolDirty) pools();
}

/** Rewrites the ground pools: one per lit flame, crowded ones sharing their light (flame-crowd.ts). */
function pools(): void {
  poolDirty = false;
  poolBegin();
  const on: number[] = [];
  for (let i = 0; i < flames.length; i++) if (flames[i].lit) on.push(i);
  const xz = new Float64Array(on.length * 3);
  on.forEach((i, k) => {
    xz[k * 3] = wpos[i * 3];
    xz[k * 3 + 2] = wpos[i * 3 + 2];
  });
  const share = crowdShares(xz, 3, on.length, (k) => poolRadius(flames[on[k]].s));
  on.forEach((i, k) => {
    poolPush(wpos[i * 3], wpos[i * 3 + 2], flames[i].s, share[k]);
  });
  poolEnd();
}
