// Vitest: `npm run new-game` copies the template cleanly, lists the copy in CODEMAP and CLAUDE.md, gives its e2e a CI
// group.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { ciWith, claudeWith, codemapWith, copyTemplate } from './new-game.ts';

describe('new-game', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'new-game-'));
  const dir = path.join(root, 'zz-test');
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('renames the package and every mention of the template', () => {
    copyTemplate('zz-test', dir);
    expect(JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')).name).toBe('@wc3dev/zz-test');
    expect(existsSync(path.join(dir, 'node_modules'))).toBe(false);
    const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
    expect(files.length).toBeGreaterThan(10);
    const left = files.filter((e) => readFileSync(path.join(e.parentPath, e.name), 'utf8').includes('_template'));
    expect(left.map((e) => e.name)).toEqual([]);
  });

  it('lists every copied source file in CODEMAP, once', () => {
    const codemap = codemapWith(readFileSync('docs/CODEMAP.md', 'utf8'), 'zz-test');
    const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
    // the same files scripts/docs.test.ts requires in CODEMAP
    const rel = files
      .map((e) => path.relative(root, path.join(e.parentPath, e.name)).replaceAll('\\', '/'))
      .filter((f) => /\.(ts|tsx|mjs|js|css)$/.test(f));
    const missing = rel.filter((f) => !codemap.includes(`\`games/${f}\``));
    expect(rel.length).toBeGreaterThan(10);
    expect(missing).toEqual([]);
    expect(codemap.match(/^## games\/zz-test$/gm)).toHaveLength(1);
  });

  it("gives the copy's e2e specs a CI group of their own", () => {
    const ci = readFileSync('.github/workflows/e2e.yml', 'utf8');
    const out = ciWith(ci, 'zz-test');
    expect(out.replace('\n          - { part: zz-test, args: zz-test/e2e }', '')).toBe(ci);
  });

  it("names the game in CLAUDE.md's directory map", () => {
    const claude = readFileSync('CLAUDE.md', 'utf8');
    expect(claudeWith(claude, 'zz-test')).toMatch(/^games\/ .* zz-test {2}_template/m);
  });
});
