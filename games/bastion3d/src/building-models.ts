// Procedural building models (Kit), merged once per model key and instanced as groups.
import * as THREE from 'three';
import { Kit } from '@wc3dev/kit';
import { tubeGeo, xf } from '@wc3dev/procgeo';
import { M } from './materials.ts';

/** Kit palette: every material of M under its own name, plus the names the models use for a few of them. */
const PAL = { ...M, roof: M.tiles, glow: M.window, metal: M.metalL };
const MODELS: Record<string, (k: Kit) => void> = {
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
    const tx = -1.55,
      tz = -1.45;
    k.foundation({ w: 2.0, d: 2.0, h: 0.8, x: tx, z: tz, block: 0.6, seed: 9 });
    k.box('stone', 1.75, 5.4, 1.75, [tx, 3.3, tz], [0, 0, 0], 0.03);
    k.box('rock', 2.05, 0.2, 2.05, [tx, 6.05, tz], [0, 0, 0], 0.03);
    k.crenels({ w: 2.05, d: 2.05, x: tx, z: tz, y: 6.15, h: 0.45, t: 0.26, mat: 'rock', step: 0.55 });
    k.hip({ w: 1.5, h: 1.6, y: 6.3, x: tx, z: tz, over: 0.12 });
    k.window({ p: [tx, 5.0, tz + 0.88], w: 0.28, h: 0.45, shutters: null, sill: false });
    k.window({ p: [tx - 0.88, 4.0, tz], ry: -Math.PI / 2, w: 0.28, h: 0.45, shutters: null, sill: false });
    k.banner({ p: [tx, 7.95, tz], h: 1.6, w: 0.5, len: 0.8 });
    // braziers either side of the steps (flames are added at (+-1.2, 0.8, 2.6))
    for (const x of [-1.2, 1.2]) {
      k.box('rock', 0.36, 0.55, 0.36, [x, 0.27, 2.6], [0, 0, 0], 0.03);
      k.cyl('metal', 0.3, 0.16, 0.22, [x, 0.66, 2.6], [0, 0, 0], 10);
      k.cyl('glow', 0.24, 0.24, 0.02, [x, 0.76, 2.6], [0, 0, 0], 10);
    }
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
};
function towerModel(k: Kit, lvl: number): void {
  // lvl 2: stone plinth, iron-banded parapet, shields; lvl 3: + tiled roof, finial, second banner, braziers
  if (lvl >= 2) k.foundation({ w: 2.25, d: 2.25, h: 0.65, block: 0.5, seed: 12 });
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      if (lvl < 2) k.box('rock', 0.42, 0.3, 0.42, [x * 0.78, 0.15, z * 0.78], [0, 0, 0], 0.04);
      k.beam('wood', [x * 0.78, 0.2, z * 0.78], [x * 0.66, 4.55, z * 0.66], 0.2, 0.2);
    }
  // horizontal rings and X braces between levels
  const lv = [0.5, 2.5, 4.4],
    at = (y: number, s = 0): number => 0.78 - (0.12 * (y - 0.2)) / 4.35 + s;
  for (const y of lv)
    for (const s of [-1, 1]) {
      const a = at(y);
      k.beam('wood', [-a, y, s * a], [a, y, s * a], 0.12, 0.12);
      k.beam('wood', [s * a, y, -a], [s * a, y, a], 0.12, 0.12);
    }
  for (let i = 0; i < 2; i++) {
    const y0 = lv[i],
      y1 = lv[i + 1],
      a0 = at(y0),
      a1 = at(y1);
    for (const s of [-1, 1]) {
      k.beam('wood', [-a0, y0, s * a0], [a1, y1, s * a1], 0.08, 0.08);
      k.beam('wood', [a0, y0, s * a0], [-a1, y1, s * a1], 0.08, 0.08);
      k.beam('wood', [s * a0, y0, -a0], [s * a1, y1, a1], 0.08, 0.08);
      k.beam('wood', [s * a0, y0, a0], [s * a1, y1, -a1], 0.08, 0.08);
    }
  }
  k.ladder({ p: [0.0, 0, 1.0], h: 4.55, lean: 0.075 });
  // platform with plank parapet, corner posts and a hip roof
  k.box('planks', 2.0, 0.14, 2.0, [0, 4.6, 0], [0, 0, 0], 0.01);
  for (const s of [-1, 1]) {
    k.box('planks', 2.0, 0.7, 0.07, [0, 5.0, s * 0.96], [0, 0, 0], 0.012);
    k.box('planks', 0.07, 0.7, 2.0, [s * 0.96, 5.0, 0], [0, 0, 0], 0.012);
    k.box('wood', 2.1, 0.08, 0.12, [0, 5.38, s * 0.97], [0, 0, 0], 0);
    k.box('wood', 0.12, 0.08, 2.1, [s * 0.97, 5.38, 0], [0, 0, 0], 0);
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.box('wood', 0.12, 1.5, 0.12, [x * 0.9, 5.4, z * 0.9], [0, 0, 0], 0.008);
  k.hip({ w: 1.9, h: lvl >= 3 ? 1.35 : 1.15, y: 6.15, mat: lvl >= 3 ? 'roof' : 'thatch', over: 0.28, thick: 0.15 });
  k.cyl('metal', 0.15, 0.09, 0.16, [0.75, 5.55, 0.75], [0, 0, 0], 8);
  k.banner({ p: [-0.9, 6.1, -0.9], h: 1.6, w: 0.38, len: 0.6, ry: Math.PI * 0.75 });
  if (lvl >= 2) {
    for (const s of [-1, 1])
      for (const y of [4.75, 5.25]) {
        k.box('metal', 2.06, 0.05, 0.03, [0, y, s * 1.0], [0, 0, 0], 0);
        k.box('metal', 0.03, 0.05, 2.06, [s * 1.0, y, 0], [0, 0, 0], 0);
      }
    // round shields hung on the parapet, two per side
    for (let i = 0; i < 4; i++)
      for (const o of [-0.45, 0.45]) {
        const a = (i * Math.PI) / 2,
          ca = Math.cos(a),
          sa = Math.sin(a),
          p: [number, number, number] = [sa * 1.03 + ca * o, 5.0, ca * 1.03 - sa * o];
        k.cyl('wood', 0.2, 0.2, 0.04, p, Math.abs(ca) > 0.5 ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2], 12);
        k.put('metal', xf(new THREE.SphereGeometry(0.05, 8, 6), [p[0] + sa * 0.03, p[1], p[2] + ca * 0.03]));
      }
  }
  if (lvl >= 3) {
    k.cone('metal', 0.07, 0.7, [0, 7.85, 0], 6);
    k.put('metal', xf(new THREE.SphereGeometry(0.09, 8, 6), [0, 7.55, 0]));
    k.banner({ p: [0.9, 6.1, 0.9], h: 1.6, w: 0.38, len: 0.6, ry: -Math.PI * 0.25 });
    for (const s of [-1, 1]) {
      k.box('rock', 0.36, 0.5, 0.36, [s * 1.35, 0.25, 1.35], [0, 0, 0], 0.03);
      k.cyl('metal', 0.26, 0.14, 0.2, [s * 1.35, 0.6, 1.35], [0, 0, 0], 10);
      k.cyl('glow', 0.2, 0.2, 0.02, [s * 1.35, 0.69, 1.35], [0, 0, 0], 10);
    }
  }
}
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

const MODEL_CACHE = new Map<string, ReturnType<Kit['merged']>>();
/** A new group sharing the cached merged geometry of model `key` (a building key or a level's model key). */
export function modelFor(key: string): THREE.Group {
  let parts = MODEL_CACHE.get(key);
  if (!parts) {
    const build = MODELS[key];
    if (!build) throw new Error(`no building model '${key}'`);
    const k = new Kit(PAL);
    build(k);
    parts = k.merged();
    MODEL_CACHE.set(key, parts);
  }
  const g = new THREE.Group();
  for (const { mat, geo } of parts) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}
