// QE, the empress of the abyss. Nothing about her hurries until the blow: the tail gathers, the trident arrives, the
// sea follows. Her right hand strikes, her left one leads the water.
import { table } from '../duty/keys.mjs';
import { queenBody } from './queen-body.mjs';
import { queenRest as REST } from './queen-rest.mjs';
import { queenFall, queenHurt, queenUltimate } from './queen-rite.mjs';
import { breathe } from './steps.mjs';

/** `turns`: beats of the tail in the clip. */
const swum = (key, seconds, turns) => (t) => ({ ...key(t), beat: [(t / seconds) * turns] });
const LOOP = 6;
const idle = table(
  REST,
  [
    [0, {}],
    [1.8, { hip: [0, 0.12, 0.05], head: [2, 16, 0], handL: [0.62, -0.75, 0.42], wristL: [0, 0, 14] }],
    [3.2, { hip: [0.04, 0, 0], head: [4, 8, 2], handL: [0.75, -0.5, 0.34], wristL: [0, 0, -12], curlL: [0.02] }],
    [4.6, { hip: [0, 0.1, -0.05], head: [2, -14, 0], handL: [0.55, -0.85, 0.45] }],
  ],
  LOOP,
);
const moveLoop = 2.2;
const MOVE = {
  ...REST,
  hip: [0.1, -0.95, 0],
  hips: [16, 0, 0],
  waist: [4, 0, 0],
  chest: [2, 0, 0],
  head: [-18, 0, 0],
  tail: [74, 0.08, 13, 3],
  handR: [0.2, -1.0, 0.62],
  aim: [0.55, 0.83, 0.12],
  handL: [-0.35, -1.1, 0.6],
  wristL: [0, 0, 0],
};
function move(t) {
  const w = (t / moveLoop) * Math.PI * 2;
  // the drive runs down from the ribs: they rise while the fan goes down
  return {
    ...MOVE,
    hip: [0.1 + 0.1 * Math.sin(w), -0.95 + 0.16 * Math.sin(w + 0.6), 0],
    hips: [16 + 5 * Math.sin(w + 0.5), 0, 0],
    chest: [2 - 5 * Math.sin(w + 0.9), 0, 0],
    beat: [t / moveLoop],
  };
}

/** The whole body is the arm: tail coiled under her, then straight behind the thrust. */
const LANCE = 1.1;
const COILED = {
  hip: [-0.5, -0.2, 0.1],
  hips: [-6, -34, 0],
  waist: [-4, -14, 2],
  chest: [-10, -24, 4],
  neck: [0, 16, 0],
  head: [6, 52, 0],
  clavR: [8, -10],
  handR: [-0.1, 0.72, 0.7],
  poleR: [-0.4, -1, 0.5],
  aim: [0.99, 0.1, 0],
  handL: [0.9, 0.1, 0.9],
  wristL: [0, 0, -20],
  tail: [-22, 0.9, 6, 2],
};
const THRUST = {
  hip: [0.9, -0.3, 0],
  hips: [24, 14, 0],
  waist: [8, 10, 0],
  chest: [12, 16, -2],
  neck: [0, -6, 0],
  head: [-26, -30, 0],
  clavR: [10, 20],
  handR: [0.55, 1.18, 0.3],
  poleR: [0.1, -0.3, 1],
  aim: [0.99, -0.12, 0],
  handL: [-0.7, -0.7, 0.8],
  wristL: [0, 0, 0],
  tail: [66, 0.2, 5, 2],
};
const lance = table(REST, [
  [0, REST],
  [0.62, { ...COILED, hip: [-0.42, -0.14, 0.1] }],
  [0.95, COILED],
  [LANCE, THRUST],
  [LANCE + 0.12, { ...THRUST, hip: [1.0, -0.34, 0], tail: [74, 0.1, 5, 2] }],
  [
    1.6,
    {
      ...THRUST,
      hip: [0.62, -0.25, 0],
      hips: [14, 8, 0],
      chest: [6, 8, 0],
      head: [-14, -14, 0],
      handR: [0.6, 0.5, 0.5],
      poleR: [-0.3, -0.7, 0.8],
      aim: [0.86, 0.5, 0.1],
      handL: [0, -1, 0.7],
      tail: [44, 0.4, 5, 2],
    },
  ],
  [2.2, REST],
]);

