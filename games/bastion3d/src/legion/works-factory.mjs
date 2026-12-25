// Legion factories use the original centred Tripo frames. The parent applies the footprint scale and exit yaw.
import { dice } from '../fx/dice.ts';
import { at, emit, glow, halo, light, lodLevel, loop, pools, pt, puff, thread } from './works-air.mjs';

const coal = [1.62, 0.33, 0.029];
const blood = [1.17, 0.014, 0.028];
const rust = [0.53, 0.105, 0.067];
const venom = [0.52, 0.98, 0.05];
const cyan = [0.058, 0.93, 1.49];
const gold = [1.51, 0.8, 0.17];
const violet = [0.81, 0.13, 1.42];
const smoke = [0.27, 0.205, 0.157];

// Source coordinates are local. Card sizes are in world metres.
function vapour(x, y, z, t, c, a, spread = 0.11) {
  for (let i = 0; i < (lodLevel ? 4 : 8); i++) {
    const u = loop(t * 0.53 + dice(i, 7));
    puff(
      x + 0.13 * u + spread * (dice(i, 8) - 0.5),
      y + u * 0.33,
      z + spread * (dice(i, 6) - 0.5) + 0.044 * Math.sin(t + i),
      c,
      (0.22 + 0.62 * u) * a,
      i,
      u,
    );
  }
}
function sparks(x, y, z, t, a) {
  const age = loop(t * 0.72);
  const beat = Math.exp(-age * 9) * a;
  halo(x, y, z, coal, 1.63, beat);
  if (age > 0.56) return;
  for (let i = 0; i < (lodLevel ? 7 : 16); i++) {
    const u = age * 1.76;
    const dz = (dice(i, 3) - 0.5) * 0.54 * u;
    const rise = u * (0.18 + dice(i, 5) * 0.31) - u * u * 0.42;
    glow(x + u * 0.23, y + rise, z + dz, gold, 0.038 + 0.038 * dice(i, 19), a * (1 - u) * 1.8, 1.69);
  }
}
function draw(x, y, z, t, c, a, r) {
  for (let i = 0; i < (lodLevel ? 3 : 6); i++) {
    const u = loop(t * 0.51 + dice(i, 13));
    const angle = i * 2.4 + u * 2.11;
    const dx = r * (1 - u) * Math.cos(angle);
    const dz = r * (1 - u) * Math.sin(angle);
    const k = a * Math.sin(Math.PI * u);
    const h = y + (1 - u) * r * 0.84;
    thread(x + dx, h, z + dz, -dx - dz, -0.15, dx - dz, 0.21, c, k * 0.64, i);
    glow(x + dx, h, z + dz, c, 0.086, k);
  }
  halo(x, y, z, c, 1.7, a * 0.54);
}
function heat(x, y, z, t, a) {
  at(x, y, z);
  pools.hearth.stand(pt.x, pt.y, pt.z, 0.42, 0.41 * a, 0.26, 1.39, a);
  halo(x, y, z, coal, 0.82, a * 0.45);
  for (let i = 0; i < 5; i++) {
    const u = loop(t * 1.2 + dice(i, 24));
    glow(x + 0.028 * u, y + u * 0.17, z + 0.027 * Math.sin(t * 2.3 + i), gold, 0.048, a * (1 - u), 1.53);
  }
}
function pulse(t) {
  return 0.29 + 0.71 * (0.5 + 0.5 * Math.sin(t * 4.7)) ** 4;
}
const lines = {
  S01(t, a) {
    // Blood mist escaping along the stitched front flap.
    vapour(0.34, -0.35, -0.14, t, rust, a);
    halo(0.365, -0.27, -0.11, blood, 0.93, pulse(t) * a * 0.57);
  },
  S03(t, a) {
    // Paired breaths from the muzzle at the mouth of the bone shed.
    const k = a * pulse(t * 0.65);
    for (const s of [-1, 1]) puff(0.49 + 0.07 * k, -0.14, s * 0.054, smoke, 0.47 * k, s, 0.4);
  },
  S05(t, a) {
    for (const s of [-1, 1]) {
      const k = a * pulse(t + s * 0.34);
      halo(0.08, 0.054, s * 0.173, blood, 1.53, k * 0.74);
      light(0.095, 0.041, s * 0.17, blood, k * 0.69, 1.29);
    }
  },
  B01(t, a) {
    for (const s of [-1, 1]) vapour(-0.27, 0.335, s * 0.097, t + s, smoke, a, 0.05);
    sparks(0.311, -0.159, 0, t, a);
  },
  B02(t, a) {
    for (const s of [-1, 1]) {
      const z = s * 0.157 - 0.034;
      vapour(0.28, -0.17, z, t + s, venom, a, 0.15);
      halo(0.28, -0.17, z, venom, 1.03, a * 0.32);
    }
  },
  B03(t, a) {
    const u = loop(t * 0.54);
    halo(0.087, 0.064, 0, coal, 1.5, a * (1 - u) ** 3);
    for (const s of [-1, 1])
      thread(
        0.13 + u * 0.15,
        0.04 + u * 0.14,
        s * u * 0.24,
        0,
        0.73,
        0,
        0.31,
        gold,
        a * Math.sin(Math.PI * u) * 0.61,
        s,
      );
  },
  B04(t, a) {
    vapour(0.044, -0.125, 0, t, rust, a, 0.31);
    draw(0.079, -0.09, 0, t, blood, a, 0.24);
  },
  B05(t, a) {
    const u = loop(t * 0.82);
    thread(0.371, -0.33, -0.04, 0.09, 0.9, 0, 0.17, blood, a * Math.sin(u * Math.PI), 2);
    halo(0.36, -0.38, -0.04, blood, 1.28, a * 0.49);
    vapour(0.37, -0.41, -0.04, t, rust, a);
  },
  B06(t, a) {
    draw(0.03, 0.09, 0.016, t, cyan, a, 0.36);
  },
  E01(t, a) {
    sparks(0.289, -0.16, -0.11, t, a);
    vapour(-0.099, 0.24, -0.132, t, smoke, a);
  },
  E03(t, a) {
    for (const s of [-1, 1]) {
      const k = pulse(t * 0.49 + s * 0.56) * a;
      for (const offset of [-0.033, 0.033]) glow(0.315, -0.14, s * 0.194 + offset, blood, 0.103, k * 1.52);
      halo(0.313, -0.14, s * 0.194, blood, 1.02, k * 0.49);
    }
  },
  E05(t, a) {
    for (let i = -2; i <= 2; i++) {
      const u = loop(t * 0.8 - i * 0.16);
      thread(0.056, 0.104 + u * 0.26, i * 0.064, 0, 1.17, 0, 0.23, violet, a * Math.sin(Math.PI * u) * 0.68, i);
    }
    halo(0.063, 0.319, 0, violet, 1.52, a * 0.89);
  },
  F01(t, a) {
    for (const s of [-1, 1]) heat(0.357, -0.23, s * 0.115, t + s, a);
    const u = loop(t * 0.46);
    halo(-0.15, 0.259, 0, gold, 2.15, a * (1 - u) ** 2);
  },
  F03(t, a) {
    const k = a * pulse(t);
    halo(0.14, 0.094, 0, blood, 2.58, k * 0.92);
    light(0.193, 0.1, 0, blood, 1.72 * k, 2.46);
    for (const s of [-1, 1]) thread(0.159, 0.083, s * 0.104, -0.14, 1.2, s * 0.93, 0.22, blood, k * 0.63, s);
  },
  F05(t, a) {
    draw(0.204, 0.014, 0, t, violet, a, 0.33);
    // The two side skulls are staggered, with the right one set further back.
    halo(0.11, 0.16, -0.29, violet, 0.98, pulse(t - 0.27) * a);
    halo(-0.07, 0.17, 0.377, violet, 0.98, pulse(t + 0.27) * a);
  },
  F07(t, a) {
    vapour(0.26, -0.292, 0, t, venom, a, 0.29);
    light(0.23, -0.17, 0, venom, a * (0.49 + pulse(t)), 2.3);
    for (const s of [-1, 1]) sparks(0.207, -0.194, s * 0.22, t + s * 0.18, a * 0.68);
  },
};
/** A workshop without an order: its fires are banked, its vats still breathe. */
export function idle(root, id, seconds) {
  const run = lines[id];
  if (run) emit(root, null, run, seconds * 0.6, 0.56);
}
export function factory(root, id, elapsed, progress) {
  const run = lines[id];
  if (run) emit(root, null, run, elapsed, 0.64 + 0.36 * progress);
}
