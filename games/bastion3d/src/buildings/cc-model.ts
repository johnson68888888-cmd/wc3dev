// Command centre (指挥中心) 3D model: stone hall, timber upper floor, open crenellated keep belfry (slot 0) and
// fortified timber hoarding balconies on the front & east sides (slots 1–3) so garrisoned soldiers visibly guard it.
import type { Kit } from '@wc3dev/kit';
import { xf } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';

/** Round timber shield with iron boss hung on a hoarding parapet (facing +z when `axis === 'z'`, else +x). */
function parapetShield(k: Kit, x: number, y: number, z: number, axis: 'x' | 'z'): void {
  const rot: [number, number, number] = axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2];
  k.cyl('wood', 0.21, 0.21, 0.04, [x, y, z], rot, 12);
  const bx = axis === 'x' ? x + 0.03 : x;
  const bz = axis === 'z' ? z + 0.03 : z;
  k.put('metal', xf(new THREE.SphereGeometry(0.055, 8, 6), [bx, y, bz]));
}

/** Fortified timber hoarding balconies on the front (+z) and east (+x) sides at y = 2.42 m (garrison slots 1–3). */
function ccHoardings(k: Kit): void {
  // front timber gallery cantilevered above the stone steps & braziers (holds slots 1 & 2)
  k.box('planks', 3.4, 0.14, 1.05, [0, 2.42, 2.2], [0, 0, 0], 0.01);
  for (const x of [-1.45, -0.5, 0.5, 1.45]) k.beam('wood', [x, 1.72, 1.66], [x, 2.38, 2.58], 0.11, 0.11);
  k.box('planks', 3.4, 0.62, 0.08, [0, 2.8, 2.68], [0, 0, 0], 0.01);
  k.box('wood', 3.52, 0.09, 0.13, [0, 3.13, 2.69], [0, 0, 0], 0);
  for (const s of [-1, 1]) {
    k.box('planks', 0.08, 0.62, 1.05, [s * 1.66, 2.8, 2.2], [0, 0, 0], 0.01);
    k.box('wood', 0.13, 0.09, 1.12, [s * 1.67, 3.13, 2.2], [0, 0, 0], 0);
    k.box('wood', 0.11, 0.72, 0.11, [s * 1.64, 2.83, 2.66], [0, 0, 0], 0.006);
  }
  for (const x of [-1.05, 0, 1.05]) parapetShield(k, x, 2.82, 2.74, 'z');
  // east-flank sentry balcony facing the camera's right side (holds slot 3)
  k.box('planks', 0.96, 0.14, 2.1, [2.46, 2.42, 0.1], [0, 0, 0], 0.01);
  for (const z of [-0.75, 0.1, 0.95]) k.beam('wood', [1.96, 1.72, z], [2.84, 2.38, z], 0.11, 0.11);
  k.box('planks', 0.08, 0.62, 2.1, [2.9, 2.8, 0.1], [0, 0, 0], 0.01);
  k.box('wood', 0.13, 0.09, 2.2, [2.91, 3.13, 0.1], [0, 0, 0], 0);
  for (const z of [-0.91, 1.11]) {
    k.box('planks', 0.96, 0.62, 0.08, [2.46, 2.8, z], [0, 0, 0], 0.01);
    k.box('wood', 1.02, 0.09, 0.13, [2.46, 3.13, z], [0, 0, 0], 0);
  }
  for (const z of [-0.38, 0.58]) parapetShield(k, 2.96, 2.82, z, 'x');
}

