// Which test files need no rerun: a file passed before, and it and everything it imports still have the same bytes.
// Used by scripts/check.ts; CI and `npm run check -- --all` run every test.
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from './check-cache.ts';

/** Every test file of the repo (the same patterns as vitest.config.ts). */
export const TESTS = ['packages/*/src/**/*.test.{ts,js}', 'games/*/src/**/*.test.{ts,js}', 'scripts/*.test.ts'];
const STORE = path.join(cache, 'tests.json');
/** Anything here changes what every test may do: the installed packages, the runner's setup, Node. */
const SALT = [
  'node_modules/.package-lock.json',
  'vitest.config.ts',
  'scripts/test-lists.ts',
  'scripts/vitest-page.ts',
  'tsconfig.json',
];
/** Passed states kept per test file, newest first: switching branches back and forth reruns nothing. */
const KEEP = 6;

const CODE = /\.(ts|tsx|js|mjs)$/;
const SPEC = /(?:\bfrom\s*|\bimport\s*\(?\s*|new URL\(\s*)(['"])([^'"\n]+)\1/g;
const TYPE_IMPORT = /\b(?:import|export)\s+type\s[\w\s{},*$]*?from\s*['"][^'"]+['"]/g;
/** Repo files named in a string: modules a test hands to another program (sim-alloc.ts). */
const NAMED = /['"]((?:games|packages|scripts)\/[\w./-]+\.ts)['"]/g;
/** Reads what no import names (files, other programs, computed imports): such a test always runs. */
const UNTRACKED = /['"]node:(?:fs|child_process)|\bimport\(\s*[^'"\s)]/;
/** These use files and programs, but only on modules named to them, or only write a report. */
const NAMED_ONLY = new Set([
  'packages/devtools/bench.ts',
  'scripts/sim-alloc.ts',
  'scripts/bundle.ts',
  'games/bastion3d/tools/horde-report.ts',
]);
const GLOB = /import\.meta\.glob\b[^;]*/g;

interface Node {
  readonly hash: string;
  readonly deps: readonly string[];
  readonly tracked: boolean;
}
type Read = (file: string) => string | Buffer;

const sha = (v: string | Buffer): string => createHash('sha256').update(v).digest('hex');

/** '@wc3dev/rts/sim' → 'packages/rts/src/sim.ts', from the packages' export maps. */
function packageEntries(): Map<string, string> {
  const out = new Map<string, string>();
  for (const dir of readdirSync('packages')) {
    const file = `packages/${dir}/package.json`;
    if (!existsSync(file)) continue;
    const { name, exports = {} } = JSON.parse(readFileSync(file, 'utf8'));
    for (const [sub, to] of Object.entries<string>(exports))
      out.set(name + sub.slice(1), path.posix.join('packages', dir, to));
  }
  return out;
}

/** The files `import.meta.glob` calls in a module name, as text; undefined when one takes more than their paths. */
function globbed(file: string, text: string): string | undefined {
  let out = '';
  for (const [call] of text.matchAll(GLOB)) {
    if (!call.includes("query: '?url'")) return undefined;
    const patterns = [...call.matchAll(/'(\.[^']+)'/g)].map((m) => path.posix.join(path.posix.dirname(file), m[1]));
    out += globSync(patterns).sort().join();
  }
  return out;
}

/** Content keys of test files; `read` is replaced in tests. */
export function createKeys(read: Read = (f) => readFileSync(f)): (test: string) => string | undefined {
  const entries = packageEntries();
  const nodes = new Map<string, Node>();
  const files = new Map<string, boolean>();
  const salt = sha(process.version + SALT.map((f) => sha(read(f))).join());

  /** The repo file an import names; undefined for an npm package, '' when there is no such file. */
  function target(from: string, spec: string): string | undefined {
    const own = spec.startsWith('@wc3dev/');
    if (!own && !spec.startsWith('.')) return undefined;
    const file = own ? entries.get(spec) : path.posix.join(path.posix.dirname(from), spec);
    if (!file) return '';
    if (!files.has(file)) files.set(file, statSync(file, { throwIfNoEntry: false })?.isFile() === true);
    return files.get(file) ? file : '';
  }
  /** What a module loads: `paths` are models and the like it only knows by path (`?url`). */
  function links(file: string, text: string): { deps: string[]; paths: string[]; missing: boolean } {
    const deps = [...text.matchAll(NAMED)].map((m) => m[1]).filter((f) => existsSync(f));
    const paths: string[] = [];
    let missing = false;
    for (const [, , spec] of text.replace(TYPE_IMPORT, '').matchAll(SPEC)) {
      const [bare, query] = spec.split('?');
      const to = target(file, bare);
      if (to === '') missing = true;
      else if (to !== undefined) (query === 'url' ? paths : deps).push(to);
    }
    return { deps, paths, missing };
  }
  function parse(file: string): Node {
    const text = read(file).toString();
    const { deps, paths, missing } = links(file, text);
    const names = globbed(file, text);
    const tracked = names !== undefined && !missing && (NAMED_ONLY.has(file) || !UNTRACKED.test(text));
    return { hash: sha(text + paths.join() + names), deps, tracked };
  }
  function node(file: string): Node {
    let n = nodes.get(file);
    if (!n) {
      n = CODE.test(file) ? parse(file) : { hash: sha(read(file)), deps: [], tracked: true };
      nodes.set(file, n);
    }
    return n;
  }
  return (test) => {
    const seen = new Set([test]);
    for (const file of seen) {
      const n = node(file);
      if (!n.tracked) return undefined;
      for (const d of n.deps) seen.add(d);
    }
    return sha(
      salt +
        [...seen]
          .sort()
          .map((f) => f + node(f).hash)
          .join(),
    );
  };
}

type Store = Record<string, string[]>;
function load(): Store {
  try {
    return JSON.parse(readFileSync(STORE, 'utf8'));
  } catch {
    return {}; // first run, or a file cut short
  }
}

const testFiles = (): string[] => globSync(TESTS).map((f) => f.replaceAll('\\', '/'));

/** Share one initial snapshot between deciding what to run and detecting edits made while tests run. */
export function planTests(all: boolean): { unchanged: string[]; record: (passed: readonly string[]) => void } {
  const before = createKeys();
  const keys = new Map(testFiles().map((t) => [t, before(t)]));
  const unchanged: string[] = [];
  if (!all) {
    const store = load();
    for (const [t, k] of keys) if (k !== undefined && store[t]?.includes(k)) unchanged.push(t);
  }
  function record(passed: readonly string[]): void {
    if (!passed.some((t) => keys.get(t) !== undefined)) return;
    const after = createKeys();
    const store = load();
    for (const t of passed) {
      const k = keys.get(t);
      if (k === undefined || after(t) !== k) continue;
      store[t] = [k, ...(store[t] ?? []).filter((o) => o !== k)].slice(0, KEEP);
    }
    for (const t of Object.keys(store)) if (!existsSync(t)) delete store[t];
    mkdirSync(path.dirname(STORE), { recursive: true });
    writeFileSync(STORE, JSON.stringify(store));
  }
  return { unchanged, record };
}
