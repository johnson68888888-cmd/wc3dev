// What the matriarch does, second by second, from matriarch-keys.json. A row [t, value, ...] per intention of
// matriarch-rig.mjs (REST); the rows `heavy` and `rear` name what both scythes of a pair do, `heavyR`, `rearL`... one
// of them (matriarch-arms.mjs).
import fs from 'node:fs';
import { ease, follow } from '../duty/pose.mjs';
import { ARM_POSES } from './matriarch-arms.mjs';
import { REST, Track } from './matriarch-rig.mjs';

/** Metres of the world per unit of the art. */
export const SIZE = 17;

const pairs = (row, value) => {
  const out = [];
  for (let i = 0; i < row.length; i += 2) out.push([row[i], value(row[i + 1])]);
  return out;
};
const numbers = (row) => pairs(row, (v) => [v]);
const armRow = (arm, row) =>
  pairs(row, (name) => {
    const pose = ARM_POSES[arm][name];
    if (!pose) throw Error(`No pose ${arm} ${name}`);
    return pose;
  });
/** What hangs on her comes a moment later: the tail after the trunk, the tips of the petals after the head. */
const LAG = 0.12;
function trailing(at, seconds, loop) {
  const when = (t) => (loop ? ((t % seconds) + seconds) % seconds : Math.max(0, Math.min(seconds, t)));
  return (t) => {
    const p = at(when(t));
    const was = at(when(t - LAG));
    const turned = p.twist + p.yaw - was.twist - was.yaw;
    const nodded = p.lean + p.neck + p.nod - was.lean - was.neck - was.nod;
    return {
      ...p,
      lash: p.lash + turned * 0.5,
      curl: p.curl + (p.surge - was.surge) * 1.6,
      jaw: p.jaw - Math.max(-0.2, Math.min(0.2, nodded * 0.0035)) * Math.min(1, p.jaw * 2),
    };
  };
}
/** A clip from rows; every row that is left out rests. */
function clip(name, seconds, rows, more = {}) {
  const given = { heavy: [0, 'poised'], rear: [0, 'poised'], ...rows };
  const arms = {};
  const dials = [];
  for (const [k, row] of Object.entries(given)) {
    const arm = /^(heavy|rear)([RL]?)$/.exec(k);
    if (!arm) dials.push([k, numbers(row)]);
    else {
      const kind = arm[1] === 'heavy' ? 'Heavy' : 'Rear';
      for (const s of arm[2] ? [arm[2]] : ['R', 'L']) arms[kind + s] = armRow(kind, row);
    }
  }
  const at = (t) => ({
    ...REST,
    ...Object.fromEntries(dials.map(([k, row]) => [k, follow(row, t)[0]])),
    ...Object.fromEntries(Object.entries(arms).map(([k, row]) => [k, follow(row, t)])),
    ...(more.gait && { gait: (t / seconds) % 1 }),
  });
  return { name, seconds, point: 'Mouth', at: trailing(at, seconds, more.loop), ...more };
}
const flat = (from, to) => (s) => ease(from, to, s);

/** Up, over the top like a whale, and straight down into the ground; behind her it lies flat. */
const DIVE = new Track((s) => 90 * flat(-40, 170)(s) - 90 * flat(300, 560)(s) - 88 * flat(560, 850)(s), -2200, 3400);
/** Straight up out of the ground, over, and down flat on her front. */
const BREACH = new Track(
  (s) => 90 - 90 * flat(420, 760)(s) - 72 * flat(760, 1060)(s) + 72 * flat(1230, 1370)(s),
  -2200,
  3600,
);
/** Length at which her belly has come to lie. */
const DOWN = 1530;
const END = BREACH.point(DOWN);
const HOLE = BREACH.point(0);
const BELLY = [-0.012, -0.355];
/** Metres from the hole to where she stands after a breach. */
const LEAP = (END[0] - HOLE[0] - BELLY[0]) * SIZE;
const ride = (track, from, place) => (way, free) => {
  const [s, f] = [numbers(way), numbers(free)];
  const [x, y] = track.point(from);
  return (t) => ({ track, s: follow(s, t)[0], x: place[0] - x, y: place[1] - y, free: follow(f, t)[0] });
};
const dive = ride(DIVE, 0, BELLY);
/** All of her along the ground, the chest a little lower than the belly. */
const lie = ride(new Track(() => -3, -2200, 1200), 0, [BELLY[0] + 0.08, BELLY[1]]);
const breach = ride(BREACH, DOWN, BELLY);
/** Straight up out of her hatch; at its rim she lies down on her belly and draws the rest of her after her. */
const HATCH = new Track((s) => 90 - 90 * flat(-430, 60)(s), -3600, 1500);
const OUT = 640;
/** Metres from the middle of the hatch to where she stands in the end. */
const CLEAR = (HATCH.point(OUT)[0] - HATCH.point(-3600)[0]) * SIZE;
const hatched = (way, free = [0, 1]) => {
  const on = ride(HATCH, OUT, BELLY)(way, free);
  return (t) => ({ ...on(t), stand: 1 });
};
/** How deep her belly hangs while she waits. */
const DEEP = -1390;

/** Only her front is laid out; the tail lies as it fell. */
const limp = (on) => (t) => ({ ...on(t), tail: 0 });
/** What carries her in the clips that take her off her belly. */
const RIDES = {
  Dive: dive([0, 0, 0.34, 0, 0.72, 520, 1.35, 2100, 1.5, 2350], [0, 0, 0.32, 0, 0.56, 1]),
  Breach: breach(
    [0, -760, 0.34, 40, 0.62, 330, 0.86, 460, 1.36, 1080, 1.62, 1440, 1.8, DOWN],
    [0, 1, 1.42, 1, 1.75, 0],
  ),
  Brood: hatched([
    0,
    DEEP,
    0.3,
    DEEP - 40,
    0.42,
    DEEP + 190,
    1.2,
    DEEP,
    1.7,
    DEEP - 40,
    1.82,
    DEEP + 190,
    2.7,
    DEEP,
    3.2,
    DEEP,
  ]),
  Birth: hatched(
    [
      0,
      DEEP,
      0.1,
      DEEP + 120,
      0.38,
      -1060,
      0.62,
      -960,
      0.78,
      -940,
      1.18,
      -620,
      1.38,
      -660,
      1.88,
      -300,
      2.4,
      -270,
      2.9,
      -290,
      3.9,
      -270,
      4.35,
      -160,
      4.7,
      180,
      4.95,
      240,
      5.35,
      560,
      5.7,
      OUT,
    ],
    [0, 1, 5.2, 1, 6.1, 0],
  ),
  Death: limp(lie([0, 0], [0, 0, 0.86, 0, 1.34, 0.95, 1.46, 0.86, 1.6, 0.96, 3.6, 0.97])),
};
const LEAPS = { Breach: LEAP, Birth: CLEAR };
export const MOVES = Object.entries(JSON.parse(fs.readFileSync(new URL('matriarch-keys.json', import.meta.url)))).map(
  ([name, { seconds, rows, ...more }]) =>
    clip(name, seconds, rows, {
      ...more,
      ...(RIDES[name] && { ride: RIDES[name] }),
      ...(LEAPS[name] && { leap: +LEAPS[name].toFixed(2) }),
    }),
);
