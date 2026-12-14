// Ranked fatty figures on the fatty rig (FPIV): the camp's butcher brute (fat leader) and the night champion.
import { FIG_COL, type Figure, PART } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { fattyArm, fattyBody, fattyLeg } from './fatty-model.ts';
import { RANK_COL as K, spike } from './zombie-elite-models.ts';

/** The fatty's head centre and scale (fatty-model.ts fattyBody). */
const HEAD: Vec3 = [0, 1.86, 0.24];
const HS = 1.45;

/** A ring of points around the y axis through (cx, y, cz), radii rx / rz. */
const ring = (cx: number, y: number, cz: number, rx: number, rz: number, n: number): Vec3[] =>
  Array.from({ length: n + 1 }, (_, k): Vec3 => {
    const a = (k / n) * Math.PI * 2;
    return [cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz];
  });

/** A sagging chain from a to b: a tube with link bumps. */
function chain(F: Figure, a: Vec3, b: Vec3, sag: number, part: number, links: number): void {
  const pts: Vec3[] = [];
  for (let k = 0; k <= links; k++) {
    const t = k / links;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  F.T(pts, 0.018, part, K.iron, 0, { tub: links * 2, rad: 5, lump: 0.35, freq: links * 1.5 });
}

/** Iron collar with hanging chains and a meat hook, a crown of bone spurs around the small head. */
function butcherGear(F: Figure): void {
  F.T(ring(0, 1.66, 0.1, 0.27, 0.24, 16), 0.04, 0, K.iron, 0, { tub: 16, rad: 6, lump: 0 });
  F.fine(() => {
    chain(F, [0.2, 1.62, 0.32], [-0.32, 1.42, 0.44], 0.15, 0, 9);
    chain(F, [-0.24, 1.64, -0.16], [0.05, 1.1, -0.45], 0.05, 0, 9);
    spike(F, [0.05, 1.12, -0.46], [0.07, 0.98, -0.42], 0.022, 0, K.iron, [0.11, 1.02, -0.5]);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const r = 0.09 * HS;
      const base: Vec3 = [HEAD[0] + Math.sin(a) * r, HEAD[1] + 0.08, HEAD[2] + Math.cos(a) * r * 0.9];
      spike(
        F,
        base,
        [base[0] * 1.15, base[1] + 0.12 + 0.04 * (k % 2), base[2] + (base[2] - HEAD[2]) * 0.2],
        0.022,
        1,
        K.bone,
      );
    }
  });
}

/** Stained butcher apron over the belly. */
function apron(F: Figure): void {
  F.rag(0.36, 0.42, 0.62, [0, 1.38, 0.24], 0, K.hide, {
    open: 3.4,
    jag: 0.1,
    seed: 41,
    sz: 0.75,
    flare: 0.05,
    rot: [0, Math.PI, 0],
  });
  F.fine(() => F.T(ring(0, 1.36, 0.06, 0.47, 0.44, 18), 0.022, 0, FIG_COL.leather, 0, { tub: 18, rad: 5, lump: 0 }));
}

/** Heavy cleaver on the +x hand (left forearm part), with a bright steel blade edge visible at every LOD. */
function cleaver(F: Figure): void {
  F.T(
    [
      [0.57, 0.62, 0.1],
      [0.57, 0.44, 0.2],
    ],
    0.032,
    PART.forearmL,
    FIG_COL.leather,
    0,
    { tub: 2, rad: 5, lump: 0 },
  );
  F.box(0.044, 0.52, 0.28, [0.57, 0.22, 0.28], PART.forearmL, K.iron, [0.35, 0, 0], 3);
  F.box(0.05, 0.5, 0.048, [0.57, 0.23, 0.42], PART.forearmL, K.bone, [0.35, 0, 0], 3);
}

