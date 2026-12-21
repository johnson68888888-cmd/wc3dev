// Every Iron Canyon actor and building on the field has a coarse index that fits the mesh the game twins.
import { existsSync, readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Texture } from 'three/webgpu';
import { expect, test } from 'vitest';
import { heavyMeshes } from '../caldera/canyon-lod.ts';
import { CALDERA } from '../data/caldera.ts';
import { HIRES, OUTPOSTS, SITE_PARTS, WILDLIFE } from '../data/frontier.ts';

const dir = new URL('../assets/canyon/', import.meta.url);
const parts = Object.values(SITE_PARTS).flatMap((list) => list.map(([key]) => key));
const FIELD = [...HIRES, ...Object.keys(WILDLIFE), CALDERA, 'magma-colossus', ...Object.keys(OUTPOSTS), ...parts];

async function decode(key: string) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'KHR_texture_basisu', loadTexture: () => Promise.resolve(new Texture()) }));
  return loader.parseAsync(Uint8Array.from(readFileSync(new URL(`${key}.glb`, dir))).buffer, '');
}

test.each([...new Set(FIELD)])('%s has a coarse index of 2–10 % of its heaviest mesh', async (key) => {
  const file = new URL(`${key}.lod`, dir);
  expect(existsSync(file)).toBe(true);
  const bytes = readFileSync(file);
  const count = bytes.readUInt32LE(0);
  expect(count % 3).toBe(0);
  await MeshoptDecoder.ready;
  const index = new Uint32Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, 4, new Uint8Array(bytes.subarray(4)));
  const { scene } = await decode(key);
  const [body] = heavyMeshes(scene);
  const full = body.geometry.index?.count ?? 0;
  expect(count).toBeGreaterThan(full * 0.02);
  expect(count).toBeLessThan(full * 0.1);
  expect(Math.max(...index)).toBeLessThan(body.geometry.attributes.position.count);
});
