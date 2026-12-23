// Coarse shadow indices address each optimized mesh. The wolf also uses its index for its visible far body.
import { existsSync, readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Texture } from 'three/webgpu';
import { expect, test } from 'vitest';
import { heavyMeshes } from '../caldera/canyon-lod.ts';
import { CALDERA } from '../data/caldera.ts';
import { isCourtSite } from '../data/court-wild.ts';
import { HIRES, OUTPOSTS, SITE_PARTS, WILDLIFE, woodlandModel } from '../data/frontier.ts';
import { THORNWOOD_MODELS } from '../data/thornwood-lab.ts';
import { UDEF } from '../data/units.ts';

const canyon = new URL('../assets/canyon/', import.meta.url);
const forest = new URL('thornwood/', import.meta.url);
const stag = new URL('../assets/thornwood/', import.meta.url);
const parts = Object.values(SITE_PARTS).flatMap((list) => list.map(([key]) => key));
const FIELD = [
  ...HIRES.filter((k) => !UDEF[k].guest),
  ...Object.keys(WILDLIFE),
  CALDERA,
  'magma-colossus',
  ...Object.keys(OUTPOSTS),
  ...parts,
];

async function decode(key: string, dir: URL) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'KHR_texture_basisu', loadTexture: () => Promise.resolve(new Texture()) }));
  return loader.parseAsync(Uint8Array.from(readFileSync(new URL(`${key}.glb`, dir))).buffer, '');
}

const groups = [
  ...[...new Set(FIELD)].filter((k) => !woodlandModel(k) && !isCourtSite(k)).map((key) => ({ key, dir: canyon })),
  ...THORNWOOD_MODELS.map(({ model: key }) => ({ key, dir: existsSync(new URL(`${key}.glb`, stag)) ? stag : forest })),
];
test.each(groups)('$key has valid shadow indices within its detail budget', async ({ key, dir }) => {
  const file = new URL(`${key}.lod`, dir);
  expect(existsSync(file)).toBe(true);
  const bytes = readFileSync(file);
  const count = bytes.readUInt32LE(0);
  expect(count % 3).toBe(0);
  await MeshoptDecoder.ready;
  const index = new Uint32Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, 4, new Uint8Array(bytes.subarray(4)));
  const { scene } = await decode(key, dir);
  const [body] = heavyMeshes(scene);
  const full = body.geometry.index?.count ?? 0;
  expect(count).toBeGreaterThan(full * 0.02);
  if (key === 'wolf') {
    expect(count / 3).toBeGreaterThan(3500);
    expect(count / 3).toBeLessThanOrEqual(3900);
  } else expect(count).toBeLessThan(full * 0.1);
  expect(Math.max(...index)).toBeLessThan(body.geometry.attributes.position.count);
});
