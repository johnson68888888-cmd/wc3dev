// F1, the hatted witch: the staff is a toy to her. She skips, spins and shows off, and never aims for long.

import { TAU, table, wave } from '../duty/keys.mjs';
import { breathe } from '../tide/steps.mjs';
import { witch as body } from './body-lord.mjs';
import { flinch } from './shared.mjs';
import { FLICK, flick, idle, LOOP, REST, WALK, walk, walkLoop } from './witch-stand.mjs';

Object.assign(WALK, { turn: 11, lean: 5, wide: -0.05, toes: 6 });
/** Picks a star out of the air, closes the fist on it, and is somewhere else. */
const SWAP = [0.55, 0.85];
const swap = table(REST, [
  [0, REST],
  [
    0.36,
    {
      hip: [0.02, 0.02, 0],
      hips: [-3, 14, 0],
      chest: [-10, 12, 0],
      head: [-18, -16, 0],
      handL: [0.22, 0.46, 0.08],
      poleL: [-0.2, -0.5, 1],
      wristL: [0, 0, -10],
      curlL: [0],
      handR: [0.02, -0.2, 0.34],
      haft: [-0.3, 0.9, 0.3],
      footR: [-0.08, 0, 0, -26, 14],
    },
  ],
  [0.5, { curlL: [1], handL: [0.22, 0.44, 0.06] }],
  [
    SWAP[0],
    {
      hip: [0, -0.2, 0],
      hips: [10, 40, 0],
      chest: [22, 30, 0],
      head: [6, -30, 0],
      handL: [0.1, -0.06, -0.06],
      footR: [-0.06, 0, 0, -30, 14],
      footL: [0.12, 0, 0, -20, 4],
      haft: [-0.8, 0.5, 0.3],
    },
  ],
  [
    SWAP[1],
    {
      hip: [0, 0.06, 0],
      hips: [-4, -20, 0],
      chest: [-12, -14, 0],
      head: [-6, 20, -8],
      handL: [0.2, 0.2, 0.4],
      poleL: [-0.5, -0.5, 0.8],
      curlL: [0],
      wristL: [0, 0, -30],
      handR: [0.1, 0.22, 0.4],
      haft: [0.1, 0.96, 0.3],
      footR: [-0.02, 0, -0.02, -34, 14],
      footL: [-0.12, 0.2, 0, -50, 4],
    },
  ],
  [1.05, { hip: [0, -0.06, 0.02], chest: [4, -8, 0], handR: [0.26, 0, 0.3], handL: [0.1, -0.1, 0.4] }],
  [1.4, REST],
]);
/**
 * Stirs the night with the staff overhead: with each turn another star joins, then she sends them all off with a kick
 * of the hip.
 */
