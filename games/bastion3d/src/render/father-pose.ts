// The view samples the same 41 frames as the palette for both hands, the sternum and the bone wings.
import { type Skeleton, Vector3 } from 'three/webgpu';
import { LAMENTS } from '../data/father.ts';
import { ANIM } from '../sim/anim-mode.ts';

const anchors = ['RightHandIndex1', 'LeftHandIndex1', 'Chest', 'WingR', 'WingL', 'Head'];
const stride = 3 * anchors.length;
const tmp = new Vector3();
const tracks = Array.from({ length: 7 }, () => new Float32Array(41 * stride));
export const FATHER_CLIPS = ['Walk', 'Attack', 'Die', 'Idle', ...LAMENTS.slice(1).map((s) => s.clip)];
export function captureFather(skin: Skeleton, mode: number, frame: number): void {
  for (const [i, name] of anchors.entries()) {
    const b = skin.getBoneByName(name);
    if (!b) throw Error(`Missing joint ${name}`);
    tmp.setFromMatrixPosition(b.matrixWorld).toArray(tracks[mode], frame * stride + i * 3);
  }
}
export const FATHER_SOCKETS = anchors.map(() => new Vector3());
export function readFather(
  mode: number,
  phase: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  sc: number,
): void {
  const t = Math.max(0, Math.min(40, phase * 40));
  const i = Math.min(39, Math.floor(t));
  const a = tracks[mode];
  const co = Math.cos(yaw) * sc;
  const si = Math.sin(yaw) * sc;
  for (let j = 0; j < anchors.length; j++) {
    const k = i * stride + 3 * j;
    const v = FATHER_SOCKETS[j];
    v.fromArray(a, k).lerp(tmp.fromArray(a, k + stride), t - i);
    v.set(x + v.x * co + v.z * si, y + v.y * sc, z + v.z * co - v.x * si);
  }
}
export function fatherClip(key: number): number {
  return key === 0 ? ANIM.attack : ANIM.idle + key;
}
