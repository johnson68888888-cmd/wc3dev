// Reuse the complete colour, normal and surface maps in the foreground GLBs. Part boundaries match their UVs.
import { readFileSync as read } from 'node:fs';
import { priest, stain } from './gloves.mjs';
import { decode, save } from './trees-pixels.mjs';

function images(path) {
  const b = read(path);
  const length = b.readUInt32LE(12);
  const glb = JSON.parse(b.subarray(20, 20 + length));
  const data = (slot) => {
    const picture = glb.images[glb.textures[slot.index].source];
    const view = glb.bufferViews[picture.bufferView];
    const start = 28 + length + (view.byteOffset ?? 0);
    return b.subarray(start, start + view.byteLength);
  };
  const { normalTexture, pbrMetallicRoughness: pbr } = glb.materials[glb.meshes[0].primitives[0].material];
  return { '': data(pbr.baseColorTexture), '-n': data(normalTexture), '-orm': data(pbr.metallicRoughnessTexture) };
}

const clamp = (v) => Math.max(0, Math.min(1, v));

function roughness(id) {
  if (['fang', 'shield', 'claw', 'scepter'].includes(id)) return 0.42;
  if (['beam', 'rifle', 'crossbow', 'staff', 'cannon'].includes(id)) return 0.62;
  if (['ram', 'sniper', 'bloat', 'runner', 'spitter', 'ranger-unit'].includes(id)) return 0.65;
  return 0.54;
}

function resolution(side, tail, wide) {
  if (tail === '') return side;
  if (tail === '-n') return Math.min(side, wide ? 1536 : 1024);
  return Math.min(side, wide ? 1024 : 768);
}

// Preserve local wear in the source. Skin, bark and sacking keep a broader lobe than exposed iron.
function surface(buffer, source, side, id) {
  const floor = roughness(id);
  const pigment = id === 'beam' ? decode(source[''], side) : null;
  for (let i = 0; i < buffer.length; i += 4) {
    let metal = buffer[i + 2] / 255;
    let rough = buffer[i + 1] / 255;
    if (pigment) {
      // Pale splinters can match the bands in hue. Use the original roughness to separate the two.
      const iron = clamp((pigment[i + 2] - 0.42 * pigment[i]) / 24);
      metal = Math.max(metal, iron * 0.66 * clamp((0.66 - rough) * 5.5));
    }
    if (id === 'bloat') metal *= 0.14;
    const dry = floor + clamp((rough - 0.48) * 1.55) * (0.93 - floor);
    const forged = Math.max(0.32, rough * 0.91);
    rough = dry + (forged - dry) * clamp(metal * 1.45);
    buffer[i + 1] = Math.round(255 * rough);
    buffer[i + 2] = Math.round(255 * metal);
  }
}

// The cage, crossed chains and shackles share the same source material as the skin and tabard.
// Preserve the worn edges and oxide in the mask. Use the same UVs on all three channels.
export const irons = 'art/units/ram/detail/iron.png';
function armour(pixels, side, tail) {
  if (tail === '-n') return;
  const mask = decode(read(irons), side);
  const base = [66, 56, 51];
  const tint = [-4, 0, 4];
  for (let i = 0; i < pixels.length; i += 4) {
    const w = mask[i] / 255;
    if (!w) continue;
    if (tail === '-orm') {
      const rough = pixels[i + 1] / 255;
      const forged = 0.485 + (rough - 0.73) * 1.18 - (w - 0.82) * 0.33;
      pixels[i + 1] = Math.round(255 * clamp(rough + w * (forged - rough)));
      pixels[i + 2] = Math.max(pixels[i + 2], Math.round(255 * w * 0.62));
    } else {
      for (let j = 0; j < 3; j++) {
        const color = pixels[i + j];
        const wear = tint[j] + 0.12 * (color - base[j]);
        pixels[i + j] = Math.round(Math.max(0, Math.min(255, color + w * wear)));
      }
    }
  }
}

function pack(maps, files, tail, packed, size, width) {
  for (const [index, map] of maps.entries()) {
    const dimension = index === 0 ? size : width - size;
    const pixels = decode(map[tail], dimension);
    const id = files[index].split('/').at(-3);
    if (tail === '-orm') surface(pixels, map, dimension, id);
    if (id === 'ram') armour(pixels, dimension, tail);
    const x = index ? size : 0;
    const y0 = index === 2 ? dimension : 0;
    for (let y = 0; y < dimension; y++) {
      const from = y * dimension * 4;
      pixels.copy(packed, 4 * ((y0 + y) * width + x), from, from + dimension * 4);
    }
  }
}

// One large body square, with the loose weapon and shield in two smaller slots at the right.
export function finish(files, target, side = 2048, wide = false) {
  const maps = files.map(images);
  for (const tail of ['', '-n', '-orm']) {
    const size = resolution(side, tail, wide);
    const width = maps.length === 1 ? size : size + (wide ? size : size / 2);
    const packed = Buffer.alloc(width * size * 4);
    pack(maps, files, tail, packed, size, width);
    if (maps.length === 2 && !wide) {
      // Extend just the right-hand slot down through the unused shield corner for the last mip levels.
      for (let y = size / 2; y < size; y++) {
        const a = 4 * ((y - size / 2) * width + size);
        packed.copyWithin(4 * (y * width + size), a, a + size * 2);
      }
      if (files[0].split('/').at(-3) === 'priest')
        stain('priest' + tail, packed, size / 2, priest, width, 4 * ((width * size) / 2 + size));
    }
    save(target + tail + '.png', packed, width, size);
  }
}
