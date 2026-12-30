// Where the joints of the four-legged companions rest, and which of them each point of the skin follows.
import { shapes } from './forms.mjs';
import { chain, smooth } from './skeleton.mjs';
import { tailSkin } from './tails.mjs';

/** Rest places as [y, z]: hip and shoulder blade, back joints, neck, poll. Then hock height and set, how far the ankle
 *  lies behind the ball of the foot, the wrist and the belly line. */
export const plans = {
  charger: {
    hip: [0.462, -0.16],
    blade: [0.462, 0.178],
    loin: [0.45, -0.085],
    withers: [0.44, 0.1],
    neck: [0.465, 0.215],
    poll: [0.588, 0.385],
    hock: [0.195, -0.028],
    wrist: 0.17,
    belly: 0.27,
    soft: 0.055,
  },
  rhino: {
    hip: [0.375, -0.225],
    blade: [0.38, 0.15],
    loin: [0.36, -0.13],
    withers: [0.36, 0.06],
    neck: [0.37, 0.215],
    poll: [0.35, 0.3],
    hock: [0.14, -0.034],
    wrist: 0.135,
    belly: 0.15,
    soft: 0.07,
  },
  elephant: {
    hip: [0.33, -0.25],
    blade: [0.33, 0.11],
    loin: [0.33, -0.21],
    withers: [0.33, 0.09],
    neck: [0.36, 0.175],
    poll: [0.36, 0.225],
    hock: [0.117, -0.02],
    wrist: 0.117,
    belly: 0.13,
    soft: 0.03,
  },
  panther: {
    hip: [0.4, -0.03],
    blade: [0.41, 0.31],
    loin: [0.38, 0.07],
    withers: [0.38, 0.23],
    neck: [0.42, 0.335],
    poll: [0.475, 0.39],
    hock: [0.141, -0.044],
    heel: 0.02,
    wrist: 0.135,
    belly: 0.225,
    soft: 0.06,
  },
  tiger: {
    hip: [0.36, -0.175],
    blade: [0.375, 0.215],
    loin: [0.35, -0.08],
    withers: [0.35, 0.12],
    neck: [0.35, 0.285],
    poll: [0.345, 0.365],
    hock: [0.116, -0.052],
    heel: 0.018,
    wrist: 0.11,
    belly: 0.175,
    soft: 0.065,
  },
  fox: {
    hip: [0.375, 0.02],
    blade: [0.385, 0.285],
    loin: [0.37, 0.095],
    withers: [0.37, 0.21],
    neck: [0.4, 0.285],
    poll: [0.49, 0.38],
    hock: [0.157, -0.04],
    wrist: 0.15,
    belly: 0.225,
    soft: 0.05,
  },
};
export const trail = { charger: -0.314, rhino: -0.339, elephant: -0.346, tiger: -0.256, panther: -0.134, fox: -0.062 };
/** The four legs in the order of the gaits: hind pair, then fore pair. */
export function stations(key) {
  const [y, rear, front, x, heel, , , feet] = shapes[key];
  const { hip, blade, hock, wrist, heel: set = 0 } = plans[key];
  const pairs = [
    { f: 0, part: 'Haunch', z: rear, h: hock[0], top: hip, back: set, bend: hock[1] },
    { f: 1, part: 'Shoulder', z: front, h: wrist, top: blade, back: 0, bend: 0.019 },
  ];
  return pairs.flatMap(({ f, part, z, h, top, back, bend }) =>
    [-1, 1].map((s, i) => {
      const ankle = feet[2 * f + i] - back;
      const knee = z + ((ankle - z) * (y - h)) / (y - heel) + bend;
      return { name: part + s, s, f, x: s * x, y, z, ankle, knee, h, heel, top };
    }),
  );
}

function tailWeights(key, x, y, z) {
  if (key === 'fox') return null;
  const [high] = shapes[key];
  let tip = trail[key];
  if (key === 'charger') {
    // The long brush hangs just behind the hocks. Low down only its narrow middle is hair and not a fetlock.
    if (y < 0.13 && Math.abs(x) > 0.05 && z > -0.31) return null;
    if (y < 0.42) tip = -0.283;
  }
  if (key === 'panther' && z >= -0.207 && y <= 0.158) return null;
  // The heels of the tiger reach as far back as the root of its tail.
  if (key === 'tiger' && y < 0.15 && z > -0.33) return null;
  if (z >= tip + 0.01) return null;
  if (!(y > high * 0.71 || key === 'charger' || z < tip - 0.045 || key === 'elephant')) return null;
  const swish = smooth(tip + 0.02, tip - 0.023, z);
  const end = smooth(trail[key] - 0.033, -0.475, z);
  return { Pelvis: 1 - swish, Tail: swish * (1 - end), Brush: end * swish };
}

