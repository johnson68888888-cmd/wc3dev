// Ram figure (ZRANK.ram) on the walker rig (FIG_PIV): the fatty's heavy body, arms and legs (fatty-model.ts) scaled
// onto the human pivots, with a rope-bound log across the shoulders.
import { FIG_COL, type Figure, PART } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { fattyOnWalker } from './fatty-model.ts';

const BODY_S: Vec3 = [0.8, 0.74, 0.8];
const ARM_S: Vec3 = [0.8, 0.78, 0.8];
const LEG_S: Vec3 = [0.82, 1.05, 0.85];
const ROPE: Vec3 = [0.2, 0.15, 0.08];
const BARK_END: Vec3 = [0.3, 0.22, 0.12];
/** Log ends (m) across the shoulders, behind the neck. */
const LOG_A: Vec3 = [-0.66, 1.5, -0.14];
const LOG_B: Vec3 = [0.66, 1.47, -0.14];

function log(F: Figure): void {
  F.T([LOG_A, LOG_B], 0.09, PART.torso, FIG_COL.wood, 4, { lump: 0.08, freq: 3 });
  F.fine(() => {
    for (const x of [-0.4, 0.4])
      F.T(
        [
          [x, 1.6, -0.14],
          [x, 1.38, -0.14],
        ],
        0.1,
        PART.torso,
        ROPE,
        4,
        { tub: 4 },
      );
    for (const p of [LOG_A, LOG_B]) F.B([0.02, 0.075, 0.075], p, PART.torso, BARK_END, 4, 0.05, [8, 6]);
  });
}

/** The ram figure (rig pivots FIG_PIV). */
export const walkerRam = (F: Figure): void => {
  fattyOnWalker(F, BODY_S, ARM_S, LEG_S);
  log(F);
};
