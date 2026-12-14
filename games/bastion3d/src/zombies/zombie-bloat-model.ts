// Bloater figure (ZRANK.bloat) on the walker rig (FIG_PIV): swollen luminous acid-green pustule sac, dorsal boils and
// dark swamp rags (distinct from fatty's blue overalls at every LOD).
import { FIG_COL, type Figure, PART } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';

const BL = {
  skin: [0.16, 0.22, 0.1],
  sac: [0.46, 0.72, 0.1],
  sacBright: [0.68, 0.88, 0.16],
  pusGlow: [0.55, 0.9, 0.14],
  rag: [0.06, 0.08, 0.045],
} as const satisfies Record<string, Rgb>;

/** Swollen luminous acid-green gut and shoulder boil sacs (shaped forward so hanging arms clear the belly cleanly). */
function acidSacs(F: Figure): void {
  F.B([0.27, 0.34, 0.37], [0, 1.06, 0.2], PART.torso, BL.sac, 1, 0.12, [12, 9]);
  F.B([0.17, 0.19, 0.2], [0.11, 1.18, 0.36], PART.torso, BL.sacBright, 1, 0.1, [8, 6]);
  F.B([0.14, 0.17, 0.17], [-0.12, 1.0, 0.34], PART.torso, BL.sacBright, 1, 0.1, [8, 6]);
  F.B([0.15, 0.15, 0.16], [0.15, 1.44, -0.15], PART.torso, BL.sac, 1, 0.12, [7, 5]);
  F.B([0.14, 0.14, 0.15], [-0.14, 1.4, -0.17], PART.torso, BL.sacBright, 1, 0.12, [7, 5]);
  F.fine(() => {
    for (let k = 0; k < 6; k++) {
      const a = k * 0.45 - 1.12;
      const p: Vec3 = [Math.sin(a) * 0.27, 1.04 + 0.13 * Math.cos(k * 1.9), 0.2 + Math.cos(a) * 0.34];
      F.B([0.048, 0.048, 0.042], p, PART.torso, BL.pusGlow, 2, 0.1, [6, 4]);
    }
  });
}

/** The bloater figure (rig pivots FIG_PIV): hunched bulbous silhouette unmistakable at RTS camera zoom. */
export const walkerBloat = (F: Figure): void => {
  F.torso({ col: BL.skin, skin: 1, hunch: 0.28, w: 0.26, d: 0.22, chest: 0.22, lump: 0.12 });
  F.hips({ col: BL.rag, w: 0.22 });
  F.skirt({ col: BL.rag, y0: 0.96, h: 0.26, r0: 0.23, r1: 0.28, jag: 0.12, seed: 17 });
  F.neck({ col: BL.skin, r: 0.075 });
  F.head({ col: BL.skin, zombie: true, jaw: 0.055, s: 1.08 });
  acidSacs(F);
  for (const sx of [-1, 1]) {
    F.arm(sx, { col: BL.skin, skin: BL.skin, sleeve: 'none', claw: true, r: 1.22, seed: 41 + sx });
    F.leg(sx, { col: BL.rag, skin: BL.skin, pants: 'torn', boot: FIG_COL.dark, bootH: 0.08, r: 1.2, seed: 45 + sx });
  }
};
