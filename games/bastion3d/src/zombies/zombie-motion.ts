// Sample the authored zombie loops (data/motion/tracks.ts) that the character bake turns into clips.
import type { Beat, Stance } from '../data/motion/tracks.ts';

const groups = [
  ['armL', 'armLy', 'armLz', 'elbowL'],
  ['armR', 'armRy', 'armRz', 'elbowR'],
  ['lean', 'twist', 'roll', 'headX'],
  ['headY', 'hipX', 'hipY', 'wpnX'],
  ['legL', 'legR', 'kneeL', 'kneeR'],
  ['legLz', 'legRz', 'wpnRecoil', 'wpnY'],
] as const;

// A monotone cubic through four beats keeps a held key still and never overshoots a joint limit.
function tangent(a: number, b: number): number {
  return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
}
function channel(keys: readonly Beat[], i: number, u: number, k: keyof Stance): number {
  const [t0, p0] = keys[i - 1];
  const [t1, p1] = keys[i];
  const [t2, p2] = keys[i + 1];
  const [t3, p3] = keys[i + 2];
  const a = p1[k] ?? 0;
  const b = p2[k] ?? 0;
  const dt = t2 - t1;
  const d = (b - a) / dt;
  const left = tangent((a - (p0[k] ?? 0)) / (t1 - t0), d);
  const right = tangent(d, ((p3[k] ?? 0) - b) / (t3 - t2));
  const t = (u - t1) / dt;
  return a + (b - a) * t * t * (3 - 2 * t) + dt * t * (1 - t) * (left * (1 - t) - right * t);
}
export function motionKeys(rest: Stance, beats: readonly Beat[]): Beat[] {
  const [first, p] = beats[0];
  const [last, q] = beats[beats.length - 1];
  const result: Beat[] = [
    [last - 1, { ...rest, ...q }],
    [0, rest],
  ];
  for (const [t, key] of beats) result.push([t, { ...rest, ...key }]);
  result.push([1, rest], [1 + first, { ...rest, ...p }]);
  return result;
}
export function sampleMotion(keys: readonly Beat[], u: number): Stance {
  let i = 1;
  while (keys[i + 1][0] < u) i++;
  const out: Stance = {};
  for (const group of groups) for (const k of group) out[k] = channel(keys, i, u, k);
  return out;
}
