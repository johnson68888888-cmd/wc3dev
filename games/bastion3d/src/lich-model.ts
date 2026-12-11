// Lich King (巫妖王) figure: sculpted gothic Crown of Domination with swept brow-wings, blazing cyan eye-slits &
// flowing frost-silver locks, layered frost-wolf mantle, V-chevron gothic saronite dreadplate with horned skull
// crests & front runed war-tabard, horned dreadlord pauldrons, spiked gauntlets & Frostmourne (frostmourne-model.ts).
import { type Figure, figureGeo, figureRig, JOINT, PART } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { HERO_BUILDS } from './data/hero-builds.ts';
import { buildFrostmourne, LICH_GEAR } from './frostmourne-model.ts';
import { HSKIN as K, LCOL } from './hero-look.ts';

export { LICH_GEAR };

/** Sculpted horned gothic skull crest (cranium, angular brow, cheek flanges & jaw) on chest/belt/pauldrons. */
function skullCrest(F: Figure, p: readonly [number, number, number], s: number, part: number, glowEyes = true): void {
  F.fine(() => {
    const [x, y, z] = p;
    F.B([0.046 * s, 0.042 * s, 0.034 * s], [x, y + 0.01 * s, z], part, LCOL.bone, K.metal, 0.08, [7, 5]);
    F.box(0.068 * s, 0.018 * s, 0.032 * s, [x, y + 0.022 * s, z + 0.015 * s], part, LCOL.silver, [0.22, 0, 0], K.metal);
    F.box(0.036 * s, 0.028 * s, 0.026 * s, [x, y - 0.028 * s, z + 0.01 * s], part, LCOL.bone, [0, 0, 0], K.metal);
    for (const sx of [-1, 1]) {
      F.B(
        [0.011 * s, 0.007 * s, 0.007 * s],
        [x + sx * 0.017 * s, y + 0.006 * s, z + 0.031 * s],
        part,
        glowEyes ? LCOL.frost : LCOL.dark,
        glowEyes ? K.glow : K.metal,
        0,
        [5, 4],
      );
    }
  });
}

function crownSpires(F: Figure): void {
  // Iconic 7-spire Crown of Domination: tall fluted central silver blade + tiered sweeping saronite & silver horns
  F.put(new THREE.ConeGeometry(0.03, 0.38, 4), [0, 1.92, 0.058], PART.head, LCOL.silver, [0.14, 0.78, 0], K.metal);
  for (const sx of [-1, 1]) {
    F.put(
      new THREE.ConeGeometry(0.025, 0.3, 4),
      [sx * 0.068, 1.87, 0.046],
      PART.head,
      LCOL.plate,
      [0.1, 0.78, -sx * 0.2],
      K.metal,
    );
    F.put(
      new THREE.ConeGeometry(0.024, 0.27, 4),
      [sx * 0.122, 1.83, -0.006],
      PART.head,
      LCOL.silver,
      [-0.08, 0.78, -sx * 0.48],
      K.metal,
    );
    F.put(
      new THREE.ConeGeometry(0.02, 0.21, 4),
      [sx * 0.118, 1.75, -0.082],
      PART.head,
      LCOL.plate,
      [-0.48, 0.78, -sx * 0.82],
      K.metal,
    );
    F.box(
      0.086,
      0.025,
      0.044,
      [sx * 0.05, 1.698, 0.118],
      PART.head,
      LCOL.silver,
      [0.22, -sx * 0.2, -sx * 0.3],
      K.metal,
    );
    F.box(0.03, 0.17, 0.065, [sx * 0.098, 1.59, 0.072], PART.head, LCOL.silver, [0.14, -sx * 0.24, sx * 0.24], K.metal);
    F.box(0.032, 0.009, 0.012, [sx * 0.042, 1.662, 0.128], PART.head, LCOL.frost, [0, -sx * 0.18, -sx * 0.26], K.eye);
  }
}

