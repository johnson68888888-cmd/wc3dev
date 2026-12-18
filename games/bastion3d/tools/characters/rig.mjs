// Seed limb regions on the A-pose mesh and transform separate props into its rest frame.
import { Euler, Vector3 } from 'three/webgpu';
import { orient } from './dragon.mjs';
import { figures, props } from './profiles.mjs';

const sat = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
const heavy = (id) => ['breaker', '13A', '17B', '18C', '19C'].includes(id);
function armMask(id, [x, y, z]) {
  const [, , sx, ex, hx, hy] = figures[id];
  const axis = ex + (y > 0.625 ? (sx - ex) * sat((y - 0.625) / 0.154) : (hx - ex) * sat((0.625 - y) / (0.625 - hy)));
  const margin = { breaker: 0.068, '13A': 0.064, '15B': 0.064, '02C': 0.051, '17B': 0.05 }[id] ?? 0.041;
  if (y < hy - 0.14 || y > 0.848 || Math.abs(x) < axis - margin) return 0;
  if ((id === '18C' || id === '19C') && (z < -0.008 || Math.abs(x) > hx + 0.05)) return 0;
  if (id === '02C' && z < -0.042) return 0;
  if (id === '14B' && y > 0.69) return 0;
  return ease((0.85 - y) / 0.13);
}
// Separate connected hands below the elbow to keep coat tails and wing tips out of the swing.
function component(pool) {
  const part = [pool.values().next().value];
  pool.delete(part[0]);
  for (const v of part) for (const nb of v.near) if (pool.delete(nb)) part.push(nb);
  return part;
}
function seedHands(id, unique) {
  const [, , , , hx, hy, hz] = figures[id];
  const pool = new Set(
    [...unique.values()].filter((n) => n.p[1] < 0.625 && (id !== 'breaker' || Math.abs(n.p[0]) > 0.238)),
  );
  let hands = 0;
  while (pool.size) {
    const part = component(pool);
    if (id === '19C' && part.some((n) => Math.abs(n.p[0]) > 0.35)) for (const n of part) n.wing = true;
    const hand =
      part.some(({ p: [x, y, z] }) => Math.hypot(Math.abs(x) - hx, y - hy, z - hz) < 0.072) &&
      !part.some((n) => n.p[1] < (id === 'breaker' ? 0.22 : 0.3));
    if (hand) hands++;
    for (const n of part) n.mask = Number(hand);
  }
  if (hands !== 2) throw Error(`${id} needs hand mask review: ${hands}`);
}
// Diffuse skin masks on welded topology, not across disconnected hands and coat panels.
function smoothArms(id, raw) {
  const unique = new Map();
  const nodes = raw.map(([p]) => {
    const key = p.join();
    if (!unique.has(key)) unique.set(key, { p, mask: armMask(id, p), near: new Set() });
    return unique.get(key);
  });
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    const b = nodes[i % 3 === 2 ? i - 2 : i + 1];
    a.near.add(b);
    b.near.add(a);
  }
  seedHands(id, unique);
  for (let iteration = 0; iteration < 15; iteration++) {
    for (const n of unique.values()) {
      let total = 0;
      for (const t of n.near) total += t.mask;
      n.next = n.p[1] < 0.575 ? n.mask : 0.35 * n.mask + (0.65 * total) / n.near.size;
    }
    for (const n of unique.values()) n.mask = n.next;
  }
  return nodes.map((n) => (n.wing ? -1 : sat((n.mask - 0.02) / 0.96)));
}
function armPose(id, [x, y, z], arm) {
  const [, scale, sx, ex, hx, hy, hz, depth] = figures[id];
  const r = Number(x <= 0);
  const s = 1 - 2 * r;

  const big = heavy(id);
  const palm = big ? 0.57 : id === '02C' ? 0.2625 : 0.24;
  const elbow = big ? 1.2 : 1.14;
  const extended = big ? 0.66 : 0.8;
  const shoulderY = big ? 1.6 : 1.43;
  let px = x * scale;
  let py = y * scale;
  let pz = (z - depth) * scale;
  let part = 0;
  let next = 0;
  let w = 0;
  const lift = sat((0.78 - y) / (0.78 - hy));
  const pivot = y > 0.625 ? sx + (ex - sx) * sat((0.78 - y) / 0.155) : ex + (hx - ex) * sat((0.625 - y) / (0.625 - hy));
  const pivotY = hy * scale + (0.78 - hy) * scale * (1 - lift);
  const restX = (big ? 0.49 : id === '02C' ? 0.2475 : 0.225) * (1 - lift) + palm * lift;
  const restY = shoulderY * (1 - lift) + extended * lift;
  px += arm * s * (restX - pivot * scale);
  py += arm * (restY - pivotY);
  pz += arm * lift * ((big ? 0.06 : 0.035) - (hz - depth) * scale);
  if (arm > 0.88 && py < elbow + 0.095) {
    part = 2 + r;
    next = 7 + r;
    w = ease((elbow + 0.095 - py) / 0.19);
  } else {
    next = 2 + r;
    w = arm;
  }
  return [[px, py, pz], part, next, w];
}
function pose(id, [x, y, z], arm) {
  if (arm > 0.002) return armPose(id, [x, y, z], arm);
  const [, scale, , , , , , depth, leg] = figures[id];
  const a = Math.abs(x);
  const big = heavy(id);
  const r = Number(x <= 0);
  const s = 1 - 2 * r;
  let px = x * scale;
  const py = y * scale;
  const pz = (z - depth) * scale;
  let part = 0;
  let next = 0;
  let w = 0;
  if (arm < 0) return [[px, py, pz], 11, 11, 0];
  if (y < 0.559) {
    const drape =
      (['priest', 'witch', 'mortar', '01A', '02C', '11A', '17B', '19C'].includes(id) && z < depth - 0.05) || a < 0.019;
    let thigh = ease((0.559 - y) / 0.15) * ease((a + 0.003) / 0.065);
    if (drape) thigh *= 0.25 + 0.75 * ease((0.372 - y) / 0.18);
    const narrow = big ? 0.205 : 0.105;
    px += s * (narrow - leg * scale) * thigh * sat((0.54 - y) / 0.39);
    if (py < 0.605 && thigh > 0.9) {
      part = 4 + r;
      next = 9 + r;
      w = ease((0.605 - py) / 0.2);
    } else {
      next = 4 + r;
      w = thigh;
    }
  } else if (y > 0.77 && a < 0.16) {
    next = 1;
    w = ease((y - 0.77) / 0.114) * ease((0.163 - a) / 0.076) * ease((z - depth + 0.121) / 0.074);
  }
  return [[px, py, pz], part, next, w];
}
function place(id, [p, n]) {
  const [part, k, at, rot, mid] = props[id];
  const e = new Euler(...rot.map((x) => (x * Math.PI) / 2));
  const point = new Vector3(p[0], p[1] - mid, p[2])
    .applyEuler(e)
    .multiplyScalar(k)
    .add(new Vector3(...at));
  return [point.toArray(), new Vector3(...n).applyEuler(e).toArray(), part, part, 0];
}
export function bind(id, raw) {
  if (id === '09B') return orient(raw);
  if (props[id]) return raw.map((r) => place(id, r));
  const arm = smoothArms(id, raw);
  return raw.map(([p, n], i) => {
    const [v, a, b, w] = pose(id, p, arm[i]);
    return [v, n, a, b, w];
  });
}
