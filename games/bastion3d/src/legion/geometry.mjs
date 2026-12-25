// Horde combat • geometry
import * as T from 'three/webgpu';
import { sat } from './stage.mjs';

const vector = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

const mixV = (a, b, t) => a.clone().lerp(b, t);

const ink = (rgb, s) => [rgb[0] * s, rgb[1] * s, rgb[2] * s];

const ease = (a) => sat(a) ** 2 * (3 - 2 * sat(a));

const bell = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c));

const tones = {
  F02: [1, 0.334, 0.038],
  F04: [1, 0.035, 0.083],
  F06: [0.51, 0.184, 1],
  F08: [0.53, 1, 0.047],
  U01: [1, 0.42, 0.12],
  U02: [0.486, 0.89, 0.046],
  U03: [0.53, 0.808, 1],
  U04: [1, 0.516, 0.21],
  U05: [1, 0.023, 0.136],
  U06: [0.047, 0.97, 0.736],
  S02: [1, 0.113, 0.029],
  S04: [1, 0.06, 0.023],
  S06: [1, 0.274, 0.053],
  E02: [1, 0.33, 0.044],
  E04: [1, 0.072, 0.039],
  E06: [0.635, 0.283, 1],
  C01: [1, 0.3, 0.04],
  C02: [1, 0.5, 0.1],
};

const lightHex = {
  F02: 0xff8b14,
  F04: 0xf51e39,
  F06: 0x9b54ff,
  F08: 0xb9f427,
  U01: 0xe78d44,
  U02: 0xb8df37,
  U03: 0x95ccff,
  U04: 0xf9a853,
  U05: 0xff1751,
  U06: 0x22f0b7,
  S02: 0xfc492b,
  S04: 0xdf1839,
  S06: 0xfe7c28,
  E02: 0xef8d2b,
  E04: 0xfe2b41,
  E06: 0xb754fe,
  C01: 0xff7a22,
  C02: 0xf2a03a,
};

function localSample(a, root) {
  const co = Math.cos(a.turn);
  const si = Math.sin(a.turn);
  return (x, y, z) => vector(si * x - co * z, y, co * x + si * z).add(root.position);
}

export { bell, ease, ink, lightHex, localSample, mixV, tones, vector };
