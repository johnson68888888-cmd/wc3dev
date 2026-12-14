// Blademaster (烈刃剑圣) figure: warrior topknot & crimson headband, giant prayer beads over a battle-hardened torso,
// asymmetrical crimson-lacquered samurai pauldron, wide hakama skirt, iconic tall clan back battle-banner, flowing
// back war-sash (PART.cape) and a sweeping curved molten-runic Odachi (PART.weapon).
import { type Figure, figureGeo, figureRig, JOINT, PART, WEAPON_PART as W } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { HERO_BUILDS } from '../data/hero-builds.ts';
import { BCOL, HSKIN as K } from './hero-look.ts';

/** Rest-space blade tip offset below the right hand grip (m), measured by pose tests. */
export const BLADE_GEAR = { tipDrop: 1.18, tipFwd: 0.13 } as const;

/** Bare weathered warrior face, glowing amber eyes, crimson headband with trailing tails, and curved topknot. */
function head(F: Figure): void {
  F.neck({ col: BCOL.skin });
  F.head({ col: BCOL.skin, brow: BCOL.hair });
  F.hair({ col: BCOL.hair });
  // Crimson hachimaki headband around the brow
  const band: Vec3[] = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return [Math.sin(a) * 0.106, 1.705 + 0.008 * Math.cos(a), 0.022 + Math.cos(a) * 0.115];
  });
  F.T(band, 0.014, PART.head, BCOL.crimson, K.cloth, { tub: 14, rad: 5, lump: 0.08, closed: true });
  // Samurai topknot ponytail rising from crown and sweeping back
  F.B([0.03, 0.018, 0.03], [0, 1.795, -0.025], PART.head, BCOL.gold, K.metal, 0, [8, 6]);
  F.T(
    [
      [0, 1.79, -0.025],
      [0, 1.88, -0.085],
      [0, 1.86, -0.195],
      [0, 1.76, -0.255],
    ],
    (t) => 0.034 * (1 - 0.65 * t),
    PART.head,
    BCOL.hair,
    K.cloth,
    { tub: 7, rad: 6, lump: 0.12 },
  );
  // Fierce glowing flame eyes
  for (const sx of [-1, 1]) {
    F.B([0.011, 0.007, 0.005], [sx * 0.038, 1.656, 0.138], PART.head, BCOL.flame, K.eye, 0, [5, 4]);
  }
  F.fine(() => {
    // Twin trailing crimson headband ties fluttering from the back knot
    for (const sx of [-1, 1]) {
      F.T(
        [
          [sx * 0.02, 1.7, -0.1],
          [sx * 0.075, 1.66, -0.22],
          [sx * 0.12, 1.59, -0.32],
        ],
        (t) => 0.014 * (1 - 0.55 * t),
        PART.head,
        BCOL.crimson,
        K.cloth,
        { tub: 4, rad: 4, lump: 0.05 },
      );
    }
    // Fierce goatee & jaw beard
    F.B([0.042, 0.035, 0.036], [0, 1.56, 0.096], PART.head, BCOL.hair, K.cloth, 0.2, [8, 6]);
    F.B([0.022, 0.042, 0.022], [0, 1.535, 0.105], PART.head, BCOL.hair, K.cloth, 0.18, [6, 5]);
  });
}

