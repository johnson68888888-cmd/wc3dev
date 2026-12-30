// A small strip along the right of each existing atlas. Machining lines displace the normal;
// grime raises roughness in recesses and polished edges keep the iron response.
import { load, save } from './trees-pixels.mjs';

const clamp = (x) => Math.max(0, Math.min(1, x));
const byte = (x) => Math.round(255 * clamp(x));
const grain = (x, y) => {
  let v = Math.imul(x, 30451) ^ Math.imul(y, 16777619);
  v = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
  return ((v ^ (v >>> 16)) & 65535) / 65535 - 0.5;
};
function stain(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(mix(grain(i, j), grain(i + 1, j), x - i), mix(grain(i, j + 1), grain(i + 1, j + 1), x - i), y - j);
}
function swatch(side) {
  const n = side / 8;
  const count = n * n;
  const layers = { '': Buffer.alloc(count * 4), '-n': Buffer.alloc(count * 4), '-orm': Buffer.alloc(count * 4) };
  const heights = new Float32Array(count);
  for (let j = 0; j < count; j++) {
    const x = j % n;
    const y = Math.floor(j / n);
    const u = (x + 0.5) / n - 0.5;
    const v = (y + 0.5) / n - 0.5;
    const r = Math.hypot(u, v);
    const recess = Math.max(0, 1 - Math.abs(r - 0.362) * 72);
    const lip = Math.max(0, 1 - Math.abs(r - 0.339) * 92);
    const grainy = grain(x, y);
    const ground = stain(66 * u, 19 * v) * 0.55 + stain(11 * u, 11 * v) + stain(5 * u, 5 * v) * 0.7;
    const oxide = clamp((ground - 0.12) * 2.7 + 0.62 * recess + grainy * 0.22);
    const lathe = Math.sin(387 * r + stain(19 * u, 19 * v));
    heights[j] = 0.18 * grainy + 0.21 * ground - 0.57 * recess + 0.21 * lip + 0.052 * lathe;
    const light = 0.315 + grainy * 0.094 + lathe * 0.014 + 0.1 * ground - 0.13 * recess + 0.1 * lip;
    layers[''].set(
      [byte(light + 0.085 * oxide), byte(light - 0.02 * oxide), byte(light + 0.012 - 0.093 * oxide), 255],
      4 * j,
    );
    const rough = 0.5 + oxide * 0.24 + grainy * 0.11 + recess * 0.17 - lip * 0.16;
    layers['-orm'].set([255, byte(rough), byte(0.79 - 0.56 * oxide), 255], 4 * j);
  }
  for (let j = 0; j < count; j++) {
    const x = j % n;
    const y = Math.floor(j / n);
    const dx = x > 0 && x < n - 1 ? heights[j - 1] - heights[j + 1] : 0;
    const dy = y > 0 && y < n - 1 ? heights[j - n] - heights[j + n] : 0;
    const scale = 0.5 / Math.hypot(dx, dy, 2);
    layers['-n'].set([byte(0.5 + dx * scale), byte(0.5 + dy * scale), byte(0.5 + 2 * scale), 255], 4 * j);
  }
  return layers;
}

const tiles = new Map();
export function panel(file, tail, out, side) {
  if (!tiles.has(side)) tiles.set(side, swatch(side));
  const original = load(file, side);
  const data = tiles.get(side)[tail];
  const rim = side / 8;
  const width = side + rim;
  const dest = Buffer.alloc(width * side * 4);
  for (let y = 0; y < side; y++) {
    const row = y * width * 4;
    original.copy(dest, row, y * side * 4, (y + 1) * side * 4);
    const line = (y + rim / 2) % rim;
    data.copy(dest, row + side * 4, line * rim * 4, (line + 1) * rim * 4);
  }
  save(out, dest, width, side);
}
