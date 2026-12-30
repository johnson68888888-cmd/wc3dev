// The fist leads the shoulder. The rider keeps his knees open over the saddle and his feet below the stirrups.
import { crest, smooth, TAU } from './skeleton.mjs';
import { solve } from './stride.mjs';

const build = {
  // shoulder, elbow, palm, wrist, hip, knee, boot
  ossuary: [[0.117, 0.779, 0.0], [0.181, 0.634, 0.013], [0.23, 0.486, 0.057], 0.538, 0.549, 0.323, 0.088],
  rider: [[0.108, 0.755, 0.0], [0.169, 0.617, 0.036], [0.212, 0.468, 0.064], 0.505, 0.518, 0.257, 0.08],
  vajra: [[0.137, 0.743, 0.0], [0.224, 0.596, 0.035], [0.252, 0.463, 0.078], 0.511, 0.502, 0.26, 0.08],
};

export function humanoid(r) {
  const [shoulder, elbow, hand, wrist, hip, knee, ankle] = build[r.key];
  const rider = r.key === 'rider';
  const king = r.key === 'ossuary';
  r.joint('Chest', 'Base', [0, hip + 0.04, 0]);
  r.joint('Crown', 'Chest', [0, 0.807, 0.025]);
  for (const s of [-1, 1]) {
    for (const [name, parent, v] of [
      ['Arm', 'Chest', shoulder],
      ['Elbow', `Arm${s}`, elbow],
      ['Grip', `Elbow${s}`, hand],
    ]) {
      r.joint(name + s, parent, [s * v[0], v[1], v[2]]);
    }
    r.joint(`Thigh${s}`, 'Base', [0.089 * s, hip, 0]);
    r.joint(`Knee${s}`, `Thigh${s}`, [0.12 * s, knee, 0.024]);
    r.joint(`Foot${s}`, `Knee${s}`, [0.137 * s, ankle, 0]);
  }
  r.bind((x, y, z) => {
    const s = x < 0 ? -1 : 1;
    const a = Math.abs(x);
    const margin = (king ? 0.103 : rider ? 0.09 : 0.111) + (0.74 - y) * 0.25;
    if (a > margin && y > hand[1] - 0.062 && y < 0.89) {
      const raise = smooth(0.74, 0.838, y) * (1 - smooth(0.081, 0.144, a));
      const l = smooth(elbow[1] - 0.041, elbow[1] + 0.033, y);
      const w = smooth(wrist - 0.03, wrist + 0.018, y);
      return { Chest: raise, [`Arm${s}`]: (1 - raise) * l, [`Elbow${s}`]: w * (1 - l), [`Grip${s}`]: 1 - w };
    }
    if (y > 0.53) {
      const n = smooth(0.784, 0.839, y);
      const c = smooth(hip + 0.015, hip + 0.124, y);
      return { Crown: n, Chest: c * (1 - n), Base: 1 - c };
    }
    const cloak = smooth(0.023, 0.092, a) * smooth(hip + 0.008, hip - 0.078, y);
    const leg = rider && z > 0.068 && a < 0.04 ? 0 : cloak;
    const u = smooth(knee - 0.041, knee + 0.051, y);
    const v = smooth(ankle - 0.021, ankle + 0.037, y);
    return { Base: 1 - leg, [`Thigh${s}`]: u * leg, [`Knee${s}`]: (1 - u) * v * leg, [`Foot${s}`]: (1 - v) * leg };
  });
  const anim = (clip, t) => (rider ? mount(clip, t) : tower(king, clip, t));
  for (const [name, dur] of Object.entries({
    Idle: 2.4,
    Walk: rider ? 0.57 : 1.35,
    Attack: 1,
    Die: 1.12,
    Arrive: 1.2,
    Hit: 0.46,
  })) {
    r.clip(name, dur, (t) => anim(name, t), name === 'Attack' ? 96 : 64);
  }
}

// Bend the knee out of the support step, roll the boot off the forefoot, catch the next step under the pelvis.
function march(pose, s, t) {
  const leg = { y: 0.549, h: 0.323, heel: 0.088, z: 0, knee: 0.024, ankle: 0, f: true };
  const u = (t + (s > 0 ? 0.5 : 0)) % 1;
  const swing = Math.max(0, (u - 0.604) / 0.396);
  const stride = 0.539 * (0.302 - u + smooth(0, 1, swing));
  const lift = Math.sin(swing * Math.PI) ** 2;
  const [a, b, rise, travel] = solve(leg, stride, 0.071 * lift, pose.Base[4]);
  pose[`Thigh${s}`] = [a, 0, 0, 0, rise, travel];
  pose[`Knee${s}`] = [b, 0, 0];
  pose[`Foot${s}`] = [-a - b + 0.197 * Math.sin(TAU * swing) * lift, 0, 0];
}

