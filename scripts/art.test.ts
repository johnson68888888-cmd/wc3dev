// The portable catalogue covers every shipped mesh, its independent textures and its optional LOD.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';

interface Entry {
  name: string;
  dir: string;
  settings: string;
  task: string;
  raw: { path: string; file: string } | null;
  reference: string | null;
  /** Null for a source that no game file is built from. */
  game: string | null;
  /** Clips without a mesh, played on this body. */
  moves?: { file: string; clips: string[]; bytes: number };
  maps: string[];
  triangles: number;
  bytes: number;
  gameBytes: number;
  gameTriangles?: number;
  lodBytes: number;
  attachment: boolean;
  clips: string[];
  joints: number[];
}
const root = 'games/bastion3d/src/assets/';
const manifest = JSON.parse(readFileSync('art/manifest.json', 'utf8')) as {
  assets: Entry[];
  settings: Record<string, unknown>;
};
function model(file: string, size: number) {
  const data = readFileSync(file);
  expect(data.length, file).toBe(size);
  expect(data.readUInt32LE(8)).toBe(size);
  const doc = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))) as {
    asset: { version: string };
    extensionsUsed?: string[];
    images: { mimeType: string }[];
    meshes: { primitives: { indices: number }[] }[];
    accessors: { count: number }[];
    animations?: { name: string }[];
    skins?: { joints: number[] }[];
  };
  expect(doc.asset.version).toBe('2.0');
  const triangles = doc.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + doc.accessors[p.indices].count / 3, 0);
  return { doc, triangles };
}
test('all runtime glTFs have a unique portable owner and no sources are orphaned', () => {
  const rows = manifest.assets
    .filter((r) => !r.attachment)
    .flatMap((r) => [r.game, r.moves?.file])
    .filter((f) => typeof f === 'string');
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.glb'))
    .map((f) => f.replaceAll('\\', '/'));
  expect(rows.sort()).toEqual(files.sort());
  expect(new Set(manifest.assets.map((r) => r.name)).size).toBe(manifest.assets.length);
});
test.each(manifest.assets)('$name keeps portable geometry, PBR maps and animation', (row) => {
  const { doc, triangles } = model(`${row.dir}/source.glb`, row.bytes);
  expect(doc.extensionsUsed ?? []).not.toEqual(expect.arrayContaining(['EXT_meshopt_compression']));
  expect(doc.extensionsUsed ?? []).not.toContain('KHR_mesh_quantization');
  expect(doc.images.every((i) => ['image/jpeg', 'image/png'].includes(i.mimeType))).toBe(true);
  expect(triangles).toBe(row.triangles);
  expect(doc.animations?.map((a) => a.name) ?? []).toEqual(row.clips);
  expect(doc.skins?.map((a) => a.joints.length) ?? []).toEqual(row.joints);
  expect(row.maps).toHaveLength(doc.images.length);
  for (const map of row.maps) expect(statSync(`${row.dir}/${map}`).size).toBeGreaterThan(0);
  if (row.reference) expect(statSync(`${row.dir}/${row.reference}`).size).toBeGreaterThan(0);
  expect(row.task).toBeTruthy();
  if (row.raw) expect(row.raw.path).toBe(`tripo/${row.task}/${row.raw.file}`);
  expect(manifest.settings[row.settings]).toBeDefined();
  if (!row.game) return;
  const game = model(root + row.game, row.gameBytes);
  expect(game.doc.images.every((i) => i.mimeType === 'image/ktx2')).toBe(true);
  if (row.gameTriangles) {
    expect(game.triangles).toBe(row.gameTriangles);
    expect(game.triangles).toBeLessThan(triangles);
    expect(game.doc.animations?.map((a) => a.name) ?? []).toEqual(row.clips);
    expect(row.lodBytes).toBeGreaterThan(0);
  } else if (!row.attachment) expect(game.triangles).toBe(triangles);
  if (row.lodBytes) expect(statSync(root + row.game.replace(/\.glb$/, '.lod')).size).toBe(row.lodBytes);
});
test.each(manifest.assets.filter((r) => r.moves))('$name keeps its extra clips as plain glTF', ({ moves }) => {
  if (!moves) throw Error('no clips');
  const data = readFileSync(root + moves.file);
  expect(data.length).toBe(moves.bytes);
  const doc = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
  expect(doc.meshes).toBeUndefined();
  expect(doc.extensionsUsed).toBeUndefined();
  expect(doc.animations.map((a: { name: string }) => a.name)).toEqual(moves.clips);
});
