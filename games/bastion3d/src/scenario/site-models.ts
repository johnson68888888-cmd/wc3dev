// Procedural landmark models (Kit recipes, merged and cached by building-models.ts): gold mine, lumber camp, ruined
// watchtower, beacon, spring shrine, rockfall trap, treasure chest. Origin at the base centre, about 5 m across.
import type { Kit } from '@wc3dev/kit';
import type { SiteKind } from '../data/map-layer.ts';

const RY = [0, 0, 0] as const;

/** A rock heap: lumps around (x, z) on a ring of radius r. */
function rocks(k: Kit, x: number, z: number, r: number, n: number, s: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i * 0.7;
    const sz = s * (0.7 + 0.3 * Math.sin(i * 2.3));
    k.box('rock', sz, sz * 0.8, sz, [x + Math.cos(a) * r, sz * 0.35, z + Math.sin(a) * r], [i * 0.4, a, i * 0.3], 0.08);
  }
}

function mine(k: Kit): void {
  k.cyl('rock', 1.4, 2.3, 1.5, [0, 0.75, -0.4], RY, 9);
  k.cyl('rock', 0.6, 1.3, 0.9, [0.3, 1.9, -0.6], RY, 7);
  for (const x of [-0.55, 0.55]) k.box('wood', 0.16, 1.4, 0.16, [x, 0.7, 1.2], RY, 0.01);
  k.box('wood', 1.4, 0.18, 0.2, [0, 1.45, 1.2], RY, 0.01);
  k.box('stone', 0.9, 1.2, 0.2, [0, 0.6, 1.05], RY, 0);
  for (const [x, z] of [
    [1.1, 1.3],
    [-1.2, 0.9],
    [0.7, -1.6],
  ])
    k.box('glow', 0.22, 0.18, 0.2, [x, 0.12, z], [0.3, x, 0.2], 0);
  k.box('planks', 0.9, 0.45, 0.6, [1.5, 0.45, 1.6], [0, 0.4, 0], 0.01);
  k.wheel({ p: [1.2, 0.22, 1.25], r: 0.22, ry: 0.4 });
  k.wheel({ p: [1.8, 0.22, 1.95], r: 0.22, ry: 0.4 });
  k.lantern({ p: [-0.75, 0, 1.4], h: 1.3 });
}

function lumber(k: Kit): void {
  k.logs({ p: [-0.9, 0, 0.6], n: 4, len: 2.4, r: 0.17, ry: 0.3 });
  k.logs({ p: [1.0, 0, -0.8], n: 3, len: 2, r: 0.15, ry: -0.6 });
  k.cyl('bark', 0.42, 0.48, 0.5, [0.9, 0.25, 0.9], RY, 10);
  k.box('metal', 0.04, 0.32, 0.22, [0.9, 0.62, 0.9], [0, 0.3, 0.4], 0);
  k.box('wood', 0.05, 0.6, 0.05, [0.95, 0.85, 0.92], [0, 0.3, 0.4], 0);
  k.box('planks', 1.6, 0.08, 0.9, [-1.2, 0.9, -1.1], [0, 0.2, 0], 0.01);
  for (const [x, z] of [
    [-1.9, -1.4],
    [-0.5, -1.4],
    [-1.9, -0.75],
    [-0.5, -0.75],
  ])
    k.box('wood', 0.1, 0.9, 0.1, [x, 0.45, z], [0, 0.2, 0], 0);
  k.crate({ p: [-1.5, 0, 1.5], s: 0.55, ry: 0.5 });
}

function tower(k: Kit): void {
  k.cyl('stone', 1.3, 1.55, 3.4, [0, 1.7, 0], RY, 10);
  k.cyl('stone', 1.15, 1.3, 1.1, [0.15, 3.95, 0.1], [0.05, 0, 0.04], 10);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    k.box('stone', 0.5, 0.6, 0.5, [Math.cos(a) * 1.1, 4.7, Math.sin(a) * 1.1], [0, a, 0], 0.03);
  }
  k.box('wood', 0.7, 1.2, 0.1, [0, 0.6, 1.5], RY, 0);
  k.cyl('wood', 0.05, 0.05, 1.8, [0, 5.4, 0], RY, 6);
  k.banner({ p: [0, 4.5, 0], h: 1.8, w: 0.4, len: 0.6 });
  rocks(k, 0.4, 0.5, 2.1, 5, 0.6);
}

function beacon(k: Kit): void {
  k.cyl('stone', 1.2, 1.5, 0.6, [0, 0.3, 0], RY, 8);
  k.cyl('stone', 0.55, 0.75, 4, [0, 2.6, 0], RY, 8);
  k.cyl('metal', 0.95, 0.6, 0.45, [0, 4.8, 0], RY, 10);
  k.cone('glow', 0.75, 1.1, [0, 5.4, 0], 8);
  for (const s of [-1, 1]) k.beam('wood', [s * 1.4, 0, 1], [s * 0.6, 3.6, 0.3], 0.12);
}

function shrine(k: Kit): void {
  k.cyl('stone', 1.7, 1.9, 0.35, [0, 0.17, 0], RY, 14);
  k.cyl('stone', 1.25, 1.35, 0.4, [0, 0.55, 0], RY, 14);
  k.cyl('glow', 1.05, 1.05, 0.05, [0, 0.72, 0], RY, 14);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    k.box('stone', 0.32, 1.9, 0.32, [Math.cos(a) * 1.75, 0.95, Math.sin(a) * 1.75], [0, a, 0], 0.03);
    k.lantern({ p: [Math.cos(a) * 1.75, 1.9, Math.sin(a) * 1.75] });
  }
}

function trap(k: Kit): void {
  for (const x of [-1.2, 1.2]) {
    k.beam('wood', [x, 0, -1.2], [x, 2.6, 0], 0.16);
    k.beam('wood', [x, 0, 1.2], [x, 2.6, 0], 0.16);
  }
  k.box('planks', 3, 0.14, 1.3, [0, 2.6, 0], [0.12, 0, 0], 0.01);
  rocks(k, 0, 0, 0.6, 6, 0.65);
  for (let i = 0; i < 4; i++) k.box('rock', 0.55, 0.5, 0.55, [-0.9 + i * 0.6, 2.95, 0.05 * i], [i, i * 0.5, 0], 0.08);
  k.beam('cloth', [-1.3, 2.7, 0.6], [1.3, 2.7, 0.6], 0.04);
}

function cache(k: Kit): void {
  k.box('planks', 1.3, 0.7, 0.8, [0, 0.35, 0], RY, 0.02);
  k.cyl('planks', 0.4, 0.4, 1.3, [0, 0.7, 0], [0, 0, Math.PI / 2], 10);
  for (const x of [-0.5, 0, 0.5]) k.box('metal', 0.08, 0.75, 0.84, [x, 0.38, 0], RY, 0);
  k.box('metal', 0.18, 0.2, 0.06, [0, 0.62, 0.42], RY, 0);
  k.box('glow', 0.9, 0.08, 0.5, [0, 0.78, 0], RY, 0);
  k.barrel({ p: [1.1, 0, -0.6], r: 0.26, h: 0.7 });
  k.sack({ p: [-1, 0, 0.6], s: 0.3 });
  rocks(k, 0, 0, 1.7, 4, 0.45);
}

/** Recipe per landmark kind. */
export const SITE_MODELS: Record<SiteKind, (k: Kit) => void> = {
  mine,
  lumber,
  tower,
  beacon,
  shrine,
  trap,
  cache,
};
