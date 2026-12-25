// Plays a donor's captured clip on the refined body, between its frames as well.
import { Quaternion, Vector3 } from 'three';

const a = new Quaternion();
const b = new Quaternion();
const up = new Quaternion();

/** Puts `pose` into the captured clip at `t`: `bones` are the donor's, which lead the refined body's list. */
export function replay(pose, bones, { seconds, frames, poses }, t) {
  const at = Math.min(frames, Math.max(0, (t / seconds) * frames));
  const f = Math.min(frames - 1, Math.floor(at));
  const [p, q] = [poses[f], poses[f + 1]];
  const facing = (i, out) => out.copy(p.facing[i]).slerp(q.facing[i], at - f);
  pose.reset();
  pose.shift[0].copy(new Vector3().lerpVectors(p.hips, q.hips, at - f)).sub(bones[0].head);
  bones.forEach(({ parent }, i) => {
    facing(i, a);
    pose.q[i].copy(parent < 0 ? a : facing(parent, b).invert().multiply(up.copy(a)));
  });
  pose.solve();
}
