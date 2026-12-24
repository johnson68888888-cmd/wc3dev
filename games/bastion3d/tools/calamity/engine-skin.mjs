// Which bones each vertex of the runaway god-body follows. Plates are stiff: a joint bends in a narrow band and nowhere
// else; only the web of the bone wing gives.
import { Vector3 } from 'three';
import { AHEAD, FLOOR, LIMBS, TRUNK, WINGS } from './engine-bones.mjs';

const { min, max, abs, hypot } = Math;
const smooth = (a, b, x) => {
  const u = min(1, max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const offLine = (p, a, b) => {
  const d = b.clone().sub(a);
  const u = min(1, max(0, p.clone().sub(a).dot(d) / d.lengthSq()));
  return p.distanceTo(d.multiplyScalar(u).add(a));
};
/** Where the arm ends and the trunk begins, by height: on his right, on his left. */
const EDGE = [
  [0.2, 0.115, 0.115],
  [0.15, 0.112, 0.12],
  [0.1, 0.125, 0.128],
  [0.05, 0.142, 0.148],
  [0, 0.165, 0.178],
  [-0.1, 0.174, 0.195],
  [-0.2, 0.182, 0.212],
  [-0.26, 0.19, 0.225],
];
function edgeAt(y, side) {
  const k = side === 'R' ? 1 : 2;
  const i = EDGE.findIndex(([h]) => y >= h);
  if (i === 0) return EDGE[0][k];
  if (i < 0) return 9;
  const [a, b] = [EDGE[i - 1], EDGE[i]];
  return a[k] + ((b[k] - a[k]) * (a[0] - y)) / (a[0] - b[0]);
}
const past = (p, a, b) => p.clone().sub(b).dot(b.clone().sub(a).normalize());
const add = (out, more, w) => {
  if (w > 0) for (const [k, x] of Object.entries(more)) out[k] = (out[k] ?? 0) + x * w;
  return out;
};
/** `a` where `w` is 0, `b` where it is 1. */
const blend = (a, b, w) => add(add({}, a, 1 - w), b, w);

/** Behind his back. `x`, `z`: as in the art, z counted outwards. */
function onWing(x, y, z, side) {
  if (y > 0.4 && z > 0.12) return true;
  if (z < 0.04 || y < -0.24) return false;
  if (x < -0.035) return true;
  // close to the back only the arm that carries it is wing; spikes of the shoulder plate hang there too
  const [, root, hub] = WINGS[side][0];
  return x < 0.012 && offLine(new Vector3(x - AHEAD, y, side === 'R' ? z : -z), root, hub) < 0.05;
}
/** Feathers turn about the hub: each vertex goes with the two whose lines it lies between. */
function steelWing(p, [[arm, root, hub], ...feathers]) {
  const fromHub = p.distanceTo(hub);
  const inArm = offLine(p, root, hub) < 0.06 && past(p, root, hub) < -0.035;
  if (inArm && fromHub > 0.05) return { [arm]: 1 };
  if (fromHub < 0.062 || p.y > hub.y || inArm) return { [`${arm}h`]: 1 };
  const a = Math.atan2(p.z - hub.z, hub.y - p.y);
  const own = feathers.map(([n, , t]) => [n, Math.atan2(t.z - hub.z, hub.y - t.y)]);
  const i = own.findIndex(([, b]) => a >= b);
  if (i === 0) return { [own[0][0]]: 1 };
  if (i < 0) return { [own.at(-1)[0]]: 1 };
  const [[before, from], [next, to]] = [own[i - 1], own[i]];
  const w = smooth(0.25, 0.75, (from - a) / (from - to));
  return { [before]: 1 - w, [next]: w };
}
/** Bones go with whatever lies nearest. */
function boneWing(p, [[arm, root, hub], ...fingers]) {
  if (p.distanceTo(hub) < 0.04 || (p.y > 0.4 && p.z > hub.z)) return { [`${arm}h`]: 1 };
  if (offLine(p, root, hub) < 0.06 && past(p, root, hub) < -0.03) return { [arm]: 1 };
  const out = {};
  for (const [n, a, b] of fingers) out[n] = 1 / (offLine(p, a, b) + 0.004) ** 4;
  const sum = Object.values(out).reduce((n, x) => n + x, 0);
  for (const k in out) out[k] /= sum;
  return out;
}
function wing(p, side, z) {
  const own = side === 'R' ? steelWing(p, WINGS.R) : boneWing(p, WINGS[side]);
  return blend(own, { Chest: 1 }, 1 - smooth(0.06, 0.1, z));
}
function leg(p, side, x) {
  const { knee, ankle } = LIMBS[side];
  if (p.y > -0.16 && x > 0.12 && abs(p.z + 0.012) < 0.034) return { Hips: 1 };
  if (x < 0.045 && p.z < -0.038 && p.z > -0.078 && p.y > -0.2) return { Hips: 1 };
  if (side === 'R' && p.z > 0.136 && p.y > -0.13) return { [`Thigh${side}`]: 0.7, Hips: 0.3 };
  const hang = smooth(0.045, -0.03, p.y) * smooth(0, 0.02, abs(p.z + 0.01));
  // the plate over the knee belongs to the shin
  const down = smooth(knee.y + 0.02, knee.y - 0.018, p.y + 0.3 * (x - 0.1) * -1);
  const foot = smooth(ankle.y + 0.016, ankle.y - 0.02, p.y);
  return {
    Hips: 1 - hang,
    [`Thigh${side}`]: hang * (1 - down),
    [`Shin${side}`]: hang * down * (1 - foot),
    [`Foot${side}`]: hang * down * foot,
  };
}
function trunk(p, side, x) {
  if (p.y > 0.255 && abs(p.z) < 0.066 && x > 0.05) {
    // the head looks out of a collar that stays with the chest
    const collar = p.y < 0.335 && x < 0.075;
    const w = collar ? 0 : smooth(0.258, 0.274, p.y) * (p.y > 0.335 ? 1 : smooth(0.062, 0.05, abs(p.z)));
    return { Head: w, Chest: 1 - w };
  }
  const { Heart } = TRUNK;
  const near = hypot(p.x - Heart.x - 0.03, p.y - Heart.y, p.z - Heart.z);
  if (p.y > 0.11) {
    const w = smooth(0.105, 0.135, p.y);
    const beat = x > 0.13 ? smooth(0.082, 0.045, near) : 0;
    return blend({ Chest: w, Waist: 1 - w }, { Heart: 1 }, beat);
  }
  if (p.y > 0.05) {
    const w = smooth(0.05, 0.09, p.y);
    return { Waist: w, Hips: 1 - w };
  }
  return leg(p, side, x);
}
function hand(p, side) {
  const { fingers, wrist } = LIMBS[side];
  const thumb = fingers.length - 1;
  let best = [9, 0];
  for (const [f, [a, b, c]] of fingers.entries()) {
    const d = min(offLine(p, a, b), offLine(p, b, c));
    if (d < best[0]) best = [d, f];
  }
  const f = best[1];
  const [a, b] = fingers[f];
  const palm = offLine(p, wrist, fingers[1][0]) / (f === thumb ? 1.7 : 1);
  const on = past(p, wrist, a);
  if ((f === thumb && palm < best[0]) || on < -0.006) return { [`Hand${side}`]: 1 };
  const root = smooth(-0.006, 0.006, f === thumb ? p.clone().sub(a).dot(b.clone().sub(a).normalize()) : on);
  const mid = smooth(-0.005, 0.005, past(p, a, b));
  return { [`Hand${side}`]: 1 - root, [`F${side}${f}`]: root * (1 - mid), [`G${side}${f}`]: root * mid };
}
function arm(p, side, z) {
  const { shoulder, elbow, wrist } = LIMBS[side];
  // under the rim of the shoulder plate
  const rim = 0.19 - 0.25 * max(0, z - 0.1);
  if (p.y > rim) return { [`Pad${side}`]: 1 };
  // the forearm's plate stands up past the elbow on its outside
  const flare = 1.4 * max(0, z - (side === 'R' ? 0.198 : 0.226));
  const fore = smooth(-0.012, 0.012, past(p, shoulder, elbow) + flare);
  const on = smooth(-0.008, 0.008, past(p, elbow, wrist));
  if (on === 1) return hand(p, side);
  return { [`Upper${side}`]: (1 - fore) * (1 - on), [`Fore${side}`]: fore * (1 - on), [`Hand${side}`]: on };
}
/** Bone name -> share for the vertex at `at`. */
export function sharesOf(at) {
  const side = at.z >= -0.01 ? 'R' : 'L';
  const p = new Vector3().copy(at);
  const [x, z] = [at.x + AHEAD, abs(at.z)];
  if (onWing(x, p.y, z, side)) return wing(p, side, z);
  if (p.y > 0.17 && z > 0.07 && !(z < 0.1 && x > 0.15)) {
    const inner = side === 'R' ? 0.078 : 0.088;
    const w = p.y > 0.3 ? 1 : smooth(inner, inner + 0.024, z);
    const pad = p.y > 0.19 - 0.25 * max(0, z - 0.1) ? { [`Pad${side}`]: 1 } : arm(p, side, z);
    return blend(trunk(p, side, x), pad, w);
  }
  const edge = p.y < FLOOR + 0.2 ? 9 : edgeAt(p.y, side);
  // calves stand as wide as the fingers hang, but not as far ahead
  if (p.y < -0.13 && x < 0.07) return trunk(p, side, x);
  const w = smooth(edge - 0.008, edge + 0.004, z);
  return blend(trunk(p, side, x), w > 0 ? arm(p, side, z) : {}, w);
}
/** Triangles between two limbs that only touch in the art would be drawn out like skin: they go. */
export function parted(index, main) {
  const kind = (n) => {
    if (/^(Hand|[FG][RL]|Fore|Upper)/.test(n)) return 1;
    if (/^(Thigh|Shin|Hips|Waist|Chest|Heart)/.test(n)) return 2;
    if (/^W[RL]./.test(n)) return 4;
    return 0;
  };
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    // a wing grows out of the back
    const own = [0, 1, 2].map((k) => kind(main[index[i + k]])).filter(Boolean);
    if (own.every((k) => k === own[0] || k + own[0] === 6)) kept.push(index[i], index[i + 1], index[i + 2]);
  }
  return kept;
}
