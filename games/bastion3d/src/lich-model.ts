// Lich King (巫妖王) figure: Crown of Domination spiked warhelm with blazing cyan soul-eyes, frost-wolf fur collar,
// runed saronite dreadplate with horned skull pauldrons, tattered glacial war-cape (PART.cape) and the iconic notched
// Frostmourne runeblade (PART.weapon).
import { type Figure, figureGeo, JOINT, PART, WEAPON_PART as W } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { HSKIN as K, LCOL } from './hero-look.ts';

/** Rest-space Frostmourne tip offset below the right hand grip (m), measured by pose tests. */
export const LICH_GEAR = { tipDrop: 1.24, tipFwd: 0.04 } as const;

function crownSpires(F: Figure): void {
  F.put(new THREE.ConeGeometry(0.036, 0.27, 4), [0, 1.89, 0.052], PART.head, LCOL.silver, [0.06, 0.78, 0], K.metal);
  for (const sx of [-1, 1]) {
    F.put(
      new THREE.ConeGeometry(0.03, 0.22, 4),
      [sx * 0.068, 1.855, 0.036],
      PART.head,
      LCOL.plate,
      [0.04, 0.78, -sx * 0.18],
      K.metal,
    );
    F.put(
      new THREE.ConeGeometry(0.026, 0.19, 4),
      [sx * 0.108, 1.82, -0.02],
      PART.head,
      LCOL.plate,
      [-0.08, 0.78, -sx * 0.36],
      K.metal,
    );
    F.box(0.034, 0.15, 0.06, [sx * 0.11, 1.6, 0.06], PART.head, LCOL.silver, [0.08, 0, sx * 0.14], K.metal);
    F.B([0.015, 0.009, 0.008], [sx * 0.04, 1.662, 0.132], PART.head, LCOL.frost, K.eye, 0, [5, 4]);
  }
}

/** Shadowed visage beneath the Crown of Domination: 5 jagged crown spires, brow frost gem & blazing icy eyes. */
function crownHead(F: Figure): void {
  F.neck({ col: LCOL.dark });
  F.head({ col: LCOL.dark, brow: LCOL.plate });
  F.put(
    new THREE.CylinderGeometry(0.118, 0.132, 0.23, 8),
    [0, 1.66, 0.005],
    PART.head,
    LCOL.plate,
    [0, 0.39, 0],
    K.metal,
  );
  crownSpires(F);
  F.put(new THREE.OctahedronGeometry(0.022, 0), [0, 1.745, 0.128], PART.head, LCOL.frost, [0, 0, 0], K.glow);
  F.fine(() => {
    F.box(0.022, 0.11, 0.026, [0, 1.635, 0.13], PART.head, LCOL.silver, [0, 0, 0], K.metal);
    for (const sx of [-1, 1]) {
      F.T(
        [
          [sx * 0.08, 1.59, -0.05],
          [sx * 0.12, 1.48, -0.08],
          [sx * 0.14, 1.38, -0.06],
        ],
        (t) => 0.022 * (1 - 0.45 * t),
        PART.head,
        LCOL.bone,
        K.cloth,
        { tub: 4, rad: 5, lump: 0.12 },
      );
    }
  });
}

/** Heavy runed saronite dreadplate torso, frosted wolf-fur mantle, glowing rune core, skull belt & plated war-skirt. */
function dreadBody(F: Figure): void {
  F.torso({ col: LCOL.plate, skin: K.metal, w: 0.25, h: 0.31, d: 0.165, chest: 0.27, lump: 0.012 });
  F.hips({ col: LCOL.dark });
  // Thick frost-wolf fur collar mantle around upper shoulders
  F.rag(0.24, 0.29, 0.11, [0, 1.47, -0.01], PART.torso, LCOL.fur, { rows: 2, seg: 14, sz: 0.85, skin: K.cloth });
  // Ribbed silver sternum armor plates + glowing cyan Lich rune core
  F.box(0.26, 0.14, 0.05, [0, 1.35, 0.155], PART.torso, LCOL.silver, [-0.08, 0, 0], K.metal);
  F.box(0.036, 0.19, 0.03, [0, 1.29, 0.174], PART.torso, LCOL.frost, [0, 0, 0], K.glow);
  F.box(0.11, 0.028, 0.03, [0, 1.34, 0.174], PART.torso, LCOL.frost, [0, 0, 0.4], K.glow);
  F.box(0.11, 0.028, 0.03, [0, 1.34, 0.174], PART.torso, LCOL.frost, [0, 0, -0.4], K.glow);
  // Heavy iron belt + pale skull clasp + armored skirt & layered dark-plate tassets
  F.belt({ col: LCOL.dark, buckle: LCOL.bone, w: 0.24, d: 0.17 });
  F.B([0.044, 0.048, 0.038], [0, 1.03, 0.185], PART.torso, LCOL.bone, K.metal, 0, [7, 5]);
  F.skirt({
    col: LCOL.cloak,
    y0: 1.0,
    h: 0.56,
    r0: 0.22,
    r1: 0.33,
    open: 0.95,
    jag: 0.04,
    seed: 19,
    flare: 0.06,
    folds: 8,
    foldAmp: 0.025,
  });
  F.tassets({ col: LCOL.plate, trim: LCOL.silver, h: 0.26 });
  // Long tattered frost-lined Lich King war-cape (PART.cape)
  F.cape({ col: LCOL.cloak, lining: LCOL.lining, h: 1.22, r0: 0.19, r1: 0.38, open: 3.6, jag: 0.11, foldAmp: 0.05 });
}

