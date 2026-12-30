// Bind flexible features that need a moving centre line or separate attachments at both ends.
import * as T from 'three';
import { smooth } from './skeleton.mjs';
import { blend, reach } from './surface.mjs';

// Drive each whisker from its connected root, including the portions behind the plane of the cheek.
export function whiskers({ ids, points }) {
  for (const p of points) {
    for (const id of [ids['Whisker-1'], ids.Whisker1]) {
      p.w[ids.Skull] += p.w[id];
      p.w[id] = 0;
    }
  }
  for (const s of [-1, 1]) {
    const seed = s < 0 ? [-0.46, 0.545, 0.2] : [0.334, 0.383, 0.225];
    reach(
      points,
      seed,
      (p) => p.x * s > 0.112 && p.z > 0.06,
      0.119,
      (p, mix) => {
        const w = smooth(0.112, 0.214, s * p.x);
        blend(p, [ids.Skull, ids['Whisker' + s]], [1 - w, w], mix);
      },
    );
  }
}

// The cord in the source joins the edges of the stock. Isolate it from the rail before drawing it.
// Its midpoint then follows the catch and the ends stay on the tips of the two prods.
export function bow(g, net) {
  const { points, all, ids } = net;
  const records = new Map();
  for (const s of [-1, 1]) {
    reach(
      points,
      [s * 0.125, 0.224, 0.106],
      (p) => s * p.x > 0.042 && s * p.x < 0.214 && p.y > 0.181 && p.z < 0.246 && p.z > -0.067,
      0.0001,
      (p) => {
        const x = p.x * s - 0.044;
        const z = p.z + 0.032;
        const f = Math.min(1, Math.max(0, (0.168 * x + 0.28 * z) / 0.106624));
        const side = 0.857 * x - 0.514 * z;
        const upper = 0.271 - 0.019 * f;
        const dist = upper + 0.76 * (p.y - 0.204 - 0.048 * f);
        const pos = new T.Vector3(s * (0.212 * f + 0.798 * side), dist, 0.313 * f - 0.067 - 0.54 * side);
        // A short serving at the centre rests against the nock throughout the draw.
        const half = Math.abs(pos.x);
        const grip = smooth(0.085, 0.016, half);
        pos.z += (-0.06065 + 0.174 * half - 0.1836 * side - pos.z) * grip;
        pos.y += 0.016 * grip;
        const flex = f * smooth(0.015, 0.078, half);
        records.set(p, { f: flex, span: f, pos: pos.lerp(p, smooth(0.79, 0.988, f)) });
      },
    );
  }
  release(g, all, records);
  for (const p of points) {
    const a = Math.abs(p.x);
    const arm = ids['Arm' + Math.sign(p.x || 1)];
    const string = records.get(p);
    if (string) blend(p, [ids.Lock, arm], [1 - string.f, string.f], 1);
    else {
      const pull = smooth(0.065, 0.17, a) * smooth(0.06, 0.196, p.z);
      blend(p, [ids.Base, arm], [1 - pull, pull], 1);
    }
  }
}

function release(g, all, records) {
  const pos = g.attributes.position;
  const old = g.index.array;
  const keep = [];
  for (let i = 0; i < old.length; i += 3) {
    const face = [old[i], old[i + 1], old[i + 2]];
    const rope = face.map((k) => records.get(all[k]));
    if (rope.some((r) => r && r.span < 0.12) && !rope.every(Boolean)) continue;
    keep.push(...face);
  }
  for (const [i, p] of all.entries()) {
    const r = records.get(p);
    if (r) pos.setXYZ(i, r.pos.x, r.pos.y, r.pos.z);
  }
  g.setIndex(keep);
  const source = g.attributes.normal;
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  const reshaped = g.attributes.normal;
  for (const [i, p] of all.entries()) {
    if (!records.has(p) || reshaped.getX(i) ** 2 + reshaped.getY(i) ** 2 + reshaped.getZ(i) ** 2 < 0.9) continue;
    source.setXYZ(i, reshaped.getX(i), reshaped.getY(i), reshaped.getZ(i));
  }
  g.setAttribute('normal', source);
}
