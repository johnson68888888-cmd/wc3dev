// Share the projected colour and roughness tiles between the original packs and the Mixamo attachments.
import fs from 'node:fs';
import path from 'node:path';
import { sharp } from './deps.mjs';
import { sizeFor } from './profiles.mjs';

const dir = path.resolve(process.argv[2]);
export const file = (id, f) => path.join(dir, id, f);
export function read(id, f) {
  return fs.readFileSync(file(id, f));
}
async function bake(id) {
  const size = sizeFor(id);
  const raw = { width: size, height: size, channels: 3 };
  const color = read(id, 'color.bin');
  const detail = read(id, 'relief.bin');
  const mr = read(id, 'mr.bin');
  if (color.length !== size * size * 3 || detail.length !== size * size || mr.length !== color.length)
    throw Error(`Wrong texture size ${id}`);
  const soft = await sharp(detail, { raw: { ...raw, channels: 1 } })
    .blur(5)
    .greyscale()
    .raw()
    .toBuffer();
  for (let i = 0; i < detail.length; i++) {
    const gain = 1 + Math.max(-0.23, Math.min(0.23, (detail[i] - soft[i]) * 0.004));
    for (let c = 0; c < 3; c++) color[3 * i + c] = Math.min(255, Math.round(color[3 * i + c] * gain));
  }
  // Pack fine relief into the unused red channel. Keep the large shapes in the mesh normals.
  if (['16C', '17B', '18C', '19C', 'E7', 'E8'].includes(id)) {
    for (let i = 0; i < detail.length; i++) {
      mr[3 * i] = Math.max(0, Math.min(255, Math.round(128 + 2.1 * (detail[i] - soft[i]))));
    }
  }
  const rgb = await sharp(color, { raw })
    .modulate({ brightness: 1.11, saturation: 1.09 })
    .sharpen({ sigma: 1, m1: 0.86, m2: 1.32 })
    .raw()
    .toBuffer();
  return { rgb, mr, raw };
}
export async function atlas(id, keys) {
  const width = sizeFor(id) + (keys.length > 1 ? 768 : 0);
  const height = sizeFor(id);
  const ornate = ['16C', '17B', '18C', '19C'].includes(id);
  const base = [];
  const orm = [];
  const coords = [];
  for (const [i, key] of keys.entries()) {
    const { rgb, mr, raw } = await bake(key);
    const left = i === 0 ? 0 : height;
    const top = i === 2 ? 768 : 0;
    const layout = { left, top, raw };
    base.push({ ...layout, input: rgb });
    orm.push({ ...layout, input: mr });
    coords.push(([u, v]) => [(left + u * raw.width) / width, (top + (1 - v) * raw.height) / height]);
  }
  const image = (layers) =>
    sharp({ create: { width, height, channels: 3, background: '#000' } })
      .composite(layers)
      .removeAlpha();
  return {
    coords,
    rgb: await image(base)
      .webp({ quality: ornate ? 94 : 90 })
      .toBuffer(),
    mr: await sharp(await image(orm).png().toBuffer())
      .resize({ width: Math.floor(width * (ornate ? 0.75 : 0.5)) })
      .webp({ quality: ornate ? 89 : 79 })
      .toBuffer(),
  };
}
