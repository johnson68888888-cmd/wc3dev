// Loose equipment in metres. The origin is where it is held or tied on; hafts run up +Y and strike along ±Z.
import { Vector3 } from 'three';
import { readBody, settle } from './rig.mjs';

/** A bundle that is tied on: its long side runs with the beast, its base is the origin. */
export async function readPack(file, height) {
  return settle(await readBody(file), height, 'z');
}

/** `grip`: share of the length from the butt where the hand holds it. */
export async function readHaft(file, length, grip) {
  const prop = settle(await readBody(file), length);
  const p = prop.position;
  const at = length * grip;
  const mid = new Vector3();
  let n = 0;
  let thick = 0;
  const near = (i) => Math.abs(p[i + 1] - at) < length * 0.05;
  for (let i = 0; i < p.length; i += 3) if (near(i)) mid.add(new Vector3(p[i], 0, p[i + 2]), n++);
  mid.divideScalar(n);
  for (let i = 0; i < p.length; i += 3) if (near(i)) thick += Math.hypot(p[i] - mid.x, p[i + 2] - mid.z) / n;
  for (let i = 0; i < p.length; i += 3) {
    p[i] -= mid.x;
    p[i + 1] -= at;
    p[i + 2] -= mid.z;
  }
  return { ...prop, thick, length, top: length - at };
}

/** The banner: a rigid pole and yard, and cloth on two strips of three folds. Its origin is the foot of the pole. */
const FLAG = { top: 0.83, hem: 0.26, half: 0.1 };
const folds = [0, 1, 2, 3].map((k) => FLAG.top + ((FLAG.hem - FLAG.top) * k) / 3);
const strips = [
  ['R', 1],
  ['L', -1],
];
export const flagBones = (length) => [
  ['Pole', null, [0, 0, 0]],
  ['Yard', 'Pole', [0, FLAG.top * length, 0]],
  ...strips.flatMap(([s, m]) =>
    [1, 2, 3].map((k) => [
      `Cloth${s}${k}`,
      k > 1 ? `Cloth${s}${k - 1}` : 'Pole',
      [0.012 * length, folds[k - 1] * length, m * FLAG.half * length],
    ]),
  ),
];
export async function readFlag(file, length) {
  const flag = settle(await readBody(file), length);
  const p = flag.position;
  const count = p.length / 3;
  const names = flagBones(1).map(([n]) => n);
  flag.names = names;
  flag.joints = new Uint8Array(count * 4);
  flag.weights = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [0, 1, 2].map((k) => p[v * 3 + k] / length);
    const pole = Math.hypot(x, z) < 0.0135 || y > FLAG.top - 0.01 || y < FLAG.hem - 0.012;
    const u = Math.min(1, Math.max(0, 0.5 + z / (2 * FLAG.half)));
    const row = Math.min(2.999, Math.max(0, ((FLAG.top - y) / (FLAG.top - FLAG.hem)) * 3));
    const k = Math.floor(row);
    // a fold bends over half its length
    const next = k < 2 ? Math.max(0, (row - k - 0.5) * 2) * 0.5 : 0;
    const four = pole
      ? [['Pole', 1]]
      : strips.flatMap(([s, m]) => {
          const share = m > 0 ? u : 1 - u;
          return [
            [`Cloth${s}${k + 1}`, share * (1 - next)],
            [`Cloth${s}${Math.min(3, k + 2)}`, share * next],
          ];
        });
    four.forEach(([n, w], i) => {
      flag.joints[v * 4 + i] = names.indexOf(n);
      flag.weights[v * 4 + i] = w;
    });
  }
  flag.heads = new Map(flagBones(length).map(([n, , at]) => [n, at]));
  flag.chains = strips.map(([s, m]) => ({
    bones: [1, 2, 3].map((k) => `Cloth${s}${k}`),
    tip: new Vector3(0.012 * length, FLAG.hem * length, m * FLAG.half * length),
    stiff: 14,
    drag: 2.2,
    sail: 1.6,
    most: 42,
    limbs: [['Pole', 'Yard', 0.014 * length]],
  }));
  return flag;
}
