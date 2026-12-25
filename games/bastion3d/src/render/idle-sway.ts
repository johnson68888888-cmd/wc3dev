// A standing body must be seen to live from the battle camera: where a file's idle clip barely stirs, the sway of its
// trunk is turned up. Hips, legs and arms keep their own motion, so feet stay planted and hands stay on their weapon.
import * as T from 'three/webgpu';

/** Degrees the trunk's bones should swing in all, and the most a quiet clip is turned up. */
const SWAY = { least: 11, most: 3 };
const TRUNK = /spine|chest|waist|neck|head/i;

const base = new T.Quaternion();
const turn = new T.Quaternion();
/** Calls `each` with the turn of every key away from the first; what it leaves in `turn` is written back. */
function eachTurn(track: T.KeyframeTrack, each: () => void): void {
  base.fromArray(track.values).normalize();
  const back = base.clone().invert();
  for (let k = 0; k < track.values.length; k += 4) {
    turn.fromArray(track.values, k).normalize().premultiply(back);
    each();
    turn.premultiply(base).toArray(track.values, k);
  }
}
const angle = (): number => 2 * Math.acos(Math.min(1, Math.abs(turn.w)));

/** Turns up the idle clip among `clips` in place, if it needs it; returns by how much. */
export function livenIdle(clips: readonly T.AnimationClip[]): number {
  const idle = clips.find((c) => c.name === 'Idle');
  const tracks = idle?.tracks.filter((t) => t.name.endsWith('.quaternion') && TRUNK.test(t.name)) ?? [];
  let swing = 0;
  for (const track of tracks) {
    let widest = 0;
    eachTurn(track, () => {
      widest = Math.max(widest, angle());
    });
    swing += widest;
  }
  if (!swing) return 1;
  const gain = Math.min(SWAY.most, Math.max(1, (SWAY.least * T.MathUtils.DEG2RAD) / swing));
  if (gain === 1) return 1;
  const axis = new T.Vector3();
  for (const track of tracks)
    eachTurn(track, () => {
      if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      const wide = angle();
      if (wide > 1e-6) turn.setFromAxisAngle(axis.set(turn.x, turn.y, turn.z).normalize(), wide * gain);
    });
  return gain;
}
