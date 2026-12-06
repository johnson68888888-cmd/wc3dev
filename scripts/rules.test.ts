// Code rules from CLAUDE.md that a text scan can check: package layering, no HTML strings, TSL only, input in one
// place, every e2e spec in a CI group, no commented-out code, no bare state codes, a sim bench per game, window
// written only for `__` debug handles.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.ts', '*.tsx'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => f && f !== 'scripts/rules.test.ts');
const text = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));

/** "file:line  code" for every line of the given files matching `re`. */
function hits(re: RegExp, only: (f: string) => boolean = () => true): string[] {
  return files
    .filter(only)
    .flatMap((f) =>
      (text.get(f) ?? '').split('\n').flatMap((line, i) => (re.test(line) ? [`${f}:${i + 1}  ${line.trim()}`] : [])),
    );
}
const pkgOf = (f: string): string | undefined => /^packages\/([^/]+)\//.exec(f)?.[1];
const imports = (f: string): string[] => [...(text.get(f) ?? '').matchAll(/from '([^']+)'/g)].map((m) => m[1]);

test('core has no three, DOM or other package', () => {
  const core = (f: string): boolean => f.startsWith('packages/core/') && !f.endsWith('.test.ts');
  expect(hits(/from '(three|@wc3dev\/)|\b(document|window)\./, core)).toEqual([]);
});

test('packages import only packages, through their entry, without cycles', () => {
  expect(hits(/from '@wc3dev\/[\w-]+\/src|from '(\.\.\/)+(packages|games)\//)).toEqual([]);
  const games = new Set(files.filter((f) => f.startsWith('games/')).map((f) => `@wc3dev/${f.split('/')[1]}`));
  const deps = new Map<string, Set<string>>();
  for (const f of files) {
    const pkg = pkgOf(f);
    if (!pkg) continue;
    const used = imports(f).filter((s) => s.startsWith('@wc3dev/'));
    expect(
      used.filter((s) => games.has(s)),
      f,
    ).toEqual([]);
    const set = deps.get(pkg) ?? new Set<string>();
    for (const s of used) set.add(s.split('/')[1]);
    set.delete(pkg);
    deps.set(pkg, set);
  }
  const reaches = (from: string, to: string, seen = new Set<string>()): boolean =>
    [...(deps.get(from) ?? [])].some((d) => d === to || (!seen.has(d) && seen.add(d) && reaches(d, to, seen)));
  expect([...deps.keys()].filter((p) => reaches(p, p))).toEqual([]);
});

test('UI is built with Preact, not HTML strings', () => {
  expect(hits(/\.(innerHTML|outerHTML)\b|insertAdjacentHTML|dangerouslySetInnerHTML/)).toEqual([]);
});

test('rendering is WebGPURenderer + TSL: no WebGLRenderer, no GLSL', () => {
  expect(hits(/\bWebGLRenderer\b|glslFn|gl_Position|gl_FragColor|#version \d/)).toEqual([]);
});

test('raw input events are handled only in packages/input; no mouse / touch handlers elsewhere', () => {
  const outside = (f: string): boolean => !f.startsWith('packages/input/');
  const raw = /addEventListener\('(pointer|mouse|touch|key|wheel|contextmenu)|\.on(pointer|mouse|touch|key)\w* =/;
  expect(hits(raw, outside)).toEqual([]);
  expect(hits(/\bon(Mouse|Touch)\w*=/, outside)).toEqual([]);
});

test('every e2e spec file runs in one of the CI e2e groups', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  const filters = [...ci.matchAll(/args: (.+) \}/g)].flatMap((m) => m[1].split(' ').filter((a) => !a.startsWith('-')));
  const specs = files.filter((f) => /^games\/[^/]+\/e2e\/.+\.spec\.ts$/.test(f));
  expect(specs.length).toBeGreaterThan(0);
  expect(specs.filter((f) => !filters.some((p) => new RegExp(p).test(f)))).toEqual([]);
});

test('modules share values through imports; window gets only `__` debug handles', () => {
  expect(hits(/\b(window|globalThis)\.(?!__)\w+ *=[^=]/)).toEqual([]);
});

test('no commented-out code', () => {
  const decl = /(const|let) [\w{[][\w\s,{}[\]]* = |import .+ from |export (const|function) /;
  const code = new RegExp(`^\\s*//\\s*(${decl.source}|(if|for|while) \\(|[\\w.$[\\]]+(\\(.*\\)| = .+);\\s*$)`);
  expect(hits(code)).toEqual([]);
});

test('stored state / kind / mode codes are named, not bare digits (docs/rules/architecture.md)', () => {
  expect(hits(/\b(state|mode|type|kind|gBlock)(\[[^\]]+\]+)? *(===|!==|=|<|>=) *\d+\b/)).toEqual([]);
});

test('every game with a sim has a sim bench with time and allocation budgets (docs/rules/performance.md)', () => {
  const sims = [...new Set(files.map((f) => /^games\/[^/]+\//.exec(f)?.[0]))].filter(
    (g) => g && existsSync(`${g}tsconfig.sim.json`),
  );
  expect(sims.length).toBeGreaterThan(0);
  const bad = sims.filter((g) => !/simAllocBytes\(/.test(text.get(`${g}src/sim.bench.ts`) ?? ''));
  expect(bad).toEqual([]);
});
