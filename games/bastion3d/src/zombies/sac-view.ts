// Batched throat and back growths for wave variants.
import type { Crowd } from '@wc3dev/figure';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { BREAKER } from '../data/breaker.ts';
import { SPITTER, ZRANK } from '../data/zombies.ts';
import { scene } from '../render/render.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { Z } from './zombies.ts';

const sacs = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1, 1),
  new THREE.MeshStandardNodeMaterial({ color: 0x751626, emissive: 0x921608, roughness: 0.35, flatShading: true }),
  BREAKER.max * 3 + SPITTER.max,
);
sacs.frustumCulled = false;
scene.add(sacs);
let sacCount = 0;
export function resetSacs(): void {
  sacCount = 0;
}
export function flushSacs(): void {
  showInstances(sacs, sacCount);
}
export function drawSacs(i: number, m: Crowd['next'], dead: boolean): void {
  if (dead) return;
  const { x, y, z } = m;
  if (Z.rank[i] === ZRANK.spitter && sacCount < sacs.instanceMatrix.count) {
    const k =
      m.s *
      (Z.mode[i] === ANIM.attack
        ? Math.sin(Math.min(1, ((Z.mt[i] % SPITTER.atk) / SPITTER.atk) * 1.8) * Math.PI) * 0.08 + 0.13
        : 0.13);
    setInstance(
      sacs,
      sacCount++,
      x + 0.31 * m.s * Math.sin(m.yaw),
      y + 1.25 * m.s,
      z + 0.31 * m.s * Math.cos(m.yaw),
      m.yaw,
      k,
      k * 1.2,
      k,
    );
  }
  drawBreaker(i, x, y, z, m.yaw);
}
function drawBreaker(i: number, x: number, y: number, z: number, yaw: number) {
  if (Z.rank[i] === ZRANK.breaker && sacCount + 3 <= sacs.instanceMatrix.count) {
    for (let k = -1; k <= 1; k++) {
      const t = yaw + Math.PI + k * 0.98;
      setInstance(
        sacs,
        sacCount++,
        x + 0.54 * Math.sin(t),
        y + 1.77 - Math.abs(k) * 0.16,
        z + 0.54 * Math.cos(t),
        t,
        k ? 0.15 : 0.24,
        k ? 0.21 : 0.3,
        k ? 0.14 : 0.19,
      );
    }
  }
}
