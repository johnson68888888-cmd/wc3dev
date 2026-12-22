// The rhythm of the mountain lord's great cast: a slow draw, a dead stop, a burst faster than the eye, a second stop at
// its height, then the weight comes down. Body, fire and noise read the same beats, in seconds of the cast.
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

/** Cast second -> second of the clip shown: he crouches into the stop, then snaps open. */
const POSE: readonly (readonly [number, number])[] = [
  [0, 0],
  [BEAT.inhale, 0.95],
  [BEAT.hush, 1.44],
  [BURST - 0.03, 1.49],
  [BURST + 0.11, 1.93],
  [BEAT.drop, 2.06],
  [CAST_TIME.Eruption, CAST_TIME.Eruption],
];

/** The clip second to show `age` seconds into `spell`. */
export function poseAt(spell: Spell | null | undefined, age: number): number {
  if (spell !== 'Eruption') return age;
  for (let i = 1; i < POSE.length; i++) {
    const [t1, p1] = POSE[i];
    if (age > t1) continue;
    const [t0, p0] = POSE[i - 1];
    return p0 + ((p1 - p0) * (age - t0)) / (t1 - t0);
  }
  return age;
}

const ramp = (a: number, b: number, t: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** 0..1: how far his fires are drawn in and the air has gone still. */
export function hushAt(spell: Spell | undefined, age: number): number {
  if (spell !== 'Eruption') return 0;
  return ramp(BEAT.inhale, BEAT.hush, age) ** 2 * (1 - ramp(BURST, BURST + 0.06, age));
}

/** Seconds the flames' own clock lags: it stops through both holds and races to catch up in between and after. */
export function stillness(spell: Spell | undefined, age: number): number {
  if (spell !== 'Eruption') return 0;
  const first = Math.min(Math.max(0, age - BEAT.hush), BURST - BEAT.hush);
  return first * (1 - ramp(BURST, BEAT.rim, age));
}

/** Blows the camera feels: second of the cast, strength. */
const BLOWS: Record<Spell, readonly (readonly [number, number])[]> = {
  Fissure: [[RIFT.start * CAST_TIME.Fissure, 0.4]],
  Barrage: [0, 1, 2].map((i) => [landing(i) * CAST_TIME.Barrage, 0.2] as const),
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
