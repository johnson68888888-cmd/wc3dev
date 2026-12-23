// The awakened widow's great move, second by second of its clip: a sword out of blood, time stands still, a waltz
// through those it holds, and what the sword drew on them opens. Where she is in the dance is a function of the time
// alone, so the fight, her body and the ribbon behind her sword always agree.

/** `r`: how far time stops round the place she chose; `lays`: when that is shown on the ground; `stops`, `runs`: when
 *  time stands and when it goes on; `share`: what opens then; `holds`: a hero shakes it off sooner. */
export const WALTZ = {
  r: 26,
  lays: 0.4,
  stops: 0.8,
  dances: 0.9,
  ends: 1.55,
  runs: 3.16,
  /** When she snaps her fingers, and the cuts that go through all of them after it, faster and faster: `cut` of a
   *  blow, but never the last of a life, which is for the end. */
  snap: 2.72,
  strikes: [0.02, 0.11, 0.19, 0.26, 0.32, 0.37],
  cut: 0.35,
  spares: 0.2,
  share: 2.5,
  far: 30,
  /** Where the sword's point is while she dances: metres ahead of her, up, and to her right. */
  tip: [-5.4, 10, 13.9],
} as const;

const P = Math.PI;
/** Second, turn about the middle (pi: where she came from, 0: straight on), metres from it (the first two are
 *  shares of the way she has to come), and how far she has turned herself: one long step in, one turn round the middle
 *  with her sword hand inwards, one long step out. */
const STEPS: readonly (readonly [t: number, turn: number, r: number, faces: number])[] = [
  [0.9, P, 1, 0],
  [1.05, P - 0.22, 0.45, -0.3],
  [1.17, P - 1.1, 9, -1.7],
  [1.29, P - 2.2, 10, -4.2],
  [1.41, 0.12, 20, -5.9],
  [1.55, 0, WALTZ.far, -2 * P],
];
/** A smooth way through the steps; it stands still at both ends. */
function between(t: number, of: (k: number) => number): number {
  const last = STEPS.length - 1;
  const at = Math.min(STEPS[last][0], Math.max(STEPS[0][0], t));
  let k = STEPS.findIndex(([s]) => s > at) - 1;
  if (k < 0) k = last - 1;
  const span = STEPS[k + 1][0] - STEPS[k][0];
  const u = (at - STEPS[k][0]) / span;
  const slope = (i: number): number =>
    i <= 0 || i >= last ? 0 : (of(i + 1) - of(i - 1)) / (STEPS[i + 1][0] - STEPS[i - 1][0]);
  const [a, b, p, q] = [of(k), of(k + 1), slope(k) * span, slope(k + 1) * span];
  return a + u * (p + u * (3 * (b - a) - 2 * p - q + u * (2 * (a - b) + p + q)));
}
/** The dance about (x, z), begun at (fx, fz). */
export interface Floor {
  x: number;
  z: number;
  fx: number;
  fz: number;
}
export interface DanceStep {
  x: number;
  z: number;
  yaw: number;
}
/** The second of every cut. */
export const CUTS: readonly number[] = WALTZ.strikes.map((s) => WALTZ.snap + s);
export function danceAt({ x, z, fx, fz }: Floor, t: number): DanceStep {
  const yaw = Math.atan2(x - fx, z - fz);
  const begins = Math.hypot(x - fx, z - fz);
  const r = between(t, (k) => (k < 2 ? STEPS[k][2] * begins : STEPS[k][2]));
  const turn = yaw + between(t, (k) => STEPS[k][1]);
  return { x: x + Math.sin(turn) * r, z: z + Math.cos(turn) * r, yaw: yaw + between(t, (k) => STEPS[k][3]) };
}
/** Where the sword's point is at second `t` of the dance; the height is above the ground. */
export function tipAt(f: Floor, t: number): [x: number, high: number, z: number] {
  const { x, z, yaw } = danceAt(f, t);
  const [ahead, up, right] = WALTZ.tip;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return [x + s * ahead - c * right, up, z + c * ahead + s * right];
}
/** The second at which the ribbon comes closest to (px, pz): then the white line is on him. */
export function sliceAt(f: Floor, px: number, pz: number): number {
  let best = Number.POSITIVE_INFINITY;
  let at: number = WALTZ.ends;
  for (let t = WALTZ.dances + 0.12; t < WALTZ.ends; t += 0.01) {
    const [x, , z] = tipAt(f, t);
    const her = danceAt(f, t);
    const d = Math.min(Math.hypot(x - px, z - pz), Math.hypot(her.x - px, her.z - pz));
    if (d < best) {
      best = d;
      at = t;
    }
  }
  return at;
}
