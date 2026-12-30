// Set the shoulder before bending the distal wing. Keep the beak and the steering flukes on separate tracks.
import { keyed } from './limbs.mjs';
import { chain, crest, smooth, TAU } from './skeleton.mjs';

const skeletons = {
  kun: [0.154, 0.122, 0.074, -0.08, 0.19, -0.267],
  swallow: [0.314, 0.104, 0.11, -0.015, 0.146, -0.125],
  crane: [0.143, 0.069, 0, -0.11, 0.117, -0.189],
};
export function flyer(r) {
  const [height, edge, finZ, rootZ, neck, fluke] = skeletons[r.key];
  for (const i of [-1, 1]) {
    r.joint(`Root${i}`, 'Base', [edge * i, height, finZ]);
    r.joint(`Joint${i}`, `Root${i}`, [0.259 * i, height, finZ + 0.016]);
    r.joint(`Tips${i}`, `Joint${i}`, [0.381 * i, height + 0.043, finZ - 0.016]);
  }

  r.joint('Neck', 'Base', [0, height, neck]);
  r.joint('Beak', 'Neck', [0, height, 0.211]);
  r.joint('Rudder', 'Base', [0, height, rootZ]);
  r.joint('Fluke', 'Rudder', [0, height, fluke]);

  r.bind((x, _y, z) => weight(r.key, edge, rootZ, neck, x, z));
  for (const [name, dur] of Object.entries({
    Idle: 2.06,
    Walk: 1.2,
    Attack: 1.35,
    Die: 1.14,
    Arrive: 1.52,
    Hit: 0.42,
  })) {
    r.clip(name, dur, (t) => wingbeat(r.key, name, t), 84);
  }
}

function weight(key, edge, rootZ, neck, x, z) {
  const whale = key === 'kun';
  const metal = key === 'swallow';
  const side = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const rudder = steering(key, a, z);
  if (z < rootZ && (a < 0.044 || rudder)) {
    const f = smooth(rootZ + 0.023, rootZ - 0.073, z);
    const g = smooth(rootZ - 0.048, whale ? -0.282 : rootZ - 0.16, z);
    return { Base: 1 - f, Rudder: f * (1 - g), Fluke: g * f };
  }
  if (a > edge * 0.59 && (!whale || z < 0.186)) {
    const f = smooth(edge * 0.62, edge + 0.021, a);
    const names = ['Root', 'Joint', 'Tips'].map((n) => n + side);
    const parts = chain(names, [0.258, 0.385], a, metal ? 0.022 : 0.062);
    return { Base: 1 - f, ...Object.fromEntries(Object.entries(parts).map(([n, w]) => [n, w * f])) };
  }
  return chain(['Base', 'Neck', 'Beak'], [neck, 0.214], z, 0.032);
}
function steering(key, a, z) {
  if (key === 'kun') return z < -0.18;
  // The long streamers of the swallow spread wider than its body. No flight feather reaches back that far.
  if (key === 'swallow') return z < -0.03;
  return a < 0.079 || (a < 0.12 && z < -0.15);
}
// time | share of the wingbeat, wings raised, swept back | nose down, neck down, tail down | forward, roll
const CRUISE = [1, 0, 0, 0, 0, 0, 0, 0];
const actions = {
  // Rear up on high wings, close them into the stoop, throw them open again to brake.
  Attack: [
    [0, ...CRUISE],
    [0.24, 0.25, 0.62, 0.05, -0.26, -0.2, 0.3, -0.03, 0],
    [0.42, 0.05, 0.16, 0.95, 0.14, 0.02, -0.1, 0.02, 0.06],
    [0.54, 0, -0.04, 1.25, 0.24, 0.24, -0.2, 0.06, 0.05],
    [0.7, 0.2, 0.52, 0.12, -0.24, 0.02, 0.42, 0.04, -0.03],
    [1, ...CRUISE],
  ],
  // Thrown back and over one wing.
  Hit: [
    [0, ...CRUISE],
    [0.22, 0.15, 0.5, 0.4, -0.28, -0.24, 0.34, -0.05, 0.36],
    [0.55, 0.7, -0.12, 0.1, 0.1, 0.12, 0, -0.01, -0.14],
    [1, ...CRUISE],
  ],
  // Come in with the breast to the wind and the wings spread, and level out in two beats.
  Arrive: [
    [0, 0.35, 0.5, 0.35, -0.46, 0.3, 0.5, 0, 0],
    [0.26, 0.9, 0.34, 0, -0.38, 0.24, 0.46, 0, 0.03],
    [0.64, 1.1, 0.04, 0, -0.1, 0.03, 0.12, 0, -0.02],
    [1, ...CRUISE],
  ],
};

// mass, lag of the downstroke, bank, how far the wings fold in a stoop and in a fall, how high they are thrown
const flyers = {
  kun: [0.39, 0.096, 0.045, 0.45, 0.418, 0.55],
  swallow: [1, 0.183, 0.096, 1, 1.17, 1],
  crane: [1, 0.267, 0.096, 0.85, 1.17, 1],
};
const efforts = { Walk: 1.12, Idle: 0.76 };

