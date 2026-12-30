// The small portraits of the factions' fighters, cut from the approved pictures onto the ground colour of their side:
// one sheet of 4 × 2 cells, art/factions/portraits.webp. Run it again when a reference picture changes.
import { sharp } from '../../../../games/bastion3d/tools/characters/deps.mjs';

const CELL = 288;
/** Middle and side of the square that is shown, in shares of the picture's height. In the order of the unit rows. */
const FRAMES = {
  'sky-sentry': [0.375, 0.245, 0.46],
  'sky-marksman': [0.375, 0.2, 0.4],
  'arcane-apprentice': [0.375, 0.175, 0.35],
  'arcane-sentinel': [0.375, 0.235, 0.47],
  'calamity-bonebearer': [0.375, 0.24, 0.46],
  'calamity-fallen': [0.375, 0.215, 0.43],
  'calamity-broodling': [0.5, 0.475, 0.94],
  'calamity-husk': [0.375, 0.26, 0.5],
};
/** Middle and rim of the ground, as in the sheets of the machines, the mages and the widow's servants. */
const GROUND = {
  sky: [
    [40, 58, 84],
    [13, 20, 33],
  ],
  arcane: [
    [58, 42, 88],
    [20, 14, 34],
  ],
  calamity: [
    [66, 16, 26],
    [22, 7, 12],
  ],
};
/** Patches of the floor that the figure shuts in, in shares of the cell. */
const HOLES = {
  'calamity-bonebearer': [
    [0.33, 0.78],
    [0.675, 0.785],
    [0.375, 0.325],
    [0.33, 0.18],
    [0.63, 0.33],
    [0.65, 0.17],
    [0.345, 0.63],
  ],
  'calamity-broodling': [
    [0.55, 0.725],
    [0.46, 0.73],
  ],
};
const WORK = CELL * 3;
const near = (a, i, b, j) => Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1], a[i + 2] - b[j + 2]);
const step = (lo, hi, v) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));

/** How much of every pixel belongs to the figure. The grey studio wall is whatever joins the rim in small steps. */
function figure(px, n, holes) {
  const out = new Float32Array(n * n).fill(1);
  const queue = [];
  const take = (k) => {
    if (out[k] === 0) return;
    out[k] = 0;
    queue.push(k);
  };
  const grey = (k) =>
    Math.max(px[3 * k], px[3 * k + 1], px[3 * k + 2]) - Math.min(px[3 * k], px[3 * k + 1], px[3 * k + 2]);
  const wall = [0, 3 * (n - 1)].map((o) => [px[o], px[o + 1], px[o + 2]]);
  // Where a patch of floor is named, its shadow goes too.
  const dark = holes.length ? 105 : 62;
  const like = (k) => grey(k) < 14 && Math.min(...wall.map((w) => near(px, 3 * k, w, 0))) < dark;
  const rim = Array.from({ length: n }, (_, i) => [i, i * n, i * n + n - 1, n * n - 1 - i]).flat();
  for (const k of rim.filter(like)) take(k);
  for (const [x, y] of holes) take(Math.round(y * n) * n + Math.round(x * n));
  while (queue.length) {
    const k = queue.pop();
    const [x, y] = [k % n, (k / n) | 0];
    const beside = [x + 1 < n && k + 1, x > 0 && k - 1, y + 1 < n && k + n, y > 0 && k - n].filter((j) => j !== false);
    for (const j of beside) if (like(j) && near(px, 3 * k, px, 3 * j) < 7) take(j);
  }
  return out;
}
async function cell(id) {
  const file = `art/factions/${id}/reference.jpeg`;
  const { height: h, width: w } = await sharp(file).metadata();
  const [cx, cy, size] = FRAMES[id].map((v) => Math.round(v * h));
  const left = Math.max(0, cx - (size >> 1));
  const side = Math.min(size, w - left, h);
  const box = { left, top: Math.max(0, cy - (size >> 1)), width: side, height: side };
  const px = await sharp(file).extract(box).resize(WORK, WORK).removeAlpha().raw().toBuffer();
  const mask = Buffer.from(figure(px, WORK, HOLES[id] ?? []).map((v) => 255 * v));
  const soft = await sharp(mask, { raw: { width: WORK, height: WORK, channels: 1 } })
    .blur(1.6)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const [inner, rim] = GROUND[id.split('-')[0]];
  for (let k = 0; k < WORK * WORK; k++) {
    // The soft edge is drawn in by a pixel, so that no grey seam of the wall stays.
    const a = step(0.5, 0.95, soft[k] / 255);
    const far = Math.min(1, Math.hypot((k % WORK) / WORK - 0.5, k / WORK / WORK - 0.45) * 1.5);
    for (let c = 0; c < 3; c++) px[3 * k + c] = a * px[3 * k + c] + (1 - a) * (inner[c] + far * (rim[c] - inner[c]));
  }
  return sharp(px, { raw: { width: WORK, height: WORK, channels: 3 } })
    .resize(CELL, CELL)
    .png()
    .toBuffer();
}
const cells = await Promise.all(Object.keys(FRAMES).map(cell));
await sharp({ create: { width: 4 * CELL, height: 2 * CELL, channels: 3, background: '#000' } })
  .composite(cells.map((input, i) => ({ input, left: (i % 4) * CELL, top: (i >> 2) * CELL })))
  .webp({ quality: 92 })
  .toFile('art/factions/portraits.webp');