/** Towering spiked dreadlord pauldrons with skull bosses, spiked frost gauntlets & armored greaves. */
function dreadLimbs(F: Figure): void {
  for (const s of [1, -1]) {
    F.arm(s, { col: LCOL.plate, skin: LCOL.dark, glove: LCOL.plate, gloveSkin: K.metal, cuff: LCOL.silver });
    F.bracer(s, { col: LCOL.plate, strap: LCOL.silver, skin: K.metal });
    F.pauldron(s, { col: LCOL.plate, trim: LCOL.silver, skin: K.metal, lames: 4, s: 1.48 });
    const armP = s > 0 ? PART.armL : PART.armR;
    // Iconic outward-curving shoulder spikes + glowing cyan rune inset on each pauldron
    F.put(
      new THREE.ConeGeometry(0.032, 0.22, 5),
      [s * 0.37, 1.56, 0.01],
      armP,
      LCOL.silver,
      [0, 0, -s * 0.72],
      K.metal,
    );
    F.put(
      new THREE.ConeGeometry(0.026, 0.16, 5),
      [s * 0.33, 1.48, -0.08],
      armP,
      LCOL.plate,
      [-0.35, 0, -s * 0.95],
      K.metal,
    );
    F.B([0.042, 0.044, 0.038], [s * 0.34, 1.44, 0.055], armP, LCOL.bone, K.metal, 0, [6, 5]);
    F.box(0.045, 0.024, 0.08, [s * 0.33, 1.51, 0.03], armP, LCOL.frost, [0, 0, -s * 0.35], K.glow);
    F.leg(s, { col: LCOL.dark, skin: LCOL.dark, boot: LCOL.plate, bootH: 0.44, cuff: LCOL.silver, bootSkin: K.metal });
    F.knee(s, { col: LCOL.silver, skin: K.metal });
  }
}

function frostmourneBlade(F: Figure, X: number, h: number, Z: number): void {
  const segs = 4;
  const len = 1.04;
  for (let i = 0; i < segs; i++) {
    const tm = (i + 0.5) / segs;
    const y = h - 0.12 - tm * len;
    const w = 0.105 * (1 - 0.34 * tm);
    const segH = len / segs + 0.01;
    F.box(0.022, segH, w * 0.6, [X, y, Z], W, LCOL.plate, [0, 0, 0], K.metal);
    F.box(0.012, segH, w, [X, y, Z], W, LCOL.steel, [0, 0, 0], K.metal);
    F.box(0.028, segH * 0.78, 0.022, [X, y, Z], W, LCOL.frost, [0, 0, 0], K.glow);
  }
  for (const sz of [-1, 1]) {
    F.put(
      new THREE.ConeGeometry(0.024, 0.1, 4),
      [X, h - 0.34, Z + sz * 0.072],
      W,
      LCOL.silver,
      [sz * 0.9, 0, 0],
      K.metal,
    );
  }
  F.put(
    new THREE.ConeGeometry(0.036, 0.18, 4),
    [X, h - LICH_GEAR.tipDrop - 0.02, Z],
    W,
    LCOL.steel,
    [Math.PI, Math.PI * 0.25, 0],
    K.metal,
  );
}

/** Frostmourne (霜之哀伤): horned ram-skull crossguard, notched dark-steel runeblade & blazing cyan fuller runes. */
function frostmourne(F: Figure): void {
  const [X, h, Z] = JOINT.hand(-1);
  F.T(
    [
      [X, h + 0.28, Z],
      [X, h - 0.06, Z],
    ],
    0.022,
    W,
    LCOL.leather,
    K.leather,
    { tub: 3, rad: 6, lump: 0.1 },
  );
  F.put(new THREE.OctahedronGeometry(0.036, 0), [X, h + 0.3, Z], W, LCOL.silver, [0, 0, 0], K.metal);
  F.B([0.044, 0.054, 0.044], [X, h - 0.09, Z + 0.015], W, LCOL.bone, K.metal, 0, [7, 5]);
  for (const sz of [-1, 1]) {
    F.T(
      [
        [X, h - 0.08, Z],
        [X, h - 0.06, Z + sz * 0.11],
        [X, h - 0.12, Z + sz * 0.17],
      ],
      (t) => 0.026 * (1 - 0.45 * t),
      W,
      LCOL.silver,
      K.metal,
      { tub: 5, rad: 5, lump: 0.05 },
    );
  }
  frostmourneBlade(F, X, h, Z);
}

const lichB = (F: Figure): void => {
  dreadBody(F);
  crownHead(F);
  dreadLimbs(F);
  frostmourne(F);
};

export const lichGeo = figureGeo(lichB);
export const lichLo = figureGeo(lichB, { lod: 2 });
