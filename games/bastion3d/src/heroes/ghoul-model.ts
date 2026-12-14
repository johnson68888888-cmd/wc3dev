// Allied Scourge Ghoul (食尸鬼) figure: gnarled hunched undead predator with gaunt skull brow, gaping fanged maw,
// hollowed dark ribcage over a blazing cyan necromantic core, gnarled clavicles & shoulder bone-spurs, arched jagged
// dorsal spine, frayed grave-cloth wraps and wicked curved bone scythe-claws.
import { type Figure, figureGeo, figureRig, JOINT, PART } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { HERO_BUILDS } from '../data/hero-builds.ts';
import { GHCOL, HSKIN as K } from './hero-look.ts';

function ghoulHead(F: Figure): void {
  F.neck({ col: GHCOL.flesh });
  F.head({ col: GHCOL.flesh, brow: GHCOL.dark });
  // Sculpted gaunt skull brow overhang, hollow eye-sockets, bony cheekbones & predatory fanged jaw
  F.B([0.076, 0.024, 0.042], [0, 1.695, 0.088], PART.head, GHCOL.flesh, K.skin, 0.16, [7, 5]);
  F.B([0.06, 0.035, 0.068], [0, 1.555, 0.076], PART.head, GHCOL.flesh, K.skin, 0.2, [7, 5]);
  for (const sx of [-1, 1]) {
    F.B([0.026, 0.02, 0.016], [sx * 0.038, 1.662, 0.114], PART.head, GHCOL.dark, K.skin, 0.1, [5, 4]);
    F.B([0.014, 0.008, 0.008], [sx * 0.038, 1.662, 0.128], PART.head, GHCOL.frost, K.eye, 0, [5, 4]);
    F.B([0.024, 0.018, 0.026], [sx * 0.064, 1.622, 0.088], PART.head, GHCOL.bone, K.skin, 0.18, [5, 4]);
    F.put(
      new THREE.ConeGeometry(0.017, 0.1, 4),
      [sx * 0.112, 1.665, -0.028],
      PART.head,
      GHCOL.flesh,
      [0.34, 0, -sx * 1.18],
      K.skin,
    );
    F.fine(() => {
      for (const o of [0.014, 0.034]) {
        F.put(
          new THREE.ConeGeometry(0.006, 0.036, 3),
          [sx * o, 1.578, 0.13],
          PART.head,
          GHCOL.bone,
          [Math.PI - 0.22, 0, 0],
          K.metal,
        );
      }
      // Matted undead hair tendrils hanging off the back of the skull
      F.T(
        [
          [sx * 0.045, 1.71, -0.06],
          [sx * 0.075, 1.6, -0.12],
          [sx * 0.085, 1.49, -0.13],
        ],
        (t) => 0.014 * (1 - 0.65 * t),
        PART.head,
        GHCOL.dark,
        K.cloth,
        { tub: 4, rad: 4, lump: 0.18 },
      );
    });
  }
}

function ghoulRibs(F: Figure): void {
  // Deep darkened thoracic cavity housing a glowing cyan necromantic core behind sharp arched bone ribs
  F.B([0.115, 0.13, 0.085], [0, 1.31, 0.052], PART.torso, GHCOL.dark, K.skin, 0.15, [6, 5]);
  F.B([0.08, 0.095, 0.065], [0, 1.31, 0.072], PART.torso, GHCOL.frost, K.glow, 0, [6, 5]);
  for (let i = 0; i < 4; i++) {
    const y = 1.19 + i * 0.062;
    const w = 0.12 + i * 0.014;
    for (const sx of [-1, 1]) {
      F.T(
        [
          [sx * 0.02, y + 0.02, 0.152],
          [sx * w * 0.85, y, 0.136],
          [sx * w, y - 0.02, 0.032],
        ],
        0.012,
        PART.torso,
        GHCOL.bone,
        K.metal,
        { tub: 4, rad: 4, lump: 0.06 },
      );
    }
  }
}

