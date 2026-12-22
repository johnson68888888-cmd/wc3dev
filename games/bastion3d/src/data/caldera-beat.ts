// The rhythm of the mountain lord's casts. The great one: a slow draw, a dead stop, a burst faster than the eye, a
// second stop at its height, then the weight comes down. The stones: called up, held still over their marks, pressed
// down. Body, fire and noise read the same beats, in seconds of the cast.
import { CAST_TIME, landing, NOVA, RIFT, type Spell } from './caldera.ts';

const BURST = NOVA.start * CAST_TIME.Eruption;
export const BEAT = {
  inhale: 0.9,
  hush: 1.25,
  burst: BURST,
  /** The wave is at the rim. */
  rim: BURST + NOVA.travel * CAST_TIME.Eruption,
  /** Everything thrown up hangs until here. */
  drop: BURST + 0.5,
} as const;

/** The stones, in seconds of the cast: they break through the sky, hang dead still, and his hand comes down. */
export const CALL = {
  rise: 0.75,
  hush: 1.6,
  press: 2.14,
  pressed: 2.22,
  /** He stays bent over the blow until here, then straightens. */
  hold: 3.1,
  up: 4.1,
} as const;

const ramp = (a: number, b: number, t: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));

type Beats = readonly (readonly [number, number])[];
/** Cast second -> second of the clip shown: he crouches into the stop, then snaps open. */
const BURST_POSE: Beats = [
  [0, 0],
  [BEAT.inhale, 0.95],
  [BEAT.hush, 1.44],
  [BURST - 0.03, 1.49],
  [BURST + 0.11, 1.93],
  [BEAT.drop, 2.06],
  [CAST_TIME.Eruption, CAST_TIME.Eruption],
];

/** The fist hangs over his head, then is in the ground. */
const FIST_POSE: Beats = [
  [0, 0],
  [0.65, 0.9],
  [1.49, 1.14],
  [RIFT.start * CAST_TIME.Fissure, 1.6],
  [2.2, 1.85],
  [CAST_TIME.Fissure, CAST_TIME.Fissure],
];

/** His arm goes up fast, stays up, and is down in a blink. */
const CALL_POSE: Beats = [
  [0, 0],
  [0.45, 1.05],
  [0.85, 1.55],
  [CALL.press, 1.8],
  [CALL.pressed, 3.9],
  [CALL.hold, 4],
  [CAST_TIME.Barrage, CAST_TIME.Barrage],
];

const POSES: Record<Spell, Beats> = { Fissure: FIST_POSE, Barrage: CALL_POSE, Eruption: BURST_POSE };

/** The clip second to show `age` seconds into `spell`. */
export function poseAt(spell: Spell | null | undefined, age: number): number {
  if (!spell) return age;
  const beats = POSES[spell];
  for (let i = 1; i < beats.length; i++) {
    const [t1, p1] = beats[i];
    if (age > t1) continue;
    const [t0, p0] = beats[i - 1];
    return p0 + ((p1 - p0) * (age - t0)) / (t1 - t0);
  }
  return age;
}

/** 0..1: how far he is bent into the press that brings the stones down (the slam pose of his fissure clip). */
export function pressAt(spell: Spell | null | undefined, age: number): number {
  if (spell !== 'Barrage') return 0;
  const up = ramp(CALL.hold, CALL.up, age);
  return ramp(CALL.press, CALL.pressed, age) * (1 - up * up * (3 - 2 * up));
}

/** 0..1: how far his fires are drawn in and the air has gone still. */
export function hushAt(spell: Spell | undefined, age: number): number {
  if (spell !== 'Eruption') return 0;
  return ramp(BEAT.inhale, BEAT.hush, age) ** 2 * (1 - ramp(BURST, BURST + 0.06, age));
}

/** Seconds the flames' own clock lags: it stops through both holds and races to catch up in between and after. */
export function stillness(spell: Spell | undefined, age: number): number {
  if (!spell || spell === 'Fissure') return 0;
  const [from, to] = spell === 'Barrage' ? [CALL.hush, CALL.press] : [BEAT.hush, BURST];
  return Math.min(Math.max(0, age - from), to - from) * (1 - ramp(to, to + 0.24, age));
}

/** Blows the camera feels: second of the cast, strength. */
const BLOWS: Record<Spell, readonly (readonly [number, number])[]> = {
  Fissure: [[RIFT.start * CAST_TIME.Fissure, 0.4]],
  Barrage: [0.65, 0.3, 0.3].map((power, i) => [landing(i) * CAST_TIME.Barrage, power] as const),
  Eruption: [
    [BURST, 0.85],
    [BEAT.drop + 0.3, 0.35],
  ],
};

/** The shake owed for the blows between two ages (s) of `spell`. */
export function jolt(spell: Spell, from: number, to: number): number {
  let sum = 0;
  for (const [at, power] of BLOWS[spell]) if (from < at && at <= to) sum += power;
  return sum;
}
