// Procedural Kit models for upgraded sawmills (saw2, saw3) and coastal docks (dock, dock2, dock3).
import type { Kit } from '@wc3dev/kit';
import { xf } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';

/** Pier lantern / brazier position in dock model space (building-models.ts FLAME_MOUNTS). */
export const DOCK_BRAZIER = { x: 1.15, y: 2.05, z: 1.15 } as const;

/** Level 1 timber sawmill shed: shared base for saw2. */
export function sawBaseModel(k: Kit): void {
  k.box('planks', 2.7, 0.12, 2.5, [0, 0.06, -0.15], [0, 0, 0], 0.01);
  for (const x of [-1.2, 1.2])
    for (const z of [-1.2, 0.9]) {
      k.box('wood', 0.17, 2.3, 0.17, [x, 1.2, z], [0, 0, 0], 0.01);
      k.box('rock', 0.3, 0.14, 0.3, [x, 0.07, z], [0, 0, 0], 0.02);
    }
  for (const z of [-1.2, 0.9]) {
    k.box('wood', 2.6, 0.17, 0.17, [0, 2.38, z], [0, 0, 0], 0.01);
    for (const s of [-1, 1]) k.beam('wood', [s * 1.2, 1.85, z], [s * 0.75, 2.33, z], 0.1, 0.1);
  }
  for (const x of [-1.2, 1.2]) k.box('wood', 0.17, 0.17, 2.3, [x, 2.38, -0.15], [0, 0, 0], 0.01);
  k.gable({ w: 2.4, d: 2.1, h: 0.95, y: 2.46, z: -0.15, ry: Math.PI / 2, mat: 'roof', over: 0.3 });
  k.box('wood', 0.5, 0.75, 1.9, [0.35, 0.5, -0.3], [0, 0, 0], 0.015);
  k.put('metal', xf(new THREE.CylinderGeometry(0.42, 0.42, 0.025, 28), [0.35, 0.95, 0.05], [0, 0, Math.PI / 2]));
  k.cyl('metal', 0.06, 0.06, 0.2, [0.35, 0.95, 0.05], [0, 0, Math.PI / 2], 8);
  k.cyl('bark', 0.16, 0.17, 1.4, [0.35, 1.05, -0.55], [Math.PI / 2, 0, 0], 9);
  k.wheel({ p: [0.65, 0.65, -0.95], r: 0.3, ry: Math.PI / 2 });
  k.logs({ p: [-0.75, 0.12, -0.35], n: 4, len: 1.6, r: 0.13, ry: Math.PI / 2 });
  for (let i = 0; i < 5; i++)
    k.box('planks', 0.5, 0.05, 1.5, [-0.85 + (i % 2) * 0.02, 0.15 + i * 0.055, 1.05], [0, 0.02 * (i % 3), 0], 0.004);
  k.cyl('bark', 0.24, 0.27, 0.42, [1.1, 0.21, 1.15], [0, 0, 0], 9);
  k.beam('wood', [1.05, 0.42, 1.15], [0.85, 0.95, 1.2], 0.04, 0.04);
  k.box('metal', 0.04, 0.16, 0.2, [1.1, 0.46, 1.17], [0, 0.2, 0.3], 0.005);
}

/** Level 2 reinforced sawmill: twin circular blades, side timber rack, lantern & taller plank stack. */
export function saw2Model(k: Kit): void {
  sawBaseModel(k);
  k.put('metal', xf(new THREE.CylinderGeometry(0.46, 0.46, 0.03, 24), [0.35, 0.97, -0.55], [0, 0, Math.PI / 2]));
  k.logs({ p: [-1.1, 0.55, -0.35], n: 3, len: 1.5, r: 0.12, ry: Math.PI / 2 });
  k.box('metal', 2.65, 0.08, 0.08, [0, 2.38, 0.96], [0, 0, 0], 0);
  k.lantern({ p: [-1.2, 2.05, 1.05] });
  k.crate({ p: [1.1, 0.12, -1.05], s: 0.36, ry: 0.25 });
}

