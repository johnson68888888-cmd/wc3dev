// Measure planted feet and falls in baked poses. Use "all" for the full roster, "write" to update strides and idle
// times.
import { existsSync, readFileSync as read, writeFileSync as write } from 'node:fs';

const root = new URL('../', import.meta.url);
const from = new URL('out/data/', root);
const common = JSON.parse(read(new URL('geometry.json', from)));
const geometry = { ...JSON.parse(read(new URL('director.json', from))).troops, ...common };
/** The way of one round as stroll.mjs made it. A hem that trails tells nothing about the feet beneath. */
const rounds = JSON.parse(read(new URL('rounds.json', from)));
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
  const { n, width, rows } = geometry[key];
  const file = read(new URL(`${key}.vat`, from));
  const picks = Array.from({ length: Math.min(n, 6000) }, (_, i) => Math.floor((i * n) / Math.min(n, 6000)));
  const pose = (p) =>
    picks.map((i) => {
      const o = ((Math.floor(i / width) + p * rows) * width + (i % width)) * 8;
      return [0, 2, 4].map((k) => half(file.readUInt16LE(o + k)));
    });
  return pose;
}
const median = (v) => v.sort((a, b) => a - b)[v.length >> 1];
function measure(u, key) {
  const pose = poses(key);
  const [stand, step, fall] = u.lord?.clips ?? [{ start: 60 }, { start: 0, frames: 20 }, { start: 40, frames: 20 }];
  const walk = Array.from({ length: step.frames }, (_, i) => pose(step.start + i));
  const low = Math.min(...walk.map((frame) => Math.min(...frame.map((p) => p[1]))));
  const tall = Math.max(...pose(stand.start).map((p) => p[1])) - low;
  const yaw = u.lord ? -Math.PI / 2 : u.yaw;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const ahead = (p) => p[2] * c + p[0] * s;
  // What bears the body moves back at one pace: the middle of all steps in which something bears it.
  const paces = [];
  for (let i = 0; i < step.frames - 1; i++) {
    const ground = low + 0.025 * tall;
    const down = walk[i].map((_, k) => k).filter((k) => walk[i][k][1] < ground && walk[i + 1][k][1] < ground);
    if (down.length > 2) paces.push(median(down.map((k) => ahead(walk[i + 1][k]) - ahead(walk[i][k]))));
  }
  const pace = paces.length ? Math.abs(median(paces)) : 0;
  // Whoever floats or crawls has no steps to measure.
  const steps =
    paces.length >= step.frames / 2 &&
    paces.filter((p) => Math.abs(Math.abs(p) - pace) < 0.5 * pace).length / paces.length >= 0.5;
  const dead = pose(fall.start + fall.frames - 1).map((p) => p[1]);
  const top = (i) => Math.max(...pose(i).map((p) => p[1]));
  const fell = Array.from({ length: fall.frames - 1 }, (_, i) => top(fall.start + 1 + i));
  const drop = Math.max(...fell.map((v, i) => (i ? fell[i - 1] - v : 0)));
  // Shares of the body that lie within a tenth of its height of the ground, and how high it still rises.
  const lies = dead.filter((y) => y < low + 0.1 * tall).length / dead.length;
  const known = rounds[key]?.long;
  const stride = (known ?? (step.frames - 1) * pace) * u.scale[0];
  return { stride, known, steps: steps || known, lies, top: (Math.max(...dead) - low) / tall, drop: drop / tall };
}
const f = (v) => v.toFixed(2).padStart(6);
console.log('unit                       stride  feet ratio | dead: top  lying  biggest drop');
let text = read(new URL('data/core/units.jsonl', root), 'utf8');
for (const u of units) {
  const key = u.model ?? u.art;
  if (!geometry[key]?.poses || geometry[key].poses < 80) continue;
  const m = measure(u, key);
  const ratio = m.steps ? u.stride / m.stride : 1;
  if (
    process.argv[2] === 'write' &&
    key === u.art &&
    (m.known || (common[u.art] && !u.lord && m.steps && ratio < 2.1))
  ) {
    // The hired ones have the body of the wild ones of their name.
    for (const t of units.filter((t) => t.name === u.name && (t === u || !common[t.art]))) {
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
/** The rules raise dust where the feet of the horde come down. */
function tracks() {
  const file = new URL('data/core/rules.jsonl', root);
  const all = read(file, 'utf8');
  const lines = all.split('\n').map((line) =>
    line.replace(/"unit":"(core:[\w-]+)"((?:(?!"unit":").)*?)"feet":\[\[.*?\]\]/g, (was, key, between) => {
      const u = units.find((one) => one.key === key);
      const feet = rounds[u.art]?.feet;
      if (!feet) return was;
      const own = feet.map(([at, x, z]) => [
        +at.toFixed(2),
        +(x * u.scale[0]).toFixed(4),
        +(z * u.scale[0]).toFixed(4),
      ]);
      console.log(`feet of ${key} ${was.slice(was.indexOf('"feet"'))} -> ${JSON.stringify(own)}`);
      return `"unit":"${key}"${between}"feet":${JSON.stringify(own)}`;
    }),
  );
  write(file, lines.join('\n'));
}
/** Seconds of the idle clip in the model of every body. */
function rests() {
  const art = new URL('../../games/bastion3d/src/assets/', root);
  const own = new URL('../../art/factions/', root);
  const { basic, media } = JSON.parse(read(new URL('data/bake/actors.json', root)));
  const files = new Map([
    ...basic.map((key) => [key, `models/${key}`]),
    ...media.map((m) => [m.key, m.url]),
    ...units.filter((u) => /^horde-[A-Z]/.test(u.art)).map((u) => [u.art, `legion/${u.art.slice(6)}`]),
    ...units.filter((u) => u.lord).map((u) => [u.art, `calamity/${u.art}`]),
  ]);
  return (key) => {
    const faction = new URL(`${key}/source.glb`, own);
    const url = existsSync(faction) ? faction : files.has(key) && new URL(`${files.get(key)}.glb`, art);
    if (!url || !existsSync(url)) return null;
    const file = read(url);
    const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
    const clip = j.animations?.find((c) => c.name === 'Idle');
    return clip && Math.max(...clip.samplers.map((s) => j.accessors[s.input].max[0]));
  };
}
/** Nobody breathes faster than this, however short his clip is. */
const BREATH = 2.4;
if (process.argv[2] === 'write') {
  tracks();
  const rest = rests();
  text = text
    .trim()
    .split('\n')
    .map((line) => {
      const u = JSON.parse(line);
      const idle = +Math.max(BREATH, rest(u.model ?? u.art) ?? rest(u.art) ?? 2.9).toFixed(2);
      return line.replace(/("stride":[\d.]+)(,"idle":[\d.]+)?/, `$1,"idle":${idle}`);
    })
    .join('\n')
    .concat('\n');
}
if (process.argv[2] === 'write') write(new URL('data/core/units.jsonl', root), text);
