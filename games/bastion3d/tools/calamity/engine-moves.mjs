// What the runaway god-body does: engine-keys.mjs, engine-birth.mjs and engine-life.mjs played through. His wings
// answer the rest of him a moment late, each joint later than the one before it.
import { CYCLES, KEYS } from './engine-life.mjs';
import { HANG, REST, STAND } from './engine-rig.mjs';
import { between } from './play.mjs';

/** Metres of the world per unit of the art. */
export const SIZE = 16;
const { max, min, PI } = Math;
const LAG = 0.055;
const WINGS = ['WR', 'WL'];
const full = ({ R, L, ...body } = {}) => ({
  ...REST,
  ...body,
  FR: body.FR ?? STAND,
  FL: body.FL ?? STAND,
  R: { ...HANG, ...R },
  L: { ...HANG, ...L },
});
/** The air holds the wings back: rising presses them down, going on sweeps them behind. */
function trailing(at) {
  const wings = (t) => {
    const [p, was] = [at(t), at(t - 0.09)];
    const [run, rise] = [max(-0.1, min(0.1, p.x - was.x)), max(-0.12, min(0.12, p.y - was.y))];
    return Object.fromEntries(
      WINGS.map((k) => {
        const w = p[k];
        const free = 1 - w.rail;
        return [k, { ...w, lift: w.lift - 120 * rise * free, fore: w.fore - 110 * run * free }];
      }),
    );
  };
  return (t) => ({ ...at(t), late: [0, 1, 2, 3, 4].map((k) => wings(t - LAG * k)) });
}
const keyed = Object.entries(KEYS).map(([name, { seconds, rows, loop, hits, point = 'HandR' }]) => {
  const whole = rows.map(([t, pose, how]) => [t, full(pose), how]);
  if (loop) whole.push([seconds, whole[0][1]]);
  const when = (t) => (loop ? ((t % seconds) + seconds) % seconds : max(0, min(seconds, t)));
  return { name, seconds, loop, at: trailing((t) => between(whole, when(t))), ...(hits && { hits, point }) };
});
const cycles = Object.entries(CYCLES).map(([name, { seconds, at, stride }]) => ({
  name,
  seconds,
  loop: true,
  stride: stride * SIZE,
  at: trailing((t) => full(at(((t % seconds) + seconds) % seconds))),
}));
export const MOVES = [...keyed, ...cycles];
/** How far his own clock runs in one round of a loop. */
export const ROUND = (2 * PI) / 1.6;
