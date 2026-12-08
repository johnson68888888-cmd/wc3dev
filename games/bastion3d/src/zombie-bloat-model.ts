// Bloater figure (ZRANK.bloat) on the walker rig (FIG_PIV): the fatty's body, arms and legs (fatty-model.ts) scaled
// onto the human pivots, with a swollen, glowing belly.
import { FIG_COL, FIG_PIV, type Figure, PART } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { FPIV, fattyArm, fattyBody, fattyLeg } from './fatty-model.ts';

/** Moves the parts added since `from` so the fatty pivot `a` lands on the walker pivot `b`, scaled by `s` about it. */
function refit(F: Figure, from: number, a: Vec3, b: Vec3, s: Vec3): void {
  for (let k = from; k < F.parts.length; k++)
    F.parts[k].translate(-a[0], -a[1], -a[2]).scale(s[0], s[1], s[2]).translate(b[0], b[1], b[2]);
}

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
  let k = F.parts.length;
  fattyBody(F);
  refit(F, k, FPIV[PART.torso], FIG_PIV[PART.torso], BODY_S);
  belly(F);
  for (const sx of [-1, 1]) {
    const arm = sx > 0 ? PART.armL : PART.armR;
    const leg = sx > 0 ? PART.legL : PART.legR;
    k = F.parts.length;
    fattyArm(F, sx);
    refit(F, k, FPIV[arm], FIG_PIV[arm], ARM_S);
    k = F.parts.length;
    fattyLeg(F, sx);
    refit(F, k, FPIV[leg], FIG_PIV[leg], LEG_S);
  }
};
