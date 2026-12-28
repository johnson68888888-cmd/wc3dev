// Measures every unit's baked clips: whether the feet that bear it stay where they are while it walks, and whether it
// lies on the ground once it is dead. node native/bastion/tools/gait.mjs [all]   after models or units.jsonl
// changed. `write` puts the measured strides into units.jsonl: run it after any tool that writes rows of units.
import { readFileSync as read, writeFileSync as write } from 'node:fs';

const root = new URL('../', import.meta.url);
const from = new URL('out/data/', root);
const geometry = JSON.parse(read(new URL('geometry.json', from)));
const units = read(new URL('data/core/units.jsonl', root), 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l));
const half = (h) => {
  const e = (h >> 10) & 31;
  const f = h & 1023;
  return (h & 0x8000 ? -1 : 1) * (e ? (1 + f / 1024) * 2 ** (e - 15) : f * 2 ** -24);
};
function poses(key) {
  const { n, width, rows, poses: count } = geometry[key];
  const file = read(new URL(`${key}.vat`, from));
  const picks = Array.from({ length: Math.min(n, 6000) }, (_, i) => Math.floor((i * n) / Math.min(n, 6000)));
  const pose = (p) =>
    picks.map((i) => {
      const o = ((Math.floor(i / width) + p * rows) * width + (i % width)) * 8;
      return [0, 2, 4].map((k) => half(file.readUInt16LE(o + k)));
    });
  return { count, pose };
}
const median = (v) => v.sort((a, b) => a - b)[v.length >> 1];
function measure(u) {
  const b = poses(u.art);
  const walk = Array.from({ length: 20 }, (_, i) => b.pose(i));
  const low = Math.min(...walk.flat().map((p) => p[1]));
  const tall = Math.max(...b.pose(60).map((p) => p[1])) - low;
  const [c, s] = [Math.cos(u.yaw), Math.sin(u.yaw)];
  const ahead = (p) => p[2] * c + p[0] * s;
  // What bears the body moves back at one pace: the middle of all steps in which something bears it.
  const paces = [];
  for (let i = 0; i < 19; i++) {
    const ground = low + 0.025 * tall;
    const down = walk[i].map((_, k) => k).filter((k) => walk[i][k][1] < ground && walk[i + 1][k][1] < ground);
    if (down.length > 2) paces.push(median(down.map((k) => ahead(walk[i + 1][k]) - ahead(walk[i][k]))));
  }
  const pace = paces.length ? Math.abs(median(paces)) : 0;
  // Whoever floats or crawls has no steps to measure.
  const steps =
    paces.length > 9 && paces.filter((p) => Math.abs(Math.abs(p) - pace) < 0.5 * pace).length / paces.length >= 0.5;
  const dead = b.pose(59).map((p) => p[1]);
  const fell = Array.from({ length: 19 }, (_, i) => Math.max(...b.pose(41 + i).map((p) => p[1])));
  const drop = Math.max(...fell.map((v, i) => (i ? fell[i - 1] - v : 0)));
  // Shares of the body that lie within a tenth of its height of the ground, and how high it still rises.
  const lies = dead.filter((y) => y < low + 0.1 * tall).length / dead.length;
  return { stride: 19 * pace * u.scale[0], steps, lies, top: (Math.max(...dead) - low) / tall, drop: drop / tall };
}
const f = (v) => v.toFixed(2).padStart(6);
console.log('unit                       stride  feet ratio | dead: top  lying  biggest drop');
let text = read(new URL('data/core/units.jsonl', root), 'utf8');
for (const u of units) {
  if (!geometry[u.art]?.poses || geometry[u.art].poses < 80) continue;
  const m = measure(u);
  const ratio = m.steps ? u.stride / m.stride : 1;
  if (process.argv[2] === 'write' && m.steps && ratio < 2.1) {
    // The hired ones have the body of the wild ones of their name.
    for (const t of units.filter((t) => t.name === u.name && (t === u || !geometry[t.art]))) {
      // No legs go faster than this many rounds a second.
      const own = Math.max((m.stride * t.scale[0]) / u.scale[0], t.speed / 2.4);
      if (Math.abs(t.stride / own - 1) < 0.04) continue;
      const line = text.split('\n').find((l) => l.startsWith(`{"key":"${t.key}"`));
      text = text.replace(line, () => line.replace(/"stride":[\d.]+/, `"stride":${+own.toFixed(3)}`));
    }
  }
  const odd = ratio < 0.8 || ratio > 1.25 || m.top > 0.5;
  if (!odd && process.argv[2] !== 'all') continue;
  console.log(
    u.key.padEnd(26),
    f(u.stride),
    m.steps ? f(m.stride) : '     -',
    f(ratio),
    '|',
    f(m.top),
    f(m.lies),
    f(m.drop),
    u.name,
  );
}
if (process.argv[2] === 'write') write(new URL('data/core/units.jsonl', root), text);
