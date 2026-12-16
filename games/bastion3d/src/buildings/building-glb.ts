// Decode the selected study meshes once, keeping meshopt vertex order for the baked occlusion channel.
import type { ModelPart } from '@wc3dev/render';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { BUILDING_STUDY, BUILDING_SURFACES, STUDY_FINISH } from '../data/building-study.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { buildingFinish } from './building-finish.ts';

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

async function loadBuildings(): Promise<Map<string, ModelPart[]>> {
  const assets = import.meta.glob<string>('../assets/buildings/*.glb', {
    eager: true,
    query: '?url',
    import: 'default',
  });
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models = new Map<string, ModelPart[]>();
  const keys = Object.keys(BUILDING_SURFACES) as BuildingKey[];
  await Promise.all(
    keys.map(async (key) => {
      const root = (await loader.loadAsync(assets[`../assets/buildings/${key}.glb`])).scene;
      root.updateMatrixWorld(true);
      const mesh = root.getObjectByProperty('isMesh', true);
      if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial))
        throw new Error(`Bad model ${key}`);
      const part = { geo: geometry(mesh), mat: buildingFinish(key, mesh.material) };
      models.set(key, [part]);
    }),
  );
  return models;
}
export const studyModels = BUILDING_STUDY ? await loadBuildings() : new Map<string, ModelPart[]>();
