// Building flames: one instanced batch of camera-facing quads, embers, and a pool of flickering lights on the nearest.
import { noise3 } from '@wc3dev/core';
import { Flames } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { FLAMES } from './data/view.ts';
import { emit, FX, R } from './particles.ts';
import { camera, scene } from './render.ts';
import { GU } from './uniforms.ts';

const batch = new Flames(GU.uTime, FLAMES.max, 0.6, 1.0);
scene.add(batch.mesh);

export interface Flame {
  /** Empty node at the flame's base: follows its building, leaves the scene with it. */
  anchor: THREE.Object3D;
  /** Gets a pool light when it is among the nearest lit flames. */
  lit: boolean;
  s: number;
  seed: number;
  /** Scratch: frame stamp of the last light assignment. */
  took: number;
}
const flames: Flame[] = [];
const lights = Array.from({ length: FLAMES.lights }, () => {
  const L = new THREE.PointLight(0xff7a2e, 0, FLAMES.range, 2);
  scene.add(L);
  return L;
});

/** Adds a flame to `parent`; it is dropped once `parent` leaves the scene (or after removeFlame). */
export function addFlame(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, lit = true): Flame {
  const anchor = new THREE.Object3D();
  anchor.position.set(x, y - 0.05 * s, z);
  parent.add(anchor);
  const f = { anchor, lit, s, seed: R() * 10, took: -1 };
  flames.push(f);
  return f;
}
export function removeFlame(f: Flame): void {
  f.anchor.removeFromParent();
}

function inScene(o: THREE.Object3D): boolean {
  for (let p = o.parent; p; p = p.parent) if (p === scene) return true;
  return false;
}

const _wp = new THREE.Vector3();
let frame = 0;
/** Gives each pool light to the nearest lit flame not taken yet (O(lights × flames), a few dozen flames). */
function placeLights(t: number): void {
  frame++;
  for (const L of lights) {
    let best: Flame | null = null;
    let bd = Number.POSITIVE_INFINITY;
    for (const f of flames) {
      if (!f.lit || f.took === frame) continue;
      const d = f.anchor.getWorldPosition(_wp).distanceToSquared(camera.position);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    if (!best) {
      L.intensity = 0;
      continue;
    }
    best.took = frame;
    best.anchor.getWorldPosition(L.position);
    L.position.y += 0.55 * best.s;
    L.distance = FLAMES.range * best.s;
    L.intensity = FLAMES.intensity * best.s * (0.8 + 0.2 * noise3(t * 7, best.seed, 0));
  }
}

function embers(s: number): void {
  if (R() >= 0.08) return;
  emit(
    FX.embers,
    _wp.x + (R() - 0.5) * 0.3,
    _wp.y + 0.5 * s + 0.3,
    _wp.z + (R() - 0.5) * 0.3,
    (R() - 0.5) * 0.5,
    1 + R() * 1.4,
    (R() - 0.5) * 0.5,
    1.5 + R() * 2,
    0.04 + R() * 0.04,
  );
}

/** Per frame: drops detached flames, draws the rest facing the camera, sheds embers, moves the light pool. */
export function stepFlames(): void {
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i];
    if (!inScene(f.anchor)) {
      flames.splice(i, 1);
      continue;
    }
    f.anchor.getWorldPosition(_wp);
    batch.push(_wp.x, _wp.y, _wp.z, f.s, f.seed, camera.position);
    embers(f.s);
  }
  batch.end();
  placeLights(GU.uTime.value);
}
