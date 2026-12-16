// Keep the king on the field during the overhead windup so ground attacks can still connect.
import { Vector3 } from 'three/webgpu';
import { bend, world } from './mixamo-fit.mjs';
import { pos, rot } from './mixamo-source.mjs';

export function brace(byName, stance, u, ease) {
  const pelvis = byName.get('pelvis');
  const w = ease((u - 0.145) / 0.054) - ease((u - 0.397) / 0.059);
  if (!w) return;
  const drop = Math.max(0, pos(pelvis).y - 1.005) * w;
  const delta = new Vector3(0, -drop, 0).applyQuaternion(rot(pelvis.getParentNode()).invert());
  pelvis.setTranslation(delta.add(new Vector3(...pelvis.getTranslation())).toArray());
  const f = { pose: new Map() };
  for (const [side, sign] of [
    ['l', 1],
    ['r', -1],
  ]) {
    const keys = ['thigh_', 'shin_', 'foot_'].map((k) => k + side);
    const foot = byName.get(keys[2]);
    const anchor = new Vector3(sign * 0.3, 0.251, 0.102 + (sign < 0 ? 0.285 * ease((u - 0.18) / 0.22) : 0));
    const at = pos(foot).lerp(anchor, w);
    const q = rot(foot).slerp(stance.get(side), w);
    bend({ byName }, f, keys, at, new Vector3(sign * 0.61, 0.15, 1));
    world({ byName }, f, keys[2], q);
  }
}
