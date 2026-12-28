// Reads the two ends of the heroes' weapons out of the baked poses, for the light that follows them.
// node native/bastion/tools/arms.mjs   after the heroes were baked anew
import { readFileSync as read, writeFileSync as write } from 'node:fs';

const from = new URL('../out/data/', import.meta.url);
const geometry = JSON.parse(read(new URL('geometry.json', from)));
const half = (h) => {
  const e = (h >> 10) & 31;
  const f = h & 1023;
  return (h & 0x8000 ? -1 : 1) * (e ? (1 + f / 1024) * 2 ** (e - 15) : f * 2 ** -24);
};
/** Clips from pose 20 (the blow) and 80 and 100 (the casts), one after another. */
const CLIPS = [20, 80, 100];
/** Whether the striking end is the one farther from the middle of the weapon. */
const ARMS = { 'blade-sword': true, 'iron-hammer': false };

function ends(key, outer) {
  const { n, width, rows } = geometry[key];
  const file = read(new URL(`${key}.vat`, from));
  const at = (i, pose) => {
    const o = ((Math.floor(i / width) + pose * rows) * width + (i % width)) * 8;
    return [0, 2, 4].map((k) => half(file.readUInt16LE(o + k)));
  };
  const all = Array.from({ length: n }, (_, i) => i);
  const middle = [0, 1, 2].map((k) => all.reduce((sum, i) => sum + at(i, 0)[k] / n, 0));
  const farthest = (p) => {
    const d = all.map((i) => Math.hypot(...at(i, 0).map((v, k) => v - p[k])));
    return all.reduce((best, i) => (d[i] > d[best] ? i : best), 0);
  };
  const a = farthest(middle);
  const b = farthest(at(a, 0));
  const track = (i) => CLIPS.flatMap((c) => all.slice(0, 20).map((f) => at(i, c + f).map((v) => +v.toFixed(3))));
  return { tip: track(outer ? a : b), hilt: track(outer ? b : a) };
}

const arms = Object.fromEntries(Object.entries(ARMS).map(([key, outer]) => [key, ends(key, outer)]));
write(new URL('../client/hero/arms.json', import.meta.url), `${JSON.stringify(arms)}\n`);
