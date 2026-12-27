// Every extra gear must still match one moving piece after a repack, including after the model is cloned.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Mesh, Texture } from 'three/webgpu';
import { expect, test } from 'vitest';
import { heavyMeshes } from '../caldera/canyon-lod.ts';
import { MECH_TABLE } from '../data/sky-grid.ts';
import { installGears, machineIndex, readGears } from './gear-lod.ts';

const file = (name: string): ArrayBuffer =>
  Uint8Array.from(readFileSync(new URL(`../assets/sky/${name}`, import.meta.url))).buffer;
test('far mechanisms retain each joint on its own vertices', async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'KHR_texture_basisu', loadTexture: () => Promise.resolve(new Texture()) }));
  const parts = await readGears(file('gear.lod'));
  const used = new Set();
  let count = 0;
  let after = 0;
  for (const {
    mech: { id },
  } of Object.values(MECH_TABLE)) {
    const { scene } = await loader.parseAsync(file(`${id}.glb`), '');
    const main = heavyMeshes(scene)[0].geometry;
    installGears(scene, id, parts);
    scene.clone().traverse((m) => {
      if (!(m instanceof Mesh)) return;
      const geo = m.geometry;
      const idx = machineIndex(geo);
      const full = geo.index.count;
      if (geo === main || full < 640 * 3) {
        expect(idx).toBeUndefined();
        return;
      }
      if (!idx) throw Error(`Missing indices for ${id} ${m.name}`);
      expect(idx.count).toBeGreaterThan(0);
      expect(idx.count % 3).toBe(0);
      expect(idx.count).toBeLessThan(full);
      expect(Math.max(...idx.array)).toBeLessThan(geo.attributes.position.count);
      used.add(idx);
      count += full;
      after += idx.count;
    });
  }
  expect(used.size).toBe(parts.size);
  expect(after).toBeLessThan(count / 4);
});
