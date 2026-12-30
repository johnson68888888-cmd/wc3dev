// Set the shoulder before bending the distal wing. Keep the beak and the steering flukes on separate tracks.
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
  if (key === 'swallow') return a < 0.108 && z < -0.061;
  return a < 0.079;
}
function wingbeat(key, name, t) {
  const whale = key === 'kun';
  const metal = key === 'swallow';
  const phase = t * TAU;
  const u = phase + (whale ? 0.096 : metal ? 0.183 : 0.267) * Math.cos(phase + 0.37);
  const home = name === 'Arrive' ? 1 - smooth(0.05, 0.9, t) : 0;
  const attack = name === 'Attack' ? crest(0.027, 0.54, 0.972, t) : 0;
  const hit = name === 'Hit' ? crest(0, 0.25, 0.94, t) : 0;
  const fall = name === 'Die' ? smooth(0, 1, t) : 0;
  const bank = (whale ? 0.045 : 0.096) * Math.sin(u);
  const effort = name === 'Walk' ? 1.12 : name === 'Idle' ? 0.76 : 0.94;
  const exert = effort * (1 - 0.864 * fall);
  const mass = whale ? 0.39 : 1;
  const fold = (metal ? 0.92 : 0.4) * (home + attack * 0.69) + (whale ? 0.418 : 1.17) * fall;

  const pose = spine(whale, { u, home, attack, hit, fall, bank });
  flexWings(pose, whale, metal, u, mass, exert, fold);
  return pose;
}
function flexWings(pose, whale, metal, u, mass, exert, fold) {
  const pitch = whale ? 0.076 : 0.135;
  const recovery = (1 + Math.cos(u - 0.91)) * 0.5;
  for (const i of [-1, 1]) {
    const beat = (amp, lag) => i * mass * amp * Math.sin(u - lag) * exert * (1 - 0.66 * fold);
    const flex = (metal ? 0.32 : 0.21) * recovery * mass;
    pose[`Root${i}`] = [pitch * Math.cos(u) - 0.042, i * (0.49 * fold + 0.076 * recovery), beat(0.632, 0) + i * 0.187];
    pose[`Joint${i}`] = [0.132 * Math.cos(u - 0.43), i * (fold * 0.53 + flex), beat(0.412, 0.854) - i * 0.081];
    pose[`Tips${i}`] = [0.12 * Math.cos(u - 1.139), i * (fold * 0.27 - flex * 0.81), beat(0.364, 1.683) - i * 0.183];
  }
}
function spine(whale, { u, home, attack, hit, fall, bank }) {
  return {
    Base: [
      0.046 * Math.sin(u - 0.26) + home * 0.22 + hit * 0.33,
      0,
      bank + hit * 0.32 + fall * (whale ? 0.14 : 0.394),
      0,
      (whale ? 0.027 : 0.041) * Math.cos(u + 0.74),
      0,
    ],
    Neck: [attack * (whale ? -0.13 : 0.3) - home * 0.17 - 0.036 * Math.sin(u), 0.092 * Math.sin(u - 0.24), 0],
    Beak: [-0.065 * Math.sin(u - 0.57) + attack * 0.054, -0.077 * Math.sin(u), 0],
    Rudder: [(whale ? 0.386 : 0.14) * Math.sin(u - 0.71), 0.102 * Math.cos(u), 0],
    Fluke: [(whale ? 0.375 : 0.12) * Math.sin(u - 1.62), 0.048 * Math.cos(u - 0.83), 0],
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
