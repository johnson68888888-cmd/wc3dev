// Code rules from CLAUDE.md and docs/rules that a text scan can check: package layering, no HTML strings, TSL only
// (three as three/webgpu), input in one place, every e2e spec in a CI group, no commented-out code, no bare state
// codes, a sim bench per game, window written only for `__` debug handles, no clock or Math.random in sim code, view
// code writes no sim state, exported functions declare their return type, exported names are unique per game and
// across packages, card prompts get the architecture and performance rules for every sim file, a game's repeated
// colours are palette variables.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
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

test('source files stay within 300 lines (docs/rules/ai-writing.md; Biome counts only code lines)', () => {
  const long = files.filter((f) => (text.get(f) ?? '').split('\n').length - 1 > 300);
  expect(long).toEqual([]);
});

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

test('rendering is WebGPURenderer + TSL: no WebGLRenderer, no GLSL; three comes in as three/webgpu', () => {
  expect(hits(/\bWebGLRenderer\b|glslFn|gl_Position|gl_FragColor|#version \d/)).toEqual([]);
  // one name for one module: `three` and `three/webgpu` share three.core, so either works, but not both
  expect(hits(/from 'three'/)).toEqual([]);
});

test('raw input events are handled only in packages/input; no mouse / touch handlers elsewhere', () => {
  const outside = (f: string): boolean => !f.startsWith('packages/input/');
  const raw = /addEventListener\('(pointer|mouse|touch|key|wheel|contextmenu)|\.on(pointer|mouse|touch|key)\w* =/;
  expect(hits(raw, outside)).toEqual([]);
  expect(hits(/\bon(Mouse|Touch)\w*=/, outside)).toEqual([]);
});

test('every e2e spec file runs in one of the CI e2e groups', () => {
  const ci = readFileSync('.github/workflows/e2e.yml', 'utf8');
  // args may be quoted for the shell: "a 'b|c' d"
  const filters = [...ci.matchAll(/args: (.+) \}/g)].flatMap((m) =>
    m[1]
      .replace(/["']/g, '')
      .split(' ')
      .filter((a) => !a.startsWith('-')),
  );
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

/** Where an import specifier points: a relative path, or a package entry from its package.json `exports`. */
function resolveImport(from: string, spec: string): string | null {
  if (spec.startsWith('.')) return path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  const m = /^@wc3dev\/([^/]+)(\/.+)?$/.exec(spec);
  if (!m) return null;
  const exp = JSON.parse(readFileSync(`packages/${m[1]}/package.json`, 'utf8')).exports as Record<string, string>;
  const entry = exp[`.${m[2] ?? ''}`];
  return entry ? path.posix.normalize(`packages/${m[1]}/${entry}`) : null;
}

/** Every file reachable by imports from a game's sim entry files (its tsconfig.sim.json `files`). */
function simGraph(game: string): Set<string> {
  const cfg = JSON.parse(readFileSync(`${game}tsconfig.sim.json`, 'utf8')) as { files: string[] };
  const todo = cfg.files.map((f) => path.posix.normalize(path.posix.join(game, f)));
  const seen = new Set<string>();
  for (let f = todo.pop(); f !== undefined; f = todo.pop()) {
    if (seen.has(f)) continue;
    seen.add(f);
    for (const spec of imports(f)) {
      const dep = resolveImport(f, spec);
      if (dep && text.has(dep)) todo.push(dep);
    }
  }
  return seen;
}

/** Games with a sim tsconfig (the sim graph is known). */
const simGames = [...new Set(files.map((f) => /^games\/[^/]+\//.exec(f)?.[0]))].filter(
  (g): g is string => !!g && existsSync(`${g}tsconfig.sim.json`),
);

test('sim code reads no clock and no Math.random: time is the step count, randomness a seeded stream', () => {
  const sim = new Set(simGames.flatMap((g) => [...simGraph(g)]));
  expect(sim.size).toBeGreaterThan(20);
  expect(hits(/Math\.random|Date\.now|performance\.now|new Date\(/, (f) => sim.has(f))).toEqual([]);
});

/** cardsctl's path glob (fnmatch): `*` also crosses `/`. */
const globRe = (g: string): RegExp =>
  new RegExp(
    `^${g
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*+/g, '.*')
      .replace(/\?/g, '.')}$`,
  );

test('card prompts splice architecture.md and performance.md into every sim file (.claude/cards/config.json)', () => {
  const cfg = JSON.parse(readFileSync('.claude/cards/config.json', 'utf8')) as {
    rules: { paths: string[]; file: string }[];
  };
  const sim = [...new Set(simGames.flatMap((g) => [...simGraph(g)]))];
  expect(sim.length).toBeGreaterThan(20);
  for (const doc of ['architecture.md', 'performance.md']) {
    const globs = cfg.rules.filter((r) => r.file.endsWith(`/${doc}`)).flatMap((r) => r.paths.map(globRe));
    expect(
      sim.filter((f) => !globs.some((re) => re.test(f))),
      `${doc}: sim files without a rule glob`,
    ).toEqual([]);
  }
});

/** Writes in `f` to names it imports from sim files: assignments, ++ / --, mutating calls. */
function simWrites(f: string, sim: Set<string>): string[] {
  const src = text.get(f) ?? '';
  const names = [...src.matchAll(/import \{([^}]+)\} from '([^']+)'/g)]
    .filter((m) => sim.has(resolveImport(f, m[2]) ?? ''))
    .flatMap((m) => m[1].split(',').map((n) => n.trim().split(' as ').pop() ?? ''))
    .filter((n) => /^\w+$/.test(n));
  if (!names.length) return [];
  const re = new RegExp(
    `\\b(${names.join('|')})(\\.\\w+|\\[[^\\]]+\\])+ *([-+*/]?=(?!=)|\\+\\+|--|\\.(push|splice|pop|shift|fill|set)\\()`,
  );
  return hits(re, (g) => g === f);
}

test('view code changes the game only through commands (sim exports are read-only outside the sim)', () => {
  // dev scenario builders (fixtures, selftest, gallery) set state up directly, like tests
  const dev = /\.(test|bench)\.ts$|fixture|selftest|gallery/;
  const out = simGames.flatMap((g) => {
    const sim = simGraph(g);
    return files
      .filter((f) => f.startsWith(`${g}src/`) && !sim.has(f) && !dev.test(f))
      .flatMap((f) => simWrites(f, sim));
  });
  expect(out).toEqual([]);
});

/** Index just past the `)` closing the parenthesis opened before `i`. */
function closeParen(src: string, from: number): number {
  let depth = 1;
  let i = from;
  for (; depth > 0 && i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')') depth--;
  }
  return i;
}

/** Exported functions without a return type; a factory whose literal is the type (`ReturnType<typeof f>`) is fine. */
function untypedExports(f: string): string[] {
  const src = text.get(f) ?? '';
  const out: string[] = [];
  for (const m of src.matchAll(/^export (?:default )?(?:async )?function\*? ?(\w*)\s*(?:<[^(]*>)?\(/gm)) {
    const end = closeParen(src, m.index + m[0].length);
    if (/^\s*:/.test(src.slice(end)) || src.includes(`ReturnType<typeof ${m[1]}>`)) continue;
    out.push(`${f}:${src.slice(0, m.index).split('\n').length}  ${m[0]}`);
  }
  for (const m of src.matchAll(/^export const \w+ = (?:async )?(?:\([^)]*\)|\w+) =>/gm)) out.push(`${f}  ${m[0]}`);
  return out;
}

test('exported functions declare their return type (types are the docs)', () => {
  const code = files.filter((f) => !/\.(test|bench|spec)\.tsx?$/.test(f));
  expect(code.length).toBeGreaterThan(100);
  expect(code.flatMap(untypedExports)).toEqual([]);
});

test('one name per concept: no exported name is declared twice within a game or within packages/', () => {
  const area = (f: string): string => (f.startsWith('games/') ? f.split('/').slice(0, 2).join('/') : 'packages');
  const seen = new Map<string, string>();
  const dup: string[] = [];
  for (const f of files.filter((g) => /^(games|packages)\//.test(g) && !/\.(test|bench|spec)\.tsx?$/.test(g))) {
    for (const m of (text.get(f) ?? '').matchAll(/^export (?:const|let|function|class|interface|type|enum) (\w+)/gm)) {
      const key = `${area(f)} ${m[1]}`;
      const first = seen.get(key);
      if (first) dup.push(`${m[1]}: ${first} and ${f}`);
      else seen.set(key, f);
    }
  }
  expect(dup).toEqual([]);
});

test('a colour a game writes twice is a palette variable (black and white excepted)', () => {
  const style = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', 'games/*.css', 'games/*.tsx'],
    {
      encoding: 'utf8',
    },
  )
    .split('\n')
    .filter((f) => f && existsSync(f));
  expect(style.length).toBeGreaterThan(5);
  const seen = new Map<string, string>();
  const dup: string[] = [];
  for (const f of style) {
    for (const m of readFileSync(f, 'utf8').matchAll(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi)) {
      const c = m[0].toLowerCase();
      if (/^#(0{3}|f{3}|0{6}|f{6})$/.test(c)) continue;
      const key = `${f.split('/')[1]} ${c}`;
      const first = seen.get(key);
      if (first) dup.push(`${c}: ${first} and ${f}`);
      else seen.set(key, f);
    }
  }
  expect(dup).toEqual([]);
});
