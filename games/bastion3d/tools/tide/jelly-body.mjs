// JA, the crimson mother: a crowned bell whose rim closes in eight parts, and six frilled arms that trail behind it.
import { beast, beastAct } from './beast.mjs';

export const RIM = 8;
const OUTER = [
  [0.14, 0.2],
  [0.02, 0.205],
  [-0.13, 0.31],
  [-0.28, 0.3],
  [-0.47, 0.265],
];
const INNER = [
  [0.14, 0.08],
  [0.0, 0.062],
  [-0.15, 0.112],
  [-0.3, 0.085],
  [-0.48, 0.07],
];
/** Arms: where they stand ahead of the middle, their side and the line they follow. */
const ARMS = [
  [0.155, 1, INNER],
  [0.155, -1, INNER],
  [-0.155, 1, INNER],
  [-0.155, -1, INNER],
  [0.02, 1, OUTER],
  [0.02, -1, OUTER],
];
const joint = ([x, m, line], i) => [x, line[i][0], m * line[i][1]];
const rim = (i) => ((i + 0.5) / RIM) * Math.PI * 2;
const ROWS = {
  Bell: [null, [0, 0.3, 0], 0.19, [0, 0.3, 0]],
  Crown: ['Bell', [0, 0.37, 0], 0.2, [0, 0.4, 0]],
  Heart: ['Bell', [0.24, 0.26, 0], 0.07, [0.29, 0.25, 0]],
  ...Object.fromEntries(
    Array.from({ length: RIM }, (_, i) => {
      const [c, s] = [Math.cos(rim(i)), Math.sin(rim(i))];
      return [`Rim${i}`, ['Bell', [0.2 * c, 0.3, 0.2 * s], 0.055, [0.3 * c, 0.16, 0.3 * s]]];
    }),
  ),
  ...Object.fromEntries(
    ARMS.flatMap((a, n) =>
      [0, 1, 2, 3].map((i) => [`Arm${n}${i + 1}`, [i ? `Arm${n}${i}` : 'Bell', joint(a, i), 0.055, joint(a, i + 1)]]),
    ),
  ),
};
export const rimTurn = (i, deg) => [deg * Math.cos(rim(i)), 0, deg * Math.sin(rim(i))];
export const jellyBody = {
  id: 'JA',
  height: 3.3,
  build: beast(ROWS, { soft: 9, rule: ([, y]) => (y > 0.375 ? 'Crown' : undefined) }),
  act: beastAct(),
  chains: (to) =>
    ARMS.map((a, n) => ({
      bones: [1, 2, 3, 4].map((i) => `Arm${n}${i}`),
      tip: to(joint(a, 4)),
      stiff: 9,
      drag: 3.2,
      sail: 0.8,
      weight: 0.12,
      most: 34,
      floor: 0.1,
    })),
};
