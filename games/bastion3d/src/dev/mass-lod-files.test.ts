// The colour and shadow passes address the same source mesh, even when a unit holds a separate weapon.
import { readFileSync } from 'node:fs';
import { Crowd } from '@wc3dev/figure';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial } from 'three/webgpu';
import { expect, test } from 'vitest';
import { CROWD_LOD } from '../data/view.ts';
import { SOLDIER_LOOK } from '../data/view-units.ts';
import { formationIndex, splitFormations } from '../render/figure-lod.ts';

const root = new URL('../assets/', import.meta.url);
const monsters = ['walker-a', 'walker-b', 'runner', 'fatty'];
const soldiers = ['firebearer', 'guardsman', 'mortar', 'priest', 'ranger-unit', 'sniper'];
const hired = [
  'canyon/hammer-guard',
  'canyon/dwarf-gunner',
  'canyon/dwarf-mortar',
  'thornwood/woodland-pikeman',
  'thornwood/net-hunter',
];

function vertices(name: string, prop: boolean): number {
  const bytes = readFileSync(new URL(`${name}.glb`, root));
  const glb = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()) as {
    meshes: { primitives: { attributes: Record<string, number> }[] }[];
    accessors: { count: number }[];
  };
  const parts = glb.meshes.flatMap((m) => m.primitives);
  const body = parts.length === 1 ? parts[0] : parts.find((p) => prop === (p.attributes.JOINTS_0 === undefined));
  if (!body) throw Error(`Missing mesh ${name}`);
  return glb.accessors[body.attributes.POSITION].count;
}

const files = [
  ...monsters.map((key) => ({ name: `models/${key}`, tag: 'mass', limit: 440 })),
  ...monsters.map((key) => ({ name: `models/${key}`, tag: 'horizon', limit: 246 })),
  ...soldiers.map((key) => ({ name: `models/${key}`, tag: 'mass', limit: 540 })),
  ...[...soldiers.map((key) => `models/${key}`), ...hired].map((name) => ({ name, tag: 'horizon', limit: 292 })),
  ...hired.map((name) => ({ name, tag: 'mass', limit: 540 })),
  ...hired.map((name) => ({ name, tag: 'prop', limit: 260 })),
  ...hired.map((name) => ({ name, tag: 'hand', limit: 108 })),
  ...[...soldiers.map((key) => `models/${key}`), ...hired].map((name) => ({ name, tag: 'shadow', limit: 120 })),
];

const archive = readFileSync(new URL('models/formations.lod', root));
const records = splitFormations(archive);

test('the formation file covers all levels and rejects missing data', () => {
  expect(records.size).toBe(files.length);
  expect(() => splitFormations(archive.subarray(0, -1))).toThrow();
  expect(() => splitFormations(Buffer.concat([archive, archive]))).toThrow();
});

test.each(files)('$name-$tag addresses its own vertices within the far budget', async ({ name, tag, limit }) => {
  const source = records.get(`${name.split('/')[1]}-${tag}`);
  if (!source) throw Error(`Missing index ${name} ${tag}`);
  const count = new DataView(source.buffer, source.byteOffset, source.byteLength).getUint32(0, true);
  expect(count % 3).toBe(0);
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThanOrEqual(limit * 3);
  await MeshoptDecoder.ready;
  const ids = new Uint32Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(ids.buffer), count, 4, source.subarray(4));
  expect(Math.max(...ids)).toBeLessThan(vertices(name, tag === 'prop' || tag === 'hand'));
});

test('a formation keeps its shadow proxy as the view and count cross successive thresholds', () => {
  const crowd = new Crowd(new BufferGeometry(), new MeshBasicMaterial(), 512);
  const index = (): BufferAttribute => new BufferAttribute(new Uint16Array(3), 1);
  const buffers = { fine: index(), coarse: index(), mass: index(), horizon: index(), shadow: index() };
  const { mass, coarse, fine } = buffers;
  const d = SOLDIER_LOOK.mass;
  crowd.geo.setIndex(fine);
  crowd.shadowFrom(coarse);
  const proxy = crowd.group.children.find((child) => child !== crowd.mesh);
  if (!(proxy instanceof Mesh)) throw Error('No shadow proxy');
  crowd.n = d.enter;
  formationIndex(crowd, buffers, d.far, 1);
  expect(crowd.geo.index).toBe(mass);
  expect(proxy.geometry.index).toBe(buffers.horizon);
  const h = CROWD_LOD.panorama;
  formationIndex(crowd, buffers, h.far, 1);
  expect(crowd.geo.index).toBe(buffers.horizon);
  expect(proxy.geometry.index).toBe(buffers.shadow);
  formationIndex(crowd, buffers, h.near, 1);
  expect(crowd.geo.index).toBe(buffers.horizon);
  crowd.n = d.leave;
  formationIndex(crowd, buffers, d.near, 1);
  expect(crowd.geo.index).toBe(mass);
  crowd.n--;
  formationIndex(crowd, buffers, d.far, 1);
  expect(crowd.geo.index).toBe(coarse);
  expect(proxy.geometry.index).toBe(coarse);
  formationIndex(crowd, buffers, 20, 1);
  expect(crowd.geo.index).toBe(fine);
  expect(crowd.group.children).toHaveLength(2);
  expect(crowd.mesh.castShadow).toBe(false);
});

test('small squads keep their original low quality budget independently of the large army threshold', () => {
  const crowd = new Crowd(new BufferGeometry(), new MeshBasicMaterial(), 512);
  const index = (): BufferAttribute => new BufferAttribute(new Uint16Array(3), 1);
  const buffers = { fine: index(), coarse: index(), mass: index(), horizon: index(), shadow: index() };
  const { low, normal, lod } = SOLDIER_LOOK.formation;
  crowd.n = low.enter;
  formationIndex(crowd, buffers, normal.far, 1);
  expect(crowd.geo.index).toBe(buffers.fine);
  formationIndex(crowd, buffers, low.far, lod);
  expect(crowd.geo.index).toBe(buffers.coarse);
  crowd.n = low.leave;
  formationIndex(crowd, buffers, low.near, lod);
  expect(crowd.geo.index).toBe(buffers.coarse);
  crowd.n--;
  formationIndex(crowd, buffers, low.far, lod);
  expect(crowd.geo.index).toBe(buffers.fine);
});
