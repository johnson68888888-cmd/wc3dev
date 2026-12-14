// Arrow tower model by level (timber frame, platform and roof, level 2 / 3 extras) and the lookout on the same frame.
import type { Kit } from '@wc3dev/kit';
import { xf } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';

/** The bowl on the parapet corner (every level), model space m; building-models.ts puts its flame there. */
export const TOWER_BRAZIER = { x: 0.75, y: 5.55, z: 0.75 } as const;

/** Legs, ring beams, X braces and ladder. */
function towerFrame(k: Kit, lvl: number): void {
  // lvl 2: stone plinth, iron-banded parapet, shields; lvl 3: + tiled roof, finial, second banner, braziers
  if (lvl >= 2) k.foundation({ w: 2.25, d: 2.25, h: 0.65, block: 0.5, seed: 12 });
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      if (lvl < 2) k.box('rock', 0.42, 0.3, 0.42, [x * 0.78, 0.15, z * 0.78], [0, 0, 0], 0.04);
      k.beam('wood', [x * 0.78, 0.2, z * 0.78], [x * 0.66, 4.55, z * 0.66], 0.2, 0.2);
    }
  // horizontal rings and X braces between levels
  const lv = [0.5, 2.5, 4.4];
  const at = (y: number, s = 0): number => 0.78 - (0.12 * (y - 0.2)) / 4.35 + s;
  for (const y of lv)
    for (const s of [-1, 1]) {
      const a = at(y);
      k.beam('wood', [-a, y, s * a], [a, y, s * a], 0.12, 0.12);
      k.beam('wood', [s * a, y, -a], [s * a, y, a], 0.12, 0.12);
    }
  for (let i = 0; i < 2; i++) {
    const y0 = lv[i];
    const y1 = lv[i + 1];
    const a0 = at(y0);
    const a1 = at(y1);
    for (const s of [-1, 1]) {
      k.beam('wood', [-a0, y0, s * a0], [a1, y1, s * a1], 0.08, 0.08);
      k.beam('wood', [a0, y0, s * a0], [-a1, y1, s * a1], 0.08, 0.08);
      k.beam('wood', [s * a0, y0, -a0], [s * a1, y1, a1], 0.08, 0.08);
      k.beam('wood', [s * a0, y0, a0], [s * a1, y1, -a1], 0.08, 0.08);
    }
  }
  k.ladder({ p: [0.0, 0, 1.0], h: 4.55, lean: 0.075 });
}
/** Platform with plank parapet, corner posts, roof, bell and banner. */
function towerTop(k: Kit, lvl: number): void {
  k.box('planks', 2.0, 0.14, 2.0, [0, 4.6, 0], [0, 0, 0], 0.01);
  for (const s of [-1, 1]) {
    k.box('planks', 2.0, 0.7, 0.07, [0, 5.0, s * 0.96], [0, 0, 0], 0.012);
    k.box('planks', 0.07, 0.7, 2.0, [s * 0.96, 5.0, 0], [0, 0, 0], 0.012);
    k.box('wood', 2.1, 0.08, 0.12, [0, 5.38, s * 0.97], [0, 0, 0], 0);
    k.box('wood', 0.12, 0.08, 2.1, [s * 0.97, 5.38, 0], [0, 0, 0], 0);
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.box('wood', 0.12, 2.15, 0.12, [x * 0.9, 5.72, z * 0.9], [0, 0, 0], 0.008);
  k.hip({ w: 1.9, h: lvl >= 3 ? 1.35 : 1.15, y: 6.72, mat: lvl >= 3 ? 'roof' : 'thatch', over: 0.24, thick: 0.15 });
  k.cyl('metal', 0.15, 0.09, 0.16, [TOWER_BRAZIER.x, TOWER_BRAZIER.y, TOWER_BRAZIER.z], [0, 0, 0], 8);
  k.banner({ p: [-0.9, 6.68, -0.9], h: 1.6, w: 0.38, len: 0.6, ry: Math.PI * 0.75 });
}
/** Level 2: iron bands and round shields hung on the parapet, two per side. */
function towerIron(k: Kit): void {
  for (const s of [-1, 1])
    for (const y of [4.75, 5.25]) {
      k.box('metal', 2.06, 0.05, 0.03, [0, y, s * 1.0], [0, 0, 0], 0);
      k.box('metal', 0.03, 0.05, 2.06, [s * 1.0, y, 0], [0, 0, 0], 0);
    }
  for (let i = 0; i < 4; i++)
    for (const o of [-0.45, 0.45]) {
      const a = (i * Math.PI) / 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const p: [number, number, number] = [sa * 1.03 + ca * o, 5.0, ca * 1.03 - sa * o];
      k.cyl('wood', 0.2, 0.2, 0.04, p, Math.abs(ca) > 0.5 ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2], 12);
      k.put('metal', xf(new THREE.SphereGeometry(0.05, 8, 6), [p[0] + sa * 0.03, p[1], p[2] + ca * 0.03]));
    }
}
/** Level 3: finial, second banner, braziers. */
function towerCrown(k: Kit): void {
  k.cone('metal', 0.07, 0.7, [0, 8.42, 0], 6);
  k.put('metal', xf(new THREE.SphereGeometry(0.09, 8, 6), [0, 8.12, 0]));
  k.banner({ p: [0.9, 6.68, 0.9], h: 1.6, w: 0.38, len: 0.6, ry: -Math.PI * 0.25 });
  for (const s of [-1, 1]) {
    k.box('rock', 0.36, 0.5, 0.36, [s * 1.35, 0.25, 1.35], [0, 0, 0], 0.03);
    k.cyl('metal', 0.26, 0.14, 0.2, [s * 1.35, 0.6, 1.35], [0, 0, 0], 10);
    k.cyl('glow', 0.2, 0.2, 0.02, [s * 1.35, 0.69, 1.35], [0, 0, 0], 10);
  }
}
export function towerModel(k: Kit, lvl: number): void {
  towerFrame(k, lvl);
  towerTop(k, lvl);
  if (lvl >= 2) towerIron(k);
  if (lvl >= 3) towerCrown(k);
}
/** Lookout: the arrow tower's frame, a slimmer upper stage, an open railed platform and a pennant; no weapon. */
export function lookoutModel(k: Kit): void {
  towerFrame(k, 1);
  k.box('planks', 2.0, 0.14, 2.0, [0, 4.6, 0], [0, 0, 0], 0.01);
  const lo = 0.85;
  const hi = 0.55;
  const top = 6.4;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.beam('wood', [x * lo, 4.6, z * lo], [x * hi, top, z * hi], 0.14, 0.14);
  for (const s of [-1, 1]) {
    k.beam('wood', [-lo, 4.7, s * lo], [hi, top - 0.1, s * hi], 0.07, 0.07);
    k.beam('wood', [s * lo, 4.7, -lo], [s * hi, top - 0.1, hi], 0.07, 0.07);
  }
  k.ladder({ p: [0, 4.67, 0.8], h: top - 4.67, lean: 0.1 });
  k.box('planks', 1.5, 0.12, 1.5, [0, top + 0.06, 0], [0, 0, 0], 0.01);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.box('wood', 0.08, 0.75, 0.08, [x * 0.7, top + 0.45, z * 0.7], [0, 0, 0], 0.006);
  for (const s of [-1, 1]) {
    k.box('wood', 1.5, 0.06, 0.06, [0, top + 0.8, s * 0.7], [0, 0, 0], 0);
    k.box('wood', 0.06, 0.06, 1.5, [s * 0.7, top + 0.8, 0], [0, 0, 0], 0);
  }
  k.banner({ p: [-0.7, top + 0.12, -0.7], h: 1.7, w: 0.3, len: 0.5, ry: Math.PI * 0.75 });
}
