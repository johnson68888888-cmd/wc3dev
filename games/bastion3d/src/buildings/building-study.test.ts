// Guard the study catalogue and baked occlusion, embedded PBR maps and per-model triangle ceilings.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { expect, test } from 'vitest';
import { BASINS, FOUNTAIN, STUDY_GEMS } from '../data/building-flow.ts';
import {
  BUILDING_STANDINS,
  BUILDING_SURFACES,
  type StudyKey as BuildingKey,
  STUDY_CAMERAS,
  STUDY_CAMP,
  STUDY_LIGHTS,
  STUDY_SPARKS,
} from '../data/building-study.ts';
import { BDEF } from '../data/buildings.ts';
import { decodeLevels } from './building-lod.ts';

const triangles = {
  cc: 88000,
  altar: 63000,
  house: 14500,
  saw: 26500,
  dock: 53000,
  barracks: 24000,
  shop: 25000,
  well: 12500,
  tower: 15500,
  lookout: 18500,
  wall: 5000,
  swall: 1250,
  ballista: 21500,
  catapult: 21000,
  oil: 3400,
  brazier: 5000,
  hive: 86000,
  nest: 49000,
  spike: 18500,
  pool: 26000,
} as const satisfies Record<BuildingKey, number>;

interface PackedStudy {
  nodes: { name?: string; scale?: number[] }[];
  meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[];
  accessors: { count: number; normalized?: boolean }[];
  images: { bufferView: number; mimeType: string }[];
  bufferViews: { byteOffset: number; byteLength: number }[];
}
test('the study includes both factions and every footprint', () => {
  const keys = Object.keys(BDEF)
    .filter((k) => !(k in BUILDING_STANDINS))
    .sort();
  for (const model of Object.values(BUILDING_STANDINS)) expect(keys).toContain(model);
  expect(Object.keys(BUILDING_SURFACES).sort()).toEqual(keys);
  expect(['cc', 'wall', 'swall', ...STUDY_CAMP.map(([k]) => k)].sort()).toEqual(keys);
});
test('the preview fits its lights and motes into one batch with separate altar sources', () => {
  expect(STUDY_LIGHTS.altar?.filter((e) => e[7] > 0)).toHaveLength(2);
  let count = 0;
  for (const emitters of Object.values(STUDY_LIGHTS)) for (const emitter of emitters) count += 1 + emitter[7];
  expect(count).toBeLessThanOrEqual(STUDY_SPARKS.capacity);
});
test('splash and vortex start at the measured water centres and stay within their rims', () => {
  for (const key of ['well', 'pool'] as const) {
    const basin = BASINS[key];
    const e = STUDY_LIGHTS[key]?.find((f) => f[8] === (key === 'well' ? 'spray' : 'bubble'));
    expect(e?.slice(0, 3)).toEqual([basin.centre[0], basin.height, basin.centre[1]]);
    expect(e?.[5]).toBeLessThan(basin.radius);
  }
  expect(BASINS.well.height + FOUNTAIN.spray).toBeLessThan(FOUNTAIN.lip);
});
test('crystal halo is in front of its facet and camera presets point at placed buildings', () => {
  const glow = STUDY_LIGHTS.ballista?.[0];
  expect(glow?.slice(0, 2)).toEqual(STUDY_GEMS.crystal.slice(0, 2));
  expect(glow?.[2]).toBeGreaterThan(STUDY_GEMS.crystal[2]);
  for (const key of Object.keys(STUDY_CAMERAS)) expect(STUDY_CAMP.some(([k]) => k === key)).toBe(true);
});
test.each(Object.keys(BUILDING_SURFACES) as BuildingKey[])(
  '%s study has matched vertex AO and a full set of 2K maps',
  async (key) => {
    const buf = readFileSync(resolve(import.meta.dirname, '../assets/buildings', `${key}.glb`));
    expect(buf.toString('ascii', 0, 4)).toBe('glTF');
    expect(buf.readUInt32LE(8)).toBe(buf.length);
    const end = 20 + buf.readUInt32LE(12);
    const j = JSON.parse(buf.toString('utf8', 20, end)) as PackedStudy;
    const fit = j.nodes.find((node) => node.name === 'Uniform footprint')?.scale;
    expect(fit).toHaveLength(3);
    expect(new Set(fit).size).toBe(1);
    expect(fit?.[0]).toBeGreaterThan(0);
    const mesh = j.meshes[0].primitives[0];
    const vertices = j.accessors[mesh.attributes.POSITION].count;
    for (const attr of ['NORMAL', 'TANGENT', 'TEXCOORD_0', 'COLOR_0'])
      expect(j.accessors[mesh.attributes[attr]].count).toBe(vertices);
    expect(j.accessors[mesh.attributes.COLOR_0].normalized).toBe(true);
    expect(j.accessors[mesh.indices].count / 3).toBeLessThanOrEqual(triangles[key]);
    await MeshoptDecoder.ready;
    const levels = decodeLevels(
      Uint8Array.from(readFileSync(resolve(import.meta.dirname, '../assets/buildings', `${key}.lod`))).buffer,
    );
    expect(levels.shadow.length).toBeLessThan(levels.low.length);
    expect(levels.low.length).toBeLessThan(j.accessors[mesh.indices].count / 4);
    for (const indices of [levels.low, levels.shadow]) {
      expect(indices.length % 3).toBe(0);
      expect(indices.length).toBeGreaterThan(0);
      expect(indices.every((v) => v < vertices)).toBe(true);
    }
    expect(j.images).toHaveLength(3);
    for (const image of j.images) {
      const view = j.bufferViews[image.bufferView];
      const off = end + 8 + view.byteOffset;
      expect(image.mimeType).toBe('image/webp');
      expect(off + view.byteLength).toBeLessThanOrEqual(buf.length);
      expect(buf.toString('ascii', off + 12, off + 16)).toBe('VP8 ');
      for (const offset of [26, 28]) expect(buf.readUInt16LE(off + offset) & 0x3fff).toBe(2048);
    }
  },
);
