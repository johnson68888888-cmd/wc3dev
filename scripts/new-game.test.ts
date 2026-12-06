// Vitest: `npm run new-game` copies the template without node_modules and leaves no `_template` behind.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { copyTemplate } from './new-game.ts';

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
});
