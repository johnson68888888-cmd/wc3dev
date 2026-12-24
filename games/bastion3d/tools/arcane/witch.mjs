// F1, the hatted witch: the staff is a toy to her. She skips, spins and shows off; what counts is in her cards.

import { table } from '../duty/keys.mjs';
import { breathe } from '../tide/steps.mjs';
import { witch as body } from './body-lord.mjs';
import { between, flinch } from './shared.mjs';
import { CARD_CLIPS } from './witch-cards.mjs';
import { idle, LOOP, REST, WALK, walk, walkLoop } from './witch-stand.mjs';

Object.assign(WALK, { turn: 11, lean: 5, wide: -0.05, toes: 6 });
const TURNS = 1.6;
/** Her power runs over: lifted by the stars she stole, hat and staff break into light. Ends spread in the air. */
const change = table(REST, [
  [0, REST],
  [
    0.32,
    {
      hip: [-0.05, -0.13, 0],
      hips: [7, 0, 0],
      chest: [20, 0, 0],
      head: [16, 0, 0],
      handL: [0.24, 0, -0.08],
      handR: [0.24, -0.02, 0.04],
      haft: [0.1, 0.98, 0],
      curlL: [0.8],
    },
  ],
  [0.9, { ...between(0.34), haft: [0.1, 0.97, 0.2] }],
  [TURNS, { ...between(0.6), haft: [0.1, 0.97, 0.2] }],
]);
export const witch = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.8, 1) },
    { name: 'Walk', seconds: walkLoop, loop: true, stride: WALK.stride, key: (t) => walk(t / walkLoop) },
    ...CARD_CLIPS,
    {
      name: 'Change',
      seconds: TURNS,
      loop: false,
      key: change,
    },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
  ],
};
