// Gate portcullis and ruins are visual only and never enter a snapshot.

import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { hostAsset } from '../legion/assets.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { gBld, N } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { BLD, type Building } from './buildings.ts';
import { gateLift } from './gate-lift.ts';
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

let curtain: THREE.InstancedMesh | undefined;
let bones = 0;
let blocks = 0;
let grille = 0;
export function defensesBegin(): void {
  bones = 0;
  blocks = 0;
  grille = 0;
}
export function defensesEnd(): void {
  if (curtain) showInstances(curtain, bones);
  showInstances(stones, blocks);
  showInstances(bars, grille);
}

function joins(c: number) {
  const b = BLD[gBld[c]];
  return b?.alive && b.seen && (b.def.key === 'D01' || b.def.key === 'D02');
}
// Each wall follows its own neighbours, including remnants after the colony moved to a new court.
function loadCurtain() {
  if (!curtain && BUILDING_ASSETS) {
    const mesh = hostAsset('D01')?.scene.children[0];
    if (mesh instanceof THREE.Mesh) {
      curtain = batch(mesh.geometry, mesh.material, 4096);
      curtain.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(curtain.instanceMatrix.count * 3), 3);
      curtain.castShadow = curtain.receiveShadow = true;
    }
  }
}
// Extend the two adjoining ribs into the gateposts without shifting any collision cells.
function seam(c: number, step: number) {
  const next = BLD[gBld[c + step]];
  if (next?.seen && next.alive && next.def.key === 'D02') return 0.1;
  const prev = BLD[gBld[c - step]];
  return prev?.seen && prev.alive && prev.def.key === 'D02' ? -0.1 : 0;
}
function crossWall(c: number) {
  return (c % N > 0 && joins(c - 1)) || (c % N < N - 1 && joins(c + 1));
}
function wallSlot(b: Building) {
  if (!curtain) return blocks++;
  const hp = b.done ? b.hp / b.mhp : 1;
  const tint = 0.45 + 0.55 * hp;
  curtain.instanceColor?.setXYZ(bones, tint, tint * (0.9 + 0.1 * hp), tint * (0.85 + 0.15 * hp));
  return bones++;
}
function full() {
  return curtain ? bones >= curtain.instanceMatrix.count : blocks >= stones.instanceMatrix.count;
}
function placeSegment(b: Building, wall: THREE.InstancedMesh, vertical: boolean, y: number, h: number) {
  const c = b.cells[0];
  const turn = Math.PI / 2;
  const shift = curtain ? seam(c, vertical ? N : 1) : 0;
  setInstance(
    wall,
    wallSlot(b),
    b.x + (vertical ? 0 : shift),
    y,
    b.z + (vertical ? shift : 0),
    vertical ? turn : 0,
    1 + 2 * Math.abs(shift),
    h,
    1,
  );
}
function wallLoss(b: Building) {
  if (!curtain || !b.done) return 0;
  const f = b.hp / b.mhp;
  return f < 0.35 ? 0.23 : f < 0.65 ? 0.072 : 0;
}
function drawCurtain(b: Building) {
  loadCurtain();
  const wall = curtain ?? stones;
  if (full()) return;
  const c = b.cells[0];
  const across = crossWall(c);
  const up = joins(c - N);
  const down = joins(c + N);
  const y = groundY(b.x, b.z) - wallLoss(b);
  const h = b.done ? 1 : Math.max(0.01, b.prog);
  const turn = Math.PI / 2;
  const vertical = !across && (up || down);
  placeSegment(b, wall, vertical, y, h);
  if (!across || !(up || down) || full()) return;
  const offset = up && down ? 0 : up ? -0.2 : 0.2;
  setInstance(wall, wallSlot(b), b.x, y, b.z + offset, turn, offset ? 0.6 : 1, h, 1);
}
export function drawDefense(b: Building, dt: number): void {
  if (b.def.key === 'gate' || (b.def.key === 'D02' && (!BUILDING_ASSETS || !hostAsset('D02')))) drawGate(b, dt);
  if (b.def.key === 'D01' && inView(b.x, b.z, 3)) {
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
  const h = 1.59 - 1.53 * gateLift(b, dt);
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
