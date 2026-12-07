// Building flames: one instanced batch of camera-facing quads, embers, and a pool of flickering lights on the nearest.
import { noise3 } from '@wc3dev/core';
import { Flames, jet } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { EMBER } from './data/fx.ts';
import { FLAMES } from './data/view.ts';
import { FX, R } from './particles.ts';
import { camera, scene } from './render.ts';
import { GU } from './uniforms.ts';

const batch = new Flames(GU.uTime, FLAMES.max, FLAMES.w, FLAMES.h);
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
  const L = new THREE.PointLight(FLAMES.color, 0, FLAMES.range, 2);
  scene.add(L);
  return L;
});

/** Adds a flame to `parent`; it is dropped once `parent` leaves the scene (or after removeFlame). */
export function addFlame(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, lit = true): Flame {
  const anchor = new THREE.Object3D();
  anchor.position.set(x, y - FLAMES.sink * s, z);
  parent.add(anchor);
  const f = { anchor, lit, s, seed: R() * 10, took: -1 };
  flames.push(f);
  return f;
}
export function removeFlame(f: Flame): void {
  f.anchor.removeFromParent();
}

/** One unlit flame for this frame only (burning ground), drawn with the batch. */
export function pushFlame(x: number, y: number, z: number, s: number, seed: number): void {
  batch.push(x, y, z, s, seed, camera.position);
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
    L.position.y += FLAMES.lightY * best.s;
    L.distance = FLAMES.range * best.s;
    L.intensity =
      FLAMES.intensity * best.s * (1 - FLAMES.flicker + FLAMES.flicker * noise3(t * FLAMES.flickerHz, best.seed, 0));
  }
}

function embers(s: number): void {
  if (R() >= EMBER.odds) return;
  const a = EMBER.area;
  const y = _wp.y + EMBER.y * s + EMBER.lift;
  jet(FX.embers, _wp.x + (R() - 0.5) * a, y, _wp.z + (R() - 0.5) * a, 0, 1, 0, 1, EMBER.jet);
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