/** Athletic warrior torso, diagonal war-wrap, iconic WC3 giant prayer beads, crimson obi sash & flared hakama skirt. */
function body(F: Figure): void {
  F.torso({ col: BCOL.skin, skin: K.skin, w: 0.22, h: 0.29, d: 0.145, chest: 0.24, lump: 0.015 });
  F.hips({ col: BCOL.cloth });
  // Asymmetric crimson battle-sash & lacquer rib wrap across the chest
  F.strap({ sx: 1, col: BCOL.crimson, w: 0.048 });
  F.rag(0.195, 0.215, 0.2, [0, 1.15, 0], PART.torso, BCOL.lacquer, {
    rows: 2,
    seg: 14,
    sz: 0.74,
    skin: K.leather,
  });
  // Iconic WC3 oversized crimson-lacquered prayer beads looping around neck & upper chest
  const beads = 10;
  for (let i = 0; i < beads; i++) {
    const a = (i / beads) * Math.PI * 2;
    const bx = Math.sin(a) * 0.175;
    const bz = Math.cos(a) * 0.145 + 0.025;
    const by = 1.43 - Math.max(0, Math.cos(a)) * 0.13 + Math.min(0, Math.cos(a)) * 0.03;
    F.B([0.038, 0.038, 0.038], [bx, by, bz], PART.torso, BCOL.bead, K.metal, 0, [7, 5]);
  }
  F.fine(() => {
    // Gold spacer rings between the front prayer beads
    for (let i = -2; i <= 2; i++) {
      const a = ((i + 0.5) / beads) * Math.PI * 2;
      const bx = Math.sin(a) * 0.175;
      const bz = Math.cos(a) * 0.145 + 0.025;
      const by = 1.43 - Math.max(0, Math.cos(a)) * 0.13;
      F.B([0.016, 0.016, 0.016], [bx, by, bz], PART.torso, BCOL.gold, K.metal, 0, [5, 4]);
    }
  });
  // Wide crimson obi sash + gold waist clasp + split pleated charcoal hakama skirt
  F.belt({ col: BCOL.crimson, buckle: BCOL.gold, w: 0.22, d: 0.158 });
  F.skirt({
    col: BCOL.cloth,
    y0: 0.99,
    h: 0.5,
    r0: 0.21,
    r1: 0.31,
    open: 1.05,
    jag: 0.025,
    seed: 11,
    flare: 0.05,
    folds: 8,
    foldAmp: 0.022,
  });
  F.tassets({ col: BCOL.crimsonDk, trim: BCOL.gold, h: 0.22 });
}

/** Asymmetrical samurai arms (oversized crimson-gold left sode pauldron, agile right arm) & armored shin greaves. */
function limbs(F: Figure): void {
  for (const s of [1, -1]) {
    F.arm(s, { col: BCOL.skin, skin: BCOL.skin, glove: BCOL.lacquer, gloveSkin: K.leather, cuff: BCOL.gold });
    F.bracer(s, { col: BCOL.lacquer, strap: BCOL.gold, skin: K.metal });
    const armP = s > 0 ? PART.armL : PART.armR;
    if (s > 0) {
      F.pauldron(1, { col: BCOL.crimson, trim: BCOL.gold, skin: K.metal, lames: 4, s: 1.42 });
      F.box(0.055, 0.032, 0.12, [0.31, 1.54, 0], armP, BCOL.flame, [0, 0, -0.38], K.glow);
    } else {
      F.pauldron(-1, { col: BCOL.lacquer, trim: BCOL.gold, skin: K.metal, lames: 2, s: 0.95 });
    }
    F.leg(s, { col: BCOL.cloth, skin: BCOL.skin, boot: BCOL.lacquer, bootH: 0.38, cuff: BCOL.gold, bootSkin: K.metal });
    F.knee(s, { col: BCOL.crimson, skin: K.metal });
  }
}

/** Iconic WC3 clan battle-banner mounted on the back (PART.torso) + dynamic crimson war-sash streamers (PART.cape). */
function banner(F: Figure): void {
  const z = -0.175;
  // Vertical iron-lacquered staff + crossbar + spear finial
  F.T(
    [
      [0, 1.02, z + 0.02],
      [0, 1.72, z],
      [0, 2.46, z - 0.04],
    ],
    0.017,
    PART.torso,
    BCOL.lacquer,
    K.metal,
    { tub: 4, rad: 6, lump: 0 },
  );
  F.box(0.5, 0.022, 0.022, [0, 2.38, z - 0.038], PART.torso, BCOL.gold, [0, 0, 0], K.metal);
  F.put(new THREE.ConeGeometry(0.032, 0.14, 5), [0, 2.54, z - 0.042], PART.torso, BCOL.gold, [0, 0, 0], K.metal);
  // Crimson vertical clan banner cloth with gold top/bottom trim and molten flame emblem
  F.box(0.42, 0.78, 0.016, [0, 1.98, z - 0.052], PART.torso, BCOL.crimson, [0.05, 0, 0], K.cloth);
  F.box(0.44, 0.036, 0.022, [0, 1.6, z - 0.036], PART.torso, BCOL.gold, [0.05, 0, 0], K.metal);
  // Glowing clan flame sigil (readable from RTS zoom!)
  F.box(0.11, 0.24, 0.022, [0, 2.02, z - 0.054], PART.torso, BCOL.flame, [0.05, 0, 0.38], K.glow);
  F.box(0.11, 0.24, 0.022, [0, 2.02, z - 0.054], PART.torso, BCOL.flame, [0.05, 0, -0.38], K.glow);
  F.fine(() => {
    // Banner end-caps & mounting loops
    for (const sx of [-1, 1]) {
      F.B([0.022, 0.022, 0.022], [sx * 0.255, 2.38, z - 0.038], PART.torso, BCOL.gold, K.metal, 0, [6, 5]);
      F.box(0.024, 0.78, 0.02, [sx * 0.205, 1.98, z - 0.052], PART.torso, BCOL.gold, [0.05, 0, 0], K.metal);
    }
    F.box(0.14, 0.06, 0.07, [0, 1.24, z + 0.03], PART.torso, BCOL.lacquer, [0, 0, 0], K.metal);
  });
  // Flowing crimson war-sash hanging below shoulder hinge (PART.cape ripples with speed, slash & bladestorm!)
  F.cape({ col: BCOL.crimson, lining: BCOL.gold, h: 1.05, r0: 0.16, r1: 0.3, open: 4.1, jag: 0.08, foldAmp: 0.045 });
}

