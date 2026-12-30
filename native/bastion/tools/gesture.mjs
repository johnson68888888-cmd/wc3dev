// The empty casting hand follows the animated phalanges. Preserve the original opening and
// closing, including the roll of the thumb and the shorter reach of the little finger.
import * as T from 'three';
import { patch } from './gloves.mjs';
import { loft } from './palm.mjs';

const v = (x, y, z) => new T.Vector3(x, y, z);
const mix = (a, b, t) => a.clone().lerp(b, t);
const dir = (a, b) => b.clone().sub(a);
const traced = {
  'visitor-arc-F1': 0.91,
  'visitor-arc-E01S': 1.04,
  'visitor-arc-U01': 1.08,
  'visitor-arc-U02': 1.03,
  'visitor-arc-U03': 1.01,
};

function bind(part, key) {
  const { bones, boneInverses } = part.skeleton;
  const at = (name) => {
    const i = bones.findIndex((b) => b.name === name);
    if (i < 0) throw Error('Missing joint ' + name + ' on ' + key);
    return i;
  };
  const which = at('HandL');
  const family = bones.map((b) => {
    for (let n = b; n; n = n.parent) if (n === bones[which]) return true;
    return false;
  });
  const home = boneInverses[which];
  const point = (i) => new T.Vector3().applyMatrix4(boneInverses[i].clone().invert()).applyMatrix4(home);
  const index = point(at('Index1L'));
  const little = point(at('Pinky1L'));
  const across = dir(little, index).normalize();
  const middle = mix(index, little, 0.5);
  const side = middle.clone().cross(across).normalize();
  const basis = new T.Matrix4().makeBasis(across, side, across.clone().cross(side));
  basis.setPosition(middle);
  const local = basis.clone().invert();
  const wrist = new T.Vector3().applyMatrix4(local).multiplyScalar(1000);
  const world = home
    .clone()
    .multiply(part.bindMatrix)
    .invert()
    .multiply(basis)
    .scale(v(0.001, 0.001, 0.001));
  const locate = (i) => point(i).applyMatrix4(local).multiplyScalar(1000);
  const step = (1000 * index.distanceTo(little)) / 3;
  return { at, locate, which, world, digits: family, wrist, step, shape: traced[key] };
}

function base(mesh, fit, key) {
  const { step: s, wrist: w } = fit;
  const end = -w.z;
  const row = (t, width, depth, palm = 0) => [v(w.x * (1 - t), palm * s, w.z + t * end), s * width, s * depth];
  const rows = [
    row(-0.43, 0.64, 0.47),
    row(-0.14, 1.06, 0.78),
    row(0.09, 1.18, 0.86),
    row(0.32, 1.43, 0.87, 0.11),
    row(0.54, 1.73, 0.82, 0.18),
    row(0.76, 1.9, 0.68, 0.13),
    row(0.93, 1.85, 0.57, 0.02),
    row(1.04, 1.56, 0.32, 0.01),
    row(1.08, 1.13, 0.15),
  ];
  loft(mesh, rows, 16, patch(key, 0), true, true);
}

function digit(mesh, fit, name, width, key) {
  const thumb = name === 'Thumb';
  const bone = [1, 2, 3].map((i) => fit.at(name + i + 'L'));
  const [a, b, c] = bone.map(fit.locate);
  const r = width * fit.step * fit.shape;
  const root = mix(fit.wrist, a, thumb ? 0.48 : 0.78);
  if (thumb) root.x -= r * 0.36;
  const row = (t, side, depth, j, take) => {
    const center = t < 0 ? root : t <= 1 ? mix(a, b, t) : mix(b, c, t - 1);
    const first = j === 0 ? fit.which : bone[j - 1];
    return [center, r * side, r * depth, [first, bone[j], take]];
  };
  const rows = [
    row(-1, thumb ? 1.55 : 0.8, thumb ? 1.32 : 0.75, 0, 0),
    row(0, thumb ? 1.53 : 1.04, thumb ? 1.37 : 1.13, 0, 0.32),
    row(0.21, thumb ? 1.29 : 1.02, thumb ? 1.16 : 1.04, 0, 0.82),
    row(0.45, 1, 1, 0, 1),
    row(0.74, 0.94, 0.94, 0, 1),
    row(0.93, 0.98, 1.04, 1, 0.24),
    row(1.06, 0.99, 1, 1, 0.69),
    row(1.28, 0.91, 0.94, 1, 1),
    row(1.67, 0.83, 0.85, 1, 1),
    row(1.93, 0.86, 0.9, 2, 0.28),
    row(2.09, 0.82, 0.86, 2, 0.75),
    row(2.31, 0.804, 0.83, 2, 1),
    row(2.57, 0.767, 0.74, 2, 1),
    row(2.74, 0.633, 0.58, 2, 1),
    row(2.85, 0.314, 0.32, 2, 1),
  ];
  loft(mesh, rows, thumb ? 10 : 8, patch(key, thumb ? 2 : 1), false, true);
}

export function casting(key, part) {
  if (!traced[key]) return;
  const fit = bind(part, key);
  const mesh = { points: [], faces: [], uv: [], joints: [] };
  base(mesh, fit, key);
  for (const [name, width] of Object.entries({ Index: 0.47, Mid: 0.477, Ring: 0.443, Pinky: 0.394, Thumb: 0.55 }))
    digit(mesh, fit, name, width, key);
  return { mesh, fit };
}
