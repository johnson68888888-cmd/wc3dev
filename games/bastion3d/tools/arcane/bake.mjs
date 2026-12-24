// Bakes the arcane court's figures: a skeleton measured on each delivered body, its skin and cloth, authored clips and
// the weapon in its hand, as portable glTF.
// Usage (GLTF_TOOLS set): node tools/arcane/bake.mjs <delivery>/portable <output folder> [id...]
import path from 'node:path';
import { bakeCast } from '../tide/bake-cast.mjs';
import { CAST } from './cast.mjs';

const [from, to, ...only] = process.argv.slice(2);
await bakeCast(
  CAST.filter((a) => !only.length || only.includes(a.id)),
  { file: (id) => path.join(from, id, 'reduced.glb'), to },
);
