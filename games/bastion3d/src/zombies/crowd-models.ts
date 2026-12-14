// Zombie crowd geometry: walker and runner figures, plus every variant's full / far / distant / farthest LOD (ZGEO).

import { FIG_COL, type Figure, figureGeo } from '@wc3dev/figure';
import type { Rgb } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { fattyB } from './fatty-model.ts';
import { walkerBloat } from './zombie-bloat-model.ts';
import { fattyChampion, fattyLeader } from './zombie-brute-models.ts';
import { runnerElite, walkerLeader } from './zombie-elite-models.ts';
import { walkerRam } from './zombie-ram-model.ts';

const ZK: Record<string, Rgb> = {
  shirt: [0.13, 0.11, 0.085],
  coat: [0.085, 0.07, 0.058],
  shirt2: [0.075, 0.085, 0.1],
  pants: [0.055, 0.055, 0.065],
  pants2: [0.09, 0.075, 0.05],
  hair: [0.03, 0.025, 0.02],
};
// walker A: torn shirt, one bare arm, a lost shoe
const walkerA = (F: Figure): void => {
  const sk = FIG_COL.zskin;
  const C = FIG_COL;
  F.torso({ col: ZK.shirt, hunch: 0.15 });
  F.skirt({ col: ZK.shirt, y0: 1.04, h: 0.1, r0: 0.18, r1: 0.2, jag: 0.09, seed: 1 });
  F.fine(() => F.B([0.075, 0.09, 0.045], [0.09, 1.12, 0.105], 0, sk, 1, 0.15, [8, 6]));
  F.hips({ col: ZK.pants });
  F.belt({ buckle: null });
  F.neck({ col: sk });
  F.head({ col: sk, zombie: true, jaw: 0.02 });
  F.hair({ col: ZK.hair, style: 'tufts', seed: 2 });
  F.wound({ p: [0.1, 1.2, 0.12] });
  F.wound({ p: [-0.06, 1.5, 0.08], s: 0.6 });
  F.arm(1, { col: ZK.shirt, skin: sk, sleeve: 'torn', claw: true, seed: 3 });
  F.arm(-1, { col: ZK.shirt, skin: sk, sleeve: 'none', claw: true, seed: 4 });
  F.leg(1, { col: ZK.pants, skin: sk, pants: 'torn', boot: C.dark, bootH: 0, seed: 5 });
  F.leg(-1, { col: ZK.pants, skin: sk, pants: 'long', boot: null, seed: 6 });
};
// walker B: townsman in a ragged long coat
const walkerB = (F: Figure): void => {
  const sk = FIG_COL.zskinPale;
  const C = FIG_COL;
  F.torso({ col: ZK.coat, hunch: 0.15, w: 0.205 });
  F.fine(() => F.B([0.06, 0.2, 0.03], [0, 1.26, 0.115], 0, ZK.shirt2, 0, 0.08, [8, 8]));
  F.skirt({ col: ZK.coat, y0: 1.02, h: 0.38, r0: 0.19, r1: 0.24, open: 0.9, jag: 0.12, seed: 8 });
  F.hips({ col: ZK.pants2 });
  F.neck({ col: sk });
  F.head({ col: sk, zombie: true, jaw: 0.035 });
  F.hair({ col: ZK.hair, style: 'short' });
  F.collar({ col: ZK.coat, y: 1.45 });
  F.wound({ p: [-0.14, 1.36, 0.08], s: 0.8 });
  F.arm(1, { col: ZK.coat, skin: sk, sleeve: 'long', claw: true, seed: 9 });
  F.arm(-1, { col: ZK.coat, skin: sk, sleeve: 'torn', claw: true, seed: 10 });
  F.leg(1, { col: ZK.pants2, skin: sk, pants: 'long', boot: C.leather, bootH: 0.1, seed: 11 });
  F.leg(-1, { col: ZK.pants2, skin: sk, pants: 'torn', boot: C.leather, bootH: 0.0, seed: 12 });
};
// runner: lean crimson-streaked feral ghoul, exposed ribs, dark long claws, bare feet
const runnerB = (F: Figure): void => {
  const sk: Rgb = [0.27, 0.135, 0.12];
  const rib: Rgb = [0.36, 0.3, 0.22];
  const claw: Rgb = [0.06, 0.025, 0.02];
  F.torso({ col: sk, skin: 1, w: 0.175, d: 0.115, chest: 0.06, hunch: 0.28, lump: 0.09 });
  F.fine(() => {
    for (let i = 0; i < 4; i++)
      for (const sx of [-1, 1])
        F.T(
          [
            [sx * 0.05, 1.33 - i * 0.055, 0.115],
            [sx * 0.13, 1.3 - i * 0.055, 0.08],
            [sx * 0.17, 1.25 - i * 0.05, 0.0],
          ],
          0.009,
          0,
          rib,
          1,
          { tub: 4, rad: 4, lump: 0 },
        );
  });
  F.hips({ col: ZK.pants2, w: 0.165 });
  F.neck({ col: sk, r: 0.048 });
  F.head({ col: sk, zombie: true, jaw: 0.06 });
  F.hair({ col: ZK.hair, style: 'tufts', seed: 7 });
  F.wound({ p: [-0.08, 1.15, 0.11], s: 1.25 });
  F.wound({ p: [0.12, 1.35, -0.1], s: 1.0 });
  for (const sx of [1, -1]) {
    F.arm(sx, { col: sk, skin: sk, sleeve: 'none', claw: true, r: 0.9, seed: 13 + (sx < 0 ? 1 : 0) });
    const h = F.J.hand(sx);
    const fore = sx > 0 ? 7 : 8;
    // Tapered predatory claw blades instead of boxy blocks (single spike at far LOD, twin curved talons at full LOD).
    F.put(new THREE.ConeGeometry(0.022, 0.19, 4), [h[0], h[1] - 0.11, h[2] + 0.048], fore, claw, [
      Math.PI - 0.42,
      0,
      0,
    ]);
    F.fine(() => {
      for (const ox of [-0.016, 0.016]) {
        F.T(
          [
            [h[0] + ox, h[1] - 0.02, h[2] + 0.015],
            [h[0] + ox * 1.1, h[1] - 0.1, h[2] + 0.052],
            [h[0] + ox * 0.9, h[1] - 0.175, h[2] + 0.095],
          ],
          (t) => 0.013 * (1 - 0.8 * t),
          fore,
          claw,
          1,
          { tub: 3, rad: 4, lump: 0 },
        );
      }
    });
  }
  F.leg(1, { col: ZK.pants2, skin: sk, pants: 'shorts', boot: null, r: 0.92, seed: 15 });
  F.leg(-1, { col: ZK.pants2, skin: sk, pants: 'torn', boot: null, r: 0.92, seed: 16 });
};
/** Zombie variants per type (walker, runner, fatty): the common looks first (picked by Z.vr), then the ranked ones
 *  (ZVAR_RANK); full, far, distant and farthest LOD geometry each. */
export const ZGEO: {
  hi: THREE.BufferGeometry;
  lo: THREE.BufferGeometry;
  lo2: THREE.BufferGeometry;
  lo3: THREE.BufferGeometry;
}[][] = [
  [walkerA, walkerB, walkerLeader, walkerBloat, walkerRam],
  [runnerB, runnerElite],
  [fattyB, fattyLeader, fattyChampion],
].map((vs) =>
  vs.map((b) => ({
    hi: figureGeo(b, { lump: 0.08 }),
    lo: figureGeo(b, { lod: 1, lump: 0.08 }),
    lo2: figureGeo(b, { lod: 2, lump: 0.08 }),
    lo3: figureGeo(b, { lod: 3, lump: 0.08 }),
  })),
);
/** Common variants per type. */
export const ZVAR_COMMON = [2, 1, 1] as const;
/** Variant of each type per Z.rank (data/zombies.ts ZRANK: none, elite, champion, leader, bloat, ram); -1
 *  or absent: a common one. */
export const ZVAR_RANK: readonly (readonly number[])[] = [
  [-1, -1, -1, 2, 3, 4],
  [-1, 1, -1, -1],
  [-1, -1, 2, 1],
];
