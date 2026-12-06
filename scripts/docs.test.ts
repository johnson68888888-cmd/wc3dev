// Repository rules from CLAUDE.md: purpose line atop every source file, CODEMAP lists them all, short package READMEs,
// docs name only files that exist, the stack table's versions are the installed ones,
// performance.md budgets are the e2e and bench constants, source and Markdown lines fit in 120 characters, CLAUDE.md
// names every package and game, README every package and npm script.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const SOURCE = /\.(ts|tsx|mjs|js|css)$/;
// untracked files too: a new file must be listed before it is committed
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => SOURCE.test(f) && !f.startsWith('dist/') && existsSync(f));
const codemap = readFileSync('docs/CODEMAP.md', 'utf8');
const markdown = execFileSync('git', ['ls-files', '*.md'], { encoding: 'utf8' }).split('\n').filter(Boolean);

test('every source file starts with a one-line purpose comment', () => {
  const bare = files.filter((f) => !/^(\/\/|\/\*)/.test(readFileSync(f, 'utf8')));
  expect(bare).toEqual([]);
});

test('docs/CODEMAP.md lists every source file and only files that exist', () => {
  expect(files.filter((f) => !codemap.includes(`\`${f}\``))).toEqual([]);
  const listed = [...codemap.matchAll(/`((?:packages|games|scripts)\/[^`\s*]+\.\w+)`/g)].map((m) => m[1]);
  expect(listed.filter((f) => !existsSync(f))).toEqual([]);
});

/** Value (non-type) names an entry file re-exports: `export { a, type B, c as d }` -> a, d. */
function valueExports(entry: string): string[] {
  const parts = [...entry.matchAll(/export \{([^}]*)\}/g)].flatMap((m) => m[1].split(','));
  return parts
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith('type '))
    .map((p) => p.split(/\s+as\s+/).at(-1) as string);
}

test('package READMEs stay within 40 lines and name every exported value', () => {
  for (const pkg of readdirSync('packages')) {
    const readme = readFileSync(`packages/${pkg}/README.md`, 'utf8');
    expect(readme.trimEnd().split('\n').length, pkg).toBeLessThanOrEqual(40);
    const entries = ['index.ts', 'sim.ts'].map((e) => `packages/${pkg}/src/${e}`).filter((e) => existsSync(e));
    const names = entries.flatMap((e) => valueExports(readFileSync(e, 'utf8')));
    expect(names.length, pkg).toBeGreaterThan(0);
    expect(
      names.filter((n) => !readme.includes(n)),
      pkg,
    ).toEqual([]);
  }
});

test('lines fit in 120 characters (Biome wraps code, not comments, strings or Markdown)', () => {
  // CODEMAP is one line per file and a table row is one line
  const docs = markdown.filter((d) => d !== 'docs/CODEMAP.md');
  const long = [...files, ...docs].flatMap((f) =>
    readFileSync(f, 'utf8')
      .split('\n')
      .flatMap((line, i) => (line.length > 120 && !line.startsWith('|') ? [`${f}:${i + 1}`] : [])),
  );
  expect(long).toEqual([]);
});

test('docs name only source files that exist', () => {
  const tracked = new Set(files.flatMap((f) => [f, f.split('/').at(-1) as string]));
  const stale = markdown.flatMap((d) =>
    [...readFileSync(d, 'utf8').matchAll(/`([\w./-]+\.tsx?)`/g)]
      .map((m) => m[1].replace(/^\.\//, ''))
      .filter((f) => !f.startsWith('.') && !tracked.has(f) && ![...tracked].some((t) => t.endsWith(`/${f}`)))
      .map((f) => `${d}: ${f}`),
  );
  expect(stale).toEqual([]);
});

test("CLAUDE.md's stack table names the installed versions", () => {
  const claude = readFileSync('CLAUDE.md', 'utf8');
  const installed = (pkg: string): string =>
    JSON.parse(readFileSync(`node_modules/${pkg}/package.json`, 'utf8')).version as string;
  const major = (v: string): string => v.split('.')[0];
  // [as written in the table, package]: three is pre-1.0, so its minor is the version that matters
  const rows: [RegExp, string, (v: string) => string][] = [
    [/Vite (\d+)/, 'vite', major],
    [/TypeScript (\d+)/, 'typescript', major],
    [/three (0\.\d+)/, 'three', (v) => v.split('.').slice(0, 2).join('.')],
    [/Preact (\d+)/, 'preact', major],
    [/Vitest (\d+)/, 'vitest', major],
    [/Biome (\d+)/, '@biomejs/biome', major],
  ];
  const wrong = rows.flatMap(([re, pkg, ver]) => {
    const said = re.exec(claude)?.[1];
    return said === ver(installed(pkg)) ? [] : [`${pkg}: CLAUDE.md ${said}, installed ${installed(pkg)}`];
  });
  expect(wrong).toEqual([]);
});

test('the budgets in performance.md are the ones the tests enforce', () => {
  const perf = readFileSync('docs/rules/performance.md', 'utf8');
  const row = (name: string): string[] => {
    const cells = perf.split('\n').find((l) => l.startsWith(`| ${name}`)) ?? '';
    return [...cells.matchAll(/≤ ([\d.]+)/g)].map((m) => m[1]);
  };
  const utils = readFileSync('e2e-utils.ts', 'utf8');
  const budget = (name: string, key: string): string => {
    const v = new RegExp(`${name} = \\{[^}]*${key}: ([\\d_]+)`).exec(utils)?.[1] ?? '';
    return String(Number(v.replaceAll('_', '')) / (key === 'triangles' ? 1e6 : 1));
  };
  expect(row('Draw calls')).toEqual([budget('BUDGET', 'drawCalls'), budget('PHONE_BUDGET', 'drawCalls')]);
  expect(row('Triangles')).toEqual([budget('BUDGET', 'triangles'), budget('PHONE_BUDGET', 'triangles')]);
  const desktopStep = row('Sim per step')[0];
  for (const bench of files.filter((f) => f.endsWith('sim.bench.ts'))) {
    expect(/STEP_BUDGET_MS = ([\d.]+)/.exec(readFileSync(bench, 'utf8'))?.[1], bench).toBe(desktopStep);
  }
});

test('CLAUDE.md names every package and game; README every package and npm script', () => {
  const claude = readFileSync('CLAUDE.md', 'utf8');
  const map = claude.slice(claude.indexOf('## 3.'), claude.indexOf('## 4.'));
  const readme = readFileSync('README.md', 'utf8');
  const dirs = ['packages', 'games'].flatMap((root) =>
    readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name),
  );
  expect(dirs.filter((d) => !new RegExp(`(^|[\\s（])${d}([\\s（]|$)`, 'm').test(map))).toEqual([]);
  const packages = readdirSync('packages');
  expect(packages.filter((d) => !new RegExp(`[\\s/：、]${d}[\\s/、，]`).test(readme))).toEqual([]);
  const scripts = Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).scripts as object);
  expect(scripts.filter((s) => !readme.includes(`npm run ${s} `))).toEqual([]);
});
