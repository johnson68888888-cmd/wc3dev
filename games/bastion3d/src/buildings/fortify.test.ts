// Verify the shipped Tripo components, including distant indices and shadow proxies, without a GPU.
import { readFileSync } from 'node:fs';
import type { ModelPart } from '@wc3dev/render';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Box3, BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { CITY_SCALE, STUDY_FINISH } from '../data/building-study.ts';
import { COAST_GUN as gun } from '../data/shots.ts';
import { buildingDetail, buildingDistance, buildingGeometry, decodeLevels } from './building-lod.ts';
import { fitPort } from './dock-fit.ts';
import { assembleCity, cityPart } from './fortify.ts';

async function packed(key: string) {
  const file = (ext: string) =>
    Uint8Array.from(readFileSync(new URL(`../assets/buildings/${key}.${ext}`, import.meta.url))).buffer;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const mat = new MeshBasicMaterial();
  loader.register(() => ({ name: 'mesh-only', loadMaterial: async () => mat }));
  const { scene } = await loader.parseAsync(file('glb'), '');
  scene.updateMatrixWorld(true);
  const mesh = scene.getObjectByProperty('isMesh', true);
  if (!(mesh instanceof Mesh)) throw Error('Missing building mesh');
  const geo = new BufferGeometry();
  const p = mesh.geometry.getAttribute('position');
  const pos = new Float32BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) pos.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i));
  geo.setAttribute('position', pos).setIndex(mesh.geometry.index).applyMatrix4(mesh.matrixWorld);
  geo.translate(0, STUDY_FINISH.bury, 0);
  const lod = await decodeLevels(file('lod'));
  return { geo, lod, mat };
}
async function part(key: 'cc' | 'cc2' | 'cc3'): Promise<ModelPart> {
  const { geo, lod, mat } = await packed(key);
  if (key === 'cc') return { ...buildingGeometry(geo.scale(CITY_SCALE, CITY_SCALE, CITY_SCALE), lod), mat };
  return { ...cityPart(key, geo, lod), mat };
}

function bounds(geo?: BufferGeometry): Box3 {
  if (!geo?.index) throw Error('Missing building indices');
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

test('a distant spike line switches indices once and restores its close mesh', async () => {
  const { geo, lod } = await packed('spike');
  const { shadow } = buildingGeometry(geo, lod);
  const high = geo.index;
  const cast = shadow.index;
  buildingDistance(100, 1);
  expect(geo.index).toBe(high);
  buildingDistance(180, 1);
  expect(geo.index?.array).toBe(lod.low);
  buildingDetail({ lod: 1 });
  buildingDistance(100, 1);
  expect(geo.index?.array).toBe(lod.low);
  buildingDistance(38, 1);
  expect(geo.index).toBe(high);
  expect(shadow.index).toBe(cast);
});

test('the battery clears the hull, stands on land and can recoil in every direction', async () => {
  const [port, flag, post, barrel] = await Promise.all(
    ['dock', 'mast', 'quay', 'gun'].map(async (key) => {
      const { geo } = await packed(key);
      fitPort(key, geo);
      return geo;
    }),
  );
  const base = bounds(port);
  const mast = bounds(flag);
  const pier = bounds(post);
  const cannon = bounds(barrel);
  for (const box of [base, mast, pier]) {
    expect(Math.max(box.max.x, box.max.z, -box.min.x, -box.min.z)).toBeLessThanOrEqual(1.5);
  }
  expect(pier.min.y).toBeLessThanOrEqual(0);
  expect(pier.max.y).toBeCloseTo(gun.deck + cannon.min.y, 1);
  expect(mast.max.y).toBeGreaterThan(Math.max(base.max.y, pier.max.y));
  expect(gun.deck + cannon.max.y).toBeGreaterThan(mast.max.y);
  const p = barrel.getAttribute('position');
  let radius = 0;
  for (let i = 0; i < p.count; i++)
    for (const recoil of [0, gun.kick]) {
      radius = Math.max(radius, Math.hypot(p.getX(i), p.getZ(i) - recoil));
    }
  expect(radius + Math.max(Math.abs(gun.x), Math.abs(gun.z))).toBeLessThan(1.5);
  const q = post.getAttribute('position');
  let foot = 0;
  let upper = radius;
  for (let i = 0; i < q.count; i++) {
    const r = Math.hypot(q.getX(i) - gun.x, q.getZ(i) - gun.z);
    if (q.getY(i) < 0.91) foot = Math.max(foot, r);
    upper = Math.max(upper, r);
  }
  const d = port.getAttribute('position');
  let clearance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < d.count; i++) {
    const dist = Math.hypot(d.getX(i) - gun.x, d.getZ(i) - gun.z);
    clearance = Math.min(clearance, dist - (d.getY(i) < 0.91 ? foot : upper));
  }
  expect(clearance).toBeGreaterThan(0.02);
});
