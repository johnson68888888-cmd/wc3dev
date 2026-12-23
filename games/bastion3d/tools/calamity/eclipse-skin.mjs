// Which bones each vertex of the fallen emperor follows. Armour moves with its limb; the webs of the wings are drawn
// between the bones round them.
import { Vector3 } from 'three';
import { jointsOf, segmentsOf } from './eclipse-bones.mjs';

const { min, max, abs } = Math;
const smooth = (a, b, x) => {
  const u = min(1, max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const offLine = (p, a, b) => {
  const d = b.clone().sub(a);
  const u = min(1, max(0, p.clone().sub(a).dot(d) / d.lengthSq()));
  return p.distanceTo(d.multiplyScalar(u).add(a));
};
/** Where the arm begins, by height. */
const EDGE = [
  [0.24, 0.1],
  [0.2, 0.092],
  [0.16, 0.091],
  [0.12, 0.1],
  [0.08, 0.108],
  [0.04, 0.13],
  [0, 0.146],
  [-0.2, 0.15],
];
function edgeAt(y) {
  const i = EDGE.findIndex(([h]) => y >= h);
  if (i <= 0) return i ? 0.15 : 0.1;
  const [[h0, e0], [h1, e1]] = [EDGE[i - 1], EDGE[i]];
  return e0 + ((e1 - e0) * (h0 - y)) / (h0 - h1);
}
export class Skinning {
  constructor(form, P, index) {
    this.form = form;
    this.j = jointsOf(form);
    this.wings = form.wings.map(segmentsOf);
    this.sort(P, index);
  }
  /** Behind the back, or beside the legs: a wing. `p` is on his right. */
  onWing(p) {
    const { back, beside, id } = this.form;
    // his horns reach back over the shoulders
    if (p.z < 0.05 || (p.y > 0.262 && p.z < 0.115)) return false;
    // calves and heels stand as far back as the wings, but close together
    if (p.z < 0.09 && p.y < -0.14 && (id === 'N01' || p.y > -0.36)) return false;
    if (id === 'N02') {
      if (p.y < -0.36) return p.z > 0.0625;
      if (p.y < -0.02 && p.z > 0.1) return p.y < -0.15 || p.x < 0.02;
    }
    return p.x < (p.z > 0.1 && p.y < 0.23 ? beside : back);
  }
  /** Wings do not touch one another away from the back: every piece out there belongs to the wing whose tip it has. */
  sort(P, index) {
    const n = P.length / 3;
    const p = new Vector3();
    const out = Array.from({ length: n }, (_, v) => {
      p.fromArray(P, v * 3);
      p.z = abs(p.z);
      return this.onWing(p) && p.z > 0.1;
    });
    const seam = new Map();
    const up = Int32Array.from({ length: n }, (_, v) => {
      const key = [0, 1, 2].map((e) => Math.round(P[v * 3 + e] * 2e4)).join();
      if (!seam.has(key)) seam.set(key, v);
      return seam.get(key);
    });
    const top = (v) => {
      let r = v;
      while (up[r] !== r) r = up[r] = up[up[r]];
      return r;
    };
    for (let i = 0; i < index.length; i += 3)
      for (const [a, b] of [
        [index[i], index[i + 1]],
        [index[i + 1], index[i + 2]],
      ])
        if (out[a] && out[b]) up[top(a)] = top(b);
    const best = new Map();
    for (let v = 0; v < n; v++) {
      if (!out[v]) continue;
      p.fromArray(P, v * 3);
      p.z = abs(p.z);
      const r = top(v);
      const own = best.get(r) ?? { n: 0, d: this.wings.map(() => 9) };
      own.n++;
      for (const [w, s] of this.wings.entries()) own.d[w] = min(own.d[w], p.distanceTo(s[4][2]));
      best.set(r, own);
    }
    this.wing = Int8Array.from({ length: n }, (_, v) => {
      const own = out[v] && best.get(top(v));
      return own && own.n > 400 ? own.d.indexOf(min(...own.d)) : -1;
    });
    this.pieces = [...best.values()].filter((o) => o.n > 400);
  }
  wingShares(p, v, s) {
    let w = this.wing[v];
    if (w < 0) {
      const d = this.wings.map((l) => min(...l.map(([, a, b]) => offLine(p, a, b))));
      w = d.indexOf(min(...d));
    }
    const out = {};
    for (const [k, a, b] of this.wings[w]) out[`W${s}${w}${k}`] = 1 / (offLine(p, a, b) + 0.004) ** 4;
    const sum = Object.values(out).reduce((n, x) => n + x, 0);
    const { back } = this.form;
    const near = smooth(0.05, 0.095, p.z) * (p.z > 0.1 ? 1 : smooth(back, back - 0.012, p.x));
    const root = p.y < -0.25 ? 1 : near;
    for (const k in out) out[k] *= root / sum;
    return [out, 1 - root];
  }
  trunk(p, side) {
    const { low } = this.form;
    const neck = p.y + low;
    if ((neck > 0.275 && p.z < 0.114 && p.x > -0.035) || (neck > 0.235 && p.z < 0.045 && p.x > -0.01)) {
      const w = neck > 0.275 ? 1 : smooth(0.235, 0.26, neck);
      return { Head: w, Chest: 1 - w };
    }
    if (p.y > 0.1) {
      const w = smooth(0.1, 0.14, p.y);
      return { Chest: w, Waist: 1 - w };
    }
    if (p.y > 0.03) {
      const w = smooth(0.03, 0.075, p.y);
      // plates that stand off his hips go with the thigh
      const plate = 0.5 * smooth(0.075, 0.09, p.z);
      return { Waist: w * (1 - plate), Hips: (1 - w) * (1 - plate), [`Thigh${side}`]: plate };
    }
    return this.leg(p, side);
  }
  leg(p, side) {
    const { knee, ankle } = this.j;
    if (p.z < 0.021 && p.y > -0.09 && p.x > 0.06) return { Hips: 1 };
    const names = [`Thigh${side}`, `Shin${side}`, `Foot${side}`];
    const down = smooth(knee.y + 0.02, knee.y - 0.02, p.y);
    const foot = smooth(ankle.y + 0.012, ankle.y - 0.016, p.y);
    const hang = smooth(0.03, -0.045, p.y) * (0.5 + 0.5 * smooth(0, 0.02, p.z));
    return { Hips: 1 - hang, [names[0]]: hang * (1 - down), [names[1]]: down * (1 - foot), [names[2]]: down * foot };
  }
  arm(p, s) {
    const { elbow, wrist, shoulder, thumb, knuckle, finger } = this.j;
    const past = (a, b) => p.clone().sub(b).dot(b.clone().sub(a).normalize());
    const fore = smooth(-0.014, 0.014, past(shoulder, elbow));
    const hand = smooth(-0.004, 0.008, past(elbow, wrist)) * smooth(wrist.y + 0.012, wrist.y - 0.008, p.y);
    if (hand < 1)
      return { [`Upper${s}`]: (1 - fore) * (1 - hand), [`Fore${s}`]: fore * (1 - hand), [`Hand${s}`]: hand };
    if (p.z < (thumb.z + knuckle.z) / 2 - 0.004) {
      const w = smooth(thumb.y + 0.004, thumb.y - 0.01, p.y);
      if (p.z < thumb.z + 0.002 || p.y > finger.y) return { [`Thumb${s}`]: w, [`Hand${s}`]: 1 - w };
    }
    const claw = smooth(knuckle.y + 0.007, knuckle.y - 0.007, p.y);
    const nail = smooth(finger.y + 0.006, finger.y - 0.006, p.y);
    return { [`Hand${s}`]: 1 - claw, [`Claw${s}`]: claw * (1 - nail), [`Nail${s}`]: claw * nail };
  }
  /** `out` made room for `w` of `more`. */
  blend(out, more, w) {
    for (const [k, x] of Object.entries(more)) out[k] = (out[k] ?? 0) + x * w;
    return out;
  }
  /** Bone name -> share for vertex `v` at `at`. */
  of(at, v) {
    const s = at.z >= 0 ? 'R' : 'L';
    const p = new Vector3(at.x, at.y, abs(at.z));
    if (this.onWing(p)) {
      const [out, rest] = this.wingShares(p, v, s);
      return rest > 0 ? this.blend(out, this.trunk(p, s), rest) : out;
    }
    if (p.y > 0.235 || p.z < 0.08) return this.trunk(p, s);
    const edge = edgeAt(p.y);
    const w = smooth(edge - 0.012, edge + 0.01, p.z);
    if (w === 1) return this.arm(p, s);
    const out = this.trunk(p, s);
    for (const k in out) out[k] *= 1 - w;
    return w > 0 ? this.blend(out, this.arm(p, s), w) : out;
  }
}
