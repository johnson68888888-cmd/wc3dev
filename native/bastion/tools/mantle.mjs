// Finds how the heroes' heads, chests and weapons stand in every baked pose, for what an awakened hero wears.
// node native/bastion/tools/mantle.mjs   after the heroes were baked anew
import { readFileSync as read, writeFileSync as write } from 'node:fs';

const from = new URL('../out/data/', import.meta.url);
const geometry = JSON.parse(read(new URL('geometry.json', from)));
const half = (h) => {
  const e = (h >> 10) & 31;
  const f = h & 1023;
  return (h & 0x8000 ? -1 : 1) * (e ? (1 + f / 1024) * 2 ** (e - 15) : f * 2 ** -24);
};
/** The pose all others are measured from: standing. */
const STILL = 60;
/** Body, weapon, and the heights of the chest and the head as shares of the body's. */
const HEROES = [
  ['ranger', 'ranger-bow', 0.73, 0.93],
  ['iron-guard', 'iron-hammer', 0.7, 0.9],
  ['blademaster', 'blade-sword', 0.72, 0.93],
  ['frost-knight', 'frost-sword', 0.7, 0.88],
];
function poses(key) {
  const { n, width, rows, poses: count } = geometry[key];
  const file = read(new URL(`${key}.vat`, from));
  const at = (i, pose) => {
    const o = ((Math.floor(i / width) + pose * rows) * width + (i % width)) * 8;
    return [0, 2, 4].map((k) => half(file.readUInt16LE(o + k)));
  };
  return { n, count, at };
}
const mean = (list) => [0, 1, 2].map((k) => list.reduce((sum, p) => sum + p[k], 0) / list.length);
/** The turn that carries points `a` onto `b`, both about their middles (Horn's quaternion x, y, z, w). */
function turn(a, b) {
  const s = Array.from({ length: 3 }, () => [0, 0, 0]);
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < 9; j++) s[(j / 3) | 0][j % 3] += a[i][(j / 3) | 0] * b[i][j % 3];
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = s;
  const m = [
    [xx - yy - zz, xy + yx, xz + zx, yz - zy],
    [xy + yx, yy - xx - zz, yz + zy, zx - xz],
    [xz + zx, yz + zy, zz - xx - yy, xy - yx],
    [yz - zy, zx - xz, xy - yx, xx + yy + zz],
  ];
  const shift = Math.max(...m.map((r) => r.reduce((t, v) => t + Math.abs(v), 0)));
  let q = [0.1, 0.1, 0.1, 1];
  for (let i = 0; i < 400; i++) {
    const next = m.map((r, j) => r.reduce((t, v, k) => t + v * q[k], shift * q[j]));
    const long = Math.hypot(...next);
    q = next.map((v) => v / long);
  }
  return q;
}
function track(body, picks) {
  const rest = picks.map((i) => body.at(i, STILL));
  const middle = mean(rest);
  const a = rest.map((p) => p.map((v, k) => v - middle[k]));
  let last = [0, 0, 0, 1];
  const rows = [];
  for (let pose = 0; pose < body.count; pose++) {
    const now = picks.map((i) => body.at(i, pose));
    const c = mean(now);
    let q = turn(
      a,
      now.map((p) => p.map((v, k) => v - c[k])),
    );
    if (q.reduce((t, v, k) => t + v * last[k], 0) < 0) q = q.map((v) => -v);
    last = q;
    rows.push([...c.map((v) => +v.toFixed(3)), ...q.map((v) => +v.toFixed(4))]);
  }
  return rows;
}
const every = (list, most) => list.filter((_, i) => i % Math.ceil(list.length / most) === 0);
function hero([body, arm, chest, head]) {
  const b = poses(body);
  const w = poses(arm);
  const all = Array.from({ length: b.n }, (_, i) => i);
  const rest = all.map((i) => b.at(i, STILL));
  const top = Math.max(...rest.map((p) => p[1]));
  // The spine is where the head stands.
  const crown = mean(rest.filter((p) => p[1] > top * head));
  const near = (y, r, high) =>
    every(
      all.filter(
        (i) => Math.hypot(rest[i][0] - crown[0], rest[i][2] - crown[2]) < r && Math.abs(rest[i][1] - y) < high,
      ),
      240,
    );
  const long = Array.from({ length: w.n }, (_, i) => i);
  const arms = long.map((i) => w.at(i, STILL));
  const c = mean(arms);
  const far = (p) =>
    arms.reduce((best, q) =>
      Math.hypot(...q.map((v, k) => v - p[k])) > Math.hypot(...best.map((v, k) => v - p[k])) ? q : best,
    );
  const one = far(c);
  const two = far(one);
  return {
    chest: track(b, near(top * chest, 0.2, 0.09)),
    head: track(b, near(top * head, 0.16, 0.08)),
    arm: track(w, every(long, 240)),
    // The two ends of the weapon at rest, from its middle.
    ends: [one, two].map((p) => p.map((v, k) => +(v - c[k]).toFixed(3))),
  };
}
write(new URL('../client/hero/form/mantle.json', import.meta.url), `${JSON.stringify(HEROES.map(hero))}\n`);
