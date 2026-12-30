// Solve a soft two-link limb in rest space. The scapula can travel without stretching a locked knee.
import { shapes } from './forms.mjs';
import { crest, smooth, TAU } from './skeleton.mjs';

// Fraction on the ground, paw lift, phases for left/right hind then left/right fore, height at each sole.
export const gaits = {
  charger: [0.313, 0.103, [0, 0.123, 0.463, 0.593], [0, 0.002, 0.004, 0.004]],
  rhino: [0.454, 0.074, [0, 0.501, 0.413, 0.903], [0, 0, 0, 0]],
  elephant: [0.657, 0.043, [0, 0.5, 0.754, 0.254], [0, 0, 0, 0]],
  panther: [0.292, 0.113, [0, 0.097, 0.454, 0.537], [0.003, 0.007, 0.005, 0]],
  tiger: [0.326, 0.104, [0, 0.106, 0.468, 0.564], [0.001, 0.001, 0.002, 0.001]],
  fox: [0.371, 0.082, [0, 0.506, 0.427, 0.921], [0, 0.003, 0.003, 0.001]],
};
export function solve(leg, advance, lift, sink) {
  const { y, h, heel, z, knee, ankle, f } = leg;
  const a = Math.hypot(h - y, knee - z);
  const b = Math.hypot(heel - h, ankle - knee);
  const forward = ankle + advance - z;
  const down = y - heel - lift + sink;
  const distance = Math.max(0.0001, Math.hypot(down, forward));
  const angle = Math.atan2(forward, down);
  const ease = Math.min(a, b) * 0.174;
  const start = a + b - ease;
  const soft = start + ease * (1 - Math.exp(-Math.max(0, distance - start) / ease));
  const reach = Math.max(Math.abs(a - b) + 0.001, Math.min(distance, soft, a + b - 0.00002));
  const flex = (x, y) => Math.acos((x * x + reach * reach - y * y) / (2 * x * reach)) * (f ? 1 : -1);
  const upper = Math.atan2(knee - z, y - h) - angle - flex(a, b);
  const lower = Math.atan2(ankle - knee, h - heel) - angle + flex(b, a) - upper;
  const travel = 1 - reach / distance;
  return [upper, lower, -down * travel, forward * travel];
}

function reach(key, clip, t, leg) {
  if (clip !== 'Attack') return [0, 0, 0];
  const { f, s } = leg;
  const jump = key === 'panther' || key === 'tiger';
  const paw = t + 0.029 * s;
  const strike = crest(0.27, 0.551, 0.803, paw);
  const brace = crest(0.006, 0.263, 0.487, t);
  if (jump) {
    const fold = crest(0.579, 0.724, 0.924, paw);
    const z = (f ? 0.184 : -0.151) * strike - fold * (f ? 0.041 : -0.078);
    return [z, (f ? 0.047 : 0.032) * strike + fold * 0.039, 0.27 * fold - strike * 0.07];
  }
  const drive = key === 'rhino' ? 0.096 : key === 'fox' ? 0.042 : 0.012;
  return [drive * (f ? strike - 0.38 * brace : -0.12 * strike), drive * 0.26 * strike, 0];
}

export function step(pose, leg, key, clip, t, sink) {
  const { name, f, s } = leg;
  const i = 2 * f + Number(s > 0);
  const [plant, height, phase, toes] = gaits[key];
  const u = (t + phase[i]) % 1;
  const v = Math.max(0, (u - plant) / (1 - plant));
  const run = clip === 'Walk' ? 1 : 0;
  const stride = shapes[key][6];
  const lift = run * Math.sin(Math.PI * v) ** 2;
  const [push, bend, flex] = reach(key, clip, t, leg);
  const paw = run * stride * (plant * 0.5 - u + smooth(0, 1, v)) + push;
  const rise = lift * height * (1 + (f ? 0.136 : -0.102) * Math.sin(TAU * v)) + bend - toes[i];
  const [a, b, dy, dz] = solve(leg, paw, rise, sink);
  const twist = lift * (f ? 0.144 : 0.094);
  pose[name] = [a, 0, s * twist * 0.38, 0, dy, dz];
  pose[`${name}Knee`] = [b, 0, 0];
  pose[`${name}Paw`] = [-a - b + lift * 0.42 * Math.sin(TAU * v + 0.26) + flex, 0, -s * twist * 0.38];
}