/**
 * Sweeping 1.2 m curved molten-runic Odachi extending from the right hand grip along -Y with cutting edge toward +Z.
 */
function odachi(F: Figure): void {
  const [X, h, Z] = JOINT.hand(-1);
  // Two-hand tsuka hilt (+0.26 m above grip) + gold kashira pommel + circular ornate tsuba guard
  F.T(
    [
      [X, h + 0.26, Z - 0.01],
      [X, h - 0.06, Z],
    ],
    0.021,
    W,
    BCOL.crimsonDk,
    K.leather,
    { tub: 3, rad: 6, lump: 0.12 },
  );
  F.B([0.028, 0.026, 0.028], [X, h + 0.275, Z - 0.012], W, BCOL.gold, K.metal, 0, [7, 5]);
  F.put(new THREE.CylinderGeometry(0.068, 0.068, 0.018, 8), [X, h - 0.07, Z], W, BCOL.gold, [0, 0, 0], K.metal);
  // Curved Odachi blade segments: dark tempered spine + bright honed cutting edge + molten glowing fuller runes
  const segs = 5;
  const len = 1.12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const y = h - 0.08 - tm * len;
    const curve = tm * tm * BLADE_GEAR.tipFwd;
    const pitch = Math.atan2((t1 * t1 - t0 * t0) * BLADE_GEAR.tipFwd, len / segs);
    const w = 0.074 * (1 - 0.35 * tm);
    const segH = len / segs + 0.012;
    F.box(0.016, segH, w * 0.55, [X, y, Z + curve - w * 0.2], W, BCOL.spine, [pitch, 0, 0], K.metal);
    F.box(0.01, segH, w * 0.65, [X, y, Z + curve + w * 0.22], W, BCOL.steel, [pitch, 0, 0], K.metal);
    if (i < segs - 1) {
      F.box(0.02, segH * 0.85, 0.016, [X, y, Z + curve + 0.004], W, BCOL.flame, [pitch, 0, 0], K.glow);
    }
  }
  // Tapered kissaki razor tip
  F.put(
    new THREE.ConeGeometry(0.026, 0.15, 4),
    [X, h - BLADE_GEAR.tipDrop - 0.05, Z + BLADE_GEAR.tipFwd + 0.015],
    W,
    BCOL.steel,
    [Math.PI - 0.22, Math.PI * 0.25, 0],
    K.metal,
  );
  F.fine(() => {
    // Gold habaki blade collar & diamond-cord hilt bands
    F.box(0.032, 0.042, 0.056, [X, h - 0.095, Z + 0.004], W, BCOL.gold, [0, 0, 0], K.metal);
    for (let k = 0; k < 4; k++) {
      F.box(0.046, 0.014, 0.046, [X, h + 0.02 + k * 0.058, Z - k * 0.002], W, BCOL.gold, [0, 0.78, 0], K.metal);
    }
  });
}

const bladeB = (F: Figure): void => {
  body(F);
  head(F);
  limbs(F);
  banner(F);
  odachi(F);
};

/** blade proportions (data/hero-builds.ts): posing pivots `.piv`, rest map `.map` for gear anchors. */
export const BLADE_RIG = figureRig(HERO_BUILDS.blade);
export const bladeGeo = figureGeo(bladeB, { blend: true, ao: true, rig: BLADE_RIG });
export const bladeLo = figureGeo(bladeB, { lod: 2, blend: true, rig: BLADE_RIG });
