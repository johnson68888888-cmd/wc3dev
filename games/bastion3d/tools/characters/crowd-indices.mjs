// After repacking a crowd or soldier GLB, refresh its coarse index buffer (distant LOD and shadow caster).
// All vertex channels stay in the GLB.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { req } from './deps.mjs';

import { primitiveIndex } from './neutral-index.mjs';

const { MeshoptDecoder } = req('meshoptimizer');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const ZOMBIES = ['walker-a', 'walker-b', 'camp-leader', 'bloat', 'ram', 'spitter', 'witch', 'runner', 'elite'];
const SOLDIERS = ['firebearer', 'guardsman', 'mortar', 'priest', 'ranger-unit', 'sniper'];
const common = ['walker-a', 'walker-b', 'runner', 'fatty'];
// Many buffers here are smaller than one request header. The crowd shares one directory of index lists.
const entries = [];
const massOnly = process.argv.includes('--mass-only');
for (const name of massOnly ? [...common, ...SOLDIERS] : [...ZOMBIES, 'fatty', 'champion', 'breaker', ...SOLDIERS]) {
  const base = fileURLToPath(new URL(`../../src/assets/models/${name}`, import.meta.url));
  const doc = await io.read(`${base}.glb`);
  const p = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  if (!massOnly) simplify(p, base, 1250, 0.025);
  if (common.includes(name)) {
    add(p, name, 'mass', 440, 0.055);
    add(p, name, 'horizon', 246, 0.08);
  }
  if (SOLDIERS.includes(name)) {
    add(p, name, 'mass', 540, 0.045);
    add(p, name, 'horizon', 292, 0.07);
    add(p, name, 'shadow', 120, 0.16);
  }
}

const hires = [
  'canyon/hammer-guard',
  'canyon/dwarf-gunner',
  'canyon/dwarf-mortar',
  'thornwood/woodland-pikeman',
  'thornwood/net-hunter',
];
for (const model of hires) {
  const base = fileURLToPath(new URL(`../../src/assets/${model}`, import.meta.url));
  const doc = await io.read(`${base}.glb`);
  const parts = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives());
  if (parts.length !== 2) throw Error(`Expected one body and one weapon for ${model}`);
  for (const p of parts) {
    const body = !!p.getAttribute('JOINTS_0');
    const name = model.split('/')[1];
    if (body) {
      add(p, name, 'mass', 540, 0.06);
      add(p, name, 'horizon', 292, 0.08);
      add(p, name, 'shadow', 120, 0.16);
    } else {
      add(p, name, 'prop', 260, 0.08);
      add(p, name, 'hand', 108, 0.16);
    }
  }
}

fs.writeFileSync(new URL('../../src/assets/models/formations.lod', import.meta.url), Buffer.concat(entries));

function add(p, model, level, goal, tolerance) {
  const key = `${model}-${level}`;
  const name = Buffer.from(key);
  const bytes = primitiveIndex(p, goal, key, tolerance);
  const header = Buffer.alloc(3);
  header.writeUInt8(name.length);
  header.writeUInt16LE(bytes.length, 1);
  entries.push(header, name, bytes);
  console.log(key, bytes.readUInt32LE(0) / 3);
}

function simplify(p, base, goal, tolerance) {
  const bytes = primitiveIndex(p, goal, base, tolerance);
  fs.writeFileSync(`${base}.lod`, bytes);
  console.log(base, bytes.readUInt32LE(0) / 3);
}
