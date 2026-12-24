// F1, the hatted witch: the staff is a toy to her. She skips, spins and shows off; what counts is in her cards.

import { table, wave } from '../duty/keys.mjs';
import { breathe } from '../tide/steps.mjs';
import { witch as body } from './body-lord.mjs';
import { flinch } from './shared.mjs';
import { CARD_CLIPS } from './witch-cards.mjs';
import { idle, LOOP, REST, WALK, walk, walkLoop } from './witch-stand.mjs';

Object.assign(WALK, { turn: 11, lean: 5, wide: -0.05, toes: 6 });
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
    ...CARD_CLIPS,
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