const CHASE = [0.62, 0.78, 0.94];
const spun = (t) => {
  const go = Math.min(1, Math.max(0, (t - 0.2) / 0.42));
  const a = go * go * TAU * 2;
  const r = 0.42 * Math.min(1, go * 4);
  return [Math.cos(a) * r, 0.9, Math.sin(a) * r];
};
const chaseKeys = table(REST, [
  [0, REST],
  [
    0.22,
    {
      hip: [0, 0.01, 0],
      hips: [0, -16, 0],
      chest: [-6, -10, 0],
      head: [-14, 14, 0],
      handR: [0.34, 0.2, 0.12],
      handL: [0.1, -0.18, 0.36],
      wristL: [0, 0, 30],
      curlL: [0],
      footL: [0.06, 0, -0.03, 0, 4],
    },
  ],
  [0.5, { handR: [0.36, 0.26, 0.08], hips: [0, -26, 0], chest: [-10, -18, 0], head: [-10, 34, 0] }],
  [
    0.64,
    {
      hip: [0.1, -0.1, -0.03],
      hips: [6, 22, 3],
      chest: [16, 20, 0],
      head: [-10, -30, 0],
      handR: [0.5, 0.04, 0.02],
      handL: [-0.2, -0.1, 0.36],
      footL: [0.3, 0, -0.02, 0, 3],
      footR: [-0.14, 0, 0, -34, 18],
    },
  ],
  [1.0, { handR: [0.46, -0.06, 0.08], chest: [12, 14, 0], hips: [5, 14, 2] }],
  [1.5, REST],
]);
function chase(t) {
  const key = chaseKeys(t);
  const out = Math.min(1, Math.max(0, (t - 0.58) / 0.08));
  const back = Math.min(1, Math.max(0, (t - 1) / 0.4));
  const s = spun(t);
  const at = (i, a, b) => a + (b[i] - a) * out;
  const up = (i) => (t < 0.22 ? REST.haft[i] + (s[i] - REST.haft[i]) * (t / 0.22) : s[i]);
  const haft = [0, 1, 2].map((i) => at(i, up(i), [0.95, 0.3, 0]));
  return { ...key, haft: haft.map((x, i) => x + (REST.haft[i] - x) * back * back * (3 - 2 * back)) };
}
/** The star thief's trick: a bow with the hat, a snap of the fingers, three of her, one laugh. */
const TRICK = [0.95, 2.1];
const trick = table(REST, [
  [0, REST],
  [
    0.45,
    {
      hip: [-0.06, -0.12, 0],
      hips: [16, 0, 0],
      waist: [10, 0, 0],
      chest: [26, 0, 0],
      head: [14, 0, 0],
      handL: [0.16, 0.18, 0.0],
      poleL: [-0.3, -0.4, 1],
      wristL: [0, 0, 0],
      curlL: [0.4],
      handR: [-0.1, -0.1, 0.46],
      haft: [-0.2, 0.8, 0.5],
      footR: [-0.24, 0, 0.02, -20, 24],
      footL: [0.12, 0, -0.03, 0, 2],
    },
  ],
  [0.8, { chest: [28, 0, 0], head: [2, 0, 0] }],
  [
    TRICK[0],
    {
      hip: [0, 0.04, 0],
      hips: [-4, 0, 0],
      waist: [-4, 0, 0],
      chest: [-14, 0, 0],
      head: [-6, 0, -6],
      handL: [0.34, 0.24, 0.26],
      curlL: [0.7],
      wristL: [0, 0, 0],
      handR: [0.1, 0.3, 0.4],
      haft: [0.05, 0.97, 0.25],
      footR: [-0.1, 0, 0, -30, 18],
      footL: [0.06, 0, -0.03, -30, 4],
    },
  ],
  [
    1.5,
    {
      hip: [0, -0.02, 0.05],
      hips: [0, -12, -4],
      chest: [-4, -8, 4],
      head: [4, 18, -10],
      handL: [0.18, 0.12, -0.08],
      wristL: [0, 0, 0],
      curlL: [0.4],
      handR: [0.12, 0.1, 0.36],
      footR: [-0.06, 0, -0.02, 0, 14],
      footL: [0.1, 0, -0.03, 0, 4],
    },
  ],
  [
    1.85,
    {
      hip: [-0.06, -0.06, 0.05],
      hips: [-2, -32, 0],
      chest: [-10, -24, 0],
      head: [2, 50, 0],
      handR: [-0.02, 0.2, 0.32],
      haft: [-0.5, 0.82, 0.24],
      handL: [0.36, -0.06, 0.06],
    },
  ],
  [
    TRICK[1],
    {
      hip: [0.12, -0.12, -0.02],
      hips: [7, 18, 0],
      chest: [18, 20, 0],
      head: [-14, -32, 0],
      handR: [0.5, 0, 0],
      haft: [0.86, 0.5, 0],
      handL: [-0.2, -0.14, 0.34],
      footL: [0.32, 0, -0.02, 0, 3],
      footR: [-0.14, 0, 0, -34, 18],
    },
  ],
  [2.4, { handR: [0.46, -0.08, 0.06], chest: [14, 16, 0] }],
  [2.9, REST],
]);
/** Her power runs over: lifted by the stars she stole, hat and staff break into light. Ends spread in the air. */
const change = table(REST, [
  [0, REST],
  [
    0.35,
    {
      hip: [-0.05, -0.16, 0],
      hips: [8, 0, 0],
      chest: [24, 0, 0],
      head: [20, 0, 0],
      handL: [0.24, 0, -0.1],
      handR: [0.24, -0.02, 0],
      haft: [0.1, 0.98, 0],
      curlL: [1],
    },
  ],
  [0.8, { hip: [-0.04, -0.18, 0], chest: [28, 6, 0], head: [22, -8, 0] }],
  [
    1.15,
    {
      hip: [0, 0.4, 0],
      hips: [-6, 0, 0],
      chest: [-20, 0, 0],
      head: [-22, 0, 0],
      handR: [0.08, 0.26, 0.4],
      handL: [0.02, 0.3, 0.42],
      wristL: [0, 0, -30],
      curlL: [0],
      haft: [0.12, 0.96, 0.2],
      footR: [-0.05, 0.42, -0.05, -40, 5],
      footL: [-0.14, 0.5, -0.05, -52, 5],
    },
  ],
  [
    2.2,
    { hip: [0, 0.6, 0], footR: [-0.05, 0.62, -0.05, -44, 5], footL: [-0.16, 0.72, -0.05, -54, 5], chest: [-24, 0, 0] },
  ],
]);
export const witch = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.8, 1) },
    { name: 'Walk', seconds: walkLoop, loop: true, stride: WALK.stride, key: (t) => walk(t / walkLoop) },
    { name: 'Attack', seconds: 1.2, loop: false, hits: [FLICK], key: flick },
    { name: 'Swap', seconds: 1.4, loop: false, hits: SWAP, key: swap },
    { name: 'Chase', seconds: 1.5, loop: false, hits: CHASE, key: chase },
    { name: 'Ultimate', seconds: 2.9, loop: false, hits: TRICK, key: trick },
    {
      name: 'Change',
      seconds: 2.2,
      loop: false,
      key: (t) => ({
        ...change(t),
        hip: change(t).hip.map((x, i) => (i === 1 && t > 1.15 ? x + 0.02 * wave(t, 1.05) : x)),
      }),
    },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
  ],
};
