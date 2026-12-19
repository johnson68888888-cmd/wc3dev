// The early shaders must not import a module that waits for models, or they would wait too.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const SRC = path.resolve(import.meta.dirname, '..');
/** Modules that wait for their models before they run (top-level await). */
const WAITING = ['buildings/building-glb.ts', 'render/prop.ts'].map((f) => path.join(SRC, f));
const IMPORT = /^(?:import|export)\s+(?!type\b)[^;]*?from '(\.[^']+\.tsx?)'|^import '(\.[^']+\.tsx?)'/gm;

const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(IMPORT)].map((m) => path.join(path.dirname(file), (m[1] ?? m[2]) as string));

/** The imports that lead from `file` to a module that waits for models, if any do. */
function wayToModels(file: string, seen = new Set<string>()): string[] | undefined {
  if (WAITING.includes(file)) return [file];
  if (seen.has(file)) return undefined;
  seen.add(file);
  for (const next of importsOf(file)) {
    const way = wayToModels(next, seen);
    if (way) return [file, ...way];
  }
  return undefined;
}

it('compiles early only what needs no model', () => {
  const listed = importsOf(path.join(SRC, 'app/shaders-early.ts'));
  expect(listed.length).toBeGreaterThan(20);
  expect(wayToModels(path.join(SRC, 'buildings/building-view.ts'))).toBeDefined();
  for (const file of listed) expect(wayToModels(file)?.map((f) => path.relative(SRC, f))).toBeUndefined();
});