/** Back-left stone keep tower with open crenellated belfry watch-deck at y = 6.18 m (garrison slot 0). */
function ccKeep(k: Kit): void {
  const tx = -1.55;
  const tz = -1.45;
  k.foundation({ w: 2.0, d: 2.0, h: 0.8, x: tx, z: tz, block: 0.6, seed: 9 });
  k.box('stone', 1.75, 5.4, 1.75, [tx, 3.3, tz], [0, 0, 0], 0.03);
  k.box('rock', 2.08, 0.2, 2.08, [tx, 6.08, tz], [0, 0, 0], 0.03);
  k.crenels({ w: 2.08, d: 2.08, x: tx, z: tz, y: 6.18, h: 0.48, t: 0.24, mat: 'rock', step: 0.55 });
  // raise the hip roof onto 4 corner oak posts so the garrisoned overwatch soldier is clearly visible inside
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box('wood', 0.13, 2.15, 0.13, [tx + sx * 0.82, 7.25, tz + sz * 0.82], [0, 0, 0], 0.008);
  k.hip({ w: 1.85, h: 1.5, y: 8.25, x: tx, z: tz, over: 0.18 });
  k.window({ p: [tx, 5.0, tz + 0.88], w: 0.28, h: 0.45, shutters: null, sill: false });
  k.window({ p: [tx - 0.88, 4.0, tz], ry: -Math.PI / 2, w: 0.28, h: 0.45, shutters: null, sill: false });
  k.banner({ p: [tx, 9.8, tz], h: 1.6, w: 0.5, len: 0.8 });
}

export function ccModel(
  k: Kit,
  brazier: (k: Kit, x: number, z: number, post: number, mat: string) => void,
  ccBrazier: { readonly x: number; readonly z: number; readonly post: number },
): void {
  k.foundation({ w: 4.8, d: 4.4, h: 0.6, block: 0.75, seed: 3 });
  k.walls({ w: 3.9, d: 3.3, h: 1.7, y: 0.6, mat: 'stone', frame: null });
  k.box('wood', 4.3, 0.18, 3.7, [0, 2.38, 0], [0, 0, 0], 0.01);
  k.walls({ w: 4.1, d: 3.5, h: 1.4, y: 2.47, mat: 'plaster', rail: false });
  k.gable({ w: 4.1, d: 3.5, h: 1.9, y: 3.87, mat: 'roof', end: 'plaster', thick: 0.14, over: 0.4 });
  k.window({ p: [0, 4.45, 1.76], w: 0.42, h: 0.5 });
  k.door({ p: [0, 0.6, 1.66], w: 1.1, h: 1.5, arch: true, double: true, step: null });
  for (const x of [-1.3, 1.3]) k.window({ p: [x, 1.6, 1.66], w: 0.4, h: 0.5, shutters: null });
  for (const x of [-1.15, 1.15]) k.window({ p: [x, 3.15, 1.76], w: 0.5, h: 0.55 });
  for (const s of [-1, 1]) {
    k.window({ p: [s * 2.06, 3.15, 0.5], ry: (s * Math.PI) / 2, w: 0.5, h: 0.55 });
    k.window({ p: [s * 1.96, 1.6, -0.2], ry: (s * Math.PI) / 2, w: 0.4, h: 0.5, shutters: null });
  }
  for (let i = 0; i < 3; i++)
    k.box('rock', 1.6 - i * 0.2, 0.2, 0.35, [0, 0.1 + i * 0.2, 2.35 - i * 0.3], [0, 0, 0], 0.03);
  ccHoardings(k);
  ccKeep(k);
  for (const s of [-1, 1]) brazier(k, s * ccBrazier.x, ccBrazier.z, ccBrazier.post, 'rock');
  k.crate({ p: [2.05, 0, 1.9], s: 0.55, ry: 0.3 });
  k.crate({ p: [2.0, 0.55, 1.95], s: 0.42, ry: 0.9 });
  k.barrel({ p: [2.15, 0, 1.15] });
  k.barrel({ p: [-2.15, 0, 1.6] });
  k.sack({ p: [-2.1, 0, 2.15], mat: 'burlap' });
  k.sack({ p: [-1.8, 0, 2.3], mat: 'burlap', seed: 4 });
  k.logs({ p: [2.05, 0, -0.6], n: 3, len: 1.3, r: 0.12, ry: Math.PI / 2 });
}