/** Camp brute: the fatty with an iron collar and chains, a butcher's apron, a crown of bone spurs and a cleaver. */
export const fattyLeader = (F: Figure): void => {
  fattyBody(F);
  butcherGear(F);
  apron(F);
  cleaver(F);
  for (const sx of [-1, 1]) {
    fattyArm(F, sx);
    fattyLeg(F, sx);
  }
};

/** Bone spikes bursting from the hump, in rows. */
function backSpikes(F: Figure): void {
  for (let k = 0; k < 6; k++) {
    const sx = k % 2 ? 1 : -1;
    const y = 1.2 + Math.floor(k / 2) * 0.2;
    const x = sx * (0.12 + 0.05 * (k % 3));
    spike(F, [x, y, -0.33], [x * 1.8, y + 0.32, -0.8 + 0.05 * k], 0.07, 0, K.bone, [x * 1.3, y + 0.12, -0.56]);
  }
}

/** Torn-open belly: dark cavity with a vivid toxic-green inner core visible at all LODs and exposed ribs. */
function openBelly(F: Figure): void {
  F.B([0.25, 0.21, 0.085], [0, 1.18, 0.47], 0, K.sinew, 1, 0.25, [10, 8]);
  F.B([0.16, 0.13, 0.07], [0, 1.18, 0.51], 0, [0.44, 0.78, 0.14], 1, 0.12, [8, 6]);
  F.fine(() => {
    for (let i = 0; i < 4; i++)
      for (const sx of [-1, 1])
        F.T(
          [
            [sx * 0.03, 1.34 - i * 0.07, 0.52],
            [sx * 0.17, 1.32 - i * 0.075, 0.51],
            [sx * 0.27, 1.27 - i * 0.08, 0.42],
          ],
          0.017,
          0,
          K.bone,
          0,
          { tub: 5, rad: 5, lump: 0 },
        );
  });
}

/** Glowing tumours clustered on the shoulders and flanks. */
function tumours(F: Figure): void {
  const spots: Vec3[] = [
    [0.36, 1.62, -0.1],
    [0.42, 1.52, 0.05],
    [-0.33, 1.65, -0.14],
    [-0.44, 1.4, -0.05],
    [0.47, 1.25, -0.12],
    [-0.15, 1.55, -0.38],
  ];
  for (const [k, p] of spots.entries()) {
    const r = 0.06 + 0.025 * (k % 3);
    F.B([r * 1.3, r * 1.2, r * 1.3], p, 0, FIG_COL.zskin, 1, 0.2, [9, 7]);
    F.B(
      [r * 0.6, r * 0.6, r * 0.6],
      [p[0] * 1.06, p[1] + r * 0.4, p[2] * 1.06 + 0.02],
      0,
      FIG_COL.white,
      2,
      0.1,
      [7, 5],
    );
  }
}

/** Broken shackles on both wrists. */
function shackles(F: Figure): void {
  F.fine(() => {
    for (const sx of [-1, 1]) {
      const part = sx > 0 ? PART.forearmL : PART.forearmR;
      F.T(ring(sx * 0.567, 0.82, 0.04, 0.17, 0.17, 12), 0.03, part, K.iron, 0, { tub: 12, rad: 6, lump: 0 });
      chain(F, [sx * 0.6, 0.8, 0.18], [sx * 0.66, 0.42, 0.24], 0.04, part, 6);
    }
  });
}

/** Night champion: the fatty grown huge and split open, bone spikes through its hump, horns, tumours, shackles. */
export const fattyChampion = (F: Figure): void => {
  fattyBody(F);
  openBelly(F);
  backSpikes(F);
  tumours(F);
  shackles(F);
  for (const sx of [-1, 1])
    spike(F, [sx * 0.08, 1.98, 0.22], [sx * 0.34, 2.12, 0.0], 0.05, 1, K.bone, [sx * 0.26, 2.16, 0.24]);
  for (const sx of [-1, 1]) {
    fattyArm(F, sx);
    fattyLeg(F, sx);
  }
};
