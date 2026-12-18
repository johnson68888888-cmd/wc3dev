// Solve ankle targets offline. During stance, the foot travels backwards at the actor's nominal game speed.
import { SOLDIER, UDEF } from '../../src/data/units.ts';
import { ZT } from '../../src/data/zombies.ts';
import { ease, pivots, sides } from './anatomy.mjs';

const { sin, cos, PI, acos, atan2, hypot, min, max, sqrt } = Math;
const soldiers = ['ranger', 'sniper', 'guardsman', 'firebearer'];
const index = (id) => Number(id.slice(0, 2));
const type = (i) => ZT[[12, 16].includes(i) ? 1 : [13, 17, 18, 19].includes(i) ? 2 : 0];
export function tempo(id) {
  if (id === 'witch') return { rate: 1.5, walk: ZT[0].stride / 1.5, span: ZT[0].stride / 1.12 };
  if (id === 'mortar') return { rate: 3.2, walk: SOLDIER.stride / 3, span: SOLDIER.stride / 1.08 };
  if (id === 'priest') {
    const d = UDEF.priest;
    return { rate: d.rate, walk: SOLDIER.stride / d.spd, span: SOLDIER.stride / d.sc };
  }
  if (id === 'spitter') return { rate: 2, walk: ZT[0].stride / 1.6, span: ZT[0].stride / 1.14 };
  const i = id === 'breaker' ? 13 : index(id);
  if (i < 4) {
    const d = UDEF[soldiers[i]];
    return { rate: d.rate, walk: SOLDIER.stride / d.spd, span: SOLDIER.stride / d.sc };
  }
  const d = type(i);
  return { rate: d.atk, walk: d.stride / d.spd, span: d.stride / ((d.sc[0] + d.sc[1]) / 2) };
}
// Contact fraction, toe clearance, stance width, left foot lead and reach at contact.
const steps = {
  mortar: [0.56, 0.135, 0.097, 0.12, 0.085],
  witch: [0.57, 0.09, 0.06, 0.095, 0.041],
  priest: [0.52, 0.122, 0.051, 0.074, 0.066],
  breaker: [0.61, 0.09, 0.142, 0.09, 0.16],
  spitter: [0.54, 0.103, 0.067, 0.08, 0.062],
  '00C': [0.475, 0.155, 0.047, 0.13, 0.046],
  '01A': [0.49, 0.14, 0.062, 0.19, 0.033],
  '02C': [0.51, 0.11, 0.105, 0.16, 0.155],
  '03C': [0.48, 0.174, 0.068, 0.14, 0.179],
  '10A': [0.58, 0.103, 0.052, 0.08, 0.143],
  '11A': [0.56, 0.081, 0.038, -0.094, 0.12],
  '12C': [0.365, 0.32, 0.063, 0.125, 0.263],
  '13A': [0.57, 0.096, 0.109, 0.09, 0.18],
  '14B': [0.55, 0.147, 0.074, -0.11, 0.226],
  '15B': [0.55, 0.114, 0.126, 0.135, 0.21],
  '16C': [0.375, 0.265, 0.064, -0.165, 0.242],
  '17B': [0.54, 0.096, 0.082, 0.13, 0.14],
  '18C': [0.515, 0.18, 0.095, -0.082, 0.176],
  '19C': [0.565, 0.061, 0.043, 0.085, 0.055],
};
function travel(id, phase, side) {
  const [stance, lift, wide] = steps[id];
  const { span } = tempo(id);
  const t = (phase + 0.5 + stance / 2 + side * 0.5) % 1;
  const u = max(0, (t - stance) / (1 - stance));
  const stride = span * (stance * 0.5 - t + ease(0, 1, u));
  const limp = id === '10A' && !side ? 0.29 : 1;
  const height = sin(u * PI) ** 2 * lift * limp * (1 + 0.29 * cos(PI * u));
  const pitch = sin(u * 2 * PI) * sin(u * PI) * (lift * 1.9);
  return { z: stride, h: height, pitch, w: wide * 0.58 + height * 0.13 };
}
function brace(id, u, j, attack) {
  const [, , w, lead, reach] = steps[id];
  const stride = attack ? ease(0.27, 0.54, u) * ease(0.98, 0.69, u) : 0;
  const lift = attack ? sin(PI * stride) ** 2 : 0;
  const h = j || reach < 0.1 ? 0 : lift * 0.061;
  const z = j ? -lead : lead + (reach >= 0.1 ? stride * reach : 0);
  return { z, h, w, pitch: 0 };
}
const angle = (a, b, c) => acos(max(-1, min(1, (a * a + b * b - c * c) / (2 * a * b))));
function solve(frame, leg, p, j) {
  const side = sides[j];
  const sign = j ? -1 : 1;
  const [x, y, z] = frame.Pelvis[4];
  const h = p[j + 4][1];
  const k = p[j + 8][1];
  const d = p[j + 8][2];
  const a = hypot(h - k, d);
  const b = hypot(k - 0.11, d);
  const forward = leg.z - z;
  const down = h - 0.11 + y - leg.h;
  const vertical = hypot(down, leg.w * sign - x);
  const len = hypot(vertical, forward);
  const axis = atan2(forward, vertical);
  const upper = atan2(d, h - k) - axis - angle(len, a, b);
  const total = atan2(-d, k - 0.11) - axis + angle(len, b, a);
  const spread = atan2(leg.w * sign - x, down);
  frame[`Thigh${side}`] = [upper, 0, spread, 'ZXY'];
  frame[`Shin${side}`] = [total - upper];
  frame[`Foot${side}`] = [leg.pitch - total, 0, -spread, 'XYZ'];
  frame[`Toe${side}`] = [-0.7 * leg.pitch];
}
export function footwork(id, mode, u, frame) {
  const p = pivots(id);
  const walk = mode === 0;
  const attack = mode === 1;
  const feet = [0, 1].map((j) => (walk ? travel(id, u, j) : brace(id, u, j, attack)));
  const hip = frame.Pelvis[4];
  const h = p[4][1] - 0.11;
  const reach = steps[id][4];
  const load = attack ? ease(0.12, 0.36, u) * ease(0.55, 0.36, u) : 0;
  const drive = attack ? ease(0.36, 0.55, u) * ease(0.87, 0.61, u) : 0;
  hip[2] = reach * (0.65 * drive - 0.34 * load);
  hip[0] += walk ? -0.024 * sin(2 * PI * u) : 0.031 * drive - 0.023 * load;
  hip[1] = walk ? -0.021 : min(-0.012, hip[1] - 0.018 * load - 0.021 * drive);
  for (const f of feet) {
    const limit = sqrt(max(0.07, (h - 0.008) ** 2 - (f.z - hip[2]) ** 2 - f.w ** 2));
    hip[1] = min(hip[1], limit + f.h - h);
  }
  if (walk) frame.Root[4][1] = min(feet[0].h, feet[1].h) * 0.7;
  for (const [j, leg] of feet.entries()) solve(frame, leg, p, j);
  return frame;
}
