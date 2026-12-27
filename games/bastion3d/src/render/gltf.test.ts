// The models every match waits for hold no faction's: one that reads its own when a match has it would be read twice.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the common models leave out every faction with a files.ts of its own', () => {
  const common = ['gltf', 'common-models']
    .map((name) => readFileSync(`games/bastion3d/src/render/${name}.ts`, 'utf8'))
    .join('\n');
  const own = readdirSync('games/bastion3d/src')
    .map((dir) => `games/bastion3d/src/${dir}/files.ts`)
    .filter((file) => existsSync(file))
    .flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/'\.\.\/assets\/(\w+)\/\*\.glb'/g)].map((m) => m[1]));
  expect(own).toEqual(expect.arrayContaining(['arcane', 'calamity', 'canyon', 'legion', 'sky', 'thornwood', 'tide']));
  const missing = own.flatMap((dir) =>
    ['glb', 'lod'].map((kind) => `'!../assets/${dir}/*.${kind}'`).filter((line) => !common.includes(line)),
  );
  expect(missing).toEqual([]);
});
