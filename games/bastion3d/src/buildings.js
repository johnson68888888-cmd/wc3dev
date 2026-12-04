// building definitions, procedural models, placement, construction, towers, destruction, territory.
import './zombies.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { angDiff, rng } from '@wc3dev/core';
import { Kit, stakeGeo } from '@wc3dev/kit';
import { beamGeo, merge, roughBox, tubeGeo, V3, xf } from '@wc3dev/procgeo';
import { camShake, scene } from './render.js';
import { gBld, gBlock, gClaim, HALF, inMap, M, N, siteUpdate, terrData, terrTex } from './world.js';
import { FLOW } from './flow.js';
import { _dummy, addFlame, emit, fireProj, FX, fxDebris, fxDust, fxFlash, fxShock, hpPush, R, Snd } from './fx.js';
import { SR } from './sim-rng.ts';
import { inView, Z, zEach, zNearest, zNearestExcept, zSpawn } from './zombies.js';
import { repairStep } from './upgrade.js';
import { sel } from './units.js';
import { G, gameOver } from './game.js';
import { msg } from './ui.js';
import { selectNone } from './place.js';
export const BDEF = {
  cc: {
    key: 'cc',
    name: '指挥中心',
    w: 5,
    hp: 2500,
    gold: 0,
    wood: 0,
    bt: 0,
    pop: 10,
    ig: 10,
    iw: 5,
    terr: 16,
    h: 7,
    desc: '营地核心。被摧毁即失败。每 5 秒 +10 金 +5 木。',
  },
  house: {
    key: 'house',
    name: '民居',
    hk: '1',
    w: 3,
    hp: 350,
    gold: 0,
    wood: 40,
    bt: 7,
    pop: 6,
    ig: 4,
    terr: 6,
    h: 4,
    desc: '+6 人口，每 5 秒 +4 金。被攻破时涌出 4 只行尸。',
  },
  saw: {
    key: 'saw',
    name: '伐木场',
    hk: '2',
    w: 3,
    hp: 400,
    gold: 40,
    wood: 20,
    bt: 8,
    terr: 6,
    h: 3.5,
    desc: '9 米内每 4 棵树每 5 秒 +1 木（最多 +8）。树不能被两个伐木场共用。',
  },
  wall: {
    key: 'wall',
    name: '木栅栏',
    hk: '3',
    w: 1,
    hp: 250,
    gold: 0,
    wood: 4,
    bt: 1.2,
    wall: true,
    terr: 0,
    h: 2,
    desc: '可拖拽成排建造。僵尸会砸墙。',
  },
  swall: {
    key: 'swall',
    name: '石墙',
    hk: '4',
    w: 1,
    hp: 900,
    gold: 8,
    wood: 6,
    bt: 2.5,
    wall: true,
    terr: 0,
    h: 2,
    desc: '更坚固的墙，可拖拽成排建造。',
  },
  tower: {
    key: 'tower',
    name: '箭塔',
    hk: '5',
    w: 2,
    hp: 450,
    gold: 60,
    wood: 40,
    bt: 8,
    terr: 5,
    h: 6,
    range: 15,
    dmg: 14,
    rate: 0.75,
    desc: '射程 15，伤害 14，每 0.75 秒一箭。',
  },
  ballista: {
    key: 'ballista',
    name: '弩炮',
    hk: '6',
    w: 3,
    hp: 600,
    gold: 150,
    wood: 80,
    bt: 12,
    terr: 5,
    h: 3.5,
    range: 19,
    dmg: 32,
    rate: 2,
    splash: 2.6,
    desc: '射程 19，伤害 32，溅射 2.6 米，每 2 秒一发。',
  },
  barracks: {
    key: 'barracks',
    name: '兵营',
    hk: '7',
    w: 4,
    hp: 800,
    gold: 120,
    wood: 60,
    bt: 12,
    terr: 7,
    h: 5,
    desc: '训练游侠（Z）和狙击手（X）。',
  },
};
export const BUILD_ORDER = ['house', 'saw', 'wall', 'swall', 'tower', 'ballista', 'barracks'];
export const BLD = []; // index = building id; destroyed buildings stay as {alive:false}

