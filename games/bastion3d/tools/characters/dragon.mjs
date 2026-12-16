// The tail curls right behind the hind feet. Use the nearest segment, not depth alone.
import { ease, sides } from './anatomy.mjs';

const tail = [
  [0.45, -0.45, -1.6],
  [0.64, -0.83, -2.53],
  [1, -1.24, -3.36],
  [1.82, -1.48, -4.19],
  [2.85, -1.54, -4.74],
  [3.96, -1.61, -4.65],
  [4.99, -1.73, -4.04],
  [5.92, -1.91, -3.43],
];
export function orient(points) {
  const bounds = [0, 1, 2].map((i) => {
    const vals = points.map(([p]) => p[i]);
    return [Math.min(...vals), Math.max(...vals)];
  });
  const scale = 7 / (bounds[2][1] - bounds[2][0]);
  const origin = bounds.map(([lo, hi], i) => lo + [0.456, 0.48, 0.72][i] * (hi - lo));
  return points.map(([p, n]) => [p.map((v, i) => (v - origin[i]) * scale), n, 0, 0, 0]);
}
export function dragon(add) {
  add('Root', null, [0, 0, 0]);
  add('Spine', 'Root', [0, -0.3, -0.9]);
  add('Chest', 'Spine', [0, 0, 0]);
  add('Neck', 'Chest', [0, 0.12, 0.57]);
  add('Throat', 'Neck', [0, 0.4, 0.99]);
  add('Head', 'Throat', [0, 0.83, 1.24]);
  add('Jaw', 'Head', [0, 0.91, 1.4]);
  add('Mouth', 'Jaw', [0, 0.8, 1.9]);
  for (const [i, pt] of tail.entries()) add(`Tail${i}`, i ? `Tail${i - 1}` : 'Spine', pt);
  for (const [i, s] of sides.entries()) {
    const k = i ? -1 : 1;
    add(`Wing${s}`, 'Chest', [0.78 * k, 0.15, 0.18]);
    add(`Elbow${s}`, `Wing${s}`, [1.58 * k, 1, 0.33]);
    add(`Wrist${s}`, `Elbow${s}`, [2.57 * k, 2.29, 0.77]);
    for (let j = 0; j < 4; j++) add(`Ray${s}${j}`, `Wrist${s}`, [2.83 * k, 2.32, j * 0.32]);
    legs(add, s, k);
  }
}
function legs(add, s, k) {
  for (const [j, leg] of ['Front', 'Hind'].entries()) {
    const key = leg + s;
    const z = j ? -2.1 : 0.04;
    add(key, j ? 'Spine' : 'Chest', [0.63 * k, -0.52, z]);
    add(`Knee${key}`, key, [0.93 * k, -1.44, z + 0.08]);
    add(`Claw${key}`, `Knee${key}`, [1.05 * k, -2.47, z + 0.27]);
  }
}
function trail(x, y, z, give) {
  let best = Number.POSITIVE_INFINITY;
  let t = 0;
  for (let i = 1; i < tail.length; i++) {
    const a = tail[i - 1];
    const d = tail[i].map((v, j) => v - a[j]);
    const diff = [x - a[0], y - a[1], z - a[2]];
    const k = Math.min(1, Math.max(0, diff.reduce((n, v, j) => n + v * d[j], 0) / Math.hypot(...d) ** 2));
    const dist = Math.hypot(...diff.map((v, j) => v - d[j] * k));
    if (dist < best) {
      best = dist;
      t = i - 1 + k;
    }
  }
  const w = ease(1.72, 0.71, best) * ease(-1.75, -3.15, z);
  give(`Tail${Math.floor(t)}`, w * (1 - (t % 1)));
  give(`Tail${Math.ceil(t)}`, w * (t % 1));
  return w;
}
function wing(give, s, a, y, z) {
  const w = ease(0.64, 1.54, a) * ease(-1.24, -0.04, y) * ease(-1.39, -0.03, z);
  const elbow = ease(1.14, 2.02, a);
  const wrist = ease(2.03, 2.95, a);
  const fan = ease(2.66, 3.94, a);
  give(`Wing${s}`, w * (1 - elbow));
  give(`Elbow${s}`, w * elbow * (1 - wrist));
  give(`Wrist${s}`, w * wrist * (1 - fan));
  const ray = Math.max(0, Math.min(3, (z + 0.19) * 1.87));
  for (const i of new Set([Math.floor(ray), Math.ceil(ray)])) give(`Ray${s}${i}`, w * fan * (1 - Math.abs(i - ray)));
  return w;
}
export function scaleWeights([x, y, z], _a, _b, _w, give) {
  const s = x > 0 ? 'L' : 'R';
  const a = Math.abs(x);
  const body = 1 - trail(x, y, z, give) - wing(give, s, a, y, z);
  const leg = (z < -1.2 ? 'Hind' : 'Front') + s;
  const foot = body * ease(-0.63, -1.64, y) * ease(0.24, 0.87, a);
  const knee = ease(-1.32, -1.97, y);
  const claw = ease(-2.21, -2.68, y);
  give(leg, foot * (1 - knee));
  give(`Knee${leg}`, foot * knee * (1 - claw));
  give(`Claw${leg}`, foot * claw);
  const w = body - foot;
  const spine = ease(-0.33, -1.26, z);
  const neck = ease(0.4, 0.88, z);
  const chin = ease(0.82, 1.17, z);
  const head = ease(1.1, 1.45, z);
  const jaw = ease(1.09, 0.8, y) * ease(1.38, 1.69, z);
  give('Chest', w * (1 - neck - spine));
  give('Spine', w * spine);
  give('Neck', w * neck * (1 - chin));
  give('Throat', w * chin * (1 - head));
  give('Head', w * head * (1 - jaw));
  give('Jaw', w * jaw);
}
function soar(u, speed, breath) {
  const ph = 2 * Math.PI * u;
  const pulse = breath ? Math.sin(Math.PI * u) ** 2 : 0;
  const out = {
    Neck: [0.15 * pulse + 0.044 * Math.sin(ph)],
    Throat: [0.16 * pulse],
    Head: [0.093 * pulse - 0.038 * Math.sin(ph)],
    Jaw: [0.34 * pulse + 0.022 * (1 + Math.cos(ph))],
  };
  for (const i of tail.keys())
    out[`Tail${i}`] = [
      0.018 * Math.sin(ph - i * 0.51),
      0.068 * Math.cos(ph - i * 0.49),
      0.016 * Math.sin(ph - i * 0.47),
    ];
  for (const [j, s] of sides.entries()) {
    const sign = j ? -1 : 1;
    const beat = (d) => sign * speed * Math.sin(ph + 0.19 * Math.sin(ph) - d) * (1 - pulse * 0.54);
    out[`Wing${s}`] = [0, 0, beat(0) * 0.37 + sign * 0.12 * pulse];
    out[`Elbow${s}`] = [0, 0, beat(0.39) * 0.18];
    out[`Wrist${s}`] = [0, 0, beat(0.83) * 0.32 - sign * 0.13];
    for (let i = 0; i < 4; i++) out[`Ray${s}${i}`] = [0, beat(0.92) * 0.034 * (i - 1.5), beat(1.06 + i * 0.13) * 0.12];
    for (const key of [`Front${s}`, `Hind${s}`]) {
      out[key] = [0.1 + 0.05 * Math.sin(ph + sign)];
      out[`Knee${key}`] = [0.13 * Math.cos(ph - 0.32)];
      out[`Claw${key}`] = [-0.16 * Math.cos(ph - 0.65)];
    }
  }
  return out;
}
export const flight = [
  ['Hover', 1.65, (u) => soar(u, 0.72, false)],
  ['Fly', 1.16, (u) => soar(u, 1, false)],
  ['Breath', 0.78, (u) => soar(u, 0.75, true)],
];
