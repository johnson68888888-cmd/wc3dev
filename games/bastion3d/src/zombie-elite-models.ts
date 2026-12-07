// Ranked zombie figures on the human rig (FIG_PIV): the camp chieftain (walker leader) and the night elite runner.
import { FIG_COL, type Figure, PART } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';

/** Bone, hide and iron of the ranked zombies (linear RGB, lit like the rest of the crowd). */
export const RANK_COL = {
  bone: [0.4, 0.36, 0.27],
  boneDark: [0.22, 0.19, 0.14],
  hide: [0.1, 0.075, 0.05],
  hideDark: [0.055, 0.04, 0.03],
  iron: [0.09, 0.085, 0.08],
  flayed: [0.24, 0.07, 0.055],
  sinew: [0.14, 0.035, 0.03],
} as const satisfies Record<string, Rgb>;
const K = RANK_COL;

/** A tapering horn / spike / claw from `a` to `b` (radius r at the base), optionally bent through `mid`. */
export function spike(F: Figure, a: Vec3, b: Vec3, r: number, part: number, col: Rgb, mid?: Vec3): void {
  F.T(mid ? [a, mid, b] : [a, b], (t) => r * (1 - 0.9 * t), part, col, 0, { tub: mid ? 6 : 3, rad: 7, lump: 0 });
}

/** Curling ram horns from the temples of a head centred near (0, y, z). */
function horns(F: Figure, y: number, z: number, s: number): void {
  for (const sx of [-1, 1])
    F.T(
      [
        [sx * 0.06 * s, y + 0.07 * s, z - 0.01],
        [sx * 0.15 * s, y + 0.14 * s, z - 0.05 * s],
        [sx * 0.22 * s, y + 0.1 * s, z - 0.15 * s],
        [sx * 0.21 * s, y - 0.01 * s, z - 0.12 * s],
        [sx * 0.17 * s, y - 0.03 * s, z - 0.02 * s],
      ],
      (t) => 0.038 * s * (1 - 0.8 * t),
      1,
      K.bone,
      0,
      { tub: 10, rad: 8, lump: 0 },
    );
}

/** A loop of points around the x axis through (x, y, 0), radius r (a strap over the shoulder). */
const ring3 = (x: number, y: number, r: number): Vec3[] =>
  Array.from(
    { length: 11 },
    (_, k): Vec3 => [x, y + Math.cos((k / 10) * Math.PI * 2) * r * 0.6, Math.sin((k / 10) * Math.PI * 2) * r],
  );

/** Bone pauldron with three spurs on the shoulder of side sx (rig part of that arm). */
function pauldron(F: Figure, sx: number, s = 1): void {
  const part = sx > 0 ? PART.armL : PART.armR;
  const x = sx * 0.25 * s;
  F.B([0.1 * s, 0.055 * s, 0.1 * s], [x, 1.47, 0], part, K.boneDark, 0, 0.25, [12, 8]);
  F.fine(() => F.T(ring3(x, 1.47, 0.1 * s), 0.012, part, FIG_COL.leather, 0, { tub: 10, rad: 5, lump: 0 }));
  F.fine(() => {
    for (let k = -1; k <= 1; k++)
      spike(
        F,
        [x + sx * 0.04, 1.5, k * 0.05],
        [x + sx * 0.14, 1.66 - Math.abs(k) * 0.05, k * 0.09 - 0.03],
        0.03,
        part,
        K.bone,
      );
  });
}

/** Ribs of bone strapped over the chest. */
function boneCage(F: Figure, y0: number, w: number, d: number): void {
  F.fine(() => {
    for (let i = 0; i < 4; i++)
      for (const sx of [-1, 1]) {
        const y = y0 - i * 0.065;
        F.T(
          [
            [sx * 0.02, y, d + 0.015],
            [sx * w * 0.6, y - 0.015, d * 0.85],
            [sx * w, y - 0.04, 0.02],
          ],
          0.013,
          0,
          K.bone,
          0,
          { tub: 5, rad: 5, lump: 0 },
        );
      }
    F.T(
      [
        [0, y0 + 0.03, d + 0.02],
        [0, y0 - 0.24, d + 0.01],
      ],
      0.018,
      0,
      K.boneDark,
      0,
      { tub: 3, rad: 6, lump: 0 },
    );
  });
}

/** A small trophy skull hanging from the belt: cranium, jaw and dark sockets. */
function trophySkull(F: Figure, p: Vec3): void {
  F.B([0.04, 0.042, 0.042], p, 0, K.bone, 0, 0.08, [9, 7]);
  F.B([0.028, 0.016, 0.03], [p[0], p[1] - 0.038, p[2] + 0.008], 0, K.boneDark, 0, 0.1, [7, 5]);
  for (const sx of [-1, 1])
    F.B([0.011, 0.011, 0.008], [p[0] + sx * 0.016, p[1] - 0.004, p[2] + 0.036], 0, K.hideDark, 0, 0, [6, 4]);
}

