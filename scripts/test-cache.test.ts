// The test cache reruns a test when anything it imports changed, and never skips one that reads files.
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createKeys } from './test-cache.ts';

const TEST = 'games/bastion3d/src/world/map.test.ts';
const original = createKeys();
/** The key of `test` with `extra` appended to `edited`. */
const keyWith = (test: string, edited: string, extra: string): string | undefined =>
  createKeys((f) => (f === edited ? readFileSync(f, 'utf8') + extra : readFileSync(f)))(test);

test('a test keeps its key while nothing changes', () => {
  expect(createKeys()(TEST)).toMatch(/^\w{64}$/);
  expect(createKeys()(TEST)).toBe(createKeys()(TEST));
});

test.each([
  ['the test itself', TEST],
  ['a module it imports', 'games/bastion3d/src/world/map-gen.ts'],
  ['a module several imports away, in a package', 'packages/core/src/math.ts'],
  ['the WebAssembly module', 'packages/kernels/src/wasm-bytes.ts'],
  ['the installed packages', 'node_modules/.package-lock.json'],
  ['the Vitest setup', 'vitest.config.ts'],
])('a change to %s gives a new key', (_, file) => {
  expect(keyWith(TEST, file, '\n')).not.toBe(original(TEST));
});

test('a change to a file it does not import keeps the key', () => {
  const other = 'games/bastion3d/src/render/render.ts';
  expect(existsSync(other)).toBe(true);
  expect(keyWith(TEST, other, '\n')).toBe(original(TEST));
});

test.each([
  ["import { readFileSync } from 'node:fs';", 'files'],
  ["import { execFileSync } from 'node:child_process';", 'other programs'],
  ["const all = import.meta.glob('./*.ts', { eager: true });", 'the contents of a glob'],
  ['const m = await import(name);', 'computed imports'],
  ["import { x } from './no-such-file.ts';", 'missing modules'],
])('%s: a test that depends on %s has no key', (line) => {
  expect(keyWith(TEST, 'games/bastion3d/src/world/map-gen.ts', `\n${line}\n`)).toBeUndefined();
});

test('a glob of URLs changes the key by the files it names', () => {
  const glob = (dir: string): string => `\nconst u = import.meta.glob('../assets/${dir}/*.glb', { query: '?url' });\n`;
  const file = 'games/bastion3d/src/world/map-gen.ts';
  expect(keyWith(TEST, file, glob('ground'))).toMatch(/^\w{64}$/);
});

test('a module named to the allocation sampler counts as imported', () => {
  const garrison = 'games/bastion3d/src/buildings/garrison.test.ts';
  expect(original(garrison)).toBeDefined();
  expect(keyWith(garrison, 'scripts/sim-alloc.ts', '\n')).not.toBe(original(garrison));
});
