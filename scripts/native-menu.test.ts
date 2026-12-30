// The native menu must not wait for the scripts of the battlefield, which another thread reads behind it.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

const client = resolve(import.meta.dirname, '../native/bastion/client');

/** Every script that loads together with `start`, by what each one preloads or extends. */
function together(start: string) {
  const found = new Set([start]);
  for (const file of found) {
    if (!file.endsWith('.gd') || !existsSync(resolve(client, file))) continue;
    const code = readFileSync(resolve(client, file), 'utf8').replaceAll(/^\s*#.*$/gm, '');
    for (const [, next] of code.matchAll(/(?:\bpreload\(|^extends )"res:\/\/([^"]+)"/gm)) if (next) found.add(next);
  }
  return found;
}

test('the menu leaves the scripts of the battlefield to another thread', () => {
  const menu = together('main.gd');
  expect(menu.has('hud.gd')).toBe(true);
  for (const heavy of ['battlefield.gd', 'world/ahead.gd', 'frame_assets.gd', 'lab/lab.gd']) {
    expect(menu.has(heavy), heavy).toBe(false);
  }
});

test('every shader built ahead exists', () => {
  const needs = JSON.parse(readFileSync(resolve(client, 'world/needs.json'), 'utf8'));
  const paths: string[] = needs.shaders;
  const staged = /^res:\/\/[^/]+$/;
  const gone = paths.filter((p) => !(staged.test(p) || existsSync(resolve(client, p.slice(6)))));
  expect(gone).toEqual([]);
});
