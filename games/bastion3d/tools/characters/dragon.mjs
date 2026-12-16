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
  const mesh = points.map(([p, n]) => [p.map((v, i) => (v - origin[i]) * scale), n, 0, 0, 0]);
  const groups = regions(mesh);
  for (const v of mesh) v[2] = groups.get(v[0].join()).part;
  return mesh;
}
// A wing tip can overlap a forefoot in projection. Follow connected faces from the extremities.
function regions(mesh) {
  const groups = new Map();
  const nodes = mesh.map(([p]) => {
    const key = p.join();
    if (!groups.has(key)) groups.set(key, { p, part: 0, edges: new Set() });
    return groups.get(key);
  });
  for (const [i, a] of nodes.entries()) {
    const b = nodes[i % 3 === 2 ? i - 2 : i + 1];
    a.edges.add(b);
    b.edges.add(a);
  }
  for (const k of [-1, 1]) {
    flood(
      nodes,
      1,
      ([x, y]) => k * x > 4 && y > 1,
      ([x]) => k * x > 0.9,
    );
    flood(
      nodes,
      3,
      ([x, y, z]) => k * x > 1 && y < -2.45 && z > 0,
      ([x, y, z]) => k * x > 0.49 && y < -0.72 && z > -0.69,
    );
  }
  flood(
    nodes,
    2,
    ([, , z]) => z < -4.5,
    ([, , z]) => z < -2.78,
  );
  for (const k of [-1, 1])
    flood(
      nodes,
      4,
      ([x, y, z]) => k * (x - 0.65) > 0.6 && y < -2.4 && z < -1.5 && z > -3.18,
      ([x, y, z]) => k * (x - 0.65) > 0.36 && y < -1.1 && z < -1.07 && z > -3.37,
    );
  return groups;
}
function flood(nodes, part, seed, accept) {
  const queue = nodes.filter((n) => seed(n.p) && !n.part);
  for (const v of queue) v.part = part;
  for (const v of queue)
    for (const t of v.edges)
      if (!t.part && accept(t.p)) {
        t.part = part;
        queue.push(t);
      }
}
export function dragon(add) {
  add('Root', null, [0, 0, 0]);
  add('Spine', 'Root', [0, -0.3, -0.9]);
  add('Chest', 'Spine', [0, 0, 0]);
  add('Neck', 'Chest', [0.04, -0.22, 0.52]);
  add('Throat', 'Neck', [0.07, 0.39, 0.87]);
  add('Head', 'Throat', [0.095, 1.12, 1.13]);
  add('Jaw', 'Head', [0.12, 1.03, 1.41]);
  add('Mouth', 'Jaw', [0.18, 0.93, 1.96]);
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
    const z = j ? -2.1 : 0.33;
    const offset = j ? 0.65 : 0;
    add(key, j ? 'Spine' : 'Chest', [offset + 0.76 * k, -0.72, z]);
    add(`Knee${key}`, key, [offset + 1.09 * k, -1.57, z + (j ? -0.28 : 0.05)]);
    add(`Claw${key}`, `Knee${key}`, [offset + 1.2 * k, -2.46, z + (j ? -0.42 : 0.4)]);
  }
}
function trail(x, y, z, part, give) {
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
  const w = part === 2 ? 1 : part === 4 ? 0 : ease(1.24, 0.58, best) * ease(-1.8, -2.93, z);
  give(`Tail${Math.floor(t)}`, w * (1 - (t % 1)));
  give(`Tail${Math.ceil(t)}`, w * (t % 1));
  return w;
}
function wing(give, s, a, z) {
  const w = ease(0.89, 1.45, a);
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
export function scaleWeights([x, y, z], part, _b, _w, give) {
  const a = Math.abs(x);
  const side = x > 0 ? 'L' : 'R';
  const w = part === 1 ? wing(give, side, a, z) : trail(x, y, z, part, give);
  const rear = part === 4;
  const leg = rear ? `Hind${x > 0.65 ? 'L' : 'R'}` : `Front${side}`;
  const foot = part >= 3 ? ease(rear ? -1.14 : -0.74, rear ? -1.87 : -1.61, y) : 0;
  const knee = ease(-1.29, -1.99, y);
  const claw = ease(-2.15, -2.62, y);
  give(leg, foot * (1 - knee));
  give(`Knee${leg}`, foot * knee * (1 - claw));
  give(`Claw${leg}`, foot * claw);
  const base = 1 - w - foot;
  const spine = ease(-0.39, -1.39, z);
  const neck = ease(-0.36, 0.38, y) * ease(0.08, 0.68, z) * ease(0.95, 0.52, a);
  const chin = ease(0.13, 0.74, y);
  const head = ease(0.64, 1.19, y) + ease(1.29, 1.56, z) * (1 - ease(0.64, 1.19, y));
  const jaw = ease(1.05, 0.83, y) * ease(1.41, 1.73, z);
  give('Chest', base * (1 - neck - spine));
  give('Spine', base * spine);
  give('Neck', base * neck * (1 - chin));
  give('Throat', base * neck * chin * (1 - head));
  give('Head', base * neck * chin * head * (1 - jaw));
  give('Jaw', base * neck * chin * head * jaw);
}
// Spread the downstroke, then fold the wrists on recovery. The claw tips trail the forearms.
function beat(out, ph, hover, s, k) {
  const wave = ph + (hover ? 0.29 : 0.37) * Math.sin(ph + 0.63);
  const fold = Math.max(0, -Math.sin(wave - 0.27)) ** 2;
  const arc = Math.cos(wave);
  const recovery = Math.min(0, Math.sin(wave));
  const lift = Math.cos(wave - 0.32);
  out[`Wing${s}`] = [0.07 * lift, k * (-0.17 + 0.12 * arc), k * ((hover ? -0.4 : -0.55) + (hover ? 0.48 : 0.56) * arc)];
  out[`Elbow${s}`] = [-0.13 * lift, k * (0.12 + 0.28 * recovery - 0.18 * fold), k * (0.16 + 0.17 * lift)];
  out[`Wrist${s}`] = [
    0.095 * Math.sin(wave),
    k * (0.32 * recovery - 0.15 * fold),
    k * (-0.06 + 0.27 * Math.cos(wave - 0.95) - 0.34 * recovery),
  ];
  for (let i = 0; i < 4; i++) {
    const delay = 1.04 + (3 - i) * 0.16;
    out[`Ray${s}${i}`] = [
      0.052 * Math.sin(wave - delay),
      k * (i - 1.5) * 0.036 * lift,
      k * 0.12 * Math.cos(wave - delay),
    ];
  }
  const drift = Math.cos(ph - 0.83 + k * 0.22);
  out[`Front${s}`] = [(hover ? 0.37 : 0.76) + 0.062 * drift, 0, -k * 0.06];
  out[`KneeFront${s}`] = [(hover ? 0.44 : 0.52) - 0.09 * drift];
  out[`ClawFront${s}`] = [0.41 + 0.12 * drift];
  out[`Hind${s}`] = [(hover ? 0.39 : 0.62) + 0.045 * drift, 0, k * 0.055];
  out[`KneeHind${s}`] = [0.16 - 0.093 * drift];
  out[`ClawHind${s}`] = [0.83 + 0.14 * drift];
}
const unwind = [0.18, 0.26, 0.37, 0.42, 0.41, 0.35, 0.22, 0.06];
function soar(u, hover, breath) {
  const ph = 2 * Math.PI * u;
  const pulse = breath ? ease(0, 0.23, u) * ease(1, 0.69, u) : 0;
  const inhale = breath ? ease(0, 0.13, u) * ease(0.37, 0.13, u) : 0;
  const settle = breath ? ease(0.46, 0.62, u) * ease(1, 0.62, u) : 0;
  const pitch = hover ? 0.27 : 0.46;
  const out = {
    Neck: [pitch + 0.042 * Math.sin(ph) + 0.14 * pulse - 0.16 * inhale, -0.085, 0],
    Throat: [0.18 + 0.05 * Math.sin(ph - 0.54) + 0.12 * pulse - 0.07 * inhale + 0.046 * settle],
    Head: [-pitch - 0.17 + 0.14 * pulse - 0.08 * Math.sin(ph - 0.32), 0.04 * Math.sin(ph)],
    Jaw: [0.46 * pulse - 0.06 * settle + 0.029 * (1 + Math.cos(ph))],
  };
  for (const i of tail.keys()) {
    const t = ph - i * (hover ? 0.68 : 0.47);
    out[`Tail${i}`] = [
      0.049 * Math.sin(t) + [0.07, 0.07, 0.08, 0.01, 0, 0, 0, 0][i],
      unwind[i] + 0.067 * Math.cos(t),
      0.046 * Math.cos(t - 0.73),
    ];
  }
  for (const [j, s] of sides.entries()) beat(out, ph, hover, s, j ? -1 : 1);
  return out;
}
export const flight = [
  ['Hover', 1.65, (u) => soar(u, true, false)],
  ['Fly', 1.16, (u) => soar(u, false, false)],
  ['Breath', 0.78, (u) => soar(u, true, true)],
];
