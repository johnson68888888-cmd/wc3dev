// The game must not import the model lab: with a lab module come its models (once 100 MB of originals) and its waiting.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const SRC = path.resolve(import.meta.dirname, '..');
/** What a match itself uses from this folder: cheats and the deputy's panel. */
const PLAYED = ['ai-panel.tsx', 'decision-trace.ts', 'dev-cheats.ts'];
const IMPORT = /^(?:import|export)\s+(?!type\b)[^;]*?from '(\.[^']+)'|^import '(\.[^']+)'/gm;

it('keeps the lab out of a match', () => {
  const seen = new Set<string>();
  const from = [path.join(SRC, 'app/engine.ts')];
  for (let file = from.pop(); file; file = from.pop()) {
    if (seen.has(file) || !/\.(tsx?|mjs)$/.test(file) || !existsSync(file)) continue;
    seen.add(file);
    for (const m of readFileSync(file, 'utf8').matchAll(IMPORT)) from.push(path.join(path.dirname(file), m[1] ?? m[2]));
  }
  expect(seen.size).toBeGreaterThan(1000);
  const lab = [...seen].filter((f) => path.dirname(f) === path.join(SRC, 'dev')).map((f) => path.basename(f));
  expect(lab.sort()).toEqual(PLAYED);
});
