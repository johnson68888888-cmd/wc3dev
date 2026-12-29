// Bake each deciduous species in one draw per grove with a single shared cutout atlas across distance levels.
import { existsSync, mkdirSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import { destination, emit, geom, parse } from '../../../experiments/godot-siege/baker.mjs';
import { build, sided } from './trees-crown.mjs';
import { save } from './trees-pixels.mjs';

export const kinds = [
  { name: 'oak', height: 5.7, diameter: 6, foliage: [-1, 1, 0, 6] },
  { name: 'birch', height: 6.08, diameter: 4.2, foliage: [0, 1, -1, 28] },
];
export const limits = [1900, 1250, 600];
const dst = 'native/bastion/out/data/';

export async function tree(kind) {
  const folder = `art/terrain/${kind.name}/`;
  const { parts } = await parse(read(`${folder}source.glb`));
  const guide = JSON.parse(read(`${folder}crown.json`));
  return build(parts[0], folder, kind, guide);
}

export async function trees() {
  mkdirSync(dst, { recursive: true });
  destination(dst);
  for (const kind of kinds) {
    const { levels, atlas } = await tree(kind);
    for (const [i, part] of levels.entries()) {
      if (part.geometry.index.count > limits[i] * 3) throw Error(`${kind.name} LOD ${i} over budget`);
      emit(kind.name + i, sided(part, i), null, 0);
    }
    save(`${dst + kind.name}.png`, atlas, 1024);
  }
}

/** Bake the trees alone into a finished set of meshes. */
export async function plant() {
  await trees();
  const file = `${dst}geometry.json`;
  const present = existsSync(file) ? JSON.parse(read(file)) : {};
  write(file, JSON.stringify({ ...present, ...geom }));
}

if (import.meta.main) await plant();
