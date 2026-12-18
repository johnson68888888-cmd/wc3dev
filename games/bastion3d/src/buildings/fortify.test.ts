// Verify the shipped Tripo components, including distant indices and shadow proxies, without a GPU.
import { readFileSync } from 'node:fs';
import type { ModelPart } from '@wc3dev/render';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Box3, BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { CITY_SCALE, STUDY_FINISH } from '../data/building-study.ts';
import { buildingDetail, buildingGeometry, decodeLevels } from './building-lod.ts';
import { assembleCity, cityPart } from './fortify.ts';

async function part(key: 'cc' | 'cc2' | 'cc3'): Promise<ModelPart> {
  const file = (ext: string) =>
    Uint8Array.from(readFileSync(new URL(`../assets/buildings/${key}.${ext}`, import.meta.url))).buffer;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const mat = new MeshBasicMaterial();
  loader.register(() => ({ name: 'mesh-only', loadMaterial: async () => mat }));
  const { scene } = await loader.parseAsync(file('glb'), '');
  scene.updateMatrixWorld(true);
  const mesh = scene.getObjectByProperty('isMesh', true);
  if (!(mesh instanceof Mesh)) throw Error('Missing city mesh');
  const geo = new BufferGeometry();
  const p = mesh.geometry.getAttribute('position');
  const pos = new Float32BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) pos.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i));
  geo.setAttribute('position', pos).setIndex(mesh.geometry.index).applyMatrix4(mesh.matrixWorld);
  geo.translate(0, STUDY_FINISH.bury, 0);
  const lod = decodeLevels(file('lod'));
  if (key === 'cc') return { ...buildingGeometry(geo.scale(CITY_SCALE, CITY_SCALE, CITY_SCALE), lod), mat };
  return { ...cityPart(key, geo, lod), mat };
}

function bounds(geo?: BufferGeometry): Box3 {
  if (!geo?.index) throw Error('Missing city indices');
  const p = geo.getAttribute('position');
  const box = new Box3();
  const v = new Vector3();
  for (const i of geo.index.array) box.expandByPoint(v.fromBufferAttribute(p, i));
  expect(box.isEmpty()).toBe(false);
  return box;
}

test('every upgrade keeps the same base and adds height in both LODs and the shadow', async () => {
  const keys = ['cc', 'cc2', 'cc3'] as const;
  const models = new Map<string, ModelPart[]>();
  for (const key of keys) models.set(key, [await part(key)]);
  assembleCity(models);
  for (const mode of ['near', 'far', 'shadow']) {
    buildingDetail({ lod: mode === 'far' ? 0 : 1 });
    let previous: ModelPart[] = [];
    let height = 0;
    for (const key of keys) {
      const parts = models.get(key) as ModelPart[];
      expect(parts.length).toBe(previous.length + 1);
      for (const [i, piece] of previous.entries()) expect(parts[i]).toBe(piece);
      const added = parts[previous.length];
      const box = bounds(mode === 'shadow' ? added.shadow : added.geo);
      expect(box.max.y, mode + key).toBeGreaterThan(height);
      if (height) expect(box.min.y).toBeGreaterThan(0);
      height = box.max.y;
      previous = parts;
    }
  }
});
