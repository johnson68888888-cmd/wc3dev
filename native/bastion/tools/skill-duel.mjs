// Foot plants, recoil and an overhead attacker. These poses are baked on the same skeleton as the sword hand.
import { MathUtils, Vector3 } from 'three';

const { smoothstep: ease } = MathUtils;
const v = (x, y, z) => new Vector3(x, y, z);
const beat = (t, a, b, c) => ease(t, a, b) - ease(t, b, c);

export function transfer(rig, t, key, row) {
  const mirror = key === 'mirage';
  const end = t - row.after.at(-1);
  const drive = mirror ? beat(end, -row.blade[0], 0, 0.129) : beat(end, -0.31, -0.008, 0.228);
  if (mirror) {
    const brake = beat(end, 0.033, 0.132, 0.297);
    const load = ease(t, row.launch - 0.13, row.after[0]) - ease(end, -0.169, -0.05);
    const coil = beat(end, -0.264, -0.139, -0.052);
    const away = beat(end, 0.009, 0.067, 0.179);
    rig.leg('l', v(0.249, 0.184 + 0.173 * drive + 0.109 * away, 0.39 + 0.171 * brake - 0.187 * drive), drive * 0.48);
    rig.leg('r', v(-0.232, 0.182 + 0.12 * drive + 0.263 * away, -0.333 - 0.19 * load + 0.297 * away), drive + away);
    return { cloth: drive + away + 0.37 * load, pull: 0.138 * coil };
  }
  const brake = beat(end, 0.063, 0.264, 0.549);
  const stagger = beat(t, -0.006, 0.101, 0.414);
  const push = ease(end, -0.169, -0.018);
  const step = beat(end, -0.217, -0.148, -0.076);
  const follow = beat(end, -0.088, 0.119, 0.331);
  rig.leg('l', v(0.244 - 0.199 * push, 0.184 + step * 0.125, 0.381 + 0.132 * step), 0.206 * step);
  rig.leg(
    'r',
    v(-0.245, 0.182 + 0.137 * follow + 0.026 * stagger, -0.329 - 0.21 * drive + 0.22 * follow),
    0.86 * follow,
  );
  return { cloth: drive + stagger * 0.53, pull: 0.11 * brake };
}

// Load the back leg, take a long step into contact, buckle against the block, then expose the chest.
export function incoming(rig, t, row) {
  const rise = ease(t, -0.764, -0.284);
  const swing = ease(t, -0.212, 0.025);
  const jam = beat(t, 0, 0.063, 0.262);
  const pressure = ease(t, 0.091, row.after[0]);
  const breakFree = ease(t, row.after[0] - 0.018, row.after[0] + 0.17);
  const fall = t - row.after[1];
  const struck = ease(fall, 0, 0.158);
  const loose = ease(fall, 0.163, 0.798);
  const step = beat(t, -0.316, -0.169, -0.017);
  const lunge = rise - swing;
  const lean = 0.071 - 0.33 * lunge + 0.52 * swing - 0.13 * jam - 0.52 * breakFree - 0.26 * struck + 0.2 * loose;
  const twist = 0.06 - 0.72 * rise + 1.063 * swing + 0.141 * pressure - 0.67 * breakFree + 0.24 * loose;
  const hips = 0.916 - 0.183 * swing - 0.04 * jam + 0.196 * breakFree;
  rig.stance(hips, lean, twist, 0.32 * twist, 0.174 * swing - 0.16 * breakFree);
  rig.leg(
    'l',
    v(0.21, 0.184 + 0.19 * step + 0.314 * (struck - loose), 0.214 + 0.26 * swing - 0.561 * loose),
    step * 0.31,
  );
  rig.leg('r', v(-0.26, 0.182 + 0.17 * (struck - loose), -0.19 - 0.201 * swing + 0.263 * loose), 0.22 * swing);
  const hand = v(-0.341, 1.101, 0.396)
    .lerp(v(-0.397, 2.017, 0.121), rise)
    .lerp(v(-0.103, 1.27 - 0.294 * pressure, 0.743 - 0.068 * jam), swing)
    .lerp(v(-0.734, 1.609, -0.046), breakFree)
    .lerp(v(-0.681, 1.363, 0.047), struck)
    .lerp(v(-0.743, 1.017, 0.017), loose);
  const spare = v(0.42, 1.181, 0.421)
    .lerp(v(0.26, 1.62, 0.65), rise)
    .lerp(v(0.556, 0.97, -0.117), swing)
    .lerp(v(0.452, 1.33, 0.421), breakFree)
    .lerp(v(0.76, 1.566, 0.071), struck)
    .lerp(v(0.49, 0.816, -0.132), loose);
  rig.arm('r', hand, -0.463 - 0.866 * lunge, 0.187, -0.75);
  rig.arm('l', spare, -0.331, -0.276);
  rig.garment.pose(t, 0.17 + 0.83 * step + 0.72 * (struck - loose), 0.59 * (struck - loose));
}
