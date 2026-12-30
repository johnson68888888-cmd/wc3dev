// Grounded stance and recovery arc are solved in the sagittal plane. Distance in a cycle is in model lengths.
import { shapes } from './forms.mjs';
import { chain, crest, smooth, TAU } from './skeleton.mjs';
import { step } from './stride.mjs';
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
  if (
    key !== 'fox' &&
    (key !== 'panther' || z < -0.207 || y > 0.158) &&
    z < tip + 0.01 &&
    (y > high * 0.71 || (key === 'charger' && Math.abs(x) < 0.053) || z < tip - 0.045 || key === 'elephant')
  ) {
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
  const level = smooth(leg.heel, high, y);
  const centre = leg.ankle + (leg.z - leg.ankle) * level;
  const near = 1 - smooth(0.072, 0.142, Math.abs(z - centre));
  const torso = smooth(0.038, high * 0.42, y);
  const w = smooth(high + 0.042, high - 0.102, y) * (1 - torso * (1 - near));
  const collar =
    key === 'panther' ? smooth(0.254, 0.409, z) * smooth(0.286, 0.478, y) : smooth(neck - 0.062, neck + 0.073, z);
  const offLeg = smooth(0.34 * high, 0.79 * high, y);
  const head = collar * offLeg * (1 - w * (1 - smooth(neck + 0.046, neck + 0.098, z)));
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

function posture(key, clip, t) {
  const angle = TAU * t;
  const go = clip === 'Walk' ? 1 : 0;
  const hit = clip === 'Hit' ? crest(0, 0.234, 1, t) : 0;
  const arrive = clip === 'Arrive' ? crest(0.09, 0.71, 1, t) : 0;
  const die = clip === 'Die' ? smooth(0.1, 0.93, t) : 0;
  const heave = clip === 'Attack' ? crest(0.02, 0.28, 0.543, t) : 0;
  const strike = clip === 'Attack' ? crest(0.319, 0.58, 0.92, t) : 0;
  const race = ['charger', 'panther', 'tiger'].includes(key);
  const pulse = race
    ? Math.sin(2 * angle - 1.61) * 0.013 + 0.007 * Math.cos(angle - 0.57)
    : 0.006 * Math.sin(2 * angle - 1.7);
  const rest = clip === 'Idle' ? 1 : 0;
  const jump = race && key !== 'charger';
  const brace = (jump ? 0.052 : 0.026) * heave;
  const gather = jump && clip === 'Attack' ? 0.048 * crest(0.589, 0.773, 0.984, t) : 0;
  const sink =
    -0.043 * arrive -
    0.022 * hit -
    brace -
    gather +
    (jump ? 0.024 : 0.008) * strike +
    go * (pulse - (race ? 0.026 : 0.014)) -
    rest * 0.007 * (1 - Math.cos(angle));
  return { go, hit, die, angle, race, heave, strike, sink };
}
function cycle(key, limbs, clip, t) {
  const { go, hit, die, angle, race, heave, strike, sink } = posture(key, clip, t);
  const y = shapes[key][0];
  const lean = key === 'rhino' ? heave * 0.37 - strike * 0.53 : heave * -0.29 + strike * 0.316;
  const pose = {
    Base: [-0.126 * die, 0, die * 1.43, 0, sink + 0.081 * die, 0],
    Head: [
      lean + (0.047 + (race ? 0.051 : 0.028) * go) * Math.sin(angle) - hit * 0.24,
      0.089 * Math.sin(angle - 0.31) + hit * 0.083 - (key === 'panther' ? 1.117 : 0),
      0.065 * hit + go * 0.036 * Math.sin(angle - 1.37),
    ],
  };
  for (const leg of limbs) step(pose, leg, key, clip, t, sink - y * 0.48 * die);
  if (key === 'fox') tails(pose, clip, t);
  else {
    const clearance = key === 'charger' || key === 'tiger' ? 0.16 : 0.038;
    pose.Tail = [clearance * (0.54 + 0.46 * go) + 0.068 * Math.cos(angle), 0.29 * Math.sin(angle), 0];
    pose.Brush = [0.08 + 0.119 * Math.cos(angle - 0.97), 0.34 * Math.sin(angle - 1.1), 0];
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
    r.clip(name, duration, (t) => cycle(r.key, limbs, name, t), name === 'Walk' || name === 'Attack' ? 84 : 52);
  }
}
