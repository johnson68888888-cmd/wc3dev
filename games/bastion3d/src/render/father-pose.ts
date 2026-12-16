// The view samples the palette's 41 frames for the hands, sternum, bone wings, head and skinned ruby.
import { type Skeleton, Vector3 } from 'three/webgpu';
import { FATHER, LAMENTS } from '../data/father.ts';
import { ANIM } from '../sim/anim-mode.ts';

const anchors = ['RightHandIndex1', 'LeftHandIndex1', 'Chest', 'WingR', 'WingL', 'Head'];
const stride = 3 * (anchors.length + 1);
const gem = new Vector3();
const bind = new Vector3(...FATHER.ruby.center);
const tmp = new Vector3();
const tracks = Array.from({ length: 7 }, () => new Float32Array(41 * stride));
export const FATHER_CLIPS = ['Walk', 'Attack', 'Die', 'Idle', ...LAMENTS.slice(1).map((s) => s.clip)];
export function captureFather(skin: Skeleton, mode: number, frame: number): void {
  for (const [i, name] of anchors.entries()) {
    const b = skin.getBoneByName(name);
    if (!b) throw Error(`Missing joint ${name}`);
    tmp.setFromMatrixPosition(b.matrixWorld).toArray(tracks[mode], frame * stride + i * 3);
  }
  gem.set(0, 0, 0);
  for (const [name, weight] of FATHER.ruby.bones) {
    const b = skin.getBoneByName(name);
    if (!b) throw Error(`Missing joint ${name}`);
    const inv = skin.boneInverses[skin.bones.indexOf(b)];
    gem.addScaledVector(tmp.copy(bind).applyMatrix4(inv).applyMatrix4(b.matrixWorld), weight);
  }
  gem.toArray(tracks[mode], frame * stride + anchors.length * 3);
}
export const FATHER_RUBY = new Vector3();
export const FATHER_SOCKETS = anchors.map(() => new Vector3());
const sockets = [...FATHER_SOCKETS, FATHER_RUBY];
/** Clock centre and facing in world space. Wing roots turn with the torso even when he looks aside. */
export const CROWN_FRAME = { x: 0, y: 0, z: 0, yaw: 0, r: 0 };
function mountClock(scale: number): void {
  const right = FATHER_SOCKETS[3];
  const left = FATHER_SOCKETS[4];
  const yaw = Math.atan2(right.z - left.z, left.x - right.x);
  const back = scale * FATHER.crown.back;
  CROWN_FRAME.x = (right.x + left.x) * 0.5 - Math.sin(yaw) * back;
  CROWN_FRAME.y = (right.y + left.y) * 0.5 + scale * FATHER.crown.rise;
  CROWN_FRAME.z = (right.z + left.z) * 0.5 - Math.cos(yaw) * back;
  CROWN_FRAME.yaw = yaw;
  CROWN_FRAME.r = FATHER.crown.radius * scale;
}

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
  for (let j = 0; j < sockets.length; j++) {
    const k = i * stride + 3 * j;
    const v = sockets[j];
    v.fromArray(a, k).lerp(tmp.fromArray(a, k + stride), t - i);
    v.set(x + v.x * co + v.z * si, y + v.y * sc, z + v.z * co - v.x * si);
  }
  mountClock(sc);
}
export function fatherClip(key: number): number {
  return key === 0 ? ANIM.attack : ANIM.idle + key;
}