/** Pelvis, middle, chest, neck and head along the back. */
function trunk(key, y, z) {
  const { loin, withers, neck, poll, soft } = plans[key];
  const ahead = (from, to) => (z - from[1]) * to[1] + (y - from[0]) * to[0];
  const run = Math.hypot(poll[0] - neck[0], poll[1] - neck[1]);
  const way = [(poll[0] - neck[0]) / run, (poll[1] - neck[1]) / run];
  const pelvis = 1 - smooth(loin[1] - soft, loin[1] + soft, z);
  const chest = smooth(withers[1] - soft, withers[1] + soft, z);
  const wide = Math.min(run * 0.6, 0.058);
  const n = smooth(-wide, wide, ahead(neck, way));
  const h = smooth(-wide * 0.8, wide * 0.8, ahead(poll, way));
  const fore = chest * (1 - pelvis);
  return {
    Pelvis: pelvis,
    Base: (1 - pelvis) * (1 - chest),
    Chest: fore * (1 - n),
    Neck: fore * n * (1 - h),
    Head: fore * n * h,
  };
}

function legSide(key, f, x) {
  if (key === 'panther') return x > (f ? 0.015 : -0.044);
  if (key === 'fox') return x > (f ? 0.01 : -0.016);
  return x > 0;
}

/** How far down its leg a point lies, along the bones, and how far off them. */
function along(leg, y, z) {
  const toe = [0.012, leg.ankle + 0.035];
  const line = [leg.top, [leg.y, leg.z], [leg.h, leg.knee], [leg.heel, leg.ankle], toe];
  let run = 0;
  let total = 0;
  let place = 0;
  let near = 1;
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]];
    const size = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const t = ((y - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / size ** 2;
    const k = Math.min(1, Math.max(0, t));
    const off = Math.hypot(y - p[0] - (q[0] - p[0]) * k, z - p[1] - (q[1] - p[1]) * k);
    // Beside a bend both bones count, or the skin would jump from one to the other.
    const w = Math.exp(-off / 0.009);
    total += w;
    place += w * (run + size * k);
    near = Math.min(near, off);
    run += size;
  }
  // Long hair behind the forearm hangs from it and stays out of the bend of the wrist.
  const elbow = leg.z + ((leg.ankle - leg.z) * (leg.y - y)) / (leg.y - leg.heel);
  const fringe = leg.f ? 0.055 * smooth(0.028, 0.06, elbow - z) * smooth(leg.heel, leg.heel + 0.03, y) : 0;
  return { place: place / total - fringe, off: near };
}
function joints(leg) {
  const line = [leg.top, [leg.y, leg.z], [leg.h, leg.knee], [leg.heel, leg.ankle]];
  let run = 0;
  return [1, 2, 3].map((i) => {
    run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    // The heel lies behind the ankle, off the end of the bone, and has to turn with the paw.
    return i === 3 ? run - 0.026 : run;
  });
}

/** How much of a point belongs to its leg. Everything below the belly does, or the skin tears at the hock. */
function belongs(key, leg, x, y, off) {
  const { belly } = plans[key];
  const [high, , , width] = shapes[key];
  const thick = 0.058 + 0.04 * smooth(leg.h, high, y);
  const near = 1 - smooth(thick, thick * 1.75, off);
  const under = 1 - smooth(belly * 0.5, belly * 0.8, y);
  const flank = smooth(width * 0.15, width * 0.62, Math.abs(x));
  const above = smooth(belly * 0.86, belly * 1.12, y);
  const fade = 1 - smooth(high - 0.03, leg.top[0] + 0.012, y);
  return Math.max(near, under) * fade * (1 - above * (1 - flank));
}

function proboscis(x, y, z) {
  if (z <= 0.213 || y >= 0.35) return null;
  const bend = smooth(0.335, 0.25, y) * smooth(0.381, 0.317, z) * smooth(0.067, 0.041, Math.abs(x));
  if (bend <= 0) return null;
  const parts = Object.entries(chain(['Trunk', 'Coil', 'Curl'], [-0.225, -0.13], -y, 0.045));
  return { Head: 1 - bend, ...Object.fromEntries(parts.map(([n, v]) => [n, v * bend])) };
}

export function skin(key, limbs, x, y, z, i) {
  if (key === 'fox' && tailSkin(i)) return tailSkin(i);
  const tail = tailWeights(key, x, y, z);
  if (tail) return tail;
  const nose = key === 'elephant' && proboscis(x, y, z);
  if (nose) return nose;
  const [, rear, front] = shapes[key];
  const f = z > (rear + front) * 0.5;
  const leg = limbs[2 * Number(f) + Number(legSide(key, f, x))];
  const { place, off } = along(leg, y, z);
  const w = belongs(key, leg, x, y, off);
  const l = leg.name;
  const parts = chain([`${l}Top`, l, `${l}Knee`, `${l}Paw`], joints(leg), place, 0.034);
  const out = Object.fromEntries(Object.entries(parts).map(([n, v]) => [n, v * w]));
  for (const [n, v] of Object.entries(trunk(key, y, z))) out[n] = v * (1 - w);
  return out;
}