function wingbeat(key, name, t) {
  const [mass, lag, tilt, stoop, limp, height] = flyers[key];
  const phase = t * TAU * (name === 'Arrive' ? 2 : 1);
  const u = phase + lag * Math.cos(phase + 0.37);
  const fall = name === 'Die' ? smooth(0, 1, t) : 0;
  const act = actions[name] ? keyed(actions[name], t) : CRUISE;
  const exert = (efforts[name] ?? 0.94) * act[0] * (1 - 0.864 * fall);
  const pose = spine(key === 'kun', { u, act, fall, bank: tilt * Math.sin(u) });
  flexWings(pose, key, u, { mass, exert, fold: stoop * act[2] + limp * fall, raise: act[1] * height });
  return pose;
}

function flexWings(pose, key, u, { mass, exert, fold, raise }) {
  const pitch = key === 'kun' ? 0.076 : 0.135;
  const recovery = (1 + Math.cos(u - 0.91)) * 0.5;
  for (const i of [-1, 1]) {
    const beat = (amp, lag) => i * mass * amp * Math.sin(u - lag) * exert * (1 - 0.5 * Math.min(1, fold));
    const flex = (key === 'swallow' ? 0.32 : 0.21) * recovery * mass;
    pose[`Root${i}`] = [
      pitch * Math.cos(u) - 0.042 - raise * 0.25,
      i * (0.49 * fold + 0.076 * recovery),
      beat(0.632, 0) + i * (0.187 + raise),
    ];
    pose[`Joint${i}`] = [
      0.132 * Math.cos(u - 0.43),
      i * (fold * 0.53 + flex),
      beat(0.412, 0.854) - i * (0.081 - raise * 0.35),
    ];
    pose[`Tips${i}`] = [
      0.12 * Math.cos(u - 1.139),
      i * (fold * 0.27 - flex * 0.81),
      beat(0.364, 1.683) - i * (0.183 - raise * 0.4),
    ];
  }
}
function spine(whale, { u, act, fall, bank }) {
  const [, , , nose, neck, tail, forward, roll] = act;
  const size = whale ? 0.55 : 1;
  const sweep = whale ? 1.5 : 1;
  return {
    Base: [
      0.046 * Math.sin(u - 0.26) + nose * size,
      0,
      bank + roll * size + fall * (whale ? 0.14 : 0.394),
      0,
      (whale ? 0.027 : 0.041) * Math.cos(u + 0.74),
      forward,
    ],
    Neck: [neck * size - 0.036 * Math.sin(u), 0.092 * Math.sin(u - 0.24), 0],
    Beak: [neck * 0.5 * size - 0.065 * Math.sin(u - 0.57), -0.077 * Math.sin(u), 0],
    Rudder: [(whale ? 0.386 : 0.14) * Math.sin(u - 0.71) - tail * 0.6 * sweep, 0.102 * Math.cos(u), 0],
    Fluke: [(whale ? 0.375 : 0.12) * Math.sin(u - 1.62) - tail * 0.7 * sweep, 0.048 * Math.cos(u - 0.83), 0],
  };
}
export function dragon(r) {
  r.joint('Neck', 'Base', [0, 0.161, -0.202]);
  r.joint('Skull', 'Neck', [0, 0.32, -0.07]);
  r.joint('Jaw', 'Skull', [0, 0.371, 0.149]);
  for (const i of [-1, 1]) r.joint(`Whisker${i}`, 'Skull', [i * 0.103, 0.357, 0.242]);
  r.bind((x, y, z) => {
    const jaw = smooth(0.123, 0.237, z) * smooth(434, 322, y * 1000);
    if (z > 0.197 && Math.abs(x) > 0.142 && y > 0.266) {
      const f = smooth(0.142, 0.21, Math.abs(x));
      return { Skull: 1 - f, [`Whisker${Math.sign(x)}`]: f };
    }
    const top = smooth(0.19, 0.375, y + 0.45 * (z + 0.15));
    return { Base: 1 - top, Neck: top * (1 - top), Skull: top * top * (1 - jaw), Jaw: jaw * top * top };
  });
  r.clip(
    'Attack',
    2.9,
    (u) => {
      const open = crest(0.02, 0.24, 0.98, u) + crest(0.24, 0.98, 1, u);
      const breathe = smooth(0.06, 0.24, u) * (1 - smooth(0.86, 1, u));
      const recoil = crest(0.19, 0.27, 0.38, u);
      const pose = {
        Neck: [0.13 * open, 0, 0],
        Skull: [-0.14 * recoil - 0.029 * Math.sin(u * 31), 0.047 * Math.sin(u * 9), 0],
        Jaw: [-0.67 * (1 - breathe) + 0.034 * Math.cos(u * 52), 0, 0],
      };
      for (const i of [-1, 1])
        pose[`Whisker${i}`] = [0.07 * Math.sin(19 * u + i), i * 0.17 * open, 0.114 * i * Math.cos(12 * u)];
      return pose;
    },
    64,
  );
}
