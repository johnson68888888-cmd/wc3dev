// Bundles the natively run tests (scripts/test-lists.ts) before Vitest starts: each file then loads a few chunks
// instead of reading and type-stripping some 400 modules (≈ 340 ms → 35 ms a file; all of them bundle in ≈ 0.2 s).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Plugin, rolldown } from 'rolldown';
import { cache } from './check-cache.ts';
import { bundleName } from './test-name.ts';

const STORE = path.resolve(cache, 'bundles');
/** Bundles of older states of the source go once nobody can be running them. */
const KEEP_MS = 6 * 3600e3;

/** A module still sees its own place in the repo: tests read files beside it. */
const ownPlace: Plugin = {
  name: 'own-place',
  transform: {
    filter: { code: /import\.meta/ },
    handler: (code, id) =>
      code
        .replaceAll('import.meta.url', JSON.stringify(pathToFileURL(id).href))
        .replaceAll('import.meta.dirname', JSON.stringify(path.dirname(id))),
  },
};
const isPackage = (id: string): boolean => /^(?:@(?!wc3dev\/)|[a-z][\w-]+(?:$|\/|:))/.test(id);

function prune(): void {
  for (const name of readdirSync(STORE)) {
    const dir = path.join(STORE, name);
    if (Date.now() - statSync(dir).mtimeMs > KEEP_MS) rmSync(dir, { recursive: true, force: true });
  }
}

/** Bundles these test files and returns the directory, named by content: runs side by side never disturb each other. */
export async function bundleTests(files: readonly string[]): Promise<string> {
  const build = await rolldown({
    input: Object.fromEntries(files.map((f) => [bundleName(f).slice(0, -4), f])),
    platform: 'node',
    external: isPackage,
    plugins: [ownPlace],
    logLevel: 'silent',
  });
  mkdirSync(STORE, { recursive: true });
  prune();
  const draft = path.join(STORE, `draft-${process.pid}-${Date.now()}`);
  const { output } = await build.write({
    dir: draft,
    sourcemap: true,
    entryFileNames: '[name].mjs',
    chunkFileNames: 'chunks/[name]-[hash].mjs',
  });
  await build.close();
  const sum = createHash('sha256');
  for (const o of output) if (o.type === 'chunk') sum.update(o.fileName).update(o.code);
  const dir = path.join(STORE, sum.digest('hex').slice(0, 16));
  if (existsSync(dir)) rmSync(draft, { recursive: true });
  else renameSync(draft, dir);
  writeFileSync(path.join(dir, 'used'), '');
  return dir;
}
