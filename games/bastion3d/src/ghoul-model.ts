// Allied Scourge Ghoul (食尸鬼) figure: hunched frost-pale undead servant with jagged dorsal ice spines, glowing cyan
// rib-core & eyes, tattered dark-indigo loincloth and elongated frosted claws (distinct from enemy zombies).
import { type Figure, figureGeo, JOINT, PART } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { GHCOL, HSKIN as K } from './hero-look.ts';

function ghoulHead(F: Figure): void {
  F.neck({ col: GHCOL.flesh });
  F.head({ col: GHCOL.flesh, brow: GHCOL.dark });
  // Gaunt skull-like cheekbone ridges + fanged lower jaw
  F.B([0.058, 0.04, 0.056], [0, 1.56, 0.068], PART.head, GHCOL.bone, K.skin, 0.14, [6, 5]);
  // Blazing icy-cyan Scourge eyes (unmistakable allied glow!)
  for (const sx of [-1, 1]) {
    F.B([0.015, 0.01, 0.008], [sx * 0.036, 1.66, 0.125], PART.head, GHCOL.frost, K.eye, 0, [5, 4]);
    // Pointed undead ears
    F.put(
      new THREE.ConeGeometry(0.016, 0.07, 4),
      [sx * 0.115, 1.66, -0.01],
      PART.head,
      GHCOL.flesh,
      [0, 0, -sx * 1.1],
      K.skin,
    );
  }
}

function ghoulBody(F: Figure): void {
  F.torso({ col: GHCOL.flesh, skin: K.skin, w: 0.19, h: 0.27, d: 0.135, chest: 0.21, lump: 0.025 });
  F.hips({ col: GHCOL.rags });
  // Exposed frosted ribs over a luminous cyan necromantic soul-core
  F.B([0.095, 0.11, 0.07], [0, 1.32, 0.05], PART.torso, GHCOL.frost, K.glow, 0, [6, 5]);
  for (let i = 0; i < 3; i++) {
    F.box(0.22, 0.024, 0.14, [0, 1.24 + i * 0.065, 0.04], PART.torso, GHCOL.bone, [0, 0, 0], K.metal);
  }
  // Jagged dorsal ice-bone spine spikes along the hunched back (reads immediately from RTS zoom!)
  for (let i = 0; i < 4; i++) {
    const h = 0.15 - i * 0.018;
    F.put(
      new THREE.ConeGeometry(0.024, h, 4),
      [0, 1.46 - i * 0.1, -0.14 - i * 0.008],
      PART.torso,
      i % 2 === 0 ? GHCOL.claw : GHCOL.bone,
      [-0.95, 0, 0],
      i === 0 ? K.glow : K.metal,
    );
  }
  F.skirt({
    col: GHCOL.rags,
    y0: 0.98,
    h: 0.36,
    r0: 0.17,
    r1: 0.24,
    open: 1.4,
    jag: 0.05,
    seed: 7,
    flare: 0.04,
    folds: 6,
    foldAmp: 0.02,
  });
}

function ghoulLimbs(F: Figure): void {
  for (const s of [1, -1]) {
    F.arm(s, { col: GHCOL.flesh, skin: GHCOL.flesh, glove: GHCOL.dark, gloveSkin: K.leather, cuff: GHCOL.bone });
    const handP = s > 0 ? PART.forearmL : PART.forearmR;
    const [hx, hy, hz] = JOINT.hand(s);
    // Elongated frosted bone claws projecting from both hands
    for (const off of [-0.032, 0, 0.032]) {
      F.put(
        new THREE.ConeGeometry(0.015, 0.22, 4),
        [hx + off * 0.5, hy - 0.12, hz + 0.045 + off],
        handP,
        GHCOL.claw,
        [Math.PI - 0.42, 0, 0],
        K.glow,
      );
    }
    F.leg(s, { col: GHCOL.flesh, skin: GHCOL.flesh, boot: GHCOL.dark, bootH: 0.24, cuff: GHCOL.bone });
  }
}

const ghoulB = (F: Figure): void => {
  ghoulBody(F);
  ghoulHead(F);
  ghoulLimbs(F);
};

export const ghoulGeo = figureGeo(ghoulB);
export const ghoulLo = figureGeo(ghoulB, { lod: 2 });
