// Allied Scourge Ghoul (食尸鬼) figure: gaunt grave-grey undead predator with sunken skull brow, gaping fanged maw,
// arched exposed ribs over a glowing cyan necromantic core, jagged dorsal bone-spine, tattered wraps & long talons.
import { type Figure, figureGeo, JOINT, PART } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { GHCOL, HSKIN as K } from './hero-look.ts';

function ghoulHead(F: Figure): void {
  F.neck({ col: GHCOL.flesh });
  F.head({ col: GHCOL.flesh, brow: GHCOL.dark });
  // Deep sunken eye sockets, gaunt bony cheekbones & gaping fanged lower jaw
  F.B([0.064, 0.036, 0.066], [0, 1.555, 0.072], PART.head, GHCOL.flesh, K.skin, 0.16, [7, 5]);
  F.box(0.068, 0.022, 0.036, [0, 1.575, 0.112], PART.head, GHCOL.dark, [0.15, 0, 0], K.skin);
  for (const sx of [-1, 1]) {
    F.B([0.022, 0.018, 0.012], [sx * 0.038, 1.662, 0.118], PART.head, GHCOL.dark, K.skin, 0, [5, 4]);
    F.B([0.013, 0.008, 0.007], [sx * 0.038, 1.662, 0.128], PART.head, GHCOL.frost, K.eye, 0, [5, 4]);
    F.put(
      new THREE.ConeGeometry(0.017, 0.095, 4),
      [sx * 0.115, 1.665, -0.025],
      PART.head,
      GHCOL.flesh,
      [0.32, 0, -sx * 1.15],
      K.skin,
    );
    F.fine(() => {
      for (const o of [0.015, 0.034]) {
        F.put(
          new THREE.ConeGeometry(0.006, 0.032, 3),
          [sx * o, 1.575, 0.128],
          PART.head,
          GHCOL.bone,
          [Math.PI - 0.2, 0, 0],
          K.metal,
        );
      }
    });
  }
}

function ghoulRibs(F: Figure): void {
  // Glowing cyan necromantic core nestled behind curved protruding bone ribs
  F.B([0.088, 0.105, 0.075], [0, 1.31, 0.065], PART.torso, GHCOL.frost, K.glow, 0, [6, 5]);
  for (let i = 0; i < 4; i++) {
    const y = 1.195 + i * 0.062;
    const w = 0.115 + i * 0.014;
    for (const sx of [-1, 1]) {
      F.T(
        [
          [sx * 0.022, y + 0.018, 0.145],
          [sx * w * 0.82, y, 0.132],
          [sx * w, y - 0.02, 0.035],
        ],
        0.012,
        PART.torso,
        GHCOL.bone,
        K.metal,
        { tub: 4, rad: 4, lump: 0.05 },
      );
    }
  }
}

function ghoulBody(F: Figure): void {
  F.torso({ col: GHCOL.flesh, skin: K.skin, w: 0.165, h: 0.27, d: 0.125, chest: 0.185, lump: 0.045 });
  F.hips({ col: GHCOL.rags });
  ghoulRibs(F);
  // Pronounced jagged bone-spine & shoulder-blade spurs along the hunched back (reads immediately from RTS zoom)
  for (let i = 0; i < 5; i++) {
    const y = 1.51 - i * 0.085;
    F.put(
      new THREE.ConeGeometry(0.022, 0.17 - i * 0.015, 4),
      [0, y, -0.155],
      PART.torso,
      i === 0 ? GHCOL.frost : GHCOL.bone,
      [-1.02, 0, 0],
      i === 0 ? K.glow : K.metal,
    );
  }
  F.fine(() => {
    for (const sx of [-1, 1]) {
      F.put(
        new THREE.ConeGeometry(0.018, 0.14, 4),
        [sx * 0.13, 1.48, -0.12],
        PART.torso,
        GHCOL.bone,
        [-1.12, 0, -sx * 0.36],
        K.metal,
      );
    }
  });
  F.skirt({
    col: GHCOL.rags,
    y0: 0.98,
    h: 0.34,
    r0: 0.16,
    r1: 0.23,
    open: 1.5,
    jag: 0.09,
    seed: 7,
    flare: 0.05,
    folds: 6,
    foldAmp: 0.025,
  });
}

function ghoulLimbs(F: Figure): void {
  for (const s of [1, -1]) {
    F.arm(s, { col: GHCOL.flesh, skin: GHCOL.flesh, glove: GHCOL.dark, gloveSkin: K.leather, cuff: GHCOL.rags });
    const handP = s > 0 ? PART.forearmL : PART.forearmR;
    const [hx, hy, hz] = JOINT.hand(s);
    // Wicked curved bony scythe-claws projecting forward-down from both gaunt hands
    for (const off of [-0.032, 0, 0.032]) {
      F.T(
        [
          [hx + off * 0.45, hy - 0.04, hz + 0.02 + off],
          [hx + off * 0.55, hy - 0.16, hz + 0.075 + off],
          [hx + off * 0.6, hy - 0.27, hz + 0.155 + off],
        ],
        (t) => 0.014 * (1 - 0.85 * t),
        handP,
        GHCOL.claw,
        K.metal,
        { tub: 4, rad: 4, lump: 0 },
      );
    }
    F.leg(s, { col: GHCOL.flesh, skin: GHCOL.flesh, boot: GHCOL.dark, bootH: 0.22, cuff: GHCOL.rags });
  }
}

const ghoulB = (F: Figure): void => {
  ghoulBody(F);
  ghoulHead(F);
  ghoulLimbs(F);
};

export const ghoulGeo = figureGeo(ghoulB);
export const ghoulLo = figureGeo(ghoulB, { lod: 2 });
