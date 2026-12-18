// The old topology masks seed the skin. A branch can never leak onto a neighbouring prop.
import { FIG_PIV } from '@wc3dev/figure';
import { GUARD_RIG } from '../../src/units/guardsman-model.ts';
import { FPIV } from '../../src/zombies/fatty-model.ts';

export const sides = ['L', 'R'];
export const digits = ['Little', 'Ring', 'Middle', 'Index', 'Thumb'];
const draped = new Set(['priest', '01A', '02C', '11A', '17B', '19C']);
export function ease(a, b, v) {
  const x = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
}
const heavy = new Set(['breaker', '13A', '17B', '18C', '19C']);
export const pivots = (id) => (heavy.has(id) ? FPIV : id === '02C' ? GUARD_RIG.piv : FIG_PIV);
// Measure narrow or offset hands on each side independently. Glove fingers share the nearest two bands.
function palm(data, i) {
  const points = [];
  for (const [j, a] of data._PART.entries()) {
    if (a === 2 + i && data._BLEND[2 * j + 1] > 0.9) points.push(data.POSITION.slice(3 * j, 3 * j + 3));
  }
  points.sort((a, b) => a[1] - b[1]);
  const h = points[0][1] + 0.087;
  const tips = points.filter((p) => p[1] < h - 0.022).sort((a, b) => a[2] - b[2]);
  const at = (k) => tips[Math.floor(k * (tips.length - 1))];
  const zs = digits.map((_, j) => at(0.09 + j * 0.205)[2]);
  const x = tips.reduce((sum, v) => sum + v[0], 0) / tips.length;
  return { x, h, zs };
}
const chins = {
  '10A': [1.575, 0.055],
  '11A': [1.673, 0.034],
  '12C': [1.59, 0.115],
  '13A': [1.802, 0.028],
  '14B': [1.607, 0.075],
  '15B': [1.74, 0.115],
  '16C': [1.593, 0.018],
  '17B': [1.882, 0.023],
  '18C': [1.881, 0.028],
  '19C': [1.957, 0.015],
};
function limb(add, p, i, { x, h, zs }) {
  const s = sides[i];
  const sign = i ? -1 : 1;
  const hand = [x, h, zs[2]];
  add(`Clavicle${s}`, 'Chest', [0, p[2][1] - 0.04, 0]);
  add(`UpperArm${s}`, `Clavicle${s}`, p[2 + i]);
  add(`Forearm${s}`, `UpperArm${s}`, p[6 + i]);
  add(`Wrist${s}`, `Forearm${s}`, [x, h + 0.073, zs[2]]);
  add(`Palm${s}`, `Wrist${s}`, hand);
  add(`Grip${s}`, `Palm${s}`, [-sign * p[10][0], p[10][1], p[10][2]]);
  for (const [j, d] of digits.entries()) {
    const a = zs[j];
    add(d + s, `Palm${s}`, [x, h - 0.017, a]);
    add(`${d}Tip${s}`, d + s, [x, h - 0.048, a]);
  }
  add(`Thigh${s}`, 'Pelvis', p[4 + i]);
  add(`Shin${s}`, `Thigh${s}`, p[8 + i]);
  add(`Foot${s}`, `Shin${s}`, [p[8 + i][0], 0.11, 0]);
  add(`Toe${s}`, `Foot${s}`, [p[8 + i][0], 0.052, 0.105]);
}
function extras(add, id) {
  if (id === '02C') add('Shield', 'ForearmL', [0.26, 0.96, 0]);
  if (id === '13A') add('Belly', 'Spine', [0, 1.24, 0.21]);
  for (const [i, s] of sides.entries()) {
    const k = i ? -1 : 1;
    if (draped.has(id)) {
      add(`Mantle${s}`, 'Pelvis', [k * 0.1, 0.94, -0.12]);
      add(`Hem${s}`, `Mantle${s}`, [k * 0.1, 0.54, -0.14]);
    }
    if (id === '14B') add(`Sac${s}`, 'Chest', [k * 0.18, 1.44, -0.06]);
    if (id === '18C' || id === '19C') {
      const branch = id === '18C' ? 'Spur' : 'Wing';
      add(branch + s, 'Chest', [k * 0.32, 1.48, -0.15]);
      add(`${branch}Tip${s}`, branch + s, [k * 0.72, 1.54, -0.22]);
    }
  }
}
export function body(add, id, data) {
  const hands = [palm(data, 0), palm(data, 1)];
  const p = pivots(id);
  add('Root', null, [0, 0, 0]);
  add('Pelvis', 'Root', [0, p[4][1], 0]);
  add('Spine', 'Pelvis', p[0]);
  if (id === 'priest') add('Spine1', 'Spine', [0, p[0][1] + 0.09, 0]);
  add('Chest', id === 'priest' ? 'Spine1' : 'Spine', [0, p[0][1] + 0.19, 0]);
  add('Neck', 'Chest', p[1]);
  add('Head', 'Neck', [0, p[1][1] + 0.085, p[1][2]]);
  if (id[0] === '1') add('Jaw', 'Head', [0, ...chins[id]]);
  for (const i of [0, 1]) limb(add, p, i, hands[i]);
  extras(add, id);
  return (...args) => paint(id, hands, ...args);
}
function forearm(give, { h, zs }, s, y, z) {
  const v = h - y;
  const wrist = ease(-0.145, -0.055, v);
  const palm = ease(-0.088, -0.012, v);
  const finger = ease(-0.018, 0.047, v);
  give(`Forearm${s}`, 1 - wrist);
  give(`Wrist${s}`, wrist * (1 - palm));
  give(`Palm${s}`, wrist * palm * (1 - finger));
  let u = 0;
  for (let j = 1; j < 5; j++) u += ease(zs[j - 1], zs[j], z);
  const tip = ease(0.022, 0.068, v);
  for (const j of new Set([Math.floor(u), Math.ceil(u)])) {
    const f = finger * wrist * palm * (1 - Math.abs(j - u));
    give(digits[j] + s, f * (1 - tip));
    give(`${digits[j]}Tip${s}`, f * tip);
  }
}
function trunk(give, p, id, [x, y, z], s) {
  const waist = p[0][1];
  const a = Math.abs(x);
  const spine = ease(waist - 0.09, waist + 0.12, y);
  const chest = ease(waist + 0.1, waist + 0.3, y);
  const belly = id === '13A' ? ease(0.13, 0.32, z) * ease(0.97, 1.18, y) * ease(1.55, 1.33, y) : 0;
  const sac = id === '14B' ? ease(1.24, 1.55, y) * ease(0.03, -0.14, z) : 0;
  const collar = ease(p[2][1] - 0.13, p[2][1], y) * ease(0.045, Math.abs(p[2][0]), a) * 0.63;
  give('Belly', belly);
  give(`Sac${s}`, sac);
  give('Pelvis', (1 - spine) * (1 - belly));
  give('Spine', spine * (1 - chest) * (1 - belly));
  const w = spine * chest * (1 - belly - sac);
  give('Chest', w * (1 - collar));
  give(`Clavicle${s}`, w * collar);
}
function region(give, p, id, pos, j, hands) {
  const [x, y, z] = pos;
  const s = x > 0 ? 'L' : 'R';
  if (j === 0) return trunk(give, p, id, pos, s);
  if (j === 1) return skull(give, p, id, y, z);
  if (j < 4) give(j === 2 ? 'UpperArmL' : 'UpperArmR', 1);
  else if (j < 6) give(j === 4 ? 'ThighL' : 'ThighR', 1);
  else if (j < 9) forearm(give, hands[j - 7], j === 7 ? 'L' : 'R', y, z);
  else {
    const foot = ease(0.214, 0.078, y);
    const toe = ease(0.075, 0.173, z);
    const side = j === 9 ? 'L' : 'R';
    give(`Shin${side}`, 1 - foot);
    give(`Foot${side}`, foot * (1 - toe));
    give(`Toe${side}`, foot * toe);
  }
}
function paint(id, hands, [x, y, z], a, b, w, give) {
  if (a === 6) return give('GripR', 1);
  if (a === 7 && b === 7) return give('Shield', 1);
  const side = x > 0 ? 'L' : 'R';
  const wing = id === '19C';
  const spur = id === '18C';
  const extent = Math.abs(x);
  const extra = a === 11 ? 1 : wing || spur ? ease(0.3, 0.59, extent) * ease(0.025, -0.17, z) * ease(0.8, 1.24, y) : 0;
  const tip = ease(0.56, 0.92, extent);
  const branch = wing ? 'Wing' : 'Spur';
  give(branch + side, extra * (1 - tip));
  give(`${branch}Tip${side}`, extra * tip);
  const cloth = draped.has(id) ? ease(-0.065, -0.19, z) * ease(1.03, 0.76, y) * (1 - extra) : 0;
  const end = ease(0.67, 0.37, y);
  give(`Mantle${side}`, cloth * (1 - end));
  give(`Hem${side}`, cloth * end);
  const assign = (j, k) => region((n, v) => give(n, v * k * (1 - extra - cloth)), pivots(id), id, [x, y, z], j, hands);
  assign(a, 1 - w);
  assign(b, w);
}
function skull(give, p, id, y, z) {
  const h = p[1][1];
  const head = ease(h - 0.015, h + 0.101, y);
  const [height, depth] = chins[id] ?? [0, 0];
  const jaw = ease(height + 0.064, height - 0.014, y) * ease(depth, depth + 0.082, z);
  give('Neck', 1 - head);
  give('Head', head * (1 - jaw));
  give('Jaw', head * jaw);
}
