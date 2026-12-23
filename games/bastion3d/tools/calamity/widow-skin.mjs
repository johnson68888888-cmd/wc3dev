// Which bones each vertex of the pale widow follows. Her art is one closed skin: the colour tells her hands from her
// sleeves and her wings from her hair; sleeves hang from the forearm and run into the skirt.
import { Vector3 } from 'three';
import { STRIPS, trunkOf, wingLines } from './widow-bones.mjs';

const { min, max, abs, atan2, PI, floor } = Math;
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
const EDGE = {
  V12: [
    [0.23, 0.052],
    [0.17, 0.045],
    [0.12, 0.046],
    [0.07, 0.06],
    [0.03, 0.074],
    [-0.03, 0.082],
    [-0.12, 0.1],
  ],
  V13: [
    [0.23, 0.058],
    [0.17, 0.049],
    [0.12, 0.052],
    [0.07, 0.068],
    [0.03, 0.08],
    [-0.03, 0.092],
    [-0.12, 0.112],
  ],
};
function edgeAt(rows, y) {
  const i = rows.findIndex(([h]) => y >= h);
  if (i <= 0) return i ? rows.at(-1)[1] : rows[0][1];
  const [[h0, e0], [h1, e1]] = [rows[i - 1], rows[i]];
  return e0 + ((e1 - e0) * (h0 - y)) / (h0 - h1);
}
const add = (out, more, w) => {
  for (const [k, x] of Object.entries(more)) out[k] = (out[k] ?? 0) + x * w;
  return out;
};
export class WidowSkin {
  /** `colour`: vertex -> its [red, green, blue], 0-255. */
  constructor(form, colour) {
    this.form = form;
    this.colour = colour;
    /** Vertex -> whether it is hand (settleHands). */
    this.hands = [];
    this.arm = Object.fromEntries(Object.entries(form.arm).map(([k, p]) => [k, new Vector3(...p)]));
  }
  /** Whether `q` is where a hand may be; whether the paint of `v` is skin. */
  nearHand(q) {
    const { grip, wrist } = this.arm;
    return Math.hypot(q.x - grip.x, q.y - grip.y, abs(q.z) - grip.z) < 0.055 && q.y < wrist.y + 0.008;
  }
  fleshy(v) {
    const [r, g] = this.colour(v);
    return r > 140 && r - g > 20;
  }
  onWing(p, v) {
    if (this.form.id !== 'V13') return false;
    if (p.y < 0.02 && p.z > 0.3) return p.y > -0.26 && p.x < -0.1;
    if (p.y < -0.02 || p.z < 0.045 || p.x > -0.09) return false;
    const [r, g] = this.colour(v);
    return p.z > 0.2 || g < 125 || r - g > 60;
  }
  wing(p, s) {
    const out = {};
    let sum = 0;
    for (const [k, a, b] of wingLines) sum += out[`W${s}${k}`] = 1 / (offLine(p, a, b) + 0.004) ** 4;
    for (const k in out) out[k] /= sum;
    const near = 1 - smooth(0.05, 0.09, p.z);
    return add(Object.fromEntries(Object.entries(out).map(([k, x]) => [k, x * (1 - near)])), { Chest: 1 }, near);
  }
  /** Round the skirt two strips share a vertex, down it two rings. `q` is not mirrored. */
  skirt(q) {
    const { skirt } = this.form;
    const [, [y1, m1], [y2, m2]] = skirt;
    const u = min(1, max(0, (y1 - q.y) / (y1 - y2)));
    const mid = q.y > y1 ? m1 * smooth(0.06, y1, q.y) : m1 + (m2 - m1) * u;
    const a = ((atan2(q.z, q.x - mid) / (2 * PI) + 1) % 1) * STRIPS;
    const [k, w] = [floor(a), smooth(0, 1, a - floor(a))];
    const [b, c] = [smooth(y1 + 0.05, y1 - 0.05, q.y), smooth(y2 + 0.05, y2 - 0.05, q.y)];
    const down = [1 - b, b * (1 - c), b * c];
    const out = {};
    for (const [strip, x] of [
      [k % STRIPS, 1 - w],
      [(k + 1) % STRIPS, w],
    ])
      for (const [i, d] of down.entries()) if (d * x > 0) out[`S${strip}${i}`] = d * x;
    return out;
  }
  trunk(p, q) {
    const veiled = this.form.id === 'V12' && p.x < -0.036;
    if (!veiled && this.form.id === 'V13' && p.x < -0.058 && p.y > 0.08) {
      const w = smooth(-0.056, -0.075, p.x) * smooth(0.3, 0.24, p.y);
      return add({ Hair: w }, this.torso(p), 1 - w);
    }
    if (veiled) {
      const [h, k] = [smooth(0.2, 0.3, p.y), smooth(0.17, 0.02, p.y)];
      return add({ Head: h * (1 - k), Chest: (1 - h) * (1 - k) }, this.skirt(q), k);
    }
    const k = smooth(0.095, 0.02, p.y);
    return k > 0 ? add(add({}, this.torso(p), 1 - k), this.skirt(q), k) : this.torso(p);
  }
  torso(p) {
    const { chest, head } = trunkOf;
    if (p.y > head.y - 0.03) {
      const w = smooth(head.y - 0.025, head.y + 0.015, p.y);
      return { Head: w, Chest: 1 - w };
    }
    const [c, w] = [smooth(chest.y - 0.02, chest.y + 0.03, p.y), smooth(0.07, 0.12, p.y)];
    return { Chest: c, Waist: (1 - c) * w, Hips: (1 - c) * (1 - w) };
  }
  hand(p, s) {
    const { wrist, knuckle, nail, fingers } = this.arm;
    const way = fingers.clone().normalize();
    const past = (a) => p.clone().sub(a).dot(way);
    const h = smooth(-0.006, 0.006, past(wrist));
    const c = smooth(-0.006, 0.006, past(knuckle));
    const n = smooth(-0.005, 0.005, past(nail));
    return { [`Fore${s}`]: 1 - h, [`Hand${s}`]: h * (1 - c), [`Claw${s}`]: h * c * (1 - n), [`Nail${s}`]: h * c * n };
  }
  limb(p, q, v, s) {
    const { shoulder, elbow, wrist } = this.arm;
    if (this.hands[v]) return this.hand(p, s);
    const along = p.clone().sub(elbow).dot(elbow.clone().sub(shoulder).normalize());
    const fore = smooth(-0.02, 0.02, along);
    const under = smooth(0.018, 0.055, offLine(p, elbow, wrist)) * smooth(elbow.y, elbow.y - 0.05, p.y);
    const out = { [`Upper${s}`]: 1 - fore, [`Fore${s}`]: fore * (1 - under), [`Cuff${s}`]: fore * under };
    const low = this.form.id === 'V12' ? smooth(-0.03, -0.1, p.y) : smooth(-0.1, -0.2, p.y);
    return low > 0 ? add(add({}, out, 1 - low), this.skirt(q), low) : out;
  }
  /** Bone name -> share for vertex `v` at `q`. */
  of(q, v) {
    const s = q.z >= 0 ? 'R' : 'L';
    const p = new Vector3(q.x, q.y, abs(q.z));
    if (this.onWing(p, v)) return this.wing(p, s);
    const edge = edgeAt(EDGE[this.form.id], p.y);
    const band = p.y > 0.1 && p.y < 0.19 ? 0.005 : 0.013;
    const front = this.form.id === 'V12' ? smooth(-0.045, -0.033, p.x) : smooth(-0.062, -0.05, p.x);
    const w = p.y > 0.24 || p.y < -0.2 ? 0 : smooth(edge - band, edge + band, p.z) * front;
    if (w === 1) return this.limb(p, q, v, s);
    return w > 0 ? add(add({}, this.trunk(p, q), 1 - w), this.limb(p, q, v, s), w) : this.trunk(p, q);
  }
}
