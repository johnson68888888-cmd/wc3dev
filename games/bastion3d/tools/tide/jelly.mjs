// JA, the crimson mother: the bell shuts, she rises; it opens, she sinks. The arms only ever follow.
import { ease, follow } from '../duty/pose.mjs';
import { jellyBody, RIM, rimTurn } from './jelly-body.mjs';

/** `shut`: how far the rim is closed (-1 flared .. 1 closed), a little later at the back than in front. */
function bell(at, shut, tilt = [0, 0, 0], extra = {}) {
  const key = { hip: at, Bell: tilt, Heart: [0, 0, 0], ...extra };
  for (let i = 0; i < RIM; i++) key[`Rim${i}`] = rimTurn(i, 26 * shut(i));
  return key;
}
const HOVER = 0.62;
/** One stroke: quick to close, slow to open. */
const stroke = (u) => {
  const p = u - Math.floor(u);
  return p < 0.3 ? ease(0, 0.3, p) : 1 - ease(0.3, 1, p);
};
const lag = (i) => 0.04 * Math.abs(((i + RIM / 2) % RIM) - RIM / 2);
const beat = 2.6;
const idle = (t) =>
  bell([0, HOVER + 0.16 * Math.sin((t / beat) * Math.PI * 2 - 1.4), 0], (i) => stroke(t / beat - lag(i)) * 0.9 - 0.25, [
    2 * Math.sin((t / beat) * Math.PI * 2),
    0,
    1.5 * Math.cos((t / beat) * Math.PI * 2),
  ]);
const drive = 1.5;
const move = (t) =>
  bell(
    [0.1 * Math.sin((t / drive) * Math.PI * 2 - 1.2), HOVER + 0.12 * Math.sin((t / drive) * Math.PI * 2 - 1.4), 0],
    (i) => stroke(t / drive - lag(i)) * 1.25 - 0.3,
    [15 + 4 * Math.sin((t / drive) * Math.PI * 2), 0, 0],
  );

const line = (keys) => (t) => follow(keys, t);
const played = (seconds, place, shut, tilt) => (t) => {
  void seconds;
  return bell(line(place)(t), (i) => line(shut)(Math.max(0, t - lag(i)))[0], line(tilt)(t));
};
/** She leans away, flares, and the arms crack forward under the closing bell. */
const ARC = 1.0;
const lash = played(
  1.8,
  [
    [0, [0, HOVER, 0]],
    [0.75, [-0.42, HOVER + 0.4, 0]],
    [ARC, [0.4, HOVER - 0.05, 0]],
    [1.15, [0.42, HOVER - 0.08, 0]],
    [1.8, [0, HOVER, 0]],
  ],
  [
    [0, [0]],
    [0.75, [-0.9]],
    [ARC, [1.25]],
    [1.3, [0.9]],
    [1.8, [0]],
  ],
  [
    [0, [0, 0, 0]],
    [0.75, [24, 0, 0]],
    [ARC, [-34, 0, 0]],
    [1.2, [-28, 0, 0]],
    [1.8, [0, 0, 0]],
  ],
);
/** Three short spasms press the mines out, the last long one sets them off. */
const LAY = [0.6, 0.85, 1.1];
const brood = played(
  2.4,
  [
    [0, [0, HOVER, 0]],
    [0.4, [0, HOVER + 0.5, 0]],
    [1.2, [0, HOVER + 0.75, 0]],
    [1.7, [0, HOVER + 0.3, 0]],
    [2.4, [0, HOVER, 0]],
  ],
  [
    [0, [0]],
    [0.42, [-0.8]],
    [0.6, [1]],
    [0.72, [-0.3]],
    [0.85, [1.05]],
    [0.97, [-0.3]],
    [1.1, [1.2]],
    [1.6, [0.2]],
    [2.4, [0]],
  ],
  [
    [0, [0, 0, 0]],
    [0.42, [-8, 0, 0]],
    [0.6, [6, 0, 8]],
    [0.85, [6, 0, -8]],
    [1.1, [8, 0, 0]],
    [2.4, [0, 0, 0]],
  ],
);
const hurt = played(
  0.55,
  [
    [0, [0, HOVER, 0]],
    [0.1, [-0.22, HOVER - 0.1, 0]],
    [0.55, [0, HOVER, 0]],
  ],
  [
    [0, [0]],
    [0.08, [1.2]],
    [0.55, [0]],
  ],
  [
    [0, [0, 0, 0]],
    [0.1, [-14, 0, 6]],
    [0.55, [0, 0, 0]],
  ],
);
/** The lift goes out of her: one last flare, and the bell settles over its own arms. */
const fall = played(
  2.4,
  [
    [0, [0, HOVER, 0]],
    [0.3, [-0.1, HOVER + 0.3, 0]],
    [1.2, [0, -0.9, 0]],
    [1.5, [0.05, -1.42, 0.1]],
    [1.65, [0.05, -1.34, 0.1]],
    [2.4, [0.05, -1.5, 0.1]],
  ],
  [
    [0, [0]],
    [0.3, [-1]],
    [0.8, [0.6]],
    [1.5, [-0.9]],
    [2.4, [-1.2]],
  ],
  [
    [0, [0, 0, 0]],
    [0.3, [-10, 0, 0]],
    [1.2, [8, 0, 10]],
    [1.5, [6, 0, 18]],
    [2.4, [6, 0, 22]],
  ],
);

export const jelly = {
  ...jellyBody,
  clips: [
    { name: 'Idle', seconds: beat * 2, loop: true, key: idle },
    { name: 'Walk', seconds: drive, loop: true, stride: 2.4, key: move },
    { name: 'Attack', seconds: 1.8, loop: false, hits: [ARC], key: lash },
    { name: 'Mines', seconds: 2.4, loop: false, hits: LAY, key: brood },
    { name: 'Hurt', seconds: 0.55, loop: false, key: hurt },
    { name: 'Death', seconds: 2.4, loop: false, key: fall },
  ],
};
