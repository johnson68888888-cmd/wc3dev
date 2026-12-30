// Grounded stance and recovery arc are solved in the sagittal plane. Distance in a cycle is in model lengths.
import { shapes } from './forms.mjs';
import { chain, crest, smooth, TAU } from './skeleton.mjs';
import { plumes, tailSkin, tails } from './tails.mjs';

const hocks = { charger: 0.15, elephant: 0.117, rhino: 0.14, panther: 0.141, tiger: 0.128, fox: 0.159 };
const crestHeight = { charger: 0.447, elephant: 0.34, rhino: 0.328, panther: 0.373, tiger: 0.336, fox: 0.397 };
const trail = { charger: -0.314, rhino: -0.339, elephant: -0.346, tiger: -0.256, panther: -0.134, fox: -0.062 };

function stations(key) {
  const [y, rear, front, x, heel, , , feet] = shapes[key];
  const limbs = [];
  for (const f of [0, 1])
    for (const s of [-1, 1]) {
      const z = f ? front : rear;
      const ankle = feet[limbs.length];
      const h = hocks[key];
      const knee = z + ((ankle - z) * (y - h)) / (y - heel) + (f ? 0.019 : -0.035);
      const name = (f ? 'Shoulder' : 'Haunch') + s;
      limbs.push({ name, s, f, x: s * x, y, z, ankle, knee, h, heel });
    }
  return limbs;
}

function body(key, limbs, x, y, z, i) {
  const [high] = shapes[key];
  if (key === 'fox' && tailSkin(i)) return tailSkin(i);
  const tip = trail[key];
  if (key !== 'fox' && z < tip + 0.01 && (y > high * 0.71 || z < tip - 0.045 || key === 'elephant')) {
    const swish = smooth(tip + 0.02, tip - 0.023, z);
    const end = smooth(tip - 0.033, -0.475, z);
    return { Base: 1 - swish, Tail: swish * (1 - end), Brush: end };
  }
  if (key === 'elephant' && z > 0.213 && y < 0.35) {
    const bend = smooth(0.338, 0.27, y) * smooth(0.381, 0.317, z) * smooth(0.067, 0.041, Math.abs(x));
    const tip = smooth(0.225, 0.147, y);
    return { Head: 1 - bend, Trunk: bend * (1 - tip), Curl: bend * tip };
  }
  return limbWeights(key, limbs, x, y, z);
}
function limbWeights(key, limbs, x, y, z) {
  const [high, rear, front, , heel, neck] = shapes[key];
  const f = z > (rear + front) * 0.5;
  const side = x > (key === 'panther' ? (f ? 0.015 : -0.044) : key === 'fox' ? (f ? 0.01 : -0.016) : 0);
  const leg = limbs[2 * Number(f) + Number(side)];
  const w = smooth(high + 0.053, high - 0.093, y);
  const collar =
    key === 'panther' ? smooth(0.254, 0.409, z) * smooth(0.286, 0.478, y) : smooth(neck - 0.062, neck + 0.073, z);
  const head = collar * (1 - w * (1 - smooth(neck + 0.046, neck + 0.098, z)));
  const above = 1 - head;
  const l = leg.name;
  const a = chain([l, `${l}Knee`, `${l}Paw`], [-leg.h, -heel], -y, 0.039);
  return {
    Head: head,
    Base: above * (1 - w),
    [l]: a[l] * above * w,
    [`${l}Knee`]: a[`${l}Knee`] * above * w,
    [`${l}Paw`]: a[`${l}Paw`] * above * w,
  };
}

function solve(leg, advance, lift, sink) {
  const { y, h, heel, z, knee, ankle, f } = leg;
  const a = Math.hypot(h - y, knee - z);
  const b = Math.hypot(heel - h, ankle - knee);
  const bias = Math.atan2(knee - z, y - h);
  const foot = Math.atan2(ankle - knee, h - heel);
  const forward = ankle + advance - z;
  const down = y - heel - lift + sink;
  const length = Math.max(0.018, Math.hypot(down, forward));
  const reach = Math.min(a + b - 0.0001, length);
  const flex = Math.acos(Math.min(1, Math.max(-1, (a * a + reach * reach - b * b) / (2 * a * reach)))) * (f ? 1 : -1);
  const angle = Math.atan2(forward, down);
  const theta = angle + flex;
  const lower = Math.atan2(forward - a * Math.sin(theta), down - a * Math.cos(theta));
  const shoulder = bias - theta;
  return [shoulder, foot - lower - shoulder, Math.max(0, length - reach)];
}

