// Soldier torches (view only): at night the soldiers nearest the camera look-at get a warm ground pool (light-pool.ts)
// and the nearest few a flame-coloured point light. Nothing is pushed by day.
import { lerp } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { TORCH } from '../data/torch.ts';
import { FLAMES } from '../data/view.ts';
import { torchBegin, torchEnd, torchPush } from '../fire/light-pool.ts';
import { scene } from '../render/render.ts';
import { groundY } from '../world/heights.ts';

/** What the torch pick reads of a soldier. */
export interface Torchbearer {
  alive: boolean;
  x: number;
  z: number;
  px: number;
  pz: number;
}

/** Inserts candidate `i` at distance `d` into the sorted nearest list (idx / dist, `count` filled, capacity
 *  idx.length); ties keep insertion order. Returns the new count. */
export function nearestInsert(idx: Int32Array, dist: Float64Array, count: number, i: number, d: number): number {
  const cap = idx.length;
  if (count === cap && d >= dist[count - 1]) return count;
  const next = Math.min(count + 1, cap);
  let k = next - 1;
  while (k > 0 && dist[k - 1] > d) {
    idx[k] = idx[k - 1];
    dist[k] = dist[k - 1];
    k--;
  }
  idx[k] = i;
  dist[k] = d;
  return next;
}

const lights = Array.from({ length: TORCH.lights }, () => {
  const L = new THREE.PointLight(FLAMES.color, 0, TORCH.range, 2);
  scene.add(L);
  return L;
});
const pick = new Int32Array(TORCH.max);
const pickD = new Float64Array(TORCH.max);
const reach2 = TORCH.reach * TORCH.reach;
let on = false;

/** Per frame: soldiers `sol` (positions blended by `a`) near (lx, lz) carry torches at night look `k` (0 day .. 1). */
export function torchFrame(sol: readonly Torchbearer[], a: number, lx: number, lz: number, k: number): void {
  if (k <= 0) {
    if (!on) return;
    on = false;
    torchBegin();
    torchEnd();
    for (const L of lights) L.intensity = 0;
    return;
  }
  on = true;
  let count = 0;
  for (let i = 0; i < sol.length; i++) {
    const s = sol[i];
    if (!s.alive) continue;
    const dx = lerp(s.px, s.x, a) - lx;
    const dz = lerp(s.pz, s.z, a) - lz;
    const d = dx * dx + dz * dz;
    if (d <= reach2) count = nearestInsert(pick, pickD, count, i, d);
  }
  torchBegin();
  for (let j = 0; j < count; j++) {
    const s = sol[pick[j]];
    const x = lerp(s.px, s.x, a);
    const z = lerp(s.pz, s.z, a);
    torchPush(x, z, TORCH.size);
    if (j < lights.length) {
      lights[j].position.set(x, groundY(x, z) + TORCH.lightY, z);
      lights[j].intensity = TORCH.intensity * k;
    }
  }
  for (let j = count; j < lights.length; j++) lights[j].intensity = 0;
  torchEnd();
}