/** Three pulls of the left hand, each a turn closer to her breast; the fist at the end shuts the eddy. */
const PULLS = [1.2, 1.7, 2.2, 2.75];
const OPEN = {
  hip: [0.1, -0.15, 0],
  hips: [8, -14, 0],
  chest: [10, -14, 0],
  head: [2, 26, 0],
  handR: [0.55, -0.55, 0.75],
  aim: [0.62, -0.75, 0.2],
  poleR: [-0.4, 0.3, 1],
  handL: [1.25, 0.05, 0.35],
  wristL: [0, 0, -20],
  curlL: [0],
  tail: [20, 0.8, 5, 4],
};
const DRAWN = {
  hips: [2, 6, 0],
  chest: [-4, 6, 0],
  handL: [0.62, -0.42, 0.1],
  curlL: [0.7],
  wristL: [0, 0, 20],
  tail: [4, 1, 7, 4],
};
const eddy = table(REST, [
  [0, REST],
  [
    0.5,
    {
      hip: [-0.1, 0.25, 0],
      hips: [-4, 0, 0],
      chest: [-12, 0, 0],
      head: [6, 0, 0],
      handR: [0.4, 0.5, 0.8],
      aim: [0.1, 0.98, 0.1],
      handL: [0.7, 0.75, 0.6],
      curlL: [0],
      clavR: [10, 0],
      clavL: [12, 0],
    },
  ],
  [0.95, { ...OPEN, clavR: [0, 0], clavL: [0, 8] }],
  [PULLS[0] + 0.08, DRAWN],
  [1.48, { ...OPEN, handL: [1.15, 0.2, 0.75] }],
  [PULLS[1] + 0.08, DRAWN],
  [1.98, { ...OPEN, handL: [1.2, -0.1, 0.05] }],
  [PULLS[2] + 0.08, { ...DRAWN, hip: [0, 0.1, 0] }],
  [
    2.58,
    {
      ...OPEN,
      hip: [-0.1, 0.3, 0],
      hips: [-6, -10, 0],
      chest: [-14, -16, 0],
      handL: [0.7, 0.95, 0.5],
      handR: [0.4, 0.35, 0.8],
      aim: [0.3, 0.93, 0.1],
      poleR: [-0.7, -0.6, 0.7],
      clavL: [14, 0],
    },
  ],
  [
    PULLS[3],
    {
      hip: [0.35, -0.5, 0],
      hips: [20, 6, 0],
      waist: [8, 0, 0],
      chest: [16, 8, 0],
      head: [-18, -8, 0],
      handL: [0.9, -0.75, 0.1],
      curlL: [1],
      clavL: [0, 10],
      handR: [0.55, -0.4, 0.7],
      aim: [0.8, 0.55, 0.2],
      tail: [52, 0.5, 4, 2],
    },
  ],
  [2.95, { hip: [0.38, -0.54, 0], chest: [18, 9, 0], curlL: [1] }],
  [3.6, REST],
]);