function step(pose, leg, key, clip, t, sink) {
  const { name, s, f } = leg;
  const rapid = ['tiger', 'panther', 'charger'].includes(key);
  const phase = rapid ? (s > 0 ? 0.128 : 0) + f * 0.481 : (s > 0 ? 0.5 : 0) + f * 0.246;
  const u = (t + phase) % 1;
  const stride = shapes[key][6];
  const plant = rapid ? 0.314 : 0.52;
  const run = clip === 'Walk' ? 1 : 0;
  const flight = Math.max(0, (u - plant) / (1 - plant));
  const push = clip === 'Attack' ? crest(0.19, 0.52, 0.76, t) : 0;
  const brake = clip === 'Hit' ? crest(0, 0.42, 1, t) : 0;
  const paw = run * stride * (plant * 0.5 - u + smooth(0, 1, flight));
  const lift = run * (rapid ? 0.105 : 0.052) * Math.sin(flight * Math.PI) ** 2;
  const reach = (f ? 1 : -1) * (rapid ? 0.168 : 0.031) * push;
  const [a, b, extra] = solve(leg, paw + reach, lift + push * (f ? 0.047 : 0.02), sink);
  pose[name] = [a, 0, s * (push * 0.084 + 0.053 * brake), 0, -extra, 0];
  pose[`${name}Knee`] = [b, 0, 0];
  pose[`${name}Paw`] = [-a - b + run * 0.31 * Math.sin(flight * TAU), 0, 0];
}

function cycle(key, limbs, clip, t) {
  const angle = TAU * t;
  const go = clip === 'Walk' ? 1 : 0;
  const hit = clip === 'Hit' ? crest(0, 0.234, 1, t) : 0;
  const arrive = clip === 'Arrive' ? crest(0.09, 0.71, 1, t) : 0;
  const die = clip === 'Die' ? smooth(0.1, 0.93, t) : 0;
  const heave = clip === 'Attack' ? crest(0.02, 0.28, 0.543, t) : 0;
  const strike = clip === 'Attack' ? crest(0.319, 0.58, 0.92, t) : 0;
  const race = key === 'charger' || key === 'panther' || key === 'tiger';
  const sink =
    -0.037 * arrive - 0.018 * hit - 0.048 * heave - go * (race ? 0.024 : 0.009) * (0.5 + 0.5 * Math.cos(angle * 2));
  const y = shapes[key][0];
  const lean = key === 'rhino' ? heave * 0.37 - strike * 0.53 : heave * -0.29 + strike * 0.316;
  const pose = {
    Base: [-0.126 * die, 0, die * 1.43, 0, sink + 0.081 * die, 0],
    Head: [
      lean + (0.037 + 0.054 * go) * Math.sin(angle) - hit * 0.24,
      0.063 * Math.sin(angle - 0.31) - (key === 'panther' ? 1.117 : 0),
      0.065 * hit,
    ],
  };
  for (const leg of limbs) step(pose, leg, key, clip, t, sink - y * 0.48 * die);
  if (key === 'fox') tails(pose, clip, t);
  else {
    pose.Tail = [-0.12 * go + 0.08 * Math.cos(angle), 0.31 * Math.sin(angle), 0];
    pose.Brush = [0.16 * Math.cos(angle - 0.97), 0.34 * Math.sin(angle - 1.1), 0];
  }
  if (key === 'elephant') {
    pose.Trunk = [0.103 * Math.cos(angle) - 0.34 * heave, -0.12 * Math.sin(angle), 0.03];
    pose.Curl = [0.16 * Math.sin(angle) + 0.31 * strike, 0.14 * Math.sin(angle - 1), 0.01];
  }
  return pose;
}

export function beast(r) {
  if (r.key === 'fox') plumes(r);
  const limbs = stations(r.key);
  for (const { name, x, y, z, h, knee, heel, ankle } of limbs) {
    r.joint(name, 'Base', [x, y, z]);
    r.joint(`${name}Knee`, name, [x, h, knee]);
    r.joint(`${name}Paw`, `${name}Knee`, [x, heel, ankle]);
  }
  r.joint('Head', 'Base', [0, crestHeight[r.key], shapes[r.key][5]]);
  if (r.key !== 'fox') {
    r.joint('Tail', 'Base', [0, shapes[r.key][0] * 1.19, trail[r.key]]);
    r.joint('Brush', 'Tail', [0, shapes[r.key][0] * 0.84, (trail[r.key] - 0.5) / 2]);
  }
  if (r.key === 'elephant') {
    r.joint('Trunk', 'Head', [0, 0.336, 0.286]);
    r.joint('Curl', 'Trunk', [0, 0.148, 0.348]);
  }
  r.bind((...p) => body(r.key, limbs, ...p));
  for (const [name, duration] of Object.entries({
    Idle: 2.38,
    Walk: 0.72,
    Attack: 0.95,
    Arrive: 1.04,
    Hit: 0.42,
    Die: 1.12,
  })) {
    r.clip(name, duration, (t) => cycle(r.key, limbs, name, t), name === 'Walk' ? 60 : 40);
  }
}
