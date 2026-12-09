// Building model recipes (Kit layouts per model key); materials come from the palette the caller passes to Kit.

import type { Kit } from '@wc3dev/kit';
import { tubeGeo, xf } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { altarModel } from './altar-model.ts';
import { lookoutModel, towerModel } from './tower-model.ts';

/** The town centre's braziers sit at (±x, z) on posts `post` m high, model space m. */
export const CC_BRAZIER = { x: 1.2, z: 2.6, post: 0.55 } as const;
/** The brazier building's bowl stands on a post this high, m. */
export const BRAZIER_POST = 1.1;
/** The flame of a brazier on a post `post` m high sits this far above the post. */
export const BRAZIER_FLAME = 0.25;
/** A metal bowl with glowing coals on a square post of `mat`, `post` m high, at (x, z). */
function brazier(k: Kit, x: number, z: number, post: number, mat: string): void {
  k.box(mat, 0.36, post, 0.36, [x, post / 2, z], [0, 0, 0], 0.03);
  k.cyl('metal', 0.3, 0.16, 0.22, [x, post + 0.11, z], [0, 0, 0], 10);
  k.cyl('glow', 0.24, 0.24, 0.02, [x, post + 0.21, z], [0, 0, 0], 10);
}
export const MODELS: Record<string, (k: Kit) => void> = {
  cc(k: Kit): void {
    k.foundation({ w: 4.8, d: 4.4, h: 0.6, block: 0.75, seed: 3 });
    // stone ground floor, jettied timber-framed upper floor, front-facing gable
    k.walls({ w: 3.9, d: 3.3, h: 1.7, y: 0.6, mat: 'stone', frame: null });
    k.box('wood', 4.3, 0.18, 3.7, [0, 2.38, 0], [0, 0, 0], 0.01);
    for (const x of [-1.6, -0.55, 0.55, 1.6]) k.beam('wood', [x, 1.9, 1.66], [x, 2.3, 1.86], 0.12, 0.12);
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
    // keep tower at the back-left corner
    const tx = -1.55;
    const tz = -1.45;
    k.foundation({ w: 2.0, d: 2.0, h: 0.8, x: tx, z: tz, block: 0.6, seed: 9 });
    k.box('stone', 1.75, 5.4, 1.75, [tx, 3.3, tz], [0, 0, 0], 0.03);
    k.box('rock', 2.05, 0.2, 2.05, [tx, 6.05, tz], [0, 0, 0], 0.03);
    k.crenels({ w: 2.05, d: 2.05, x: tx, z: tz, y: 6.15, h: 0.45, t: 0.26, mat: 'rock', step: 0.55 });
    k.hip({ w: 1.5, h: 1.6, y: 6.3, x: tx, z: tz, over: 0.12 });
    k.window({ p: [tx, 5.0, tz + 0.88], w: 0.28, h: 0.45, shutters: null, sill: false });
    k.window({ p: [tx - 0.88, 4.0, tz], ry: -Math.PI / 2, w: 0.28, h: 0.45, shutters: null, sill: false });
    k.banner({ p: [tx, 7.95, tz], h: 1.6, w: 0.5, len: 0.8 });
    // braziers either side of the steps
    for (const s of [-1, 1]) brazier(k, s * CC_BRAZIER.x, CC_BRAZIER.z, CC_BRAZIER.post, 'rock');
    // stores
    k.crate({ p: [2.05, 0, 1.9], s: 0.55, ry: 0.3 });
    k.crate({ p: [2.0, 0.55, 1.95], s: 0.42, ry: 0.9 });
    k.barrel({ p: [2.15, 0, 1.15] });
    k.barrel({ p: [-2.15, 0, 1.6] });
    k.sack({ p: [-2.1, 0, 2.15], mat: 'burlap' });
    k.sack({ p: [-1.8, 0, 2.3], mat: 'burlap', seed: 4 });
    k.logs({ p: [2.05, 0, -0.6], n: 3, len: 1.3, r: 0.12, ry: Math.PI / 2 });
  },
  house(k: Kit): void {
    k.foundation({ w: 2.8, d: 2.5, h: 0.4 });
    k.walls({ w: 2.4, d: 2.1, h: 1.6, y: 0.4, mat: 'plaster' });
    k.gable({
      w: 2.4,
      d: 2.1,
      h: 1.55,
      y: 2.0,
      mat: 'thatch',
      end: 'plaster',
      thick: 0.2,
      over: 0.32,
      ridge: 'thatch',
      rafters: false,
    });
    k.chimney({ p: [0.7, 2.0, -0.45], w: 0.42, h: 2.1 });
    k.door({ p: [-0.45, 0.4, 1.06], w: 0.68, h: 1.25, step: 'rock' });
    k.window({ p: [0.55, 1.35, 1.06], w: 0.42, h: 0.45 });
    k.window({ p: [0, 2.55, 1.06], w: 0.3, h: 0.35, shutters: null, sill: false });
    k.window({ p: [1.21, 1.3, 0], ry: Math.PI / 2, w: 0.42, h: 0.45 });
    k.window({ p: [-1.21, 1.3, 0.1], ry: -Math.PI / 2, w: 0.42, h: 0.45 });
    k.lantern({ p: [-0.95, 1.55, 1.18] });
    k.barrel({ p: [1.2, 0, 1.3], r: 0.24, h: 0.6 });
    k.logs({ p: [-1.33, 0, -0.35], n: 3, len: 1.0, r: 0.085, ry: Math.PI / 2 });
    k.cyl('bark', 0.2, 0.23, 0.4, [0.9, 0.2, -1.35], [0, 0, 0], 8);
  },
  saw(k: Kit): void {
    k.box('planks', 2.7, 0.12, 2.5, [0, 0.06, -0.15], [0, 0, 0], 0.01);
    // open shed: posts, plates, knee braces, gable roof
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
    // saw bench with a big circular blade and a log on the carriage
    k.box('wood', 0.5, 0.75, 1.9, [0.35, 0.5, -0.3], [0, 0, 0], 0.015);
    k.put('metal', xf(new THREE.CylinderGeometry(0.42, 0.42, 0.025, 28), [0.35, 0.95, 0.05], [0, 0, Math.PI / 2]));
    k.cyl('metal', 0.06, 0.06, 0.2, [0.35, 0.95, 0.05], [0, 0, Math.PI / 2], 8);
    k.cyl('bark', 0.16, 0.17, 1.4, [0.35, 1.05, -0.55], [Math.PI / 2, 0, 0], 9);
    k.wheel({ p: [0.65, 0.65, -0.95], r: 0.3, ry: Math.PI / 2 });
    // log pile, plank stack, chopping stump
    k.logs({ p: [-0.75, 0.12, -0.35], n: 4, len: 1.6, r: 0.13, ry: Math.PI / 2 });
    for (let i = 0; i < 5; i++)
      k.box('planks', 0.5, 0.05, 1.5, [-0.85 + (i % 2) * 0.02, 0.15 + i * 0.055, 1.05], [0, 0.02 * (i % 3), 0], 0.004);
    k.cyl('bark', 0.24, 0.27, 0.42, [1.1, 0.21, 1.15], [0, 0, 0], 9);
    k.beam('wood', [1.05, 0.42, 1.15], [0.85, 0.95, 1.2], 0.04, 0.04);
    k.box('metal', 0.04, 0.16, 0.2, [1.1, 0.46, 1.17], [0, 0.2, 0.3], 0.005);
  },
  tower(k: Kit): void {
    towerModel(k, 1);
  },
  tower2(k: Kit): void {
    towerModel(k, 2);
  },
  tower3(k: Kit): void {
    towerModel(k, 3);
  },
  lookout: lookoutModel,
  ballista2(k: Kit): void {
    // reinforced: iron bands round the plinth, corner braziers, banner, more bolts
    ballistaModel(k);
    for (const y of [0.3, 0.75]) k.box('metal', 3.0, 0.06, 3.0, [0, y, 0], [0, 0, 0], 0);
    for (const [x, z] of [
      [1.25, 1.25],
      [-1.25, 1.25],
    ]) {
      k.cyl('metal', 0.22, 0.12, 0.18, [x, 1.5, z], [0, 0, 0], 10);
      k.cyl('glow', 0.17, 0.17, 0.02, [x, 1.58, z], [0, 0, 0], 10);
      k.box('rock', 0.3, 0.1, 0.3, [x, 1.43, z], [0, 0, 0], 0.02);
    }
    k.banner({ p: [-1.25, 1.42, -1.25], h: 2.2, w: 0.45, len: 0.7, ry: Math.PI * 0.75 });
    for (let i = 0; i < 3; i++) {
      k.beam('wood', [1.05, 1.12 + i * 0.07, -0.2 + i * 0.05], [1.05, 1.12 + i * 0.07, 0.9 + i * 0.05], 0.05, 0.05);
      k.cone('metal', 0.04, 0.14, [1.05, 1.12 + i * 0.07, 0.98 + i * 0.05], 6, [Math.PI / 2, 0, 0]);
    }
  },
  ballista: ballistaModel,
  catapult: catapultModel,
  ballistaTop(k: Kit): void {
    k.cyl('wood', 0.16, 0.24, 0.55, [0, 0.27, 0], [0, 0, 0], 8);
    for (const s of [-1, 1]) k.box('wood', 0.07, 0.45, 0.7, [s * 0.17, 0.65, -0.05], [0, 0, 0], 0.01);
    k.box('wood', 0.26, 0.16, 2.3, [0, 0.82, 0.2], [-0.06, 0, 0], 0.01);
    k.box('metal', 0.28, 0.04, 0.3, [0, 0.9, 1.15], [-0.06, 0, 0], 0.005);
    // composite prod: arms sweep back, metal caps and bands
    for (const s of [-1, 1]) {
      k.put(
        'wood',
        xf(
          tubeGeo(
            [
              [0, 0, 0],
              [s * 0.55, 0, -0.12],
              [s * 1.15, 0.02, -0.45],
            ],
            (t) => 0.085 - 0.04 * t,
            { tub: 10, rad: 7, lump: 0.04 },
          ),
          [0, 0.88, 1.05],
        ),
      );
      k.put('metal', xf(new THREE.SphereGeometry(0.05, 8, 6), [s * 1.15, 0.9, 0.6]));
      k.put('metal', xf(new THREE.TorusGeometry(0.085, 0.015, 4, 10), [s * 0.3, 0.88, 1.0], [0, Math.PI / 2, 0]));
      k.beam('dark', [s * 1.14, 0.9, 0.6], [0, 0.93, -0.55], 0.015, 0.015, 0);
    }
    k.beam('wood', [0, 0.97, -0.55], [0, 0.97, 1.25], 0.05, 0.05);
    k.cone('metal', 0.06, 0.24, [0, 0.97, 1.37], 6, [Math.PI / 2, 0, 0]);
    k.cyl('wood', 0.07, 0.07, 0.55, [0, 0.62, -0.75], [0, 0, Math.PI / 2], 8);
    for (const s of [-1, 1]) k.wheel({ p: [s * 0.3, 0.62, -0.75], r: 0.16, ry: Math.PI / 2 });
  },
  barracks(k: Kit): void {
    k.foundation({ w: 3.7, d: 3.3, h: 0.4 });
    k.walls({ w: 3.3, d: 2.9, h: 1.9, y: 0.4, mat: 'planks', rail: false });
    k.gable({ w: 2.9, d: 3.3, h: 1.45, y: 2.3, ry: Math.PI / 2, mat: 'roof', end: 'planks', over: 0.35 });
    k.chimney({ p: [-0.9, 2.3, -0.6], w: 0.45, h: 1.9 });
    k.door({ p: [0, 0.4, 1.46], w: 1.15, h: 1.5, double: true });
    for (const x of [-1.05, 1.05]) k.window({ p: [x, 1.55, 1.46], w: 0.4, h: 0.45 });
    for (const s of [-1, 1]) k.window({ p: [s * 1.66, 1.5, 0], ry: (s * Math.PI) / 2, w: 0.4, h: 0.45 });
    k.banner({ p: [1.75, 0, 1.75], h: 3.8, w: 0.6, len: 1.2, ry: Math.PI });
    // weapon rack with spears, target dummy
    k.box('wood', 0.07, 1.0, 0.07, [-1.75, 0.5, 1.7], [0, 0, 0], 0.005);
    k.box('wood', 0.07, 1.0, 0.07, [-0.85, 0.5, 1.7], [0, 0, 0], 0.005);
    k.box('wood', 1.0, 0.06, 0.08, [-1.3, 0.85, 1.7], [0, 0, 0], 0);
    for (let i = 0; i < 4; i++) {
      const x = -1.65 + i * 0.23;
      k.beam('wood', [x, 0.05, 1.82], [x + 0.04, 1.55, 1.68], 0.03, 0.03, 0);
      k.cone('metal', 0.03, 0.16, [x + 0.045, 1.6, 1.675], 5);
    }
    k.box('wood', 0.08, 1.4, 0.08, [1.75, 0.7, -1.7], [0, 0, 0], 0.005);
    k.box('wood', 0.7, 0.07, 0.07, [1.75, 1.15, -1.7], [0, 0, 0], 0);
    k.sack({ p: [1.75, 0.75, -1.7], s: 0.2, mat: 'burlap', seed: 6 });
    k.put('burlap', xf(new THREE.SphereGeometry(0.11, 8, 6), [1.75, 1.33, -1.7]));
  },
  altar: altarModel,
  well: wellModel,
  oil: oilModel,
  brazier(k: Kit): void {
    k.box('rock', 0.7, 0.18, 0.7, [0, 0.09, 0], [0, 0, 0], 0.03);
    brazier(k, 0, 0, BRAZIER_POST, 'stone');
  },
  shop(k: Kit): void {
    // timber trading house with a striped awning over a counter of goods
    k.foundation({ w: 2.9, d: 2.9, h: 0.35, seed: 7 });
    k.walls({ w: 2.5, d: 2.1, h: 1.7, y: 0.35, mat: 'plaster' });
    k.gable({ w: 2.5, d: 2.1, h: 1.2, y: 2.05, mat: 'roof', end: 'plaster', over: 0.3 });
    k.chimney({ p: [0.75, 2.05, -0.55], w: 0.35, h: 1.4 });
    k.door({ p: [-0.65, 0.35, 1.06], w: 0.6, h: 1.25 });
    k.window({ p: [0.55, 1.35, 1.06], w: 0.6, h: 0.45 });
    // awning on two posts, sloping down to the front
    for (const x of [-1.2, 1.2]) k.box('wood', 0.08, 1.55, 0.08, [x, 1.1, 1.4], [0, 0, 0], 0.005);
    for (let i = 0; i < 6; i++)
      k.box(i % 2 ? 'plaster' : 'cloth', 0.44, 0.05, 0.85, [-1.1 + i * 0.44, 1.98, 1.25], [-0.35, 0, 0], 0);
    // counter with goods
    k.box('planks', 1.4, 0.35, 0.3, [0.35, 0.53, 1.3], [0, 0, 0], 0.01);
    k.crate({ p: [0.0, 0.7, 1.3], s: 0.26, ry: 0.3 });
    k.sack({ p: [0.65, 0.7, 1.3], s: 0.16, mat: 'burlap', seed: 2 });
    k.barrel({ p: [-1.2, 0.35, 1.25] });
    k.crate({ p: [1.25, 0.35, -0.9], s: 0.4, ry: 0.6 });
    k.put('metal', xf(new THREE.SphereGeometry(0.08, 8, 6), [0.9, 0.79, 1.3]));
  },
};
function ballistaModel(k: Kit): void {
  k.foundation({ w: 2.9, d: 2.9, h: 1.0, block: 0.62, seed: 5 });
  k.box('planks', 2.5, 0.06, 2.5, [0, 1.02, 0], [0, 0, 0], 0.005);
  k.crenels({ w: 2.9, d: 2.9, y: 1.0, h: 0.42, t: 0.27, mat: 'rock', step: 0.6 });
  k.cyl('wood', 0.62, 0.7, 0.1, [0, 1.07, 0], [0, 0, 0], 14);
  k.put('metal', xf(new THREE.TorusGeometry(0.66, 0.025, 4, 24), [0, 1.1, 0], [Math.PI / 2, 0, 0]));
  // spare bolts and a crate on the deck
  for (let i = 0; i < 3; i++) {
    k.beam('wood', [-1.05, 1.12 + i * 0.07, -0.5 + i * 0.05], [-1.05, 1.12 + i * 0.07, 0.6 + i * 0.05], 0.05, 0.05);
    k.cone('metal', 0.04, 0.14, [-1.05, 1.12 + i * 0.07, 0.68 + i * 0.05], 6, [Math.PI / 2, 0, 0]);
  }
  k.crate({ p: [0.95, 1.05, -0.95], s: 0.4, ry: 0.4 });
}
/** Counterweight catapult (front +z): wheeled deck, A-frames, arm cocked back with a loaded sling, spare stones. */
function catapultModel(k: Kit): void {
  k.box('planks', 2.4, 0.14, 2.6, [0, 0.55, 0], [0, 0, 0], 0.01);
  for (const x of [-1.05, 1.05]) {
    k.beam('wood', [x, 0.48, -1.35], [x, 0.48, 1.35], 0.2, 0.18);
    for (const z of [-0.85, 0.85]) k.wheel({ p: [x * 1.1, 0.42, z], r: 0.42, ry: Math.PI / 2 });
  }
  // A-frames carrying the axle at (0, 1.75, 0.2)
  for (const x of [-0.55, 0.55]) {
    k.beam('wood', [x, 0.62, -0.75], [x, 1.8, 0.2], 0.14, 0.14);
    k.beam('wood', [x, 0.62, 1.1], [x, 1.8, 0.2], 0.14, 0.14);
  }
  k.cyl('metal', 0.07, 0.07, 1.3, [0, 1.75, 0.2], [0, 0, Math.PI / 2], 8);
  k.beam('wood', [0, 0.85, -1.25], [0, 2.15, 0.65], 0.16, 0.16);
  k.box('rock', 0.8, 0.6, 0.6, [0, 2.0, 0.95], [-0.6, 0, 0], 0.04);
  k.put('metal', xf(new THREE.TorusGeometry(0.22, 0.03, 4, 12), [0, 0.86, -1.3], [Math.PI / 2, 0, 0]));
  k.put('rock', xf(new THREE.IcosahedronGeometry(0.2, 0), [0, 0.98, -1.3]));
  for (const [x, z] of [
    [0.75, -1.0],
    [0.95, -0.7],
    [0.7, -0.55],
  ])
    k.put('rock', xf(new THREE.IcosahedronGeometry(0.17, 0), [x, 0.78, z]));
}
/** Well: a ring of stone blocks round dark water, a timber windlass with a rope, a bucket on the rim. */
function wellModel(k: Kit): void {
  k.cyl('rock', 1.05, 1.1, 0.12, [0, 0.06, 0], [0, 0, 0], 14);
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const h = 0.72 + (i % 3) * 0.04;
    k.box('stone', 0.5, h, 0.26, [Math.sin(a) * 0.78, h / 2, Math.cos(a) * 0.78], [0, a, 0], 0.04);
  }
  k.cyl('dark', 0.68, 0.68, 0.02, [0, 0.5, 0], [0, 0, 0], 14);
  for (const x of [-0.85, 0.85]) k.box('wood', 0.12, 1.6, 0.12, [x, 0.8, 0], [0, 0, 0], 0.01);
  k.cyl('wood', 0.07, 0.07, 1.6, [0, 1.45, 0], [0, 0, Math.PI / 2], 8);
  k.beam('wood', [0.85, 1.45, 0], [1.05, 1.45, 0.25], 0.05, 0.05);
  k.roof('roof', 0.9, 0.45, 1.9, [0, 1.6, 0], [0, Math.PI / 2, 0], 0.12);
  k.beam('burlap', [0, 1.4, 0], [0, 0.7, 0], 0.02, 0.02);
  k.barrel({ p: [0.62, 0.78, 0.45], r: 0.14, h: 0.24 });
}
/** Oil barrels: three barrels on a timber pallet over a dark spill. */
function oilModel(k: Kit): void {
  k.cyl('dark', 0.5, 0.5, 0.01, [0.08, 0.005, 0.1], [0, 0, 0], 12);
  for (const z of [-0.32, 0, 0.32]) k.beam('wood', [-0.4, 0.04, z], [0.4, 0.04, z], 0.06, 0.08);
  for (const x of [-0.36, 0.36]) k.beam('wood', [x, 0.11, -0.4], [x, 0.11, 0.4], 0.1, 0.06);
  k.barrel({ p: [-0.18, 0.14, -0.16], r: 0.2, h: 0.55 });
  k.barrel({ p: [0.2, 0.14, -0.12], r: 0.2, h: 0.55 });
  k.barrel({ p: [0, 0.14, 0.22], r: 0.2, h: 0.5 });
}
