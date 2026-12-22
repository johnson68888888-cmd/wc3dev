// The gaoler's chains, the wyrm's souls and its ghostly wings: drawn between the start and the end of the horde's
// effect frame.
import * as T from 'three/webgpu';
import { ironLine } from './chains.mjs';
import { ease, vector } from './geometry.mjs';
import { auraPoints } from './oak-aura.mjs';
import { wyrmRite } from './ritual-souls.mjs';
import { phantomWings } from './wyrm-souls.mjs';

const p = new T.Vector3();
const q = new T.Vector3();
/**
 * Wing beats lag behind the shoulders: caught by the air on the way up, thrown wide at the top, clapped on the slam.
 */
const SPREAD = [
  [0.35, 0],
  [0.8, 0.3],
  [1.2, 1.06],
  [1.42, 0.72],
  [1.8, 1.08],
  [2.5, 1],
  [3.3, 0],
];
function wingspan(e) {
  if (e <= SPREAD[0][0]) return 0;
  for (let i = 1; i < SPREAD.length; i++) {
    const [t1, b] = SPREAD[i];
    const [t0, a] = SPREAD[i - 1];
    if (e < t1) return a + (b - a) * ease((e - t0) / (t1 - t0));
  }
  return 0;
}
/** Drawn between the start and the end of the horde's own effect frame. */
export function rite(s) {
  const { exit, ropes } = s.clock;
  if (s.id === 'F06') wyrmRite(s);
  if (s.id === 'F06' && s.awake) {
    const fw = vector(Math.cos(s.facing), 0, Math.sin(s.facing));
    const side = vector(-fw.z, 0, fw.x);
    phantomWings({ fw, side, P: auraPoints(s, s.root), solo: true }, exit, wingspan(exit));
  }
  if (s.fade > 0.6 || !s.clock.ropes.length || (!s.awake && exit < 0)) return;
  for (const [i, { rope }] of ropes.entries()) {
    const ends =
      rope.cut < 0
        ? [[0, rope.at.length - 1]]
        : [
            [0, rope.cut],
            [rope.cut + 1, rope.at.length - 1],
          ];
    for (const [a, b] of ends) if (b > a) ironLine((f) => linkAt(s, rope, a + f * (b - a)), b - a, i, 1.5);
  }
}
function linkAt(s, rope, k) {
  const i = Math.min(Math.floor(k), rope.at.length - 2);
  p.copy(rope.at[i]);
  if (k > i) p.lerp(q.copy(rope.at[i + 1]), k - i);
  return s.frame.localToWorld(p.clone());
}
