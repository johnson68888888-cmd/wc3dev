// Decode the selected study meshes once, keeping meshopt vertex order for the baked occlusion channel.

import type { ModelPart } from '@wc3dev/render';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { BASINS, type BasinKey, PIT_RIM } from '../data/building-flow.ts';
import type { StudyKey as BuildingKey } from '../data/building-study.ts';
import {
  BUILDING_ASSETS,
  BUILDING_SURFACES,
  CITY_SCALE,
  LANDMARK_FINISH,
  STUDY_FINISH,
} from '../data/building-study.ts';
import { UPG } from '../data/upgrades.ts';
import { buildingFinish } from './building-finish.ts';
import { buildingGeometry, decodeLevels } from './building-lod.ts';
import { assembleCity, cityPart } from './fortify.ts';
import { splitEngine } from './siege-parts.ts';

// Cut a wider passage inside the original end piers without changing the wall contacts.
function arch(geo: THREE.BufferGeometry): void {
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const d = Math.abs(x);
    const inner = Math.min(1, Math.max(0, (1.46 - d) / 0.92));
    p.setX(i, x + Math.sign(x) * 0.27 * Math.min(inner, d / 0.54));
    p.setY(i, y + 0.34 * inner * Math.max(0, Math.min(1, y / 1.07, (2.22 - y) / 0.85)));
  }
}
function geometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color', 'tangent']) {
    const attr = mesh.geometry.getAttribute(name);
    const arr = new Float32Array(attr.count * attr.itemSize);
    for (let i = 0; i < attr.count; i++)
      for (let j = 0; j < attr.itemSize; j++) arr[i * attr.itemSize + j] = attr.getComponent(i, j);
    geo.setAttribute(name, new THREE.BufferAttribute(arr, attr.itemSize));
  }
  geo.setIndex(mesh.geometry.index);
  geo.applyMatrix4(mesh.matrixWorld);
  geo.translate(0, STUDY_FINISH.bury, 0);
  return geo;
}

function isUpgrade(model: string): model is 'cc2' | 'cc3' {
  return model === 'cc2' || model === 'cc3';
}

// The authored blood surface sits below the terrain. Lift its centre and blend back underneath the anchored ribs.
export function seatPit(geo: THREE.BufferGeometry): void {
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    const y = pos.getY(i);
    const blend = 1 - THREE.MathUtils.smoothstep(r, PIT_RIM.inner, PIT_RIM.outer);
    pos.setY(i, y + blend * Math.max(0, BASINS.pit.height - y) * 0.97);
  }
}
function component(model: string, mesh: THREE.Mesh, lod: ReturnType<typeof decodeLevels>) {
  const geo = geometry(mesh);
  if (model === 'pit') seatPit(geo);
  if (model === 'gate') arch(geo);
  if (model === 'cc') geo.scale(CITY_SCALE, CITY_SCALE, CITY_SCALE);
  return isUpgrade(model) ? cityPart(model, geo, lod) : buildingGeometry(geo, lod);
}
function finishKey(model: string): BuildingKey {
  if (isUpgrade(model)) return 'cc';
  if (model === 'house2') return 'house';
  if (model === 'catapult2') return 'catapult';
  return LANDMARK_FINISH[model as keyof typeof LANDMARK_FINISH] ?? (model as BuildingKey);
}
function finishModel(
  model: string,
  key: BuildingKey,
  source: THREE.MeshStandardMaterial,
  level = model === 'catapult2' ? 1 : 0,
) {
  const basin = Object.hasOwn(BASINS, model) ? (model as BasinKey) : undefined;
  return buildingFinish(key, source, level, model === 'tuft', basin);
}
async function loadBuildings(): Promise<Map<string, ModelPart[]>> {
  const assets = import.meta.glob<string>('../assets/buildings/*.glb', {
    eager: true,
    query: '?url',
    import: 'default',
  });
  const levels = import.meta.glob<string>('../assets/buildings/*.lod', {
    eager: true,
    query: '?url',
    import: 'default',
  });
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models = new Map<string, ModelPart[]>();
  const keys = { ...BUILDING_SURFACES, ...LANDMARK_FINISH, cc2: true, cc3: true, house2: true, catapult2: true };
  await Promise.all(
    Object.keys(keys).map(async (model) => {
      const site = Object.hasOwn(LANDMARK_FINISH, model);
      const key = finishKey(model);
      const path = `../assets/buildings/${model}`;
      const [{ scene: root }, bytes] = await Promise.all([
        loader.loadAsync(assets[`${path}.glb`]),
        fetch(levels[`${path}.lod`]).then((r) => r.arrayBuffer()),
      ]);
      const lod = decodeLevels(bytes);
      root.updateMatrixWorld(true);
      const mesh = root.getObjectByProperty('isMesh', true);
      if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial))
        throw new Error(`Bad model ${key}`);
      const mat = finishModel(model, key, mesh.material);
      const full = component(model, mesh, lod);
      const { geo } = full;
      let fixed = full;
      if (key === 'catapult') splitEngine(models, model, geo, lod, mat);
      if (key === 'ballista') {
        models.set('ballistaFull', [{ ...full, mat }]);
        models.set('ballistaTop', [{ ...buildingGeometry(geo, lod, true), mat }]);
        fixed = buildingGeometry(geo, lod, false);
      }
      models.set(model, [{ ...fixed, mat }]);
      if (site || key === 'cc' || key === 'catapult' || key === 'house') return;
      for (const [i, row] of (UPG[key] ?? []).entries())
        models.set(row.model, [{ ...fixed, mat: finishModel(model, key, mesh.material, i + 1) }]);
    }),
  );
  assembleCity(models);
  return models;
}
export const studyModels = BUILDING_ASSETS ? await loadBuildings() : new Map<string, ModelPart[]>();
