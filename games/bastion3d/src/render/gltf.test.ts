// A faction's models are read by its own files.ts; the common list must not read them in every match.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const src = new URL('../', import.meta.url);
test('the common list leaves out the models a faction loads by itself', () => {
  const common = readFileSync(new URL('render/gltf.ts', src), 'utf8');
  const own = ['arcane', 'calamity', 'legion', 'sky', 'tide'].filter((d) =>
    readdirSync(new URL('assets/', src)).includes(d),
  );
  expect(own).toHaveLength(5);
  for (const dir of own)
    for (const kind of ['glb', 'lod']) expect(common, dir).toContain(`'!../assets/${dir}/*.${kind}'`);
});
