// The leaves of a gate come out of one wall whole: nothing shared with the frame, and no cut left open.
import assert from 'node:assert/strict';
import test from 'node:test';
import { moving } from './factions/moving.mjs';

/** Two faces of a wall, 12 m by 7 m, in squares of half a metre. */
function wall() {
  const g = { n: 0, at: [], up: [], way: [], uv: [], ao: [], mask: [] };
  const list = [];
  for (const z of [0.3, -0.3]) {
    const base = g.n;
    for (let j = 0; j <= 14; j++)
      for (let i = 0; i <= 24; i++) {
        g.at.push([i / 2 - 6, j / 2, z]);
        g.up.push([0, 0, Math.sign(z)]);
        g.way.push([1, 0, 0, 1]);
        g.uv.push([i / 24, j / 14]);
        g.ao.push(1);
        g.mask.push(0);
        g.n++;
        if (i < 24 && j < 14) {
          const q = base + j * 25 + i;
          list.push(q, q + 1, q + 26, q, q + 26, q + 25);
        }
      }
  }
  return [g, Uint32Array.from(list)];
}
/** How often every edge of the triangles of piece `m` is used. */
function edges(g, list, m) {
  const out = new Map();
  for (let i = 0; i < list.length; i += 3) {
    if (g.mask[list[i]] !== m) continue;
    for (let j = 0; j < 3; j++) {
      const ends = [list[i + j], list[i + ((j + 1) % 3)]].map((v) => g.at[v].map((x) => x.toFixed(4)).join());
      const key = ends.sort().join('|');
      out.set(key, (out.get(key) ?? 0) + 1);
    }
  }
  return [...out].map(([key, n]) => [key.split('|').map((s) => s.split(',').map(Number)), n]);
}
/** The front of piece `m` in square metres. */
function front(g, list, m) {
  let area = 0;
  for (let i = 0; i < list.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => g.at[list[i + j]]);
    if (g.mask[list[i]] === m && [a, b, c].every((p) => p[2] === 0.3))
      area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
  }
  return area;
}
for (const [id, wide] of [
  ['sky-gate', 2.95],
  ['arcane-gate', 3.2],
])
  test(`${id} opens`, () => {
    const [g, list] = wall();
    const [near] = moving(id, g, list, list);
    for (let i = 0; i < near.length; i++)
      assert.equal(g.mask[near[i]], g.mask[near[i - (i % 3)]], 'a triangle goes with one piece only');
    const [left, frame, right] = [-1, 0, 1].map((m) => front(g, near, m));
    assert.ok(Math.abs(left + frame + right - 84) < 1e-6, 'nothing is lost');
    assert.ok(left > 14 && right > 14);
    // An edge on the face that only one triangle has would be a gap. Below, the leaf ends at the ground.
    const onFace = ([p, q]) => p[2] === q[2] && Math.abs(p[2]) === 0.3 && (p[1] > 0 || q[1] > 0);
    const opening = (ends) => ends.every((p) => Math.abs(p[0]) === wide && p[1] < 5);
    const gaps = [-1, 1].flatMap((m) => edges(g, near, m).filter(([ends, n]) => n === 1 && onFace(ends)));
    gaps.push(...edges(g, near, 0).filter(([ends, n]) => n === 1 && onFace(ends) && opening(ends)));
    assert.deepEqual(gaps, []);
  });
