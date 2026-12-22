// The rhythm of the mountain lord's casts: a charge that never stops growing, a blow faster than the eye the moment it
// is full, and a short hang at the top before the weight comes down. Body, fire and noise read the same beats, in
// seconds of the cast.
import { CAST_TIME, landing, NOVA, RIFT, type Spell } from './caldera.ts';

const BURST = NOVA.start * CAST_TIME.Eruption;
export const BEAT = {
  inhale: 0.9,
  burst: BURST,
  /** The wave is at the rim. */
  rim: BURST + NOVA.travel * CAST_TIME.Eruption,
  /** Everything thrown up hangs until here. */
  drop: BURST + 0.5,
} as const;

/** The stones, in seconds of the cast: they come through the sky, swell while his hand is up, and fall full grown. */
export const CALL = {
  rise: 0.75,
  press: 2.14,
  pressed: 2.22,
  /** He stays bent over the blow until here, then straightens. */
  hold: 3.1,
  up: 4.1,
} as const;

const ramp = (a: number, b: number, t: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));

type Beats = readonly (readonly [number, number])[];
/** Cast second -> second of the clip shown: he curls tighter round the charge, then snaps open. */
const BURST_POSE: Beats = [
  [0, 0],
  [BEAT.inhale, 0.95],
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
  [CALL.press, 3.2],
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

/** The seconds a cast's power builds between: it is full at the release. */
const CHARGE: Record<Spell, readonly [number, number] | null> = {
  Fissure: null,
  Barrage: [CALL.rise, CALL.press],
  Eruption: [0.5, BURST],
};

/** 0..1: how full the cast is. It rises to the very instant of the release and is spent at once. */
export function chargeAt(spell: Spell | undefined, age: number): number {
  const span = spell && CHARGE[spell];
  if (!span) return 0;
  return ramp(span[0], span[1], age) * (1 - ramp(span[1], span[1] + 0.06, age));
}

/** 0..1: the throb of the charge, each beat sooner and stronger than the last; the release comes on the fourth. */
export function throbAt(spell: Spell | undefined, age: number): number {
  const c = chargeAt(spell, age);
  return Math.sin(Math.PI * (1.5 * c + 2 * c * c)) ** 2 * (0.35 + 0.65 * c);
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