/** Camp chieftain: a big hunched ghoul in a bone cage and hides, ram horns, bone pauldrons, a bone club. */
export const walkerLeader = (F: Figure): void => {
  const sk = FIG_COL.zskin;
  F.torso({ col: sk, skin: 1, hunch: 0.3, w: 0.235, d: 0.15, chest: 0.18, lump: 0.08 });
  boneCage(F, 1.38, 0.2, 0.15);
  F.rag(0.21, 0.3, 0.72, [0, 1.47, -0.07], 0, K.hide, { open: 3.4, jag: 0.22, seed: 21, flare: 0.08 });
  F.skirt({ col: K.hideDark, y0: 1.02, h: 0.3, r0: 0.2, r1: 0.26, jag: 0.16, seed: 22 });
  F.hips({ col: K.hideDark, w: 0.19 });
  F.belt({ col: FIG_COL.leather, buckle: null, w: 0.21 });
  F.fine(() => {
    for (const sx of [-1, 1]) trophySkull(F, [sx * 0.16, 0.93, 0.12]);
    for (let k = 0; k < 5; k++)
      spike(F, [0, 1.12 + k * 0.08, -0.13 - k * 0.012], [0, 1.2 + k * 0.08, -0.25 - k * 0.012], 0.022, 0, K.bone);
  });
  F.neck({ col: sk, r: 0.07 });
  F.head({ col: sk, zombie: true, jaw: 0.06, s: 1.08 });
  horns(F, 1.63, 0.04, 0.85);
  for (const sx of [-1, 1]) {
    pauldron(F, sx);
    F.arm(sx, { col: sk, skin: sk, sleeve: 'none', claw: true, r: 1.18, seed: 23 + sx });
    F.leg(sx, { col: K.hideDark, skin: sk, pants: 'torn', boot: null, r: 1.12, seed: 26 + sx });
  }
  F.wound({ p: [0.12, 1.18, 0.15], s: 1.3 });
  F.weapon('club', { wood: K.bone, metal: K.iron });
};

/** Bone blades along the outer forearm and long finger claws of side sx. */
function bladeArm(F: Figure, sx: number): void {
  const part = sx > 0 ? PART.forearmL : PART.forearmR;
  const { el, hand } = F.J;
  const e = el(sx);
  const h = hand(sx);
  spike(
    F,
    [e[0] + sx * 0.04, e[1] + 0.02, e[2] - 0.02],
    [h[0] + sx * 0.07, h[1] - 0.22, h[2] - 0.04],
    0.03,
    part,
    K.bone,
    [h[0] + sx * 0.07, h[1] + 0.06, h[2] - 0.04],
  );
  F.fine(() => {
    for (let k = -1; k <= 1; k++)
      spike(
        F,
        [h[0] + k * 0.02, h[1] - 0.03, h[2] + 0.03],
        [h[0] + k * 0.035, h[1] - 0.2, h[2] + 0.13],
        0.012,
        part,
        K.boneDark,
        [h[0] + k * 0.03, h[1] - 0.14, h[2] + 0.04],
      );
  });
}

/** Night elite runner: flayed red sinew, bone plates and a spiked spine, a crested skull, forearm blades. */
export const runnerElite = (F: Figure): void => {
  const sk = K.flayed;
  F.torso({ col: sk, skin: 1, w: 0.19, d: 0.125, chest: 0.09, hunch: 0.4, lump: 0.14 });
  F.fine(() => {
    for (let k = 0; k < 6; k++) {
      const y = 1.02 + k * 0.08;
      const z = -0.1 - 0.06 * Math.sin((k / 5) * Math.PI) - k * 0.01;
      F.B([0.07 - k * 0.004, 0.028, 0.045], [0, y, z], 0, K.bone, 0, 0.2, [8, 6]);
      spike(F, [0, y, z - 0.02], [0, y + 0.07, z - 0.13 - k * 0.006], 0.02, 0, K.bone);
    }
  });
  for (const sx of [-1, 1])
    F.B([0.07, 0.04, 0.075], [sx * 0.2, 1.46, -0.03], sx > 0 ? PART.armL : PART.armR, K.boneDark, 0, 0.3, [10, 7]);
  F.hips({ col: K.sinew, w: 0.16 });
  F.rag(0.16, 0.2, 0.2, [0, 1.0, 0], 0, K.hideDark, { jag: 0.14, seed: 31, open: 1.2 });
  F.neck({ col: sk, r: 0.05 });
  F.head({ col: K.bone, zombie: true, jaw: 0.08, ears: false });
  F.fine(() => {
    for (let k = 0; k < 3; k++)
      spike(F, [0, 1.71 - k * 0.04, -0.02 - k * 0.04], [0, 1.78 - k * 0.07, -0.14 - k * 0.05], 0.022, 1, K.bone);
  });
  for (const sx of [-1, 1]) {
    F.arm(sx, { col: sk, skin: sk, sleeve: 'none', claw: true, r: 1.02, seed: 33 + sx });
    bladeArm(F, sx);
    F.leg(sx, { col: sk, skin: sk, pants: 'none', boot: null, r: 1.0, seed: 36 + sx });
  }
};