/** Level 3 steam lumberworks: stone foundation, dual iron saws, brick chimney, log gantry & banner. */
export function saw3Model(k: Kit): void {
  k.foundation({ w: 2.9, d: 2.8, h: 0.42, seed: 11 });
  k.walls({ w: 2.5, d: 2.2, h: 1.9, y: 0.42, mat: 'planks', rail: false });
  k.gable({ w: 2.5, d: 2.2, h: 1.15, y: 2.32, ry: Math.PI / 2, mat: 'roof', end: 'planks', over: 0.32 });
  k.chimney({ p: [0.85, 2.3, -0.65], w: 0.48, h: 2.4 });
  k.box('metal', 0.9, 0.75, 0.65, [0.85, 0.8, -0.65], [0, 0, 0], 0.02);
  for (const z of [-0.25, 0.45])
    k.put('metal', xf(new THREE.CylinderGeometry(0.5, 0.5, 0.035, 24), [0.1, 1.05, z], [0, 0, Math.PI / 2]));
  k.logs({ p: [-1.15, 0.42, 0.95], n: 4, len: 1.6, r: 0.13, ry: 0 });
  k.logs({ p: [-1.15, 0.78, 0.95], n: 3, len: 1.5, r: 0.12, ry: 0 });
  k.wheel({ p: [1.3, 1.1, 0.35], r: 0.42, ry: Math.PI / 2 });
  k.banner({ p: [-1.25, 0.42, -1.15], h: 3.6, w: 0.48, len: 0.9, ry: Math.PI * 0.25 });
}

function dockExtras(k: Kit, lv: 1 | 2 | 3, deckY: number): void {
  if (lv >= 2) {
    k.box('wood', 0.16, 2.4, 0.16, [0.95, deckY + 1.2, 0.35], [0, 0, 0], 0.01);
    k.beam('wood', [0.95, deckY + 2.3, 0.35], [0.05, deckY + 2.75, 1.15], 0.11, 0.11);
    k.beam('burlap', [0.15, deckY + 2.65, 1.05], [0.15, deckY + 1.1, 1.05], 0.03, 0.03);
    k.crate({ p: [0.15, deckY + 0.65, 1.05], s: 0.35, ry: 0.4 });
    k.barrel({ p: [0.75, deckY, -1.15], r: 0.22, h: 0.56 });
  }
  if (lv === 3) {
    k.crenels({ w: 2.9, d: 2.9, y: deckY, h: 0.38, t: 0.22, mat: 'rock', step: 0.65 });
    k.cyl('metal', 0.2, 0.26, 1.55, [0.7, deckY + 0.72, 0.6], [Math.PI / 2 - 0.12, 0.25, 0], 12);
    k.box('wood', 0.55, 0.42, 0.7, [0.7, deckY + 0.3, 0.45], [0, 0.25, 0], 0.01);
    k.banner({ p: [-1.2, deckY, -1.2], h: 3.1, w: 0.52, len: 1.0, ry: Math.PI * 0.75 });
  }
}

/** Coastal fishing pier & trade dock (levels 1–3; level 3 adds a stone seawall bastion & naval cannon). */
export function dockModel(k: Kit, lv: 1 | 2 | 3): void {
  if (lv === 3) {
    k.foundation({ w: 2.9, d: 2.9, h: 0.85, block: 0.6, seed: 19 });
    k.box('planks', 2.75, 0.12, 2.75, [0, 0.9, 0], [0, 0, 0], 0.01);
  } else {
    k.box('planks', 2.85, 0.16, 2.85, [0, 0.36, 0], [0, 0, 0], 0.01);
    for (const x of [-1.25, 0, 1.25])
      for (const z of [-1.25, 1.25]) k.cyl('wood', 0.14, 0.16, 0.72, [x, 0.36, z], [0, 0, 0], 8);
  }
  const deckY = lv === 3 ? 0.96 : 0.44;
  const hw = lv === 1 ? 1.55 : 1.85;
  const hh = lv === 1 ? 1.45 : 1.75;
  const wallMat = lv === 3 ? 'stone' : 'planks';
  k.walls({ w: hw, d: 1.7, h: hh, y: deckY, mat: wallMat });
  k.gable({ w: hw, d: 1.7, h: 0.9, y: deckY + hh, mat: 'roof', end: wallMat, over: 0.26 });
  k.door({ p: [0, deckY, 0.86], w: 0.62, h: 1.15 });
  k.box(
    'wood',
    0.16,
    DOCK_BRAZIER.y - 0.12,
    0.16,
    [DOCK_BRAZIER.x, DOCK_BRAZIER.y / 2, DOCK_BRAZIER.z],
    [0, 0, 0],
    0.01,
  );
  k.cyl('metal', 0.24, 0.14, 0.18, [DOCK_BRAZIER.x, DOCK_BRAZIER.y - 0.06, DOCK_BRAZIER.z], [0, 0, 0], 10);
  k.cyl('glow', 0.18, 0.18, 0.02, [DOCK_BRAZIER.x, DOCK_BRAZIER.y + 0.02, DOCK_BRAZIER.z], [0, 0, 0], 10);
  k.crate({ p: [0.95, deckY, -0.85], s: 0.38, ry: 0.2 });
  k.barrel({ p: [-1.0, deckY, -0.75], r: 0.22, h: 0.56 });
  dockExtras(k, lv, deckY);
}
