// Building flames: shared billboard geometry, embers, and a fixed pool of flickering lights on the nearest flames.
import { noise3 } from '@wc3dev/core';
import { flameMat, release } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { FLAMES } from './data/view.ts';
import { emit, FX, R } from './particles.ts';
import { camera, scene } from './render.ts';
import { GU } from './uniforms.ts';

const FLAME_MAT = flameMat(GU.uTime);
/** Unit flame quad shared by every flame (scaled per flame): nothing to dispose when a flame goes. */
const FLAME_GEO = new THREE.PlaneGeometry(0.6, 1.0);

export interface Flame {
  mesh: THREE.Mesh;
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
  const mesh = new THREE.Mesh(FLAME_GEO, FLAME_MAT);
  mesh.scale.setScalar(s);
  mesh.position.set(x, y + 0.45 * s, z);
  parent.add(mesh);
  const f = { mesh, lit, s, seed: R() * 10, took: -1 };
  flames.push(f);
  return f;
}
export function removeFlame(f: Flame): void {
  f.mesh.removeFromParent();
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
    let bd = Infinity;
    for (const f of flames) {
      if (!f.lit || f.took === frame) continue;
      const d = f.mesh.getWorldPosition(_wp).distanceToSquared(camera.position);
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
    best.mesh.getWorldPosition(L.position);
    L.position.y += 0.05 * best.s;
    L.distance = FLAMES.range * best.s;
    L.intensity = FLAMES.intensity * best.s * (0.8 + 0.2 * noise3(t * 7, best.seed, 0));
  }
}

function embers(): void {
  if (R() >= 0.08) return;
  emit(
    FX.embers,
    _wp.x + (R() - 0.5) * 0.3,
    _wp.y + 0.3,
    _wp.z + (R() - 0.5) * 0.3,
    (R() - 0.5) * 0.5,
    1 + R() * 1.4,
    (R() - 0.5) * 0.5,
    1.5 + R() * 2,
    0.04 + R() * 0.04,
  );
}

/** Per frame: drops detached flames, turns the rest to the camera, sheds embers, moves the light pool. */
export function stepFlames(): void {
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i] as Flame;
    const parent = f.mesh.parent;
    if (!parent || !inScene(f.mesh)) {
      release(f.mesh);
      flames.splice(i, 1);
      continue;
    }
    f.mesh.getWorldPosition(_wp);
    f.mesh.rotation.y = Math.atan2(camera.position.x - _wp.x, camera.position.z - _wp.z) - parent.rotation.y;
    embers();
  }
  placeLights(GU.uTime.value);
}