/** Sculpted gothic Crown of Domination over a shadowed face-pit, brow frost diamond & streaming pale Arthas locks. */
function crownHead(F: Figure): void {
  F.neck({ col: LCOL.dark });
  F.head({ col: LCOL.dark, brow: LCOL.dark });
  F.put(
    new THREE.CylinderGeometry(0.108, 0.124, 0.185, 8),
    [0, 1.678, 0.002],
    PART.head,
    LCOL.plate,
    [0, 0.39, 0],
    K.metal,
  );
  F.B([0.114, 0.05, 0.116], [0, 1.758, 0.002], PART.head, LCOL.plate, K.metal, 0.04, [8, 5]);
  crownSpires(F);
  F.put(new THREE.OctahedronGeometry(0.022, 0), [0, 1.738, 0.132], PART.head, LCOL.frost, [0, 0, 0], K.glow);
  F.fine(() => {
    F.box(0.016, 0.112, 0.026, [0, 1.635, 0.134], PART.head, LCOL.silver, [0.06, 0, 0], K.metal);
    for (const sx of [-1, 1]) {
      F.box(
        0.038,
        0.048,
        0.034,
        [sx * 0.078, 1.535, 0.095],
        PART.head,
        LCOL.plate,
        [0.2, -sx * 0.35, sx * 0.38],
        K.metal,
      );
      for (const zOff of [-0.035, -0.085, -0.12]) {
        F.T(
          [
            [sx * 0.078, 1.59, zOff],
            [sx * 0.128, 1.485, zOff - 0.032],
            [sx * 0.15, 1.365, zOff - 0.01],
          ],
          (t) => 0.02 * (1 - 0.58 * t),
          PART.head,
          LCOL.hair,
          K.cloth,
          { tub: 4, rad: 4, lump: 0.15 },
        );
      }
    }
  });
}

/** Layered frost-wolf fur mantle & gothic V-chevron saronite chest ribs framing the horned sternum skull crest. */
function dreadChestDetail(F: Figure): void {
  F.fine(() => {
    F.gorget({ col: LCOL.plate, trim: LCOL.silver, skin: K.metal });
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.92 + (i / 9) * Math.PI * 1.84;
      const x = Math.sin(a) * 0.215;
      const z = Math.cos(a) * 0.128 - 0.028;
      F.B([0.072, 0.042, 0.056], [x, 1.498 - Math.abs(x) * 0.08, z], PART.torso, LCOL.fur, K.cloth, 0.36, [6, 5]);
    }
    F.cuirass({ col: LCOL.plate, trim: LCOL.silver, skin: K.metal, w: 0.258, h: 0.31, d: 0.176 });
    for (let i = 0; i < 3; i++) {
      const y = 1.38 - i * 0.072;
      const z = 0.158 - i * 0.008;
      for (const sx of [-1, 1]) {
        F.box(
          0.115 - i * 0.012,
          0.018,
          0.022,
          [sx * (0.082 - i * 0.008), y, z],
          PART.torso,
          LCOL.silver,
          [0, -sx * 0.24, sx * 0.3],
          K.metal,
        );
      }
    }
    F.box(0.135, 0.46, 0.014, [0, 0.77, 0.165], PART.torso, LCOL.cloak, [-0.04, 0, 0], K.cloth);
    for (const sx of [-1, 1]) {
      F.box(0.014, 0.44, 0.016, [sx * 0.064, 0.77, 0.168], PART.torso, LCOL.silver, [-0.04, 0, 0], K.metal);
    }
    F.box(0.014, 0.3, 0.018, [0, 0.79, 0.17], PART.torso, LCOL.frost, [-0.04, 0, 0], K.glow);
  });
}

