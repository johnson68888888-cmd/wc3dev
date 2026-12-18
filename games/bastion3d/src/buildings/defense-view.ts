// Gate portcullis and ruins are visual only and never enter a snapshot.
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { scene } from '../render/render.ts';
import { isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { gBld } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import type { Building } from './buildings.ts';
import { wallGeos, wallMeshes } from './wall-models.ts';

function batch(geo: THREE.BufferGeometry, mat: THREE.Material, n: number): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, n);
  showInstances(m, 0);
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
const stones = batch(wallGeos.swall, wallMeshes.swall.material as THREE.Material, 4096);
// Match the wall instance layout so rubble can reuse its pipeline.
stones.instanceColor = new THREE.InstancedBufferAttribute(
  new Float32Array(stones.instanceMatrix.count * 3).fill(0.63),
  3,
);
stones.receiveShadow = true;
const bars = batch(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardNodeMaterial({ color: 0x382a22, metalness: 0.45 }),
  4096,
);

const lifts = new WeakMap<Building, { until: number; y: number }>();
let blocks = 0;
let grille = 0;
export function defensesBegin(): void {
  blocks = 0;
  grille = 0;
}
export function defensesEnd(): void {
  showInstances(stones, blocks);
  showInstances(bars, grille);
}

function lift(b: Building, dt: number): number {
  let state = lifts.get(b);
  if (!state) {
    state = { until: -1, y: 0 };
    lifts.set(b, state);
  }
  for (const s of SOL) {
    if (s.alive && isAlly(b.f, s.f) && (s.x - b.x) ** 2 + (s.z - b.z) ** 2 <= 9) {
      state.until = G.time + 1.5;
      break;
    }
  }
  const open = state.until > G.time;
  state.y = Math.min(1, Math.max(0, state.y + (open ? 1 : -1) * dt * 4));
  return state.y;
}
export function drawDefense(b: Building, dt: number): void {
  if (b.def.key === 'gate') drawGate(b, dt);
}
function drawGate(b: Building, dt: number): void {
  if (!b.seen || blocks + 3 > stones.instanceMatrix.count) return;
  const v = b.def.w === 1;
  const yaw = v ? Math.PI / 2 : 0;
  const y = groundY(b.x, b.z);
  if (!b.alive) {
    rubble(b, v, y, yaw);
    return;
  }
  if (b.done) drawBars(b, v, yaw, y, dt);
}
function drawBars(b: Building, v: boolean, yaw: number, base: number, dt: number): void {
  if (grille + 9 > bars.instanceMatrix.count) return;
  const h = 1.59 - 1.53 * lift(b, dt);
  for (let j = -3; j <= 3; j++) {
    const k = j * 0.225;
    setInstance(bars, grille++, b.x + (v ? 0 : k), base + 1.59 - h / 2, b.z + (v ? k : 0), yaw, 0.082, h, 0.11);
  }
  for (const t of [0.22, 0.78]) setInstance(bars, grille++, b.x, base + 1.59 - h * t, b.z, yaw, 1.58, 0.105, 0.14);
}

function rubble(b: Building, v: boolean, y: number, yaw: number): void {
  if (b.cells.some((c) => gBld[c] >= 0)) return;
  for (let k = -1; k <= 1; k++) setInstance(stones, blocks++, b.x + (v ? 0 : k), y, b.z + (v ? k : 0), yaw, 1, 0.18, 1);
  return;
}
