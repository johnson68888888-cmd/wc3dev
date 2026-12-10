// 纵火兵 (Firebearer) figure: charred alchemist cowl, brass goggles, back oil canister, scorched coat and burning pot.
import { FIG_COL, type Figure, figureGeo, PART, SKIN, WEAPON_PART } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';

const FB = {
  coat: [0.34, 0.11, 0.035],
  coatDark: [0.16, 0.065, 0.032],
  apron: [0.09, 0.06, 0.038],
  cowl: [0.1, 0.06, 0.042],
  brass: [0.56, 0.38, 0.1],
  tank: [0.28, 0.15, 0.07],
  glove: [0.06, 0.045, 0.035],
  clay: [0.55, 0.26, 0.1],
  wick: [0.35, 0.28, 0.14],
  flame: [1, 0.52, 0.08],
  flameHot: [1, 0.82, 0.24],
} as const satisfies Record<string, Rgb>;

/** Flameproof hood/cowl, lower face respirator wrap and dual gleaming brass welder goggles. */
function pyroHead(F: Figure): void {
  const sk = FIG_COL.skin;
  F.neck({ col: FB.cowl });
  F.head({ col: sk, brow: FB.glove });
  F.hat('hood', { col: FB.cowl, col2: FB.coat });
  F.box(0.15, 0.065, 0.06, [0, 1.59, 0.09], PART.head, FB.apron, [0.1, 0, 0], SKIN.leather);
  for (const sx of [-1, 1]) {
    F.put(
      new THREE.CylinderGeometry(0.034, 0.034, 0.034, 8),
      [sx * 0.042, 1.655, 0.115],
      PART.head,
      FB.brass,
      [Math.PI / 2, 0, 0],
      SKIN.metal,
    );
    F.B([0.022, 0.022, 0.014], [sx * 0.042, 1.655, 0.132], PART.head, FB.flame, SKIN.glow, 0, [7, 5]);
  }
  F.fine(() => {
    F.box(0.14, 0.016, 0.02, [0, 1.655, 0.11], PART.head, FB.brass, [0, 0, 0], SKIN.metal);
  });
}

/** Pressurized brass-banded fuel canister strapped on the back with a blazing pilot wick visible at all LODs. */
function fuelTank(F: Figure): void {
  F.put(new THREE.CylinderGeometry(0.1, 0.105, 0.42, 10), [0, 1.24, -0.2], PART.torso, FB.tank, [0, 0, 0], SKIN.metal);
  F.B([0.095, 0.055, 0.095], [0, 1.45, -0.2], PART.torso, FB.brass, SKIN.metal, 0.05, [8, 6]);
  F.B([0.052, 0.075, 0.052], [0, 1.55, -0.2], PART.torso, FB.flameHot, SKIN.glow, 0.2, [7, 5]);
  F.fine(() => {
    for (const y of [1.12, 1.36]) {
      F.put(
        new THREE.CylinderGeometry(0.112, 0.112, 0.03, 10),
        [0, y, -0.2],
        PART.torso,
        FB.brass,
        [0, 0, 0],
        SKIN.metal,
      );
    }
    const pipe: Vec3[] = [
      [-0.08, 1.44, -0.18],
      [-0.17, 1.48, -0.05],
      [-0.17, 1.38, 0.1],
    ];
    F.T(pipe, 0.016, PART.torso, FB.brass, SKIN.metal, { tub: 6, rad: 5, lump: 0 });
  });
}

/** Burnt-ochre flameproof tunic, heavy scorched leather apron, waist spare fire-pots and armored furnace gauntlets. */
function pyroBody(F: Figure): void {
  const sk = FIG_COL.skin;
  F.torso({ col: FB.coat, w: 0.195, h: 0.27, d: 0.125 });
  F.coat({ col: FB.coat, trim: FB.brass, y0: 1.02, h: 0.36, r0: 0.185, r1: 0.26, open: 0.82, seed: 5 });
  F.hips({ col: FB.coatDark });
  F.belt({ col: FB.apron, buckle: FB.brass });
  F.strap({ sx: 1, col: FB.apron });
  F.strap({ sx: -1, col: FB.apron });
  F.box(0.21, 0.26, 0.016, [0, 1.24, 0.122], PART.torso, FB.apron, [0.06, 0, 0], SKIN.leather);
  F.box(0.26, 0.42, 0.016, [0, 0.86, 0.155], PART.torso, FB.apron, [-0.14, 0, 0], SKIN.leather);
  for (const sx of [-1, 1]) {
    F.B([0.052, 0.058, 0.052], [sx * 0.19, 0.92, 0.06], PART.torso, FB.clay, SKIN.cloth, 0.06, [7, 5]);
    F.arm(sx, {
      col: FB.coat,
      skin: sk,
      glove: FB.glove,
      bracer: FB.brass,
      cuff: FB.brass,
      grip: true,
    });
    F.leg(sx, { col: FB.coatDark, skin: sk, boot: FB.glove, bootH: 0.31, cuff: FB.brass });
  }
}

/** Blazing Greek-fire clay bomb held in the right hand, sized cleanly to read from RTS distance. */
function firePot(F: Figure): void {
  const g = F.J.hand(-1);
  F.B([0.1, 0.11, 0.1], [g[0], g[1] - 0.11, g[2]], WEAPON_PART, FB.clay, SKIN.cloth, 0.08, [10, 8]);
  F.T(
    [
      [g[0], g[1] - 0.19, g[2]],
      [g[0], g[1] - 0.25, g[2]],
    ],
    0.036,
    WEAPON_PART,
    FB.brass,
    SKIN.metal,
    { tub: 2, rad: 6, lump: 0 },
  );
  F.B([0.055, 0.095, 0.055], [g[0], g[1] - 0.33, g[2]], WEAPON_PART, FB.flame, SKIN.glow, 0.22, [8, 6]);
  F.fine(() => {
    F.B([0.032, 0.06, 0.032], [g[0], g[1] - 0.31, g[2]], WEAPON_PART, FB.flameHot, SKIN.glow, 0.15, [6, 5]);
    F.B([0.025, 0.032, 0.025], [g[0], g[1] - 0.26, g[2]], WEAPON_PART, FB.wick, SKIN.cloth, 0.2, [6, 5]);
  });
}

const firebearerB = (F: Figure): void => {
  pyroBody(F);
  pyroHead(F);
  fuelTank(F);
  firePot(F);
};

export const firebearerGeo = figureGeo(firebearerB);
/** LOD 2 shadow proxy. */
export const firebearerLo = figureGeo(firebearerB, { lod: 2 });
