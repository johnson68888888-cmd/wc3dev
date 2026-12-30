// Keep the body and wood separate until the last bake. A single draw call then carries both rigid and skinned parts.
import { readFileSync as read, statSync, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { deinterleaveGeometry, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { destination, emit, geom, parse } from '../../../experiments/godot-siege/baker.mjs';
import { finish, irons } from './detail-paint.mjs';
import { play } from './ram-motion.mjs';
import { rigid } from './wardrobe.mjs';

const files = ['art/units/ram/detail/source.glb', 'art/props/beam/detail/source.glb'];
const dst = 'native/bastion/out/data/';

export async function prepare() {
  const [m, wood] = await Promise.all(files.map((file) => parse(read(file))));
  const part = m.parts[0];
  const beam = new T.Bone();
  const { bones, boneInverses } = part.skeleton;
  m.scene.add(beam);
  const log = wood.parts[0];
  const shapes = [part.geometry, log.geometry];
  for (const [i, g] of shapes.entries()) {
    deinterleaveGeometry(g);
    g.deleteAttribute('tangent');
    const { uv } = g.attributes;
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) * 0.5);
  }
  const g = log.geometry;
  g.applyMatrix4(log.matrixWorld);
  g.scale(1.35, 1.35, 1.43);
  rigid(g, bones.length);
  part.geometry = mergeGeometries(shapes);
  part.bind(new T.Skeleton([...bones, beam], [...boneInverses, new T.Matrix4()]), new T.Matrix4());
  return { m, beam, part, shapes };
}

export async function giant(folder) {
  const { m, beam, part } = await prepare();
  emit('ram', part, null, 80, (cb) => play(m, beam, cb));
  geom.ram.skin = { finish: [1, 0, 0.34, 0.92], relief: true };
  geom.ram.detail = true;
  finish(files, folder + 'ram', 2048, true);
}

export async function refresh() {
  const time = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
  const catalog = dst + 'geometry.json';
  const table = JSON.parse(read(catalog));
  const scripts = [
    'ram',
    'ram-motion',
    'limbs',
    'legs',
    'sew',
    'tailor',
    'footing',
    'wardrobe',
    'detail-paint',
    'siege-forms',
    'trees-pixels',
  ];
  const newest = Math.max(
    ...files.map(time),
    time(irons),
    time('native/bastion/data/bake/limbs.json'),
    ...scripts.map((s) => time('native/bastion/tools/' + s + '.mjs')),
  );
  const parts = ['.vat', '.meshbin', '.png', '-n.png', '-orm.png'];
  if (table.ram?.detail && parts.every((s) => time(dst + 'ram' + s) >= newest)) return;
  destination(dst);
  await giant(dst);
  write(catalog, JSON.stringify({ ...table, ...geom }));
}

if (import.meta.main) await refresh();
