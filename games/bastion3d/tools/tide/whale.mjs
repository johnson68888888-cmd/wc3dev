// V2, the leviathan: the beat starts behind the head and grows to the flukes. The path through the air is the skill's.
import { table } from '../duty/keys.mjs';
import { whaleBody } from './whale-body.mjs';

const TAIL = [1, 2, 3, 4, 5];
/** Up and down, each joint later and wider than the one before; the head answers the other way. */
function swim(u, much) {
  const w = (lag) => Math.sin((u - lag) * Math.PI * 2);
  return {
    Body: [-1.6 * much * w(-0.1), 0, 0],
    Head: [2.2 * much * w(0), 0, 0],
    ...Object.fromEntries(TAIL.map((i) => [`Tail${i}`, [much * (2 + 1.5 * i) * w(0.08 * i), 0, 0]])),
    FlukeR: [6 * much * w(0.52), 0, 0],
    FlukeL: [6 * much * w(0.52), 0, 0],
    FinR1: [0, 0, -8 + 7 * much * w(0.15)],
    FinR2: [0, 0, 10 * much * w(0.27)],
    FinL1: [0, 0, 8 - 7 * much * w(0.15)],
    FinL2: [0, 0, -10 * much * w(0.27)],
  };
}
const cruise = 3.4;
const bent = (deg) => Object.fromEntries(TAIL.map((i) => [`Tail${i}`, [deg * (0.6 + 0.16 * i), 0, 0]]));
const fins = (lift, back) => ({
  FinR1: [0, -back, -lift],
  FinR2: [0, -back / 2, -lift / 2],
  FinL1: [0, back, lift],
  FinL2: [0, back / 2, lift / 2],
});
const REST = {
  hip: [0, 0, 0],
  Body: [0, 0, 0],
  Head: [0, 0, 0],
  Jaw: [-30, 0, 0],
  FlukeR: [0, 0, 0],
  FlukeL: [0, 0, 0],
  ...bent(0),
  ...fins(0, 0),
};
/** Out of the trench with its back hollow, one breath that empties the lane, the bite, and the tail over the top. */
const BITE = 2.0;
const SLAP = 2.9;
const hunt = table(REST, [
  [0, { ...REST, ...bent(9), ...fins(-20, 40) }],
  [0.35, { Head: [-10, 0, 0], Jaw: [-24, 0, 0], ...bent(-9), ...fins(10, 30) }],
  [0.9, { Head: [-16, 0, 0], Jaw: [14, 0, 0], ...bent(-12), ...fins(62, -6) }],
  [1.3, { Head: [-19, 0, 0], Jaw: [26, 0, 0], ...bent(-4), ...fins(54, -10) }],
  [1.72, { Head: [-22, 0, 0], Jaw: [32, 0, 0], ...bent(6), ...fins(70, -14) }],
  [BITE - 0.08, { Head: [6, 0, 0], Jaw: [28, 0, 0], ...bent(8), ...fins(20, 34) }],
  [BITE, { Head: [12, 0, 0], Jaw: [-36, 0, 0], ...bent(10), ...fins(8, 40) }],
  [2.3, { Head: [14, 0, 0], Jaw: [-37, 0, 0], ...bent(16), ...fins(-10, 30) }],
  [2.66, { Head: [10, 0, 0], Jaw: [-34, 0, 0], ...bent(24), FlukeR: [16, 0, 0], FlukeL: [16, 0, 0], ...fins(-16, 24) }],
  [SLAP, { Head: [2, 0, 0], ...bent(-15), FlukeR: [-24, 0, 0], FlukeL: [-24, 0, 0], ...fins(14, 10) }],
  [3.1, { ...bent(-11), FlukeR: [8, 0, 0], FlukeL: [8, 0, 0] }],
  [3.7, { Head: [10, 0, 0], ...bent(12), ...fins(-8, 40) }],
  [4.6, { ...REST, Head: [8, 0, 0], ...bent(4), ...fins(-20, 40) }],
]);
export const whale = {
  ...whaleBody,
  clips: [
    { name: 'Swim', seconds: cruise, loop: true, key: (t) => ({ ...REST, ...swim(t / cruise, 1) }) },
    { name: 'Hunt', seconds: 4.6, loop: false, hits: [BITE, SLAP], key: hunt },
  ],
};
