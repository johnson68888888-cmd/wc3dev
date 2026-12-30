// What hangs on a body and trails it: tabards and coats that the legs push ahead of them, rags, a plume, torn wings.
import { turn } from '../companions/limbs.mjs';
import { TAU } from '../companions/skeleton.mjs';
import { thigh } from './actor.mjs';

const wave = (t, late, times = 1) => Math.sin(TAU * (times * t - late));

/**
 * `loose`: a body that lies down no longer pushes its cloth. `air`: how much it stirs. `lean`: how far the hips tip
 * forward: cloth goes on hanging.
 */
export function trail(pose, t, { air, lean, loose, spread = 0 }) {
  const has = (name) => pose.rig.bones.has(name);
  const legs = { L: (1 - loose) * thigh(pose, 'L'), R: (1 - loose) * thigh(pose, 'R') };
  const hang = (name, ahead, late) => {
    if (!has(name)) return;
    const way = ahead + lean * 0.8 + air * 0.05 * wave(t, late, 2);
    pose.set(name, turn(-way, 0, air * 0.025 * wave(t, late + 0.2)));
    pose.set(`${name}Low`, turn(0.45 * ahead - air * 0.07 * wave(t, late + 0.12, 2)));
  };
  const front = Math.max(0, legs.L, legs.R);
  const behind = Math.min(0, legs.L, legs.R);
  hang('TabF', 0.72 * front, 0.05);
  hang('TabB', 0.6 * behind, 0.3);
  for (const [s, late] of [
    ['L', 0],
    ['R', 0.5],
  ]) {
    // A coat gives way to the leg behind it, and is drawn along a little by the other one.
    hangCoat(pose, has, `CoatF${s}`, 0.9 * Math.max(0, legs[s]) + 0.12 * Math.min(0, legs[s]), lean, air, t, late);
    hangCoat(
      pose,
      has,
      `CoatB${s}`,
      0.9 * Math.min(0, legs[s]) + 0.12 * Math.max(0, legs[s]),
      lean,
      air,
      t,
      late + 0.1,
    );
    const k = s === 'L' ? 1 : -1;
    if (has(`Rag${s}`))
      pose.set(`Rag${s}`, turn(-0.5 * lean + air * 0.06 * wave(t, late + 0.1), 0, k * 0.03 * air * wave(t, late)));
    if (!has(`Wing${s}`)) continue;
    pose.set(
      `Wing${s}`,
      turn(
        -0.12 * spread,
        k * (0.05 * air * wave(t, 0.1) - 0.5 * spread),
        -k * (0.05 * air * wave(t, 0.05) + 0.35 * spread),
      ),
    );
    pose.set(`WingTip${s}`, turn(0, 0, k * (0.5 * spread + 0.07 * air * wave(t, 0.2))));
  }
  if (has('Plume')) pose.set('Plume', turn(-0.06 * air * wave(t, 0.1, 2) - 0.3 * lean, 0, 0.05 * air * wave(t, 0.2)));
}
function hangCoat(pose, has, name, ahead, lean, air, t, late) {
  if (!has(name)) return;
  pose.set(name, turn(-ahead - lean * 0.6 - air * 0.03 * wave(t, late), 0, air * 0.02 * wave(t, late + 0.2)));
  pose.set(`${name}Low`, turn(0.3 * ahead - air * 0.06 * wave(t, late + 0.15)));
}
