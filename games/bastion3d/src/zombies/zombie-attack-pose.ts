// Bake the authored loops once. Six filtered vertex reads select a full pose for shadow and distant proxies.
import type { PoseAngles } from '@wc3dev/figure';
import { float, fract, step, texture, vec2 } from 'three/tsl';
import * as T from 'three/webgpu';
import { type Beat, type Routine, type Stance, Z_TRACKS } from '../data/motion/tracks.ts';
import { GU } from '../render/uniforms.ts';
import { ANIM } from '../sim/anim-mode.ts';

type F = T.Node<'float'>;
const groups = [
  ['armL', 'armLy', 'armLz', 'elbowL'],
  ['armR', 'armRy', 'armRz', 'elbowR'],
  ['lean', 'twist', 'roll', 'headX'],
  ['headY', 'hipX', 'hipY', 'wpnX'],
  ['legL', 'legR', 'kneeL', 'kneeR'],
  ['legLz', 'legRz', 'wpnRecoil', 'wpnY'],
] as const;
const width = 120;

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
function bakeLoop(buffer: Uint16Array, row: number, r: Routine, attack: boolean): void {
  const keys = motionKeys(r.rest, attack ? r.attack : r.idle);
  for (let x = 0; x < width; x++) {
    const pose = sampleMotion(keys, x / width);
    for (const [j, group] of groups.entries()) {
      const base = ((row + j) * width + x) * 4;
      for (const [i, k] of group.entries()) buffer[base + i] = T.DataUtils.toHalfFloat(pose[k] ?? 0);
    }
  }
}
function motionAtlas(tracks: readonly Routine[]): T.DataTexture {
  const height = 2 * groups.length * tracks.length;
  const data = new Uint16Array(width * height * 4);
  for (const [index, routine] of tracks.entries()) {
    const row = index * 2 * groups.length;
    bakeLoop(data, row, routine, false);
    bakeLoop(data, row + groups.length, routine, true);
  }
  const tex = new T.DataTexture(data, width, height, T.RGBAFormat, T.HalfFloatType);
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.wrapS = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
export const hordeAtlas = motionAtlas(Z_TRACKS);
export function playMotion(A: PoseAngles, atlas: T.DataTexture, id: F, mode: F, mt: F, vr: F, atk: F): void {
  // Only idle and attack enter this branch. Idle uses the reciprocal loop period in mt.
  const attacking = step(mode, ANIM.attack + 0.5);
  const row = id.mul(2).add(attacking).mul(groups.length);
  const cycle = attacking.greaterThan(0).select(mt.div(atk), GU.uTime.mul(mt));
  const x = fract(cycle.add(vr)).add(0.5 / width);
  for (const [i, group] of groups.entries()) {
    const y = row.add(i + 0.5).div(atlas.image.height);
    const v = texture(atlas, vec2(x, y)).level(float(0)).toVar();
    A[group[0]].assign(v.x);
    A[group[1]].assign(v.y);
    A[group[2]].assign(v.z);
    A[group[3]].assign(v.w);
  }
}
