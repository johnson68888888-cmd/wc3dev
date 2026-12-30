// What no body may do, checked on every loop as it is baked (poise.mjs): twitch while it stands, jump where the loop
// closes, or walk with the arm and the leg of one side together.
/**
 * Sharpest change of pace of a joint in one pose, in hundredths of the body's height: so much, and more for the
 * restless.
 */
const TWITCH = { base: 4.5, restless: 2.2 };
/** From this swing of the hands on (shares of the height) it counts as swinging. Two hands on one shaft hardly do. */
const SWING = 0.06;
const SAME_SIDE = 0.5;
const FOOT = /^(mixamorig:?)?(foot|(left|l_)foot|(right|r_)foot|foot_?[lr]|[lr]0foot)$/i;
const HAND = /^(mixamorig:?)?(hand|(left|l_)hand|(right|r_)hand|hand_?[lr]|[lr][01]wrist|wrist[lr])$/i;
const left = (name) => /left|^l(_|\d)|_l$|(Foot|Hand|Wrist)L$/i.test(name);

const span = (v) => Math.max(...v) - Math.min(...v);
function alike(a, b) {
  const middle = (v) => v.reduce((p, c) => p + c, 0) / v.length;
  const [p, q] = [middle(a), middle(b)];
  let [sum, x, y] = [0, 0, 0];
  for (const [i, v] of a.entries()) {
    sum += (v - p) * (b[i] - q);
    x += (v - p) ** 2;
    y += (b[i] - q) ** 2;
  }
  return sum / Math.sqrt(x * y || 1);
}
function tall(poses) {
  const high = poses.flatMap((pose) => pose.map((p) => p[1]));
  return Math.max(0.01, span(high));
}
/** The joint that jerks most as a body stands, where that is more than a body does. */
export function twitch(names, poses) {
  const round = poses.length - 1;
  const size = tall(poses);
  let [sum, worst] = [0, { by: 0 }];
  for (let k = 0; k < names.length; k++)
    for (let f = 0; f < round; f++) {
      const [a, b, c] = [poses[(f + round - 1) % round][k], poses[f][k], poses[f + 1][k]];
      const by = (100 * Math.hypot(...a.map((v, i) => v - 2 * b[i] + c[i]))) / size;
      sum += by;
      if (by > worst.by) worst = { by, joint: names[k], pose: f };
    }
  const usual = sum / names.length / round;
  return worst.by > TWITCH.base + TWITCH.restless * usual ? worst : null;
}
/** Left minus right of a pair along the way it walks. */
function pair(names, poses, which, axis) {
  const found = names.map((n, k) => [n, k]).filter(([n]) => which.test(n));
  const l = found.find(([n]) => left(n));
  const r = found.find(([n]) => !left(n));
  return l && r && poses.slice(1).map((pose) => pose[l[1]][axis] - pose[r[1]][axis]);
}
function sides(names, poses) {
  const size = tall(poses);
  const both = [0, 2].map((axis) => pair(names, poses, FOOT, axis));
  if (!both[0]) return false;
  const axis = span(both[0]) > span(both[1]) ? 0 : 2;
  const feet = both[axis / 2];
  const hands = pair(names, poses, HAND, axis);
  if (!hands || span(feet) < 0.1 * size || span(hands) < SWING * size) return false;
  return alike(hands, feet) > SAME_SIDE && 'walks with the arm and the leg of one side together';
}
/**
 * What is wrong with a loop, or nothing. `poses`: the places of the joints in every pose, the last one like the first.
 */
export function wrong(clip, names, poses) {
  const [first, last] = [poses[0], poses.at(-1)];
  const size = tall(poses);
  if (first.some((p, k) => Math.hypot(...p.map((v, i) => v - last[k][i])) > 0.002 * size))
    return 'does not close its loop';
  if (clip === 'Walk') return sides(names, poses);
  const at = twitch(names, poses);
  return at && `twitches at ${at.joint} in pose ${at.pose}`;
}