// ---------------------------------------------------------------- procedural building models (lib/kit.js)
const PAL = {
  wood: M.wood,
  planks: M.planks,
  stone: M.stone,
  rock: M.rock,
  plaster: M.plaster,
  roof: M.tiles,
  thatch: M.thatch,
  bark: M.bark,
  dark: M.dark,
  glow: M.window,
  metal: M.metalL,
  cloth: M.cloth,
  burlap: M.burlap,
};
const MODELS = {
  cc(k) {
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
  house(k) {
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
  saw(k) {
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
  tower(k) {
    MODELS._tower(k, 1);
  },
  tower2(k) {
    MODELS._tower(k, 2);
  },
  tower3(k) {
    MODELS._tower(k, 3);
  },
  ballista2(k) {
    // reinforced: iron bands round the plinth, corner braziers, banner, more bolts
    MODELS.ballista(k);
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
  _tower(k, lvl = 1) {
    // lvl 2: stone plinth, iron-banded parapet, shields; lvl 3: + tiled roof, finial, second banner, braziers
    if (lvl >= 2) k.foundation({ w: 2.25, d: 2.25, h: 0.65, block: 0.5, seed: 12 });
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        if (lvl < 2) k.box('rock', 0.42, 0.3, 0.42, [x * 0.78, 0.15, z * 0.78], [0, 0, 0], 0.04);
        k.beam('wood', [x * 0.78, 0.2, z * 0.78], [x * 0.66, 4.55, z * 0.66], 0.2, 0.2);
      }
    // horizontal rings and X braces between levels
    const lv = [0.5, 2.5, 4.4],
      at = (y, s) => 0.78 - (0.12 * (y - 0.2)) / 4.35 + (s || 0);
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
            p = [sa * 1.03 + ca * o, 5.0, ca * 1.03 - sa * o];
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
  },
  ballista(k) {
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
  },
  ballistaTop(k) {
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
  barracks(k) {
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
const MODEL_CACHE = {};
export function modelFor(key) {
  if (!MODEL_CACHE[key]) {
    const k = Kit(PAL);
    MODELS[key](k);
    MODEL_CACHE[key] = k.merged();
  }
  const g = new THREE.Group();
  for (const { mat, geo } of MODEL_CACHE[key]) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

// walls: one instanced mesh per type
const WALL_MAX = 2000;
export const wallGeos = {
  wall: (() => {
    // palisade: five sharpened stakes, two crossing rails
    const R = rng(4),
      L = [];
    for (const [x, z] of [
      [-0.27, -0.27],
      [0.27, -0.27],
      [-0.27, 0.27],
      [0.27, 0.27],
      [0, 0],
    ])
      L.push(
        xf(
          stakeGeo(1.45 + 0.35 * R(), 0.15 + 0.05 * R(), R() * 6, 0.32),
          [x + (R() - 0.5) * 0.06, 0, z + (R() - 0.5) * 0.06],
          [(R() - 0.5) * 0.08, 0, (R() - 0.5) * 0.08],
        ),
      );
    for (const y of [0.55, 1.2]) {
      L.push(beamGeo([-0.51, y, 0.02], [0.51, y, 0.02], 0.08, 0.1, 0));
      L.push(beamGeo([0.02, y + 0.1, -0.51], [0.02, y + 0.1, 0.51], 0.08, 0.1, 0));
    }
    return merge(L);
  })(),
  swall: (() => {
    // three courses of interlocking rough blocks + two merlons
    const R = rng(8),
      L = [],
      h = 0.5;
    for (let r = 0; r < 3; r++)
      for (const o of [-0.25, 0.25]) {
        const along = r % 2 === 0,
          p = along ? [0, r * h + h / 2, o] : [o, r * h + h / 2, 0];
        L.push(
          xf(roughBox(along ? 1.0 : 0.48, h - 0.025, along ? 0.48 : 1.0, 0.03, 2, R() * 50), p, [
            0,
            (R() - 0.5) * 0.04,
            0,
          ]),
        );
      }
    L.push(
      xf(roughBox(0.45, 0.4, 0.45, 0.03, 2, 5), [-0.24, 1.7, -0.24]),
      xf(roughBox(0.45, 0.4, 0.45, 0.03, 2, 8), [0.25, 1.7, 0.24]),
    );
    return merge(L);
  })(),
};
export const WALL_MAT = { wall: M.bark, swall: M.rock };
export const wallMeshes = {};
for (const key of ['wall', 'swall']) {
  const im = new THREE.InstancedMesh(wallGeos[key], WALL_MAT[key], WALL_MAX);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WALL_MAX * 3).fill(1), 3);
  im.castShadow = true;
  im.receiveShadow = true;
  im.count = 0;
  im.frustumCulled = false;
  scene.add(im);
  wallMeshes[key] = im;
}
export const WALLS = { dirty: true }; // wall instances need a rebuild
export function wallsRebuild() {
  const cnt = { wall: 0, swall: 0 };
  for (const b of BLD) {
    if (!b.alive || !b.def.wall) continue;
    const im = wallMeshes[b.def.key],
      i = cnt[b.def.key]++;
    const prog = b.done ? 1 : b.prog,
      f = b.hp / b.mhp;
    _dummy.position.set(b.x, -(1 - prog) * 1.6, b.z);
    _dummy.rotation.set(0, ((b.cells[0] % 4) * Math.PI) / 2, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    im.setMatrixAt(i, _dummy.matrix);
    const dk = (0.45 + 0.55 * f) * (b.def.key === 'wall' ? 1.7 : 1.1);
    im.instanceColor.setXYZ(i, dk, dk * (0.9 + 0.1 * f), dk * (0.85 + 0.15 * f));
    b.wi = i;
  }
  for (const key in wallMeshes) {
    const im = wallMeshes[key];
    im.count = cnt[key];
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
  }
  WALLS.dirty = false;
}

// ---------------------------------------------------------------- placement
export function footprint(def, x, z) {
  // x,z = world center; returns top-left cell + cells
  const w = def.w,
    ix0 = Math.round(x + HALF - w / 2),
    iz0 = Math.round(z + HALF - w / 2),
    cells = [];
  for (let dz = 0; dz < w; dz++)
    for (let dx = 0; dx < w; dx++) cells.push(inMap(ix0 + dx, iz0 + dz) ? (iz0 + dz) * N + ix0 + dx : -1);
  return { ix0, iz0, cells, cx: ix0 - HALF + w / 2, cz: iz0 - HALF + w / 2 };
}
export function canAfford(def, n = 1) {
  return G.gold >= def.gold * n && G.wood >= def.wood * n;
}
// returns '' if ok, else a reason
export function placeCheck(def, fp, ignoreCost = false) {
  for (const c of fp.cells) {
    if (c < 0) return '超出地图';
    if (gBlock[c] === 1) return '有树木';
    if (gBlock[c] === 2) return '被占用';
    if (def.key !== 'cc' && !terrData[c]) return '不在领地内';
  }
  // no zombies standing on it
  let blocked = false;
  zEach(fp.cx, fp.cz, def.w * 0.75 + 0.5, (i) => {
    if (Z.state[i] < 2 && Math.abs(Z.x[i] - fp.cx) < def.w / 2 + 0.3 && Math.abs(Z.z[i] - fp.cz) < def.w / 2 + 0.3)
      blocked = true;
  });
  if (blocked) return '有僵尸';
  if (!ignoreCost && !canAfford(def)) return '资源不足';
  return '';
}
export function placeBuilding(key, x, z, instant = false) {
  const def = BDEF[key],
    fp = footprint(def, x, z);
  const b = {
    id: BLD.length,
    def,
    x: fp.cx,
    z: fp.cz,
    cells: fp.cells,
    hp: instant ? def.hp : Math.max(1, def.hp * 0.1),
    mhp: def.hp,
    lv: 1,
    st: def,
    rep: 0,
    alive: true,
    done: instant,
    prog: instant ? 1 : 0,
    cd: 0,
    hitT: -99,
    group: null,
    top: null,
    fire: null,
    smokeT: 0,
    trees: [],
    woodRate: 0,
    queue: [],
    qt: 0,
    rally: null,
    aimYaw: 0,
  };
  BLD.push(b);
  for (const c of fp.cells) {
    gBlock[c] = 2;
    gBld[c] = b.id;
  }
  siteDirty = true;
  if (def.wall) WALLS.dirty = true;
  else {
    b.group = modelFor(key);
    b.group.position.set(b.x, instant ? 0 : -def.h, b.z);
    scene.add(b.group);
    if (key === 'ballista') {
      b.top = modelFor('ballistaTop');
      b.top.position.y = 1.1;
      b.group.add(b.top);
    }
    if (key === 'cc') {
      addFlame(b.group, 1.2, 0.8, 2.6, 0.7);
      addFlame(b.group, -1.2, 0.8, 2.6, 0.7);
    }
    if (key === 'tower') addFlame(b.group, 0.75, 5.7, 0.75, 0.45, false);
  }
  if (!instant) {
    fxDust(b.x, b.z, def.wall ? 3 : 14, 1.2, def.wall ? 0.5 : 0.9);
  } else onBuildingDone(b);
  FLOW.dirty = true;
  return b;
}
function onBuildingDone(b) {
  b.done = true;
  b.prog = 1;
  b.hp = Math.max(b.hp, b.mhp * (b.hpAtDone ?? 1));
  if (b.group) b.group.position.y = 0;
  if (b.def.wall) WALLS.dirty = true;
  if (b.def.key === 'saw') sawClaim(b);
  if (b.def.terr) territoryUpdate();
  G.dirtyEco = true;
}
export function sawPreview(x, z, ignore = -1) {
  // trees in range not claimed by another sawmill
  let n = 0;
  const ix = Math.floor(x + HALF),
    iz = Math.floor(z + HALF);
  for (let dz = -9; dz <= 9; dz++)
    for (let dx = -9; dx <= 9; dx++) {
      if (dx * dx + dz * dz > 81 || !inMap(ix + dx, iz + dz)) continue;
      const c = (iz + dz) * N + ix + dx;
      if (gBlock[c] === 1 && (gClaim[c] < 0 || gClaim[c] === ignore)) n++;
    }
  return n;
}
function sawClaim(b) {
  const ix = Math.floor(b.x + HALF),
    iz = Math.floor(b.z + HALF);
  b.trees = [];
  for (let dz = -9; dz <= 9; dz++)
    for (let dx = -9; dx <= 9; dx++) {
      if (dx * dx + dz * dz > 81 || !inMap(ix + dx, iz + dz)) continue;
      const c = (iz + dz) * N + ix + dx;
      if (gBlock[c] === 1 && gClaim[c] < 0 && b.trees.length < 32) {
        gClaim[c] = b.id;
        b.trees.push(c);
      }
    }
  b.woodRate = Math.min(8, Math.floor(b.trees.length / 4));
}
export function territoryUpdate() {
  terrData.fill(0);
  for (const b of BLD) {
    if (!b.alive || !b.done || !b.def.terr) continue;
    const r = b.def.terr + b.def.w / 2,
      ix = Math.floor(b.x + HALF),
      iz = Math.floor(b.z + HALF),
      R2 = r * r;
    for (let dz = -Math.ceil(r); dz <= r; dz++)
      for (let dx = -Math.ceil(r); dx <= r; dx++) {
        if (dx * dx + dz * dz > R2 || !inMap(ix + dx, iz + dz)) continue;
        terrData[(iz + dz) * N + ix + dx] = 255;
      }
  }
  terrTex.needsUpdate = true;
}

// ---------------------------------------------------------------- damage / destruction
export function bDamage(b, dmg) {
  if (!b.alive) return;
  b.hp -= dmg;
  b.hitT = G.time;
  if (b.def.wall) WALLS.dirty = true;
  if (R() < 0.35) {
    fxDust(b.x + (R() - 0.5) * b.def.w, b.z + (R() - 0.5) * b.def.w, 2, 1, 0.5);
  }
  if (dmg >= 40) {
    fxDebris(b.x, b.z, 2, 3, 0.1);
    Snd.thump(0.25);
  }
  if (b.def.wall && b.mhp - b.hp > 0) FLOW.soft = true; // wall cost depends on hp
  if (b.hp <= 0) bDestroy(b);
}
export function bDestroy(b, quiet = false) {
  if (!b.alive) return;
  b.alive = false;
  b.hp = 0;
  for (const c of b.cells) {
    gBlock[c] = 0;
    gBld[c] = -1;
  }
  siteDirty = true;
  for (const c of b.trees) if (gClaim[c] === b.id) gClaim[c] = -1;
  b.trees = [];
  if (b.group) scene.remove(b.group); // geometry is shared through MODEL_CACHE: never dispose it
  if (b.fire) b.fire = null;
  if (b.def.wall) WALLS.dirty = true;
  FLOW.dirty = true;
  if (b.done && b.def.terr) territoryUpdate();
  G.dirtyEco = true;
  if (sel.b === b) selectNone();
  if (quiet) return;
  const big = b.def.w >= 3;
  fxDebris(b.x, b.z, big ? 22 : 6, big ? 7 : 4, big ? 0.25 : 0.12);
  fxDust(b.x, b.z, big ? 40 : 10, big ? 3 : 1.8, big ? 1.6 : 0.8, 2.2);
  if (big) {
    fxShock(b.x, b.z, b.def.w * 2.2, false);
    fxFlash(b.x, 2, b.z, 40);
  }
  Snd.crash();
  if (inView(b.x, 1, b.z, 4)) camShake(big ? 0.35 : 0.1);
  if (b.def.key === 'house') {
    for (let k = 0; k < 4; k++) zSpawn(0, b.x + (SR.buildings() - 0.5) * 2.4, b.z + (SR.buildings() - 0.5) * 2.4, true);
    G.infected += 4;
    msg(`民居被攻破，涌出 4 只行尸！`, 'warn');
  } else if (b.def.key === 'cc') {
    gameOver(false);
  } else if (!b.def.wall) msg(`${b.def.name}被摧毁`, 'warn');
}

// ---------------------------------------------------------------- per-frame update
const _tgtV = new V3();
export function bUpdate(dt) {
  for (const b of BLD) {
    if (!b.alive) continue;
    const def = b.def;
    if (!b.done) {
      b.prog = Math.min(1, b.prog + dt / def.bt);
      b.hp = Math.min(b.mhp, b.hp + (b.mhp * 0.9 * dt) / def.bt);
      if (b.group) b.group.position.y = -def.h * (1 - b.prog) * 0.85;
      if (def.wall) WALLS.dirty = true;
      if (!def.wall && R() < dt * 6) fxDust(b.x + (R() - 0.5) * def.w, b.z + (R() - 0.5) * def.w, 1, 0.6, 0.6);
      if (b.prog >= 1) {
        b.hpAtDone = b.hp / b.mhp;
        onBuildingDone(b);
      }
      continue;
    }
    if (b.rep > 0) repairStep(b, dt);
    // weapons (b.st = stats of the current upgrade level, see 07b_upgrade.js)
    const st = b.st;
    if (st.range) {
      b.cd -= dt;
      if (b.cd <= 0) {
        const zi = zNearest(b.x, b.z, st.range);
        if (zi >= 0) {
          b.cd = st.rate;
          if (def.key === 'tower') {
            fireProj(b.x, 5.4, b.z, zi, st.dmg, { spd: 40 });
            if (st.multi > 1) {
              const z2 = zNearestExcept(b.x, b.z, st.range, zi);
              if (z2 >= 0) fireProj(b.x + 0.3, 5.4, b.z - 0.3, z2, st.dmg, { spd: 40 });
            }
          } else {
            b.aimYaw = Math.atan2(Z.x[zi] - b.x, Z.z[zi] - b.z);
            fireProj(b.x + Math.sin(b.aimYaw) * 1.3, 2.1, b.z + Math.cos(b.aimYaw) * 1.3, zi, st.dmg, {
              spd: 30,
              splash: st.splash,
              scale: 2.4,
              arc: 1.2,
            });
            b.recoil = 1;
          }
        } else b.cd = 0.15;
      }
      if (b.top) {
        b.top.rotation.y += angDiff(b.top.rotation.y, b.aimYaw) * Math.min(1, dt * 6);
        b.recoil = Math.max(0, (b.recoil || 0) - dt * 3);
        b.top.position.z = 0;
        b.top.position.y = 1.1 - 0.05 * b.recoil;
      }
    }
    // smoke and fire when damaged
    const f = b.hp / b.mhp;
    if (!def.wall && f < 0.6) {
      b.smokeT -= dt;
      if (b.smokeT <= 0) {
        b.smokeT = 0.12 + f * 0.4;
        emit(
          FX.smoke,
          b.x + (R() - 0.5) * def.w * 0.6,
          def.h * 0.6,
          b.z + (R() - 0.5) * def.w * 0.6,
          (R() - 0.5) * 0.3,
          1.2 + R(),
          (R() - 0.5) * 0.3,
          3 + R() * 2,
          1.2 + R(),
        );
      }
      if (f < 0.3 && !b.fire)
        b.fire = addFlame(
          b.group,
          (R() - 0.5) * def.w * 0.4,
          def.h * 0.45,
          (R() - 0.5) * def.w * 0.4,
          0.9 + def.w * 0.15,
        );
    }
  }
  if (FLOW.soft) {
    flowSoftT = (flowSoftT || 0) + dt;
    if (flowSoftT > 2) {
      flowSoftT = 0;
      FLOW.soft = false;
      FLOW.dirty = true;
    }
  }
  if (WALLS.dirty) wallsRebuild();
  if (siteDirty) {
    siteDirty = false;
    siteUpdate(BLD);
  }
}
let siteDirty = true;
let flowSoftT = 0;
export function bRenderBars() {
  for (const b of BLD) {
    if (!b.alive) continue;
    if ((b.hp < b.mhp && (G.time - b.hitT < 5 || !b.done || b.rep > 0)) || sel.b === b)
      hpPush(b.x, b.def.h + 0.6, b.z, Math.min(3, 0.8 + b.def.w * 0.45), b.hp / b.mhp);
  }
}
// wall cells along a 4-connected line from a to b (cells)
export function wallLine(ax, az, bx, bz) {
  const out = [[ax, az]],
    dx = Math.abs(bx - ax),
    dz = Math.abs(bz - az),
    sx = Math.sign(bx - ax),
    sz = Math.sign(bz - az);
  let x = ax,
    z = az,
    ix = 0,
    iz = 0;
  while ((ix < dx || iz < dz) && out.length < 200) {
    if (iz >= dz || (ix < dx && (0.5 + ix) / dx < (0.5 + iz) / dz)) {
      x += sx;
      ix++;
    } else {
      z += sz;
      iz++;
    }
    out.push([x, z]);
  }
  return out;
}