function ghoulBody(F: Figure): void {
  F.torso({ col: GHCOL.flesh, skin: K.skin, w: 0.165, h: 0.275, d: 0.128, chest: 0.19, lump: 0.055 });
  F.hips({ col: GHCOL.rags });
  ghoulRibs(F);
  // Hunched upper-back feral muscle hump + protruding bony clavicles (breaks up mannequin shoulder spheres!)
  F.B([0.155, 0.09, 0.115], [0, 1.49, -0.055], PART.torso, GHCOL.flesh, K.skin, 0.34, [8, 6]);
  F.fine(() => {
    for (const sx of [-1, 1]) {
      F.T(
        [
          [sx * 0.03, 1.47, 0.11],
          [sx * 0.15, 1.5, 0.075],
          [sx * 0.24, 1.47, 0.01],
        ],
        0.016,
        PART.torso,
        GHCOL.bone,
        K.metal,
        { tub: 4, rad: 4, lump: 0.08 },
      );
      F.put(
        new THREE.ConeGeometry(0.02, 0.16, 4),
        [sx * 0.145, 1.485, -0.125],
        PART.torso,
        GHCOL.bone,
        [-1.18, 0, -sx * 0.42],
        K.metal,
      );
    }
  });
  // Pronounced jagged bone-spine ridge along the hunched back
  for (let i = 0; i < 6; i++) {
    const y = 1.53 - i * 0.078;
    F.put(
      new THREE.ConeGeometry(0.022, 0.18 - i * 0.014, 4),
      [0, y, -0.165],
      PART.torso,
      i === 0 ? GHCOL.frost : GHCOL.bone,
      [-1.08, 0, 0],
      i === 0 ? K.glow : K.metal,
    );
  }
  F.skirt({
    col: GHCOL.rags,
    y0: 0.98,
    h: 0.36,
    r0: 0.16,
    r1: 0.24,
    open: 1.5,
    jag: 0.1,
    seed: 7,
    flare: 0.055,
    folds: 6,
    foldAmp: 0.028,
  });
}

function ghoulLimbs(F: Figure): void {
  for (const s of [1, -1]) {
    // bare flesh hands: a near-black glove read as a gap between the forearm and the claws
    F.arm(s, { col: GHCOL.flesh, skin: GHCOL.flesh, cuff: GHCOL.rags });
    const armP = s > 0 ? PART.armL : PART.armR;
    const handP = s > 0 ? PART.forearmL : PART.forearmR;
    const [hx, hy, hz] = JOINT.hand(s);
    // Ragged torn grave-wraps over upper shoulders & forearms + wicked curved bony scythe-claws
    F.fine(() => {
      F.B([0.078, 0.065, 0.078], [s * 0.22, 1.46, -0.015], armP, GHCOL.rags, K.cloth, 0.36, [6, 5]);
      F.bracer(s, { col: GHCOL.rags, strap: GHCOL.bone, skin: K.cloth });
    });
    for (const off of [-0.032, 0, 0.032]) {
      F.T(
        [
          [hx + off * 0.45, hy - 0.035, hz + 0.02 + off],
          [hx + off * 0.55, hy - 0.165, hz + 0.08 + off],
          [hx + off * 0.62, hy - 0.29, hz + 0.175 + off],
        ],
        (t) => 0.015 * (1 - 0.86 * t),
        handP,
        GHCOL.claw,
        K.metal,
        { tub: 4, rad: 4, lump: 0 },
      );
    }
    F.leg(s, { col: GHCOL.flesh, skin: GHCOL.flesh, boot: GHCOL.dark, bootH: 0.24, cuff: GHCOL.rags });
  }
}

const ghoulB = (F: Figure): void => {
  ghoulBody(F);
  ghoulHead(F);
  ghoulLimbs(F);
};

/** ghoul proportions (data/hero-builds.ts): posing pivots `.piv`, rest map `.map` for gear anchors. */
export const GHOUL_RIG = figureRig(HERO_BUILDS.ghoul);
export const ghoulGeo = figureGeo(ghoulB, { blend: true, ao: true, rig: GHOUL_RIG });
export const ghoulLo = figureGeo(ghoulB, { lod: 2, blend: true, rig: GHOUL_RIG });
