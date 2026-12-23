// The matriarch's skeleton, measured on the art (its unit, +x ahead, +y up, +z to her right), and which bone each
// vertex follows. The art is one still mesh: mask and blades move rigidly, trunk, tail and the roots of the petals
// bend.
import { Matrix4, Quaternion, Vector3 } from 'three';

const { abs, max, min } = Math;
const v3 = (p) => new Vector3(...p);
const smooth = (a, b, x) => {
  const u = min(1, max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** The plane she is even about. */
export const MID = 0.075;
export const SIDES = ['R', 'L'];
export const mirror = (p, side) => (side === 'R' ? p.clone() : v3([p.x, p.y, 2 * MID - p.z]));

/** Middle of the trunk from the belly on the ground up to the skull. */
export const TRUNK = {
  Belly: [-0.012, -0.355, 0.045],
  Rise1: [0.008, -0.25, 0.072],
  Rise2: [0.022, -0.14, 0.078],
  Waist: [0.024, -0.03, 0.077],
  Chest: [0.01, 0.07, MID],
  Neck: [-0.024, 0.185, MID],
  Head: [-0.03, 0.25, MID],
};
const TRUNK_NAMES = Object.keys(TRUNK);
/** Middle of the tail from the belly to the tip, and how thick it is there (its radius). */
export const TAIL = [
  [-0.012, -0.355, 0.045, 0.135],
  [-0.045, -0.382, -0.05, 0.108],
  [-0.08, -0.39, -0.14, 0.095],
  [-0.115, -0.39, -0.225, 0.075],
  [-0.148, -0.368, -0.3, 0.06],
  [-0.174, -0.315, -0.36, 0.05],
  [-0.184, -0.24, -0.39, 0.042],
  [-0.183, -0.165, -0.384, 0.034],
  [-0.175, -0.1, -0.356, 0.024],
  [-0.157, -0.041, -0.296, 0.008],
];
export const TAILS = TAIL.length - 1;
/** Shoulder, elbow, wrist and point of the right scythes. */
export const ARMS = {
  Heavy: [
    [-0.022, 0.13, 0.165],
    [0.012, 0.03, 0.224],
    [0.072, 0.045, 0.264],
    [0.212, -0.424, 0.355],
  ],
  Rear: [
    [-0.068, 0.146, 0.158],
    [-0.142, 0.19, 0.264],
    [-0.174, 0.42, 0.305],
    [-0.186, 0.076, 0.42],
  ],
};
/** Where the cutting edge of a right blade looks. */
export const EDGE = { Heavy: [-0.35, 0, -1], Rear: [0.1, 0, -1] };
/** Line of the rear blade from its hinge to the point, against the forearm beside it. */
const REAR_BLADE = [
  [-0.176, 0.445, 0.31],
  [-0.178, 0.35, 0.36],
  [-0.19, 0.25, 0.396],
  [-0.186, 0.076, 0.42],
].map(v3);
/** Five petals: root, direction away from the throat, and to which side they belong. The top one first. */
export const PETALS = [
  { root: [-0.052, 0.335, MID], out: [0, 1, 0] },
  { root: [-0.045, 0.3, MID + 0.034], out: [0, 0.62, 0.78] },
  { root: [-0.04, 0.268, MID + 0.034], out: [0, 0.05, 1] },
  { root: [-0.04, 0.268, MID - 0.034], out: [0, 0.05, -1] },
  { root: [-0.045, 0.3, MID - 0.034], out: [0, 0.62, -0.78] },
].map(({ root, out }) => ({ root: v3(root), out: v3(out).normalize() }));
const MOUTH = v3([0.05, 0.3, MID]);

/** Bone name -> { up, at, along? }: every bone hangs from the root, for the rig sets each in the world. */
export function skeleton() {
  const out = { Root: { at: new Vector3() } };
  for (const [name, at] of Object.entries(TRUNK)) out[name] = { up: 'Root', at: v3(at) };
  out.Mouth = { up: 'Head', at: MOUTH, along: MOUTH.clone().add(v3([0.01, 0, 0])) };
  for (const [k, { root }] of PETALS.entries()) out[`Petal${k}`] = { up: 'Head', at: root };
  for (let k = 0; k < TAILS; k++) out[`Tail${k}`] = { up: 'Root', at: v3(TAIL[k]) };
  for (const s of SIDES)
    for (const [arm, joints] of Object.entries(ARMS))
      for (const [k, part] of ['Upper', 'Fore', 'Blade'].entries())
        out[`${arm}${part}${s}`] = {
          up: 'Root',
          at: mirror(v3(joints[k]), s),
          along: mirror(v3(joints[k + 1]), s),
        };
  return out;
}
export function restOf({ at }) {
  return new Matrix4().compose(at, new Quaternion(), new Vector3(1, 1, 1));
}

// --- which part of her a vertex belongs to: cut the mesh at shoulders and petal roots and see what still hangs
// together
const off = (p) => abs(p.z - MID);
const cut = (p) =>
  (off(p) > 0.12 && off(p) < 0.15 && p.y > -0.05 && p.y < 0.22) || (p.y > 0.225 && off(p) < 0.066 && p.y < 0.42);
/** Welded vertices and who touches whom. */
function weld(P, index) {
  const of = new Map();
  const slot = Array.from({ length: P.length / 3 }, (_, v) => {
    const key = [0, 1, 2].map((e) => Math.round(P[v * 3 + e] * 2e4)).join();
    if (!of.has(key)) of.set(key, v);
    return of.get(key);
  });
  const up = Int32Array.from(slot, (_, v) => v);
  const top = (v) => {
    let r = v;
    while (up[r] !== r) r = up[r] = up[up[r]];
    return r;
  };
  const p = [new Vector3(), new Vector3()];
  const open = (v, k) => !cut(p[k].fromArray(P, v * 3));
  for (let i = 0; i < index.length; i += 3)
    for (const k of [1, 2]) {
      const [a, b] = [slot[index[i]], slot[index[i + k]]];
      if (open(a, 0) && open(b, 1)) up[top(a)] = top(b);
    }
  return slot.map(top);
}
/** Per vertex: 'HeavyR', 'Petal2', ... or 'Body'. */
export function partsOf(P, index) {
  const top = weld(P, index);
  const seeds = SIDES.flatMap((s) => [
    ...Object.entries(ARMS).map(([arm, j]) => [arm + s, mirror(v3(j[3]), s)]),
    ...(s === 'R' ? [1, 2] : [4, 3]).map((k) => [
      `Petal${k}`,
      PETALS[k].root.clone().addScaledVector(PETALS[k].out, k % 3 === 1 ? 0.09 : 0.08),
    ]),
  ]);
  const names = new Map();
  const p = new Vector3();
  for (const [name, at] of seeds) {
    let best = [9, 0];
    for (let v = 0; v < top.length; v++) {
      const d = p.fromArray(P, v * 3).distanceTo(at);
      if (d < best[0]) best = [d, v];
    }
    if (names.has(top[best[1]])) throw Error(`${name} hangs together with ${names.get(top[best[1]])}`);
    names.set(top[best[1]], name);
  }
  return top.map((t) => names.get(t) ?? 'Body');
}

// --- shares
const nearest = (p, line) => {
  let best = [9, 0];
  let s = 0;
  for (let k = 1; k < line.length; k++) {
    const d = line[k].clone().sub(line[k - 1]);
    const u = min(
      1,
      max(
        0,
        p
          .clone()
          .sub(line[k - 1])
          .dot(d) / d.lengthSq(),
      ),
    );
    const far = p.distanceTo(
      d
        .clone()
        .multiplyScalar(u)
        .add(line[k - 1]),
    );
    if (far < best[0]) best = [far, s + u];
    s += 1;
  }
  return best;
};
/** One line from the skull down and out to the tip of the tail, a bone to each piece. */
const LINE = [
  ...TRUNK_NAMES.slice(1)
    .reverse()
    .map((n) => v3(TRUNK[n])),
  ...TAIL.map(v3),
];
const PIECES = [...TRUNK_NAMES.slice(1, -1).reverse(), 'Belly', ...TAIL.slice(1).map((_, k) => `Tail${k}`)];
function along(p) {
  const [, s] = nearest(p, LINE);
  const out = {};
  for (const [k, name] of PIECES.entries()) {
    const w = 1 - smooth(0.1, 1, abs(s - 0.5 - k));
    if (w > 0) out[name] = (out[name] ?? 0) + w;
  }
  return out;
}
const mixed = (a, b, u) => {
  const out = {};
  for (const [n, w] of Object.entries(a)) if (u < 1) out[n] = w * (1 - u);
  for (const [n, w] of Object.entries(b)) if (u > 0) out[n] = (out[n] ?? 0) + w * u;
  return out;
};
const normal = (w) => {
  const sum = Object.values(w).reduce((n, x) => n + x, 0);
  return Object.fromEntries(Object.entries(w).map(([n, x]) => [n, x / sum]));
};
function heavy(p, s) {
  const [, elbow, wrist] = ARMS.Heavy.map(v3);
  const d = wrist.clone().sub(elbow);
  const u = p.clone().sub(elbow).dot(d) / d.lengthSq();
  const arm = { [`HeavyUpper${s}`]: 1 - smooth(-0.35, 0.25, u), [`HeavyFore${s}`]: smooth(-0.35, 0.25, u) };
  return mixed(arm, { [`HeavyBlade${s}`]: 1 }, p.y < -0.035 && p.x > 0.05 ? 1 : smooth(0.4, 0.75, u));
}
function rear(p, s) {
  const [, elbow, wrist] = ARMS.Rear.map(v3);
  const [blade] = nearest(p, REAR_BLADE);
  const [fore] = nearest(p, [elbow, wrist]);
  if (p.y > 0.4 || (p.y > 0.21 && blade < fore)) return { [`RearBlade${s}`]: 1 };
  if (p.y < 0.24 && off(p) > 0.28) return { [`RearBlade${s}`]: 1 };
  const u = smooth(0.17, 0.235, p.y);
  return { [`RearUpper${s}`]: 1 - u, [`RearFore${s}`]: u };
}
/** The crown: petals bend at their roots, the mask does not bend at all. */
function crown(p, part) {
  if (part.startsWith('Petal')) return { [part]: 1 };
  const [side, x] = [off(p), p.x];
  const top = p.y > 0.334 + max(0, side - 0.03) * 1.33;
  if (top && (x < -0.02 || p.y > 0.392)) return mixed({ Head: 1 }, { Petal0: 1 }, smooth(0.325, 0.372, p.y));
  if (top || x > -0.012 || side < 0.034) return { Head: 1 };
  const lower = p.y < 0.298;
  const k = p.right ? (lower ? 2 : 1) : lower ? 3 : 4;
  return mixed({ Head: 1 }, { [`Petal${k}`]: 1 }, smooth(0.036, 0.066, side));
}
/** What the cut at the shoulders missed: still an arm's, by how far out it is. */
const strayed = (p, isRear) => off(p) > 0.115 && p.y > (isRear ? 0.03 : -0.045) && p.y < 0.24;
/** Shares of the bones for a vertex of `part`, adding up to one. */
export function weightsOf(at, part) {
  const s = at.z > MID ? 'R' : 'L';
  const p = mirror(at, s);
  p.right = s === 'R';
  if (part.startsWith('Heavy')) return heavy(p, s);
  if (part.startsWith('Rear')) return rear(p, s);
  if (part.startsWith('Petal')) return { [part]: 1 };
  const isRear = p.x < -0.055;
  if (strayed(p, isRear)) return isRear ? rear(p, s) : heavy(p, s);
  const body = normal(along(at));
  if (p.y > 0.2 && off(p) < 0.12) return mixed(body, crown(p, part), smooth(0.205, 0.25, p.y - (p.x > 0 ? 0 : 0.012)));
  if (p.y < 0.03) return body;
  // the shoulders: the chest lets go of each arm over a hand's breadth
  return mixed(body, { [`${isRear ? 'Rear' : 'Heavy'}Upper${s}`]: 1 }, smooth(0.068, 0.108, off(p)));
}
/**
 * The triangles that stay: below its hinge a thin blade only touches the arm it hangs beside, and would drag it along.
 */
export function parted(P, index, shares) {
  const blade = (v, s) => shares[v][`RearBlade${s}`] ?? 0;
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]];
    const low = Math.min(...tri.map((v) => P[v * 3 + 1])) < 0.392;
    const torn = SIDES.some((s) => {
      const own = tri.map((v) => blade(v, s));
      return Math.max(...own) - Math.min(...own) > 0.5;
    });
    if (!(low && torn)) kept.push(...tri);
  }
  return kept;
}