function mount(clip, t) {
  const turn = clip === 'Walk' ? TAU * t : 0;
  const urge = clip === 'Attack' ? crest(0.14, 0.58, 0.96, t) : 0;
  const hold = clip === 'Hit' ? crest(0, 0.25, 1, t) : 0;
  const fall = clip === 'Die' ? smooth(0.08, 1, t) : 0;
  const bend = clip === 'Idle' ? 0.018 * Math.sin(t * TAU) : 0.059 * Math.sin(turn - 0.53);
  const lean = 0.18 + urge * 0.35 + bend;
  const pose = {
    Base: [-0.59 * fall, 0, 0.8 * fall, 0, 0.011 * Math.sin(turn - 0.68) - 0.14 * fall, -0.07 * fall],
    Chest: [lean - hold * 0.31, -0.079, 0],
    Crown: [-lean * 0.68, 0.16, 0],
  };
  for (const s of [-1, 1]) {
    pose[`Thigh${s}`] = [-0.943, -s * 0.32, s * 0.445];
    pose[`Knee${s}`] = [1.04, 0, -s * 0.15];
    pose[`Foot${s}`] = [-0.09, 0, -s * 0.16];
    pose[`Arm${s}`] = [s > 0 ? -0.38 - 0.73 * urge : -0.52, s * 0.32, -s * 0.217];
    pose[`Elbow${s}`] = [s > 0 ? -1.04 + urge * 0.56 : -0.92, 0, -s * 0.22];
  }
  return pose;
}

function tower(king, clip, t) {
  const walk = clip === 'Walk' ? Math.sin(TAU * t) : 0;
  const beat = clip === 'Attack' ? t : -1;
  const brace = crest(0.01, 0.36, 0.506, beat);
  const strike = smooth(0.36, 0.535, beat) * (1 - smooth(0.65, 1, beat));
  const recover = clip === 'Hit' ? crest(0, 0.32, 1, t) : 0;
  const land = clip === 'Arrive' ? 1 - smooth(0.23, 0.89, t) : 0;
  const death = clip === 'Die' ? smooth(0.03, 0.94, t) : 0;
  const breath = clip === 'Idle' ? 0.023 * Math.sin(TAU * t) : 0;
  return balance(king, clip, t, { walk, brace, strike, recover, land, death, breath });
}
function balance(king, clip, t, { walk, brace, strike, recover, land, death, breath }) {
  const bend = 0.32 * land - 0.18 * brace + (king ? 0.38 : 0.486) * strike + 0.46 * death;
  const twist = 0.18 * walk + 0.6 * brace - 0.52 * strike;
  const pose = {
    Base: [0, 0, 0, 0, -bend * 0.23 - 0.32 * death - 0.019 * walk * walk, -0.069 * land],
    Chest: [bend * 1.23 - 0.41 * recover + breath, twist, 0.094 * recover],
    Crown: [-bend * 0.86 + 0.076 * land, -twist * 0.74, 0.09 * recover],
  };
  for (const s of [-1, 1]) {
    const leg = s * walk;
    if (king && clip === 'Walk') march(pose, s, t);
    else stance(pose, s, leg, land + death + 0.21 * strike, clip, t);
    const blow = s === 1;
    const lift = king ? 2.36 : 1.36;
    const arc = blow ? -0.13 - lift * brace - (king ? 0.97 : 0.807) * strike : 0.19 * strike - 0.86 * brace;
    pose[`Arm${s}`] = [
      arc + 0.19 * leg - 0.39 * land,
      -s * (0.13 + 0.051 * strike),
      s * (0.19 * brace - 0.24 * strike),
    ];
    pose[`Elbow${s}`] = [-0.18 - 0.43 * land - 0.65 * brace - (blow ? 0.14 * strike : 0.54 * strike), 0, -s * 0.156];
    pose[`Grip${s}`] = [0.18 * strike, 0, 0];
  }
  return pose;
}

function stance(pose, s, leg, kneel, clip, t) {
  const stride = clip === 'Walk' ? Math.max(0, s * Math.cos(t * TAU)) : 0;
  pose[`Thigh${s}`] = [leg * 0.36 - 0.74 * kneel - 0.38 * stride, 0, 0.03 * s];
  pose[`Knee${s}`] = [kneel * 1.45 + stride * 0.62, 0, 0];
  pose[`Foot${s}`] = [-kneel * 0.71 - 0.24 * stride - leg * 0.36, 0, 0];
}
