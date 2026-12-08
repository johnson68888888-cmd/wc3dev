// Bundles one TS module and its imports (workspace packages included) into a single ESM file Node can import.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'vite';

/** Bundles `entry` into a temp dir and returns the bundle's path. One bundle also keeps V8's inlining as in the
 *  browser (Vitest's per-module transform changes it). */
export async function bundle(entry: string, name = 'bundle'): Promise<string> {
  const outDir = mkdtempSync(path.join(tmpdir(), `${name}-`));
  await build({
    configFile: false,
    logLevel: 'silent',
    ssr: { noExternal: true },
    build: { ssr: entry, outDir, minify: false, rolldownOptions: { output: { entryFileNames: `${name}.mjs` } } },
  });
  return path.join(outDir, `${name}.mjs`);
}
