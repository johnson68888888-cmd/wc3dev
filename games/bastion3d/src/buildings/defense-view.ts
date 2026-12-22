// Gate portcullis and ruins are visual only and never enter a snapshot.

import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { colonySite } from '../data/horde-sites.ts';
import { scene } from '../render/render.ts';
import { isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { gBld, N } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import { BLD, type Building } from './buildings.ts';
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

function passage(b: Building) {
  if (b.def.key === 'D02') {
    const n = zGather(b.x, b.z, 3);
    const hits = zHits();
    for (let k = 0; k < n; k++) if (Z.f[hits[k]] === b.f && Z.state[hits[k]] === ZSTATE.active) return true;
    return false;
  }
  for (const s of SOL) if (s.alive && isAlly(b.f, s.f) && (s.x - b.x) ** 2 + (s.z - b.z) ** 2 <= 9) return true;
  return false;
}
function lift(b: Building, dt: number): number {
  let state = lifts.get(b);
  if (!state) {
    state = { until: -1, y: 0 };
    lifts.set(b, state);
  }
  if (passage(b)) state.until = G.time + 1.5;
  const open = state.until > G.time;
  state.y = Math.min(1, Math.max(0, state.y + (open ? 1 : -1) * dt * 4));
  return state.y;
}
function joins(c: number) {
  const b = BLD[gBld[c]];
  return b?.alive && b.seen && (b.def.key === 'D01' || b.def.key === 'D02');
}
// Each wall follows its own neighbours, including remnants after the colony moved to a new court.
function drawCurtain(b: Building) {
  const c = b.cells[0];
  const across = (c % N > 0 && joins(c - 1)) || (c % N < N - 1 && joins(c + 1));
  const up = joins(c - N);
  const down = joins(c + N);
  const y = groundY(b.x, b.z);
  const h = b.done ? 1 : Math.max(0.01, b.prog);
  const turn = Math.PI / 2;
  setInstance(stones, blocks++, b.x, y, b.z, !across && (up || down) ? turn : 0, 1, h, 1);
  if (!across || !(up || down) || blocks >= stones.instanceMatrix.count) return;
  const offset = up && down ? 0 : up ? -0.2 : 0.2;
  setInstance(stones, blocks++, b.x, y, b.z + offset, turn, offset ? 0.6 : 1, h, 1);
}
export function drawDefense(b: Building, dt: number): void {
  if (b.def.key === 'gate' || (b.def.key === 'D02' && colonySite('D02')?.preview === 'gate')) drawGate(b, dt);
  if (b.def.key === 'D01' && colonySite('D01')?.preview === 'swall' && blocks < stones.instanceMatrix.count) {
    drawCurtain(b);
  }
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
