// Guard the study catalogue and baked occlusion, embedded PBR maps and per-model triangle ceilings.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { BUILDING_SURFACES, STUDY_CAMP } from '../data/building-study.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';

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
  meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[];
  accessors: { count: number; normalized?: boolean }[];
  images: { bufferView: number; mimeType: string }[];
  bufferViews: { byteOffset: number; byteLength: number }[];
}
test('the study includes both factions and every footprint', () => {
  const keys = Object.keys(BDEF).sort();
  expect(Object.keys(BUILDING_SURFACES).sort()).toEqual(keys);
  expect(['cc', 'wall', 'swall', ...STUDY_CAMP.map(([k]) => k)].sort()).toEqual(keys);
});
test.each(Object.keys(BUILDING_SURFACES) as BuildingKey[])(
  '%s study has matched vertex AO and a full set of 2K maps',
  (key) => {
    const buf = readFileSync(resolve(import.meta.dirname, '../assets/buildings', `${key}.glb`));
    expect(buf.toString('ascii', 0, 4)).toBe('glTF');
    expect(buf.readUInt32LE(8)).toBe(buf.length);
    const end = 20 + buf.readUInt32LE(12);
    const j = JSON.parse(buf.toString('utf8', 20, end)) as PackedStudy;
    const mesh = j.meshes[0].primitives[0];
    const vertices = j.accessors[mesh.attributes.POSITION].count;
    for (const attr of ['NORMAL', 'TANGENT', 'TEXCOORD_0', 'COLOR_0'])
      expect(j.accessors[mesh.attributes[attr]].count).toBe(vertices);
    expect(j.accessors[mesh.attributes.COLOR_0].normalized).toBe(true);
    expect(j.accessors[mesh.indices].count / 3).toBeLessThanOrEqual(triangles[key]);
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
