// Rebuild only requested actors, automatically pulling in the source for each attachment.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { figures, ornaments, sizeFor, triangles } from './profiles.mjs';

const source = path.resolve(process.argv[2]);
const runtime = path.join(source, 'Runtime');
const tool = (name) => path.join(import.meta.dirname, name);
const ids = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(figures);
const inputs = new Set(
  ids.flatMap((id) => {
    if (Object.values(ornaments).includes(id)) return [id];
    if (!Object.hasOwn(figures, id)) throw Error(`Unknown actor ${id}`);
    return [id, ...figures[id].slice(9), ...(ornaments[id] ? [ornaments[id]] : [])];
  }),
);
for (const id of inputs) {
  const cwd = path.join(runtime, id);
  fs.mkdirSync(path.join(cwd, 'work'), { recursive: true });
  const options = {
    cwd,
    windowsHide: true,
    stdio: 'inherit',
    env: { ...process.env, TRIS: triangles[id], SIZE: sizeFor(id) },
  };
  console.time(id);
  execFileSync(process.execPath, [tool('prep.mjs'), path.join(source, 'models', `${id}.glb`), '-1'], options);
  execFileSync(
    process.env.BLENDER ?? 'blender',
    ['-b', '-t', '4', '--factory-startup', '--python-exit-code', '1', '--python', tool('smart.py')],
    options,
  );
  fs.copyFileSync(path.join(cwd, 'work/mesh.json'), path.join(cwd, 'mesh.json'));
  execFileSync(process.execPath, [tool('bake.mjs')], options);
  console.timeEnd(id);
}
const actors = ids.filter((id) => Object.hasOwn(figures, id));
if (actors.length)
  execFileSync(process.execPath, [tool('pack.mjs'), runtime, ...actors], { stdio: 'inherit', windowsHide: true });