/** Heavy runed saronite dreadplate torso, skull sternum plate, recessed chest runes, skull belt & sweeping war-cape. */
function dreadBody(F: Figure): void {
  F.torso({ col: LCOL.plate, skin: K.metal, w: 0.235, h: 0.305, d: 0.155, chest: 0.258, lump: 0.01 });
  F.hips({ col: LCOL.dark });
  dreadChestDetail(F);
  skullCrest(F, [0, 1.345, 0.172], 1.15, PART.torso, true);
  F.box(0.011, 0.13, 0.014, [0, 1.22, 0.166], PART.torso, LCOL.frost, [0, 0, 0], K.glow);
  for (const sx of [-1, 1]) {
    F.box(0.082, 0.009, 0.014, [sx * 0.064, 1.255, 0.162], PART.torso, LCOL.frost, [0, -sx * 0.2, sx * 0.38], K.glow);
  }
  F.belt({ col: LCOL.dark, buckle: LCOL.silver, w: 0.245, d: 0.174 });
  skullCrest(F, [0, 1.03, 0.184], 0.96, PART.torso, true);
  F.skirt({
    col: LCOL.cloak,
    y0: 1.0,
    h: 0.56,
    r0: 0.22,
    r1: 0.34,
    open: 1.0,
    jag: 0.05,
    seed: 19,
    flare: 0.065,
    folds: 8,
    foldAmp: 0.026,
  });
  F.tassets({ col: LCOL.plate, trim: LCOL.silver, h: 0.28 });
  F.cape({ col: LCOL.cloak, lining: LCOL.lining, h: 1.26, r0: 0.19, r1: 0.42, open: 3.6, jag: 0.13, foldAmp: 0.055 });
}

function dreadPauldron(F: Figure, s: number): void {
  const armP = s > 0 ? PART.armL : PART.armR;
  F.pauldron(s, { col: LCOL.plate, trim: LCOL.silver, skin: K.metal, lames: 4, s: 1.54 });
  F.T(
    [
      [s * 0.28, 1.5, 0.01],
      [s * 0.4, 1.59, 0.02],
      [s * 0.45, 1.74, -0.015],
    ],
    (t) => 0.032 * (1 - 0.86 * t),
    armP,
    LCOL.silver,
    K.metal,
    { tub: 5, rad: 5, lump: 0.04 },
  );
  F.put(
    new THREE.ConeGeometry(0.024, 0.18, 4),
    [s * 0.35, 1.495, -0.088],
    armP,
    LCOL.silver,
    [-0.4, 0, -s * 0.96],
    K.metal,
  );
  skullCrest(F, [s * 0.352, 1.435, 0.064], 0.88, armP, true);
  F.box(0.012, 0.009, 0.1, [s * 0.325, 1.53, 0.01], armP, LCOL.frost, [0, 0, -s * 0.35], K.glow);
}

/** Towering spiked dreadlord pauldrons, spiked frost gauntlets & armored gothic greaves. */
function dreadLimbs(F: Figure): void {
  for (const s of [1, -1]) {
    F.arm(s, { col: LCOL.plate, skin: LCOL.dark, glove: LCOL.plate, gloveSkin: K.metal, cuff: LCOL.silver });
    F.bracer(s, { col: LCOL.plate, strap: LCOL.silver, skin: K.metal });
    dreadPauldron(F, s);
    F.fine(() => {
      const [hx, hy, hz] = JOINT.hand(s);
      const foreP = s > 0 ? PART.forearmL : PART.forearmR;
      const shinP = s > 0 ? PART.shinL : PART.shinR;
      F.put(
        new THREE.ConeGeometry(0.018, 0.12, 4),
        [hx + s * 0.045, hy + 0.12, hz - 0.02],
        foreP,
        LCOL.silver,
        [-0.55, 0, -s * 0.7],
        K.metal,
      );
      F.box(0.018, 0.26, 0.026, [s * 0.105, 0.26, 0.072], shinP, LCOL.silver, [0, 0, 0], K.metal);
    });
    F.leg(s, { col: LCOL.dark, skin: LCOL.dark, boot: LCOL.plate, bootH: 0.46, cuff: LCOL.silver, bootSkin: K.metal });
    F.knee(s, { col: LCOL.silver, skin: K.metal });
  }
}

const lichB = (F: Figure): void => {
  dreadBody(F);
  crownHead(F);
  dreadLimbs(F);
  buildFrostmourne(F);
};

/** lich proportions (data/hero-builds.ts): posing pivots `.piv`, rest map `.map` for gear anchors. */
export const LICH_RIG = figureRig(HERO_BUILDS.lich);
export const lichGeo = figureGeo(lichB, { blend: true, ao: true, rig: LICH_RIG });
export const lichLo = figureGeo(lichB, { lod: 2, blend: true, rig: LICH_RIG });