/** Arms as wide as the bay, and shut. */
const CLAP = 1.5;
const WIDE = {
  hip: [-0.25, 0.35, 0],
  hips: [-8, 0, 0],
  waist: [-6, 0, 0],
  chest: [-18, 0, 0],
  head: [10, 0, 0],
  clavR: [8, -22],
  clavL: [8, -22],
  handR: [0.05, 0.4, 1.32],
  poleR: [-0.7, -0.7, 0.2],
  aim: [0.1, 0.98, 0.2],
  handL: [0.05, 0.4, 1.36],
  poleL: [-0.7, -0.7, 0.2],
  curlL: [0],
  wristL: [0, 0, 0],
  tail: [-18, 0.7, 6, 2],
};
const SHUT = {
  hip: [0.4, -0.45, 0],
  hips: [22, 0, 0],
  waist: [10, 0, 0],
  chest: [20, 0, 0],
  head: [-24, 0, 0],
  clavR: [0, 24],
  clavL: [0, 24],
  handR: [1.12, 0.05, -0.36],
  poleR: [-0.3, -0.5, 1],
  aim: [0.5, 0.86, 0],
  handL: [1.15, 0, -0.32],
  poleL: [-0.3, -0.5, 1],
  curlL: [0.1],
  tail: [58, 0.3, 4, 2],
};
const walls = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [0.1, -0.35, 0],
      hips: [10, 0, 0],
      chest: [14, 0, 0],
      head: [-4, 0, 0],
      handR: [0.7, -0.9, 0.3],
      aim: [0.3, 0.93, 0.1],
      handL: [0.7, -0.95, 0.2],
      clavR: [0, 6],
      clavL: [0, 6],
      tail: [30, 0.6, 5, 2],
    },
  ],
  [1.0, { ...WIDE, hip: [-0.2, 0.28, 0] }],
  [1.34, WIDE],
  [CLAP, SHUT],
  [CLAP + 0.18, { ...SHUT, hip: [0.44, -0.5, 0], chest: [23, 0, 0] }],
  [2.6, REST],
]);
/** She draws a ring of water up round herself with the free hand. */
const VEILED = 0.8;
const veil = table(REST, [
  [0, REST],
  [
    0.36,
    {
      hip: [0, -0.45, 0],
      hips: [8, -22, 0],
      chest: [16, -24, 0],
      head: [6, 30, 0],
      handL: [0.6, -1.1, -0.2],
      curlL: [0.5],
      handR: [0.5, -0.6, 0.6],
      tail: [16, 1, 5, 3],
    },
  ],
  [
    VEILED,
    {
      hip: [-0.05, 0.35, 0],
      hips: [-6, 22, 0],
      chest: [-16, 24, 0],
      head: [-8, -26, 0],
      clavL: [16, 0],
      handL: [0.3, 1.25, 0.5],
      curlL: [0],
      handR: [0.55, -0.35, 0.7],
      aim: [0.1, 0.98, 0.2],
      tail: [-10, 0.8, 7, 3],
    },
  ],
  [1.1, { hip: [-0.05, 0.3, 0], hips: [-4, 16, 0], chest: [-12, 16, 0], handL: [0.35, 1.1, 0.75] }],
  [1.8, REST],
]);
export const queen = {
  ...queenBody,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: swum((t) => breathe(idle(t), t, 3, 1), LOOP, 2) },
    { name: 'Walk', seconds: moveLoop, loop: true, stride: 6.2, key: move },
    { name: 'Attack', seconds: 2.2, loop: false, hits: [LANCE], key: swum(lance, 2.2, 1) },
    { name: 'Eddy', seconds: 3.6, loop: false, hits: PULLS, key: swum(eddy, 3.6, 2) },
    { name: 'Walls', seconds: 2.6, loop: false, hits: [CLAP], key: swum(walls, 2.6, 1) },
    { name: 'Veil', seconds: 1.8, loop: false, hits: [VEILED], key: swum(veil, 1.8, 1) },
    { name: 'Ultimate', ...queenUltimate, key: swum(queenUltimate.key, queenUltimate.seconds, 3) },
    { name: 'Hurt', seconds: 0.7, loop: false, key: swum(queenHurt, 0.7, 0) },
    {
      name: 'Death',
      seconds: 3.4,
      loop: false,
      floor: true,
      limp: { down: 2.25, limbs: ['ArmR', 'ArmL'] },
      key: swum(queenFall, 3.4, 0),
    },
  ],
};
