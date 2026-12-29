// Recover real leaf edges from outward-facing sprays in the reference and transfer the model's foliage colours.
import { load } from './trees-pixels.mjs';

const side = 256;
const width = 1024;
const atlasRow = 512;
const sprays = 8;
const background = 143;
const radius = 117;

function sprig(photo, tip, angle, reach, pixels, gain) {
  const [x, y, ex, ey, spread] = tip;
  const length = Math.hypot(ex - x, ey - y);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let i = 0; i < side * side; i++) {
    const dx = (i % side) - side / 2;
    const dy = Math.floor(i / side) - side / 2;
    const u = (dx * cos + dy * sin) / reach;
    const v = (dy * cos - dx * sin) / reach;
    const edge = (spread / length) * (1.08 - 0.22 * u) - Math.abs(v);
    if (u < -0.16 || u > 1 || edge < 0) continue;
    const a = Math.round(x + u * (ex - x) - v * (ey - y));
    const b = Math.round(y + u * (ey - y) + v * (ex - x));
    const p = (b * photo.width + a) * 4;
    const g = photo.data[p + 1];
    if (a < 0 || a >= photo.width || g > background || !g) continue;
    const blend = pixels[i] ? Math.min(1, edge * 7, (u + 0.16) * 4) : 1;
    const intensity = Math.min(g, 207 - g) * gain;
    pixels[i] += (intensity - pixels[i]) * blend;
  }
}

// Retain only the connected foliage around the attachment, even if a crop caught a neighbouring twig.
function attached(pixels) {
  const seen = new Uint8Array(pixels.length);
  const start = (side * side + side) / 2;
  const queue = [start];
  seen[start] = 1;
  for (const p of queue) {
    for (const d of [1, -1, side, -side]) {
      const q = p + d;
      if (!pixels[q] || seen[q]) continue;
      seen[q] = 1;
      queue.push(q);
    }
  }
  return seen;
}

export function leaves(folder, guide, atlas, colour) {
  const detail = 2;
  const photo = { data: load(`${folder}reference.jpeg`, guide.photoSize * detail), width: guide.photoSize * detail };
  for (let k = 0; k < 8; k++) {
    const pixels = new Float32Array(side * side);
    for (let j = 0; j < sprays; j++) {
      const tip = guide.tips[(5 * j + k) % guide.tips.length];
      const angle = (j * Math.PI * 2) / sprays + k * 1.6;
      const reach = radius * (1 - 0.23 * Math.sin(7 * k + j) ** 2);
      sprig(
        photo,
        tip.map((a) => a * detail),
        angle,
        reach,
        pixels,
        0.78 + j * 0.052,
      );
    }
    const mask = attached(pixels);
    const start = atlasRow * width + ((k % 4) + Math.floor(k / 4) * width) * side;
    for (let i = 0; i < pixels.length; i++) {
      const p = (start + Math.floor(i / side) * width + (i % side)) * 4;
      const light = mask[i] ? (pixels[i] / 69) * (0.93 + 0.025 * k) : 0.87;
      for (let c = 0; c < 3; c++) atlas[p + c] = Math.min(255, colour[c] * light);
      atlas[p + 3] = mask[i] * 255;
    }
  }
}
