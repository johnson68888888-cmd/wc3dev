// A canyon model's coarse twin casts the shadow in place of the full mesh, follows its bones through a clone, and only
// the wolf gets a hidden distant body.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { type Group, Mesh, SkinnedMesh, Texture } from 'three/webgpu';
import { expect, test, vi } from 'vitest';

// the game fetches `.lod` files by URL; in Node the URL is the file's path
vi.stubGlobal('fetch', async (url: string) => ({ arrayBuffer: async () => Uint8Array.from(readFileSync(url)).buffer }));
const { coarseTwins, FAR_BODY, heavyMeshes, swapBodies } = await import('./canyon-lod.ts');
const { SHADOW_LAYER } = await import('@wc3dev/render');

async function load(key: string, catalogue = 'canyon'): Promise<Group> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'KHR_texture_basisu', loadTexture: () => Promise.resolve(new Texture()) }));
  const bytes = readFileSync(new URL(`../assets/${catalogue}/${key}.glb`, import.meta.url));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}
const named = (root: Group, name: string): Mesh[] => {
  const out: Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh && o.name === name) out.push(o);
  });
  return out;
};

test('a hired dwarf keeps its full body on screen and casts its shadow from the coarse twin', async () => {
  const root = await load('hammer-guard');
  await coarseTwins(root, 'hammer-guard');
  const [body] = heavyMeshes(root);
  const [caster] = named(root, 'coarse-shadow');
  expect(body.castShadow).toBe(false);
  expect(caster.castShadow).toBe(true);
  expect(caster.layers.mask).toBe(1 << SHADOW_LAYER);
  expect(caster.geometry.attributes.position).toBe(body.geometry.attributes.position);
  expect(caster.geometry.index?.count).toBeLessThan((body.geometry.index?.count ?? 0) / 10);
  expect(named(root, FAR_BODY)).toHaveLength(0);
  const copy = clone(root) as Group;
  const [b, c] = [heavyMeshes(copy)[0], named(copy, 'coarse-shadow')[0]];
  expect(b).toBeInstanceOf(SkinnedMesh);
  expect((c as SkinnedMesh).skeleton.bones[0]).toBe((b as SkinnedMesh).skeleton.bones[0]);
});

test('a wolf also carries a hidden coarse body for the distance', async () => {
  const root = await load('wolf');
  await coarseTwins(root, 'wolf');
  const [far] = named(root, FAR_BODY);
  expect(far.visible).toBe(false);
  expect(far.castShadow).toBe(false);
  expect(far.layers.mask).toBe(1);
});

test.each(['N02', 'N01', 'M33', 'K24', 'V12', 'V13', 'R01'])('%s shares its bones at panorama zoom', async (key) => {
  const root = await load(key, 'calamity');
  await coarseTwins(root, key, fileURLToPath(new URL(`../assets/calamity/${key}.lod`, import.meta.url)), true);
  const copy = clone(root) as Group;
  const [near] = heavyMeshes(copy);
  const [far] = named(copy, FAR_BODY);
  expect(far).toBeInstanceOf(SkinnedMesh);
  expect(far.layers.isEnabled(0)).toBe(true);
  expect(far.geometry.index?.count).toBeLessThan((near.geometry.index?.count ?? 0) / 4);
  expect((far as SkinnedMesh).skeleton.bones[0]).toBe((near as SkinnedMesh).skeleton.bones[0]);
  swapBodies([near], [far], true);
  expect([near.visible, far.visible]).toEqual([false, true]);
});

test('from afar a model gives way to its distant body, and one without any stays on screen', () => {
  const [near, far] = [new Mesh(), new Mesh()];
  swapBodies([near], [far], true);
  expect([near.visible, far.visible]).toEqual([false, true]);
  swapBodies([near], [far], false);
  expect([near.visible, far.visible]).toEqual([true, false]);
  swapBodies([near], [], true);
  expect(near.visible).toBe(true);
});
