// Repository rules from CLAUDE.md: purpose line atop every source file, CODEMAP lists them all, short package READMEs,
// docs name only files that exist.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const SOURCE = /\.(ts|tsx|mjs|js|css)$/;
// untracked files too: a new file must be listed before it is committed
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => SOURCE.test(f) && !f.startsWith('dist/') && existsSync(f));
const codemap = readFileSync('docs/CODEMAP.md', 'utf8');

test('every source file starts with a one-line purpose comment', () => {
  const bare = files.filter((f) => !/^(\/\/|\/\*)/.test(readFileSync(f, 'utf8')));
  expect(bare).toEqual([]);
});

test('docs/CODEMAP.md lists every source file and only files that exist', () => {
  expect(files.filter((f) => !codemap.includes(`\`${f}\``))).toEqual([]);
  const listed = [...codemap.matchAll(/`((?:packages|games|scripts)\/[^`\s*]+\.\w+)`/g)].map((m) => m[1] as string);
  expect(listed.filter((f) => !existsSync(f))).toEqual([]);
});

/** Value (non-type) names an entry file re-exports: `export { a, type B, c as d }` -> a, d. */
function valueExports(entry: string): string[] {
  const parts = [...entry.matchAll(/export \{([^}]*)\}/g)].flatMap((m) => (m[1] as string).split(','));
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

test('docs name only source files that exist', () => {
  const docs = execFileSync('git', ['ls-files', '*.md'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const tracked = new Set(files.flatMap((f) => [f, f.split('/').at(-1) as string]));
  const stale = docs.flatMap((d) =>
    [...readFileSync(d, 'utf8').matchAll(/`([\w./-]+\.tsx?)`/g)]
      .map((m) => (m[1] as string).replace(/^\.\//, ''))
      .filter((f) => !f.startsWith('.') && !tracked.has(f) && ![...tracked].some((t) => t.endsWith(`/${f}`)))
      .map((f) => `${d}: ${f}`),
  );
  expect(stale).toEqual([]);
});
