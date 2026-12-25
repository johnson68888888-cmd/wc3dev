// Vitest: logic tests of every package and game, in Node; sim-heavy tests import natively (see LONG and NATIVE), the
// rest share worker processes unless a test could leave something behind for the next file (see OWN_MARKS).
import { existsSync, globSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import { bundleTests } from './scripts/test-bundle.ts';
import { TESTS } from './scripts/test-cache.ts';
import { LONG, NATIVE } from './scripts/test-lists.ts';

/** Test files scripts/check.ts leaves out: unchanged since they passed (scripts/test-cache.ts). */
const SKIP: string[] = process.env.VITEST_SKIP_LIST
  ? JSON.parse(readFileSync(process.env.VITEST_SKIP_LIST, 'utf8'))
  : [];
const PAGE = 'scripts/vitest-page.ts';
const missing = [...LONG, ...NATIVE].filter((f) => !existsSync(f));
if (missing.length) throw new Error(`scripts/test-lists.ts names missing files: ${missing.join(', ')}`);
/** Marks of a test that could leak into the next file of a shared process (page globals, mocks, fake clocks) or
 *  that a shared heap disturbs (memory readings): such files keep a process of their own. */
const OWN_MARKS = [
  /vi\.(mock|doMock|stubGlobal|useFakeTimers)|@vitest-environment|setTimeout|memoryUsage/,
  /globalThis|\b(window|document|localStorage|navigator)\./,
];
const needsOwn = (src: string): boolean => OWN_MARKS.some((m) => m.test(src));
const assigned = new Set([...LONG, ...NATIVE, ...SKIP]);
const own = globSync(TESTS)
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => !assigned.has(f) && needsOwn(readFileSync(f, 'utf8')));
/** Node runs these without Vite, from bundles made here. */
const dir = await bundleTests([...LONG, ...NATIVE]);
const hook = `${pathToFileURL('scripts/test-bundle-hook.ts').href}?dir=${encodeURIComponent(dir)}`;
const native = {
  experimental: { viteModuleRunner: false, nodeLoader: false },
  execArgv: ['--enable-source-maps', `--import=${hook}`],
};
/** Model files imported as `?url` give their path unread: Vitest's transform cache would read and hash all 160 MB of
 *  them as text on its main thread. */
const modelUrls: Plugin = {
  name: 'model-urls',
  enforce: 'pre',
  resolveId(id, importer) {
    if (!/^[./].*\.(glb|lod)\?url$/.test(id)) return;
    const file = id.startsWith('/') ? id : path.posix.join(path.posix.dirname(importer ?? ''), id);
    return `\0model:${file.slice(0, -4)}`;
  },
  load: (id) => (id.startsWith('\0model:') ? `export default ${JSON.stringify(id.slice(7))}` : undefined),
};

export default defineConfig({
  plugins: [modelUrls],
  test: {
    // game modules keep module-level state: one fresh worker per file, fresh modules in the shared project
    isolate: true,
    // every core: the static check steps beside Vitest finish within its first seconds
    maxWorkers: availableParallelism(),
    // whole-suite parallel runs on a loaded gate host stretch 1 s sim tests past the 5 s default
    testTimeout: 30_000,
    exclude: SKIP,
    projects: [
      // projects start in name order: the longest files (long) first, so none of them is left running alone at the end
      { extends: true, test: { name: 'long', include: LONG, ...native } },
      { extends: true, test: { name: 'native', include: NATIVE, ...native } },
      { extends: true, test: { name: 'own', include: own, setupFiles: PAGE } },
      {
        extends: true,
        test: {
          name: 'shared',
          include: TESTS,
          exclude: [...LONG, ...NATIVE, ...own],
          isolate: false,
          setupFiles: PAGE,
        },
      },
    ],
  },
});
