// Rest-pose pivots the character bake weights Tripo meshes against (tools/characters/anatomy.mjs).
import { figureRig } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { HERO_BUILDS } from './hero-builds.ts';

/** Rig pivots of the fatty (wider shoulders, hips, elbows and knees than FIG_PIV). */
export const FPIV: Vec3[] = [
  [0, 1.05, 0],
  [0, 1.75, 0.15],
  [0.5, 1.6, 0],
  [-0.5, 1.6, 0],
  [0.21, 0.9, 0],
  [-0.21, 0.9, 0],
  [0.56, 1.2, 0.02],
  [-0.56, 1.2, 0.02],
  [0.22, 0.5, 0.02],
  [-0.22, 0.5, 0.02],
  [-0.57, 0.66, 0.06],
];
/** Heavy infantry rig of the guardsman. */
export const GUARD_RIG = figureRig(HERO_BUILDS.iron);
/** Rest-space shield centre on the guardsman's left forearm. */
export const GUARDSMAN_SHIELD: Vec3 = [0.33, 1.0, 0];
