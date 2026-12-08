// Bloater figure (ZRANK.bloat) on the walker rig (FIG_PIV): the fatty's body, arms and legs (fatty-model.ts) scaled
// onto the human pivots, with a swollen, glowing belly.
import { FIG_COL, type Figure, PART } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { fattyOnWalker } from './fatty-model.ts';

/** Pus green of the belly's blisters (emissive). */
const PUS: Vec3 = [0.35, 0.55, 0.12];
const BODY_S: Vec3 = [0.72, 0.72, 0.72];
const ARM_S: Vec3 = [0.72, 0.72, 0.72];
const LEG_S: Vec3 = [0.75, 1.05, 0.8];

function belly(F: Figure): void {
  const sk = FIG_COL.zskin;
  F.B([0.3, 0.3, 0.3], [0, 1.04, 0.16], PART.torso, sk, 1, 0.1, [18, 12]);
  F.fine(() => {
    for (let k = 0; k < 6; k++) {
      const a = k * 0.48 - 1.2;
      const p: Vec3 = [Math.sin(a) * 0.29, 1.0 + 0.12 * Math.cos(k * 1.9), 0.16 + Math.cos(a) * 0.28];
      F.B([0.04, 0.04, 0.035], p, PART.torso, PUS, 2, 0.1, [6, 4]);
    }
  });
}

/** The bloater figure (rig pivots FIG_PIV). */
export const walkerBloat = (F: Figure): void => {
  fattyOnWalker(F, BODY_S, ARM_S, LEG_S);
  belly(F);
};
