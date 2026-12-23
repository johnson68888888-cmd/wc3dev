// The pale widow's motions played through: cloth and wings answer everything she does a moment late, each joint later
// than the one before it.
import { between } from './play.mjs';
import { AIR } from './widow-hands.mjs';
import { HOVER, PALE } from './widow-keys.mjs';
import { LATE, REST } from './widow-rig.mjs';
import { CRIMSON } from './widow-wing-keys.mjs';

const { max, min, PI } = Math;
/** Metres of the world per unit of the art. */
export const SIZES = { V12: 20, V13: 25 };
/** How far her own clock runs in one round of a loop. */
export const ROUND = (2 * PI) / 1.6;
const LAG = 0.055;
const held = (v, most) => max(-most, min(most, v));
function trailing(rows, seconds, loop, winged) {
  const at = (t) => between(rows, loop ? ((t % seconds) + seconds) % seconds : max(0, min(seconds, t)));
  // the air holds cloth and wings back
  const soft = (t) => {
    const [p, was] = [at(t), at(t - 0.09)];
    const [run, rise] = [held(p.x - was.x, 0.1), held(p.y - was.y, 0.12)];
    const swirl = held(p.twist + p.yaw - was.twist - was.yaw, 30);
    return {
      ...Object.fromEntries(LATE.map((k) => [k, p[k]])),
      drift: [p.drift[0] - 170 * run, p.drift[1] + 0.5 * swirl],
      flare: p.flare + 0.35 * Math.abs(swirl) - (winged ? 90 : 60) * rise,
      lift: p.lift - 150 * rise,
      fore: p.fore - 130 * run,
      curl: p.curl - 60 * run,
    };
  };
  return (t) => ({ ...at(t), late: [0, 1, 2, 3, 4].map((k) => soft(t - LAG * k)) });
}
export function movesOf(id) {
  const [keys, base] = id === 'V12' ? [PALE, { ...REST, ...HOVER }] : [CRIMSON, { ...REST, ...AIR }];
  return Object.entries(keys).map(([name, { seconds, rows, loop, stride, hits, turns = 0 }]) => {
    const whole = rows.map(([t, pose, how]) => [t, { ...base, ...pose }, how]);
    if (loop) whole.push([seconds, whole[0][1]]);
    const play = trailing(whole, seconds, loop, id === 'V13');
    return {
      name,
      seconds,
      at: turns ? (t) => ({ ...play(t), spin: (360 * turns * t) / seconds }) : play,
      loop,
      ...(stride && { stride: stride * SIZES[id] }),
      ...(hits && { hits, point: 'Held' }),
    };
  });
}
